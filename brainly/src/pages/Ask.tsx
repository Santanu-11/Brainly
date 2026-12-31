import axios from "axios";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { ask, search, type AskReply } from "../api";
import { AnswerFeedback } from "../components/AnswerFeedback";
import { AnswerText } from "../components/AnswerText";
import { getErrorMessage } from "../errors";
import { useContent } from "../hooks/useContent";
import { TwitterIcon } from "../icons/TwitterIcon";
import { YoutubeIcon } from "../icons/YoutubeIcon";
import { formatTime, getLinkAtTime, getThumbnailUrl } from "../links";
import type { Source } from "../types";
import { Button } from "../ui/Button";

function SourceItem({ source, active, onPoint }: { source: Source; active: boolean; onPoint: (number: number | null) => void }) {
    const [open, setOpen] = useState(false);
    const picture = getThumbnailUrl(source.link);
    const number = source.number ?? null;
    return <motion.li id={number === null ? undefined : `source-${number}`} initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }}
        onPointerEnter={() => onPoint(number)} onPointerLeave={() => onPoint(null)}
        className={`grid scroll-mt-8 overflow-hidden rounded-xl border-2 bg-surface transition-colors sm:grid-cols-[11rem_1fr] ${active ? "border-mark" : "border-transparent"}`}>
        <a href={getLinkAtTime(source.link, source.start)} target="_blank" rel="noreferrer" aria-label={`Open ${source.title}${source.start === null ? "" : ` at ${formatTime(source.start)}`}`}
            className="group relative grid min-h-24 place-items-center overflow-hidden bg-brand text-white">
            {picture && <img src={picture} alt="" loading="lazy" onError={(e) => { e.currentTarget.hidden = true; }} className="absolute inset-0 size-full object-cover transition-transform duration-500 group-hover:scale-105"/>}
            {source.start !== null
                ? <span className="relative rounded-md bg-mark px-2 py-1 text-2xl font-bold text-night tabular-nums">{formatTime(source.start)}</span>
                : <span className="relative rounded-md bg-mark px-2 py-1 font-bold text-night">Open</span>}
        </a>
        <div className="min-w-0 p-4">
            <p className="flex gap-2 font-bold">
                {number !== null && <span className="text-link">{number}</span>}
                <span className="shrink-0 text-soft">{source.type === "youtube" ? <YoutubeIcon/> : <TwitterIcon/>}</span>
                <span className="wrap-anywhere">{source.title}</span>
            </p>
            <p className={`pt-1 text-soft wrap-anywhere ${open ? "" : "line-clamp-2"}`}>{source.text}</p>
            {source.text.length > 140 && <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="min-h-9 text-sm font-semibold text-link hover:underline">{open ? "Show less" : "Show the passage"}</button>}
        </div>
    </motion.li>;
}

// Three timelines with a pen running over them, while the server looks through everything
function Searching({ label }: { label: string }) {
    return <div role="status" className="flex flex-col gap-2">
        <p className="text-lg font-semibold">{label}</p>
        {[1, 0.8, 0.92].map((width, i) => <div key={i} style={{ width: `${width * 100}%`, animationDelay: `${i * 0.2}s` }} className="reading h-9 rounded-md bg-sunken"/>)}
    </div>;
}

export default function Ask() {
    const navigate = useNavigate();
    const { contents, loading } = useContent("all");
    const box = useRef<HTMLTextAreaElement>(null);
    const [question, setQuestion] = useState("");
    const [working, setWorking] = useState<"ask" | "search" | null>(null);
    const [reply, setReply] = useState<(AskReply & { question: string }) | null>(null);
    const [results, setResults] = useState<Source[] | null>(null);
    const [error, setError] = useState("");
    const [active, setActive] = useState<number | null>(null);

    useEffect(() => { box.current?.focus({ preventScroll: true }); }, []);

    async function run(mode: "ask" | "search", text = question) {
        if (working) return;
        if (text.trim().length < 3) {
            setError("Type a longer question");
            return;
        }
        setWorking(mode);
        setError("");
        setReply(null);
        setResults(null);
        try {
            if (mode === "ask") setReply({ ...await ask(text), question: text });
            else setResults(await search(text));
        } catch (err) {
            if (axios.isAxiosError(err) && err.response?.status === 401) {
                localStorage.removeItem("token");
                navigate("/signin");
                return;
            }
            setError(getErrorMessage(err));
        } finally {
            setWorking(null);
        }
    }

    function onSubmit(e: FormEvent) {
        e.preventDefault();
        run("ask");
    }

    const ready = contents.filter((content) => content.status === "ready");
    const quiet = !working && !reply && !results && !error;
    const sources = reply?.sources ?? results ?? [];

    return <div className="mx-auto max-w-4xl">
        <h1 className="type-display pb-6 text-4xl sm:text-5xl">Ask what you saved</h1>
        <form onSubmit={onSubmit} className="rounded-2xl border-2 border-line bg-surface p-3 transition-colors focus-within:border-brand">
            <textarea ref={box} value={question} onChange={(e) => setQuestion(e.target.value)} rows={2} maxLength={500} aria-label="Your question"
                placeholder="What did they say about...?" style={{ boxShadow: "none" }}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); run("ask"); } }}
                className="w-full resize-none bg-transparent p-2 text-xl outline-none placeholder:text-soft/70 sm:text-2xl"/>
            <div className="flex flex-wrap items-center justify-end gap-2">
                <Button look="quiet" disabled={!!working} onClick={() => run("search")}>Only search</Button>
                <Button type="submit" disabled={!!working}>Ask</Button>
            </div>
        </form>

        <div className="pt-8">
            {working && <Searching label={working === "ask" ? "Looking through what you saved" : "Searching"}/>}
            <p role="alert" className="font-semibold text-danger">{error}</p>

            {quiet && ready.length > 0 && <div>
                <p className="pb-3 text-soft">Ask about any of your {ready.length} {ready.length === 1 ? "item" : "items"}, in any language. For example:</p>
                <div className="flex flex-col items-start gap-2">
                    {ready.slice(0, 3).map(({ _id, title }, i) => {
                        const text = `What are the main points of "${title.slice(0, 80)}"?`;
                        return <motion.button key={_id} type="button" initial={{ opacity: 0, x: -30 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.07 }}
                            onClick={() => { setQuestion(text); run("ask", text); }}
                            className="rounded-xl rounded-bl-sm bg-sunken px-4 py-2.5 text-left text-lg transition-colors wrap-anywhere hover:bg-mark hover:text-night">{text}</motion.button>;
                    })}
                </div>
            </div>}
            {quiet && !loading && ready.length === 0 && <div>
                <p className="max-w-xl pb-4 text-lg text-soft">There is nothing to ask about yet. Save a link first, and wait until it says "Ready to ask about".</p>
                <Button look="mark" onClick={() => navigate("/dashboard")}>Go to your saved links</Button>
            </div>}

            <AnimatePresence>
                {reply && <motion.section key={reply.question} initial={{ opacity: 0 }} animate={{ opacity: 1 }} aria-label="Answer" aria-live="polite">
                    <AnswerText text={reply.answer} numbers={reply.sources.map((source) => source.number!)} active={active} onPoint={setActive}
                        onOpen={(number) => document.getElementById(`source-${number}`)?.scrollIntoView({ block: "center" })}/>
                    {!reply.found && <p className="pt-3 text-soft">Expected an answer? Check that the item says "Ready to ask about", or add notes to it.</p>}
                    <AnswerFeedback question={reply.question} answer={reply.answer}/>
                </motion.section>}
            </AnimatePresence>
            {results?.length === 0 && <p className="text-lg text-soft">Nothing you saved matches this.</p>}

            {sources.length > 0 && <>
                <h2 className="type-display pt-8 pb-3 text-2xl">{reply ? "Where it was said" : "Closest matches"}</h2>
                <ul className="flex flex-col gap-3">
                    {sources.map((source, i) => <SourceItem key={i} source={source} active={active !== null && active === source.number} onPoint={setActive}/>)}
                </ul>
            </>}
        </div>
    </div>;
}
