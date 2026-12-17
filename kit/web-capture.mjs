// studio kit: capture a real web app at scripted steps, for the browser mock (Studio.mac.browser) or as macro UI.
// Usage: node kit/web-capture.mjs <project-dir> [--dark] [args passed to the script]
//
// <project-dir>/web/capture.mjs exports:
//   export const viewport = { width: 840, height: 500 };   // CSS px; optional
//   export const scale = 3;                                // device scale factor, default 3 (rule 12: 2.5x punch-ins stay sharp)
//   export const stageScale = 2;                           // unit of mark() output; default = scale
//   export default async ({ page, shot, mark, clip, wait, args, dark }) => { … };
// Other optional exports: colorScheme, locale, timezoneId, now, clock ('fake' | 'fixed'; auto: 'fake' if the script calls clip()).
//
// Helpers passed to the default function:
//   shot(name, { fullPage, element, pad })   PNG to web/shots/<name>.png. element: selector or locator, crops to it (+ pad CSS px).
//   clip(name, async ({ wait }) => {…}, { fps = 30, element, pad })
//                                            PNG sequence web/shots/<name>/0001.png… + <name>.json. Deterministic: time is a fake clock
//                                            that only advances through wait(ms), one screenshot per 1000/fps ms.
//   mark(name, target)                       element rect + centre, in stage px relative to the viewport (page body in the mock).
//   wait(ms)                                 advance the page's clock (fake clock) or sleep (fixed clock).
//
// Every run starts from a fresh, empty browser profile (no cookies, history or extensions), so nothing personal can appear.
// --dark (or args.dark) forces colorScheme 'dark'. Output: web/shots/manifest.json lists every shot, clip and mark;
// web/shots/marks.json keeps the legacy { name: [cx, cy] } map.
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';

const argv = process.argv.slice(2);
const [projectDir, ...rest] = argv.filter((a, i) => i === 0 || a !== '--dark');
if (!projectDir || projectDir.startsWith('--')) throw new Error('Usage: node kit/web-capture.mjs <project-dir> [--dark] [args...]');
const dark = argv.slice(1).includes('--dark');
const args = rest;
args.dark = dark;
const webDir = resolve(projectDir, 'web');
const outDir = resolve(webDir, 'shots');
const scriptPath = resolve(webDir, 'capture.mjs');
const script = await import(pathToFileURL(scriptPath).href);
const {
  viewport = { width: 840, height: 500 },
  scale = 3,
  colorScheme: schemeExport = 'light',
  locale = 'en-US',
  timezoneId = 'Europe/Berlin',
  now = '2026-12-01T09:41:00',          // the page's frozen Date; matches the mocked menu bar clock
} = script;
const stageScale = script.stageScale ?? scale;
const colorScheme = dark ? 'dark' : schemeExport;
const clockMode = script.clock ?? (/\bclip\s*\(/.test(await readFile(scriptPath, 'utf8')) ? 'fake' : 'fixed');

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
const manifest = { scale, stageScale, viewport, colorScheme, shots: {}, clips: {}, marks: {} };
const marks = {};
const r = (n) => Math.round(n * 1000) / 1000;
const pngSize = async (file) => { const b = await readFile(file); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };
try {
  const context = await browser.newContext({
    viewport, deviceScaleFactor: scale, colorScheme, locale, timezoneId, reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  // No scrollbars in shots (the mock window has none either).
  await context.addInitScript(() => {
    const style = () => document.head?.insertAdjacentHTML('beforeend',
      '<style>::-webkit-scrollbar{display:none}html{scrollbar-width:none}</style>');
    if (document.head) style(); else document.addEventListener('DOMContentLoaded', style);
  });
  const page = await context.newPage();
  if (clockMode === 'fake') {
    // Virtual time: frozen until wait()/page.clock.runFor() advances it, so every run produces the same frames.
    await page.clock.install({ time: new Date(now) });
    await page.clock.pauseAt(new Date(new Date(now).getTime() + 1000));
  } else {
    await page.clock.setFixedTime(new Date(now)); // Date is frozen; timers still run normally
  }
  const wait = async (ms) => (clockMode === 'fake' ? page.clock.runFor(ms) : page.waitForTimeout(ms));

  const settle = async () => {
    await page.waitForLoadState('networkidle').catch(() => {});
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all([...document.images].filter((i) => !i.complete).map((i) => i.decode().catch(() => {})));
    });
  };
  const toLocator = (t) => (typeof t === 'string' ? page.locator(t) : t);
  /** Document-space rect (CSS px) of `target`, grown by `pad`, clamped to the page. */
  const docRect = async (target, pad) => {
    const loc = toLocator(target).first();
    await loc.scrollIntoViewIfNeeded();
    const box = await loc.boundingBox();
    if (!box) throw new Error('element not visible');
    const d = await page.evaluate(() => ({ x: scrollX, y: scrollY,
      w: document.documentElement.scrollWidth, h: document.documentElement.scrollHeight }));
    const x = Math.max(0, box.x + d.x - pad), y = Math.max(0, box.y + d.y - pad);
    return { x, y, width: Math.min(d.w, box.x + d.x + box.width + pad) - x, height: Math.min(d.h, box.y + d.y + box.height + pad) - y };
  };
  const shotOptions = async ({ element, pad = 0, fullPage, ...rest }) => (element
    ? { fullPage: true, clip: await docRect(element, pad), ...rest }
    : { fullPage, ...rest });

  /** Save a PNG of the viewport; { fullPage: true } for the whole page; { element, pad } to crop to an element. */
  const shot = async (name, options = {}) => {
    await settle();
    const file = resolve(outDir, `${name}.png`);
    await page.screenshot({ path: file, animations: 'disabled', caret: 'hide', ...(await shotOptions(options)) });
    const { w, h } = await pngSize(file);
    manifest.shots[name] = { file: `${name}.png`, width: w, height: h, scale, ...(options.element ? { element: true } : {}) };
    console.log('shot', name);
  };

  /** Record a PNG sequence while `fn` runs. Time only moves through wait(ms) inside fn. */
  const clip = async (name, fn, { fps = 30, ...options } = {}) => {
    if (clockMode !== 'fake') throw new Error('clip() needs the fake clock: call clip() literally in capture.mjs or export const clock = "fake"');
    await settle();
    const dir = resolve(outDir, name);
    await mkdir(dir, { recursive: true });
    const step = 1000 / fps;
    let n = 0, size;
    const frame = async () => {
      const file = resolve(dir, `${String(++n).padStart(4, '0')}.png`);
      await page.screenshot({ path: file, animations: 'disabled', caret: 'hide', ...(await shotOptions(options)) });
      size ??= await pngSize(file);
    };
    const advance = async (ms) => {
      for (let i = 0, k = Math.max(1, Math.round(ms / step)); i < k; i++) { await page.clock.runFor(step); await frame(); }
    };
    await frame();
    await fn({ wait: advance });
    if (n === 1) await frame();
    const info = { fps, frames: n, width: size.w, height: size.h, scale, durationMs: r((n - 1) * step) };
    await writeFile(resolve(outDir, `${name}.json`), JSON.stringify(info, null, 2) + '\n');
    manifest.clips[name] = { dir: `${name}/`, pattern: `${name}/%04d.png`, meta: `${name}.json`, ...info };
    console.log('clip', name, `${n} frames @${fps}fps`);
  };

  /** Record the rect and centre of `target` (selector or locator) in stage px, relative to the viewport. */
  const mark = async (name, target) => {
    const box = await toLocator(target).first().boundingBox();
    if (!box) throw new Error(`mark ${name}: element not visible`);
    const k = stageScale;
    const rect = { x: Math.round(box.x * k), y: Math.round(box.y * k), w: Math.round(box.width * k), h: Math.round(box.height * k) };
    const center = [Math.round((box.x + box.width / 2) * k), Math.round((box.y + box.height / 2) * k)];
    marks[name] = center;
    manifest.marks[name] = { ...rect, cx: center[0], cy: center[1], center, scale: k };
  };

  await script.default({ page, shot, mark, clip, wait, args, dark });
  await writeFile(resolve(outDir, 'marks.json'), JSON.stringify(marks, null, 2) + '\n');
  await writeFile(resolve(outDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
  console.log(`Wrote ${outDir} (${viewport.width}×${viewport.height} @${scale}x → ${viewport.width * scale}×${viewport.height * scale} px, ${colorScheme})`);
} finally {
  await browser.close();
}
