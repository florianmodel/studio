// Captured by: node kit/web-capture.mjs projects/browser-demo [--dark]
// A real site works the same way: page.goto('https://your-app.example').
import { pathToFileURL } from 'node:url';

export const viewport = { width: 840, height: 420 };
export const scale = 3;       // sharp for 2.5x punch-ins
export const stageScale = 2;  // marks stay in the composition's 1680 px page units (index.html hard-codes them)

export default async ({ page, shot, mark, clip }) => {
  await page.goto(pathToFileURL(new URL('site/index.html', import.meta.url).pathname).href);
  await mark('input', '#task');   // rect + centre -> manifest.json; centre -> marks.json
  await mark('add', 'button');
  await shot('empty');
  await shot('form', { element: '#f', pad: 16 });          // macro crop of just the form, at 3x
  const text = 'Record the demo video';
  for (let i = 1; i <= text.length; i++) {                 // one shot per typed character (the composition uses these)
    await page.fill('#task', text.slice(0, i));
    await shot(`type-${String(i).padStart(2, '0')}`);
  }
  await page.fill('#task', '');
  await clip('typing', async ({ wait }) => {               // 30 fps PNG sequence on a fake clock
    for (const ch of 'Ship it') { await page.type('#task', ch); await wait(80); }
  }, { element: '#f', pad: 16 });
  await page.fill('#task', text);
  await page.click('button');
  await shot('added');
};
