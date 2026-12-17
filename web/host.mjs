#!/usr/bin/env node
// Run a whitelisted browser command on the studio web server, outside the agent's sandbox.
//   node <repo>/web/host.mjs capture
//   node <repo>/web/host.mjs hyperframes check
//   node <repo>/web/host.mjs hyperframes snapshot --at 3,5.5
//   node <repo>/web/host.mjs sfx assets/sfx
// Reads the server address, run id and token from ./.studio-host.json (written by the server into the project).
// Prints the command's output and exits with its exit code.
import { readFileSync } from 'node:fs';

let cfg;
try { cfg = JSON.parse(readFileSync('.studio-host.json', 'utf8')); }
catch { console.error('host.mjs: run it from the project folder (no .studio-host.json here)'); process.exit(2); }

const res = await fetch(`${cfg.url}/api/runs/${cfg.run}/host`, {
  method: 'POST', headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ token: cfg.token, args: process.argv.slice(2) }),
}).catch((e) => { console.error(`host.mjs: cannot reach the studio server: ${e.message}`); process.exit(2); });
const out = await res.json();
process.stdout.write(out.output || '');
process.exit(out.code ?? 1);
