// Runs one agent turn headless and turns its JSON stream into plain events:
//   { kind: 'text' | 'tool' | 'result' | 'error', text }
// Claude Code: claude -p --output-format stream-json. Codex: codex exec --json (the CLI bundled with ChatGPT.app).
import { spawn, execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createInterface } from 'node:readline';

const which = (bin) => { try { return execFileSync('/usr/bin/which', [bin], { encoding: 'utf8' }).trim(); } catch { return ''; } };
const CODEX_BUNDLED = '/Applications/ChatGPT.app/Contents/Resources/codex-cli/bin/codex';
const claudeBin = () => process.env.STUDIO_CLAUDE || which('claude');
const codexBin = () => process.env.STUDIO_CODEX || which('codex') || (existsSync(CODEX_BUNDLED) ? CODEX_BUNDLED : '');

// Telemetry stays off for everything the agent runs.
export const QUIET = { DO_NOT_TRACK: '1', HYPERFRAMES_NO_TELEMETRY: '1', HYPERFRAMES_NO_UPDATE_CHECK: '1', HYPERFRAMES_SKIP_SKILLS: '1' };

// Tools Claude may use without asking. Headless runs cannot answer a permission prompt, so anything else is denied.
const CLAUDE_TOOLS = ['Bash', 'Read', 'Write', 'Edit', 'Glob', 'Grep', 'Skill', 'TodoWrite'];

export const AGENTS = {
  claude: {
    label: 'Claude Code',
    models: ['', 'sonnet', 'opus', 'haiku'],
    available: () => Boolean(claudeBin()),
    command: ({ prompt, model, root }) => [claudeBin(), [
      '-p', prompt, '--output-format', 'stream-json', '--verbose',
      '--plugin-dir', root, '--add-dir', root,
      '--permission-mode', process.env.STUDIO_CLAUDE_MODE || 'acceptEdits',
      '--allowedTools', CLAUDE_TOOLS.join(','),
      ...(model ? ['--model', model] : []),
    ]],
    parse: parseClaude,
  },
  codex: {
    label: 'Codex',
    models: [''],
    available: () => Boolean(codexBin()),
    command: ({ prompt, model, root, cwd }) => [codexBin(), [
      'exec', '--json', '--skip-git-repo-check', '-C', cwd, '--add-dir', root,
      '-s', process.env.STUDIO_CODEX_SANDBOX || 'workspace-write',
      '-c', 'sandbox_workspace_write.network_access=true',
      ...(model ? ['-m', model] : []),
      prompt,
    ]],
    parse: parseCodex,
  },
};

const running = new Map();

export function startAgent(id, { agent, model, cwd, root, prompt, onEvent, onExit }) {
  const a = AGENTS[agent];
  const [bin, args] = a.command({ prompt, model, root, cwd });
  if (!bin) { onEvent({ kind: 'error', text: `${a.label} CLI not found` }); return onExit(1, {}); }
  const child = spawn(bin, args, { cwd, env: { ...process.env, ...QUIET }, stdio: ['ignore', 'pipe', 'pipe'] });
  const meta = { started: Date.now() };
  running.set(id, child);
  createInterface({ input: child.stdout }).on('line', (line) => {
    let msg;
    try { msg = JSON.parse(line); } catch { return line.trim() && onEvent({ kind: 'text', text: line }); }
    for (const e of a.parse(msg, meta)) onEvent(e);
  });
  let err = '';
  child.stderr.on('data', (b) => { err = (err + b).slice(-4000); });
  child.on('error', (e) => onEvent({ kind: 'error', text: e.message }));
  child.on('exit', (code, signal) => {
    running.delete(id);
    meta.seconds = Math.round((Date.now() - meta.started) / 1000);
    if (code && err.trim()) onEvent({ kind: 'error', text: err.trim().split('\n').slice(-6).join('\n') });
    onExit(signal ? null : code, meta);
  });
}

export function stopAgent(id) {
  const child = running.get(id);
  if (child) child.kill('SIGTERM');
}

const clip = (s, n = 400) => { s = String(s ?? ''); return s.length > n ? s.slice(0, n) + '…' : s; };

function parseClaude(m, meta) {
  if (m.type === 'system' && m.subtype === 'init') { meta.session = m.session_id; meta.model = m.model; return [{ kind: 'tool', text: `session ${m.session_id} · ${m.model}` }]; }
  if (m.type === 'assistant') return (m.message?.content || []).flatMap((c) =>
    c.type === 'text' && c.text.trim() ? [{ kind: 'text', text: c.text }]
    : c.type === 'tool_use' ? [{ kind: 'tool', text: `${c.name} ${clip(c.input?.command || c.input?.file_path || c.input?.pattern || c.input?.skill || '', 200)}` }]
    : []);
  if (m.type === 'user') return (m.message?.content || []).flatMap((c) =>
    c.type === 'tool_result' && c.is_error ? [{ kind: 'error', text: clip(Array.isArray(c.content) ? c.content.map((x) => x.text).join(' ') : c.content, 300) }] : []);
  if (m.type === 'result') {
    meta.cost = m.total_cost_usd; meta.turns = m.num_turns; meta.usage = m.usage;
    return [{ kind: m.is_error ? 'error' : 'result', text: clip(m.result || m.subtype, 1500) }];
  }
  return [];
}

function parseCodex(m, meta) {
  if (m.type === 'thread.started') { meta.session = m.thread_id; return [{ kind: 'tool', text: `thread ${m.thread_id}` }]; }
  if (m.type === 'turn.completed') { meta.usage = m.usage; return []; }
  if (m.type === 'turn.failed') return [{ kind: 'error', text: clip(m.error?.message || 'turn failed') }];
  if (m.type === 'error') return [{ kind: 'error', text: clip(m.message) }];
  if (m.type !== 'item.completed' && m.type !== 'item.started') return [];
  const it = m.item || {};
  const started = m.type === 'item.started';
  switch (it.type) {
    case 'agent_message': return started ? [] : [{ kind: 'text', text: it.text }];
    case 'reasoning': return [];
    case 'command_execution':
      if (started) return [{ kind: 'tool', text: `$ ${clip(it.command, 200)}` }];
      return it.exit_code ? [{ kind: 'error', text: `exit ${it.exit_code}: ${clip(it.aggregated_output, 300)}` }] : [];
    case 'file_change': return started ? [] : [{ kind: 'tool', text: `edit ${(it.changes || []).map((c) => c.path.split('/').pop()).join(', ')}` }];
    case 'error': return [{ kind: 'error', text: clip(it.message) }];
    default: return started ? [] : [{ kind: 'tool', text: it.type }];
  }
}
