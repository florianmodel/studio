# Build patterns

## Project layout
```
<project>/
  index.html               root: mounts scenes, holds nothing else visual
  compositions/
    s1-hook.html           one file per beat (or per continuous camera shot)
    s2-....html
    s9-end.html
  lib/                     copied from kit/hf: studio-motion.js, studio-look.css
  assets/                  captured UI (3–4×), icon, audio
  beats.md                 approved beat sheet
  web/ or swiftui/         capture scripts (see app-capture)
```

## Root (`index.html`)
```html
<!doctype html>
<html lang="en"><head>
  <meta charset="UTF-8" /><meta name="viewport" content="width=1920, height=1080" />
  <script src="https://cdn.jsdelivr.net/npm/gsap@3.15.0/dist/gsap.min.js"></script>
  <link rel="stylesheet" href="lib/studio-look.css" />
  <script src="lib/studio-motion.js"></script>
  <style>
    :root { --brand: #…; --ink: #…; --ground: #…; --font: "Inter", sans-serif; }
    html, body { margin: 0; width: 1920px; height: 1080px; overflow: hidden; background: var(--ground); }
  </style>
</head><body>
  <div id="root" data-composition-id="main" data-start="0" data-duration="24" data-width="1920" data-height="1080">
    <div id="s1" class="clip" data-composition-id="s1-hook" data-composition-src="compositions/s1-hook.html"
         data-start="0" data-duration="3" data-track-index="0" data-width="1920" data-height="1080"></div>
    <!-- … one mount per scene … -->
    <audio id="music" class="clip" src="assets/music.mp3" data-start="0" data-duration="24" data-track-index="9"></audio>
  </div>
  <script>
    window.__timelines = window.__timelines || {};
    window.__timelines['main'] = gsap.timeline({ paused: true });
  </script>
</body></html>
```

## Scene file (`compositions/s1-hook.html`)
```html
<template id="s1-hook-template">
  <div data-composition-id="s1-hook" data-width="1920" data-height="1080" data-duration="3">
    <div class="sm-stage"><div class="sm-world" data-layout-allow-overflow> … </div></div>
    <style>[data-composition-id="s1-hook"] .x { … }</style>   <!-- scope every selector -->
    <script>
      (function () {
        const root = document.querySelector('[data-composition-id="s1-hook"]');
        const S = StudioMotion, tl = gsap.timeline({ paused: true });
        const world = root.querySelector('.sm-world');
        // … build with S.cameraSet / S.camera / S.morph / S.click / S.cut / S.reveal …
        window.__timelines = window.__timelines || {};
        window.__timelines['s1-hook'] = tl;
      })();
    </script>
  </div>
</template>
```
Times inside a scene are local (0 = the scene's `data-start`).

## Placing captured UI
- Shots are N× device pixels. Choose the on-stage width, then `k = stageWidth / shotWidth`; mark rects map as
  `[left + x·k, top + y·k, w·k, h·k]`.
- Never show the UI larger than its capture: on-screen px × camera scale must stay ≤ shot px.
- Initial framing with `S.cameraSet(world, {x, y, scale})`. Use one `S.camera` per beat at most, toward what
  matters next.

## Morphs
`S.morph(tl, at, { stage: world, from: {src, size, rect}, to: {src, size, rect}, place: [left, top, width] })`
- It creates its own two page layers and the travelling element. Hide any static layer showing the same state
  from `at` on, or it shows through the holes.
- Chaining A→B→C: hide the first morph's `pageB` when the second starts (`tl.set(m1.pageB, {visibility:'hidden'}, at2)`),
  and hide the second's `pageA` until then (`gsap.set(m2.pageA, {visibility:'hidden'})` then `tl.set(…, 'visible', at2)`).
- Best when the element really becomes the next thing: input → row, row → detail, button → sheet, icon → window.

## Words
`S.cut(tl, host, [{at, text, size, invert, accent, until}])`. Put `at` on beats from `npx hyperframes beats`.
Hold each cut at least 0.5 s + 0.3 s per word.

## Desktop context
Show a desktop, menu bar or window chrome only when the OS context *is* the point (a menu bar app). Otherwise
float the UI on `.sm-stage`.
