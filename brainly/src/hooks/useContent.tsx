import axios from "axios";
import { useCallback, useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { BACKEND_URL } from "../config";
import { getErrorMessage } from "../errors";
import { processAgain } from "../api";
import type { ContentType, OwnContent } from "../types";

const authHeaders = () => ({ "Authorization": localStorage.getItem("token") });

const PAGE_SIZE = 24;
const REFRESH_MS = 5000;

export function useContent(type: ContentType | "all"){
    const [contents, setContents] = useState<OwnContent[]>([]);
    const [hasMore, setHasMore] = useState(false);
    const [limit, setLimit] = useState(PAGE_SIZE);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const navigate = useNavigate();

    const handleError = useCallback((err: unknown) => {
        // Token missing or expired: sign in again
        if (axios.isAxiosError(err) && err.response?.status === 401) {
            localStorage.removeItem("token");
            navigate("/signin");
            return;
        }
        setError(getErrorMessage(err));
    }, [navigate]);

    const latest = useRef(0);
    const refresh = useCallback(async () => {
        const request = ++latest.current;
        try {
            const response = await axios.get(`${BACKEND_URL}/api/v1/content`, {
                headers: authHeaders(),
                params: { limit, type: type === "all" ? undefined : type },
            });
            // A slow reply for an earlier filter must not replace a newer one
            if (request !== latest.current) return;
            setContents(response.data.content);
            setHasMore(response.data.hasMore);
            setError("");
        } catch (err) {
            if (request === latest.current) handleError(err);
        } finally {
            if (request === latest.current) setLoading(false);
        }
    }, [handleError, limit, type]);

    async function remove(contentId: string): Promise<boolean> {
        // Gone from the screen at once. If the server refuses, refresh brings it back.
        setContents((now) => now.filter((content) => content._id !== contentId));
        let done = false;
        try {
            await axios.delete(`${BACKEND_URL}/api/v1/content`, { headers: authHeaders(), data: { contentId } });
            done = true;
        } catch (err) {
            handleError(err);
        }
        await refresh();
        return done;
    }

    async function retry(contentId: string) {
        try {
            await processAgain(contentId);
            await refresh();
        } catch (err) {
            handleError(err);
        }
    }

    useEffect(()=>{
        refresh();
    },[refresh])

    // Only keep asking while something is being processed
    const processing = contents.some((content) => content.status === "pending");
    useEffect(()=>{
        if (!processing) return;
        const interval = setInterval(refresh, REFRESH_MS)

        return ()=>{
            clearInterval(interval);
        }
    },[processing, refresh])

    const loadMore = () => setLimit((current) => current + PAGE_SIZE);

    return {contents, hasMore, loadMore, loading, error, refresh, remove, retry};
}
