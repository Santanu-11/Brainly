export interface Segment {
    text: string;
    // Seconds from the start of the video, or null for tweets and notes
    start: number | null;
}

const MAX_CHARS = 1200;
const OVERLAP_CHARS = 200;

// Splits one long piece of text at a sentence end if possible, otherwise at a space.
function splitLongText(text: string, maxChars: number): string[] {
    const parts: string[] = [];
    let rest = text;
    while (rest.length > maxChars) {
        const window = rest.slice(0, maxChars);
        const sentenceEnd = Math.max(...[". ", "? ", "! ", "। ", "\n"].map((mark) => window.lastIndexOf(mark)));
        const space = window.lastIndexOf(" ");
        const cut = sentenceEnd > maxChars / 2 ? sentenceEnd + 1 : space > 0 ? space : maxChars;
        parts.push(rest.slice(0, cut).trim());
        rest = rest.slice(cut).trim();
    }
    if (rest) parts.push(rest);
    return parts;
}

// Joins small segments (a transcript line is only a few words) into chunks big
// enough to carry meaning. Each chunk repeats the end of the one before it, so
// an idea that crosses the boundary is still found whole in one of them.
export function chunkSegments(segments: Segment[], maxChars = MAX_CHARS, overlapChars = OVERLAP_CHARS): Segment[] {
    const pieces = segments.flatMap(({ text, start }) =>
        splitLongText(text.replace(/[^\S\n]+/g, " ").trim(), maxChars - overlapChars).map((part) => ({ text: part, start })));

    const chunks: Segment[] = [];
    let current: Segment[] = [];
    let fresh = 0; // pieces in "current" that are not repeated from the last chunk
    const length = (list: Segment[]) => list.reduce((sum, piece) => sum + piece.text.length + 1, 0);
    const flush = () => chunks.push({ text: current.map((piece) => piece.text).join(" "), start: current[0].start });

    for (const piece of pieces) {
        if (fresh > 0 && length(current) + piece.text.length > maxChars) {
            flush();
            const overlap: Segment[] = [];
            for (const previous of [...current].reverse()) {
                if (length(overlap) + previous.text.length > overlapChars) break;
                overlap.unshift(previous);
            }
            current = overlap;
            fresh = 0;
        }
        current.push(piece);
        fresh++;
    }
    if (fresh > 0) flush();
    return chunks;
}
