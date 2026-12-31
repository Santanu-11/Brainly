// Database changes, in order. Each one runs once and is recorded in schema_migrations.
// Never edit one that has been deployed: add a new one at the end instead.
export const migrations: { id: number; name: string; sql: string }[] = [
    {
        id: 1,
        name: "first tables",
        // Uses IF NOT EXISTS because older databases already have these
        sql: `
        CREATE TABLE IF NOT EXISTS users (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            username TEXT NOT NULL UNIQUE,
            password TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS contents (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            title TEXT,
            link TEXT,
            type TEXT,
            tags TEXT[] NOT NULL DEFAULT '{}',
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );

        CREATE INDEX IF NOT EXISTS contents_user_id_idx ON contents(user_id);

        CREATE TABLE IF NOT EXISTS links (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            hash TEXT NOT NULL UNIQUE,
            user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE
        );

        -- Ask my brain. status is pending, ready, no_text or failed.
        CREATE EXTENSION IF NOT EXISTS vector;

        ALTER TABLE contents ADD COLUMN IF NOT EXISTS notes TEXT NOT NULL DEFAULT '';
        ALTER TABLE contents ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'pending';
        ALTER TABLE contents ADD COLUMN IF NOT EXISTS status_message TEXT;
        -- Text read from the link, kept so that editing notes does not fetch it again
        ALTER TABLE contents ADD COLUMN IF NOT EXISTS segments JSONB;
        -- Set by hand with "npm run reread" when the wrong captions were picked
        ALTER TABLE contents ADD COLUMN IF NOT EXISTS caption_language TEXT;

        CREATE TABLE IF NOT EXISTS content_chunks (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            content_id UUID NOT NULL REFERENCES contents(id) ON DELETE CASCADE,
            chunk_index INTEGER NOT NULL,
            text TEXT NOT NULL,
            start_seconds INTEGER,
            embedding VECTOR(768) NOT NULL,
            UNIQUE (content_id, chunk_index)
        );
        `,
    },
    {
        id: 2,
        name: "job queue, paging and feedback",
        sql: `
        -- revision goes up on every edit, so that slow work on an old version is thrown away
        ALTER TABLE contents ADD COLUMN revision INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE contents ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0;
        ALTER TABLE contents ADD COLUMN locked_until TIMESTAMPTZ;

        CREATE INDEX contents_pending_idx ON contents (created_at) WHERE status = 'pending';
        CREATE INDEX contents_user_created_idx ON contents (user_id, created_at DESC, id);
        DROP INDEX IF EXISTS contents_user_id_idx;

        CREATE TABLE answer_feedback (
            id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            question TEXT NOT NULL,
            answer TEXT NOT NULL,
            helpful BOOLEAN NOT NULL,
            comment TEXT NOT NULL DEFAULT '',
            created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
            -- Voting again on the same question changes the vote
            UNIQUE (user_id, question)
        );
        `,
    },
    {
        id: 3,
        name: "sign out everywhere",
        // Goes up when the password changes. Tokens made before that stop working.
        sql: "ALTER TABLE users ADD COLUMN token_version INTEGER NOT NULL DEFAULT 0;",
    },
    {
        id: 4,
        name: "hybrid search",
        // The words of each chunk, reduced to their stem (opening -> open). Postgres keeps this
        // up to date by itself. Its "hindi" setting handles Hindi and English words.
        sql: "ALTER TABLE content_chunks ADD COLUMN words TSVECTOR GENERATED ALWAYS AS (to_tsvector('hindi', text)) STORED;",
    },
];
