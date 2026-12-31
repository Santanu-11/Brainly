import { motion, useMotionValue, useReducedMotion, useSpring } from "motion/react";
import { useState, type PointerEvent, type Ref } from "react";
import { NoteIcon } from "../icons/NoteIcon";
import { OpenIcon } from "../icons/OpenIcon";
import { TrashIcon } from "../icons/TrashIcon";
import { TwitterIcon } from "../icons/TwitterIcon";
import { YoutubeIcon } from "../icons/YoutubeIcon";
import { getThumbnailUrl, getTweetId, getYoutubeEmbedUrl } from "../links";
import type { Content, ContentStatus } from "../types";
import { Icon } from "../ui/Icon";
import { Tweet } from "./Tweet";

interface CardProps extends Omit<Content, "_id"> {
    ref?: Ref<HTMLElement>;
    // Left out on shared pages, where visitors can only read
    onDelete?: () => void;
    onEditNotes?: () => void;
    onRetry?: () => void;
    status?: ContentStatus;
    statusMessage?: string | null;
}

// Only the picture is loaded at first. The player is much heavier, so it waits for a click.
function Video({ title, link, embedUrl }: { title: string; link: string; embedUrl: string }) {
    const [playing, setPlaying] = useState(false);
    const [noPicture, setNoPicture] = useState(false);
    if (playing) return <iframe className="aspect-video w-full" title={title} src={`${embedUrl}${embedUrl.includes("?") ? "&" : "?"}autoplay=1`}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
        referrerPolicy="strict-origin-when-cross-origin" allowFullScreen/>;

    const picture = getThumbnailUrl(link);
    return <button type="button" onClick={() => setPlaying(true)} aria-label={`Play ${title}`} className="group relative block aspect-video w-full overflow-hidden bg-brand">
        {picture && !noPicture && <img src={picture} alt="" loading="lazy" onError={() => setNoPicture(true)}
            className="size-full object-cover transition-transform duration-500 group-hover:scale-105"/>}
        <span className="absolute inset-0 m-auto grid size-14 place-items-center rounded-full bg-mark text-night transition-transform duration-300 group-hover:scale-115"><Icon name="play" className="size-7"/></span>
    </button>;
}

function LongTweet({ id }: { id: string }) {
    const [open, setOpen] = useState(false);
    return <div>
        <div className={`px-3 ${open ? "" : "max-h-72 overflow-hidden"}`}><Tweet id={id}/></div>
        <button type="button" onClick={() => setOpen(!open)} className="min-h-11 w-full border-t border-line text-sm font-semibold text-link">{open ? "Show less" : "Show whole tweet"}</button>
    </div>;
}

const action = "grid size-11 place-items-center rounded-lg text-soft transition-colors hover:bg-sunken hover:text-ink";

export default function Card({ ref, title, link, type, onDelete, onEditNotes, onRetry, status, statusMessage }: CardProps) {
    const embedUrl = type === "youtube" ? getYoutubeEmbedUrl(link) : null;
    const tweetId = type === "twitter" ? getTweetId(link) : null;
    const problem = status === "failed" || status === "no_text";

    // Tilts a little towards the mouse
    const still = useReducedMotion();
    const rotateX = useSpring(useMotionValue(0), { stiffness: 220, damping: 22 });
    const rotateY = useSpring(useMotionValue(0), { stiffness: 220, damping: 22 });
    function onMove(e: PointerEvent) {
        if (still || e.pointerType !== "mouse") return;
        const box = e.currentTarget.getBoundingClientRect();
        rotateY.set(((e.clientX - box.x) / box.width - 0.5) * 7);
        rotateX.set((0.5 - (e.clientY - box.y) / box.height) * 7);
    }
    const level = () => { rotateX.set(0); rotateY.set(0); };

    return <motion.article ref={ref} layout="position" initial={{ opacity: 0, scale: 0.92 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.85 }}
        transition={{ type: "spring", stiffness: 350, damping: 32 }} onPointerMove={onMove} onPointerLeave={level}
        style={{ rotateX, rotateY, transformPerspective: 900 }} className="overflow-hidden rounded-xl border border-line bg-surface">
        {embedUrl && <Video title={title} link={link} embedUrl={embedUrl}/>}
        {tweetId && <LongTweet id={tweetId}/>}
        <div className="px-4 pt-3">
            <h2 className="flex gap-2 text-lg leading-snug font-bold">
                <span className="shrink-0 pt-px text-soft">{type === "youtube" ? <YoutubeIcon/> : <TwitterIcon/>}</span>
                <span className="wrap-anywhere">{title}</span>
            </h2>
            {!embedUrl && !tweetId && <a href={link} target="_blank" rel="noreferrer" className="text-link underline wrap-anywhere">{link}</a>}
        </div>
        {status === "pending" && <p className="reading mx-4 mt-2 rounded-md bg-sunken px-2 py-1 text-sm font-semibold">Reading it now</p>}
        {problem && <p className="px-4 pt-2 text-sm text-danger">
            {statusMessage} <button type="button" onClick={onRetry} className="py-1 font-semibold underline">Try again</button>
        </p>}
        <div className="flex items-center px-2 pt-1 pb-2">
            {status === "ready" && <span className="px-2 text-sm text-soft">{statusMessage ? "Ready, from your notes" : "Ready to ask about"}</span>}
            <div className="ml-auto flex">
                <a href={link} target="_blank" rel="noreferrer" aria-label={`Open ${title}`} title="Open link" className={action}><OpenIcon/></a>
                {onEditNotes && <button type="button" onClick={onEditNotes} aria-label={`Notes for ${title}`} title="Notes" className={action}><NoteIcon/></button>}
                {onDelete && <button type="button" onClick={onDelete} aria-label={`Delete ${title}`} title="Delete" className={`${action} hover:text-danger`}><TrashIcon/></button>}
            </div>
        </div>
    </motion.article>;
}

