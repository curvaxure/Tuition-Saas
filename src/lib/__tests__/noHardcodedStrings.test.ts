// Unit 24: every word on screen comes from locales/en.json. This scans
// screens and components for English written straight into JSX (text
// between tags, or text props such as label="Save"). Dev-only screens
// and tests are skipped.
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

const ROOT = join(__dirname, '..', '..', '..');
const SKIP = /(__tests__|[\\/]dev[\\/]|node_modules)/;

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (SKIP.test(path)) return [];
    if (statSync(path).isDirectory()) return tsxFiles(path);
    return path.endsWith('.tsx') ? [path] : [];
  });
}

const TEXT_BETWEEN_TAGS = />\s*[A-Za-z][A-Za-z ,.'!?-]{2,}\s*<\//;
const TEXT_PROP =
  /\b(label|title|placeholder|accessibilityLabel|accessibilityHint|message|hint)="[A-Za-z][^"]*"/;

test('no hard-coded words in screens and components', () => {
  const found: string[] = [];
  for (const file of [...tsxFiles(join(ROOT, 'app')), ...tsxFiles(join(ROOT, 'src'))]) {
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, index) => {
        const code = line.replace(/\/\/.*$/, '');
        if (TEXT_BETWEEN_TAGS.test(code) || TEXT_PROP.test(code)) {
          found.push(`${relative(ROOT, file)}:${index + 1}: ${line.trim()}`);
        }
      });
  }
  expect(found).toEqual([]);
});

test('the check itself catches both forms', () => {
  expect(TEXT_BETWEEN_TAGS.test('<Text>Save changes</Text>')).toBe(true);
  expect(TEXT_PROP.test('<Button label="Save" />')).toBe(true);
  expect(TEXT_BETWEEN_TAGS.test("<Text>{t('setup.save')}</Text>")).toBe(false);
});
