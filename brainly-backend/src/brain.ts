import { Router } from "express";
import { AiError, embedQuestion } from "./ai";
import { askBrain } from "./ask";
import { userMiddleware } from "./middleware";
import { askLimiter } from "./rateLimit";
import { bestPerItem, searchChunks } from "./search";
import { questionSchema, validate } from "./validation";

const SEARCH_RESULTS = 10;

export const brainRouter = Router();

// Find saved items by meaning and matching words, without an AI answer
brainRouter.post("/search", userMiddleware, askLimiter, validate(questionSchema), async (req, res) => {
    const embedding = await embedQuestion(req.body.question);
    const results = await searchChunks(req.userId!, req.body.question, embedding, 100);
    res.json({
        results: bestPerItem(results, SEARCH_RESULTS)
    })
})

brainRouter.post("/ask", userMiddleware, askLimiter, validate(questionSchema), async (req, res) => {
    const reply = await askBrain(req.userId!, req.body.question);
    res.json({
        found: reply.found,
        answer: reply.answer,
        sources: reply.sources.map((number) => ({ number, ...reply.chunks[number - 1] }))
    })
})

// AI problems have a message the user can act on
brainRouter.use((err: any, req: any, res: any, next: any) => {
    if (!(err instanceof AiError)) return next(err);
    res.status(err.status).json({
        message: err.message
    })
})
