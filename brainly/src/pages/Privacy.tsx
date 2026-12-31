import { PublicPage } from "../shell/PublicPage";

// Describes what the code really does. Change it when the code changes, and add who runs the
// app and how to reach them before other people use it.
const parts: [string, string[]][] = [
    ["What is stored", [
        "Your username, and your password in a form that cannot be read back.",
        "The links, titles and notes you save, and the transcript or tweet text that belongs to them.",
        "Your vote on an answer, with the question and the answer, if you choose to vote.",
        "Questions you ask are not stored unless you vote.",
    ]],
    ["Who else gets it", [
        "Google. Titles, transcripts, tweets, notes and questions are sent to its Gemini service to search and write answers. On Gemini's free plan, Google may use them to improve its products, so do not save anything confidential.",
        "YouTube and X. Pictures, videos and tweets load from their servers, which can then see your visit.",
        "Anyone with your share link, if you create one. They see your username and what you saved, but not your notes.",
    ]],
    ["On your device", [
        "The app keeps you signed in for 7 days and remembers your theme. It has no advertising or tracking of its own.",
    ]],
    ["Deleting it", [
        "Deleting an item removes its text and notes. Deleting your account in Settings removes everything. Backups of the database can keep a copy for a short time after that.",
    ]],
];

export default function Privacy() {
    return <PublicPage>
        <h1 className="type-display max-w-3xl text-4xl sm:text-6xl">What happens to what you save</h1>
        <div className="pt-6">
            {parts.map(([title, points]) => <section key={title} className="grid gap-3 border-t border-line py-8 md:grid-cols-[16rem_1fr] md:gap-10">
                <h2 className="type-display text-2xl">{title}</h2>
                <div className="flex max-w-2xl flex-col gap-3 text-lg">{points.map((point) => <p key={point}>{point}</p>)}</div>
            </section>)}
        </div>
    </PublicPage>;
}
