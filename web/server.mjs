// studio web app: a local test harness for the launch-video pipeline.
//   npm run web            → http://localhost:4600
// One run = one folder under runs/<id>/ holding the intake, the agent's log and the HyperFrames project.
// A run goes: plan (capture + beat sheet, then it stops) → you approve or edit beats.md → build → render.
// The agent is Claude Code or Codex, chosen per run, so both plugins can be compared on the same input.
import { createServer } from 'node:http';
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, statSync, createReadStream } from 'node:fs';
import { join, extname, resolve, normalize, basename, isAbsolute } from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { homedir } from 'node:os';
import { startAgent, stopAgent, AGENTS, QUIET } from './agents.mjs';
import { planPrompt, buildPrompt, intakeMarkdown } from './prompts.mjs';
import { spawn } from 'node:child_process';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
// Runs live outside the repo: Claude treats everything under a --plugin-dir as protected and will not write there.
const RUNS = resolve(process.env.STUDIO_RUNS || join(homedir(), '.studio', 'runs'));
const PORT = Number(process.env.PORT || 4600);
mkdirSync(RUNS, { recursive: true });

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.md': 'text/markdown; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.mp4': 'video/mp4', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.gif': 'image/gif', '.txt': 'text/plain' };

// ---------------------------------------------------------------- runs
const runDir = (id) => join(RUNS, id);
const runFile = (id) => join(runDir(id), 'run.json');
const readRun = (id) => JSON.parse(readFileSync(runFile(id), 'utf8'));
const writeRun = (run) => writeFileSync(runFile(run.id), JSON.stringify(run, null, 2));
const listRuns = () => existsSync(RUNS)
  ? readdirSync(RUNS).filter((d) => existsSync(runFile(d))).map(readRun).sort((a, b) => b.created.localeCompare(a.created))
  : [];
const newId = (name, agent) => {
  const stamp = new Date().toISOString().replace(/[-:T]/g, '').slice(0, 14);
  const slug = (name || 'run').split(':')[0].toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 20);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${stamp}-${slug}-${agent}-${rand}`;
};

// live subscribers per run (server-sent events)
const subs = new Map();
const emit = (id, event) => {
  // repo paths are long and the same in every line: show them relative to the run's project or the repo
  if (typeof event.text === 'string') event = { ...event, text: event.text.replaceAll(join(runDir(id), 'project') + '/', './').replaceAll(join(runDir(id), 'project'), '.').replaceAll(ROOT + '/', '') };
  const line = JSON.stringify({ ...event, at: Date.now() });
  writeFileSync(join(runDir(id), 'events.jsonl'), line + '\n', { flag: 'a' });
  for (const res of subs.get(id) || []) res.write(`data: ${line}\n\n`);
};
const setStatus = (id, patch) => {
  const run = { ...readRun(id), ...patch };
  writeRun(run);
  emit(id, { kind: 'status', status: run.status, phase: run.phase });
  return run;
};

function runPhase(id, phase) {
  const run = readRun(id);
  const project = join(runDir(id), 'project');
  // Codex's sandbox cannot start Chromium, so its browser work goes through the host whitelist below.
  const host = run.agent === 'codex' ? join(ROOT, 'web/host.mjs') : null;
  if (host) writeFileSync(join(project, '.studio-host.json'), JSON.stringify({ url: `http://127.0.0.1:${PORT}`, run: id, token: hostToken(id) }));
  const prompt = phase === 'plan' ? planPrompt({ root: ROOT, project, host }) : buildPrompt({ root: ROOT, project, music: run.intake.music, host });
  setStatus(id, { status: 'running', phase });
  emit(id, { kind: 'phase', text: `${phase} started with ${AGENTS[run.agent].label}${run.model ? ' (' + run.model + ')' : ''}` });
  startAgent(id, {
    agent: run.agent, model: run.model, cwd: project, root: ROOT, prompt,
    onEvent: (e) => emit(id, e),
    onExit: (code, meta) => {
      const done = phase === 'plan' ? existsSync(join(project, 'beats.md')) : existsSync(join(project, 'index.html'));
      const status = code === 0 && done ? (phase === 'plan' ? 'awaiting-approval' : 'built') : code === null ? 'stopped' : 'failed';
      const r = readRun(id);
      r.usage = { ...(r.usage || {}), [phase]: meta };
      writeRun(r);
      setStatus(id, { status });
      emit(id, { kind: 'phase', text: `${phase} ${status === 'failed' ? 'failed' : 'finished'} (${status})` });
    },
  });
}

function render(id, { music }) {
  const project = join(runDir(id), 'project');
  const out = join(project, 'renders', `film-16x9${music ? '' : '-no-music'}.mp4`);
  setStatus(id, { status: 'rendering' });
  emit(id, { kind: 'phase', text: `render ${music ? 'with' : 'without'} music` });
  const args = [join(ROOT, 'kit/hf/render.mjs'), project, '--out', out];
  if (!music) args.push('--no-music');
  const p = spawn(process.execPath, args, { cwd: ROOT });
  const log = (b) => String(b).split('\n').filter(Boolean).slice(-3).forEach((t) => emit(id, { kind: 'tool', text: t.slice(0, 300) }));
  p.stdout.on('data', log); p.stderr.on('data', log);
  p.on('exit', (code) => {
    setStatus(id, { status: code === 0 ? 'rendered' : 'render-failed' });
    emit(id, { kind: code === 0 ? 'result' : 'error', text: code === 0 ? `rendered renders/${basename(out)}` : 'render failed' });
  });
}

// ---------------------------------------------------------------- host whitelist
// Codex runs inside a sandbox that cannot start Chromium. For a Codex run that is running right now, the server
// runs a short whitelist of browser commands for it: no shell, working directory = the run's project, path
// arguments must stay inside the project, and each request carries the run's token from .studio-host.json.
// Note: `capture` executes the agent's own web/capture.mjs outside the sandbox (it drives Playwright).
const tokens = new Map();
const hostToken = (id) => { if (!tokens.has(id)) tokens.set(id, randomBytes(16).toString('hex')); return tokens.get(id); };
const HF_ALLOWED = new Set(['lint', 'check', 'beats', 'audio', 'keyframes', 'snapshot', 'compare', 'info', 'compositions', 'timeline']);
const HOST_HELP = `capture [args] · sfx [dir] · hyperframes <${[...HF_ALLOWED].join('|')}> [args]`;

function hostCommand(project, args) {
  const outside = (a) => !a.startsWith('-') && (isAbsolute(a) || a.startsWith('~') || !resolve(project, a).startsWith(project));
  const [verb, ...rest] = args;
  // flags may carry paths too (--out=…, -o …): check every value that looks like a path
  const values = rest.flatMap((a) => a.includes('=') ? [a.split('=').slice(1).join('=')] : [a]);
  if (values.some(outside)) return { error: 'paths must stay inside the project' };
  if (verb === 'capture') return { cmd: process.execPath, args: [join(ROOT, 'kit/web-capture.mjs'), project, ...rest] };
  if (verb === 'sfx') return { cmd: process.execPath, args: [join(ROOT, 'kit/sound/sfx.mjs'), resolve(project, rest[0] || 'assets/sfx')] };
  if (verb === 'hyperframes' && HF_ALLOWED.has(rest[0])) return { cmd: join(ROOT, 'node_modules/.bin/hyperframes'), args: rest };
  return { error: `not on the whitelist: ${args.join(' ')}\nallowed: ${HOST_HELP}` };
}

function hostExec(id, { token, args }) {
  const run = readRun(id);
  if (run.agent !== 'codex' || run.status !== 'running' || !tokens.has(id) || token !== tokens.get(id)) return Promise.resolve({ status: 403, code: 2, output: 'refused: not a running Codex run, or a wrong token' });
  const project = join(runDir(id), 'project');
  const c = hostCommand(project, args);
  if (c.error) { emit(id, { kind: 'error', text: `host refused: ${args.join(' ')}` }); return Promise.resolve({ status: 400, code: 2, output: c.error }); }
  emit(id, { kind: 'tool', text: `host: ${args.join(' ')}` });
  return new Promise((ok) => {
    const child = spawn(c.cmd, c.args, { cwd: project, env: { ...process.env, ...QUIET } });
    let output = '';
    const add = (b) => { output = (output + b).slice(-20000); };
    child.stdout.on('data', add); child.stderr.on('data', add);
    const timer = setTimeout(() => child.kill('SIGTERM'), 10 * 60 * 1000);
    child.on('error', (e) => add(e.message));
    child.on('close', (code) => { clearTimeout(timer); ok({ status: 200, code: code ?? 1, output }); });
  });
}

// ---------------------------------------------------------------- http helpers
const send = (res, code, body, type = 'application/json') => {
  res.writeHead(code, { 'content-type': type, 'cache-control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const body = (req) => new Promise((ok, fail) => {
  let s = ''; req.on('data', (c) => (s += c)); req.on('end', () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { fail(e); } });
});
function serveFile(res, base, rel, req) {
  const file = normalize(join(base, decodeURIComponent(rel)));
  if (!file.startsWith(base) || !existsSync(file) || statSync(file).isDirectory()) return send(res, 404, { error: 'not found' });
  const type = TYPES[extname(file).toLowerCase()] || 'application/octet-stream';
  const size = statSync(file).size;
  const range = req.headers.range && /bytes=(\d*)-(\d*)/.exec(req.headers.range);
  if (range) {   // video and audio seeking
    const start = range[1] ? Number(range[1]) : 0, end = range[2] ? Number(range[2]) : size - 1;
    res.writeHead(206, { 'content-type': type, 'content-range': `bytes ${start}-${end}/${size}`, 'accept-ranges': 'bytes', 'content-length': end - start + 1 });
    return createReadStream(file, { start, end }).pipe(res);
  }
  res.writeHead(200, { 'content-type': type, 'content-length': size, 'accept-ranges': 'bytes', 'cache-control': 'no-store' });
  createReadStream(file).pipe(res);
}

// ---------------------------------------------------------------- routes
// Only this machine's own pages may talk to the server. It starts agents that can run shell commands, so:
//  - the Host header must be the local address (stops DNS rebinding: a foreign name resolving to 127.0.0.1);
//  - a request that changes anything must be JSON and must not come from another site (stops a web page
//    open in the browser from posting here; a cross-site JSON post would need a CORS preflight, which we never grant).
const LOCAL_HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`, `[::1]:${PORT}`]);
function refuse(req) {
  if (!LOCAL_HOSTS.has(req.headers.host)) return 'host not allowed';
  if (req.method === 'GET' || req.method === 'HEAD') return null;
  if (req.method !== 'POST') return 'method not allowed';
  const origin = req.headers.origin;
  if (origin && !LOCAL_HOSTS.has(origin.replace(/^http:\/\//, ''))) return 'cross-site request refused';
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin' && site !== 'none') return 'cross-site request refused';
  if (!/^application\/json\b/i.test(req.headers['content-type'] || '')) return 'content-type must be application/json';
  return null;
}

const server = createServer(async (req, res) => {
  const no = refuse(req);
  if (no) return send(res, 403, { error: no });
  const url = new URL(req.url, `http://${req.headers.host}`);
  const p = url.pathname;
  let m;
  try {
    if (req.method === 'GET' && (p === '/' || p.startsWith('/app/'))) return serveFile(res, join(ROOT, 'web/app'), p === '/' ? 'index.html' : p.slice(5), req);
    if (req.method === 'GET' && p.startsWith('/vendor/player/')) return serveFile(res, join(ROOT, 'node_modules/@hyperframes/player/dist'), p.slice(15), req);
    if (req.method === 'GET' && p.startsWith('/fixture-sites/')) return serveFile(res, join(ROOT, 'web/fixtures/sites'), p.slice(15), req);
    if (req.method === 'GET' && p === '/api/config') return send(res, 200, { agents: Object.fromEntries(Object.entries(AGENTS).map(([k, a]) => [k, { label: a.label, available: a.available(), models: a.models }])) });
    if (req.method === 'GET' && p === '/api/fixtures') {
      const dir = join(ROOT, 'web/fixtures');
      return send(res, 200, readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(join(dir, f), 'utf8'))));
    }
    if (req.method === 'GET' && p === '/api/runs') return send(res, 200, listRuns());
    if (req.method === 'POST' && p === '/api/runs') {
      const b = await body(req);
      if (!AGENTS[b.agent]) return send(res, 400, { error: 'unknown agent' });
      const id = newId(b.intake?.product, b.agent);
      mkdirSync(join(runDir(id), 'project'), { recursive: true });
      const run = { id, created: new Date().toISOString(), agent: b.agent, model: b.model || '', fixture: b.fixture || null,
        intake: b.intake, status: 'created', phase: null };
      writeRun(run);
      writeFileSync(join(runDir(id), 'project', 'intake.md'), intakeMarkdown(b.intake, url.origin, ROOT));
      runPhase(id, 'plan');
      return send(res, 201, run);
    }
    if ((m = /^\/api\/runs\/([\w-]+)$/.exec(p)) && req.method === 'GET') {
      const run = readRun(m[1]);
      const project = join(runDir(m[1]), 'project');
      const beats = existsSync(join(project, 'beats.md')) ? readFileSync(join(project, 'beats.md'), 'utf8') : null;
      const review = existsSync(join(project, 'review.md')) ? readFileSync(join(project, 'review.md'), 'utf8') : null;
      const renders = existsSync(join(project, 'renders')) ? readdirSync(join(project, 'renders')).filter((f) => f.endsWith('.mp4')) : [];
      return send(res, 200, { ...run, beats, review, hasComposition: existsSync(join(project, 'index.html')), renders });
    }
    if ((m = /^\/api\/runs\/([\w-]+)\/events$/.exec(p))) {
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', connection: 'keep-alive' });
      const f = join(runDir(m[1]), 'events.jsonl');
      if (existsSync(f)) readFileSync(f, 'utf8').split('\n').filter(Boolean).forEach((l) => res.write(`data: ${l}\n\n`));
      if (!subs.has(m[1])) subs.set(m[1], new Set());
      subs.get(m[1]).add(res);
      req.on('close', () => subs.get(m[1]).delete(res));
      return;
    }
    if ((m = /^\/api\/runs\/([\w-]+)\/approve$/.exec(p)) && req.method === 'POST') {
      const b = await body(req);
      const run = readRun(m[1]);
      if (run.status !== 'awaiting-approval') return send(res, 409, { error: `run is ${run.status}` });
      if (typeof b.beats === 'string') writeFileSync(join(runDir(m[1]), 'project', 'beats.md'), b.beats);
      emit(m[1], { kind: 'phase', text: 'beat sheet approved' + (b.edited ? ' (edited)' : '') });
      runPhase(m[1], 'build');
      return send(res, 200, { ok: true });
    }
    if ((m = /^\/api\/runs\/([\w-]+)\/render$/.exec(p)) && req.method === 'POST') {
      const b = await body(req);
      render(m[1], { music: b.music !== false });
      return send(res, 200, { ok: true });
    }
    if ((m = /^\/api\/runs\/([\w-]+)\/host$/.exec(p)) && req.method === 'POST') {
      const b = await body(req);
      const out = await hostExec(m[1], { token: String(b.token || ''), args: Array.isArray(b.args) ? b.args.map(String) : [] });
      return send(res, out.status, { code: out.code, output: out.output });
    }
    if ((m = /^\/api\/runs\/([\w-]+)\/stop$/.exec(p)) && req.method === 'POST') {
      stopAgent(m[1]);
      return send(res, 200, { ok: true });
    }
    if ((m = /^\/runs\/([\w-]+)\/(.*)$/.exec(p)) && req.method === 'GET') return serveFile(res, join(runDir(m[1]), 'project'), m[2], req);
    send(res, 404, { error: 'not found' });
  } catch (e) {
    send(res, 500, { error: String(e.message || e) });
  }
});
server.listen(PORT, '127.0.0.1', () => console.log(`studio web app: http://localhost:${PORT}`));
