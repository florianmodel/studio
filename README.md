# studio

Launch videos made from your product's real UI, without screen recording.

Point studio at a web app or a Mac app. It captures the real interface in a clean, scripted session, proposes a
15–30 second benefit-first story for you to approve, builds it as a [HyperFrames](https://www.npmjs.com/package/hyperframes)
composition, checks it, and renders an MP4.

studio is three things in one repo:

- **A plugin** for Claude Code and Codex (`skills/`), which runs the whole process in a conversation.
- **Capture and render tools** (`kit/`), which you can also run by hand.
- **A local web app** (`web/`) for running and comparing video runs. See [web/README.md](web/README.md).

![A frame from the Oduo example film: the app's real Live Transcript window](projects/oduo-launch/renders/poster.png)

*A frame from the example film in `projects/oduo-launch`. The window content is the app's own SwiftUI view, rendered offscreen.*

The repo holds no videos. Render the example yourself with the command under [Use the tools by hand](#use-the-tools-by-hand).

> **Status:** early (0.1.x). It works on the author's Mac and is not yet tested elsewhere. Expect rough edges.

## Requirements

- **macOS.** The Mac capture path and the desktop mock use system tools and fonts. Web capture and HyperFrames
  rendering may work on other systems but are untested.
- Node.js 22.19 or later (HyperFrames requires it).
- FFmpeg with libx264 and AAC.
- Xcode command-line tools, only for capturing SwiftUI apps.
- Claude Code or Codex, to use the skills.
- The HyperFrames skills (`/hyperframes`) installed in your agent. studio's rules sit on top of them and do not
  replace them.

## Setup

```bash
git clone https://github.com/florianmodel/studio.git
cd studio
npm install
npx playwright install chromium
```

## Use it as a plugin

In Claude Code, load the repo as a plugin for one session:

```bash
claude --plugin-dir /path/to/studio
```

Or add it as a marketplace and install it from there: the manifest is `.claude-plugin/marketplace.json`.
For Codex the manifests are `.codex-plugin/plugin.json` and `.agents/plugins/marketplace.json`.

Then ask for a video, for example:

> Make a 20-second launch video for the app running on localhost:3000

The skills:

| Skill | What it does |
| --- | --- |
| [`launch-video`](skills/launch-video/SKILL.md) | The whole loop: intake → capture → beat sheet → **your approval** → build → review → render |
| [`app-capture`](skills/app-capture/SKILL.md) | Gets real UI from a web app (Playwright), a SwiftUI Mac app, or screenshots you supply |
| [`studio-look`](skills/studio-look/SKILL.md) | The fixed rules for story, type, colour, motion and sound ([RULES.md](skills/studio-look/RULES.md)) |

The agent always stops after the beat sheet and builds only once you approve or edit it.

## Use the tools by hand

```
kit/
  web-capture.mjs       screenshot a real web app at scripted steps, in a fresh browser profile
  swiftui-render/       render an app's own SwiftUI views to PNG in an invisible window
  hf/render.mjs         render a HyperFrames project with studio's settings (--no-music, --quality, --out)
  hf/studio-motion.js   springs, camera, morphs between real screenshots, word cuts, cursor
  hf/studio-look.css    product tokens (--brand, --ink, --ground, --font), stage and type
  sound/sfx.mjs         UI sounds synthesised with FFmpeg, so no third-party audio is needed
```

Render an example:

```bash
node kit/hf/render.mjs projects/oduo-launch              # → projects/oduo-launch/renders/
node kit/hf/render.mjs projects/oduo-launch --no-music
```

### Capture a web app

```bash
node kit/web-capture.mjs projects/<name> [args]
```

Put a script in `projects/<name>/web/capture.mjs`:

```js
export const viewport = { width: 840, height: 420 };   // CSS px
export default async ({ page, shot, mark }) => {
  await page.goto('http://localhost:3000');
  await mark('add', 'button.add');                     // element position → shots/marks.json, for the cursor
  await shot('home');                                  // → shots/home.png
  await page.fill('#task', 'Hello'); await shot('typed');
};
```

Each run uses a fresh, empty Chromium profile with no cookies, history or extensions, so nothing from your own
browser shows up. Shots have no scrollbars or caret, animations are off, and the page's clock is frozen.
For an app that needs sign-in, log in inside the script with a demo account. Never capture a real account.
All options are in [skills/app-capture/SKILL.md](skills/app-capture/SKILL.md).

### Capture a SwiftUI Mac app

```bash
kit/swiftui-render/build.sh projects/<name> [args for main.swift]
```

Put in `projects/<name>/swiftui/`:

- `config.sh` sets `SOURCES` (the app's Swift sources) and `FRAMEWORKS`.
- `patch.sh` edits the **copy** of the sources: remove `@main`, stub launch side effects, open up state to script.
- `main.swift` calls `Studio.run { ... Studio.render(SomeView().environmentObject(state), width: 340, "name") }`.

PNGs land in `swiftui/shots/`. The app's own sources are never modified, and nothing is screen-recorded.

## Examples

| Project | Shows |
| --- | --- |
| `projects/oduo-launch` | A Mac app film: real SwiftUI renders, several scenes, music and UI sounds, a beat sheet and credits |
| `projects/tasks-launch` | A web app film built on `kit/hf` |
| `projects/browser-demo` | The older renderer (below): a web page typed into, inside a mocked browser |

Everything else under `projects/` is ignored by git, so your own films stay local. Videos (`*.mp4`) are ignored everywhere.

## The older renderer

Before HyperFrames, studio had its own frame-by-frame renderer. It still works and `browser-demo` uses it:
`kit/render.mjs` (HTML → MP4), `kit/preview.mjs` (stills), `kit/studio.js` (motion helpers and macOS mock
builders) and `kit/macos.css` (a light macOS desktop). A project defines
`window.teaser = { width, height, duration, fps, renderAt(t) }` and sets every element from `t`.

```bash
node kit/preview.mjs projects/browser-demo /tmp/stills 1 3   # stills at 1 s and 3 s
node kit/render.mjs projects/browser-demo                    # → projects/browser-demo/video.mp4
```

It loads the SF and New York fonts from `/System/Library/Fonts` and does not bundle them, so it renders
correctly only on a Mac. New films should use HyperFrames.

## Privacy

HyperFrames sends usage telemetry by default. studio's skills, scripts and web app turn it off
(`DO_NOT_TRACK=1`, `HYPERFRAMES_NO_TELEMETRY=1`).

## Credits

- The example film in `projects/oduo-launch` uses the track "Inspired" by Kevin MacLeod (incompetech.com),
  licensed under Creative Commons: By Attribution 4.0, http://creativecommons.org/licenses/by/4.0/.
  The full record is in [projects/oduo-launch/credits.md](projects/oduo-launch/credits.md). If you reuse the
  track, you must give the same credit.
- Rendering is done by HyperFrames (Apache 2.0). Text is set in Inter (SIL Open Font License), which the
  HyperFrames renderer supplies.
- UI sounds are generated by `kit/sound/sfx.mjs` and carry no third-party licence.

## Contributing and security

See [CONTRIBUTING.md](CONTRIBUTING.md) and [SECURITY.md](SECURITY.md). Plans are in [docs/ROADMAP.md](docs/ROADMAP.md).

## License

[MIT](LICENSE). The licence covers the code and skills. The products shown in the example films, their names
and icons belong to their owners, and the music is under its own licence (see Credits).
