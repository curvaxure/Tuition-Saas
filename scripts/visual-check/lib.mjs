import chromium from '@sparticuz/chromium';
import { chromium as pw } from 'playwright-core';
export const BASE = 'http://127.0.0.1:8081';
export async function launch() {
  const exe = await chromium.executablePath();
  return pw.launch({
    executablePath: exe,
    args: chromium.args.filter(
      (a) =>
        !a.startsWith('--single-process') &&
        !a.startsWith('--blink-settings') &&
        !a.startsWith('--disable-web-security'),
    ),
    headless: true,
  });
}
export async function ctx(browser, { width = 390, height = 844, dark = false } = {}) {
  const c = await browser.newContext({
    viewport: { width, height },
    colorScheme: dark ? 'dark' : 'light',
    deviceScaleFactor: 1,
  });
  return c;
}
