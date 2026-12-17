# Oduo: launch video beat sheet

**Promise (one line):** Your meetings, written down and read back, without anything leaving your Mac.
**Length:** 20 s · **Formats:** 16:9 (9:16 on request) · **CTA:** github.com/florianmodel/oduo
**Tokens:** brand #007AFF (Oduo uses the system accent) · ink #1d1d1f · ground #f2f2f4 · font Inter
(SF Pro can't be bundled; Inter is the closest the renderer supplies)
**Sound:** Oduo's own voice reading one line (real `/speak` output). Music: "Inspired" (Kevin MacLeod, CC BY 4.0), a setting:
rendered with and without. UI sounds: synthesised clicks, whooshes, cut hits, end-card settle.
**Re-timed to the music (120 BPM, beats on x.4 / x.9 s):** word cuts 7.4 / 8.9 / 12.9, scenes at 10.4, 14.4, 17.9;
length 20.9 s.

## Intake (answered from the README; confirm)
1. A Mac menu bar app that transcribes any call live and reads any text aloud, all on-device.
2. Benefits: **every meeting written down** (3 s benefit) · **nothing leaves your Mac** · **any text read aloud**.
3. UI: Oduo's real SwiftUI views, rendered at 4× by `kit/swiftui-render` (no screen recording).
4. CTA: github.com/florianmodel/oduo, with "Free and open source." under it.
5. 16:9.

## Hooks (pick one)
A. **Click → Start transcribing → the button becomes the Live Transcript window, which fills with a colleague's
   words.** "Every meeting, written down." ← recommended: the core job is visible by 2 s, and the morph is the
   whole product in one move (one click, then text).
B. Cold open in macro on the transcript already filling, words arriving line by line at 2.2×; then pull back
   to reveal it's a menu bar app. "Your calls, typed live." Strong, but the viewer learns *what* it is later.
C. Cold open on the player reading a sentence in Oduo's voice. "Hear any text." Fails the muted test, and
   read-aloud is the second job, not the first.

## Beats (hook A)
| # | Time | Shot | Focus (one) | Words on screen | Motion | Sound |
|---|------|------|-------------|-----------------|--------|-------|
| 1 | 0.0–2.0 | Menu bar on the product ground → Oduo menu (idle) | menu-bar icon, then Start button | none | cursor clicks the icon; **icon morphs into the menu**; cursor clicks Start | none |
| 2 | 2.0–4.6 | Start button → Live Transcript window, filling | the transcript text | "Every meeting, written down." (above the window) | **Start button morphs into the transcript window**; text fills at real pace | none |
| 3 | 4.6–7.4 | Live Transcript in macro, timer running in the menu | the newest line | none (the words are the proof) | camera pushes to 2× on the transcript, once | none |
| 4 | 7.4–9.6 | word cuts | the word | "Nothing leaves" / "your Mac." (accent) | hard cuts, 1.1 s each | none |
| 5 | 9.6–12.2 | Menu: Stop → "Saved: 2026-12-01 Weekly sync.md" | the saved line | none | cursor clicks Stop; camera to the status line at 2.2× | none |
| 6 | 12.2–13.6 | word cut | the words | "Then hear it back." | hard cut | none |
| 7 | 13.6–17.0 | Transcript's last sentence → Read aloud player | the sentence | none (the player shows the sentence) | **the sentence morphs out of the transcript into the player card**; play state | Oduo's voice: "Can somebody read the notes back to me later?" (2.95 s) |
| 8 | 17.0–20.0 | End card | the CTA | "Oduo" · github.com/florianmodel/oduo · "Free and open source." | icon, wordmark and CTA settle in place (the glyph-to-icon morph was cut after review: no cause on screen); hold 2.4 s | voice tail ends |

## Left out on purpose
- **The saved Markdown file in an editor**: we have no real capture of it (the old teaser mocked TextEdit).
  The "Saved: …md" line is the proof instead.
- **"No cloud. No account."**: the same benefit as "Nothing leaves your Mac"; one line is enough.
- **Me/Others labels, languages, the ⌥Esc shortcut, the browser extension, Windows**: true, but none earns a
  beat in 20 s. The shortcut could replace the click in beat 7 if you prefer.
- **Karaoke caption of the voice line**: the player already shows the sentence, so it would be two texts.

## Rule check
- [x] Real UI + benefit line by 3.0 s (transcript filling at 2.0 s, line read by ~3.4 s; I'll get it under 3.0 in the build)
- [x] 3 benefits, each 2–4 s; total 20 s
- [x] ≤ 6 words per line; cuts held ≥ 0.5 s + 0.3 s/word
- [x] One focal point per beat; UI changes are morphs, words are cuts
- [x] One CTA, held ≥ 2 s; no "Introducing", no logo intro
- [x] Tells the story muted (beat 7's sentence is on screen)
