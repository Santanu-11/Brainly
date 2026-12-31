function parse(link: string): URL | null {
    try {
        return new URL(link);
    } catch {
        return null;
    }
}

const hostOf = (url: URL) => url.hostname.replace(/^(www|m|mobile|music)\./, "");

// Works for watch?v=, youtu.be, /shorts/, /live/ and /embed/ links.
// Returns null when the link is not a YouTube video.
export function getYoutubeEmbedUrl(link: string): string | null {
    const url = parse(link);
    if (!url) return null;

    const [first, second] = url.pathname.split("/").filter(Boolean);
    let id: string | null | undefined;

    if (hostOf(url) === "youtu.be") {
        id = first;
    } else if (hostOf(url) === "youtube.com") {
        id = ["shorts", "live", "embed"].includes(first) ? second : url.searchParams.get("v");
    }
    if (!id || !/^[\w-]+$/.test(id)) return null;

    // t=90, t=90s and t=1m30s all mean 90 seconds
    const time = url.searchParams.get("t") ?? url.searchParams.get("start") ?? "";
    const match = time.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/);
    const start = match ? Number(match[1] ?? 0) * 3600 + Number(match[2] ?? 0) * 60 + Number(match[3] ?? 0) : 0;

    return `https://www.youtube.com/embed/${id}${start ? `?start=${start}` : ""}`;
}

// Returns the tweet id from an x.com or twitter.com link, or null.
export function getTweetId(link: string): string | null {
    const url = parse(link);
    if (!url || !["x.com", "twitter.com"].includes(hostOf(url))) return null;
    return url.pathname.match(/\/status\/(\d+)/)?.[1] ?? null;
}

// 75 -> "1:15"
export function formatTime(seconds: number): string {
    const pad = (n: number) => String(n).padStart(2, "0");
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor(seconds / 60) % 60;
    return hours ? `${hours}:${pad(minutes)}:${pad(seconds % 60)}` : `${minutes}:${pad(seconds % 60)}`;
}

// Opens a YouTube link at a given second. Other links are returned as they are.
export function getLinkAtTime(link: string, start: number | null): string {
    const id = getYoutubeEmbedUrl(link)?.match(/embed\/([\w-]+)/)?.[1];
    return id && start !== null ? `https://www.youtube.com/watch?v=${id}&t=${start}s` : link;
}

// Which kind of link this is, or null if it is neither
export function getLinkType(link: string): "youtube" | "twitter" | null {
    const url = parse(link.trim());
    if (!url) return null;
    if (["youtube.com", "youtu.be"].includes(hostOf(url))) return "youtube";
    return ["x.com", "twitter.com"].includes(hostOf(url)) ? "twitter" : null;
}

export function getThumbnailUrl(link: string): string | null {
    const id = getYoutubeEmbedUrl(link)?.match(/embed\/([\w-]+)/)?.[1];
    return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
}
