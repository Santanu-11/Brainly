import { AnimatePresence, motion } from "motion/react";
import { useState, type FormEvent } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { signin, signup } from "../api";
import { getErrorMessage } from "../errors";
import { Logo } from "../icons/Logo";
import { Button } from "../ui/Button";
import { ErrorText, TextField } from "../ui/Field";
import { ThemeButton } from "../ui/ThemeButton";

const words = {
    signin: { title: "Welcome back", button: "Sign in", other: "/signup", ask: "New here?", link: "Create an account" },
    signup: { title: "Create your account", button: "Create account", other: "/signin", ask: "Already have an account?", link: "Sign in" },
};

export default function Auth({ mode }: { mode: "signin" | "signup" }) {
    const navigate = useNavigate();
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [failed, setFailed] = useState({ mode, message: "", count: 0 });
    const [busy, setBusy] = useState(false);
    const [alreadyIn] = useState(() => !!localStorage.getItem("token"));
    if (alreadyIn && !busy) return <Navigate to="/dashboard" replace/>;

    const { title, button, other, ask, link } = words[mode];
    const error = failed.mode === mode ? failed.message : "";

    async function onSubmit(e: FormEvent) {
        e.preventDefault();
        setBusy(true);
        try {
            if (mode === "signup") await signup(username, password);
            await signin(username, password);
            navigate("/dashboard");
        } catch (err) {
            setFailed(({ count }) => ({ mode, message: getErrorMessage(err), count: count + 1 }));
            setBusy(false);
        }
    }

    return <div className="grid min-h-dvh md:grid-cols-[3fr_2fr]">
        <div className="flex flex-col p-4 sm:p-8">
            <div className="flex items-center justify-between">
                <Link to="/" className="flex min-h-11 items-center gap-2 text-xl font-bold"><Logo className="size-8"/>Second Brain</Link>
                <ThemeButton className="text-soft hover:bg-sunken"/>
            </div>
            {/* A wrong password shakes the form, like a head saying no */}
            <motion.form key={failed.count} onSubmit={onSubmit} animate={error ? { x: [0, -10, 9, -6, 4, 0] } : undefined} transition={{ duration: 0.4 }}
                className="m-auto flex w-full max-w-sm flex-col gap-5 py-10">
                <div className="overflow-hidden">
                    <AnimatePresence mode="wait" initial={false}>
                        <motion.h1 key={mode} initial={{ y: 50 }} animate={{ y: 0 }} exit={{ y: -50 }} transition={{ duration: 0.16 }} className="type-display text-4xl sm:text-5xl">{title}</motion.h1>
                    </AnimatePresence>
                </div>
                <TextField label="Username" name="username" autoComplete="username" required value={username} onChange={(e) => setUsername(e.target.value)}
                    minLength={mode === "signup" ? 3 : undefined} maxLength={mode === "signup" ? 30 : undefined}/>
                <TextField label="Password" name="password" type="password" required value={password} onChange={(e) => setPassword(e.target.value)}
                    autoComplete={mode === "signup" ? "new-password" : "current-password"} minLength={mode === "signup" ? 8 : undefined}
                    hint={mode === "signup" ? "At least 8 characters. There is no reset by email, so keep it safe." : undefined}/>
                <ErrorText>{error}</ErrorText>
                <Button type="submit" busy={busy} className="min-h-12 text-lg">{button}</Button>
                <p className="text-soft">{ask} <Link to={other} className="inline-block py-2 font-semibold text-link hover:underline">{link}</Link></p>
            </motion.form>
        </div>
        <div aria-hidden="true" className="hidden flex-col justify-end gap-3 overflow-hidden bg-brand p-10 text-white md:flex dark:bg-[#3d33bd]">
            {[78, 92, 64, 85].map((width) => <span key={width} style={{ width: `${width}%` }} className="h-5 rounded-sm bg-white/20"/>)}
            <p className="type-display text-4xl leading-tight lg:text-5xl"><mark className="marker">It was somewhere in the middle of that long video</mark></p>
            {[88, 71, 95, 60].map((width) => <span key={width} style={{ width: `${width}%` }} className="h-5 rounded-sm bg-white/20"/>)}
        </div>
    </div>;
}
