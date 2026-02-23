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

## Current Project Description
This repository is the Twinleaf.gg Trading Card Game Simulator.

Core components:
- `ptcg-server`: backend/business-logic service in the upstream architecture.
- `ptcg-play`: web client.

Project objective for this fork:
- Convert the simulator so it can run entirely in-browser, including business logic execution.
- Keep implementation choices rebase-friendly so ongoing upstream sync remains low-friction.

Out of scope for this project:
- Building the eventual single-player product experience that will consume this browser-first simulator.

## Current Agent Refinements
- Keep instructions compact but explicit.
- Optimize for continuity across sessions.
- Treat `AGENTS.md` as stable guidance and `idg_mds/PLAN.md` as frequently changing execution state.
- Prefer changes that minimize divergence from upstream structure and interfaces.
- Use red/green TDD (write failing test, implement, return to green) as the default workflow.

## Git Commit Identity Convention
- For commits made by an agent, set `user.name` per commit via CLI flag to the current model ID.
- Preferred commit pattern: `git -c user.name="<current-model-id>" commit -m "<message>"`.
- `user.email` is configured globally.
