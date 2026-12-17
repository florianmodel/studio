# Launch-video rules (locked 2026-12-07)

Source: the owner's input, sharpened against the four reference films and approved
on 2026-12-07. These are the rules of the `launch-video` and `studio-look` skills.

## What the references actually do

| Film | Length | Product on screen | Grammar |
|---|---|---|---|
| Raycast, "New Raycast. Coming 2026" | 39 s | ~90 % | Dark material backdrop, one real UI element at a time in macro close-up, almost no text, slow camera |
| Arc 1.0, "Everything or nothing" | 34 s | ~3 s | Manifesto: archival footage of famous v1.0s, serif word cards, product only at the end, flat blue end card |
| Apple, "Don't Blink" | 119 s | ~50 % | Event recap: hard cut every word, huge bold sans on black/white, footage in between, cut on the beat |
| SOGA Motion, Apple-style | 91 s | 0 % | Abstract: particles, dots, tiny centred text, calm |

They are three different genres. Only Raycast is the genre we build by default.
Our default is the **Raycast grammar** with **Don't Blink type**: macro, real UI,
one idea per beat, words cut hard on the music. Arc's manifesto mode is an
opt-in for brand launches. The SOGA look is not a product video.

## Rules

### Story
1. **3-second test.** By 3.0 s the viewer has seen the real product doing its
   core thing, and one benefit line. No logo intro, no "Introducing", no
   problem-statement montage first.
2. **Benefit over feature.** Every title states what the user gets ("Every
   meeting, written down."), never what the app has ("AI transcription engine").
3. **Max 3 USPs.** One per beat, each 2–4 s. A fourth USP goes in a second video.
4. **One thing moves at a time.** Each beat has exactly one focus: the UI
   action or the title, never both animating.
5. **Default length 15–30 s.** Cutdowns (6 s bumper, 15 s) come from the same
   beat sheet.
6. **Works muted.** Type carries the story; sound only adds to it. No
   voiceover by default.
7. **One CTA**, held at least 2 s: the URL or the download.
8. **Beat sheet approved before any render** (time, shot, words, sound cue).

### Look
9. **Product colours only.** Read the palette from the app or site (CSS
   variables, icon, screenshots). One accent, used for the single most
   important word or element. No invented gradients or blobs.
10. **Bold, uncluttered type.** One line on screen, at most 6 words. Titles
    ≥ 80 px at 1080p in a display weight with tight tracking. Use the product's
    font if it has one (bundled with @font-face), otherwise Inter, which the renderer
    supplies. Never more than two weights.
11. **Real UI, macro.** Crop to the part that matters at 1.6–2.5×. Prefer
    floating the UI on a backdrop in the product's colour over showing a whole
    desktop. Show the desktop only when the OS context *is* the point.
12. **Sharp at every zoom.** Capture at 3–4× so a 2.5× punch-in stays crisp.

### Motion ("Apple feel", made measurable)
13. **Cuts or morphs, nothing in between.** Change words with a hard cut on the
    beat, as in Don't Blink. Change UI states with a smooth **morph**: the element
    the viewer is looking at becomes the next element (button → panel, row →
    detail, card → full window), shared-element style, transform only, ≈ 0.5 s
    spring. No crossfades between unrelated screens, no slide-ins from nowhere.
    Animate only what the product itself animates, plus the camera.
14. **Springs, not tweens.** UI and camera: critically damped spring
    (≈ 0.45 s, no visible overshoot). Small objects may overshoot ≤ 4 %. Never
    linear, never bounce on text.
15. **Camera moves 0.4–0.7 s**, ease in-out, at most one per beat, and only
    toward the next thing that matters.
16. **Exits faster than entrances** (about 60 %). Nothing fades in slower than
    0.3 s.
17. **Cursor only when a click is the story.** Big, smooth, straight to the
    target, no wandering.

### Sound
18. **Human-made music** with a recorded license per track (see the decisions in docs/ROADMAP.md
    and `credits.md`). No AI-generated tracks, no AI voice.
19. **Feel:** 100–125 BPM, light percussion, no vocals; cuts land on beats.
    Music sits at about −18 LUFS under UI sound effects, which stay subtle
    (clicks, soft whooshes).

### Never
- Fake or mocked-up UI, fake numbers, fake testimonials.
- Lorem ipsum, placeholder avatars, emoji as decoration.
- Text over busy UI without a scrim; two texts animating at once.
- Stock footage of people at laptops.
- Logo stings, spinning 3D logos, lens flares, glitch transitions.
- Anything that animates without a cause.

### Review gate (automated before showing a render)
- `hyperframes check` passes.
- Contact sheet at 2 fps: the 3-second frame shows UI and benefit line, and no
  frame has two moving focal points.
- The muted watch-through still tells the story.
