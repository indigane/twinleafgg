# AGENTS.md

## Purpose
This file is the durable, session-to-session memory anchor for the project.

It should contain:
- A general project description.
- Project-specific refinements to agent behavior (how the agent should operate for this repo).

## Update Policy
- AGENTS.md may be updated at any time during the project.
- Prefer updating AGENTS.md when something should be remembered in future sessions.
- Keep it dense, clear, and easy to scan.

## File Layout Rules
- AGENTS.md lives at the repository root.
- Other project memory/docs files should live under `idg_mds/`.
- `AGENTS.md` and plan documents may point to other files as needed.

## Canonical Planning Location
- Current working plan: `idg_mds/PLAN.md`.
- Experiment notes / attempt log: `idg_mds/WORKLOG.md`.

## Current Project Description
This repository is the Twinleaf.gg Trading Card Game Simulator.

Core components:
- `ptcg-server`: backend/business-logic service in the upstream architecture.
- `ptcg-play`: web client.

Project objective for this fork:
- Convert the simulator so it can run entirely in-browser, including business logic execution.
- Keep implementation choices rebase-friendly so ongoing upstream sync remains low-friction.
- Only migrate functionality required for simulation runtime; backend features not needed by in-browser simulation are out of scope.

Out of scope for this project:
- Building the eventual single-player experience that will consume this browser-first simulator.

## Current Agent Refinements
- Keep instructions compact but explicit.
- Optimize for continuity across sessions.
- Treat `AGENTS.md` as stable guidance and `idg_mds/PLAN.md` as frequently changing execution state.
- Prefer changes that minimize divergence from upstream structure and interfaces to make rebases as effortless as possible.
- Use red/green TDD as the default workflow.
- Playwright is available in this environment; use it for browser-level verification when relevant.

## Local Toolchain Notes
- Host Node is currently v22, while project engines target <=18.
- Prefer Node 18 for project scripts using the root `Makefile` targets (which wrap npm via `npx -p node@18 -p npm@10`).

## Git Commit Identity Convention
- For commits set `user.name` per commit to the current model ID.
- `user.email` is configured globally.

## Git Workflow Expectations
- Primary working branch for this fork is `indigane-patch-2`.
- Commit frequently in small, coherent steps to preserve rollback points and reduce dead-end risk.
- Use git history proactively during planning/execution (especially `origin/main...HEAD`) to understand post-fork divergence and prior decisions.
- Prefer exploratory branches/commits over risky large rewrites when trying alternative migration strategies.
- Record failed approaches, pivots, and key discoveries in `idg_mds/WORKLOG.md` so future sessions can avoid repeating dead ends.
