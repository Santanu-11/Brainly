# Put Brainly online

`render.yaml` describes both parts: `brainly-api` (server) and `brainly-web` (website). The database stays on Neon.

## 1. Before you start

- Check that `brainly-backend/.env` is **not** in Git: `git status --ignored` must list it under ignored files.
- In Neon, create a separate branch for the live site, so that tests on your PC never touch real users.
- Run `npm install` in both folders, and commit the two `package-lock.json` files.

## 2. Put the code on GitHub

```
cd Brainly-main
git init -b main
git add .
git status
git commit -m "Brainly"
```

Read the `git status` list before the commit. There must be no `.env` in it. Then create an empty repository on GitHub and push to it. The **Actions** tab should turn green.

## 3. Create the services on Render

1. Choose **New > Blueprint** and pick your repository.
2. Fill in the values it asks for:

| Name | Value |
|---|---|
| `DATABASE_URL` | connection string of the Neon branch for the live site |
| `GEMINI_API_KEY` | your key |
| `CORS_ORIGIN` | address of `brainly-web`, for example `https://brainly-web.onrender.com` |
| `VITE_BACKEND_URL` | address of `brainly-api`, for example `https://brainly-api.onrender.com` |

You only know the two addresses for certain after the services exist. If they differ from what you typed, correct both values and deploy both services again. The website needs a new build, because the address is built into it.

## 4. Check it

- `https://<api address>/health/ready` shows `{"status":"ok"}`
- Sign up, save a link, ask a question, and open a share link in a private window
- Open `/dashboard` directly and refresh the page

## Good to know

- **Free servers sleep** when nobody visits, so the first visit after a while is slow.
- **YouTube often blocks cloud servers.** Reading transcripts can fail online even though it works on your PC. Items then ask for notes instead. Test this early.
- **Free AI limits are shared by all your users.** Keep an eye on them before you invite many people.
- `TRUST_PROXY=1` is right for Render. Another host may need a different number.

## Looking after it

| When | What |
|---|---|
| Every week | Merge Dependabot updates that pass the tests. Run `npm run feedback` with the live `DATABASE_URL`. |
| After a change to search or answers | Run the evals and compare with the numbers in your README |
| When the database must change | Add a new entry at the end of `src/migrations.ts`. Never edit an old one. |
| When a deploy goes wrong | Roll back on Render first, then look for the cause |
| When a user reports an error | Search the logs for the `X-Request-Id` of the reply |
| Once | Practise restoring the database from Neon's history, before you need it |
