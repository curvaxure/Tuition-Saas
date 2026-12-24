// Writes context/code-map/: a feature-by-feature reference of the code.
// For every file it lists what it imports and from where, what it exports
// (with parameters, props and return types), where each export is used
// (file and line), and which database functions, tables and Edge
// Functions it calls. Generated from the TypeScript compiler, so rerun
// it after a change instead of editing the pages:  npm run code-map
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import ts from 'typescript';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(ROOT, 'context', 'code-map');
const MAX_TYPE = 160;

const rel = (file) => relative(ROOT, file).replaceAll('\\', '/');
const link = (path, line) =>
  `[${path}${line ? `:${line}` : ''}](../../${path}${line ? `#L${line}` : ''})`;
const code = (text) => '`' + String(text).replaceAll('`', "'").replaceAll('|', '\\|') + '`';
const short = (text) => {
  const flat = text
    .replace(/import\("[^"]*"\)\./g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return flat.length > MAX_TYPE ? `${flat.slice(0, MAX_TYPE - 1)}…` : flat;
};
const ours = (file) =>
  !file.includes('/node_modules/') &&
  !file.includes('__tests__') &&
  !/\.(test|d)\.tsx?$/.test(file) &&
  /^(src|app|supabase\/functions)\//.test(rel(file));

// ---------------------------------------------------------------------
// Programs: the app (tsconfig.json) and the Edge Functions
// ---------------------------------------------------------------------

function program(configName) {
  const path = join(ROOT, configName);
  const config = ts.readConfigFile(path, ts.sys.readFile);
  const parsed = ts.parseJsonConfigFileContent(config.config, ts.sys, ROOT);
  return ts.createProgram(parsed.fileNames, parsed.options);
}

const programs = [program('tsconfig.json'), program('tsconfig.functions.json')];

/** Everything known about each of our files. */
const files = new Map();
/** Export key (file#name) -> list of { file, line } where it is used. */
const usages = new Map();

const lineOf = (sf, pos) => sf.getLineAndCharacterOfPosition(pos).line + 1;

function docOf(checker, symbol) {
  const text = ts.displayPartsToString(symbol.getDocumentationComment(checker)).trim();
  return text.split(/\n\s*\n/)[0].replace(/\s+/g, ' ');
}

function typeText(checker, type, node) {
  return short(checker.typeToString(type, node, ts.TypeFormatFlags.NoTruncation));
}

function describeParams(checker, signature, node) {
  return signature.getParameters().map((param) => {
    const decl = param.valueDeclaration;
    const type = checker.getTypeOfSymbolAtLocation(param, node);
    const optional = decl && ts.isParameter(decl) && (!!decl.questionToken || !!decl.initializer);
    const fallback =
      decl && ts.isParameter(decl) && decl.initializer ? decl.initializer.getText() : '';
    return {
      name: decl && ts.isParameter(decl) && !ts.isIdentifier(decl.name) ? '{…}' : param.getName(),
      type: typeText(checker, type, node),
      optional,
      fallback: short(fallback),
      doc: docOf(checker, param),
    };
  });
}

/** Properties of a type (props of a component, members of an interface). */
function describeMembers(checker, type, node) {
  const all = checker.getPropertiesOfType(type).filter((p) => !p.getName().startsWith('__'));
  // Props inherited from React Native or a library (ViewProps and so on)
  // are summed up in one row instead of listed.
  const own = all.filter((p) => p.declarations?.some((d) => ours(d.getSourceFile().fileName)));
  const inherited = all.length - own.length;
  const rows = own.slice(0, 60).map((p) => ({
    name: p.getName(),
    type: typeText(checker, checker.getTypeOfSymbolAtLocation(p, node), node),
    optional: (p.getFlags() & ts.SymbolFlags.Optional) !== 0,
    doc: docOf(checker, p),
  }));
  if (inherited && own.length)
    rows.push({ name: '…', type: `${inherited} more from library types`, optional: true, doc: '' });
  return rows;
}

function kindOf(name, symbol, decl, isTsx, hasCall) {
  if (symbol.getFlags() & ts.SymbolFlags.Interface) return 'interface';
  if (symbol.getFlags() & ts.SymbolFlags.TypeAlias) return 'type';
  if (symbol.getFlags() & ts.SymbolFlags.Class) return 'class';
  if (symbol.getFlags() & ts.SymbolFlags.Enum) return 'enum';
  if (hasCall) {
    if (/^use[A-Z]/.test(name)) return 'hook';
    if (isTsx && /^[A-Z]/.test(name)) return 'component';
    return 'function';
  }
  if (decl && ts.isVariableDeclaration(decl)) return 'constant';
  return 'value';
}

function describeExport(checker, sf, exported) {
  const symbol =
    exported.getFlags() & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(exported) : exported;
  const decl = symbol.declarations?.[0];
  if (!decl) return null;
  if (decl.getSourceFile() !== sf && ours(decl.getSourceFile().fileName))
    return {
      name: exported.getName(),
      kind: 're-export',
      from: rel(decl.getSourceFile().fileName),
    };
  const at = decl.getSourceFile() === sf ? decl : sf;
  const type = checker.getTypeOfSymbolAtLocation(symbol, at);
  const calls = type.getCallSignatures();
  const name = exported.getName();
  const kind = kindOf(name, symbol, decl, sf.fileName.endsWith('.tsx'), calls.length > 0);
  const item = {
    name,
    kind,
    line: decl.getSourceFile() === sf ? lineOf(sf, decl.getStart()) : null,
    doc: docOf(checker, symbol),
    key: keyOf(symbol),
  };
  if (calls.length) {
    const sig = calls[0];
    item.params = describeParams(checker, sig, at);
    item.returns = typeText(checker, sig.getReturnType(), at);
    if (kind === 'component' && sig.getParameters()[0]) {
      const propsType = checker.getTypeOfSymbolAtLocation(sig.getParameters()[0], at);
      item.props = describeMembers(checker, propsType, at);
    }
  } else if (kind === 'interface' || kind === 'type') {
    const declared = checker.getDeclaredTypeOfSymbol(symbol);
    item.members = describeMembers(checker, declared, at);
    if (!item.members.length) item.alias = typeText(checker, declared, at);
  } else {
    item.valueType = typeText(checker, type, at);
  }
  return item;
}

/** A stable key for a declared symbol: its file and name. */
function keyOf(symbol) {
  const decl = symbol.declarations?.[0];
  if (!decl) return null;
  return `${rel(decl.getSourceFile().fileName)}#${symbol.getName()}`;
}

// Backend calls found by pattern in the code.
function backendCalls(sf) {
  const found = [];
  const visit = (node) => {
    if (ts.isCallExpression(node)) {
      const callee = node.expression;
      const first = node.arguments[0];
      const literal = first && ts.isStringLiteralLike(first) ? first.text : null;
      const method = ts.isPropertyAccessExpression(callee) ? callee.name.text : null;
      const fn = ts.isIdentifier(callee) ? callee.text : null;
      const line = lineOf(sf, node.getStart());
      if (literal && method === 'rpc') found.push({ kind: 'SQL function', name: literal, line });
      else if (
        literal &&
        method === 'from' &&
        /supabase|admin|client|db|caller|service/i.test(callee.expression.getText())
      )
        found.push({ kind: 'table', name: literal, line });
      else if (
        literal &&
        (fn === 'invokeFunction' || (method === 'invoke' && /functions/.test(callee.getText())))
      )
        found.push({ kind: 'Edge Function', name: literal, line });
      else if (fn === 'watchTable' && first && ts.isObjectLiteralExpression(first)) {
        const table = first.properties.find(
          (p) => ts.isPropertyAssignment(p) && p.name.getText() === 'table',
        );
        if (table && ts.isStringLiteralLike(table.initializer))
          found.push({ kind: 'Realtime', name: table.initializer.text, line });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  return found;
}

for (const prog of programs) {
  const checker = prog.getTypeChecker();
  for (const sf of prog.getSourceFiles()) {
    const path = rel(sf.fileName);
    if (!ours(sf.fileName) || files.has(path)) continue;
    const info = {
      path,
      imports: [],
      exports: [],
      calls: backendCalls(sf),
      lines: sf.getLineStarts().length,
    };

    // Imports
    for (const stmt of sf.statements) {
      if (!ts.isImportDeclaration(stmt) && !(ts.isExportDeclaration(stmt) && stmt.moduleSpecifier))
        continue;
      const spec = stmt.moduleSpecifier.text;
      const moduleSymbol = checker.getSymbolAtLocation(stmt.moduleSpecifier);
      const target = moduleSymbol?.valueDeclaration?.getSourceFile?.()?.fileName;
      const resolved = target && ours(target) ? rel(target) : null;
      const names = [];
      const clause = ts.isImportDeclaration(stmt) ? stmt.importClause : null;
      if (clause?.name) names.push('default as ' + clause.name.text);
      const bindings =
        clause?.namedBindings ?? (ts.isExportDeclaration(stmt) ? stmt.exportClause : null);
      if (bindings && ts.isNamespaceImport(bindings)) names.push(`* as ${bindings.name.text}`);
      if (bindings && (ts.isNamedImports(bindings) || ts.isNamedExports(bindings)))
        for (const el of bindings.elements)
          names.push(el.propertyName ? `${el.propertyName.text} as ${el.name.text}` : el.name.text);
      const typeOnly = !!clause?.isTypeOnly;
      info.imports.push({
        spec,
        resolved,
        names,
        typeOnly,
        reexport: ts.isExportDeclaration(stmt),
      });
    }

    // Exports
    const moduleSymbol = checker.getSymbolAtLocation(sf);
    if (moduleSymbol)
      for (const exported of checker.getExportsOfModule(moduleSymbol)) {
        const item = describeExport(checker, sf, exported);
        if (item) info.exports.push(item);
      }
    info.exports.sort((a, b) => (a.line ?? 1e9) - (b.line ?? 1e9));

    // Uses of things imported from our files (every identifier, not only the import line)
    const seen = new Set();
    const visit = (node) => {
      if (
        ts.isIdentifier(node) &&
        !ts.isImportSpecifier(node.parent) &&
        !ts.isImportClause(node.parent)
      ) {
        let symbol = checker.getSymbolAtLocation(node);
        if (symbol && symbol.getFlags() & ts.SymbolFlags.Alias)
          symbol = checker.getAliasedSymbol(symbol);
        // namespace imports: setupApi.saveBranch
        if (ts.isPropertyAccessExpression(node.parent) && node.parent.name === node) {
          symbol = checker.getSymbolAtLocation(node);
        }
        const key = symbol && keyOf(symbol);
        if (key && !key.startsWith(path + '#') && /^(src|app|supabase\/functions)\//.test(key)) {
          const line = lineOf(sf, node.getStart());
          const id = `${key}@${line}`;
          if (!seen.has(id)) {
            seen.add(id);
            if (!usages.has(key)) usages.set(key, []);
            usages.get(key).push({ file: path, line });
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(sf);
    files.set(path, info);
  }
}

// ---------------------------------------------------------------------
// SQL functions: latest definition in the migrations
// ---------------------------------------------------------------------

const sqlFunctions = new Map();
const migrations = join(ROOT, 'supabase', 'migrations');
for (const name of readdirSync(migrations)
  .filter((n) => n.endsWith('.sql'))
  .sort()) {
  const text = readFileSync(join(migrations, name), 'utf8');
  const re =
    /create\s+(?:or\s+replace\s+)?function\s+public\.(\w+)\s*\(([^)]*)\)\s*returns\s+([\s\S]*?)\n?\s*(?:language|as|security|stable|immutable|volatile|set)\b/gi;
  for (const m of text.matchAll(re)) {
    const before = text.slice(0, m.index).split('\n');
    const comment = [];
    for (let i = before.length - 2; i >= 0 && before[i].startsWith('--'); i--)
      comment.unshift(before[i].replace(/^--\s?/, ''));
    sqlFunctions.set(m[1], {
      args: m[2].replace(/\s+/g, ' ').trim(),
      returns: short(m[3]),
      migration: `supabase/migrations/${name}`,
      line: before.length,
      doc: comment.join(' ').trim(),
    });
  }
}

// ---------------------------------------------------------------------
// Grouping
// ---------------------------------------------------------------------

function groupOf(path) {
  let m;
  if ((m = path.match(/^src\/features\/([^/]+)\//))) return m[1];
  if (path.startsWith('src/services/')) return 'services';
  if (path.startsWith('src/components/')) return 'components';
  if (path.startsWith('supabase/functions/')) return 'edge-functions';
  if (path.startsWith('app/')) return 'routes';
  return 'lib';
}

const groups = new Map();
for (const info of files.values()) {
  const g = groupOf(info.path);
  if (!groups.has(g)) groups.set(g, []);
  groups.get(g).push(info);
}
for (const list of groups.values()) list.sort((a, b) => a.path.localeCompare(b.path));

/** Route path of an app/ file, e.g. app/staff/(tabs)/index.tsx -> /staff */
function routeOf(path) {
  const r = path
    .replace(/^app/, '')
    .replace(/\.tsx?$/, '')
    .replace(/\/\([^)]+\)/g, '')
    .replace(/\/index$/, '')
    .replace(/\/_layout$/, ' (layout)');
  return r || '/';
}

const TITLES = {
  services: 'Services (data access: Supabase, Edge Functions, R2)',
  components: 'Shared components',
  lib: 'Library, stores, theme and types',
  routes: 'Routes (app/ folder, Expo Router)',
  'edge-functions': 'Edge Functions (supabase/functions)',
};

// ---------------------------------------------------------------------
// Writing
// ---------------------------------------------------------------------

function paramTable(rows, heading) {
  if (!rows?.length) return [];
  const out = [`| ${heading} | Type | Required | Notes |`, '|---|---|---|---|'];
  for (const r of rows)
    out.push(
      `| ${code(r.name)} | ${code(r.type)} | ${r.optional ? 'no' : 'yes'} | ${[
        r.fallback ? `default ${code(r.fallback)}` : '',
        r.doc,
      ]
        .filter(Boolean)
        .join('. ')
        .replaceAll('|', '\\|')} |`,
    );
  return out;
}

function usedIn(item, path) {
  const list = (usages.get(item.key) ?? []).filter((u) => u.file !== path);
  if (!list.length)
    return ['- **Used in:** nowhere else (local, tests only, or used by the framework).'];
  const byFile = new Map();
  for (const u of list) {
    if (!byFile.has(u.file)) byFile.set(u.file, []);
    byFile.get(u.file).push(u.line);
  }
  const out = [
    `- **Used in** ${byFile.size} file${byFile.size === 1 ? '' : 's'}, ${list.length} place${list.length === 1 ? '' : 's'}:`,
  ];
  for (const [file, lines] of [...byFile].sort())
    out.push(
      `  - ${link(file)} lines ${lines.map((l) => `[${l}](../../${file}#L${l})`).join(', ')}`,
    );
  return out;
}

function fileSection(info) {
  const out = [`### ${info.path}`, ''];
  if (info.path.startsWith('app/')) out.push(`Route: ${code(routeOf(info.path))}`, '');
  out.push(`${link(info.path)} · ${info.lines} lines`, '');

  if (info.imports.length) {
    out.push('**Imports**', '', '| From | Names |', '|---|---|');
    for (const imp of info.imports) {
      const from = imp.resolved ? link(imp.resolved) : code(imp.spec);
      const names = imp.names.length ? imp.names.map(code).join(', ') : '(side effect)';
      out.push(
        `| ${from}${imp.typeOnly ? ' (types)' : ''}${imp.reexport ? ' (re-export)' : ''} | ${names} |`,
      );
    }
    out.push('');
  }

  if (info.calls.length) {
    out.push('**Backend calls**', '', '| Kind | Name | Line |', '|---|---|---|');
    for (const c of info.calls) {
      const sql = c.kind === 'SQL function' && sqlFunctions.get(c.name);
      const name = sql ? `${code(c.name)} (${link(sql.migration, sql.line)})` : code(c.name);
      out.push(`| ${c.kind} | ${name} | [${c.line}](../../${info.path}#L${c.line}) |`);
    }
    out.push('');
  }

  if (info.exports.length) {
    const reexports = info.exports.filter((e) => e.kind === 're-export');
    if (reexports.length) {
      out.push('**Re-exports** (described in the file they come from)', '');
      const byFrom = new Map();
      for (const e of reexports) byFrom.set(e.from, [...(byFrom.get(e.from) ?? []), e.name]);
      for (const [from, names] of byFrom)
        out.push(`- ${link(from)}: ${names.map(code).join(', ')}`);
      out.push('');
    }
    const own = info.exports.filter((e) => e.kind !== 're-export');
    if (own.length) out.push('**Exports**', '');
    for (const item of own) {
      const where = item.line ? ` · [line ${item.line}](../../${info.path}#L${item.line})` : '';
      out.push(`#### ${code(item.name)} — ${item.kind}${where}`, '');
      if (item.doc) out.push(item.doc, '');
      if (item.params) {
        const shown = item.kind === 'component' && item.props?.length ? [] : item.params;
        if (shown.length) out.push(...paramTable(shown, 'Parameter'), '');
        else if (!item.props?.length) out.push('- **Parameters:** none');
        if (item.props?.length) out.push(...paramTable(item.props, 'Prop'), '');
        out.push(`- **Returns:** ${code(item.returns)}`);
      } else if (item.members?.length) {
        out.push(...paramTable(item.members, 'Field'), '');
      } else if (item.alias) {
        out.push(`- **Type:** ${code(item.alias)}`);
      } else if (item.valueType) {
        out.push(`- **Type:** ${code(item.valueType)}`);
      }
      out.push(...usedIn(item, info.path), '');
    }
  }
  return out;
}

function groupPage(name, list) {
  const title = TITLES[name] ?? `Feature: ${name}`;
  const exportsCount = list.reduce((n, f) => n + f.exports.length, 0);
  const out = [
    `# ${title}`,
    '',
    '> Generated by `npm run code-map` from the code. Do not edit by hand.',
    '',
    `${list.length} files · ${exportsCount} exports`,
    '',
  ];

  // Routes that use this feature
  if (!['routes', 'lib', 'components', 'services', 'edge-functions'].includes(name)) {
    const routes = [...files.values()].filter(
      (f) =>
        f.path.startsWith('app/') &&
        f.imports.some((i) => i.resolved && groupOf(i.resolved) === name),
    );
    if (routes.length) {
      out.push('## Screens (routes)', '', '| Route | File | Renders |', '|---|---|---|');
      for (const r of routes) {
        const names = r.imports
          .filter((i) => i.resolved && groupOf(i.resolved) === name)
          .flatMap((i) => i.names);
        out.push(`| ${code(routeOf(r.path))} | ${link(r.path)} | ${names.map(code).join(', ')} |`);
      }
      out.push('');
    }
  }

  // Backend summary
  const calls = new Map();
  for (const f of list)
    for (const c of f.calls) {
      const k = `${c.kind}|${c.name}`;
      if (!calls.has(k)) calls.set(k, { ...c, files: new Set() });
      calls.get(k).files.add(f.path);
    }
  // A feature reaches the backend through its service file: follow imports one step.
  if (!TITLES[name]) {
    for (const f of list)
      for (const imp of f.imports) {
        if (!imp.resolved?.startsWith('src/services/')) continue;
        const service = files.get(imp.resolved);
        for (const c of service?.calls ?? []) {
          const k = `${c.kind}|${c.name}`;
          if (!calls.has(k)) calls.set(k, { ...c, files: new Set() });
          calls.get(k).files.add(imp.resolved);
        }
      }
  }
  if (calls.size) {
    out.push(
      '## Backend used',
      '',
      '| Kind | Name | Arguments | Called from |',
      '|---|---|---|---|',
    );
    for (const c of [...calls.values()].sort((a, b) =>
      (a.kind + a.name).localeCompare(b.kind + b.name),
    )) {
      const sql = c.kind === 'SQL function' ? sqlFunctions.get(c.name) : null;
      out.push(
        `| ${c.kind} | ${sql ? `${code(c.name)} (${link(sql.migration, sql.line)})` : code(c.name)} | ${sql ? code(sql.args || '—') : ''} | ${[...c.files].map((p) => link(p)).join('<br>')} |`,
      );
    }
    out.push('');
  }

  out.push('## Files', '');
  for (const f of list)
    out.push(
      `- [${f.path}](#${f.path
        .toLowerCase()
        .replace(/[^a-z0-9 -]/g, '')
        .replace(/ /g, '-')}) — ${f.exports.map((e) => e.name).join(', ') || 'no exports'}`,
    );
  out.push('');
  for (const f of list) out.push(...fileSection(f));
  return out.join('\n');
}

function sqlPage() {
  const callers = new Map();
  for (const f of files.values())
    for (const c of f.calls)
      if (c.kind === 'SQL function') {
        if (!callers.has(c.name)) callers.set(c.name, []);
        callers.get(c.name).push({ file: f.path, line: c.line });
      }
  const out = [
    '# Database functions (latest definition)',
    '',
    '> Generated by `npm run code-map` from `supabase/migrations`. Do not edit by hand.',
    '',
    `${sqlFunctions.size} functions in the public schema.`,
    '',
  ];
  for (const [name, fn] of [...sqlFunctions].sort()) {
    out.push(`## ${code(name)}`, '');
    if (fn.doc) out.push(fn.doc, '');
    out.push(`- **Arguments:** ${code(fn.args || 'none')}`);
    out.push(`- **Returns:** ${code(fn.returns)}`);
    out.push(`- **Defined:** ${link(fn.migration, fn.line)}`);
    const list = callers.get(name) ?? [];
    out.push(
      list.length
        ? `- **Called from:** ${list.map((u) => link(u.file, u.line)).join(', ')}`
        : '- **Called from:** SQL only (triggers, policies, other functions, tests)',
    );
    out.push('');
  }
  return out.join('\n');
}

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const order = [...groups.keys()].sort(
  (a, b) => (TITLES[a] ? 1 : 0) - (TITLES[b] ? 1 : 0) || a.localeCompare(b),
);
for (const name of order)
  writeFileSync(join(OUT, `${name}.md`), groupPage(name, groups.get(name)) + '\n');
writeFileSync(join(OUT, 'database.md'), sqlPage() + '\n');

const index = [
  '# Code map',
  '',
  '> Generated by `npm run code-map` (scripts/code-map.mjs) from the code and',
  '> migrations. Rerun it after a change; do not edit these pages by hand.',
  '',
  'One page per feature (src/features/<name>) and one per shared layer. Each',
  'page lists, for every file: what it imports and from where; what it',
  'exports, with parameters or props, their types and defaults, and the',
  'return type; every place each export is used (file and line); and the',
  'SQL functions, tables, Realtime tables and Edge Functions it calls.',
  '',
  '| Page | Files | Exports |',
  '|---|---|---|',
  ...order.map((n) => {
    const list = groups.get(n);
    return `| [${TITLES[n] ?? `Feature: ${n}`}](${n}.md) | ${list.length} | ${list.reduce((k, f) => k + f.exports.length, 0)} |`;
  }),
  `| [Database functions](database.md) | ${new Set([...sqlFunctions.values()].map((f) => f.migration)).size} migrations | ${sqlFunctions.size} |`,
  '',
];
writeFileSync(join(OUT, 'README.md'), index.join('\n'));
console.log(`code-map: ${files.size} files, ${order.length + 1} pages in ${rel(OUT)}`);
