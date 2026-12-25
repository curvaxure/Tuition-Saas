import { launch, ctx, BASE } from './lib.mjs';
const PW = 'UJs8tPqxZOlWXuck'; // local seed password (local stack only)
const roles = {
  student: 'PUNE26002',
  teacher: 'rahul.deshmukh26',
  office: 'priya.kulkarni26',
  head: 'demo.owner26',
  parent: 'meera.shah26',
  platform: 'platform.owner@visual.test',
};
const only = process.argv[2];
const b = await launch();
for (const [role, user] of Object.entries(roles)) {
  if (only && only !== role) continue;
  const c = await ctx(b);
  const p = await c.newPage();
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  await p.goto(BASE + '/sign-in', { waitUntil: 'networkidle' });
  if (user.includes('@')) {
    await p.getByText('Sign in with your email').click();
  } else {
    await p.getByRole('textbox').first().fill('demo');
    await p.getByText('Continue', { exact: true }).click();
  }
  await p.waitForTimeout(1200);
  const boxes = p.getByRole('textbox');
  await boxes.nth(0).fill(user);
  await p.locator('input[type=password]').fill(PW);
  await p.getByText('Sign in', { exact: true }).last().click();
  await p.waitForTimeout(4000);
  await p.screenshot({ path: `/home/claude/vc-out/after-signin-${role}.png` });
  console.log(role, p.url(), errs.slice(0, 3));
  await c.storageState({ path: `/home/claude/vc-out/state-${role}.json` });
  await c.close();
}
await b.close();
