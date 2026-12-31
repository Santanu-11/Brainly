import { useState } from "react";
import { setSharing, shareUrl } from "../api";
import { getErrorMessage } from "../errors";
import { Button } from "../ui/Button";
import { ErrorText, TextField } from "../ui/Field";
import { useToast } from "../ui/toast";

// Used in the share dialog and in the settings
export function ShareControls({ hash, onChange }: { hash: string | null; onChange: (hash: string | null) => void }) {
    const toast = useToast();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");

    async function change(share: boolean) {
        setBusy(true);
        setError("");
        try {
            onChange(await setSharing(share));
            if (!share) toast("Sharing is off. The old link no longer works.");
        } catch (err) {
            setError(getErrorMessage(err));
        }
        setBusy(false);
    }

    async function copy() {
        try {
            await navigator.clipboard.writeText(shareUrl(hash!));
            toast("Link copied");
        } catch {
            setError("Could not copy. Select the link and copy it yourself.");
        }
    }

    return <div className="flex flex-col gap-4">
        <p className="text-soft">Anyone with the link can see your username and everything you saved, without an account. Your notes stay private.</p>
        {hash && <TextField label="Your link" readOnly value={shareUrl(hash)} onFocus={(e) => e.target.select()}/>}
        <ErrorText>{error}</ErrorText>
        <div className="flex flex-wrap gap-2">
            {hash ? <>
                <Button onClick={copy}>Copy link</Button>
                <Button look="quiet" busy={busy} onClick={() => change(false)}>Stop sharing</Button>
            </> : <Button busy={busy} onClick={() => change(true)}>Create a link</Button>}
        </div>
    </div>;
}
