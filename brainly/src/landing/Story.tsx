import { motion, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import { useRef, useState } from "react";
import { useMotionValueEvent } from "motion/react";

const steps = [
    { title: "Paste a link", text: "A YouTube video or a tweet. That is all you do." },
    { title: "It reads the whole thing", text: "Every line of the transcript, with its time. If a video has no transcript, you can add your own notes." },
    { title: "Ask, and it opens the right minute", text: "The answer comes from your saved videos and tweets, and shows which one it used." },
];

const lines = [92, 74, 86, 61, 95, 80, 68, 90, 77, 84, 58, 88];
const ANSWER = 7;

function Line({ width, index, progress }: { width: number; index: number; progress: MotionValue<number> }) {
    const start = 0.28 + index * 0.022;
    const scaleX = useTransform(progress, [start, start + 0.06], [0, 1]);
    const opacity = useTransform(progress, [0.66, 0.78], [1, index === ANSWER ? 1 : 0.25]);
    const mark = useTransform(progress, [0.74, 0.88], [0, 1]);
    return <motion.div style={{ opacity }} className="flex items-center gap-3">
        <span className="w-10 text-right text-sm text-soft tabular-nums">{Math.floor(index * 0.7)}:{String((index * 42) % 60).padStart(2, "0")}</span>
        <div className="relative h-3 flex-1 sm:h-4">
            <motion.div style={{ scaleX, width: `${width}%` }} className="absolute inset-y-0 left-0 origin-left rounded-sm bg-line"/>
            {index === ANSWER && <motion.div style={{ scaleX: mark, width: `${width}%` }} className="absolute -inset-y-1 left-0 origin-left rounded-sm bg-mark"/>}
        </div>
    </motion.div>;
}

function Stage({ progress }: { progress: MotionValue<number> }) {
    const y = useTransform(progress, [0, 0.12, 0.26], [90, 90, 0]);
    const rotate = useTransform(progress, [0, 0.26], [-5, 0]);
    const thumb = useTransform(progress, [0.05, 0.2], [0, 1]);
    return <div aria-hidden="true" className="mx-auto w-full max-w-md lg:max-w-xl">
        <motion.div style={{ y, rotate }} className="flex items-center gap-3 rounded-xl bg-surface p-3">
            <span className="relative h-12 w-20 shrink-0 overflow-hidden rounded-md bg-sunken">
                <motion.span style={{ scaleX: thumb }} className="absolute inset-0 origin-left bg-brand"/>
                <motion.svg style={{ opacity: thumb }} viewBox="0 0 24 24" className="absolute inset-0 m-auto size-6 fill-white"><path d="M8 5.5v13l10.5-6.5z"/></motion.svg>
            </span>
            <span className="truncate font-semibold">youtube.com/watch?v=...</span>
        </motion.div>
        <div className="flex flex-col gap-2.5 px-3 pt-6 sm:gap-3">
            {lines.map((width, i) => <Line key={i} width={width} index={i} progress={progress}/>)}
        </div>
    </div>;
}

function StepText({ index, active }: { index: number; active: boolean }) {
    return <li className="flex gap-4">
        <span aria-hidden="true" className={`mt-1 w-1.5 shrink-0 rounded-full transition-colors duration-300 ${active ? "bg-brand" : "bg-line"}`}/>
        <div>
            <h3 className={`type-display text-2xl transition-colors duration-300 sm:text-4xl lg:text-5xl ${active ? "" : "text-soft"}`}>{steps[index].title}</h3>
            <p className="max-w-md pt-1 text-soft lg:text-lg">{steps[index].text}</p>
        </div>
    </li>;
}

// Scrolling moves the story: a link becomes lines, and the lines become one answer
export function Story() {
    const still = useReducedMotion();
    const ref = useRef<HTMLElement>(null);
    const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
    const finished = useTransform(scrollYProgress, () => 1);
    const [step, setStep] = useState(0);
    useMotionValueEvent(scrollYProgress, "change", (p) => setStep(p < 0.27 ? 0 : p < 0.66 ? 1 : 2));

    return <section ref={ref} aria-label="How it works" className={still ? "py-20" : "h-[320vh]"}>
        <div className={`grid items-center gap-8 px-4 sm:px-8 md:grid-cols-2 md:gap-16 ${still ? "" : "sticky top-0 h-dvh content-center md:content-normal"}`}>
            <ol className="flex flex-col gap-5 sm:gap-8">
                {steps.map((_, i) => <StepText key={i} index={i} active={still || step === i}/>)}
            </ol>
            <Stage progress={still ? finished : scrollYProgress}/>
        </div>
    </section>;
}
