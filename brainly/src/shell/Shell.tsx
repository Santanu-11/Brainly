import { motion } from "motion/react";
import { Suspense, useState, type ReactNode } from "react";
import { Link, Navigate, NavLink, Outlet, useNavigate } from "react-router-dom";
import { AskIcon } from "../icons/AskIcon";
import { Logo } from "../icons/Logo";
import { Icon } from "../ui/Icon";
import { ThemeButton } from "../ui/ThemeButton";
import { PageLoading } from "./PageLoading";

function Item({ to, icon, children }: { to: string; icon: ReactNode; children: string }) {
    return <NavLink to={to} className="relative flex min-h-12 flex-1 flex-col items-center justify-center gap-0.5 rounded-lg px-3 text-sm font-semibold md:flex-none md:flex-row md:justify-start md:gap-3 md:text-base">
        {({ isActive }) => <>
            {isActive && <motion.span layoutId="place" className="absolute inset-0 rounded-lg bg-mark" transition={{ type: "spring", stiffness: 420, damping: 34 }}/>}
            <span className={`relative transition-colors ${isActive ? "text-night" : "text-soft"}`}>{icon}</span>
            <span className={`relative transition-colors ${isActive ? "text-night" : ""}`}>{children}</span>
        </>}
    </NavLink>;
}

// Around every page for signed-in users: a column on the left, or a bar at the bottom on phones
export function Shell() {
    const navigate = useNavigate();
    // Checked once: after signing out, the button decides where to go
    const [signedIn] = useState(() => !!localStorage.getItem("token"));
    if (!signedIn) return <Navigate to="/signin" replace/>;

    return <div className="md:pl-60">
        <aside className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-surface p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:inset-y-0 md:right-auto md:flex md:w-60 md:flex-col md:border-t-0 md:border-r md:p-4">
            <Link to="/" className="mb-8 hidden items-center gap-2 px-2 pt-2 text-xl font-bold md:flex"><Logo className="size-8"/>Second Brain</Link>
            <nav aria-label="Main" className="flex gap-1 md:flex-col">
                <Item to="/dashboard" icon={<Icon name="library" className="size-6"/>}>Saved</Item>
                <Item to="/ask" icon={<AskIcon className="size-6"/>}>Ask</Item>
                <Item to="/settings" icon={<Icon name="settings" className="size-6"/>}>Settings</Item>
            </nav>
            <div className="mt-auto hidden items-center justify-between md:flex">
                <button type="button" onClick={() => { localStorage.removeItem("token"); navigate("/signin"); }}
                    className="flex min-h-11 items-center gap-3 rounded-lg px-3 font-semibold text-soft hover:bg-sunken hover:text-ink">
                    <Icon name="leave" className="size-6"/>Sign out
                </button>
                <ThemeButton className="text-soft hover:bg-sunken hover:text-ink"/>
            </div>
        </aside>
        <main className="min-h-dvh px-4 pt-6 pb-32 sm:px-8 md:pt-10 md:pb-16">
            <Suspense fallback={<PageLoading/>}><Outlet/></Suspense>
        </main>
    </div>;
}
