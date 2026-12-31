import { randomUUID } from "crypto";
import type { NextFunction, Request, Response } from "express";

type Level = "info" | "warn" | "error";

// Readable lines on your PC, one JSON object per line in production, which hosts can search.
// Never pass passwords, tokens, questions or notes to this.
export function log(level: Level, message: string, details: Record<string, unknown> = {}) {
    const line = process.env.NODE_ENV === "production"
        ? JSON.stringify({ time: new Date().toISOString(), level, message, ...details })
        : [message, ...Object.entries(details).map(([key, value]) => `${key}=${value}`)].join(" ");
    console[level](line);
}

// Logs every request with its time, and gives it an id that is also sent to the browser,
// so an error a user reports can be found in the log.
export function requestLog(req: Request, res: Response, next: NextFunction) {
    const start = process.hrtime.bigint();
    const id = randomUUID().slice(0, 8);
    res.locals.requestId = id;
    res.setHeader("X-Request-Id", id);
    res.on("finish", () => {
        if (req.path === "/health") return;
        const ms = Math.round(Number(process.hrtime.bigint() - start) / 1e6);
        // The route pattern, not the address: a share link in the address is a secret
        const route = req.route ? `${req.baseUrl}${req.route.path}` : "unknown";
        log(res.statusCode >= 500 ? "error" : "info", "request", { method: req.method, route, status: res.statusCode, ms, id });
    });
    next();
}
