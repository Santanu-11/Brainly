import { skip } from "./testEnv";
import assert from "node:assert/strict";
import { after, test } from "node:test";

test("search never returns another user's items", { skip }, async () => {
    const { initDb, pool } = await import("../db");
    const { searchChunks } = await import("../search");
    after(() => pool.end());
    await initDb();
    const db = await pool.connect();
    try {
        await db.query("BEGIN");
        const vector = [1, ...Array(767).fill(0)];
        const users: string[] = [];
        for (const name of ["a", "b"]) {
            const user = await db.query("INSERT INTO users (username, password) VALUES ($1, 'x') RETURNING id", [`test-${name}-${Date.now()}`]);
            const item = await db.query("INSERT INTO contents (title, link, type, user_id) VALUES ($1, 'https://x.com', 'twitter', $2) RETURNING id", [`secret of ${name}`, user.rows[0].id]);
            await db.query("INSERT INTO content_chunks (content_id, chunk_index, text, embedding) VALUES ($1, 0, $2, $3)", [item.rows[0].id, `secret of ${name}`, JSON.stringify(vector)]);
            users.push(user.rows[0].id);
        }
        const results = await searchChunks(users[0], "secret of b", vector, 10, { db });
        assert.deepEqual(results.map((result) => result.title), ["secret of a"]);
        assert.ok(Math.abs(results[0].similarity - 1) < 1e-6);
    } finally {
        await db.query("ROLLBACK");
        db.release();
    }
});
