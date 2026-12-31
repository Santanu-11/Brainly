import { skip } from "./testEnv";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import type { AddressInfo } from "node:net";
import { after, before, describe, test } from "node:test";
import jwt from "jsonwebtoken";

describe("API", { skip }, () => {
    let base = "";
    let app: typeof import("../app");
    let db: typeof import("../db");
    let indexer: typeof import("../indexer");
    let server: import("node:http").Server;
    const names: string[] = [];

    before(async () => {
        db = await import("../db");
        app = await import("../app");
        indexer = await import("../indexer");
        // Several servers starting together must not break the database
        await Promise.all([db.initDb(), db.initDb(), db.initDb()]);
        server = app.app.listen(0);
        await new Promise((resolve) => server.once("listening", resolve));
        base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/v1`;
    });

    after(async () => {
        await db.pool.query("DELETE FROM users WHERE username = ANY($1)", [names]);
        server.close();
        await db.pool.end();
    });

    async function call(method: string, path: string, { token, body }: { token?: string; body?: unknown } = {}) {
        const response = await fetch(base + path, {
            method,
            headers: { "Content-Type": "application/json", ...(token && { Authorization: token }) },
            body: body === undefined ? undefined : JSON.stringify(body),
        });
        return { status: response.status, headers: response.headers, body: await response.json().catch(() => null) };
    }

    async function newUser() {
        const username = `test-${randomUUID().slice(0, 12)}`;
        names.push(username);
        const account = { username, password: "correct horse 1" };
        assert.equal((await call("POST", "/signup", { body: account })).status, 200);
        const { body } = await call("POST", "/signin", { body: account });
        return { ...account, token: body.token as string };
    }

    const item = (n: string | number, type = "youtube") => ({ title: `Item ${n}`, link: `https://example.com/${n}`, type });
    const list = async (token: string, query = "") => (await call("GET", `/content${query}`, { token })).body;

    test("sign up and sign in", async () => {
        const user = await newUser();
        assert.ok(user.token);
        const { rows } = await db.pool.query("SELECT password FROM users WHERE username = $1", [user.username]);
        assert.match(rows[0].password, /^\$2/); // hashed, not plain text
        assert.equal((await call("POST", "/signup", { body: { username: user.username, password: "another pass 1" } })).status, 411);
        assert.equal((await call("POST", "/signin", { body: { username: user.username, password: "wrong" } })).status, 401);
    });

    test("the same name signed up 5 times at once gives one account", async () => {
        const body = { username: `test-${randomUUID().slice(0, 12)}`, password: "correct horse 1" };
        names.push(body.username);
        const statuses = (await Promise.all(Array.from({ length: 5 }, () => call("POST", "/signup", { body })))).map((r) => r.status);
        assert.deepEqual(statuses.sort(), [200, 411, 411, 411, 411]);
    });

    test("routes with private data need a valid token", async () => {
        const expired = jwt.sign({ id: randomUUID() }, process.env.JWT_SECRET!, { expiresIn: -10 });
        const forged = jwt.sign({ id: randomUUID() }, "not-the-real-secret-not-the-real-secret");
        const unsigned = jwt.sign({ id: randomUUID() }, "", { algorithm: "none" });
        for (const [method, path] of [["GET", "/content"], ["POST", "/content"], ["PATCH", "/content"], ["DELETE", "/content"],
            ["POST", "/content/process"], ["POST", "/brain/share"], ["POST", "/ask"], ["POST", "/search"], ["POST", "/feedback"], ["GET", "/account"], ["POST", "/account/password"], ["DELETE", "/account"]]) {
            for (const token of [undefined, "nonsense", expired, forged, unsigned]) {
                const { status } = await call(method, path, { token, body: method === "GET" ? undefined : {} });
                assert.equal(status, 401, `${method} ${path}`);
            }
        }
    });

    test("users cannot see or change each other's items", async () => {
        const [a, b] = [await newUser(), await newUser()];
        await call("POST", "/content", { token: a.token, body: { ...item(1), notes: "private" } });
        const { content: [mine] } = await list(a.token);
        const contentId = mine._id;

        assert.deepEqual((await list(b.token)).content, []);
        assert.equal((await call("PATCH", "/content", { token: b.token, body: { contentId, notes: "changed" } })).status, 404);
        assert.equal((await call("POST", "/content/process", { token: b.token, body: { contentId } })).status, 404);
        await call("DELETE", "/content", { token: b.token, body: { contentId } });

        const { content } = await list(a.token);
        assert.equal(content.length, 1);
        assert.equal(content[0].notes, "private");
    });

    test("saving the same link 10 times at once stores it once", async () => {
        const { token } = await newUser();
        // Several rounds, because one round can miss the bug by luck
        const ROUNDS = 15;
        for (let round = 0; round < ROUNDS; round++) {
            const replies = await Promise.all(Array.from({ length: 10 }, () => call("POST", "/content", { token, body: item(`double-${round}`) })));
            assert.deepEqual(replies.map((r) => r.status).sort(), [200, ...Array(9).fill(409)], `round ${round}`);
        }
        assert.equal((await list(token)).content.length, ROUNDS);

        // Another user can still save it
        const other = await newUser();
        assert.equal((await call("POST", "/content", { token: other.token, body: item("double-0") })).status, 200);
    });

    test("bad input is refused", async () => {
        const { token } = await newUser();
        for (const body of [{}, { ...item(1), link: "javascript:alert(1)" }, { ...item(1), type: "other" }, { ...item(1), title: " " },
            { ...item(1), title: { a: 1 } }, { ...item(1), notes: "x".repeat(50_001) }]) {
            assert.equal((await call("POST", "/content", { token, body })).status, 400);
        }
        const attack = "'; DROP TABLE users; --";
        assert.equal((await call("POST", "/content", { token, body: { ...item(1), title: attack } })).status, 200);
        assert.equal((await list(token)).content[0].title, attack);
    });

    test("the list has pages and a type filter", async () => {
        const { token } = await newUser();
        for (let i = 1; i <= 5; i++) await call("POST", "/content", { token, body: item(i, i % 2 ? "youtube" : "twitter") });

        const first = await list(token, "?limit=2");
        assert.deepEqual(first.content.map((c: any) => c.title), ["Item 5", "Item 4"]);
        assert.equal(first.hasMore, true);
        const all = await list(token, "?limit=5");
        assert.equal(all.content.length, 5);
        assert.equal(all.hasMore, false);
        assert.deepEqual((await list(token, "?type=twitter")).content.map((c: any) => c.title), ["Item 4", "Item 2"]);
        assert.equal((await list(token, "?limit=-1&type=bad")).content.length, 5);
    });

    test("sharing: one link, public, without notes, and it can be switched off", async () => {
        const { token, username } = await newUser();
        await call("POST", "/content", { token, body: { ...item(1), notes: "private" } });
        const replies = await Promise.all(Array.from({ length: 10 }, () => call("POST", "/brain/share", { token, body: { share: true } })));
        assert.ok(replies.every((r) => r.status === 200));
        const hashes = new Set(replies.map((r) => r.body.hash));
        assert.equal(hashes.size, 1);
        const [hash] = hashes;

        const shared = await call("GET", `/brain/${hash}`);
        assert.equal(shared.body.username, username);
        assert.equal(shared.body.content.length, 1);
        assert.ok(!JSON.stringify(shared.body).includes("private"));

        await call("POST", "/brain/share", { token, body: { share: false } });
        assert.equal((await call("GET", `/brain/${hash}`)).status, 404);
    });

    test("a second vote on the same question replaces the first", async () => {
        const { token, username } = await newUser();
        const vote = { question: "What is it?", answer: "This [1]." };
        assert.equal((await call("POST", "/feedback", { token, body: { ...vote, helpful: true } })).status, 200);
        assert.equal((await call("POST", "/feedback", { token, body: { ...vote, helpful: false, comment: "wrong" } })).status, 200);
        const { rows } = await db.pool.query(
            "SELECT helpful, comment FROM answer_feedback f JOIN users u ON u.id = f.user_id WHERE username = $1", [username]);
        assert.deepEqual(rows, [{ helpful: false, comment: "wrong" }]);
    });

    test("workers never get the same item, and take over after a crash", async () => {
        const { token, username } = await newUser();
        for (let i = 0; i < 6; i++) await call("POST", "/content", { token, body: item(i) });
        const { rows } = await db.pool.query("SELECT c.id FROM contents c JOIN users u ON u.id = c.user_id WHERE username = $1", [username]);
        const mine = new Set(rows.map((row) => row.id));

        const waiting = async () => (await db.pool.query(
            "SELECT count(*)::int AS n FROM contents WHERE status = 'pending' AND (locked_until IS NULL OR locked_until < now())")).rows[0].n;
        const total = await waiting();
        const claimed = (await Promise.all(Array.from({ length: total + 5 }, () => indexer.claimNext()))).filter((c) => c !== null);
        // SKIP LOCKED can leave some for the next round, but nothing is ever handed out twice
        assert.equal(new Set(claimed.map((c) => c.id)).size, claimed.length);
        for (let next; (next = await indexer.claimNext());) claimed.push(next);
        assert.equal(new Set(claimed.map((c) => c.id)).size, total);
        assert.equal(await indexer.claimNext(), null);

        const [id] = mine;
        await db.pool.query("UPDATE contents SET locked_until = now() - interval '1 second' WHERE id = $1", [id]);
        const again = await indexer.claimNext();
        assert.equal(again?.id, id);
        assert.equal(again?.attempts, 2);
    });

    test("changing the password signs out other devices", async () => {
        const { token, username, password } = await newUser();
        const change = (currentPassword: string, newPassword: string) =>
            call("POST", "/account/password", { token, body: { currentPassword, newPassword } });
        assert.equal((await change("wrong", "a new password 1")).status, 403);
        assert.equal((await change(password, "short")).status, 400);
        const changed = await change(password, "a new password 1");
        assert.equal(changed.status, 200);

        assert.equal((await call("GET", "/account", { token })).status, 401);
        assert.equal((await call("GET", "/account", { token: changed.body.token })).body.username, username);
        assert.equal((await call("POST", "/signin", { body: { username, password } })).status, 401);
        assert.equal((await call("POST", "/signin", { body: { username, password: "a new password 1" } })).status, 200);
    });

    test("deleting an account removes everything and ends the session", async () => {
        const { token, username, password } = await newUser();
        await call("POST", "/content", { token, body: item(1) });
        const { body: { hash } } = await call("POST", "/brain/share", { token, body: { share: true } });
        const { body: account } = await call("GET", "/account", { token });
        assert.deepEqual(account, { username, items: 1, ready: 0, shareHash: hash });

        assert.equal((await call("DELETE", "/account", { token, body: { password: "wrong" } })).status, 403);
        assert.equal((await call("DELETE", "/account", { token, body: { password } })).status, 200);
        assert.equal((await call("GET", "/content", { token })).status, 401);
        assert.equal((await call("GET", `/brain/${hash}`)).status, 404);
        const { rows } = await db.pool.query("SELECT 1 FROM users WHERE username = $1", [username]);
        assert.equal(rows.length, 0);
    });

    test("errors do not reveal how the server works", async () => {
        const response = await fetch(`${base}/signin`, { method: "POST", headers: { "Content-Type": "application/json" }, body: "{bad" });
        assert.equal(response.status, 400);
        assert.deepEqual(await response.json(), { message: "Bad request" });
        assert.equal(response.headers.get("x-powered-by"), null);
        assert.equal(response.headers.get("x-content-type-options"), "nosniff");
        assert.ok(response.headers.get("x-request-id"));
    });

    test("only the app's own website may read replies in a browser", async () => {
        const from = async (origin: string) => (await fetch(`${base}/content`, { headers: { Origin: origin } })).headers.get("access-control-allow-origin");
        assert.equal(await from("http://localhost:5173"), "http://localhost:5173");
        assert.equal(await from("https://evil.example"), null);
    });

    test("health checks answer", async () => {
        const root = base.replace("/api/v1", "");
        assert.equal((await fetch(`${root}/health`)).status, 200);
        assert.equal((await fetch(`${root}/health/ready`)).status, 200);
    });

    // Last, because it uses up the limit for this address
    test("password guessing is stopped after 10 tries", async () => {
        const { username, password } = await newUser();
        let blocked = 0;
        for (let i = 0; i < 12; i++) {
            if ((await call("POST", "/signin", { body: { username, password: `guess ${i}` } })).status === 429) blocked++;
        }
        assert.ok(blocked >= 2);
        assert.equal((await call("POST", "/signin", { body: { username, password } })).status, 429);
    });
});
