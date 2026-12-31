import { AnimatePresence, motion } from "motion/react";
import { setTheme, useTheme } from "../theme";
import { Icon } from "./Icon";

export function ThemeButton({ className = "" }: { className?: string }) {
    const { dark } = useTheme();
    return <button type="button" onClick={(e) => setTheme(dark ? "light" : "dark", e.currentTarget)}
        aria-label={dark ? "Use light theme" : "Use dark theme"} className={`grid size-11 place-items-center overflow-hidden rounded-lg ${className}`}>
        <AnimatePresence mode="wait" initial={false}>
            <motion.span key={String(dark)} initial={{ rotate: -90, y: 20 }} animate={{ rotate: 0, y: 0 }} exit={{ rotate: 90, y: 20 }} transition={{ duration: 0.18 }}>
                <Icon name={dark ? "sun" : "moon"} className="size-6"/>
            </motion.span>
        </AnimatePresence>
    </button>;
}
