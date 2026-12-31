import "dotenv/config";
import { Pool } from "pg";
import bcrypt from "bcryptjs";
import { log } from "./log";
import { migrations } from "./migrations";

export const SALT_ROUNDS = 10;

const connectionString = process.env.DATABASE_URL;

if (!connectionString || connectionString.includes("PASTE_YOUR")) {
    console.error("DATABASE_URL is not set. Paste your Neon connection string into brainly-backend/.env");
    process.exit(1);
}

export const pool = new Pool({
    connectionString,
    connectionTimeoutMillis: 15000,
});

// Neon closes idle connections. Without this handler that would crash the server.
pool.on("error", (err) => {
    log("warn", "Idle database connection closed", { reason: err.message });
});

// Any fixed number, as long as nothing else in this database uses it
const MIGRATION_LOCK = 726_001;

// Brings the database up to date. Safe to run on every start, also by several servers at once:
// the lock makes the others wait, and then they find nothing left to do.
export async function initDb() {
    const db = await pool.connect();
    try {
        await db.query("BEGIN");
        await db.query("SELECT pg_advisory_xact_lock($1)", [MIGRATION_LOCK]);
        await db.query("CREATE TABLE IF NOT EXISTS schema_migrations (id INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())");
        const { rows } = await db.query("SELECT id FROM schema_migrations");
        const done = new Set(rows.map((row) => row.id));
        for (const { id, name, sql } of migrations) {
            if (done.has(id)) continue;
            await db.query(sql);
            await db.query("INSERT INTO schema_migrations (id, name) VALUES ($1, $2)", [id, name]);
            log("info", "Database updated", { migration: id, name });
        }
        await db.query("COMMIT");
    } catch (err) {
        await db.query("ROLLBACK").catch(() => {});
        throw err;
    } finally {
        db.release();
    }
    await hashPlainTextPasswords();
}

// Accounts created before hashing was added still have a plain text password.
// Converts them once; does nothing after that.
async function hashPlainTextPasswords() {
    const { rows } = await pool.query(
        "SELECT id, password FROM users WHERE password !~ '^[$]2[aby][$][0-9]{2}[$].{53}$'"
    );
    for (const user of rows) {
        const passwordHash = await bcrypt.hash(user.password, SALT_ROUNDS);
        await pool.query("UPDATE users SET password = $1 WHERE id = $2", [passwordHash, user.id]);
    }
    if (rows.length) log("info", "Hashed plain text passwords", { count: rows.length });
}
