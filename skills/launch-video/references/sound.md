# Sound

Rules 18–19: human-made music, subtle and upbeat (100–125 BPM, light percussion, no vocals), cuts on beats,
UI sounds subtle. The film must still work muted; sound only adds.

## Layers
| Layer | Source | Level (data-volume, before the bus) |
| --- | --- | --- |
| Music bed | a licensed human-made track (below) | full at about −20 LUFS, ducked to 0.35 under a voice |
| UI sounds | `node kit/sound/sfx.mjs assets/sfx` (synthesised, license-free) | click 0.5 · tick 0.3 · whoosh 1.0 · thump 0.6 · settle 0.35 |
| Product sound | the product's own audio (voice, alerts) | the loudest layer, about −16 LUFS |

Put each layer on its own bus: `<hf-audio-group id="sfx" data-volume="0.8"></hf-audio-group>` plus
`data-audio-group="sfx"` on every clip, so one number sets the whole layer.

## Placement: every sound has a cause on screen
- `click` on the frame the cursor presses, `tick` on a menu or panel opening.
- `whoosh` starting about 0.1 s before a morph, so its swell peaks mid-flight.
- `thump` exactly on each hard word cut.
- `settle` on the end card's first reveal.
- Nothing for camera moves, and nothing twice in a row.

## Music
Music is a setting, not a given. Mark the bed `data-role="music"`; `node kit/hf/render.mjs <project> --no-music`
renders without it (the renderer reads audio from the HTML before scripts run, so a runtime toggle does not work).
The UI sounds and product sound must carry the film on their own.

1. Pick a track with the person: give three candidates with title, BPM, length, licence and link. Never pick
   on your own: taste is theirs.
2. **Get the person's OK before downloading** (file name, source, size). Put it in `assets/music/`.
3. `npx hyperframes beats assets/music/<file>`, then re-time cuts and morph landings to the nearest beats.
   Shift the track with `data-media-start` until the first cut lands on a downbeat.
4. Duck under any voice with a volume lane (times relative to the clip):
   `data-automation='{"version":1,"lanes":[{"target":"volume","points":[{"t":0,"v":1},{"t":14.2,"v":1},{"t":14.4,"v":0.35},{"t":17.4,"v":0.35},{"t":17.7,"v":1}]}]}'`
5. Fade out under the end card: the track ends on a phrase or with `data-fade-out` ≥ 1.5 s, never cut off.

## Licence record (`credits.md`, one block per track)
source · title · artist · track URL · licence name + URL · attribution text (if required) · download date ·
SHA-256 of the file · ISRC (if listed) · human-made evidence · AI-generated: no · Content ID: registered/unknown.
Recommended sources: Uppbeat (human-made, from the person's account), Incompetech (CC BY 4.0, credit line
required), Freesound CC0 for extra effects (exclude anything tagged as generated). Not Pixabay: it accepts
AI-generated tracks without a filter.

## Final level
`npx hyperframes audio --dir . --range 0,<end> --only loudness`. Aim for about −16 LUFS integrated and a true
peak under −1 dBTP for web and social.
