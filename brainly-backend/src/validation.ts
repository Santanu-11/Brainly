import { NextFunction, Request, Response } from "express";
import { z } from "zod";

const newPassword = z.string("Password is required")
    .min(8, "Password must be at least 8 characters")
    // bcrypt only uses the first 72 bytes
    .refine((p) => Buffer.byteLength(p) <= 72, "Password is too long");

export const signupSchema = z.object({
    username: z.string("Username is required").trim()
        .min(3, "Username must be at least 3 characters")
        .max(30, "Username must be at most 30 characters"),
    password: newPassword,
});

// Signin only checks that something was sent, so the rules above can change
// later without locking out existing users.
export const signinSchema = z.object({
    username: z.string("Username is required").trim().min(1, "Username is required"),
    password: z.string("Password is required").min(1, "Password is required"),
});

const notes = z.string("Notes must be text").trim().max(50_000, "Notes must be at most 50,000 characters");

export const contentSchema = z.object({
    title: z.string("Title is required").trim()
        .min(1, "Title is required")
        .max(200, "Title must be at most 200 characters"),
    link: z.url({ protocol: /^https?$/, error: "Enter a full link starting with http:// or https://" }),
    type: z.enum(["youtube", "twitter"], "Type must be youtube or twitter"),
    notes: notes.default(""),
});

export const updateNotesSchema = z.object({
    contentId: z.uuid("Invalid contentId"),
    notes,
});

export const questionSchema = z.object({
    question: z.string("Type a question").trim()
        .min(3, "Type a longer question")
        .max(500, "Question must be at most 500 characters"),
});

// Used to delete an item or process it again
export const contentIdSchema = z.object({
    contentId: z.uuid("Invalid contentId"),
});

export const changePasswordSchema = z.object({
    currentPassword: z.string("Current password is required").min(1, "Current password is required"),
    newPassword,
});

export const deleteAccountSchema = z.object({
    password: z.string("Password is required").min(1, "Password is required"),
});

export const feedbackSchema = z.object({
    question: z.string().trim().min(3).max(500),
    answer: z.string().trim().min(1).max(10_000),
    helpful: z.boolean(),
    comment: z.string().trim().max(1000, "Comment must be at most 1000 characters").default(""),
});

// Wrong values fall back to the defaults instead of giving an error
export const listSchema = z.object({
    limit: z.coerce.number().int().min(1).max(1000).catch(100),
    type: z.enum(["youtube", "twitter"]).optional().catch(undefined),
});

export const shareSchema = z.object({
    share: z.boolean("share must be true or false"),
});

// Rejects the request with a 400 unless the body matches the schema.
export const validate = (schema: z.ZodType) => (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body ?? {});
    if (!result.success) {
        res.status(400).json({
            message: result.error.issues[0].message
        })
        return;
    }
    req.body = result.data;
    next();
}
