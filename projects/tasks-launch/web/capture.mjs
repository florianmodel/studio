// node kit/web-capture.mjs projects/tasks-launch
import { pathToFileURL } from 'node:url';

export const viewport = { width: 880, height: 460 };
export const scale = 3;
export const stageScale = 3;   // marks in screenshot pixels, which the composition scales itself

export default async ({ page, shot, mark }) => {
  await page.goto(pathToFileURL(new URL('site/index.html', import.meta.url).pathname).href);
  await mark('input', '#task');
  await mark('add', 'button');
  await shot('list');
  await page.fill('#task', 'Record the launch video');
  await shot('typed');
  await page.click('button');
  await mark('row', '#new');
  await shot('added');
  await page.click('#new');
  await mark('detail', '#detail');
  await shot('detail');
};
