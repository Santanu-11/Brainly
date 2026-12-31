import { describe, expect, it } from "vitest";
import { formatTime, getLinkAtTime, getLinkType, getThumbnailUrl, getTweetId, getYoutubeEmbedUrl } from "./links";

describe("getYoutubeEmbedUrl", () => {
    it.each([
        ["https://www.youtube.com/watch?v=abc_-1", "https://www.youtube.com/embed/abc_-1"],
        ["https://www.youtube.com/watch?v=abc&t=10s", "https://www.youtube.com/embed/abc?start=10"],
        ["https://www.youtube.com/watch?list=PL1&v=abc", "https://www.youtube.com/embed/abc"],
        ["https://youtu.be/abc?si=xyz&t=1m30s", "https://www.youtube.com/embed/abc?start=90"],
        ["https://m.youtube.com/shorts/abc", "https://www.youtube.com/embed/abc"],
    ])("%s", (link, expected) => {
        expect(getYoutubeEmbedUrl(link)).toBe(expected);
    });

    it.each(["https://www.youtube.com/@channel", "https://example.com/watch?v=abc", "https://notyoutube.com/watch?v=abc", "nonsense"])(
        "rejects %s", (link) => expect(getYoutubeEmbedUrl(link)).toBeNull());
});

describe("getTweetId", () => {
    it.each(["https://x.com/alex/status/123", "https://twitter.com/alex/status/123?s=20", "https://mobile.twitter.com/a/status/123"])(
        "%s", (link) => expect(getTweetId(link)).toBe("123"));

    it.each(["https://x.com/alex", "https://example.com/a/status/123", "nonsense"])(
        "rejects %s", (link) => expect(getTweetId(link)).toBeNull());
});

describe("getLinkAtTime", () => {
    it("opens videos at the right second and leaves other links alone", () => {
        expect(getLinkAtTime("https://youtu.be/abc?t=5", 90)).toBe("https://www.youtube.com/watch?v=abc&t=90s");
        expect(getLinkAtTime("https://youtu.be/abc", null)).toBe("https://youtu.be/abc");
        expect(getLinkAtTime("https://x.com/a/status/1", 90)).toBe("https://x.com/a/status/1");
    });
});

describe("formatTime", () => {
    it.each([[0, "0:00"], [75, "1:15"], [3725, "1:02:05"]])("%s", (seconds, expected) => {
        expect(formatTime(seconds)).toBe(expected);
    });
});

describe("getLinkType", () => {
    it.each([[" https://youtu.be/abc", "youtube"], ["https://m.youtube.com/watch?v=a", "youtube"], ["https://x.com/a/status/1", "twitter"],
        ["https://example.com", null], ["youtube", null]])("%s", (link, expected) => expect(getLinkType(link)).toBe(expected));
});

describe("getThumbnailUrl", () => {
    it("exists for videos only", () => {
        expect(getThumbnailUrl("https://youtu.be/abc?t=9")).toBe("https://i.ytimg.com/vi/abc/hqdefault.jpg");
        expect(getThumbnailUrl("https://www.youtube.com/@channel")).toBeNull();
    });
});
