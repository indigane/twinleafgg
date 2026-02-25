# WORKLOG.md

## Purpose
Track experiments, failed attempts, pivots, and notable discoveries during implementation.

## Archives
- `archive/WORKLOG-2026-02-23-25-phases-A-B-I-P-H.md` - Initial implementation (Slices A-B, Phases I/P/H)

## Debug Scripts

| Script | Purpose | Prerequisites |
|--------|---------|---------------|
| `explore-game-flow.cjs` | E2E test: starts local game, handles prompts, plays turns | Dev server at :4200, Playwright |
| `test-deck.cjs` | Tests CardManager population and deck validation | ptcg-server compiled |
| `test-store.cjs` | Tests Store/AddPlayerAction state transitions | ptcg-server compiled |

Run with `node idg_mds/<script>.cjs` from repo root.

## Key Discoveries

### Node Compatibility
- Upstream requires Node ≤18.19.1; Node 22 causes ES6 class inheritance errors in card sets
- Use `npx -y -p node@18 -p npm@10` wrapper (root Makefile targets handle this)

### Card System
- Card `fullName` format: `"Name SET"` without numbers (e.g., `"Magnemite SVI"`)
- Numbers like `"Pikachu SVI 25"` are invalid
- CardManager must be initialized with explicit set imports before game creation
- `state.cardNames` must be a dense array (IDs 0, 1, 2...) to survive JSON roundtrip

### Local Runtime
- Arbiter prompts (CoinFlipPrompt, ShuffleDeckPrompt) must be auto-resolved; server does this implicitly
- Bot needs `runBotUntilStable()` loop after state changes to handle multi-prompt sequences
- Local mode bypasses auth/session via mock session seed in route guard

### Angular/Serving
- SPA routing requires fallback to index.html for non-file paths
- `<base href>` must match serve path (sed patch in `make outer-build`)
- Embedded mode detected via `window.self !== window.top` or `?mode=embedded`

### Testing
- Server tests use Jasmine: `make server-test`
- Angular tests need: `CHROME_BIN=/path/to/chrome npx ng test --browsers=ChromeHeadlessNoSandbox`
- Playwright available for E2E browser verification

## Key Pivots

1. **Transport abstraction over socket modification** - Instead of modifying SocketService, created GameTransport interface with adapters. Keeps upstream files unchanged.

2. **Explicit card set imports over dynamic discovery** - `getLocalRuntimeCards()` scanning was unreliable; switched to explicit imports in `local-cards-bootstrap.ts`.

3. **Integration API before hardening** - Reordered plan to prioritize postMessage contract (Phase I) over parity hardening, matching actual use case priority.

4. **Iframe over same-page embedding** - Chose iframe model for clean memory isolation and framework-agnostic integration.

## Entries

### 2026-02-25: Fixed attack click bug in local mode

**Problem**: Clicking attacks in the card info popup did nothing - no attack executed, no error shown.

**Root cause**: Two issues in `local-game-transport.service.ts`:
1. RxJS 6 vs 7 syntax incompatibility: `throwError(() => error)` emits the factory function itself in RxJS 6, not the error
2. `GameError` objects from ptcg-server have a `message` property but aren't `Error` instances - the old code's `String(error)` produced `"[object Object]"`

**Fix**: 
- Changed to RxJS 6 syntax: `throwError(error)` directly
- Added explicit handling for objects with `message` property: `throwError(new Error((error as {message: string}).message))`

**Commit**: d6ac38d3

(New entries below)
