# Contributing

Thanks for looking. studio is a small, early project, so please open an issue before a large change.

## Set up

```bash
npm install
npx playwright install chromium
```

You need macOS, Node.js 22.19 or later and FFmpeg. See the README for the rest.

## Before you open a pull request

- Run `npm run check`. CI runs the same checks: manifests, skill frontmatter, links, script syntax and the web
  app's request checks.
- Render an example and watch it: `node kit/hf/render.mjs projects/oduo-launch`.
- If you changed the web app, start it (`npm run web`) and do one run from a fixture.
- If you changed a skill, run it once end to end in Claude Code or Codex and say which in the pull request.

## Rules for content

- Do not commit videos (`*.mp4` and similar are ignored), or films and captures of your own products. `projects/` ignores everything except the
  three examples.
- Never commit a capture of a real account, real names, emails or customer data.
- Any third-party audio, font or image needs a licence that allows redistribution, with a record next to it
  (see `projects/oduo-launch/credits.md` for the format).
- `skills/studio-look/RULES.md` is the author's taste. Proposals to change it are welcome as issues, not as
  drive-by edits.

By contributing you agree that your contribution is licensed under the MIT licence.
