import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { sendFeedback } from "../api";
import { getErrorMessage } from "../errors";
import { Button } from "../ui/Button";
import { ErrorText, TextField } from "../ui/Field";

export function AnswerFeedback({ question, answer }: { question: string; answer: string }) {
    const [explaining, setExplaining] = useState(false);
    const [comment, setComment] = useState("");
    const [sent, setSent] = useState(false);
    const [error, setError] = useState("");

    async function send(helpful: boolean) {
        setError("");
        try {
            await sendFeedback({ question, answer, helpful, comment });
            setSent(true);
        } catch (err) {
            setError(getErrorMessage(err));
        }
    }

    if (sent) return <motion.p initial={{ scale: 0.9 }} animate={{ scale: 1 }} role="status" className="w-fit pt-5"><mark className="marker font-semibold">Thanks, that helps</mark></motion.p>;

    return <div className="pt-5">
        <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold">Was this helpful?</span>
            <Button look="quiet" onClick={() => send(true)}>Yes</Button>
            <Button look="quiet" aria-expanded={explaining} onClick={() => setExplaining(true)}>No</Button>
        </div>
        <AnimatePresence>
            {explaining && <motion.form initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
                onSubmit={(e) => { e.preventDefault(); send(false); }} className="max-w-lg overflow-hidden px-1">
                <TextField className="pt-3" label="What was wrong? (optional)" value={comment} onChange={(e) => setComment(e.target.value)} maxLength={1000} autoFocus/>
                <Button type="submit" className="my-3">Send feedback</Button>
            </motion.form>}
        </AnimatePresence>
        <p className="pt-2 text-sm text-soft">Your vote sends this question and answer to the people who run this app.</p>
        <ErrorText>{error}</ErrorText>
    </div>;
}
