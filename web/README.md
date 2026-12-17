# studio web app

A local app for testing the launch-video pipeline. You fill in the intake. Claude Code or Codex (you pick, per
run) captures the UI and writes a beat sheet, then waits. You approve or edit the sheet, the agent builds and reviews
the film, and you watch it in the HyperFrames player. Then you render it with or without music.

```bash
npm run web          # → http://localhost:4600  (PORT=… to change)
```

It listens on 127.0.0.1 only, and nothing leaves the machine except the agent's own model calls. It refuses requests
whose `Host` is not the local address and posts that come from another site, so a web page open in your browser
cannot start a run. Do not expose it through a proxy or tunnel: it has no sign-in. See [SECURITY.md](../SECURITY.md).

## A run

```
intake form ─► plan (agent: capture + beats.md) ─► you approve/edit ─► build (agent: film + review.md) ─► render ─► download
```

- Each run is a folder `~/.studio/runs/<id>/` (`STUDIO_RUNS=…` to move it), holding `run.json`, `events.jsonl`
  (the log) and `project/`. The project folder is an ordinary HyperFrames project.
  Runs stay outside the repo on purpose: Claude treats every file under a `--plugin-dir` as protected and
  refuses to write there.
- The agent reads the skills from the repo by path, so a run doesn't depend on the plugin being installed.
  Claude also gets `--plugin-dir` for the repo.
- Headless runs can't ask questions. The prompts tell the agent to take answers from `intake.md`, write down any
  assumption, and never download anything. If music is on, the build uses the track already licensed in
  `projects/oduo-launch` and copies its licence record.
- **Fixtures** (`web/fixtures/*.json`) prefill the form. `tasks` uses a demo web app that this server hosts at
  `/fixture-sites/tasks/`. `oduo` uses the supplied SwiftUI renders.
- **Compare** shows two runs side by side, with their film, beat sheet, review, time and cost. Use it to run the
  same intake on Claude and Codex.

## Agents

| | Command | Settings |
|---|---|---|
| Claude Code | `claude -p … --output-format stream-json --verbose --plugin-dir <repo> --add-dir <repo>` | `STUDIO_CLAUDE` (binary), `STUDIO_CLAUDE_MODE` (permission mode, default `acceptEdits`). Allowed tools: Bash, Read, Write, Edit, Glob, Grep, Skill, TodoWrite. |
| Codex | `codex exec --json -C <project> --add-dir <repo> -s workspace-write` | `STUDIO_CODEX` (binary; falls back to the CLI inside ChatGPT.app), `STUDIO_CODEX_SANDBOX` (default `workspace-write`). Network is on inside the sandbox, so the agent can load local dev servers. |

**Codex and the browser.** Codex's `workspace-write` sandbox can't start Chromium, which capture,
`hyperframes check` and snapshots all need. So for Codex runs the server runs a short whitelist of browser
commands on the agent's behalf. The agent calls them through `web/host.mjs`:

```bash
node <repo>/web/host.mjs capture               # kit/web-capture.mjs on the project
node <repo>/web/host.mjs sfx assets/sfx        # kit/sound/sfx.mjs
node <repo>/web/host.mjs hyperframes check     # also lint, snapshot, beats, audio, keyframes, compare, info, compositions, timeline
```

Limits:
- No shell, and the working directory is the run's project.
- Path arguments must stay inside the project.
- Requests are accepted only while that Codex run is running, and must carry its token from
  `.studio-host.json`.
- Be aware that `capture` executes the agent's own `web/capture.mjs` outside the sandbox, because it drives
  Playwright.

Everything else Codex does stays sandboxed.

Telemetry is off for everything the agent runs: `DO_NOT_TRACK`, `HYPERFRAMES_NO_TELEMETRY`,
`HYPERFRAMES_NO_UPDATE_CHECK` and `HYPERFRAMES_SKIP_SKILLS` are set on the agent process.

## Files

| | |
|---|---|
| `server.mjs` | HTTP API, run storage, live log (server-sent events), render via `kit/hf/render.mjs` |
| `agents.mjs` | starts and stops the two CLIs and turns their JSON streams into one event shape |
| `prompts.mjs` | the plan and build prompts, and `intake.md` |
| `app/` | the UI (plain HTML/JS; the player is `@hyperframes/player`, served from node_modules) |
| `fixtures/` | prefilled intakes, and demo sites under `fixtures/sites/` |
