import { useState } from "react";
import { saveNotes } from "../api";
import { getErrorMessage } from "../errors";
import type { OwnContent } from "../types";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { ErrorText, TextArea } from "../ui/Field";

interface NotesDialogProps {
    content: OwnContent | null;
    onClose: () => void;
    onSaved: () => void;
}

export function NotesDialog({ content, onClose, onSaved }: NotesDialogProps) {
    // Null means unchanged
    const [draft, setDraft] = useState<string | null>(null);
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const leave = (then: () => void) => { setDraft(null); setError(""); setBusy(false); then(); };

    async function save() {
        if (!content) return;
        setError("");
        setBusy(true);
        try {
            await saveNotes(content._id, draft ?? content.notes);
            leave(onSaved);
        } catch (err) {
            setError(getErrorMessage(err));
            setBusy(false);
        }
    }

    return <Dialog open={!!content} title={`Notes for ${content?.title ?? ""}`} onClose={() => leave(onClose)} locked={draft !== null && draft !== content?.notes}>
        <div className="flex flex-col gap-4">
            <TextArea label="Your notes" rows={8} maxLength={50000} value={draft ?? content?.notes ?? ""} onChange={(e) => setDraft(e.target.value)}
                hint="You can paste a transcript here if it could not be read. Answers use this text. It never shows on your shared page."/>
            <ErrorText>{error}</ErrorText>
            <div className="flex flex-wrap gap-2">
                <Button onClick={save} busy={busy}>Save notes</Button>
                <Button look="quiet" onClick={() => leave(onClose)}>Cancel</Button>
            </div>
        </div>
    </Dialog>;
}
