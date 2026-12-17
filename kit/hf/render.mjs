// studio kit: render a HyperFrames project with studio's settings.
// Usage: node kit/hf/render.mjs <project-dir> [--no-music] [--quality delivery|looks|draft] [--out <file>]
//   --no-music  render without the music bed: every element with data-role="music" is left out (a setting:
//               some films are better with product sound and UI sounds only)
// Renders from a scratch copy, so the project itself is never edited. Telemetry is off.
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve, basename, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

// the HyperFrames CLI pinned in studio's package.json (the scratch copy has no node_modules of its own)
const HF = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'node_modules', '.bin', 'hyperframes');

const argv = process.argv.slice(2);
const project = argv.find((a) => !a.startsWith('--'));
if (!project) throw new Error('Usage: node kit/hf/render.mjs <project-dir> [--no-music] [--quality q] [--out file]');
const opt = (name, def) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : def; };
const noMusic = argv.includes('--no-music');
const quality = opt('--quality', 'delivery');
const dir = resolve(project);
const out = resolve(opt('--out', join(dir, 'renders', `${basename(dir)}-16x9${noMusic ? '-no-music' : ''}.mp4`)));

const work = mkdtempSync(join(tmpdir(), 'studio-render-'));
cpSync(dir, work, { recursive: true, filter: (src) => !/\/(renders|\.hyperframes|node_modules)(\/|$)/.test(src.slice(dir.length)) });
if (noMusic) {
  const index = join(work, 'index.html');
  const html = readFileSync(index, 'utf8');
  const stripped = html.replace(/<audio\b[^>]*\bdata-role="music"[^>]*>\s*<\/audio>/g, '');
  if (stripped === html) throw new Error('--no-music: no element with data-role="music" in index.html');
  writeFileSync(index, stripped);
}
mkdirSync(join(out, '..'), { recursive: true });
const env = { ...process.env, DO_NOT_TRACK: '1', HYPERFRAMES_NO_TELEMETRY: '1', HYPERFRAMES_NO_UPDATE_CHECK: '1', HYPERFRAMES_SKIP_SKILLS: '1' };
try {
  execFileSync(HF, ['render', '--quality', quality, '--output', out], { cwd: work, env, stdio: 'inherit' });
  console.log(`Rendered ${out}${noMusic ? ' (no music)' : ''}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
