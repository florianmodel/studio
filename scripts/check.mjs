// studio: repo checks, run by CI and by `npm run check`. Needs only Node (no npm install).
//   1. manifests parse, agree on name and version, and carry the licence
//   2. every skill has frontmatter whose name matches its folder, and a description
//   3. relative links in the Markdown docs and skills point at files that exist
//   4. every script parses
//   5. no video files are tracked
//   6. the web app refuses foreign hosts and cross-site or non-JSON posts
import { readFileSync, readdirSync, existsSync, statSync, mkdtempSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';
import { tmpdir } from 'node:os';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const at = (...p) => join(ROOT, ...p);
const fails = [];
const check = (ok, msg) => { if (!ok) fails.push(msg); };
const json = (rel) => { try { return JSON.parse(readFileSync(at(rel), 'utf8')); } catch (e) { fails.push(`${rel}: ${e.message}`); return {}; } };
const tracked = execFileSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).split('\n').filter(Boolean);

// 1. manifests
const pkg = json('package.json');
const claude = json('.claude-plugin/plugin.json');
const codex = json('.codex-plugin/plugin.json');
json('.claude-plugin/marketplace.json');
json('.agents/plugins/marketplace.json');
for (const f of tracked.filter((f) => f.endsWith('.json') && !f.startsWith('projects/'))) json(f);
check(claude.name === codex.name, 'plugin manifests disagree on name');
check(claude.version === codex.version, `plugin manifests disagree on version (${claude.version} vs ${codex.version})`);
for (const [n, m] of [['package.json', pkg], ['.claude-plugin/plugin.json', claude], ['.codex-plugin/plugin.json', codex]])
  check(m.license === 'MIT', `${n}: license should be MIT`);
check(existsSync(at('LICENSE')), 'LICENSE is missing');
check(existsSync(at(codex.skills || 'skills')), '.codex-plugin/plugin.json: skills folder not found');

// 2. skills
for (const name of readdirSync(at('skills'))) {
  if (!statSync(at('skills', name)).isDirectory()) continue;
  const file = `skills/${name}/SKILL.md`;
  if (!existsSync(at(file))) { fails.push(`${file} is missing`); continue; }
  const fm = /^---\n([\s\S]*?)\n---/.exec(readFileSync(at(file), 'utf8'));
  if (!fm) { fails.push(`${file}: no frontmatter`); continue; }
  const field = (k) => (new RegExp(`^${k}:\\s*(.+)$`, 'm').exec(fm[1]) || [])[1]?.trim();
  check(field('name') === name, `${file}: name "${field('name')}" does not match its folder`);
  check((field('description') || '').length >= 40, `${file}: description is missing or too short`);
}

// 3. relative Markdown links (outside projects/)
for (const f of tracked.filter((f) => f.endsWith('.md') && !f.startsWith('projects/'))) {
  const text = readFileSync(at(f), 'utf8').replace(/```[\s\S]*?```/g, '');
  for (const m of text.matchAll(/\[[^\]]*\]\(([^)\s]+)\)/g)) {
    const href = m[1].split('#')[0];
    if (!href || /^[a-z]+:/i.test(href)) continue;
    check(existsSync(join(dirname(at(f)), decodeURIComponent(href))), `${f}: broken link ${m[1]}`);
  }
}

// 4. scripts parse
for (const f of tracked.filter((f) => /\.(mjs|js)$/.test(f) && !f.startsWith('projects/'))) {
  try { execFileSync(process.execPath, ['--check', at(f)], { stdio: 'pipe' }); }
  catch (e) { fails.push(`${f}: ${String(e.stderr).split('\n').slice(0, 5).join(' ').trim()}`); }
}

// 5. no videos
for (const f of tracked.filter((f) => /\.(mp4|mov|webm|gif)$/i.test(f))) fails.push(`${f}: videos must not be committed`);

// 6. web app request checks
const PORT = 4000 + Math.floor(Math.random() * 2000);
const server = spawn(process.execPath, [at('web/server.mjs')], {
  env: { ...process.env, PORT: String(PORT), STUDIO_RUNS: mkdtempSync(join(tmpdir(), 'studio-check-')) }, stdio: 'ignore' });
try {
  const base = `http://127.0.0.1:${PORT}`;
  let up = false;
  for (let i = 0; i < 50 && !up; i++) { await new Promise((r) => setTimeout(r, 100)); up = await fetch(base).then((r) => r.ok, () => false); }
  check(up, 'web app did not start');
  if (up) {
    const post = (headers) => fetch(`${base}/api/runs`, { method: 'POST', headers, body: '{"agent":"none"}' }).then((r) => r.status);
    const raw = (host) => new Promise((ok) => {   // fetch cannot set Host, so speak HTTP by hand
      import('node:net').then(({ connect }) => {
        const s = connect(PORT, '127.0.0.1', () => s.write(`GET /api/runs HTTP/1.1\r\nHost: ${host}\r\nConnection: close\r\n\r\n`));
        let d = ''; s.on('data', (c) => (d += c)); s.on('end', () => ok(Number(d.slice(9, 12))));
      });
    });
    check(await raw(`127.0.0.1:${PORT}`) === 200, 'web app: local GET should be allowed');
    check(await raw(`evil.example:${PORT}`) === 403, 'web app: a foreign Host must be refused');
    check(await post({ 'content-type': 'text/plain' }) === 403, 'web app: a non-JSON post must be refused');
    check(await post({ 'content-type': 'application/json', origin: 'https://evil.example' }) === 403, 'web app: a cross-origin post must be refused');
    check(await post({ 'content-type': 'application/json', 'sec-fetch-site': 'cross-site' }) === 403, 'web app: a cross-site post must be refused');
    check(await post({ 'content-type': 'application/json' }) === 400, 'web app: a local JSON post should reach the route (400 for an unknown agent)');
  }
} finally { server.kill(); }

if (fails.length) { console.error(fails.map((f) => `✗ ${f}`).join('\n')); process.exit(1); }
console.log(`✓ all checks passed (${tracked.length} tracked files)`);
