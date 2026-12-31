import { Link } from "react-router-dom";
import { PublicPage } from "../shell/PublicPage";

export default function NotFound() {
    return <PublicPage>
        <h1 className="type-display max-w-4xl text-5xl sm:text-7xl">This page isn't in anyone's memory</h1>
        <p className="py-6 text-lg text-soft">The address may be mistyped, or the page has moved.</p>
        <Link to="/" className="inline-flex min-h-12 items-center rounded-lg bg-brand px-5 font-semibold text-white hover:bg-brand-strong">Go to the start page</Link>
    </PublicPage>;
}
