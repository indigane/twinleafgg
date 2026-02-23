# DEV_SETUP.md

## Purpose
Quick local setup notes validated in this repo for running the current server/client architecture before browser-first migration work.

## Environment Notes
- Node in this container is `v22.22.0`; project engines target Node 12-18.
- `ptcg-play` install warns on engine mismatch under Node 22 but still builds/runs.
- Keep server and client in separate terminals.

## One-Time Install
1. Install server deps:
   - `cd ptcg-server && npm install`
2. Build server package artifacts consumed by client (`dist/` + `output/`):
   - `npm run compile`
3. Install client deps after server compile so `file:../ptcg-server` resolves correctly:
   - `cd ../ptcg-play && npm install`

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

## Build Verification Commands
- Server compile: `cd ptcg-server && npm run compile`
- Client build (local config): `cd ptcg-play && npm run build:local`

## Known Baseline Warnings
- Sass division deprecation warnings in multiple `.scss` files.
- Angular bundle/style budget warnings.
- CommonJS optimization warning for `html2canvas`.

These are current baseline warnings and not blockers for browser-first migration planning.
