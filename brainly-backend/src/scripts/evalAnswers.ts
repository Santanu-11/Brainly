// npm run eval:answers -- <username>
// Asks the app every test question and grades the answers.
//   eval/questions.json     questions your saved items answer
//   eval/unanswerable.json  questions they do not answer, where the app should say so
// Every answer and grade is written to eval/results.json for you to check.
import { existsSync, readFileSync, writeFileSync } from "fs";
import { z } from "zod";
import { AiError, judgeAnswers, squash, Verdict, withRetry } from "../ai";
import { askBrain } from "../ask";
import { pool } from "../db";

const RESULTS_FILE = "eval/results.json";
const JUDGE_BATCH = 3;

interface Result {
    question: string;
    // Part of the right item's title or link. Missing for unanswerable questions.
    expect?: string;
    outcome?: string;
    found: boolean;
    answer: string;
    rightItemGiven?: boolean; // the search handed the right item to the AI
    rightItemCited?: boolean; // the AI used it in the answer
    // One of the passages given to the AI holds the exact words with the answer
    passageGiven?: boolean;
    verdict?: Verdict;
    sources: { title: string; link: string; text: string }[];
    // Everything the AI was given, kept only when it said "not found", to see why
    given?: { title: string; similarity: number; text: string }[];
}

const answerableSchema = z.array(z.object({ question: z.string().min(3), expect: z.string().min(1), evidence: z.string().optional() })).min(1);
const unanswerableSchema = z.array(z.object({ question: z.string().min(3) })).min(1);

function readQuestions<T>(file: string, schema: z.ZodType<T>): T {
    if (!existsSync(file)) throw new Error(`${file} is missing`);
    try {
        return schema.parse(JSON.parse(readFileSync(file, "utf8")));
    } catch {
        throw new Error(`${file} does not have the expected format`);
    }
}

function getOutcome({ expect, found, verdict }: Result): string {
    if (expect) {
        if (!found) return "not found";
        if (!verdict!.supported) return "unsupported";
        return verdict!.answersQuestion ? "correct" : "off target";
    }
    if (!found) return "said not found";
    if (!verdict!.supported) return "unsupported";
    // The answer is in a saved item after all, so this was not a fair question
    return verdict!.answersQuestion ? "covered after all" : "gave related facts";
}

async function main() {
    const args = process.argv.slice(2);
    const username = args.find((arg) => !arg.startsWith("--"));
    if (!username) throw new Error("Add your username: npm run eval:answers -- <username>");

    const questions: { question: string; expect?: string; evidence?: string }[] = [
        ...readQuestions("eval/questions.json", answerableSchema),
        ...readQuestions("eval/unanswerable.json", unanswerableSchema),
    ];
    const { rows } = await pool.query("SELECT id FROM users WHERE username = $1", [username]);
    if (!rows.length) throw new Error(`There is no user called "${username}"`);

    // Continue a run that was cut short, for example by the daily AI limit
    let results: Result[] = [];
    if (existsSync(RESULTS_FILE) && !args.includes("--restart")) {
        const saved = JSON.parse(readFileSync(RESULTS_FILE, "utf8"));
        if (!saved.complete && saved.username === username) {
            results = saved.results.filter((r: Result) => questions.some((q) => q.question === r.question && q.expect === r.expect));
            if (results.length) console.log(`Continuing the last run: ${results.length} of ${questions.length} already answered`);
        }
    }
    const save = (complete: boolean) =>
        writeFileSync(RESULTS_FILE, JSON.stringify({ username, complete, results }, null, 2) + "\n");

    try {
        for (const { question, expect, evidence } of questions) {
            if (results.some((r) => r.question === question && r.expect === expect)) continue;
            const reply = await withRetry(() => askBrain(rows[0].id, question));
            const cited = reply.sources.map((n) => reply.chunks[n - 1]);
            const isRight = (c: { title: string; link: string }) =>
                [c.title, c.link].some((text) => text?.toLowerCase().includes(expect!.toLowerCase()));

            results.push({
                question,
                expect,
                found: reply.found,
                answer: reply.answer,
                ...(expect && { rightItemGiven: reply.chunks.some(isRight), rightItemCited: cited.some(isRight) }),
                ...(evidence && { passageGiven: reply.chunks.some((c) => squash(c.text).includes(squash(evidence))) }),
                ...(!reply.found && { given: reply.chunks.map(({ title, similarity, text }) => ({ title, similarity, text })) }),
                sources: cited.map(({ title, link, text }) => ({ title, link, text })),
            });
            save(false);
            console.log(`Asked ${results.length}/${questions.length}  ${question}`);
        }

        const ungraded = results.filter((r) => r.found && !r.verdict);
        for (let i = 0; i < ungraded.length; i += JUDGE_BATCH) {
            const batch = ungraded.slice(i, i + JUDGE_BATCH);
            console.log(`Grading ${i + 1}-${i + batch.length} of ${ungraded.length} (can take a minute or two)`);
            const verdicts = await withRetry(() => judgeAnswers(
                batch.map(({ question, answer, sources }) => ({
                    question, answer, sources: sources.map(({ title, text }) => ({ title, text })),
                }))
            ));
            batch.forEach((result, n) => { result.verdict = verdicts[n]; });
            save(false);
        }
    } catch (err) {
        if (err instanceof AiError) {
            throw new Error(`${err.message}\nProgress is saved. Run the same command later to continue. If the daily limit is used up, that means tomorrow.`);
        }
        throw err;
    }

    results.forEach((result) => { result.outcome = getOutcome(result); });
    save(true);
    report(results);
}

function report(results: Result[]) {
    const answerable = results.filter((r) => r.expect);
    const unanswerable = results.filter((r) => !r.expect && r.outcome !== "covered after all");
    const covered = results.filter((r) => r.outcome === "covered after all");
    const count = (list: Result[], test: (r: Result) => unknown) => {
        const n = list.filter(test).length;
        return `${n} of ${list.length}${list.length ? ` (${Math.round((n / list.length) * 100)}%)` : ""}`;
    };
    const is = (outcome: string) => (r: Result) => r.outcome === outcome;

    const toCheck = results.filter((r) => !["correct", "said not found"].includes(r.outcome!));
    if (toCheck.length) console.log("\n--- Check these yourself ---");
    for (const r of toCheck) {
        console.log(`\n[${r.outcome}] ${r.question}\n  answer: ${r.answer}`);
        if (r.verdict) console.log(`  grader: ${r.verdict.reason}`);
        if (r.rightItemGiven === false) console.log("  cause:  the search did not give the right item to the AI");
        else if (r.passageGiven === false) console.log("  cause:  right item, but the search missed the passage with the answer");
    }

    console.log(`\n--- Questions your items answer (${answerable.length}) ---`);
    console.log(`Correct and supported:   ${count(answerable, is("correct"))}`);
    console.log(`Said not found:          ${count(answerable, is("not found"))}`);
    console.log(`Did not really answer:   ${count(answerable, is("off target"))}`);
    console.log(`Unsupported claims:      ${count(answerable, is("unsupported"))}`);
    console.log(`Right item given to AI:  ${count(answerable, (r) => r.rightItemGiven)}`);
    const withPassage = answerable.filter((r) => r.passageGiven !== undefined);
    if (withPassage.length) console.log(`Right passage given:     ${count(withPassage, (r) => r.passageGiven)}`);
    console.log(`Right item cited:        ${count(answerable, (r) => r.rightItemCited)}`);

    console.log(`\n--- Questions your items do not answer (${unanswerable.length}) ---`);
    console.log(`Said not found:          ${count(unanswerable, is("said not found"))}`);
    console.log(`Gave related facts only: ${count(unanswerable, is("gave related facts"))}`);
    console.log(`Unsupported claims:      ${count(unanswerable, is("unsupported"))}`);
    if (covered.length) {
        console.log(`\nNot counted: ${covered.length} question(s) that a saved item does answer. Remove them from eval/unanswerable.json.`);
    }
    console.log(`\nThe grader is an AI too and can be wrong. Read some of the answers in ${RESULTS_FILE}.`);
}

main()
    .catch((err) => {
        console.error(err.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
