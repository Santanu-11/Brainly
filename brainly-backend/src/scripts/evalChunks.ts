// npm run eval:chunks -- <username>
// Compares chunk sizes on the same questions, without changing the app's data.
// It checks whether the exact words with the answer ("evidence" in eval/questions.json)
// are inside the text that would be given to the AI. Compares by meaning only, not by words.
import { readFileSync } from "fs";
import { z } from "zod";
import { AiError, embedDocuments, squash, withRetry } from "../ai";
import { chunkSegments } from "../chunk";
import { pool } from "../db";
import { cache, keyOf, questionVector, saveCache } from "./vectorCache";

const BATCH = 20;
// Every size gets the same amount of text to give to the AI, so the comparison is fair
const CONTEXT_CHARS = 9600;
// The first one is what the app uses now
const SIZES = [
    { size: 1200, overlap: 200 },
    { size: 600, overlap: 100 },
    // Each size half as big needs twice as many embeddings. The free tier allows 1,000 a day,
    // shared with the app itself, so add { size: 300, overlap: 50 } only if you have room.
];

// The free tier also allows 100 embeddings a minute
const PAUSE_MS = 15_000;

const questionsSchema = z.array(z.object({
    question: z.string(), expect: z.string(), evidence: z.string().optional(),
}));

function similarity(a: number[], b: number[]): number {
    let dot = 0, lengthA = 0, lengthB = 0;
    for (let i = 0; i < a.length; i++) {
        dot += a[i] * b[i];
        lengthA += a[i] ** 2;
        lengthB += b[i] ** 2;
    }
    return dot / Math.sqrt(lengthA * lengthB);
}

async function main() {
    const username = process.argv[2];
    if (!username) throw new Error("Add your username: npm run eval:chunks -- <username>");

    const all = questionsSchema.parse(JSON.parse(readFileSync("eval/questions.json", "utf8")));
    const { rows: users } = await pool.query("SELECT id FROM users WHERE username = $1", [username]);
    if (!users.length) throw new Error(`There is no user called "${username}"`);
    const { rows: items } = await pool.query(
        "SELECT title, link, notes, segments FROM contents WHERE user_id = $1", [users[0].id]
    );

    const chunksFor = ({ size, overlap }: { size: number; overlap: number }) => items.flatMap((item) =>
        [...chunkSegments(item.notes ? [{ text: item.notes, start: null }] : [], size, overlap),
            ...chunkSegments(item.segments ?? [], size, overlap)]
            .map((chunk) => ({ link: item.link as string, text: chunk.text, input: `${item.title ?? ""}\n${chunk.text}` })));
    const variants = SIZES.map((option) => ({ ...option, chunks: chunksFor(option) }));

    // Evidence that is no longer in the saved text would count as a miss for every size
    const savedText = items.map((item) => ({
        link: item.link as string,
        text: squash([item.notes, ...(item.segments ?? []).map((s: { text: string }) => s.text)].join(" ")),
    }));
    const questions = all.filter((q) => q.evidence && savedText.some((item) => item.link === q.expect && item.text.includes(squash(q.evidence!))));
    if (!questions.length) {
        throw new Error(`No question has "evidence" that is in your saved text. Write new ones first: npm run eval:draft -- ${username} --replace`);
    }
    console.log(`Using ${questions.length} of ${all.length} questions (the others have no exact evidence)`);

    const missing = [...new Set(variants.flatMap((v) => v.chunks.map((c) => c.input)))].filter((text) => !cache[keyOf("document", text)]);
    if (missing.length) {
        const minutes = Math.ceil((missing.length / BATCH) * (PAUSE_MS / 60_000));
        console.log(`Embedding ${missing.length} chunks, about ${minutes} minute(s). The free tier allows 1,000 a day, and the app needs some of them too.`);
    }
    for (let i = 0; i < missing.length; i += BATCH) {
        if (i > 0) await new Promise((resolve) => setTimeout(resolve, PAUSE_MS));
        const batch = missing.slice(i, i + BATCH);
        const vectors = await withRetry(() => embedDocuments(batch));
        batch.forEach((text, n) => { cache[keyOf("document", text)] = vectors[n]; });
        saveCache();
        console.log(`Embedded ${Math.min(i + BATCH, missing.length)}/${missing.length}`);
    }
    for (const { question } of questions) await questionVector(question);

    const summary = variants.map(({ size, overlap, chunks }) => {
        let found = 0, reciprocal = 0;
        const missed: string[] = [];
        const top = Math.round(CONTEXT_CHARS / size);
        for (const { question, expect, evidence } of questions) {
            const vector = cache[keyOf("question", question)];
            const ranked = chunks
                .map((chunk) => ({ ...chunk, score: similarity(vector, cache[keyOf("document", chunk.input)]) }))
                .sort((a, b) => b.score - a.score);
            const rank = ranked.findIndex((c) => c.link === expect && squash(c.text).includes(squash(evidence!))) + 1;
            if (rank > 0) reciprocal += 1 / rank;
            if (rank > 0 && rank <= top) found++;
            else missed.push(`${question}  (${rank ? `place ${rank}` : "words split between two chunks"})`);
        }
        return { size, overlap, count: chunks.length, top, found, mrr: reciprocal / questions.length, missed };
    });

    for (const { size, missed } of summary) {
        if (missed.length) console.log(`\nMissed with ${size} characters:\n  ${missed.join("\n  ")}`);
    }
    console.log(`\n${"Size".padEnd(8)}${"Overlap".padEnd(10)}${"Chunks".padEnd(9)}${"Given to AI".padEnd(14)}${"Answer found".padEnd(16)}Rank score (MRR)`);
    for (const { size, overlap, count, top, found, mrr } of summary) {
        const result = `${found}/${questions.length} (${Math.round((found / questions.length) * 100)}%)`;
        console.log(`${String(size).padEnd(8)}${String(overlap).padEnd(10)}${String(count).padEnd(9)}${`top ${top}`.padEnd(14)}${result.padEnd(16)}${mrr.toFixed(2)}`);
    }
    console.log(`\nOne question is worth ${Math.round(100 / questions.length)}%, so a difference of one or two questions can be chance.`);
}

main()
    .catch((err) => {
        console.error(err.message);
        if (err instanceof AiError) console.error("Finished chunks are saved. Run the same command later to continue.");
        process.exitCode = 1;
    })
    .finally(() => pool.end());
