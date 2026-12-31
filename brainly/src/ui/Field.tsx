import { useId, useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";

const box = "w-full rounded-lg border-2 border-line bg-surface px-3 text-ink transition-colors placeholder:text-soft/70 hover:border-soft focus:border-brand focus:outline-none";

interface Extra { label: string; hint?: string }

export function TextField({ label, hint, type = "text", className = "", ...rest }: Extra & InputHTMLAttributes<HTMLInputElement>) {
    const id = useId();
    const [shown, setShown] = useState(false);
    const secret = type === "password";
    return <div className={className}>
        <label htmlFor={id} className="block pb-1 font-semibold">{label}</label>
        <div className="relative">
            <input id={id} type={secret && shown ? "text" : type} aria-describedby={hint ? `${id}-hint` : undefined}
                className={`${box} min-h-12 ${secret ? "pr-16" : ""}`} {...rest}/>
            {secret && <button type="button" onClick={() => setShown(!shown)} aria-label={shown ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 px-3 text-sm font-semibold text-link">{shown ? "Hide" : "Show"}</button>}
        </div>
        {hint && <p id={`${id}-hint`} className="pt-1 text-sm text-soft">{hint}</p>}
    </div>;
}

export function TextArea({ label, hint, ...rest }: Extra & TextareaHTMLAttributes<HTMLTextAreaElement>) {
    const id = useId();
    return <div>
        <label htmlFor={id} className="block pb-1 font-semibold">{label}</label>
        <textarea id={id} aria-describedby={hint ? `${id}-hint` : undefined} className={`${box} py-2`} {...rest}/>
        {hint && <p id={`${id}-hint`} className="pt-1 text-sm text-soft">{hint}</p>}
    </div>;
}

export function ErrorText({ children }: { children?: string }) {
    return <div role="alert" className="in-[form]:empty:-mb-4">{children && <p className="font-medium text-danger">{children}</p>}</div>;
}
