// npm run eval:search -- <username>
// Compares searching by meaning only with hybrid search (meaning + matching words), on the
// questions in eval/questions.json. Your saved items are not changed, and vectors are kept, so running it
// again costs nothing.
import { readFileSync } from "fs";
import { z } from "zod";
import { squash } from "../ai";
import { SOURCES_PER_ANSWER } from "../ask";
import { initDb, pool } from "../db";
import { bestPerItem, SearchResult, searchChunks } from "../search";
import { questionVector } from "./vectorCache";

const EVERYTHING = 100_000;
const questionsSchema = z.array(z.object({
    question: z.string().min(3), expect: z.string().min(1), evidence: z.string().optional(),
})).min(1);

const MODES = [
    { name: "Meaning only", options: { wordBonus: 0 } },
    { name: "Hybrid", options: {} },
];

const average = (list: number[]) => list.reduce((sum, n) => sum + n, 0) / (list.length || 1);
const place = (rank: number) => (rank ? `place ${rank}` : "not found");

async function main() {
    const username = process.argv[2];
    if (!username) throw new Error("Add your username: npm run eval:search -- <username>");

    await initDb(); // hybrid search needs the newest database change
    const questions = questionsSchema.parse(JSON.parse(readFileSync("eval/questions.json", "utf8")));
    const { rows } = await pool.query("SELECT id FROM users WHERE username = $1", [username]);
    if (!rows.length) throw new Error(`There is no user called "${username}"`);

    // For every question, one rank per mode. 0 means it was not found.
    const items: number[][] = [];
    const passages: { question: string; ranks: number[] }[] = [];
    let skipped = 0;
    for (const { question, expect, evidence } of questions) {
        const vector = await questionVector(question);
        const wanted = expect.toLowerCase();
        const isItem = (r: SearchResult) => [r.title, r.link].some((text) => text?.toLowerCase().includes(wanted));
        const itemRanks: number[] = [];
        const passageRanks: number[] = [];
        for (const { options } of MODES) {
            const results = await searchChunks(rows[0].id, question, vector, EVERYTHING, { ...options, minScore: -1 });
            itemRanks.push(bestPerItem(results, EVERYTHING).findIndex(isItem) + 1);
            if (evidence) passageRanks.push(results.findIndex((r) => isItem(r) && squash(r.text).includes(squash(evidence))) + 1);
        }
        items.push(itemRanks);
        // Without exact words that are still in the saved text, only the item can be checked
        if (passageRanks.some((rank) => rank > 0)) passages.push({ question, ranks: passageRanks });
        else skipped++;
    }

    const changed = passages.filter(({ ranks }) => ranks[0] !== ranks[1]);
    if (changed.length) console.log("\nPassages that moved (meaning only -> hybrid):");
    for (const { question, ranks } of changed) {
        console.log(`  ${ranks[1] < ranks[0] ? "better" : "worse "}  ${place(ranks[0])} -> ${place(ranks[1])}   ${question}`);
    }

    const row = (label: string, values: string[]) => console.log(label.padEnd(34) + values.map((v) => v.padEnd(16)).join(""));
    const count = (ranks: number[][], mode: number, top: number) => {
        const n = ranks.filter((r) => r[mode] > 0 && r[mode] <= top).length;
        return `${n}/${ranks.length} (${Math.round((n / (ranks.length || 1)) * 100)}%)`;
    };
    const mrr = (ranks: number[][], mode: number) => average(ranks.map((r) => (r[mode] ? 1 / r[mode] : 0))).toFixed(2);
    const each = (value: (mode: number) => string) => MODES.map((_, mode) => value(mode));
    const passageRanks = passages.map(({ ranks }) => ranks);

    console.log("");
    row("", MODES.map(({ name }) => name));
    row("Right passage given to the AI", each((m) => count(passageRanks, m, SOURCES_PER_ANSWER)));
    row("Right passage first", each((m) => count(passageRanks, m, 1)));
    row("Passage rank score (MRR)", each((m) => mrr(passageRanks, m)));
    row("Right item first", each((m) => count(items, m, 1)));
    row("Right item in top 5", each((m) => count(items, m, 5)));
    row("Item rank score (MRR)", each((m) => mrr(items, m)));
    if (skipped) console.log(`\n${skipped} question(s) have no exact evidence, so only the item was checked for them.`);
}

main()
    .catch((err) => {
        console.error(err instanceof z.ZodError ? "eval/questions.json does not have the expected format" : err.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
