import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { getAccount } from "../api";
import { AddDialog } from "../components/AddDialog";
import Card from "../components/Card";
import { cardGrid } from "../components/cardGrid";
import { NotesDialog } from "../components/NotesDialog";
import { ShareControls } from "../components/ShareControls";
import { getErrorMessage } from "../errors";
import { useContent } from "../hooks/useContent";
import { PlusIcon } from "../icons/PlusIcon";
import { ShareIcon } from "../icons/ShareIcon";
import { takeLink } from "../pendingLink";
import type { OwnContent } from "../types";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { useToast } from "../ui/toast";

const filters = [["all", "All"], ["youtube", "Videos"], ["twitter", "Tweets"]] as const;

export default function Saved() {
    const toast = useToast();
    const [params, setParams] = useSearchParams();
    const type = params.get("type");
    const filter = type === "youtube" || type === "twitter" ? type : "all";
    const { contents, hasMore, loadMore, loading, error, refresh, remove, retry } = useContent(filter);

    // A link pasted on the landing page opens the dialog straight away
    const [firstLink, setFirstLink] = useState(takeLink);
    const [adding, setAdding] = useState(!!firstLink);
    const [editing, setEditing] = useState<OwnContent | null>(null);
    const [deleting, setDeleting] = useState<OwnContent | null>(null);
    const [sharing, setSharing] = useState(false);
    const [hash, setHash] = useState<string | null>(null);

    async function openShare() {
        try {
            setHash((await getAccount()).shareHash);
            setSharing(true);
        } catch (err) {
            toast(getErrorMessage(err), "problem");
        }
    }

    const closeAdd = () => { setAdding(false); setFirstLink(""); };

    return <div className="mx-auto max-w-7xl">
        <div className="flex flex-wrap items-center gap-3 pb-6">
            <h1 className="type-display mr-auto text-4xl sm:text-5xl">Saved</h1>
            <Button look="quiet" onClick={openShare} icon={<ShareIcon className="size-5"/>}>Share</Button>
            <Button onClick={() => setAdding(true)} icon={<PlusIcon size="md"/>}>Save a link</Button>
        </div>

        <div role="group" aria-label="Show" className="mb-6 inline-flex rounded-lg bg-sunken p-1">
            {filters.map(([value, name]) => <button key={value} type="button" aria-pressed={filter === value}
                onClick={() => setParams(value === "all" ? {} : { type: value }, { replace: true })}
                className={`relative min-h-10 px-4 font-semibold transition-colors ${filter === value ? "" : "text-soft hover:text-ink"}`}>
                {filter === value && <motion.span layoutId="filter" className="absolute inset-0 rounded-md bg-surface" transition={{ type: "spring", stiffness: 420, damping: 34 }}/>}
                <span className="relative">{name}</span>
            </button>)}
        </div>

        {error && <p role="alert" className="pb-4 font-semibold text-danger">{error}</p>}
        {loading && <div role="status" aria-label="Loading" className={cardGrid}>
            {[0, 1, 2, 3].map((n) => <div key={n} className="reading h-64 rounded-xl bg-sunken"/>)}
        </div>}

        {!loading && !error && contents.length === 0 && <div className="max-w-xl py-10">
            <p className="type-display text-3xl sm:text-4xl">{filter === "all" ? "Nothing saved yet" : "Nothing of this kind yet"}</p>
            <p className="py-4 text-lg text-soft">Start with a video you keep going back to. It takes about a minute to read, and then you can ask about it.</p>
            <Button look="mark" onClick={() => setAdding(true)}>Save your first link</Button>
        </div>}

        <div className={cardGrid}>
            <AnimatePresence mode="popLayout" initial={false}>
                {contents.map((content) => <Card key={content._id} type={content.type} link={content.link} title={content.title}
                    status={content.status} statusMessage={content.statusMessage}
                    onEditNotes={() => setEditing(content)} onRetry={() => retry(content._id)} onDelete={() => setDeleting(content)}/>)}
            </AnimatePresence>
        </div>
        {hasMore && <div className="flex justify-center pt-8"><Button look="quiet" onClick={loadMore}>Show more</Button></div>}

        <AddDialog open={adding} firstLink={firstLink} onClose={closeAdd} onSaved={() => {
            closeAdd();
            toast("Saved. Reading it now.");
            refresh();
        }}/>
        <NotesDialog content={editing} onClose={() => setEditing(null)} onSaved={() => {
            setEditing(null);
            toast("Notes saved");
            refresh();
        }}/>
        <Dialog open={sharing} title="Share what you saved" onClose={() => setSharing(false)}><ShareControls hash={hash} onChange={setHash}/></Dialog>
        <Dialog open={!!deleting} title={`Delete ${deleting?.title ?? ""}?`} onClose={() => setDeleting(null)}>
            <p className="pb-5 text-soft">Your notes for it are deleted too. This cannot be undone.</p>
            <div className="flex flex-wrap gap-2">
                <Button look="danger" onClick={async () => {
                    const item = deleting!;
                    setDeleting(null);
                    if (await remove(item._id)) toast("Deleted");
                }}>Delete</Button>
                <Button look="quiet" onClick={() => setDeleting(null)}>Keep it</Button>
            </div>
        </Dialog>
    </div>;
}
