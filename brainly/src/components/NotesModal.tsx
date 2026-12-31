import { useEffect, useState } from "react";
import { saveNotes } from "../api";
import { getErrorMessage } from "../errors";
import { CrossIcon } from "../icons/CrossIcon";
import type { OwnContent } from "../types";
import Button from "./Button";

interface NotesModalProps {
    content: OwnContent;
    onClose: () => void;
    onSaved: () => void;
}

export function NotesModal({ content, onClose, onSaved }: NotesModalProps) {
    const [notes, setNotes] = useState(content.notes);
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    async function save() {
        setError("");
        setSaving(true);
        try {
            await saveNotes(content._id, notes);
            onSaved();
        } catch (err) {
            setError(getErrorMessage(err));
            setSaving(false);
        }
    }

    // No closing on Escape or an outside click if that would lose typed text
    const changed = notes !== content.notes;
    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape" && !changed) onClose(); };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [onClose, changed]);

    return <div className="fixed inset-0 z-10 bg-slate-500/60 flex justify-center items-center p-4">
        <div role="dialog" aria-label="Notes" className="bg-white p-4 rounded w-full max-w-lg">
            <div className="flex justify-between items-start gap-2">
                <h2 className="text-lg wrap-anywhere">Notes: {content.title}</h2>
                <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer"><CrossIcon/></button>
            </div>
            <p className="text-sm text-gray-500 py-2">
                Write notes, or paste a transcript if it could not be read. Ask my brain uses this text. It is not shown on shared pages.
            </p>
            <textarea value={notes} onChange={(e) => setNotes(e.target.value)} aria-label="Notes" rows={8} maxLength={50000}
                className="px-4 py-2 border rounded w-full"/>
            {error && <p className="text-sm text-red-600 pt-2">{error}</p>}
            <div className="flex gap-2 pt-4">
                <Button onClick={save} loading={saving} variant="primary" size="md" text="Save notes"/>
                <Button onClick={onClose} variant="secondary" size="md" text="Cancel"/>
            </div>
        </div>
    </div>
}
