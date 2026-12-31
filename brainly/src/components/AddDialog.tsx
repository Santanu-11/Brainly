import { useState, type FormEvent } from "react";
import { addContent } from "../api";
import { getErrorMessage } from "../errors";
import { getLinkType } from "../links";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { ErrorText, TextArea, TextField } from "../ui/Field";

interface AddDialogProps {
    open: boolean;
    firstLink: string;
    onClose: () => void;
    onSaved: () => void;
}

function AddForm({ firstLink, onSaved, onTyped }: Pick<AddDialogProps, "firstLink" | "onSaved"> & { onTyped: () => void }) {
    const [link, setLink] = useState(firstLink);
    const [title, setTitle] = useState("");
    const [notes, setNotes] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const type = getLinkType(link);

    async function onSubmit(e: FormEvent) {
        e.preventDefault();
        if (!type) {
            setError("Paste a full YouTube or X link, starting with https://");
            return;
        }
        setError("");
        setBusy(true);
        try {
            await addContent({ title, link: link.trim(), type, notes });
            onSaved();
        } catch (err) {
            setError(getErrorMessage(err));
            setBusy(false);
        }
    }

    return <form onSubmit={onSubmit} onChange={onTyped} noValidate className="flex flex-col gap-4">
        <TextField label="Link" type="url" value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://"
            hint={type === "youtube" ? "YouTube video" : type === "twitter" ? "Tweet" : "A YouTube video or a tweet"}/>
        <TextField label="Title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} hint="So that you recognise it later"/>
        <TextArea label="Notes (optional)" rows={3} maxLength={50000} value={notes} onChange={(e) => setNotes(e.target.value)}/>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" busy={busy}>Save link</Button>
    </form>;
}

export function AddDialog({ open, onClose, onSaved, firstLink }: AddDialogProps) {
    const [typed, setTyped] = useState(false);
    const reset = (then: () => void) => () => { setTyped(false); then(); };
    return <Dialog open={open} title="Save a link" onClose={reset(onClose)} locked={typed}>
        <AddForm firstLink={firstLink} onSaved={reset(onSaved)} onTyped={() => setTyped(true)}/>
    </Dialog>;
}
