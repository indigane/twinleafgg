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
