import { AiError, embedDocuments, isAiConfigured, withRetry } from "./ai";
import { chunkSegments, Segment } from "./chunk";
import { pool } from "./db";
import { extractText, NoTextError } from "./extract";
import { log } from "./log";

const BATCH_SIZE = 20;

// The database is the queue: an item waits while its status is "pending". Several servers can
// work on it together, because claiming an item locks it for the others.
const LOCK_MINUTES = 10;
const MAX_ATTEMPTS = 3;

let running: Promise<void> | null = null;
let wokenAgain = false;
let stopping = false;

// Takes the oldest waiting item. SKIP LOCKED makes a second worker take the next one instead
// of waiting. If a server crashes, the lock runs out and another one takes the item.
export async function claimNext(): Promise<{ id: string; attempts: number; revision: number } | null> {
    const { rows } = await pool.query(
        `UPDATE contents SET locked_until = now() + make_interval(mins => $1), attempts = attempts + 1
         WHERE id = (
             SELECT id FROM contents
             WHERE status = 'pending' AND (locked_until IS NULL OR locked_until < now())
             ORDER BY created_at
             LIMIT 1
             FOR UPDATE SKIP LOCKED
         )
         RETURNING id, attempts, revision`,
        [LOCK_MINUTES]
    );
    return rows[0] ?? null;
}

// Call after adding work. There is no timer, because regular checks would keep Neon awake.
export function wakeWorker() {
    if (!isAiConfigured() || stopping) return;
    if (running) {
        wokenAgain = true;
        return;
    }
    running = run()
        .catch((err) => log("error", "Worker stopped", { reason: err.message }))
        .finally(() => {
            running = null;
            if (wokenAgain) {
                wokenAgain = false;
                wakeWorker();
            }
        });
}

export function startWorker() {
    if (!isAiConfigured()) log("warn", "GEMINI_API_KEY is not set, so Ask my brain is off");
    wakeWorker();
}

// Waits for the current item. The rest stays in the queue for the next start.
export async function stopWorker() {
    stopping = true;
    await running;
}

async function run() {
    // One at a time per server, to stay inside the free AI limits
    while (!stopping) {
        const item = await claimNext();
        if (!item) return;
        const start = Date.now();
        try {
            // An item that crashed the server every time would otherwise block the queue forever
            if (item.attempts > MAX_ATTEMPTS) throw new Error("Too many attempts");
            await indexContent(item.id);
            log("info", "Item processed", { item: item.id, ms: Date.now() - start });
        } catch (err: any) {
            log("error", "Could not process item", { item: item.id, reason: err.message });
            const message = err instanceof AiError ? err.message : "Something went wrong while processing this item";
            await pool.query(
                `UPDATE contents SET status = 'failed', status_message = $2, locked_until = NULL
                 WHERE id = $1 AND status = 'pending' AND revision = $3`,
                [item.id, message, item.revision]
            );
        }
    }
}

export async function indexContent(id: string) {
    const { rows } = await pool.query("SELECT title, link, notes, segments, revision FROM contents WHERE id = $1", [id]);
    if (!rows.length) return; // deleted while waiting
    const { title, link, notes } = rows[0] as { title: string | null; link: string | null; notes: string };
    const revision: number = rows[0].revision;
    let segments: Segment[] | null = rows[0].segments;

    let status = "ready";
    let message: string | null = null;
    try {
        if (!segments) {
            segments = await extractText(link ?? "");
            await pool.query("UPDATE contents SET segments = $2 WHERE id = $1", [id, JSON.stringify(segments)]);
        }
    } catch (err: any) {
        const noText = err instanceof NoTextError;
        if (!noText) log("warn", "Could not read a link", { link, reason: err.message });
        const reason = noText ? err.message : "Could not reach the site to read this link";
        message = `${reason}. Add notes to ask about this item.`;
        status = noText ? "no_text" : "failed";
    }

    // Notes are kept apart from the transcript so that they get no video timestamp
    const chunks = [
        ...chunkSegments(notes ? [{ text: notes, start: null }] : []),
        ...chunkSegments(segments ?? []),
    ];
    if (notes.trim()) status = "ready"; // the notes are enough to answer from
    if (!chunks.length && title) chunks.push({ text: title, start: null });

    // The title gives a chunk context that its own words may lack
    const vectors: number[][] = [];
    for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
        const batch = chunks.slice(i, i + BATCH_SIZE).map((chunk) => `${title ?? ""}\n${chunk.text}`);
        vectors.push(...await withRetry(() => embedDocuments(batch)));
        // Long videos take a while, so tell the other servers that this one is still busy
        await pool.query("UPDATE contents SET locked_until = now() + make_interval(mins => $2) WHERE id = $1 AND revision = $3", [id, LOCK_MINUTES, revision]);
    }

    const db = await pool.connect();
    try {
        await db.query("BEGIN");
        // Locks the item, so it cannot be changed or deleted halfway through. If it was changed
        // since we read it, this result is out of date and the item stays pending.
        const item = await db.query("SELECT 1 FROM contents WHERE id = $1 AND revision = $2 FOR UPDATE", [id, revision]);
        if (item.rows.length) {
            await db.query("DELETE FROM content_chunks WHERE content_id = $1", [id]);
            for (const [i, chunk] of chunks.entries()) {
                await db.query(
                    `INSERT INTO content_chunks (content_id, chunk_index, text, start_seconds, embedding)
                     VALUES ($1, $2, $3, $4, $5)`,
                    [id, i, chunk.text, chunk.start, JSON.stringify(vectors[i])]
                );
            }
            await db.query(
                "UPDATE contents SET status = $2, status_message = $3, locked_until = NULL, attempts = 0 WHERE id = $1",
                [id, status, message]
            );
        }
        await db.query("COMMIT");
    } catch (err) {
        await db.query("ROLLBACK").catch(() => {});
        throw err;
    } finally {
        db.release();
    }
}
