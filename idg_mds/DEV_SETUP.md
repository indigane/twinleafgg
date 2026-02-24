# DEV_SETUP.md

## Purpose
Quick local setup notes validated in this repo for running the current server/client architecture before browser-first migration work.

## Environment Notes
- Node in this container is `v22.22.0`; project engines target Node 12-18.
- `ptcg-play` install warns on engine mismatch under Node 22 but still builds/runs.
- Prefer running project commands through Node 18 wrappers (via `make`) for better compatibility.
- Keep server and client in separate terminals.

## Preferred Command Wrapper (Node 18)
- This repo includes a root `Makefile` that runs npm scripts with Node 18 + npm 10 via `npx`.
- Use these targets for repeatable local commands:
  - `make server-install`
  - `make server-compile`
  - `make server-test`
  - `make play-install`
  - `make play-build-local`
  - `make play-smoke-local`

## One-Time Install
1. Install server deps:
   - `make server-install`
2. Build server package artifacts consumed by client (`dist/` + `output/`):
   - `make server-compile`
3. Install client deps after server compile so `file:../ptcg-server` resolves correctly:
   - `make play-install`

## Run Backend (SQLite, local)
From `ptcg-server`:

```bash
STORAGE_TYPE=sqlite STORAGE_DATABASE=local-dev.sq3 secret='!secret!' SERVER_PASSWORD='' npm start
```

Expected startup signal:
- `Application started on 0.0.0.0:8080.`
- `Server listening on 0.0.0.0:8080.`

If startup fails with a SQLite foreign-key error, use a fresh database filename.

## Run Frontend (local API target)
From `ptcg-play`:

```bash
npm run start:local -- --host 0.0.0.0 --port 4200
```

Expected startup signal:
- `Angular Live Development Server is listening on 0.0.0.0:4200`

`start:local` uses `ptcg-play/src/environments/environment.local.ts` (`apiUrl: http://localhost:8080`).

## Local Browser Transport Toggle
- Default transport remains socket.
- To force in-browser local transport without editing environment files, set one of:
  - URL query: `?transport=local`
  - Local storage key: `ptcg_transport_mode=local`
- To switch back, use `?transport=socket` or set `ptcg_transport_mode=socket`.
- In local transport mode, guarded routes bootstrap a local mock session user so `/games` can open without backend login.

## Build Verification Commands
- Server compile: `make server-compile`
- Server tests: `make server-test`
- Client build (local config): `make play-build-local`
- Browser smoke (local transport): `make play-smoke-local`
  - Note: this target ensures Playwright Chromium is installed before running the smoke capture.

## Known Baseline Warnings
- Sass division deprecation warnings in multiple `.scss` files.
- Angular bundle/style budget warnings.
- CommonJS optimization warning for `html2canvas`.

These are current baseline warnings and not blockers for browser-first migration planning.
