# WORKLOG.md

## Purpose
Track experiments, failed attempts, pivots, and notable discoveries during implementation.

## Usage
- Add concise entries as work progresses.
- Prefer short, factual notes over long narratives.
- Include enough context so a future session can decide whether to retry or avoid an approach.

## Entry Template
- Date:
- Area:
- Goal:
- Attempt:
- Result:
- Decision:
- Follow-up:

## Entries
- 2026-02-23 | Setup baseline | Validated local server/client startup in this environment using SQLite backend and Angular local config. | Result: successful baseline run with known non-blocking build warnings. | Decision: proceed with browser-first planning using this baseline.
- 2026-02-23 | Transport seam | Added `GameTransport` abstraction and DI token, then switched `ApiModule`, `MainService`, and `GameService` to consume transport via token rather than hard-wiring socket transport. | Result: created a stable seam where local/browser transport can be introduced with minimal surface churn. | Decision: keep default mode on socket and iterate local transport behavior incrementally.
- 2026-02-23 | Runtime contract | Added `ptcg-server/src/browser.ts` as explicit browser-runtime export surface and included it in dist compilation. | Result: browser-focused import target now exists for future migration slices. | Decision: evolve this contract as backend-only exports are progressively separated.
- 2026-02-23 | Test tooling constraint | Attempted focused server test via `npx jasmine-ts src/browser.spec.ts`; it failed under Node 22 with a transpilation/runtime class-constructor error in set imports. | Result: server compile still succeeds, but this direct jasmine-ts path is unreliable in current Node runtime. | Decision: use compile/build verification for this slice and revisit targeted server test execution strategy later.
- 2026-02-23 | Node compatibility | Added root `Makefile` targets that run npm scripts with Node 18 + npm 10 through `npx`. | Result: repeatable compatibility path without needing global/node-manager changes. | Decision: use `make` targets as default command entrypoint for server/client scripts in this environment.
- 2026-02-23 | Test status under Node 18 wrapper | Ran `make server-compile`, `make play-build-local`, and `make server-test`. | Result: compile/build succeed, but `server-test` still fails early with `Class constructor TrainerCard cannot be invoked without 'new'` in set imports; issue is not only due to Node 22 runtime mismatch. | Decision: keep using Node 18 wrappers for scripts, and treat current server test failure as a separate existing compatibility/runtime problem to isolate in a dedicated slice.
- 2026-02-23 | nyc transform startup failure | Investigated `ENAMETOOLONG`/source-map transform warning around `archies-ace-in-the-hole.ts` after earlier filename normalization. | Result: restoring `ptcg-server/src/sets/set-primal-clash/archies-ace-in-the-hole.ts` to committed content plus switching `Makefile` `server-test` cache cleanup to `fs.rmSync(..., { recursive: true, force: true, maxRetries })` removed the immediate transform error on startup; full suite still exceeds local command timeout. | Decision: treat transform startup issue as mitigated for now and continue with targeted/faster test strategy before attempting full-suite pass.
- 2026-02-23 | No-source-change test path | Tried to eliminate test startup failures without touching upstream source files (`archies` filename/imports and accidental `exp-share.js`). | Result: switched default `make server-test` to compile-first + run compiled specs via Jasmine, with a shim copy of `src/sets/index.ts` to `output/sets/index.ts` for set catalog helpers; this avoids both the early `TrainerCard` constructor crash and the path-transform startup failure while preserving upstream source tree unchanged. | Decision: keep `make server-test-upstream` for parity checks, and use `make server-test` as the stable local test path.
- 2026-02-23 | Rebase-surface reduction in transport seam | Reduced overlap with active upstream files while preserving behavior. | Result: restored `SocketService` and all environment files to upstream versions, introduced `SocketGameTransportAdapter` to satisfy `GameTransport`, and kept transport-mode selection in `ApiModule` with a default-to-socket fallback when `transportMode` is absent. | Decision: continue browser-first work using the adapter seam to keep future rebases lower-friction.
- 2026-02-23 | Local runtime slice progression | Expanded `LocalGameTransportService` from scaffold to an in-browser runtime host using `Store` so transport messages can create and drive local game state. | Result: implemented handlers for `core:createGame`, `game:join`, `game:getStatus`, `game:action:passTurn`, and `game:action:resolvePrompt`, plus callback-based event emission (`core:createGame`, `core:gameInfo`, `game[id]:stateChange`); updated local transport spec coverage and verified `make play-build-local` succeeds. | Decision: continue Slice B by wiring/validating actual UI flow in local transport mode and then broaden action coverage incrementally.
- 2026-02-23 | Local transport activation ergonomics | Needed a low-divergence way to run browser transport mode without editing env files each rebase cycle. | Result: added transport-mode resolution in `ApiModule` with precedence `environment.transportMode` -> `?transport=` query -> `localStorage.ptcg_transport_mode` -> socket default; updated setup doc with usage. | Decision: use query/localStorage toggles for local-mode validation to keep env files upstream-aligned.
- 2026-02-23 | Local action coverage expansion | Needed `GameService` command calls to route through local mode without immediate "unsupported" failures. | Result: extended `LocalGameTransportService` to handle core gameplay action messages (`ability`, `trainerAbility`, `energyAbility`, `attack`, `stadium`, `play`, `playCard`, `reorderBench`, `reorderHand`, `retreat`, `appendLog`, `changeAvatar`, `concede`) by dispatching matching `ptcg-server` actions into local Store runtimes. | Decision: next step is behavior parity for turn ownership/prompt flows, not raw action plumbing.
