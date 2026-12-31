// npm run check
// Tests every outside service that Ask my brain needs, and says which one fails.
import { answerQuestion, embedQuestion } from "../ai";
import { extractText } from "../extract";

const checks: [string, () => Promise<string>][] = [
    ["Gemini embeddings", async () => `${(await embedQuestion("What is a second brain?")).length} numbers`],
    ["Gemini answers", async () => {
        const reply = await answerQuestion("What colour is the test car?", [{ title: "Test", text: "The test car is green." }]);
        if (!reply.found) throw new Error(`Unexpected reply: ${reply.answer}`);
        return reply.answer;
    }],
    ["YouTube transcript", async () => `${(await extractText("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).length} lines`],
    ["Tweet text", async () => (await extractText("https://twitter.com/jack/status/20"))[0].text],
];

(async () => {
    let failed = 0;
    for (const [name, check] of checks) {
        try {
            console.log(`OK    ${name}: ${await check()}`);
        } catch (err: any) {
            failed++;
            console.log(`FAIL  ${name}: ${err.message}`);
        }
    }
    process.exit(failed ? 1 : 0);
})();
