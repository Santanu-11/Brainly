# Brainly (Second Brain)

Save YouTube videos and tweets in one place, and share the whole collection with one link.

## Features

- Sign up and sign in (bcrypt password hashes, JWT that expires after 7 days)
- Save, filter and delete YouTube and Twitter/X links, shown as embeds
- Share everything through a public read-only link, and switch it off again
- **Ask my brain**: ask questions and get answers based only on your saved items, with links to the exact moment in the video
- Search your saved items by meaning
- Vote on answers, to find and fix the bad ones
- Input validation with Zod, and rate limits on signin, signup and questions

## Design

- Landing page with a playable demo, sign-in, saved items, ask, settings, shared page, privacy page and a "not found" page
- Light and dark theme. Motion follows the visitor's "reduce motion" setting.
- The landing page shows test results. After running `npm run eval:answers` again, update `TEST` in `brainly/src/landing/Landing.tsx`.
- Read `brainly/src/pages/Privacy.tsx` before other people use the app, and add who runs it and how to reach you.

## Tech

- **Frontend** (`brainly`): React 19, TypeScript, Vite, Tailwind CSS 4, Motion
- **Backend** (`brainly-backend`): Node.js, Express 5, TypeScript
- **Database**: PostgreSQL (Neon) with pgvector
- **AI**: Gemini (`gemini-embedding-001` and `gemini-3.5-flash-lite`)

## How Ask my brain works

1. Saving a link reads the video transcript or tweet text in the background.
2. The text is split into overlapping chunks, and each chunk is stored with its embedding in Postgres.
3. A question is embedded too, and the 8 closest chunks of that user are found by cosine similarity.
4. Gemini answers from those chunks only, and must cite them. An answer without a real source is not shown.

Transcripts come from an unofficial YouTube API that can break or be blocked on cloud servers. Items can always be given notes by hand instead.

## Run it locally

You need Node.js 20.19 or newer (22.12 or newer to run the tests) and a Postgres connection string, for example from [Neon](https://neon.tech).

1. Create `brainly-backend/.env`:

   ```
   DATABASE_URL="postgresql://..."
   JWT_SECRET="a random string of at least 32 characters"
   GEMINI_API_KEY="from Google AI Studio, only needed for Ask my brain"
   ```

2. Start the backend on http://localhost:3000. It creates the tables by itself.

   ```
   cd brainly-backend
   npm install
   npm run dev
   ```

3. In a second terminal, start the frontend on http://localhost:5173.

   ```
   cd brainly
   npm install
   npm run dev
   ```

## Test and measure

- `npm test` in `brainly` or `brainly-backend` runs the tests. The API tests write to the database, so they are skipped unless `TEST_DATABASE_URL` points to a separate one, for example a Neon branch.
- `npm run load -- <username>` in `brainly-backend` measures speed with 20 visitors at once.
- `npm run feedback` in `brainly-backend` shows how users rated the answers.
- `npm run check` in `brainly-backend` tests Gemini, YouTube and X, and says which one fails.
- `npm run reread -- <username>` in `brainly-backend` reads the captions of saved videos again. Add part of a title and a language code to choose the captions yourself: `npm run reread -- <username> "title" hi`.
- `npm run eval -- <username>` in `brainly-backend` measures how often search finds the right item. `npm run eval:draft -- <username>` first drafts the questions in `eval/questions.json` from your saved items, for you to review.
- `npm run eval:answers -- <username>` in `brainly-backend` tests the answers themselves: whether they are correct and supported by the cited sources, and whether the app says so when nothing saved answers the question (`eval/unanswerable.json`). A second, stronger model does the grading. All answers are saved in `eval/results.json`.
- `npm run eval:search -- <username>` in `brainly-backend` compares searching by meaning only with hybrid search, on the same questions.
- `npm run eval:chunks -- <username>` in `brainly-backend` compares chunk sizes on the same questions, without changing saved data.

## Engineering

**Search** is hybrid. Vectors (pgvector) find passages that mean the same as the question. Matching words, weighted so that rare ones count more, find names, dates and numbers. Both run in one Postgres query, in Hindi and English.

**Concurrency**
- Saving the same link twice at the same moment stores it once (advisory lock).
- Creating a share link is one atomic statement, so parallel requests get the same link.
- Background work is a queue in Postgres (`FOR UPDATE SKIP LOCKED`). Several servers can share it, and an item is picked up again if a server crashes.
- Editing an item while it is being processed throws away the old result (`revision`).
- Database changes run once, even when several servers start together.

**Security**
- bcrypt passwords, signed tokens that expire, and every query limited to the signed-in user
- Zod validation, rate limits, security headers (helmet) and an allow list of websites (CORS)
- Errors and logs never contain passwords, tokens, questions or share links

**Performance** (measured on one PC with a local database, 2,000 saved items and 20 visitors at once)

| | Before | After |
|---|---|---|
| Requests per second | 92 | 1,288 |
| Slowest 1% took over | 313 ms | 29 ms |
| Size of one reply | 898 KB | 2 KB |

The list now loads 24 items at a time, is compressed and has an index. The page only refreshes itself while an item is being processed.

**Maintenance**
- GitHub Actions tests every push. Dependabot suggests package updates each week.
- `/health` tells the host that the server runs. `/health/ready` also checks the database.
- One log line per request, with an id that the browser gets too (`X-Request-Id`)
- The server finishes running work before it stops, so a deploy does not cut anyone off.

To put it online, see [DEPLOY.md](DEPLOY.md).

## API

All routes start with `/api/v1`. Routes marked * need the token in the `Authorization` header.

| Method | Route | What it does |
|---|---|---|
| POST | `/signup` | Create an account |
| POST | `/signin` | Get a token |
| GET * | `/content` | List your saved items, newest first (`?limit=24&type=youtube`) |
| POST * | `/content` | Save an item (`title`, `link`, `type`, optional `notes`) |
| DELETE * | `/content` | Delete an item (`contentId`) |
| POST * | `/brain/share` | Turn sharing on or off (`share`) |
| PATCH * | `/content` | Change the notes of an item (`contentId`, `notes`) |
| POST * | `/content/process` | Read an item again (`contentId`) |
| POST * | `/search` | Find items by meaning and matching words (`question`) |
| POST * | `/ask` | Get an answer with sources (`question`) |
| GET * | `/account` | Username, number of items, share link |
| POST * | `/account/password` | Change the password and sign out other devices (`currentPassword`, `newPassword`) |
| DELETE * | `/account` | Delete the account and all its data (`password`) |
| POST * | `/feedback` | Rate an answer (`question`, `answer`, `helpful`, `comment`) |
| GET | `/brain/:shareLink` | Read a shared brain |
