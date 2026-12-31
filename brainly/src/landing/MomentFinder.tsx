import { animate, AnimatePresence, motion, useInView, useMotionTemplate, useMotionValue, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import { formatTime } from "../links";
import { barHeights, BARS, samples } from "./samples";

const heights = samples.map((_, i) => barHeights(i + 1));

function Bars({ index, className, only }: { index: number; className: string; only?: (bar: number) => boolean }) {
    return <svg viewBox={`0 0 ${BARS * 4} 100`} preserveAspectRatio="none" aria-hidden="true" className={`absolute inset-0 size-full ${className}`}>
        {heights[index].map((height, i) => (!only || only(i)) &&
            <rect key={i} x={i * 4 + 0.6} y={50 - height * 48} width={2.8} height={height * 96} rx={1} fill="currentColor"/>)}
    </svg>;
}

// Pick a question: a playhead runs through every video, then jumps back to the one minute that
// answers it. Moving over a video shows the time under the pointer.
export function MomentFinder() {
    const still = useReducedMotion();
    const box = useRef<HTMLDivElement>(null);
    const seen = useInView(box, { once: true, amount: 0.4 });
    const [chosen, setChosen] = useState(0);
    const [found, setFound] = useState(false);
    const [hover, setHover] = useState<{ track: number; at: number } | null>(null);
    const head = useMotionValue(0); // 0 to 100
    const left = useMotionTemplate`${head}%`;
    const lit = useMotionTemplate`inset(0 calc(100% - ${head}%) 0 0)`;
    const run = useRef<{ stop: () => void } | null>(null);

    const find = useCallback((index: number) => {
        run.current?.stop();
        setChosen(index);
        setFound(false);
        const target = (samples[index].at / samples[index].length) * 100;
        if (still) {
            head.set(target);
            setFound(true);
            return;
        }
        head.set(0);
        const sweep = animate(head, 100, { duration: 1.1, ease: [0.5, 0, 0.6, 1] });
        run.current = sweep;
        sweep.then(() => {
            if (run.current !== sweep) return;
            setFound(true);
            run.current = animate(head, target, { type: "spring", stiffness: 160, damping: 20 });
        });
    }, [head, still]);

    useEffect(() => {
        if (seen) find(0);
        return () => { run.current?.stop(); run.current = null; };
    }, [seen, find]);

    function onMove(e: PointerEvent, track: number) {
        const area = e.currentTarget.getBoundingClientRect();
        setHover({ track, at: Math.min(1, Math.max(0, (e.clientX - area.x) / area.width)) });
    }

    const sample = samples[chosen];
    return <div ref={box}>
        <div role="group" aria-label="Try a question" className="flex flex-wrap gap-2 px-4 sm:px-8">
            {samples.map(({ question, lang }, i) => <motion.button key={question} type="button" lang={lang} aria-pressed={chosen === i}
                onClick={() => find(i)} whileTap={{ scale: 0.96 }} className={`relative min-h-11 rounded-lg px-4 text-left font-semibold transition-colors ${chosen === i ? "text-night" : "text-white hover:bg-white/10"}`}>
                {chosen === i && <motion.span layoutId="question" className="absolute inset-0 rounded-lg bg-mark" transition={{ type: "spring", stiffness: 400, damping: 32 }}/>}
                <span className="relative">{question}</span>
            </motion.button>)}
        </div>

        <div className="relative mt-6">
            {samples.map(({ title, length, lang, at }, i) => {
                const won = found && chosen === i;
                const bar = Math.round((at / length) * BARS);
                return <div key={title} className="relative border-t border-white/25">
                    <div className="pointer-events-none flex justify-between gap-4 px-4 pt-2 text-sm text-white sm:px-8">
                        <span lang={lang}>{title}</span>
                        <span className="tabular-nums">{formatTime(length)}</span>
                    </div>
                    <div onPointerMove={(e) => onMove(e, i)} onPointerLeave={() => setHover(null)}
                        className={`relative text-white transition-[height,opacity] duration-500 ${found && !won ? "opacity-45" : ""} ${won ? "h-24 sm:h-28" : "h-14 sm:h-16"}`}>
                        <Bars index={i} className="opacity-35"/>
                        <motion.div className="absolute inset-0" style={{ clipPath: lit }}><Bars index={i} className="opacity-90"/></motion.div>
                        {won && <Bars index={i} only={(n) => Math.abs(n - bar) <= 2} className="text-mark"/>}
                        {hover?.track === i && <span className="pointer-events-none absolute inset-y-0 z-10 w-px bg-white" style={{ left: `${hover.at * 100}%` }}>
                            <span className="absolute top-0 -translate-x-1/2 rounded bg-white px-1.5 text-sm font-semibold text-night tabular-nums">{formatTime(Math.floor(hover.at * length))}</span>
                        </span>}
                    </div>
                </div>;
            })}
            <motion.span aria-hidden="true" className="pointer-events-none absolute inset-y-0 w-[3px] bg-mark" style={{ left }}/>
        </div>

        <div aria-live="polite" className="min-h-52 border-t border-white/25 px-4 pt-6 sm:min-h-40 sm:px-8">
            <AnimatePresence mode="wait">
                {found && <motion.div key={chosen} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}
                    className="flex max-w-4xl flex-col gap-2 sm:flex-row sm:gap-6">
                    <span className="type-display shrink-0 text-4xl text-mark tabular-nums sm:text-5xl">{formatTime(sample.at)}</span>
                    <p lang={sample.lang} className="text-xl leading-relaxed text-white sm:text-2xl sm:leading-relaxed">
                        {sample.before} <mark className="marker" style={{ animationDelay: "350ms" }}>{sample.words}</mark> {sample.after}
                    </p>
                </motion.div>}
            </AnimatePresence>
        </div>
        <p className="px-4 pb-6 text-sm text-white/80 sm:px-8">These three videos are made up for the demo.</p>
    </div>;
}
