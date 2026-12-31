import { Answer, answerQuestion, embedQuestion } from "./ai";
import { SearchResult, searchChunks } from "./search";

export const SOURCES_PER_ANSWER = 8;

export interface AskResult extends Answer {
    // Everything the AI was given. Source number n is chunks[n - 1].
    chunks: SearchResult[];
}

// Used by the /ask route and by "npm run eval:answers", so the test measures the real thing
export async function askBrain(userId: string, question: string): Promise<AskResult> {
    const chunks = await searchChunks(userId, question, await embedQuestion(question), SOURCES_PER_ANSWER);
    if (!chunks.length) {
        return { found: false, answer: "Nothing you have saved is related to this question.", sources: [], chunks };
    }
    return { ...await answerQuestion(question, chunks), chunks };
}
