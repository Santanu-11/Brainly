import { motion } from "motion/react";

interface AnswerTextProps {
    text: string;
    numbers: number[];
    active: number | null;
    onPoint: (number: number | null) => void;
    onOpen: (number: number) => void;
}

// The answer appears word by word. [2] becomes a button that shows its source.
export function AnswerText({ text, numbers, active, onPoint, onOpen }: AnswerTextProps) {
    const parts = text.split(/(\[[\d,\s]+\]|\s+)/).filter(Boolean);
    const step = Math.min(0.035, 1.4 / parts.length);
    return <p className="text-xl leading-relaxed whitespace-pre-wrap wrap-anywhere sm:text-2xl sm:leading-relaxed">
        {parts.map((part, i) => {
            const cited = /^\[/.test(part) ? part.match(/\d+/g)!.map(Number).filter((n) => numbers.includes(n)) : [];
            if (/^\s+$/.test(part)) return part;
            return <motion.span key={i} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: i * step, duration: 0.2 }}>
                {cited.length ? cited.map((n) => <button key={n} type="button" aria-label={`Show source ${n}`} onClick={() => onOpen(n)}
                    onPointerEnter={() => onPoint(n)} onPointerLeave={() => onPoint(null)} onFocus={() => onPoint(n)} onBlur={() => onPoint(null)}
                    className={`mx-0.5 inline-grid size-7 place-items-center rounded-md align-[0.08em] text-base font-bold transition-colors ${active === n ? "bg-mark text-night" : "bg-sunken text-link"}`}>{n}</button>)
                    : /^\[/.test(part) ? null : part}
            </motion.span>;
        })}
    </p>;
}
