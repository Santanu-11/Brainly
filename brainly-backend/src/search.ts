import type { Pool, PoolClient } from "pg";
import { pool } from "./db";

// Chunks that score less than this are dropped. The score is the similarity in meaning
// (1 = same, 0 = unrelated) plus the word bonus below. It is low on purpose: the AI still
// decides whether the chunks answer the question.
const MIN_SCORE = 0.5;

// The most that matching words can add to the score. A chunk gets all of it when it has every
// word of the question. Compare with meaning only: "npm run eval:search".
const WORD_BONUS = 0.2;

export interface SearchResult {
    contentId: string;
    title: string;
    link: string;
    type: string;
    text: string;
    start: number | null;
    similarity: number;
}

interface SearchOptions {
    db?: Pool | PoolClient;
    minScore?: number;
    wordBonus?: number;
}

// Hybrid search: meaning finds text that says the same in other words, and matching words
// finds names, dates and numbers, which hardly change the meaning of a long passage.
// Always limited to one user's items. Every search must go through here.
export async function searchChunks(
    userId: string,
    question: string,
    embedding: number[],
    limit: number,
    { db = pool, minScore = MIN_SCORE, wordBonus = WORD_BONUS }: SearchOptions = {},
): Promise<SearchResult[]> {
    // <=> is cosine distance. Without an index Postgres compares every chunk of this
    // user, which is exact and fast enough for thousands of them.
    const { rows } = await db.query(
        `WITH mine AS MATERIALIZED (
            SELECT k.id, k.content_id, k.text, k.start_seconds, k.words,
                   1 - (k.embedding <=> $3::vector) AS similarity
            FROM content_chunks k
            JOIN contents c ON c.id = k.content_id
            WHERE c.user_id = $1
         ),
         terms AS (
            SELECT unnest(tsvector_to_array(to_tsvector('hindi', $2))) AS word
         ),
         hits AS MATERIALIZED (
            SELECT mine.id, terms.word
            FROM mine
            CROSS JOIN LATERAL unnest(tsvector_to_array(mine.words)) AS chunk(word)
            JOIN terms ON terms.word = chunk.word
         ),
         -- A word that few chunks have says more than one that is everywhere (the BM25 formula)
         weights AS (
            SELECT word, ln(1 + ((SELECT count(*) FROM mine) - count(hits.id) + 0.5) / (count(hits.id) + 0.5)) AS weight
            FROM terms LEFT JOIN hits USING (word)
            GROUP BY word
         ),
         matches AS (
            SELECT hits.id, sum(weight) / (SELECT sum(weight) FROM weights) AS share
            FROM hits JOIN weights USING (word)
            GROUP BY hits.id
         ),
         scored AS (
            SELECT mine.*, similarity + $5::float8 * coalesce(share, 0) AS score
            FROM mine LEFT JOIN matches USING (id)
         )
         SELECT c.id AS "contentId", c.title, c.link, c.type,
                s.text, s.start_seconds AS start, s.similarity
         FROM scored s
         JOIN contents c ON c.id = s.content_id
         WHERE s.score >= $6
         ORDER BY s.score DESC
         LIMIT $4`,
        [userId, question, JSON.stringify(embedding), limit, wordBonus, minScore]
    );
    return rows;
}

// Keeps only the best chunk of each saved item.
export function bestPerItem(results: SearchResult[], limit: number): SearchResult[] {
    const seen = new Set<string>();
    return results.filter((result) => {
        if (seen.has(result.contentId)) return false;
        seen.add(result.contentId);
        return true;
    }).slice(0, limit);
}
