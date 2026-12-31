import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Logo } from "../icons/Logo";
import { ThemeButton } from "../ui/ThemeButton";

// Around pages that need no account
export function PublicPage({ children }: { children: ReactNode }) {
    const signedIn = !!localStorage.getItem("token");
    return <div className="min-h-dvh px-4 pb-16 sm:px-8">
        <header className="flex items-center gap-2 py-4">
            <Link to="/" className="mr-auto flex min-h-11 items-center gap-2 text-xl font-bold"><Logo className="size-8"/>Second Brain</Link>
            <ThemeButton className="text-soft hover:bg-sunken"/>
            <Link to={signedIn ? "/dashboard" : "/signup"} className="flex min-h-11 items-center rounded-lg bg-mark px-4 font-semibold text-night hover:brightness-95">{signedIn ? "Open my brain" : "Make your own"}</Link>
        </header>
        <main className="mx-auto max-w-7xl pt-8 sm:pt-14">{children}</main>
    </div>;
}
