// npm run eval:draft -- <username>
// Reads your saved items and drafts questions for them in eval/questions.json.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "fs";
import { withRetry, writeQuestions } from "../ai";
import { chunkSegments } from "../chunk";
import { pool } from "../db";

const FILE = "eval/questions.json";
// Passages to try. Some have nothing clear to ask about, so fewer questions come out.
const TARGET = 45;
const MAX_PER_ITEM = 5;

// Takes n passages spread evenly from start to end, so not only the intro is tested
function spread<T>(list: T[], n: number): T[] {
    if (list.length <= n) return list;
    return Array.from({ length: n }, (_, i) => list[Math.floor((i + 0.5) * list.length / n)]);
}

async function main() {
    const args = process.argv.slice(2);
    const username = args.find((arg) => !arg.startsWith("--"));
    if (!username) throw new Error("Add your username: npm run eval:draft -- <username>");

    const isExample = () => readFileSync(FILE, "utf8").includes("Replace this with a question");
    if (existsSync(FILE) && !isExample() && !args.includes("--replace")) {
        throw new Error(`${FILE} already has questions. To replace them: npm run eval:draft -- ${username} --replace`);
    }

    const user = await pool.query("SELECT id FROM users WHERE username = $1", [username]);
    if (!user.rows.length) throw new Error(`There is no user called "${username}"`);

    const { rows } = await pool.query(
        `SELECT title, link, notes, segments FROM contents
         WHERE user_id = $1 AND status = 'ready' ORDER BY created_at DESC`,
        [user.rows[0].id]
    );
    const items = rows
        .map((row) => ({
            title: row.title as string,
            link: row.link as string,
            chunks: [
                ...chunkSegments(row.notes ? [{ text: row.notes, start: null }] : []),
                ...chunkSegments(row.segments ?? []),
            ],
        }))
        .filter((item) => item.chunks.length > 0)
        // The same link saved twice would be the same test twice
        .filter((item, i, all) => all.findIndex((other) => other.link === item.link) === i)
        .slice(0, TARGET);
    if (!items.length) throw new Error('No item is "Ready to ask about" yet. Save some links in the app first.');

    // A short tweet only gives one question, so longer items make up for it
    const counts = items.map(() => 0);
    for (let total = 0, added = true; total < TARGET && added;) {
        added = false;
        for (let i = 0; i < items.length && total < TARGET; i++) {
            if (counts[i] >= Math.min(MAX_PER_ITEM, items[i].chunks.length)) continue;
            counts[i]++;
            total++;
            added = true;
        }
    }

    const questions: { question: string; expect: string; evidence?: string }[] = [];
    for (const [i, item] of items.entries()) {
        const passages = spread(item.chunks, counts[i]).map((chunk) => chunk.text);
        const drafted = await withRetry(() => writeQuestions(item.title, passages));
        let written = 0;
        drafted.forEach((draft) => {
            if (!draft) return;
            questions.push({ question: draft.question, expect: item.link, ...(draft.evidence && { evidence: draft.evidence }) });
            written++;
        });
        const skipped = passages.length - written;
        console.log(`${item.title}: ${written} question(s)${skipped ? `, ${skipped} passage(s) had nothing clear to ask about` : ""}`);
    }
    if (!questions.length) throw new Error("The AI did not write any questions. Try again.");

    mkdirSync("eval", { recursive: true });
    writeFileSync(FILE, JSON.stringify(questions, null, 2) + "\n");
    console.log(`\nWrote ${questions.length} questions about ${items.length} item(s) to ${FILE}`);
    if (questions.length < 20 || items.length < 10) {
        console.log("Save more links and run this again with --replace. With few items, search has little to confuse, so scores look better than they are.");
    }
    console.log(`Read the questions and fix any that are odd, then run: npm run eval -- ${username}`);
}

main()
    .catch((err) => {
        console.error(err.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
