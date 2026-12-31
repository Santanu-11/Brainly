// npm run load -- <username>
// Opens the dashboard list again and again as 20 visitors at once, for 10 seconds, and shows
// how fast the server answers. Start the server first. It only reads data.
import jwt from "jsonwebtoken";
import { JWT_SECRET, PORT } from "../config";
import { pool } from "../db";

const VISITORS = 20;
const SECONDS = 10;

async function main() {
    const username = process.argv[2];
    if (!username) throw new Error("Add your username: npm run load -- <username>");
    const { rows } = await pool.query("SELECT id FROM users WHERE username = $1", [username]);
    if (!rows.length) throw new Error(`There is no user called "${username}"`);

    const url = `http://localhost:${PORT}/api/v1/content?limit=24`;
    const headers = { Authorization: jwt.sign({ id: rows[0].id }, JWT_SECRET, { expiresIn: "5m" }) };
    const times: number[] = [];
    let failed = 0;
    const end = Date.now() + SECONDS * 1000;
    await Promise.all(Array.from({ length: VISITORS }, async () => {
        while (Date.now() < end) {
            const start = performance.now();
            const response = await fetch(url, { headers }).catch(() => null);
            await response?.arrayBuffer();
            if (response?.ok) times.push(performance.now() - start);
            else failed++;
        }
    }));
    if (!times.length) throw new Error("No answers. Is the server running? Start it with: npm run dev");

    times.sort((a, b) => a - b);
    const percentile = (p: number) => Math.round(times[Math.min(times.length - 1, Math.floor(times.length * p))]);
    console.log(`${Math.round(times.length / SECONDS)} requests per second with ${VISITORS} visitors at once`);
    console.log(`Half of them took under ${percentile(0.5)} ms, 95% under ${percentile(0.95)} ms, 99% under ${percentile(0.99)} ms`);
    console.log(`Failed: ${failed}`);
}

main()
    .catch((err) => {
        console.error(err.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
