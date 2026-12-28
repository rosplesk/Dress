# Browser QA (agent-driven only; the user is not your QA)

`AGENTS.md` § "Execution loop" states the mandatory pass. This is the menu of
capabilities and the depth judgment around it.

Everything here runs **in the sandbox** against `http://127.0.0.1:8080` — it is
**not** the user's Grok chat tab. Use whatever browser capability you have
**yourself**, so quality beats curl-only.

1. **Grok browser / computer-use / MCP browser tools**, if listed — open
   `http://127.0.0.1:8080`, glance at the UI, screenshot if supported.
2. **`web_fetch`** on that URL for an HTML-only check.
3. **Playwright helper (preinstalled)** — one Chromium launch checks desktop
   and mobile, writes both screenshots, and writes a JSON verdict. The
   mobile PNG and the JSON path are derived from the desktop PNG path:
   remove one trailing `.png` of either case, then add `-mobile.png` or
   `.json`. A path with no `.png` suffix keeps that whole name as the base.
   A third positional argument is ignored. `--baseline <file>` or
   `--baseline=<file>` may appear before or after the positionals.

```bash
mkdir -p /workspace/screenshots
node scripts/browser-smoke.mjs http://127.0.0.1:8080/ /workspace/screenshots/app-builder-preview.png
# Writes app-builder-preview.png, app-builder-preview-mobile.png, and app-builder-preview.json.
# Read the JSON. Exit status 0 does not cover brandWarnings, authWarnings,
# horizontalOverflow, or divergesFromBaseline. Also read both PNGs.
# The JSON does not detect a blank page or overlapping controls.
```

One run uses desktop 1280×800 and mobile 390×844. The default URL is
`http://127.0.0.1:8080/`. The default desktop PNG is
`/workspace/screenshots/app-builder-preview.png`. The URL must be loopback
unless `BROWSER_ALLOW_EXTERNAL_HOST=1`. The PNG must stay under `/workspace`
(see `scripts/browser-guard.mjs`). Optional
`--baseline <verdict.json>` compares against an earlier verdict. The flag
overrides `BROWSER_SMOKE_BASELINE`. An empty value means no comparison.
A missing or unreadable baseline is recorded as `divergesFromBaseline: true`
and does not by itself change the exit status. Unknown flags exit 1.
Full field list: `AGENTS.md` Command reference.

4. **`agent-browser` (preinstalled)** — the interactive pass: click, type, hold
   keys, read state back out. § "Interactive QA" below; it is also what the
   `controls` §5c self-test runs.

## Built output

Serve the production build with `npm run preview:restart` (loopback
`127.0.0.1:8081`). Pass the dev verdict JSON as `--baseline`. Use a different
desktop PNG so the new verdict JSON is not the baseline file.

```bash
npm run preview:restart   # SIGTERM, then SIGKILL after up to 3s, for every listener on 8081 (process group if the pid is the group leader); then npm run preview
node scripts/browser-smoke.mjs http://127.0.0.1:8081/ /workspace/screenshots/app-builder-built.png --baseline /workspace/screenshots/app-builder-preview.json
npm run preview:stop      # exit 0 if 8081 is free, including when nothing was listening; exit 1 if a pid survives SIGKILL, the listener has no readable pid, /proc is missing, or the arguments are wrong
```

Read `divergesFromBaseline`, `baselineReasons`, `brandWarnings`, and
`authWarnings` in the new JSON. Those fields do not change the process exit
status. Exit status 0 only means every viewport returned HTTP below 400 and
recorded no console or page error. Inspect both built PNGs as well. An empty
warning list is not a substitute for that. An empty `authWarnings` on port
8081 is indeterminate: `vite preview` does not serve `/__app-env`.

`npm run preview:restart` (`scripts/preview.mjs`) sends SIGTERM to every
process it can see listening on port 8081, then SIGKILL if that process is
still alive after a wait of up to 3 seconds. It then starts `npm run preview`
in the background and returns when `http://127.0.0.1:8081/` answers, or
exits 1. Use it instead of a bare `npm run preview`: `vite preview` sets
`strictPort`, so an old preview both fails a plain start and keeps serving
the previous build. `npm run preview:stop` only stops. It exits 0 when it
stopped the listeners and when nothing was listening. It exits 1 when a pid
survives SIGKILL, when a listener inode has no readable pid, when `/proc` is
missing, or when the arguments are wrong. The pidfile is deleted only after
a successful stop.

## Interactive QA — `agent-browser`

```bash
agent-browser open http://127.0.0.1:8080/
agent-browser snapshot -i                        # a11y tree with @e1 refs
agent-browser click @e1                          # or: find text "Start" click
agent-browser fill "#email" you@example.com      # type <text> for keystrokes
agent-browser press Enter                        # a tap; holding: see "Keys"
agent-browser wait --fn "window.__ready === true"   # or: wait 500 (ms)
agent-browser eval "document.querySelectorAll('.card').length"
agent-browser console                            # or: errors (page errors)
agent-browser screenshot /workspace/screenshots/step.png
agent-browser close
```

**Any multi-verb flow goes in one `batch`.** Each invocation is a tool call of
its own, so a 10-verb flow costs ten round trips; `batch` runs the flow in one.
Reach for it by default and drop to single commands only for a one-off probe.
It takes the commands as a JSON array of string arrays on stdin, which also
sidesteps the shell quoting a flow with quotes in its `eval` would need:

```bash
agent-browser batch --bail <<'JSON'
[["open","http://127.0.0.1:8080/"],
 ["find","text","Add note","click"],
 ["fill","#title","Grocery list"],
 ["press","Enter"],
 ["wait","300"],
 ["eval","if (![...document.querySelectorAll('li')].some(n => n.textContent.includes('Grocery list'))) throw Error('note did not appear in the list')"],
 ["screenshot","/workspace/screenshots/note-added.png"]]
JSON
```

That is the shape for any app: drive the thing a user would do, then assert the
result with a throwing `eval`. It exits 0 when the note lands and 1 when it does
not, so one tool call is the whole verdict. No `close` — the page is still there
for the next check.

`--bail` stops at the first failing command; without it the later ones still
run. Either way a failed step exits non-zero, so a batch is a verdict. That is
how to keep an interactive pass cheap — one tool call instead of one per verb.
`controls` §5c is the worked example.

**`open` once.** The page outlives the command: a later invocation, batched or
not, keeps the DOM and any `window` state you set. A second `open` re-navigates
and **discards that state**, so starting every batch with one both costs a page
load and throws away the state you just built. Open at the start of a pass and
again only after a rebuild, or to reset deliberately.

**Match the depth of the pass to the app.** A page that only renders is done
once the smoke screenshots look right — the interactive verbs are for apps with
something to drive. Verify each behaviour once; re-run a check after you change
the code it covers, not otherwise.

**A `✓` from `open` is not "the page loaded".** An HTTP error page reports
`✓` too (a 404 as `✓ Error response`), so assert on page content — a `find`, a
throwing `eval` — rather than trusting the tick.

The image build asserts the core verbs stay in the CLI's subcommand list.
**Their arguments and flags are not checked** — they are upstream's, and
upstream ships ~17 releases a month, so a manual here would be stale on arrival:
if a command rejects what you typed, `agent-browser <cmd> --help` decides, not
this file.

**`@ref`s go stale.** A `@e1` is valid only for the `snapshot` that produced
it, so re-snapshot after any DOM change — navigation, a click that re-renders,
a route change — rather than reusing an old ref. It is the most common misuse.

**`find text` is case-sensitive.** It matches a substring of an element's
trimmed text — `find text "Play" click` hits `Play now` — but `start` will not
find `Start`. Copy the label from `snapshot -i`; guessing it costs a failed
command and a re-snapshot.

**Keys.** `press <key>` sends a real `event.code` (`press d` → `KeyD`) and is
the only single-key command `--help` documents; raw keystrokes at the current
focus, with no selector, are `keyboard type <text>`. `keydown`/`keyup` exist but
are undocumented and send **`event.code === ""`**, so a game that tracks
`event.code` never sees them — do not build a check on either. Hold keys from
inside the page instead: the game's own probe (`controls`
§5b), or dispatch the event yourself, on `document.body` with `bubbles: true`
so listeners on `document` or `window` see it — dispatching on `window` itself
does not reach a `document` listener:

```bash
agent-browser eval "document.body.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', key: 'a', bubbles: true }))"
```

**Falsy is not failure — throw.** `eval "false"` exits **0**; `eval "if (!cond)
throw Error('why')"` exits **1**. Throwing is what turns a check into a verdict
instead of a line of output you have to read yourself; `controls` §5c is the
worked example. Anything past one expression goes in an IIFE —
`eval "(() => { … })()"`, the form the image build asserts and the only one you
can re-run (a bare `const x = …` fails the second time with "already
declared") — or through `eval --stdin` with a heredoc, or `eval -b <base64>`,
when the quoting gets awkward. `eval` awaits a promise, so an `async` IIFE
works and its rejection still exits 1: that is how you time something in page
time rather than across command round-trips.

**Output modes.** Plain output is a line per command (`eval "1+1"` prints `2`)
and is the default for a reason: `--json` wraps each one in a repeated
`lifecycle` block, measured at ~1 KB for three commands whichever three, so it
is worth it only when you are parsing. Same for
snapshots: prefer `snapshot -i | grep -i "<thing>"` or `snapshot -s "#sel"`,
and keep a bare `snapshot` for a page you cannot otherwise navigate.

**Operating notes** (conventions, not enforcement): loopback targets and
screenshots under `/workspace/screenshots/`, the same rules as everywhere else
here; a `--session <name>` per flow if you ever run two at once; if a command
hangs, `agent-browser close` and retry.

### Fallback

`agent-browser` is the tool for interactive QA. If it fails **twice on the same
step** — daemon wedged, a command it does not support — fall back to a short
Playwright script (still installed) and say so in one line of your summary.

## How deep to go

Depth **beyond the mandatory smoke pass + screenshot read** is your judgment: a
landing page usually needs nothing more than that pass. For a game with WASD /
vehicles / flight, still verify control signs (A left / D right from a chase
cam) per `.grok/skills/controls/SKILL.md` — you don't have to play end-to-end,
but inverted A/D must not ship.
