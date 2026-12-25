// node boards.mjs out.png w h name1 name2 ... -> side by side
import { launch } from './lib.mjs';
import { execFileSync } from 'node:child_process';
const [, , out, w, h, ...names] = process.argv;
const b = await launch();
const files = [];
for (const n of names) {
  const c = await b.newContext({ viewport: { width: +w, height: +h } });
  const p = await c.newPage();
  await p.goto(`http://127.0.0.1:8082/${n}.dc.html`, { waitUntil: 'load' });
  await p.waitForTimeout(500);
  const f = `/tmp/board-${n}.png`;
  await p.screenshot({ path: f });
  files.push(f);
  await c.close();
}
await b.close();
execFileSync('python3', ['-I', '/home/claude/vc-scripts/join.py', out, ...files]);
