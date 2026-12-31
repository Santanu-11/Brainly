import { NextFunction, Request, Response } from "express";
import jwt, { JwtPayload } from "jsonwebtoken";
import { JWT_EXPIRES_IN, JWT_SECRET } from "./config";
import { pool } from "./db";

// Remembered for a short time, so that not every request needs an extra trip to the
// database. With several servers, the others notice a change after this time.
const REMEMBER_MS = 30_000;
const versions = new Map<string, { version: number | null; until: number }>();

// Null means that the account no longer exists
async function getTokenVersion(userId: string): Promise<number | null> {
    const known = versions.get(userId);
    if (known && known.until > Date.now()) return known.version;
    const { rows } = await pool.query("SELECT token_version FROM users WHERE id::text = $1", [userId]);
    const version = rows[0]?.token_version ?? null;
    if (versions.size > 10_000) versions.clear();
    versions.set(userId, { version, until: Date.now() + REMEMBER_MS });
    return version;
}

// Call after a password change or when an account is deleted
export const forgetTokenVersion = (userId: string) => versions.delete(userId);

export const createToken = (userId: string, version: number) =>
    jwt.sign({ id: userId, v: version }, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });

export const userMiddleware = async (req: Request, res: Response, next: NextFunction) =>{
    let user: JwtPayload | null = null;
    try {
        // Throws if the token is missing, invalid or expired
        user = jwt.verify(req.headers["authorization"] as string, JWT_SECRET) as JwtPayload;
    } catch { /* answered below */ }

    // Tokens from before versions existed count as version 0
    if (!user || await getTokenVersion(user.id) !== (user.v ?? 0)) {
        res.status(401).json({
            message: "You are not logged in"
        })
        return;
    }
    req.userId = user.id;
    next();
}
