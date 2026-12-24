// Runs the pgTAP files in supabase/tests/database against the linked
// Supabase project without Docker (`supabase test db` needs Docker for
// pg_prove). Each file is sent through `supabase db query --remote`.
//
// How: every pgTAP call's TAP line is collected in a temp table, and the
// run ends by raising an error that carries the counts and any failing
// lines (the API shortens long error messages, so not the full report).
// The error makes sure the whole file rolls back, so tests never leave
// data behind. A file passes only if it ran exactly plan(n) tests and
// none failed.
//
// Usage: node scripts/db-test.mjs [file ...]

import { spawnSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const TEST_DIR = 'supabase/tests/database';
const MARKER = 'TAP_REPORT';
const NOT_TAP = /^select (set_config|plan|\* from finish)\b/;

function toRunnableSql(source) {
  const lines = source.split(/\r?\n/);
  const out = [];
  for (const line of lines) {
    if (/^select \* from finish\(\);/.test(line) || /^rollback;/.test(line)) continue;
    if (/^select plan\(/.test(line)) {
      out.push(
        'create temp table tap_out (n serial primary key, line text);',
        'grant insert, select on tap_out to public;',
        'grant usage on sequence tap_out_n_seq to public;',
        line,
      );
      continue;
    }
    if (/^select /.test(line) && !NOT_TAP.test(line)) {
      out.push(line.replace(/^select /, 'insert into tap_out (line) select '));
      continue;
    }
    out.push(line);
  }
  out.push(
    'reset role;',
    `do $tap$ begin raise exception '${MARKER} ran=% failed=% %', ` +
      `(select count(*) from tap_out where line ~ '^(not )?ok '), ` +
      `(select count(*) from tap_out where line like 'not ok%'), ` +
      `(select coalesce(E'\\n' || string_agg(line, E'\\n' order by n), '') from tap_out where line like 'not ok%'); end $tap$;`,
  );
  return out.join('\n');
}

function runFile(file) {
  const dir = mkdtempSync(join(tmpdir(), 'db-test-'));
  const sqlFile = join(dir, 'run.sql');
  writeFileSync(sqlFile, toRunnableSql(readFileSync(file, 'utf8')));
  const result = spawnSync(
    'npx',
    ['supabase', 'db', 'query', '--remote', '--yes', '--file', sqlFile],
    {
      encoding: 'utf8',
      shell: process.platform === 'win32',
      stdio: ['ignore', 'pipe', 'pipe'],
      maxBuffer: 16 * 1024 * 1024,
    },
  );
  rmSync(dir, { recursive: true, force: true });
  const output = `${result.stdout}\n${result.stderr}`;
  const at = output.indexOf(MARKER);
  if (at === -1) {
    return {
      ok: false,
      report: `No TAP report. The file failed before its tests ran:\n${output.trim()}`,
    };
  }
  // The message is JSON-escaped twice; it ends where Postgres adds CONTEXT.
  const tail = output.slice(at + MARKER.length);
  const end = tail.search(/\\+nCONTEXT:/);
  const message = (end === -1 ? tail : tail.slice(0, end))
    .replace(/\\+n/g, '\n')
    .replace(/\\+"/g, '"')
    .replace(/\\+'/g, "'");
  const counts = /ran=(\d+) failed=(\d+)/.exec(message);
  const planned = Number(/^select plan\((\d+)\)/m.exec(readFileSync(file, 'utf8'))?.[1]);
  const ran = Number(counts?.[1] ?? -1);
  const failed = Number(counts?.[2] ?? -1);
  const ok = counts !== null && failed === 0 && ran === planned;
  const failures = message.slice(message.indexOf('\n') + 1).trim();
  return {
    ok,
    report: `${ran}/${planned} tests ran, ${failed} failed${failures && failed ? `\n${failures}` : ''}`,
  };
}

const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(TEST_DIR)
      .filter((name) => name.endsWith('.test.sql'))
      .sort()
      .map((name) => join(TEST_DIR, name));

let failures = 0;
for (const file of files) {
  const { ok, report } = runFile(file);
  console.log(`\n# ${file}: ${ok ? 'PASS' : 'FAIL'}`);
  console.log(report);
  if (!ok) failures += 1;
}
console.log(`\n${files.length - failures}/${files.length} test files passed.`);
process.exit(failures ? 1 : 0);
