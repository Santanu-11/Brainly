// npm run feedback
// Shows how users rated the answers, and the latest ones they found unhelpful.
import { initDb, pool } from "../db";

async function main() {
    await initDb();
    const { rows: [total] } = await pool.query(
        "SELECT count(*)::int AS votes, count(*) FILTER (WHERE helpful)::int AS helpful FROM answer_feedback"
    );
    if (!total.votes) {
        console.log("No votes yet");
        return;
    }
    console.log(`Helpful: ${total.helpful} of ${total.votes} (${Math.round((total.helpful / total.votes) * 100)}%)`);
    const { rows } = await pool.query(
        "SELECT question, answer, comment, created_at FROM answer_feedback WHERE NOT helpful ORDER BY created_at DESC LIMIT 20"
    );
    for (const row of rows) {
        console.log(`\n${row.created_at.toISOString().slice(0, 10)}  ${row.question}\n  answer:  ${row.answer}${row.comment ? `\n  comment: ${row.comment}` : ""}`);
    }
    if (rows.length) console.log("\nTurn these into test questions in eval/questions.json, fix the cause, and run the evals again.");
}

main()
    .catch((err) => {
        console.error(err.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
