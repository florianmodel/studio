# Oduo launch video: delivery

- `renders/oduo-launch-16x9.mp4`: 20.9 s, 1920×1080, H.264 + AAC, with music; −16.1 LUFS, true peak −1.0 dBTP
- `renders/oduo-launch-16x9-no-music.mp4`: the same without the music bed; voice at −16 LUFS
- `renders/poster.png`: 6.5 s, the Live Transcript in macro (the strongest UI frame)
- `beats.md`: approved beat sheet (hook A)
- `credits.md`: what is real, what is mocked, licences, and the credit line the music requires

## Deviations from the beat sheet
- Beat 2: the first transcript words land at 2.5 s (not real-time) so the 3-second test passes; the rest keep the
  server's rhythm at 0.75×.
- Beat 3: the words keep arriving during the push-in instead of finishing before it.
- Beat 6: "Hear it back." instead of "Then hear it back." (four words would need 1.7 s on screen).
- Beat 7: the voice starts at 15.4 s, once the sentence has landed in the player.
- Everything re-timed to the music's beat; "Nothing leaves" / "your Mac." hold 1.5 s each (film 20.9 s).
- Beat 8: the icon settles in place (the glyph-to-icon morph was cut after review).

Rebuild from the studio root: `node kit/hf/render.mjs projects/oduo-launch` and `… --no-music`.
