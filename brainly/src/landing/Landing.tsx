import { AnimatePresence, motion, useInView, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { useRef, useState, type FormEvent, type PointerEvent, type ReactNode } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Logo } from "../icons/Logo";
import { getLinkType } from "../links";
import { keepLink } from "../pendingLink";
import { ThemeButton } from "../ui/ThemeButton";
import { MomentFinder } from "./MomentFinder";
import { Story } from "./Story";

// Leans towards the pointer, as if it were magnetic
function Magnetic({ children }: { children: ReactNode }) {
    const still = useReducedMotion();
    const x = useSpring(useMotionValue(0), { stiffness: 250, damping: 18 });
    const y = useSpring(useMotionValue(0), { stiffness: 250, damping: 18 });
    function onMove(e: PointerEvent) {
        if (still || e.pointerType !== "mouse") return;
        const box = e.currentTarget.getBoundingClientRect();
        x.set((e.clientX - box.x - box.width / 2) * 0.25);
        y.set((e.clientY - box.y - box.height / 2) * 0.35);
    }
    return <motion.div style={{ x, y }} onPointerMove={onMove} onPointerLeave={() => { x.set(0); y.set(0); }} className="inline-block">{children}</motion.div>;
}

const markLink = "inline-flex min-h-12 items-center rounded-lg bg-mark px-5 text-lg font-bold text-night transition-[filter] hover:brightness-95";

const talk = {
    hi: { name: "हिन्दी", question: "थंबनेल में कितने रंग रखूं?", answer: "दो रंग काफी हैं: एक चेहरे के लिए और एक पीछे के लिए।", at: "7:12" },
    en: { name: "English", question: "How many colours in a thumbnail?", answer: "Two are enough: one for the face and one behind it.", at: "7:12" },
};

function Languages() {
    const [lang, setLang] = useState<keyof typeof talk>("hi");
    const { question, answer, at } = talk[lang];
    return <section className="grid items-center gap-10 px-4 py-24 sm:px-8 md:grid-cols-[2fr_3fr] md:gap-16 md:py-32">
        <div>
            <h2 className="type-display text-4xl sm:text-5xl">Ask in the language you think in</h2>
            <p className="max-w-md pt-4 text-lg text-soft">Save a Hindi video and ask in English, or the other way round. The answer comes back in the language of your question.</p>
            <div role="group" aria-label="Language of the example" className="mt-6 inline-flex rounded-lg bg-sunken p-1">
                {(Object.keys(talk) as (keyof typeof talk)[]).map((key) => <button key={key} type="button" lang={key} aria-pressed={lang === key} onClick={() => setLang(key)}
                    className={`relative min-h-11 px-5 font-semibold ${lang === key ? "text-white" : ""}`}>
                    {lang === key && <motion.span layoutId="language" className="absolute inset-0 rounded-md bg-brand" transition={{ type: "spring", stiffness: 420, damping: 34 }}/>}
                    <span className="relative">{talk[key].name}</span>
                </button>)}
            </div>
        </div>
        <div className="min-h-64" aria-live="polite">
            <AnimatePresence mode="wait" initial={false}>
                <motion.div key={lang} lang={lang} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.22 }}>
                    <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-brand px-5 py-3 text-xl text-white">{question}</p>
                    <div className="mt-4 w-fit max-w-[92%] rounded-2xl rounded-bl-sm bg-surface px-5 py-4">
                        <p className="text-xl leading-relaxed sm:text-2xl sm:leading-relaxed"><mark className="marker">{answer}</mark></p>
                        <p className="pt-3 font-semibold text-link tabular-nums">{at}</p>
                    </div>
                </motion.div>
            </AnimatePresence>
        </div>
    </section>;
}

// The real numbers from "npm run eval:answers". Update them when you run it again.
const TEST = { answerable: 26, right: 25, unknown: 15 };

function Results() {
    const ref = useRef<HTMLDivElement>(null);
    const seen = useInView(ref, { once: true, amount: 0.5 });
    const dots = (count: number, className: (i: number) => string, delay: number) => <div aria-hidden="true" className="flex flex-wrap gap-2">
        {Array.from({ length: count }, (_, i) => <motion.span key={i} initial={{ scale: 0 }} animate={seen ? { scale: 1 } : undefined}
            transition={{ type: "spring", stiffness: 500, damping: 22, delay: delay + i * 0.03 }} className={`size-6 rounded-full sm:size-8 ${className(i)}`}/>)}
    </div>;
    return <section className="bg-sunken px-4 py-24 sm:px-8 md:py-32">
        <h2 className="type-display max-w-3xl text-4xl sm:text-5xl">We asked it {TEST.answerable + TEST.unknown} questions and counted the misses</h2>
        <div ref={ref} className="grid gap-12 pt-12 md:grid-cols-[26fr_15fr] md:gap-16">
            <div>
                {dots(TEST.answerable, (i) => i < TEST.right ? "bg-brand" : "border-4 border-pulse", 0)}
                <p className="pt-5 text-xl font-semibold">{TEST.right} of {TEST.answerable} answered correctly, with the right source</p>
                <p className="max-w-lg pt-1 text-soft">The one it missed was a film's release date, mentioned once in the middle of a chat about the music.</p>
            </div>
            <div>
                {dots(TEST.unknown, () => "bg-mark", 0.8)}
                <p className="pt-5 text-xl font-semibold">{TEST.unknown} of {TEST.unknown} times it said it didn't know</p>
                <p className="max-w-lg pt-1 text-soft">These were questions the saved videos don't cover. It didn't guess once.</p>
            </div>
        </div>
        <p className="max-w-2xl pt-10 text-sm text-soft">Tested on 16 saved videos and tweets in Hindi and English. A second AI model graded the answers.</p>
    </section>;
}

function FirstLink() {
    const navigate = useNavigate();
    const [link, setLink] = useState("");
    const [error, setError] = useState("");
    function onSubmit(e: FormEvent) {
        e.preventDefault();
        if (!getLinkType(link)) {
            setError("Paste a full YouTube or X link, starting with https://");
            return;
        }
        keepLink(link.trim());
        navigate(localStorage.getItem("token") ? "/dashboard" : "/signup");
    }
    return <section className="bg-brand px-4 py-24 text-white sm:px-8 md:py-36 dark:bg-[#3d33bd]">
        <h2 className="type-display max-w-4xl text-5xl sm:text-7xl">Start with the video you keep going back to</h2>
        <form onSubmit={onSubmit} noValidate className="flex max-w-2xl flex-col gap-3 pt-10 sm:flex-row">
            <input type="url" value={link} onChange={(e) => { setLink(e.target.value); setError(""); }} aria-label="YouTube or X link" aria-invalid={!!error}
                placeholder="https://www.youtube.com/watch?v=..." className="min-h-14 flex-1 rounded-lg bg-white px-4 text-lg text-night placeholder:text-night/60"/>
            <Magnetic><button type="submit" className={`${markLink} min-h-14 w-full justify-center`}>Save this link</button></Magnetic>
        </form>
        <p role="alert" className="min-h-7 pt-2 font-semibold text-mark">{error}</p>
    </section>;
}

export default function Landing() {
    const signedIn = !!localStorage.getItem("token");
    return <div>
        <div className="flex min-h-dvh flex-col bg-brand text-white dark:bg-[#3d33bd]">
            <header className="flex items-center gap-2 px-4 pt-4 sm:px-8">
                <Link to="/" className="mr-auto flex min-h-11 items-center gap-2 text-xl font-bold"><Logo className="size-8"/>Second Brain</Link>
                <ThemeButton className="hover:bg-white/10"/>
                {!signedIn && <Link to="/signin" className="flex min-h-11 items-center rounded-lg px-3 font-semibold hover:bg-white/10">Sign in</Link>}
            </header>
            <main className="flex flex-1 flex-col justify-between gap-10 pt-10 sm:pt-14">
                <div className="flex flex-col gap-6 px-4 sm:px-8 lg:flex-row lg:items-end lg:justify-between">
                    <h1 className="type-display max-w-4xl text-[clamp(3.3rem,8.2vw,7rem)] leading-[0.92]">Find the exact minute you half remember</h1>
                    <div className="max-w-sm shrink-0 lg:pb-3">
                        <p className="text-lg">Save YouTube videos and tweets. Ask a question later, and the answer opens the video where it was said.</p>
                        <div className="pt-5"><Magnetic><Link to={signedIn ? "/dashboard" : "/signup"} className={markLink}>{signedIn ? "Open my brain" : "Create an account"}</Link></Magnetic></div>
                    </div>
                </div>
                <MomentFinder/>
            </main>
        </div>
        <Story/>
        <Languages/>
        <Results/>
        <FirstLink/>
        <footer className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-8 text-soft sm:px-8">
            <span className="mr-auto flex items-center gap-2 font-bold text-ink"><Logo/>Second Brain</span>
            <Link to="/privacy" className="py-2 hover:text-ink hover:underline">Privacy</Link>
            <Link to="/signin" className="py-2 hover:text-ink hover:underline">Sign in</Link>
        </footer>
    </div>;
}
