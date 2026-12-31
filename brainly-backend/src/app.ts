import express, { NextFunction, Request, Response } from "express";
import compression from "compression";
import helmet from "helmet";
import { random } from "./utils";
import { brainRouter } from "./brain";
import { wakeWorker } from "./indexer";
import { log, requestLog } from "./log";
import bcrypt from "bcryptjs";
import { pool, SALT_ROUNDS } from "./db";
import { CORS_ORIGINS, TRUST_PROXY } from "./config";
import { createToken, forgetTokenVersion, userMiddleware } from "./middleware";
import { passwordLimiter, signinLimiter, signupLimiter } from "./rateLimit";
import { validate, signupSchema, signinSchema, contentSchema, contentIdSchema, updateNotesSchema, shareSchema, feedbackSchema, listSchema, changePasswordSchema, deleteAccountSchema } from "./validation";
import cors from "cors";

export const app = express();

app.set("trust proxy", TRUST_PROXY);
app.use(requestLog);
app.use(helmet());
app.use(compression());
app.use(cors({ origin: CORS_ORIGINS, exposedHeaders: ["X-Request-Id"] }));

// "Is the server up?" for the host. It does not touch the database, so frequent
// checks do not keep Neon awake.
app.get("/health", (req, res) => {
    res.json({ status: "ok" })
})

// "Can it do its job?" for you, after a deploy
app.get("/health/ready", async (req, res) => {
    try {
        await pool.query("SELECT 1");
        res.json({ status: "ok" })
    } catch {
        res.status(503).json({ status: "database unavailable" })
    }
})

// Large enough for 50,000 characters of notes in any language
app.use(express.json({ limit: "300kb" }));

app.use("/api/v1", brainRouter);



app.post("/api/v1/signup", signupLimiter, validate(signupSchema), async (req,res) => {
    const username = req.body.username;
    const password = req.body.password;

    try{
        const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
        await pool.query(
        "INSERT INTO users (username, password) VALUES ($1, $2)",
        [username, passwordHash]
    )

    res.json({
        message: "User signed up"
    })}
    catch(err: any){
        // 23505 = unique violation, i.e. the username is taken
        if (err.code === "23505") {
            res.status(411).json({
                message: "User already exists"
            })
            return;
        }
        log("error", "Signup failed", { reason: err.message, id: res.locals.requestId });
        res.status(500).json({
            message: "Could not sign up"
        })
    }
})

app.post("/api/v1/signin", signinLimiter, validate(signinSchema), async (req,res)=>{
    const username = req.body.username;
    const password = req.body.password;
    const { rows } = await pool.query(
        "SELECT id, password, token_version FROM users WHERE username = $1",
        [username]
    )
    const existingUser = rows[0];
    if (existingUser && await bcrypt.compare(password, existingUser.password)) {
        const token = createToken(existingUser.id, existingUser.token_version)

        res.json({
            token
        })
    } else {
        res.status(401).json({
            message: "Incorrect username or password"
        })
    }
})

app.post("/api/v1/content", userMiddleware, validate(contentSchema), async (req,res)=>{
    const link = req.body.link;
    const type = req.body.type;
    const db = await pool.connect();
    let added: boolean;
    try {
        await db.query("BEGIN");
        // Two clicks at the same moment wait for each other here, so the second one sees the first
        await db.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`${req.userId} ${link}`]);
        const { rowCount } = await db.query(
            `INSERT INTO contents (link, type, title, notes, user_id)
             SELECT $1, $2, $3, $4, $5
             WHERE NOT EXISTS (SELECT 1 FROM contents WHERE user_id = $5 AND link = $1)`,
            [link, type, req.body.title, req.body.notes, req.userId]
        );
        await db.query("COMMIT");
        added = Boolean(rowCount);
    } catch (err) {
        await db.query("ROLLBACK").catch(() => {});
        throw err;
    } finally {
        db.release();
    }
    if (!added) {
        res.status(409).json({
            message: "You have already saved this link"
        })
        return;
    }
    // Runs in the background, so saving stays fast
    wakeWorker();

    res.json({
        message: "content added"
    })
})

app.get("/api/v1/content", userMiddleware, async (req,res) => {
    const { limit, type } = listSchema.parse(req.query);
    const { rows } = await pool.query(
        `SELECT c.id AS "_id", c.title, c.link, c.type, c.tags,
                c.notes, c.status, c.status_message AS "statusMessage",
                json_build_object('_id', u.id, 'username', u.username) AS "userId"
         FROM contents c
         JOIN users u ON u.id = c.user_id
         WHERE c.user_id = $1 AND ($2::text IS NULL OR c.type = $2)
         ORDER BY c.created_at DESC, c.id
         LIMIT $3`,
        // One more than asked for, to know if there are more
        [req.userId, type ?? null, limit + 1]
    )
    res.json({
        content: rows.slice(0, limit),
        hasMore: rows.length > limit
    })
})

app.patch("/api/v1/content", userMiddleware, validate(updateNotesSchema), async (req,res) => {
    const { contentId, notes } = req.body;
    const { rowCount } = await pool.query(
        `UPDATE contents SET notes = $3, status = 'pending', status_message = NULL,
                revision = revision + 1, attempts = 0, locked_until = NULL
         WHERE id = $1 AND user_id = $2`,
        [contentId, req.userId, notes]
    )
    if (!rowCount) {
        res.status(404).json({
            message: "Item not found"
        })
        return;
    }
    wakeWorker();

    res.json({
        message: "Notes saved"
    })
})

// Try again to read the text of an item
app.post("/api/v1/content/process", userMiddleware, validate(contentIdSchema), async (req,res) => {
    const { contentId } = req.body;
    const { rowCount } = await pool.query(
        `UPDATE contents SET status = 'pending', status_message = NULL,
                revision = revision + 1, attempts = 0, locked_until = NULL
         WHERE id = $1 AND user_id = $2`,
        [contentId, req.userId]
    )
    if (!rowCount) {
        res.status(404).json({
            message: "Item not found"
        })
        return;
    }
    wakeWorker();

    res.json({
        message: "Processing"
    })
})

app.delete("/api/v1/content", userMiddleware, validate(contentIdSchema), async (req,res) => {
    const contentId = req.body.contentId;

    await pool.query(
        "DELETE FROM contents WHERE id::text = $1 AND user_id = $2",
        [contentId, req.userId]
    )

    res.json({
        message: "Deleted"
    })
})

app.post("/api/v1/brain/share", userMiddleware, validate(shareSchema), async (req, res)=>{
    const share = req.body.share;
    if (share) {
        // One statement that creates the link or returns the existing one, so that two
        // requests at the same moment cannot both try to create it
        const { rows } = await pool.query(
            `INSERT INTO links (user_id, hash) VALUES ($1, $2)
             ON CONFLICT (user_id) DO UPDATE SET hash = links.hash
             RETURNING hash`,
            [req.userId, random(16)]
        );
        const { hash } = rows[0];

        res.json({
            hash
        })
    } else {
        await pool.query(
            "DELETE FROM links WHERE user_id = $1",
            [req.userId]
        );

        res.json({
            message: "Remove link"
        })
    }
})

// Public on purpose: anyone with the link can read, without signing in
app.get("/api/v1/brain/:shareLink", async (req,res) =>{
    const hash = req.params.shareLink;

    const { rows: links } = await pool.query(
        "SELECT user_id FROM links WHERE hash = $1",
        [hash]
    );
    const link = links[0];

    if (!link) {
        res.status(404).json({
            message: "This link does not exist or is no longer shared"
        })
        return;
    }
    //userId
    const { rows: content } = await pool.query(
        `SELECT id AS "_id", title, link, type, tags
         FROM contents
         WHERE user_id = $1
         ORDER BY created_at`,
        [link.user_id]
    )

    const { rows: users } = await pool.query(
        "SELECT username FROM users WHERE id = $1",
        [link.user_id]
    )
    const user = users[0];
    
    if (!user) {
        res.status(411).json({
            message: "user not found, error should ideally not happen"
        })
        return;
    }

    res.json({
        username: user.username,
        content: content
    })
})

app.get("/api/v1/account", userMiddleware, async (req,res) => {
    const { rows } = await pool.query(
        `SELECT u.username,
                (SELECT count(*)::int FROM contents WHERE user_id = u.id) AS items,
                (SELECT count(*)::int FROM contents WHERE user_id = u.id AND status = 'ready') AS ready,
                (SELECT hash FROM links WHERE user_id = u.id) AS "shareHash"
         FROM users u WHERE u.id = $1`,
        [req.userId]
    )
    res.json(rows[0])
})

async function isCurrentPassword(userId: string, password: string): Promise<boolean> {
    const { rows } = await pool.query("SELECT password FROM users WHERE id = $1", [userId]);
    return Boolean(rows[0]) && bcrypt.compare(password, rows[0].password);
}

// Signs out every other device and gives this one a new token
app.post("/api/v1/account/password", userMiddleware, passwordLimiter, validate(changePasswordSchema), async (req,res) => {
    const userId = req.userId!;
    if (!await isCurrentPassword(userId, req.body.currentPassword)) {
        res.status(403).json({
            message: "Current password is not correct"
        })
        return;
    }
    const { rows } = await pool.query(
        "UPDATE users SET password = $2, token_version = token_version + 1 WHERE id = $1 RETURNING token_version",
        [userId, await bcrypt.hash(req.body.newPassword, SALT_ROUNDS)]
    )
    forgetTokenVersion(userId);
    res.json({
        token: createToken(userId, rows[0].token_version)
    })
})

// Everything that belongs to the user goes with the account (ON DELETE CASCADE)
app.delete("/api/v1/account", userMiddleware, passwordLimiter, validate(deleteAccountSchema), async (req,res) => {
    const userId = req.userId!;
    if (!await isCurrentPassword(userId, req.body.password)) {
        res.status(403).json({
            message: "Password is not correct"
        })
        return;
    }
    await pool.query("DELETE FROM users WHERE id = $1", [userId]);
    forgetTokenVersion(userId);
    res.json({
        message: "Account deleted"
    })
})

// A vote on an answer. Kept with the question, so that bad answers can become test questions.
app.post("/api/v1/feedback", userMiddleware, validate(feedbackSchema), async (req,res) => {
    const { question, answer, helpful, comment } = req.body;
    await pool.query(
        `INSERT INTO answer_feedback (user_id, question, answer, helpful, comment)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (user_id, question)
         DO UPDATE SET answer = $3, helpful = $4, comment = $5, created_at = now()`,
        [req.userId, question, answer, helpful, comment]
    )
    res.json({
        message: "Thanks for the feedback"
    })
})

// Last handler: log the details here, never send them to the client.
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) return next(err);
    const status = err.status >= 400 && err.status < 500 ? err.status : 500;
    if (status === 500) log("error", "Unexpected error", { reason: err.stack ?? err, id: res.locals.requestId });
    res.status(status).json({
        message: status === 500 ? "Something went wrong" : "Bad request"
    })
})
