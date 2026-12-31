import { createHash } from "crypto";
import { existsSync, readFileSync, writeFileSync } from "fs";
import { embedQuestion, withRetry } from "../ai";

const CACHE_FILE = "eval/vectors.json";

// Vectors are kept, so an interrupted run continues and a second run costs nothing
export const cache: Record<string, number[]> = existsSync(CACHE_FILE) ? JSON.parse(readFileSync(CACHE_FILE, "utf8")) : {};
export const keyOf = (kind: string, text: string) => createHash("sha256").update(`${kind}\n${text}`).digest("hex");
export const saveCache = () => writeFileSync(CACHE_FILE, JSON.stringify(cache));

export async function questionVector(question: string): Promise<number[]> {
    const key = keyOf("question", question);
    if (!cache[key]) {
        cache[key] = await withRetry(() => embedQuestion(question));
        saveCache();
    }
    return cache[key];
}
