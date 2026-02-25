# PLAN.md

## Purpose
This file tracks the current execution plan. It should contain as much or as little detail as needed for the active phase of work.

## Update Policy
- Update this file frequently as priorities or steps change.
- Keep it practical and current rather than comprehensive history.
- Use AGENTS.md for durable guidance; use PLAN.md for active direction.

## Target Use Case
**Embeddable in-browser TCG simulator for single-player experiences.**

Example: An RPG game where deck-building happens in the outer project, and pre-defined matches against bot opponents are played in the simulator. The outer project:
1. Calls "start match" with player deck + bot deck configuration
2. Simulator runs the match (control transfers to iframe)
3. Match ends, simulator reports win/loss result
4. Control returns to outer project

Key requirements:
- Framework-agnostic integration (vanilla JS, postMessage API)
- Iframe embedding for clean isolation and memory management
- Card catalog exposed for outer project deck-building UI
- Deck validation info exposed (outer project decides policy)
- Configurable match setup (decks, settings, bot AI)
- Win/loss result on match end (extensible for richer data later)

## Current Plan
1. ~~Capture durable project framing in `AGENTS.md`.~~ (Done)
2. ~~Validate local dev setup for current architecture.~~ (Done)
3. ~~Define browser-first target architecture with runtime boundaries.~~ (Done)
4. ~~Execute Slice A: runtime import surface + transport seam.~~ (Done)
5. ~~Execute Slice B: single local game loop in-browser.~~ (Done)
6. ~~Execute Phase I: Integration API.~~ (Done)
7. ~~Execute Phase P: Iframe packaging.~~ (Done)
8. ~~Execute Phase H: Hardening passes.~~ (Done - 74 tests)
9. ~~Create sample outer project demonstrating integration.~~ (Done)
10. Keep de-scoping discipline: do not migrate backend features not required for simulation runtime. (Ongoing)

## Post-Rebase Verification

Run `./scripts/verify-after-rebase.sh` after rebasing against upstream to detect:
1. TypeScript compilation errors (interface changes)
2. GameTransport interface drift (SocketService has new methods)
3. Local transport contract violations (response shape changes)
4. Build failures

The script provides defense-in-depth against semantic drift that wouldn't cause merge conflicts but could break runtime behavior.

## Completed Slices

### Slice A (Runtime Import Surface) ✓
- `GameTransport` abstraction with DI token in `ptcg-play`
- `ptcg-server/src/browser.ts` browser-runtime export surface
- Socket adapter implementing transport interface

### Slice B (Single Local Game Loop) ✓
- `LocalGameTransportService` hosting in-browser runtime using `Store`
- All game action handlers (ability, attack, playCard, retreat, etc.)
- Runtime lifecycle (leave, rejoin, undo, FINISHED cleanup)
- Bot AI integration via `SimpleTacticsAi`
- Local-mode session/auth bootstrap bypassing backend
- UI components aligned to transport abstraction
- CardManager initialization with specific card set imports
- Arbiter prompt resolution (CoinFlipPrompt, ShuffleDeckPrompt)
- Full game flow verified working (Turn 1 → Turn 2 bot attacks → Turn 3)

## Phase I: Integration API (Complete) ✓

Goal: Define and implement the postMessage contract for outer project integration.

### Slice I-1: PostMessage Contract Definition ✓
- Defined message types: `startMatch`, `matchEnded`, `getCardCatalog`, `validateDeck`
- Defined response/event types and payload shapes
- Documented contract in `idg_mds/INTEGRATION.md`

### Slice I-2: Card Catalog API ✓
- `CardCatalogService` exposes cards with metadata (name, type, set, attacks, abilities)
- Set information (code, name, card count)
- Query interface: getCards (with filters), getSets, getCard by fullName
- Deck validation: `validateDeck` returns issues (doesn't block)

### Slice I-3: Match Configuration ✓
- `IntegrationBridgeService.handleStartMatch` accepts:
  - Player deck specification (card fullNames)
  - Bot deck specification
  - Match settings (format, time limits, bot difficulty)

### Slice I-4: Match Lifecycle ✓
- `ready` message on initialization
- `matchStarted` when game begins
- `matchEnded` with result (win/loss/draw + reason)
- `matchError` for crashes/invalid states

Key integration files:
- `ptcg-play/src/app/api/local/integration/integration-types.ts`
- `ptcg-play/src/app/api/local/integration/card-catalog.service.ts`
- `ptcg-play/src/app/api/local/integration/integration-bridge.service.ts`
- `ptcg-play/src/app/api/local/integration/index.ts`

## Phase P: Iframe Packaging (Complete) ✓

Goal: Create standalone simulator entry point optimized for iframe embedding.

### Slice P-1: Standalone Entry Point ✓
- Added `isEmbeddedMode()` detection in `transport-mode.ts`
- Created `/embed` route with lazy-loaded `EmbeddedModule`
- `EmbeddedComponent` initializes `IntegrationBridgeService` and shows waiting state
- `AppComponent` hides toolbar and redirects to /embed in embedded mode
- Simulator sends `ready` on load, waits for `startMatch` to begin match

### Slice P-2: Integration Documentation ✓
- Updated `INTEGRATION.md` with embedding instructions
- Created `idg_mds/integration-test.html` for manual testing
- Example code shows postMessage flow for card catalog, deck validation, match lifecycle

Key files:
- `ptcg-play/src/app/embedded/embedded.component.ts` - Embedded mode entry component
- `ptcg-play/src/app/embedded/embedded.module.ts` - Lazy-loaded module
- `ptcg-play/src/app/api/transport-mode.ts` - `isEmbeddedMode()` detection
- `idg_mds/integration-test.html` - Integration test page

## Phase H: Hardening (Complete) ✓

Goal: Improve robustness and parity after core integration is functional.

**Test summary**: 74 total hardening tests
- H-1: 20 prompt roundtrip tests
- H-2: 16 state serialization tests
- H-4: 38 backend independence tests

### Slice H-1: Prompt Resolution Parity ✓
- Verify all prompt types encode/decode/validate correctly
- Contract tests for prompt serialization
- Created `prompt-roundtrip.spec.ts` with 20 passing tests
- Covers: ChooseCardsPrompt, ChoosePokemonPrompt, ChooseEnergyPrompt, ConfirmPrompt,
  ChooseAttackPrompt, MoveDamagePrompt, PutDamagePrompt, SelectPrompt, OrderCardsPrompt

### Slice H-2: State Serialization Parity ✓
- Roundtrip parity checks for representative game states
- Regression tests for state restore
- Created `state-roundtrip.spec.ts` with 16 passing tests
- Covers: basic state, damage, energy attachments, bench Pokémon, game phases,
  winner state, turn counter, special conditions, hand/discard/prizes, diff serialization,
  card ID preservation, cardNames array preservation, player tracking properties
- Key discovery: state.cardNames must be a dense array (IDs 0, 1, 2...) to survive JSON roundtrip

### Slice H-3: Session Persistence (Lower Priority)
- May be unnecessary if iframe model = restart match on issues
- Evaluate need based on real usage patterns

### Slice H-4: Backend Independence Verification ✓
- Explicit tests proving non-runtime backend features not required
- Documentation of what's excluded and why
- Created `browser-independence.spec.ts` with 38 passing tests
- Static analysis: verifies browser.ts, game/index.ts, simple-bot, serializer, store don't import from backend/ or storage/
- Exclusion verification: confirms game/core/core.ts, ranking-calculator, match-recorder, messager, bot-manager, bot-client, tasks/, client/ are NOT exported
- Runtime tests: Store, CardManager, StateSerializer, SimpleTacticsAi all instantiable without backend deps
- Note: Card set loading tests skipped due to Node 22 ES6 class inheritance issues (verified working by E2E Playwright tests)

### Slice H-5: Rebaseability Guardrails ✓
- Reduce silent runtime breakage risks when rebasing against upstream
- Approach: Minimal additions, rely on existing TypeScript type system
- What we kept:
  1. **local-game-transport.service.spec.ts**: 11 focused contract tests covering message handling, response shapes, and event emission
  2. **scripts/verify-after-rebase.sh**: Simple 27-line script that runs build + tests
  3. **karma.conf.js**: Added ChromeHeadlessNoSandbox launcher for CI environments
- What we removed (over-engineered):
  - Deleted `game-transport.sync-check.ts` - TypeScript already catches interface mismatches
  - Reverted `transport-lifecycle.service.ts` extraction - moving code isn't simplifying

Key file:
- `scripts/verify-after-rebase.sh` - Post-rebase verification script

## Sample Outer Project (Complete) ✓

Goal: Demonstrate end-to-end integration with a sample vanilla JS app.

### Implementation
- Created `idg_outer/` directory with:
  - `index.html` - Deck selection UI with three starter decks
  - `app.js` - postMessage communication with simulator iframe
  - `serve.py` - Python server with SPA routing support
  - `README.md` - Usage documentation
- Added Makefile targets:
  - `make outer-build` - Build simulator and copy to `idg_outer/simulator/`
  - `make outer-serve` - Serve outer project at http://localhost:8080

### Flow
1. User selects a starter deck (Lightning/Fire/Water)
2. Click "Battle" loads simulator in iframe
3. Simulator auto-detects embedded mode, waits for `startMatch` message
4. Outer app sends `startMatch` with player deck and bot deck
5. Match plays out in simulator
6. On match end, simulator sends `matchEnded` with result
7. Outer app shows win/loss/draw result page

### Verification
Screenshots captured:
- `idg_outer/screenshot-outer-app.png` - Deck selection UI
- `idg_outer/simulator.png` - Simulator in embedded mode

## Baseline Notes
- `ptcg-play` depends on `ptcg-server` via `file:../ptcg-server`; server compile must happen before client install.
- Node 18 compatibility wrappers available via root `Makefile` targets.
- Local frontend runs with `start:local` targeting `http://localhost:8080`.

## Related Files
- Durable project memory: `AGENTS.md`
- Working planning state: `idg_mds/PLAN.md`
- Integration contract: `idg_mds/INTEGRATION.md` (to be created)
- Local setup notes: `idg_mds/DEV_SETUP.md`
- Experiment and failure log: `idg_mds/WORKLOG.md`

## Key Implementation Files
- Local transport: `ptcg-play/src/app/api/local/local-game-transport.service.ts`
- Card bootstrap: `ptcg-play/src/app/api/local/local-cards-bootstrap.ts`
- Match flow: `ptcg-play/src/app/api/local/local-match-flow.service.ts`
- Transport abstraction: `ptcg-play/src/app/api/game-transport.ts`
- Server browser exports: `ptcg-server/src/browser.ts`
