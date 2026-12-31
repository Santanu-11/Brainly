// Made-up videos for the demo on the landing page
export interface Sample {
    title: string;
    length: number; // seconds
    question: string;
    lang: "en" | "hi";
    at: number;
    before: string;
    words: string;
    after: string;
}

export const samples: Sample[] = [
    {
        title: "Aloo paratha, start to finish", length: 1120, lang: "en", at: 228,
        question: "How long does the dough rest?",
        before: "Now cover it and leave it alone.", words: "Twenty minutes, or the paratha will fight you", after: "when you roll it.",
    },
    {
        title: "घर पर स्टूडियो कैसे बनाएं", length: 1510, lang: "hi", at: 665,
        question: "कमरे की गूंज कैसे कम करें?",
        before: "महंगे फोम की ज़रूरत नहीं है।", words: "मोटे परदे और एक कालीन लगा दो", after: "गूंज वहीं आधी हो जाएगी।",
    },
    {
        title: "Reading a balance sheet", length: 2440, lang: "en", at: 1874,
        question: "What do I check first in a balance sheet?",
        before: "Skip the big number at the top.", words: "Start with cash, then what is due this year", after: "and only then look at profit.",
    },
];

export const BARS = 150;

// Always the same "random" heights for a video, so that the picture does not jump
export function barHeights(seed: number): number[] {
    let state = seed * 9301 + 49297;
    const random = () => (state = (state * 1103515245 + 12345) % 2147483648) / 2147483648;
    return Array.from({ length: BARS }, (_, i) =>
        0.16 + 0.84 * Math.abs(Math.sin(i / (5 + seed * 2)) * 0.55 + (random() - 0.5) * 0.9));
}
