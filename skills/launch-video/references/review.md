# Review

## Commands
```bash
export DO_NOT_TRACK=1 HYPERFRAMES_NO_TELEMETRY=1 HYPERFRAMES_NO_UPDATE_CHECK=1 HYPERFRAMES_SKIP_SKILLS=1
npx hyperframes check                                  # 0 errors; read every warning
npx hyperframes snapshot --at 3,<beat mids>,<morph 25/50/75 %> --out <scratch>/snap
```
Open the PNGs (or the contact sheets it writes) and look. A passing check says nothing about taste.

## Checklist (from RULES.md)
Story
- [ ] Frame at 3.0 s: real UI doing the core thing and the benefit line has been read
- [ ] Every beat has one focal point; nothing else moves
- [ ] No beat repeats a benefit; total ≤ 30 s
Look
- [ ] Only product colours; one accent per frame
- [ ] Titles ≥ 80 px, ≤ 6 words, one line, never over busy UI without space around them
- [ ] UI sharp at every zoom (capture px ≥ screen px × camera scale)
Motion
- [ ] UI changes are morphs: no element doubled mid-morph, no stretched text, no flash of the backdrop
- [ ] Words change by hard cuts on beats and stay readable
- [ ] Camera moves ≤ 1 per beat, 0.4–0.7 s, spring
- [ ] Exits shorter than entrances; nothing linear; no bounce on text
End
- [ ] One CTA, held ≥ 2 s, reads exactly as agreed
- [ ] Muted watch-through tells the story

When something fails twice, write it down in `lessons.md`.
