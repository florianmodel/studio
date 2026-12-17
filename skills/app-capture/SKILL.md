---
name: app-capture
description: Get real UI of a web app or Mac app into a studio launch video without screen recording. Use when a video needs product screenshots, typing or click sequences, cursor targets, or before/after states of a UI change, and you must produce them from the running app (web-capture for web apps, swiftui-render for SwiftUI Mac apps).
---

# app-capture

Produce pixel-sharp, reproducible captures of the product's real UI. Never screen-record. Never use a mockup in place of the app.

## 1. Pick the path

| App | Tool | Output |
|---|---|---|
| Web app (local dev server, staging, public site) | `node kit/web-capture.mjs <project>` | `<project>/web/shots/` |
| macOS SwiftUI app | `kit/swiftui-render/build.sh <project>` | `<project>/swiftui/shots/` |
| Anything else (Electron, UIKit, Figma, native non-Swift) | Ask the person for screenshots. Ask for 3x/Retina PNGs, fresh account, dark and light. | put in `<project>/shots/` |

If a web app also ships as a SwiftUI app, capture the one the video is about.

## 2. Web capture

Write `<project>/web/capture.mjs`. The default export drives the page; helpers do the saving.

```js
export const viewport = { width: 840, height: 500 };   // CSS px
// optional: scale (default 3), colorScheme, locale, timezoneId, now, stageScale

export default async ({ page, shot, mark, clip, args, dark }) => {
  await page.goto('http://localhost:3000');             // seeded dev server, see section 4
  await mark('new-task', 'button[data-test=new]');      // rect + centre for the cursor and morphs
  await shot('before');                                  // viewport
  await shot('list', { element: '.task-list', pad: 24 }); // crop to an element, 24 CSS px padding
  await shot('long', { fullPage: true });                // tall pages
  await page.click('button[data-test=new]');
  await shot('after');
  await clip('typing', async ({ wait }) => {             // PNG sequence, 30 fps, fake clock
    for (const ch of 'Ship it') { await page.type('#task', ch); await wait(80); }
  }, { fps: 30, element: '#form', pad: 16 });
};
```

Run: `node kit/web-capture.mjs <project> [--dark]`. Requires `playwright` and Chromium (`CHROMIUM_PATH` overrides the binary).

API:
- `shot(name, { fullPage, element, pad })` writes `shots/<name>.png`. `element` is a selector or locator.
- `clip(name, fn, { fps = 30, element, pad })` writes `shots/<name>/0001.png...` and `shots/<name>.json` (fps, frames, size). The page clock is fake and only moves inside `wait(ms)`, one frame per 1000/fps ms, so reruns produce identical frames. Wrap every step that takes time in `wait`. Do not use `page.waitForTimeout` inside a clip.
- `mark(name, target)` records the rect `{x, y, w, h}` and the centre, in stage px relative to the viewport.
- `wait(ms)` advances the page clock outside clips too.
- Prefer one `shot` per state over a clip when the video only needs the states (the composition can step through them).

## 3. Rules for clean state

- Every run uses a fresh browser profile. No cookies, extensions, history, saved logins.
- Never capture a real account, real names, emails, avatars, API keys, tokens, or customer data. Use a seeded test account on a local or staging instance.
- The clock is frozen at `now` (default `2026-12-01T09:41:00`, matching the mock menu bar). Do not read the real date. Dates in seeded data should be relative to `now`.
- Disable cookie banners, onboarding tours, chat widgets, and update prompts through the app's own flags or seed state, not by hiding them afterwards with CSS, unless the product has no flag.
- Scrollbars are hidden by the tool. Animations are reduced.
- If the app calls the network, point it at a local mock or seeded backend so data is identical every run.

## 4. Seed realistic, non-personal data

- Invent plausible content for the product's domain: believable names, titles, amounts, and counts. Avoid "Test 1", "foo", lorem ipsum.
- Use fictional people and companies (example.com, `.test`). Use varied lengths so rows do not look cloned.
- Put the seed in the repo (fixture file or seed script) and call it from `capture.mjs` before `page.goto`. The same seed must give the same UI.
- Fill states that matter: the empty state, a populated list, a selected item, an error if the story needs it.

## 5. Scale

- Capture at 3x (the default). Rule 12: a 2.5x punch-in must stay sharp. Use 4x for tiny UI (menu bars, icons).
- Pick `viewport` so the part that matters fills the frame. Crop to elements with `element` and `pad` rather than shrinking the window (rule 11: macro).
- If a composition places a shot in a fixed-width mock, set `stageScale` to that width divided by the viewport width, so `mark` values land in composition pixels while the PNGs stay at 3x.

## 6. Marks: cursor targets and morph rects

- Call `mark` on every element the cursor clicks and on every element that will morph (button to panel, row to detail, card to window).
- Mark before the state changes for the source element, after the change for the destination element.
- Marks use clear names: `add-button`, `row-3`, `detail-panel`.
- The video uses `cx, cy` to aim the cursor and the rects to compute the transform between source and destination.

## 7. Capture before and after, every time

The video morphs between UI states, so both ends must exist.

- For every UI change in the story, capture the state before and the state after, at the same viewport and crop.
- Keep intermediate states if the product animates them (typing, expanding), as a `clip` or numbered shots.
- Use the same `element` and `pad` for the pair so sizes match.
- Do not capture only the final state.

## 8. Dark mode

- Run again with `--dark`, or read `dark` in `capture.mjs`. It sets `prefers-color-scheme: dark`.
- Dark runs overwrite `web/shots/`. To keep both, copy the folder between runs or use separate project folders.
- For SwiftUI, pass `dark: true` to `Studio.render`.
- Check the app actually follows `prefers-color-scheme`. If it uses its own theme toggle, click it in the flow.

## 9. SwiftUI Mac apps

Create `<project>/swiftui/` with `config.sh` (`SOURCES`, optional `FRAMEWORKS`), `patch.sh` (edits a copy of the sources: remove `@main`, stub side effects, expose state) and `main.swift`:

```swift
Studio.run {
    Studio.render(TaskListView(model: .demo), width: 420, "list-before")
    Studio.render(TaskListView(model: .demoWithNewTask), width: 420, dark: true, "list-after-dark")
}
```

Run `kit/swiftui-render/build.sh <project>`. Scale defaults to 3; set `STUDIO_SCALE=4` or pass `--scale 4`. The app's own sources are never modified. Feed views demo models built from the section 4 seed, never the real user store.

## 10. Hand-off

After a run, read `web/shots/manifest.json` and give the next step:
- every shot: file, pixel size, scale
- every clip: directory, frame count, fps
- every mark: rect, centre, and its unit (`stageScale`)
- colour scheme, viewport, and the command that reproduces the run

`marks.json` is the legacy centre-only map. Keep the capture script in the repo so any shot can be regenerated.
