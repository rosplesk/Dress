# Build & deploy target

You never trigger the deploy yourself, **but the app you build is eventually
deployed to Vercel** by the platform — so your output must build cleanly under
Vercel's process. `npm run build` must exit 0. The script is an `&&` chain:
`node scripts/with-app-env.mjs vite build`, then `node scripts/write-sw.mjs`,
then `npm run db:migrate`. The first non-zero status stops the chain.
`write-sw.mjs` writes `.vercel/output/static/sw.js` and does not create that
directory. The current worker calls `skipWaiting()`, deletes Cache Storage
on activate, and unregisters. It does not precache the build and it has no
`fetch` handler. If the static directory is missing, `write-sw.mjs` throws
and `db:migrate` does not run.
`db:migrate` applies pending top-level `migrations/*.sql` when
`DATABASE_URL` is set. It exits 0 without connecting when `DATABASE_URL` is
unset, when `migrations/` is missing, or when that directory has no top-level
`*.sql` file. `migrations/auth/` is not applied. A file that is already
recorded still causes a connection; the log is then `up to date.`
`npm run build:dev` is `vite build --mode development` only. Vite's command
is still `build`, so the nitro preset still runs and can overwrite
`.vercel/output`. It does not run `write-sw.mjs` or `db:migrate`. It is not
this production gate. Do not run it at the same time as `npm run build`.
Code that works under `npm run dev` but breaks a production / SSR build is a bug.
Watch for dev-only deps, server-only Node APIs run at import time, runtime
filesystem writes, and hard-coded ports / hosts / secrets.

Vercel installs with `npm install --omit=dev` (`vercel.json`), so anything the
production build imports — Vite plugins, PostCSS/Tailwind plugins, type-only
packages a `vite.config` imports — must be in `dependencies`. Only lint, format
and test tooling belongs in `devDependencies`; a package added with
`npm install -D` will be missing on deploy and the build fails with
"Cannot find package".

## A passing `npm run build` does not mean the deployed app renders

The most common blank-deploy failure is
`Failed to load module script … MIME type "text/html"`: the built `index.html`
requests JS assets that 404 in prod, so the server returns the HTML fallback
(wrong MIME) and the page is blank. Fix the asset base path / build output so
`/assets/*` resolve, and ensure the SPA/SSR fallback doesn't shadow real asset
requests — then re-verify the served build renders.

If you edit source after starting the build, run `npm run build` again, then
`npm run preview:restart`. Restart sends SIGTERM to every listener on port
8081, then SIGKILL if the process is still alive after a wait of up to 3
seconds. A process-group leader is signaled with its group. The targets are
not limited to Vite. Do not smoke the previous build. Full stop and restart
exit statuses are in `AGENTS.md`.

## What `vite.config.ts` already does

The workspace ships a ready `vite.config.ts` and `tsconfig.json` — don't
recreate them, and don't import a vendored `vite-tanstack-config` preset. The
config:

- binds the dev port `0.0.0.0:8080`;
- pins `vite preview` to loopback `127.0.0.1:8081`, so the built output can
  never be picked up as the user's live preview;
- gates `nitro({ preset: "vercel" })` on `command === "build" || isPreview`, so
  it never runs in dev — left on in dev, nitro opens a second dev-server port,
  which breaks the single-port 8080 live preview — but still serves the built
  output under `vite preview`;
- mounts `grokPwaPlugin()`.

If you edit it, preserve both port contracts, the build/preview-gated nitro
plugin **including its `serverDir: "./server"` option** (without it the deployed
app loses the Home Screen install page), and `grokPwaPlugin()`.
