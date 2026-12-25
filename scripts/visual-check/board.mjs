import { launch } from './lib.mjs';
const [, , name, w = '390', h = '844', dark] = process.argv;
const b = await launch();
const c = await b.newContext({
  viewport: { width: +w, height: +h },
  colorScheme: dark ? 'dark' : 'light',
});
const p = await c.newPage();
await p.goto(`http://127.0.0.1:8082/${name}.dc.html`, { waitUntil: 'load' });
await p.waitForTimeout(800);
await p.screenshot({ path: `/tmp/board-${name}.png`, fullPage: true });
await b.close();
