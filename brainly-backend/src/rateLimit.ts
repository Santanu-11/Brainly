import { rateLimit } from "express-rate-limit";

// Counted per IP address and kept in memory, so counts reset when the server restarts.
// Each server counts for itself, so with two servers the real limit is double.
// Behind a proxy (Render, Railway, Nginx...) set TRUST_PROXY=1, see config.ts.

// 10 failed signins per 15 minutes. Successful signins are not counted.
export const signinLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many failed attempts. Try again in 15 minutes." },
});

// 20 new accounts per hour. Rejected signups are not counted.
export const signupLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    limit: 20,
    skipFailedRequests: true,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many signups. Try again in an hour." },
});

// 20 questions or searches per 10 minutes, counted per signed-in user. Each one uses the AI limit.
export const askLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    limit: 20,
    keyGenerator: (req) => req.userId!,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many questions. Try again in a few minutes." },
});

// 10 wrong passwords per 15 minutes in the account settings, counted per signed-in user
export const passwordLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    keyGenerator: (req) => req.userId!,
    standardHeaders: true,
    legacyHeaders: false,
    message: { message: "Too many failed attempts. Try again in 15 minutes." },
});
