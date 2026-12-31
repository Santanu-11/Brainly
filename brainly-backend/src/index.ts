import { app } from "./app";
import { PORT } from "./config";
import { initDb, pool } from "./db";
import { startWorker, stopWorker } from "./indexer";
import { log } from "./log";

async function main() {
    await initDb();
    log("info", "Connected to Postgres");

    const server = app.listen(PORT, (err?: Error) => {
        if (err) {
            log("error", "Could not start the server", { reason: err.message });
            process.exit(1);
        }
        log("info", `Server running on http://localhost:${PORT}`);
        startWorker();
    });

    // A host sends SIGTERM before replacing the server with a new version. Finish what is
    // running first, so that nobody gets an error during a deploy.
    let stopping = false;
    const stop = () => {
        if (stopping) return;
        stopping = true;
        log("info", "Stopping");
        setTimeout(() => process.exit(1), 25_000).unref();
        server.close(async () => {
            await stopWorker();
            await pool.end().catch(() => {});
            process.exit(0);
        });
    };
    process.on("SIGTERM", stop);
    process.on("SIGINT", stop);
}

main().catch((err) => {
    log("error", "Could not connect to the database", { reason: err.message || err.code || err });
    process.exit(1);
});
