# studio: roadmap

Goal: creators point studio at their software and get a launch video. It ships as a **Claude Code plugin**,
a **Codex plugin** (one source, two manifests), and a **web app** used mainly to test and demo the pipeline.

## Why it is built on HyperFrames

studio started with its own renderer (`kit/render.mjs`). A spike on HyperFrames 0.10.18 (Apache 2.0) rebuilt
one film with real SwiftUI frames, camera punch-ins, per-word titles and a caption on a real voice line;
`hyperframes check` passed and 17.5 s rendered in 12 s. So studio now builds on it.

What HyperFrames provides, so studio doesn't build it:

| Need | HyperFrames |
| --- | --- |
| Deterministic HTML → MP4, audio mix | `render` |
| Motion and title craft, transitions, camera moves | the `/hyperframes` skill references and the registry |
| QA | `check`: layout overflow, contrast, type floor, frozen motion, motion assertions |
| Captions, TTS, transcription, beats | `/media-use`, `beats`, `audio`, `normalize-audio` |
| Aspect ratios | `--resolution` presets |
| Web preview | `@hyperframes/player` |

What studio adds:

1. **Real app UI without screen recording**: `kit/web-capture.mjs` (scripted Playwright flows, clean profile,
   frozen clock, element marks) and `kit/swiftui-render` (the app's own SwiftUI views offscreen).
2. **An opinionated launch-video skill**: fixed rules on story, look, type and motion
   (`skills/studio-look/RULES.md`), layered on `/hyperframes`, which stays the authority on the render contract.
3. **Motion and look helpers** for those rules: `kit/hf/studio-motion.js` and `kit/hf/studio-look.css`.

## Decisions

- The web app runs locally (`npm run web`), mainly as a test harness. Hosting may come later.
- The web app can drive Claude Code or Codex, switchable per run, to compare both plugins on one input.
- Music and sound effects come from free libraries only, and each track's licence is checked and recorded
  next to it (`credits.md`). UI sounds are synthesised.
- HyperFrames telemetry is always off in studio's skills and scripts.
- macOS system fonts can't be bundled or rendered in the cloud, so films use Inter unless the product
  supplies its own font.

## Phases

1. **Foundation** (done): repo layout, both plugin manifests, HyperFrames pinned, telemetry off.
2. **Motion and look helpers** (done): `kit/hf`. Still to port: the macOS desktop and menu-bar mock from
   `kit/studio.js`.
3. **Capture skill** (done): `skills/app-capture`; web capture at 3× with element shots, full-page shots,
   deterministic clips, mark rects and a manifest; SwiftUI at `STUDIO_SCALE` (default 3).
4. **Launch-video skill** (in use): intake, three hooks, beat sheet for approval, build in scene files,
   `check` and contact-sheet review, render, poster frame. The skill describes 9:16 and 1:1 formats and an
   optional GIF, but `kit/hf/render.mjs` and the web app render 16:9 only, and no example film has a second format yet.
5. **Sound** (in use): music bed on a beat grid, ducked under a product voice, and synthesised UI sounds.
   Films have no voiceover by default (rule 6), so TTS voiceover is not planned beyond what HyperFrames offers.
6. **Web app** (done, see `web/README.md`).
7. **Later**: Windows desktop block, phone frames, a VM path for flows across several apps.

## Known issues

- Codex's `workspace-write` sandbox blocks Chromium. The web app runs a whitelist of browser commands for
  Codex runs (`web/host.mjs`). The plugin used directly in Codex has no such bridge yet.
- Codex installs the whole repo into its plugin cache (`node_modules` and `projects` included). The plugin
  should move into its own folder, or ship as a slim release branch.
- SwiftUI renders go soft when the camera punches in beyond about 1.3× of the capture scale. Capture at 3–4×.
- `projects/tasks-launch` still uses one `index.html`; HyperFrames warns
  `nested_structure_needs_subcomposition`. The launch-video skill builds one scene file per beat.
