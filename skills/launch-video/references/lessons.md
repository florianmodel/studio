# Lessons

Things that went wrong once. Read before building.

- **Fonts.** The renderer only supplies fonts it knows (Inter, yes; "Inter Display", no). Any other family
  needs an `@font-face` with the file in `assets/`, or lint fails with `font_family_without_font_face`.
- **Word cuts that are too fast fail `line_unread`.** Hold each cut at least 0.5 s + 0.3 s per word.
- **Initial hides go in `gsap.set`, not `tl.set(…, 0)`** (`gsap_timeline_set_initial_hide`).
- **Morphs:** a static layer showing the same state shows through the morph's holes; hide it at the morph's
  start. A non-uniformly scaled ghost stretches text; `StudioMotion.morph` scales uniformly by width.
- **2× captures go soft above a 1.3× camera.** Capture at 3× (web) and 3–4× (SwiftUI).
- **Contrast:** "upcoming" grey text needs about rgb(128,128,132) on white to pass the check; lighter fails.
- **One big `index.html`** triggers `nested_structure_needs_subcomposition`. Use one scene file per beat.
- **Camera overflow:** mark the camera world `data-layout-allow-overflow`, or layout checks flag it every frame.
- **`visibility: hidden` on a parent does not hide children that set `visibility: visible`.** Stacked frames do
  exactly that, so hide windows and panels with `opacity`.
- **Reveals must start hidden.** `StudioMotion.reveal` now sets `opacity: 0` up front; anything you animate in
  yourself needs a `gsap.set` initial state, or it shows before its entrance when a later frame is seeked first.
- **SwiftUI renders have transparent backgrounds** and no mark rects. Give panels and morph ghosts a background
  (`bg: '#fff'`), and measure rects on a gridded copy of the PNG (PIL: composite on white, draw a 50 px grid).
- **Morphs across windows** (icon → menu, button → window, text → player) use `pages: 'none'` or `'to'` and a
  `place` per side; the caller swaps the real layers at `morph.end`.
- **A glyph growing into a panel** shows the scaled glyph through the crossfade; use `crossfade: [0, 0.12]`.
- **The 3-second test can fail on real data pacing** (first words arrived at 3.9 s). Re-time the opening of real
  data and say so in the delivery notes.
- **A logo that flies across the frame has no cause on screen.** End cards settle in place.
- **`--variables` cannot remove audio**: the renderer collects audio clips from the HTML before scripts run.
  Use `kit/hf/render.mjs --no-music`.
- **Check camera framing against everything at the frame edge**, including menu-bar items (the clock was clipped).
- **Dock icons come out dark** when the Mac uses dark icon style: `NSWorkspace.icon(forFile:)` follows it. For a light
  desktop, draw the app's bundled `.icns` (`CFBundleIconFile`) instead.
- **`morph` with `pages: 'both'` shows its page A from frame 0**, on top of any frame stack under it (typing looked finished
  before it started). Hide `pageA` with `gsap.set` and show it at the morph's start.
- **A pulsing element can't also fade out on the same property**: the repeat tween wins. Fade a wrapper layer instead.
- **Two-module Swift packages** (Core + App) compile for `swiftui-render` by copying Core and the App subfolders into the
  build dir in `patch.sh`, deleting `import Core`, and adding `-package-name X -enable-bare-slash-regex` to FRAMEWORKS.
- **Screenshots pasted into chat never reach the disk.** Ask for supplied shots as files in `<project>/shots/` up front,
  and expect macOS names (`Bildschirmfoto … .png`); identify them from a labelled contact sheet, then rename.
- **A screenshot of a text field can hold the app's own caret.** Cover it before a typing reveal, or two carets show;
  make the cover 1 px wider each side than the caret, because resampling leaves a faint ghost of it.
- **Write the beat sheet from the captured run, not an exploratory one.** Once the beats promised a first-call loss from a test run; the real capture opened with a win.
