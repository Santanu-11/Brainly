import axios from "axios";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { getSharedBrain } from "../api";
import Card from "../components/Card";
import { cardGrid } from "../components/cardGrid";
import { getErrorMessage } from "../errors";
import { PublicPage } from "../shell/PublicPage";
import type { Content } from "../types";

// Public page: no sign in needed, and nothing can be changed from here
export default function SharedBrain() {
    const { shareid = "" } = useParams();
    const [brain, setBrain] = useState<{ username: string; content: Content[] } | null>(null);
    const [error, setError] = useState("");

    useEffect(() => {
        const controller = new AbortController();
        getSharedBrain(shareid, controller.signal).then(setBrain)
            .catch((err) => { if (!axios.isCancel(err)) setError(getErrorMessage(err)); });
        return () => controller.abort();
    }, [shareid]);

    return <PublicPage>
        {error && <><h1 className="type-display text-4xl sm:text-6xl">Nothing to see here</h1><p role="alert" className="pt-4 text-lg text-soft">{error}</p></>}
        {!brain && !error && <div role="status" aria-label="Loading" className={cardGrid}>{[0, 1, 2].map((n) => <div key={n} className="reading h-64 rounded-xl bg-sunken"/>)}</div>}
        {brain && <>
            <h1 className="type-display max-w-4xl text-4xl wrap-anywhere sm:text-6xl">What {brain.username} saved</h1>
            <p className="pt-3 pb-8 text-lg text-soft">{brain.content.length === 0 ? "Nothing yet." : `${brain.content.length} ${brain.content.length === 1 ? "video or tweet" : "videos and tweets"}`}</p>
            <div className={cardGrid}>{brain.content.map(({ _id, type, link, title }) => <Card key={_id} type={type} link={link} title={title}/>)}</div>
        </>}
    </PublicPage>;
}
