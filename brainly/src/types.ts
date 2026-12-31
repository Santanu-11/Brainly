export type ContentType = "twitter" | "youtube";

export interface Content {
    _id: string;
    title: string;
    link: string;
    type: ContentType;
}

// "no_text" and "failed" both mean the link could not be read. Only "failed" may work on a retry.
export type ContentStatus = "pending" | "ready" | "no_text" | "failed";

// Your own items have more detail than shared ones
export interface OwnContent extends Content {
    notes: string;
    status: ContentStatus;
    statusMessage: string | null;
}

export interface Source {
    number?: number;
    contentId: string;
    title: string;
    link: string;
    type: ContentType;
    text: string;
    start: number | null;
}
