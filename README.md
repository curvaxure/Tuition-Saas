# Tuition App

One Expo app (web, Android, iOS) for multi-branch tuition centres,
white-labelled per client. Start with `CLAUDE.md` and `context/`.

## Commands

| Command                           | What it does                                                     |
| --------------------------------- | ---------------------------------------------------------------- |
| `npm start`                       | Expo dev server (`CLIENT=<id>` picks the client, default `demo`) |
| `npm run web` / `npm run android` | Open on web / Android                                            |
| `npm run check`                   | Typecheck, lint, Prettier check, Jest, web export                |
| `npm run format`                  | Format everything with Prettier                                  |

## Layout

- `app/` routes only; `src/` features, components, services, lib
- `clients/<id>/` white-label config and assets; `clients/index.ts` lists them
- `context/` product, architecture, UI and workflow docs; `context/specs/` per build unit
