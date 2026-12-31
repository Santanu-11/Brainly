// npm run eval -- <username>
// Measures how often search finds the right saved item for the questions in eval/questions.json.
import { readFileSync } from "fs";
import { z } from "zod";
import { embedQuestion, withRetry } from "../ai";
import { pool } from "../db";
import { bestPerItem, searchChunks } from "../search";

const TOP = 5;
const fileSchema = z.array(z.object({
    question: z.string().min(3),
    // Part of the title or link of the item that holds the answer
    expect: z.string().min(1),
})).min(1);

async function main() {
    const username = process.argv[2];
    if (!username) throw new Error("Add your username: npm run eval -- <username>");

    const questions = fileSchema.parse(JSON.parse(readFileSync("eval/questions.json", "utf8")));
    const { rows } = await pool.query("SELECT id FROM users WHERE username = $1", [username]);
    if (!rows.length) throw new Error(`There is no user called "${username}"`);

    let first = 0, top = 0, reciprocal = 0;
    for (const { question, expect } of questions) {
        // No minimum score here, so that low scores can be seen too
        const results = bestPerItem(await searchChunks(rows[0].id, question, await withRetry(() => embedQuestion(question)), 200, { minScore: -1 }), TOP);
        const wanted = expect.toLowerCase();
        const rank = results.findIndex((r) => r.title?.toLowerCase().includes(wanted) || r.link?.toLowerCase().includes(wanted)) + 1;
        if (rank === 1) first++;
        if (rank > 0) { top++; reciprocal += 1 / rank; }

        console.log(`${rank ? `#${rank}` : "miss"}\t${question}`);
        const shown = rank ? results[rank - 1] : results[0];
        if (shown) console.log(`\t${rank ? "right item" : "best guess"}: ${shown.title} (similarity ${shown.similarity.toFixed(2)})`);
    }

    const percent = (n: number) => `${Math.round((n / questions.length) * 100)}%`;
    console.log(`\n${questions.length} questions`);
    console.log(`Right item first:      ${percent(first)}`);
    console.log(`Right item in top ${TOP}:   ${percent(top)}`);
    console.log(`Mean reciprocal rank:  ${(reciprocal / questions.length).toFixed(2)}`);
}

main()
    .catch((err) => {
        console.error(err instanceof z.ZodError ? "eval/questions.json does not have the expected format" : err.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
