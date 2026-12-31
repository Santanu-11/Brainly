// npm run reread -- <username>
// npm run reread -- <username> "part of the title" <language>     for example: "Dhruv Rathee" hi
// Reads the captions of your saved videos again, for example after a fix in extract.ts.
// Videos whose text did not change are left alone.
import { withRetry } from "../ai";
import { initDb, pool } from "../db";
import { getTranscript, getYoutubeId } from "../extract";
import { indexContent } from "../indexer";

async function main() {
    // On Windows, npm can split a quoted title into words and leave ^ or " in them
    const [username, ...rest] = process.argv.slice(2);
    const language = rest.length > 1 ? rest.pop() : undefined;
    const titlePart = rest.join(" ").replace(/[\^"]/g, "").trim();
    if (!username) throw new Error("Add your username: npm run reread -- <username>");
    if (titlePart && !/^[a-z]{2,3}(-\w+)?$/i.test(language ?? "")) {
        throw new Error('Add a language code after the title, for example: npm run reread -- ' + username + ' "part of the title" hi');
    }
    await initDb();

    const user = await pool.query("SELECT id FROM users WHERE username = $1", [username]);
    if (!user.rows.length) throw new Error(`There is no user called "${username}"`);

    const { rows } = await pool.query(
        "SELECT id, title, link, segments, caption_language FROM contents WHERE user_id = $1 ORDER BY created_at",
        [user.rows[0].id]
    );
    const videos = rows.filter((row) => getYoutubeId(row.link ?? "")
        && (!titlePart || row.title?.toLowerCase().includes(titlePart.toLowerCase())));
    if (!videos.length) console.log(titlePart ? `No saved video has "${titlePart}" in its title` : "No saved videos");

    for (const video of videos) {
        try {
            const chosen = language ?? video.caption_language ?? undefined;
            const { segments, language: used, available, unsure } = await getTranscript(getYoutubeId(video.link)!, chosen);
            if (language) await pool.query("UPDATE contents SET caption_language = $2 WHERE id = $1", [video.id, language]);
            const text = (list: { text: string }[] | null) => (list ?? []).map((s) => s.text).join("\n");
            const changed = text(segments) !== text(video.segments);
            if (changed) {
                // Pending until it is processed, so a crash here is repaired on the next start
                await pool.query(
                    "UPDATE contents SET segments = $2, status = 'pending', status_message = NULL, revision = revision + 1, locked_until = now() + interval '10 minutes' WHERE id = $1",
                    [video.id, JSON.stringify(segments)]
                );
                await withRetry(() => indexContent(video.id));
            }
            console.log(`${changed ? "UPDATED  " : "same     "} ${video.title}: using ${used}, captions: ${available.join(", ")}`);
            if (unsure) console.log(`          Not sure which language is the original. To choose: npm run reread -- ${username} "${video.title}" <language>`);
        } catch (err: any) {
            // The old text stays when the captions cannot be read
            console.log(`FAILED    ${video.title}: ${err.message}`);
            process.exitCode = 1;
        }
    }
}

main()
    .catch((err) => {
        console.error(err.message);
        process.exitCode = 1;
    })
    .finally(() => pool.end());
