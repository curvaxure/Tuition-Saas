// node capture.mjs <role> [variant filter] — screenshots every route of a role.
import fs from 'node:fs';
import { launch, BASE } from './lib.mjs';
import { ROUTES } from './routes.mjs';
const role = process.argv[2];
const vf = process.argv[3];
const only = process.argv[4];
const OUT = process.env.OUT || '/home/claude/vc-out/shots';
const VARIANTS = [
  ['phone', 390, 844, 'light'],
  ['phone', 390, 844, 'dark'],
  ['desktop', 1440, 900, 'light'],
  ['desktop', 1440, 900, 'dark'],
];
const slug = (p) =>
  p === '/'
    ? 'home'
    : p
        .replace(/^\//, '')
        .replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, 'id')
        .replace(/\//g, '_');
const b = await launch();
const report = [];
for (const [size, w, h, theme] of VARIANTS) {
  if (vf && vf !== 'all' && vf !== `${size}-${theme}`) continue;
  const state = role === 'site' ? undefined : `/home/claude/vc-out/state-${role}.json`;
  const c = await b.newContext({
    viewport: { width: w, height: h },
    colorScheme: theme,
    storageState: state,
  });
  const dir = `${OUT}/${role}/${size}-${theme}`;
  fs.mkdirSync(dir, { recursive: true });
  for (const path of ROUTES[role]) {
    if (only && !path.includes(only)) continue;
    const p = await c.newPage();
    const errs = [];
    const bad = [];
    p.on('console', (m) => {
      if (m.type() === 'error') errs.push(m.text().slice(0, 300));
    });
    p.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message.slice(0, 300)));
    p.on('response', (r) => {
      if (r.status() >= 400 && !r.url().includes('favicon'))
        bad.push(
          `${r.status()} ${r.request().method()} ${r.url().replace(/\?.*/, '').slice(0, 120)}`,
        );
    });
    try {
      await p.goto(BASE + path, { waitUntil: 'networkidle', timeout: 30000 });
    } catch (e) {
      errs.push('GOTO ' + e.message.slice(0, 120));
    }
    await p.waitForTimeout(1200);
    const info = await p.evaluate(() => ({
      url: location.pathname,
      sw: document.documentElement.scrollWidth,
      iw: innerWidth,
      wide: [...document.querySelectorAll('body *')].filter((e) => {
        const r = e.getBoundingClientRect();
        return r.width > 0 && r.right > innerWidth + 2 && getComputedStyle(e).position !== 'fixed';
      }).length,
      text: document.body.innerText.slice(0, 200),
    }));
    const file = `${dir}/${slug(path)}.png`;
    await p.screenshot({ path: file });
    report.push({
      role,
      size,
      theme,
      path,
      file,
      landed: info.url,
      overflowX: info.sw > info.iw,
      wideEls: info.wide,
      errors: [...new Set(errs)],
      http: [...new Set(bad)],
      text: info.text,
    });
    await p.close();
  }
  await c.close();
}
await b.close();
fs.mkdirSync(`${OUT}/../reports`, { recursive: true });
fs.writeFileSync(`${OUT}/../reports/${role}-${vf || 'all'}.json`, JSON.stringify(report, null, 1));
for (const r of report)
  if (r.errors.length || r.http.length || r.overflowX || r.landed !== r.path.split('?')[0])
    console.log(
      `${r.size}-${r.theme} ${r.path} -> ${r.landed} ovX=${r.overflowX} wide=${r.wideEls} err=${r.errors.length} http=${r.http.join(' | ')} ${r.errors[0] || ''}`,
    );
console.log('done', role, report.length);
