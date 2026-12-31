import axios from "axios";
import { useEffect, useState } from "react";
import { BACKEND_URL } from "../config";
import { getErrorMessage } from "../errors";
import { CrossIcon } from "../icons/CrossIcon";
import Button from "./Button";

function setSharing(share: boolean) {
    return axios.post(`${BACKEND_URL}/api/v1/brain/share`, { share }, {
        headers: {
            "Authorization": localStorage.getItem("token")
        }
    });
}

// Shown only while open, so it always starts fresh.
export function ShareModal({ onClose }: { onClose: () => void }) {
    const [shareUrl, setShareUrl] = useState("");
    const [message, setMessage] = useState("");
    const [error, setError] = useState("");

    async function createLink() {
        setError("");
        setMessage("");
        try {
            const response = await setSharing(true);
            setShareUrl(`${window.location.origin}/share/${response.data.hash}`);
        } catch (err) {
            setError(getErrorMessage(err));
        }
    }

    async function stopSharing() {
        setError("");
        try {
            await setSharing(false);
            setShareUrl("");
            setMessage("Sharing is off. Old links no longer work.");
        } catch (err) {
            setError(getErrorMessage(err));
        }
    }

    async function copy() {
        try {
            await navigator.clipboard.writeText(shareUrl);
            setMessage("Link copied");
        } catch {
            setMessage("Could not copy. Select the link and copy it yourself.");
        }
    }

    useEffect(() => {
        const onKeyDown = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
        window.addEventListener("keydown", onKeyDown);
        return () => window.removeEventListener("keydown", onKeyDown);
    }, [onClose]);

    return <div className="fixed inset-0 z-10 bg-slate-500/60 flex justify-center items-center p-4">
        <div role="dialog" aria-label="Share your brain" className="bg-white p-4 rounded w-full max-w-md">
            <div className="flex justify-between items-center">
                <h2 className="text-lg">Share your brain</h2>
                <button type="button" onClick={onClose} aria-label="Close" className="cursor-pointer"><CrossIcon/></button>
            </div>
            <p className="text-sm text-gray-500 py-2">
                Anyone with the link can see everything you have saved and your username, without signing in. Your notes stay private.
            </p>
            {shareUrl && <input readOnly value={shareUrl} aria-label="Share link" onFocus={(e) => e.target.select()}
                className="px-4 py-2 border rounded w-full"/>}
            {message && <p className="text-sm text-gray-700 pt-2">{message}</p>}
            {error && <p className="text-sm text-red-600 pt-2">{error}</p>}
            <div className="flex flex-wrap gap-2 pt-4">
                {shareUrl
                    ? <Button onClick={copy} variant="primary" size="md" text="Copy link"/>
                    : <Button onClick={createLink} variant="primary" size="md" text="Get link"/>}
                <Button onClick={stopSharing} variant="secondary" size="md" text="Stop sharing"/>
            </div>
        </div>
    </div>
}
