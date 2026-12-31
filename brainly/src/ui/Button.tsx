import { motion, type HTMLMotionProps } from "motion/react";
import type { ReactNode } from "react";

const styles = {
    primary: "bg-brand text-white hover:bg-brand-strong",
    mark: "bg-mark text-night hover:brightness-95",
    quiet: "bg-sunken text-ink hover:bg-line",
    danger: "bg-danger text-white dark:text-night hover:brightness-95",
};

interface ButtonProps extends Omit<HTMLMotionProps<"button">, "children"> {
    look?: keyof typeof styles;
    icon?: ReactNode;
    busy?: boolean;
    children: ReactNode;
}

export function Button({ look = "primary", icon, busy, children, className = "", disabled, ...rest }: ButtonProps) {
    return <motion.button type="button" whileTap={{ scale: 0.96 }} disabled={disabled || busy} aria-busy={busy}
        className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 min-h-11 font-semibold transition-colors
            disabled:opacity-60 ${styles[look]} ${busy ? "reading" : ""} ${className}`} {...rest}>
        {icon}{children}
    </motion.button>;
}
