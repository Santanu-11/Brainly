import { useEffect, useRef } from "react";
import { useTheme } from "../theme";

interface TwitterWidgets {
    widgets: { createTweet: (id: string, element: HTMLElement, options: { theme: "light" | "dark"; dnt: boolean }) => Promise<HTMLElement | undefined> };
}

declare global {
    interface Window { twttr?: TwitterWidgets }
}

let twitterScript: Promise<TwitterWidgets> | null = null;

// Loads Twitter's script once, the first time a tweet is shown.
function loadTwitter() {
    twitterScript ??= new Promise((resolve, reject) => {
        const script = document.createElement("script");
        script.src = "https://platform.twitter.com/widgets.js";
        script.async = true;
        script.onload = () => window.twttr?.widgets ? resolve(window.twttr) : reject(new Error("Twitter did not load"));
        script.onerror = () => reject(new Error("Twitter did not load"));
        document.body.appendChild(script);
    });
    return twitterScript;
}

export function Tweet({ id }: { id: string }) {
    const ref = useRef<HTMLDivElement>(null);
    const { dark } = useTheme();

    useEffect(() => {
        const element = ref.current;
        let cancelled = false;

        loadTwitter()
            .then((twttr) => {
                if (!cancelled && element) return twttr.widgets.createTweet(id, element, { theme: dark ? "dark" : "light", dnt: true });
            })
            .catch(() => { /* blocked or offline: the card still shows the link */ });

        return () => {
            cancelled = true;
            element?.replaceChildren();
        };
    }, [id, dark]);

    return <div ref={ref}></div>
}
