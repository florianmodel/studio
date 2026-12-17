---
name: studio-look
description: The locked look and motion rules for studio launch videos — story limits, type, colour, cuts and morphs, springs, camera, sound and the banned list. Read before planning, building or reviewing any studio video, and whenever someone asks to make a product video look more polished, more Apple-like or less sloppy.
---

# studio-look

The rules live in [RULES.md](RULES.md). They are the owner's taste, approved; follow them over any generic
HyperFrames default. The `/hyperframes` skill stays the authority on the render contract (timelines, clips,
data attributes); these rules decide what the film looks and moves like.

## Tools that implement the rules

The kit sits two folders above this skill (`<plugin root>/kit/hf/`). Copy both files into the project's
`lib/` and load them after GSAP:

| File | Gives you |
| --- | --- |
| `kit/hf/studio-look.css` | Product tokens (`--brand`, `--ink`, `--ground`, `--font`), the dark stage, floating UI, titles, word cuts, CTA |
| `kit/hf/studio-motion.js` | `StudioMotion.spring()`, `camera`, `cameraSet`, `morph`, `cut`, `cursor`, `click`, `reveal`, `leave` |

Map from rule to helper:

- Rule 13, UI state change → `morph(tl, at, {stage, from, to, place})` with the element rects from the capture
  manifest (`marks[].rect`). Never crossfade two unrelated screens.
- Rule 13, words → `cut(tl, host, [{at, text}, …])` with `at` on music beats.
- Rules 14–15, camera → `cameraSet` once, then `camera(tl, world, at, {x, y, scale})`, at most one per beat.
- Rule 17, clicks → `cursor` + `click`, only when the click is the story.
- Rule 16 → `reveal` for entrances, `leave` for exits.

## Tokens

Read the product's real colours and font before writing any CSS: the site's CSS custom properties, the app's
asset catalogue or accent colour, the icon. Set `--brand`, `--ink`, `--ground`, `--font` on `:root`. If the
product is light, keep the stage light; do not force dark.

## Review against the rules

Before showing a render, take `npx hyperframes snapshot --at` frames at 3.0 s and at each beat, and check:
the 3-second frame shows real UI and the benefit line; no frame has two moving focal points; no title over
6 words or under 80 px; one accent; the muted watch-through still tells the story.
