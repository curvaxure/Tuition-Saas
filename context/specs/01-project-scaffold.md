# Unit 01: Project scaffold

## Goal

An empty but correctly shaped app: Expo (latest stable SDK) with
TypeScript strict and Expo Router, NativeWind with the design tokens from
`ui-context.md`, lint/format/test tooling, `npm run check`, the folder
layout from `architecture.md`, empty route groups per role, and the
white-label config (`clients/<id>/config.ts`) read by `app.config.ts`.
Runs on web and Android.

## Design

- Start from the official `create-expo-app` default template, reset with
  its `reset-project` script. Routes live in root `app/` (not `src/app`).
- Config and tooling files come from generators where one exists:
  `npx expo customize` (babel, metro), `npx tailwindcss init`,
  `npx expo lint` (ESLint flat config).
- Tokens: CSS variables in `global.css` (light values from
  `ui-context.md`), exposed as Tailwind colours with the token names
  (`bg-base`, `bg-surface`, `text-primary`, `border-default` ...).
  Radius and spacing scales restricted to the documented values.
- White-label: `clients/<id>/config.ts` exports a `ClientConfig`
  (name, slug, scheme, bundle ids, accent colours, support contact,
  `features`). `app.config.ts` picks the client from the `CLIENT` env var
  (default `demo`) and puts `clientId`, `accent` and `features` in
  `extra`. The root layout applies the client's `--accent-*` values with
  NativeWind `vars()`.
- `useFeature(name)` reads `features` from `expo-constants`.
- Route groups `(auth)`, `(student)`, `(teacher)`, `(staff)` each have a
  `_layout.tsx` and one placeholder screen. Placeholder text comes from
  `locales/en.json` (read directly; i18next arrives in Unit 04).
- Web output: single-page app (`web.output: "single"`) for Cloudflare
  Pages, since every screen is behind sign-in.

## Implementation

1. Template + reset; move `src/app` to `app/`.
2. Install with `npx expo install` (latest stable, SDK-compatible):
   nativewind v4 (npm `latest` is 4.x; v5 is still RC), tailwindcss 3.x,
   jest-expo, jest, @testing-library/react-native, prettier,
   prettier-plugin-tailwindcss, eslint-config-prettier.
3. Configs: babel (nativewind preset), metro (`withNativeWind`), tailwind
   tokens, `global.css`, `nativewind-env.d.ts`, Prettier, ESLint with
   prettier, Jest (`jest-expo` preset).
4. Folders with `.gitkeep`: `src/features`, `src/components/ui`,
   `src/services`, `src/lib`, `src/stores`, `src/types`, `supabase`,
   `scripts`, `e2e`. (Removed 2026-12-09 at the owner's request: empty
   placeholder folders and the template's Expo `LICENSE` were clutter.
   Each folder is created by the unit that first puts code in it; the
   planned layout stays in `architecture.md`.)
5. `clients/_template/`, `clients/demo/`, `src/lib/clientConfig.ts`
   (type + reader), `src/lib/useFeature.ts`, unit tests.
6. `npm run check` = typecheck + lint + jest + web export.
7. Pin exact versions in `package.json`; record them in
   `progress-tracker.md`.

## Dependencies

None in the app beyond the template and the list in step 2.
GitHub repo (owner task) is not needed to start; the local git repo is
created by the template.

## Verify when done

- [x] `npm run check` passes (typecheck, lint, Prettier, 5 Jest tests,
      web export), no warnings.
- [x] `npx expo config` shows the demo client's name, ids and features.
- [x] `CLIENT=_template` and unknown ids are rejected with a clear error.
- [~] Web export: builds and serves (HTTP 200); exported CSS contains the
      tokens (`bg-accent` → `var(--accent-primary)` = `#ffda08`). Not
      looked at in a browser (browser extension was not connected).
- [x] Android: verified 2026-12-09 on emulator `Tuition_API_36`
      (Android 36.1, Google Play x86_64) in Expo Go 58.0.6: bundles
      (1,790 modules), redirects to the sign-in placeholder, token colours
      and the client accent (yellow) render. One console warning,
      "ImageBackground is deprecated", comes from Expo Go, not app code.
- [x] No hex colours in `app/` or `src/`.
- [x] `progress-tracker.md` updated with pinned versions.

## Findings and decisions made while building (2026-12-09)

1. **Versions.** Owner asked for the latest stable packages. The
   template brought Expo SDK 58.1.2, React Native 0.88.2, React 19.3.0,
   TypeScript 6.0.3. NativeWind npm `latest` is 4.2.7 (v5 is only an RC),
   so v4 with Tailwind 3.4.19, per the rule in `architecture.md`.
   `npx expo install --check` expects react-native 0.88.1; the official
   template ships 0.88.2 (newer patch). Kept 0.88.2; revisit if a native
   build misbehaves.
2. **Routes in root `app/`.** The SDK 58 template puts routes in
   `src/app`; moved to `app/` to match `architecture.md`.
3. **Loading client configs in `app.config.ts`.** Expo's config loader
   only transpiles `app.config.ts` itself. A dynamic
   `require('./clients/<id>/config')` and an extensionless import both
   fail with "Cannot find module". What works: explicit `.ts` imports,
   which Node 26 loads with its built-in type stripping. So:
   - `clients/index.ts` is a static registry of buildable clients
     (`demo` for now); adding a client means one line there (the Unit 25
     script will do it).
   - Imports inside `clients/` use explicit `.ts` extensions and
     `import type` for types (type stripping cannot handle anything else;
     no enums or namespaces in `clients/`).
   - `clients/package.json` has `"type": "module"` to stop Node's
     "reparsing as ES module" warning.
   - `tsconfig.json` sets `allowImportingTsExtensions`.
4. **TypeScript 6** no longer picks up every installed `@types` package
   by default; `tsconfig.json` lists `"types": ["jest", "node"]` and
   `@types/node` is a direct dev dependency.
5. **Route map conflict (open question).** The route map in
   `ui-context.md` gives `(student)`, `(teacher)` and `(staff)` each an
   `index.tsx`, and repeats `timetable`, `lecture/[id]` and `profile` in
   several groups. Groups do not change the URL, so these all resolve to
   the same path (`/`, `/timetable` ...). The web export does not fail
   (tested), but Expo Router silently picks one screen for that URL, so a
   teacher reloading `/timetable` on the web could land on the student
   screen. Placeholders therefore use `/student`, `/teacher`, `/staff`
   for now. Recommendation in `progress-tracker.md` Open Questions.
6. **Token class names.** Tailwind colour keys are set per utility
   (`backgroundColor`, `textColor`, `borderColor`) instead of one shared
   `colors` map, so `text-primary` (colour) never clashes with font-size
   names and unused combinations (e.g. `bg-muted`) do not exist. Default
   Tailwind palette, spacing and radius are replaced, not extended, so
   only token values can be used.
8. **Android emulator.** The SDK had a system image but no virtual
   device and no `cmdline-tools` (`avdmanager`). An AVD was created by
   writing `~/.android/avd/Tuition_API_36.ini` and its `config.ini`
   (Pixel-size 1080×2400, 4 GB RAM, WHPX acceleration). Start it with
   `emulator -avd Tuition_API_36`, then `npx expo start --android`.
7. **Template leftovers kept.** The template's own dependencies
   (`@expo/ui`, `expo-glass-effect`, `expo-symbols`, `expo-device`,
   `expo-web-browser`, `expo-image` ...) are kept for now; unused ones
   can be removed in Unit 24's hardening pass.

