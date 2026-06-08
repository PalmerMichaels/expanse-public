# Expanse Public Clean-Room Demo

This repository contains an original TypeScript web app for the Expanse public-copy scope: a GPU capacity optimization and marketplace planning simulator. It uses synthetic clusters, synthetic workload queues, local utilization forecasts, modeled pricing signals, and mocked provider syncs.

## Clean-Room Disclaimer

This is a non-regulated demonstration. It does not include proprietary code, private data, real cloud credentials, provider integrations, access-control bypasses, real compute provisioning, financial advice, operational advice, or claims that consulting or marketplace services have been delivered. All data, UI copy, scoring logic, provider names, prices, and recommendations are synthetic fixtures created for this repo.

## Features

- Synthetic GPU fleet map with H100, A100, L40S, and A10 pools.
- Workload queue planner that ranks placement windows by capacity, price, risk, deadline, and data gravity.
- Six-hour utilization forecasts and modeled clearing prices.
- Recommendation board for placement, deferral, right-sizing, and marketplace offer actions.
- Scenario control for baseline, demand surge, and weekend slack conditions.
- Mock provider sync panel that never calls external cloud APIs.

## Setup

1. Run `npm install`.
2. Run `npm run typecheck`.
3. Run `npm test`.
4. Run `npm run build`.
5. Run `npm run dev` and open `http://localhost:4173`.

## Project Structure

- `PLAN.md` documents the clean-room scope, milestones, and validation plan.
- `src/data.ts` contains the primary synthetic seed dataset used by the app.
- `data/synthetic-capacity-snapshot.json` provides a readable sample snapshot for reviewers.
- `src/optimizer.ts` contains deterministic placement, marketplace, and metric logic.
- `src/app.ts` renders the browser UI using compiled TypeScript modules.
- `tests/optimizer.validation.mjs` validates core recommendation behavior against the compiled app logic.

## Validation Commands

- `npm run typecheck` verifies TypeScript types.
- `npm test` builds the app and runs Node validation tests.
- `npm run build` creates the static app in `dist/`.

## Mock Integration Boundary

Provider snapshots are local fixtures with `mode: "mock"`. The app does not request credentials, contact cloud APIs, provision GPUs, place orders, or perform real marketplace transactions.
