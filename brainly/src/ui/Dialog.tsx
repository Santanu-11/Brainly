import { AnimatePresence, motion } from "motion/react";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { CrossIcon } from "../icons/CrossIcon";

interface DialogProps {
    open: boolean;
    title: string;
    onClose: () => void;
    // Keeps Escape and outside clicks from throwing away typed text
    locked?: boolean;
    children: ReactNode;
}

// The browser's own dialog keeps the keyboard inside and gives the focus back afterwards
function Panel({ title, onClose, locked, children }: Omit<DialogProps, "open">) {
    const ref = useRef<HTMLDialogElement>(null);
    const titleId = useId();
    useEffect(() => {
        const dialog = ref.current;
        if (!dialog?.open) dialog?.showModal();
        // Start at the first empty field instead of the close button
        const fields = dialog?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input:not([readonly]), textarea");
        Array.from(fields ?? []).find((field) => !field.value)?.focus();
        return () => dialog?.close();
    }, []);

    return <dialog ref={ref} aria-labelledby={titleId}
        onCancel={(e) => { e.preventDefault(); if (!locked) onClose(); }}
        onMouseDown={(e) => { if (e.target === e.currentTarget && !locked) onClose(); }}
        className="m-auto w-full max-w-lg overflow-visible bg-transparent p-4">
        <motion.div initial={{ opacity: 0, y: 40, rotate: -1.5 }} animate={{ opacity: 1, y: 0, rotate: 0 }} exit={{ opacity: 0, y: 24 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className="max-h-[88dvh] overflow-y-auto rounded-2xl bg-surface p-5 text-ink sm:p-6">
            <div className="flex items-start justify-between gap-4 pb-4">
                <h2 id={titleId} className="type-display text-2xl wrap-anywhere">{title}</h2>
                <button type="button" onClick={onClose} aria-label="Close" className="-m-2 rounded-lg p-2 text-soft hover:bg-sunken"><CrossIcon/></button>
            </div>
            {children}
        </motion.div>
    </dialog>;
}

export function Dialog({ open, ...rest }: DialogProps) {
    return <AnimatePresence>{open && <Panel key="dialog" {...rest}/>}</AnimatePresence>;
}
