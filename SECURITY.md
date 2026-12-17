# Security

## What to know before you run it

- **The web app starts coding agents that can run shell commands on your machine.** Claude Code runs with the
  Bash tool allowed; Codex runs in its `workspace-write` sandbox, and the server runs a short whitelist of
  browser commands outside that sandbox on its behalf (see `web/README.md`).
- The server listens on `127.0.0.1` only. It refuses requests whose `Host` is not the local address, and
  refuses posts that come from another site or are not JSON, so a web page open in your browser cannot start
  a run.
- Do not put the web app behind a proxy, a tunnel or a public address. It has no sign-in.
- Capture scripts (`web/capture.mjs`) are ordinary Node code and run with your user's rights. Read one before
  you run it if you did not write it.
- Capture with a demo account on a local or staging instance, never a real account.

## Reporting a problem

Please report security problems privately through GitHub's "Report a vulnerability" button on the
repository's Security tab, not in a public issue.
