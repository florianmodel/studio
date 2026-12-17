# Changelog

## 0.1.1 (2026-12-17)

- Corrected the Node.js requirement: 22.19 or later, which HyperFrames 0.10.18 needs (0.1.0 said 20).
- `package.json` now declares that requirement in `engines`.
- Roadmap status for the launch-video skill and sound now matches what the code does.
- CI uses current versions of the checkout and setup-node actions.

## 0.1.0 (2026-12-17)

First public release.

- Plugin for Claude Code and Codex with three skills: `launch-video`, `app-capture` and `studio-look`.
- Capture tools: `kit/web-capture.mjs` for web apps and `kit/swiftui-render` for SwiftUI Mac apps.
- HyperFrames helpers: `kit/hf/render.mjs`, `studio-motion.js`, `studio-look.css`, and synthesised UI sounds.
- Local web app to run and compare video runs with Claude Code or Codex.
- Three example projects: `oduo-launch`, `tasks-launch` and `browser-demo`.
