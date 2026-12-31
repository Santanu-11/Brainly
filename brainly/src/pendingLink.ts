// A link pasted on the landing page waits here until the visitor has an account.
// sessionStorage: it is gone when the tab is closed.
const KEY = "pendingLink";

export function keepLink(link: string) {
    try {
        sessionStorage.setItem(KEY, link);
    } catch { /* private window: the link has to be pasted again */ }
}

export function takeLink(): string {
    try {
        const link = sessionStorage.getItem(KEY) ?? "";
        sessionStorage.removeItem(KEY);
        return link;
    } catch {
        return "";
    }
}
