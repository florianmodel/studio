---
name: launch-video
description: Make a 15–30 second launch or product video from a product's real UI — web app, Mac app or supplied screenshots — rendered with HyperFrames in the locked studio look. Use when someone asks for a launch video, product video, teaser, promo, demo reel or app trailer, or to re-cut an existing one so it is shorter, clearer or more polished.
---

# launch-video

One job: a viewer understands what the product does for them within 3 seconds, wants it, and knows where
to get it. Works muted.

Read first, every time:
- `studio-look` → `RULES.md`. The owner's locked rules. They override generic HyperFrames taste.
- `/hyperframes`. The render contract: clips, timelines, sub-compositions. It is the authority on *how*
  HyperFrames works, not on what the film looks like.
- `app-capture`. How to get real UI.

Telemetry stays off. Prefix every HyperFrames command with
`DO_NOT_TRACK=1 HYPERFRAMES_NO_TELEMETRY=1 HYPERFRAMES_NO_UPDATE_CHECK=1 HYPERFRAMES_SKIP_SKILLS=1`.
Never run `hyperframes events`, and skip the "usage note" step of `/hyperframes`.

## The loop

```
1 intake → 2 capture → 3 beat sheet ⟶ APPROVAL ⟶ 4 build → 5 review (repeat until clean) → 6 render + deliver
```

Never skip the approval gate. Never show a render that has not passed step 5.

### 1. Intake: one message, six questions
1. What does the product do, and for whom? (one sentence)
2. The one benefit a viewer must get in 3 seconds. Up to two more benefits.
3. Where the UI comes from: a URL (local or staging), a Mac app's source, or screenshots.
4. The CTA, exactly as it should read (URL, "Download for Mac", App Store …).
5. Formats: 16:9 (default), 9:16, 1:1.
6. Background music: yes (default) or no. Some films are stronger with product sound and UI sounds only;
   render both when unsure.

Do not ask about colours, fonts or style. Read colours and fonts from the product; the style is locked. If
the person gave a pitch, a README or a landing page, answer the questions from it and only confirm.

Turn features into benefits before going on: "local Whisper model" → "Nothing leaves your Mac."

### 2. Capture
Follow `app-capture`. For every UI change in the story, capture the state before **and** after, with mark
rects for the element that changes; the build morphs between them. Capture at 3× (SwiftUI: 3–4×).

### 3. Beat sheet (the approval gate)
Write `beats.md` from [references/beat-sheet.md](references/beat-sheet.md). It holds:
- **Three hooks.** Each is the first 3 seconds: what UI the viewer sees doing what, and the benefit line.
  Recommend one.
- **The beat table:** time, shot (real UI state or word cut), words on screen, motion (morph, camera, cut),
  sound cue. Every beat names its one focal point.
- **The cut list:** what you deliberately left out, so the person can see it was a choice.

Check the table against the rules before sending: real UI and benefit line by 3.0 s, at most 3 benefits at
2–4 s each, 15–30 s in total, ≤ 6 words per line, CTA held ≥ 2 s, no "Introducing", no logo intro.

Send the beat sheet and stop. Build only after the person approves or edits it.

### 4. Build
Layout and code patterns: [references/build.md](references/build.md).
- `npx hyperframes init <name>` (or copy an existing studio project's scaffolding). Copy `kit/hf/*` into `lib/`.
- Set the product tokens `--brand`, `--ink`, `--ground`, `--font` from the product.
- **One scene file per beat** under `compositions/`, mounted from `index.html` with `data-composition-src`.
  Each scene registers its own timeline under its composition id.
- Use the `StudioMotion` helpers for springs, camera, morphs, word cuts and the cursor. Search the HyperFrames
  registry (`/hyperframes-registry`) before hand-building anything else.
- Real UI only. Nothing in the frame may pretend to be the product unless it is the product's own pixels.

### 5. Review: loop until clean
Follow [references/review.md](references/review.md):
1. `npx hyperframes check` with 0 errors.
2. Snapshot the 3.0 s frame, every beat's mid-point and every morph at 25 / 50 / 75 %. Then *look* at them.
3. Score against the rules checklist. Fix, and go back to 1.

Record anything surprising in [references/lessons.md](references/lessons.md) so the next film avoids it.

### 5b. Sound
Follow [references/sound.md](references/sound.md): synthesised UI sounds on their causes, a human-made bed the
person picked (and OK'd the download of), cuts re-timed to its beats, ducking under any product voice.

### 6. Render and deliver
- `node kit/hf/render.mjs <project>` (delivery quality, telemetry off) and, for the music setting,
  `node kit/hf/render.mjs <project> --no-music`, which leaves out every element with `data-role="music"`.
  Render each format from its own root composition. Reframe for 9:16; never letterbox.
- A poster frame: the strongest UI frame, not the end card.
- A GIF (`--format gif --fps 15`) of the hook if the person wants one for a README.
- `credits.md`: the license record of every music track and sound, plus any credit line required.
- Deliver the files, the approved `beats.md`, and one line per deviation from the beat sheet.
