import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

export type Theme = "light" | "dark" | "system";

const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();

function read(): Theme {
    try {
        const saved = localStorage.getItem("theme");
        return saved === "light" || saved === "dark" ? saved : "system";
    } catch {
        return "system";
    }
}

let current = read();
const isDark = () => current === "dark" || (current === "system" && systemDark.matches);

// index.html does the same before the page is drawn, so that it never flashes white
function apply() {
    document.documentElement.classList.toggle("dark", isDark());
    listeners.forEach((listener) => listener());
}
systemDark.addEventListener("change", apply);

const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// "from" is the button that was pressed. The new theme opens as a circle around it.
export function setTheme(theme: Theme, from?: Element) {
    current = theme;
    try {
        localStorage.setItem("theme", theme);
    } catch { /* private window: lasts until the page is closed */ }

    if (!from || !document.startViewTransition || still()) return apply();
    const box = from.getBoundingClientRect();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(() => flushSync(apply)).ready.then(() => {
        document.documentElement.animate(
            { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`] },
            { duration: 550, easing: "cubic-bezier(0.65, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" },
        );
    }).catch(() => { /* a second click interrupted it */ });
}

export function useTheme() {
    const subscribe = (listener: () => void) => {
        listeners.add(listener);
        return () => { listeners.delete(listener); };
    };
    return {
        theme: useSyncExternalStore(subscribe, () => current),
        dark: useSyncExternalStore(subscribe, isDark),
    };
}
