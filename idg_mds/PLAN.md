# PLAN.md

## Purpose
This file tracks the current execution plan. It should contain as much or as little detail as needed for the active phase of work.

## Update Policy
- Update this file frequently as priorities or steps change.
- Keep it practical and current rather than comprehensive history.
- Use AGENTS.md for durable guidance; use PLAN.md for active direction.

## Current Plan
1. Capture durable project framing in `AGENTS.md`. (Done)
2. Validate local dev setup for current architecture (server + client) and record reproducible commands. (Done)
3. Define browser-first target architecture with clear runtime boundaries. (In Progress - transport seam + runtime contract scaffold landed)
4. Execute migration in rebase-friendly slices that preserve upstream structure where possible. (In Progress)
5. Implement and verify migration slices with red/green TDD by behavior area. (Pending)
6. Keep de-scoping discipline: do not migrate backend features not required for simulation runtime. (Ongoing)
7. Refine this plan continuously based on implementation feedback. (Ongoing)

## Current Slice Status
- Slice A (runtime import surface + seam): In Progress
  - `GameTransport` abstraction added in `ptcg-play` with DI token and local transport scaffold.
  - `ApiModule`, `MainService`, and `GameService` now consume transport through abstraction.
  - `ptcg-server/src/browser.ts` added and included in dist build config.
- Slice B (single local game loop in-browser): In Progress
  - `LocalGameTransportService` now hosts an in-browser runtime using `Store` with local handlers for `core:createGame`, `game:join`, `game:getStatus`, `game:action:passTurn`, and `game:action:resolvePrompt`.
  - Runtime now emits `core:createGame`/`core:gameInfo` and `game[<id>]:stateChange` events through the transport callback channel.
  - Added direct local handlers for common game actions (`ability`/`trainerAbility`/`energyAbility`/`attack`/`stadium`/`playCard`/`reorder*`/`retreat`/`appendLog`/`changeAvatar`/`concede`) to reduce socket-only assumptions in UI flows.
  - Added runtime lifecycle parity (`game:leave`, `game:rejoin`, FINISHED -> `core:deleteGame`) and local `playerStats`/`timerUpdate` payloads.
  - Added initial local undo/rejoin support (`game:canUndo`, `game:action:undo`, `rejoinSuccess$`) using serializer-backed state history.
  - Added initial in-browser bot driving loop via `SimpleTacticsAi` so local runtime can auto-dispatch opponent actions without Node/socket backend.
  - Added local-mode game creation fallback in `GamesComponent` to bypass deck API dependencies and use a built-in starter deck when transport mode is local.
  - Added local-mode route/session bootstrap in guard path so gameplay routes can open without backend login endpoints.
  - Added app-level local-mode gating to skip socket enable/reconnect/refresh-token loops while running browser-only transport mode.
- Slice C (prompt resolution parity): Pending

## Current Baseline Findings
- `ptcg-play` depends on `ptcg-server` via `file:../ptcg-server`; server compile must happen before (or be followed by) client install.
- Local backend can run with SQLite via inline env vars; fresh DB filename avoids FK startup issues.
- Local frontend runs with `start:local` and targets `http://localhost:8080`.
- Node 18 compatibility wrappers are now available via root `Makefile` targets and should be preferred for project scripts.
- Current `ptcg-server` test runner still fails early (TrainerCard constructor runtime error) even via Node 18 wrapper; track separately from browser-first transport work.
- Current baseline includes Sass/budget warnings; builds are still usable for migration work.

## Browser-First Conversion Plan (Initial)
1. Boundary mapping (types + runtime paths)
   - Enumerate which `ptcg-server` exports are simulation-runtime critical vs backend-only.
   - Lock an explicit "in-browser runtime contract" (game core + actions + serialization + card/format metadata).
2. Shared runtime extraction (minimal divergence)
   - Introduce a stable boundary module inside `ptcg-server` for browser-safe runtime pieces.
   - Keep existing server entrypoints intact; avoid broad file moves to reduce rebase conflict risk.
3. Transport abstraction in `ptcg-play`
   - Add an application-level transport interface for game commands/events.
   - Keep existing socket transport as one implementation; add in-browser transport as a second implementation.
4. In-browser engine host
   - Instantiate and drive core game logic in-browser through the new transport contract.
   - Start with single active game flow; defer non-essential multiplayer/network concerns.
5. Backend dependency de-scope
   - Replace or stub server-only concerns (auth, persistent storage, ranking, messages, avatars upload, etc.) where not needed for simulation runtime.
   - Keep these de-scopes explicit and reversible.
6. Integration hardening
   - Validate parity of prompts/actions/state transitions between socket-backed and browser-backed modes.
   - Add guardrails around performance, memory, and deterministic replay/state serialization behavior.

## Red/Green TDD Slices (First Set)
- Slice A: browser-safe runtime import surface compiles and loads in `ptcg-play`.
- Slice B: single game creation + join + first-turn action loop executes in-browser.
- Slice C: prompt resolution path (prompt encode/decode/validate) matches existing behavior.
- Slice D: state serialization roundtrip parity check for representative game states.
- Slice E: reconnect-like resume behavior in-browser session state (without server).
- Slice F: explicit tests proving non-runtime backend features are not required for simulation path.

## Related Files
- Durable project memory: `AGENTS.md`
- Working planning state: `idg_mds/PLAN.md`
- Local setup notes: `idg_mds/DEV_SETUP.md`
- Experiment and failure log: `idg_mds/WORKLOG.md`
