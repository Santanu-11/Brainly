import { AnimatePresence, motion } from "motion/react";
import { useCallback, useRef, useState, type ReactNode } from "react";
import { ToastContext, type ShowToast } from "./toast";

export function Toasts({ children }: { children: ReactNode }) {
    const [list, setList] = useState<{ id: number; message: string; kind: "done" | "problem" }[]>([]);
    const next = useRef(0);
    const show = useCallback<ShowToast>((message, kind = "done") => {
        const id = next.current++;
        setList((now) => [...now.slice(-2), { id, message, kind }]);
        setTimeout(() => setList((now) => now.filter((toast) => toast.id !== id)), kind === "done" ? 3500 : 7000);
    }, []);

    return <ToastContext value={show}>
        {children}
        <div aria-live="polite" className="pointer-events-none fixed inset-x-4 bottom-24 z-50 flex flex-col items-center gap-2 md:bottom-6">
            <AnimatePresence>
                {list.map(({ id, message, kind }) => <motion.p key={id} layout
                    initial={{ opacity: 0, y: 30, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }}
                    className={`rounded-lg px-4 py-2 font-semibold ${kind === "done" ? "bg-mark text-night" : "bg-danger text-white dark:text-night"}`}>
                    {message}
                </motion.p>)}
            </AnimatePresence>
        </div>
    </ToastContext>;
}
