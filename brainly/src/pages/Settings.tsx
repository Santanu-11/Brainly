import axios from "axios";
import { motion } from "motion/react";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { changePassword, deleteAccount, getAccount, type Account } from "../api";
import { ShareControls } from "../components/ShareControls";
import { getErrorMessage } from "../errors";
import { setTheme, useTheme, type Theme } from "../theme";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { ErrorText, TextField } from "../ui/Field";
import { Icon } from "../ui/Icon";
import { useToast } from "../ui/toast";

function Section({ title, children }: { title: string; children: ReactNode }) {
    return <section className="grid gap-4 border-t border-line py-8 md:grid-cols-[14rem_1fr] md:gap-10">
        <h2 className="type-display text-2xl">{title}</h2>
        <div className="max-w-lg">{children}</div>
    </section>;
}

const themes: [Theme, string][] = [["light", "Light"], ["dark", "Dark"], ["system", "Same as my device"]];

function PasswordForm() {
    const toast = useToast();
    const [current, setCurrent] = useState("");
    const [next, setNext] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    async function onSubmit(e: FormEvent) {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
            await changePassword(current, next);
            setCurrent("");
            setNext("");
            toast("Password changed. Other devices are signed out.");
        } catch (err) {
            setError(getErrorMessage(err));
        }
        setBusy(false);
    }

    return <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <TextField label="Current password" type="password" autoComplete="current-password" required value={current} onChange={(e) => setCurrent(e.target.value)}/>
        <TextField label="New password" type="password" autoComplete="new-password" required minLength={8} value={next} onChange={(e) => setNext(e.target.value)} hint="At least 8 characters"/>
        <ErrorText>{error}</ErrorText>
        <Button type="submit" busy={busy} className="self-start">Change password</Button>
    </form>;
}

function DeleteAccount({ username }: { username: string }) {
    const navigate = useNavigate();
    const toast = useToast();
    const [open, setOpen] = useState(false);
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);
    const close = () => { setOpen(false); setPassword(""); setError(""); };

    async function onSubmit(e: FormEvent) {
        e.preventDefault();
        setBusy(true);
        setError("");
        try {
            await deleteAccount(password);
            localStorage.removeItem("token");
            toast("Your account is deleted");
            navigate("/");
        } catch (err) {
            setError(getErrorMessage(err));
            setBusy(false);
        }
    }

    return <>
        <p className="pb-4 text-soft">Deletes your account, saved links, notes, votes and share link. This cannot be undone.</p>
        <Button look="danger" onClick={() => setOpen(true)}>Delete account</Button>
        <Dialog open={open} title={`Delete the account ${username}?`} onClose={close}>
            <form onSubmit={onSubmit} className="flex flex-col gap-4">
                <p className="text-soft">Everything you saved is deleted for good.</p>
                <TextField label="Your password" type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)}/>
                <ErrorText>{error}</ErrorText>
                <div className="flex flex-wrap gap-2">
                    <Button type="submit" look="danger" busy={busy}>Delete account</Button>
                    <Button look="quiet" onClick={close}>Keep my account</Button>
                </div>
            </form>
        </Dialog>
    </>;
}

export default function Settings() {
    const navigate = useNavigate();
    const { theme } = useTheme();
    const [account, setAccount] = useState<Account | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        let gone = false;
        getAccount().then((data) => { if (!gone) setAccount(data); }).catch((err) => {
            if (gone) return;
            if (axios.isAxiosError(err) && err.response?.status === 401) {
                localStorage.removeItem("token");
                navigate("/signin");
            } else setError(getErrorMessage(err));
        });
        return () => { gone = true; };
    }, [navigate]);

    return <div className="mx-auto max-w-4xl">
        <h1 className="type-display pb-6 text-4xl sm:text-5xl">Settings</h1>
        <ErrorText>{error}</ErrorText>
        <Section title="Account">
            {account ? <>
                <p className="text-xl font-bold wrap-anywhere">{account.username}</p>
                <p className="text-soft">{account.items} saved, {account.ready} ready to ask about</p>
            </> : !error && <div className="reading h-12 rounded-md bg-sunken"/>}
            <Button look="quiet" className="mt-4" icon={<Icon name="leave"/>} onClick={() => { localStorage.removeItem("token"); navigate("/signin"); }}>Sign out</Button>
        </Section>
        <Section title="Appearance">
            <div role="group" aria-label="Theme" className="flex flex-wrap gap-1 rounded-lg bg-sunken p-1 sm:inline-flex">
                {themes.map(([value, name]) => <button key={value} type="button" aria-pressed={theme === value} onClick={(e) => setTheme(value, e.currentTarget)}
                    className="relative min-h-11 px-4 font-semibold">
                    {theme === value && <motion.span layoutId="theme" className="absolute inset-0 rounded-md bg-surface" transition={{ type: "spring", stiffness: 420, damping: 34 }}/>}
                    <span className="relative">{name}</span>
                </button>)}
            </div>
        </Section>
        <Section title="Sharing">
            {account && <ShareControls hash={account.shareHash} onChange={(shareHash) => setAccount({ ...account, shareHash })}/>}
        </Section>
        <Section title="Password"><PasswordForm/></Section>
        <Section title="Delete account"><DeleteAccount username={account?.username ?? ""}/></Section>
    </div>;
}
