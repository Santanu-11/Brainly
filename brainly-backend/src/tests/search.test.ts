import { skip } from "./testEnv";
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import type { PoolClient } from "pg";

let db: PoolClient;
let userId: string;
let search: (question: string, options?: object) => Promise<string[]>;

// A vector with exactly this similarity to the question's vector
const at = (similarity: number) => [similarity, Math.sqrt(1 - similarity ** 2), ...Array(766).fill(0)];

const passages: [string, number][] = [
    ["The songs of this film are great and the singer is great", 0.7],
    ["The movie is about a soldier and the movie is long", 0.68],
    ["Tickets for the movie are cheap this week", 0.66],
    ["This movie is opening December 5th worldwide", 0.58],
    ["यह सरकारों की कहानी है", 0.52],
    ["The backup password for O'Brien's server is kept in vault QX42", 0.45],
    ["Bread needs flour and water", 0.3],
];

before(async () => {
    if (skip) return;
    const { initDb, pool } = await import("../db");
    const { searchChunks } = await import("../search");
    await initDb();
    db = await pool.connect();
    await db.query("BEGIN");
    const user = await db.query("INSERT INTO users (username, password) VALUES ($1, 'x') RETURNING id", [`test-search-${Date.now()}`]);
    userId = user.rows[0].id;
    const item = await db.query("INSERT INTO contents (title, link, type, user_id) VALUES ('t', 'https://x.com', 'twitter', $1) RETURNING id", [userId]);
    for (const [i, [text, similarity]] of passages.entries()) {
        await db.query("INSERT INTO content_chunks (content_id, chunk_index, text, embedding) VALUES ($1, $2, $3, $4)", [item.rows[0].id, i, text, JSON.stringify(at(similarity))]);
    }
    search = async (question, options = {}) =>
        (await searchChunks(userId, question, at(1), 10, { db, ...options })).map((result) => result.text);
});

after(async () => {
    if (skip) return;
    await db.query("ROLLBACK");
    db.release();
    await (await import("../db")).pool.end();
});

test("matching words lift a passage that meaning alone ranks low", { skip }, async () => {
    const question = "On what date does the movie open worldwide?";
    assert.equal((await search(question, { wordBonus: 0 })).indexOf(passages[3][0]), 3);
    assert.equal((await search(question)).indexOf(passages[3][0]), 1);
});

test("a rare word counts more than common ones", { skip }, async () => {
    const results = await search("the movie QX42", { minScore: 0, wordBonus: 5 });
    assert.equal(results[0], passages[5][0]);
});

test("a strong word match gets in below the similarity limit, unrelated text does not", { skip }, async () => {
    const results = await search("O'Brien server password");
    assert.ok(results.includes(passages[5][0]));
    assert.ok(!results.includes(passages[6][0]));
});

test("Hindi word forms match", { skip }, async () => {
    const place = async (options?: object) => (await search("सरकार की कहानी", options)).indexOf(passages[4][0]);
    assert.equal(await place({ wordBonus: 0 }), 4);
    assert.equal(await place(), 0);
});

test("questions without usable words, or with special characters, still work", { skip }, async () => {
    for (const question of ["???", "what is the", "a' & | ! \\ :* <-> \"b\"", "zzzz"]) {
        assert.deepEqual(await search(question), await search(question, { wordBonus: 0 }), question);
    }
});
