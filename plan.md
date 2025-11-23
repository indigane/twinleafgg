# Offline Single-Player Engine Integration Plan

This document describes how to run the trading card game simulation and its existing UI fully in the browser for offline, single-player matches. The goal is to reuse the current rule engine and front-end with minimal changes, while staying close enough to upstream that card/rules updates can be pulled in later without heavy merges. The approach replaces the networked client/server setup with a browser-hosted engine, lightweight adapters, and optional feature flags so online play can remain intact.

## 1) Create a browser entrypoint for the engine
- Add a browser-friendly entry module (for example, `ptcg-server/src/browser/index.ts`) that imports only the pure game logic under `ptcg-server/src/game/**`.
- Expose a factory to create a `Core` instance and register players or bots, avoiding imports of storage or server controllers.
- Re-export the TypeScript types the Angular client consumes so payload shapes stay identical.

## 2) Stub Node-only imports for browser builds
- Update bundler configuration (Angular/Webpack) to alias `fs`, `path`, `crypto`, `typeorm`, and `express` to browser-safe mocks.
- Add guards or conditional imports in any engine files that reference Node-only modules; ensure the browser entrypoint pulls only those modules.
- Confirm tree-shaking excludes server entrypoints such as `main.ts`, REST controllers, and storage setup.

## 3) Replace Socket.IO transport with an in-browser adapter
- Implement a lightweight adapter (e.g., `ptcg-play/src/app/core/local-socket.ts`) that provides `on`, `off`, and `emit` with the same event names as Socket.IO.
- Forward events to the in-worker engine via `postMessage`/`MessageChannel` or `EventTarget` if running in the same thread.
- Keep payloads identical to `SocketService` expectations so other services remain unchanged.

## 4) Host the engine inside a Web Worker
- Add a Worker script (for example, `ptcg-play/src/workers/game-engine.worker.ts`) that imports the browser entrypoint and instantiates `Core`.
- Handle messages that mirror socket events (`game:join`, `game:action`, prompts, state updates) and post serialized state back to the main thread.
- Configure the Angular build to bundle the worker (via worker tsconfig or `ng build --web-worker`).

## 5) Adapt Angular services to toggle between remote and local modes
- Extend `SocketService` to accept a transport provider; in offline mode, inject the local adapter instead of `socket.io-client`.
- Add a feature flag (environment variable) to pick local versus remote at runtime without changing call sites.
- Ensure `GameService` and prompt handlers consume the same event payloads in both modes.

## 6) Replace backend persistence calls with lightweight browser storage
- Identify REST calls used during matchmaking and deck selection (see `ApiService` usage).
- Provide offline implementations that read/write from `localStorage`, IndexedDB, or bundled JSON for user profile, decks, and match history.
- Gate these stubs behind the offline flag so the online path remains unchanged.

## 7) Package assets or redirect to CDN
- Audit client references to `/avatars` and `/scans`; replace them with packaged assets or configurable CDN base URLs.
- Add a config override for offline mode to bypass REST asset endpoints.

## 8) Testing and integration
- Build the Angular app in offline mode and confirm the Worker starts and state updates flow through the local adapter.
- Play a match versus the existing `SimpleBot` instantiated inside the Worker.
- Verify that switching back to online mode continues to use the original Socket.IO path without regressions.
