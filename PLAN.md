# Expanse Public Clean-Room Plan

## Assigned Scope

- Repository: `expanse-public`
- Company scope: Expanse
- Public concept: unlock wasted GPU capacity through capacity optimization and a marketplace-style planning demo.

## Clean-Room Boundaries

- Build only original TypeScript code, UI text, scoring logic, and synthetic data created for this repository.
- Use no proprietary code, assets, screenshots, credentials, customer data, private infrastructure details, or marketing copy.
- Model marketplace and provider behavior with local mock integrations only.
- Do not provision compute, call real cloud APIs, bypass access controls, or imply real purchasing, allocation, legal, compliance, financial, or operational advice.
- Include a clear non-regulated demo disclaimer in the app and documentation.

## Product Demo Milestones

1. Create a runnable TypeScript web app with an original GPU capacity optimization workspace.
2. Add synthetic GPU clusters, workload queues, utilization forecasts, spot/committed pricing signals, and provider availability snapshots.
3. Implement local recommendation logic for placement, deferral, right-sizing, and marketplace offers.
4. Build a responsive UI showing cluster health, queue pressure, forecasted utilization, pricing, and recommended actions.
5. Add README setup instructions, sample data references, and clean-room disclaimer.
6. Add validation scripts or tests covering the recommendation calculations and app build.

## Validation Plan

- Install dependencies from the public package manifest.
- Run TypeScript type checking.
- Run automated tests or validation scripts for optimization logic.
- Run a production build to confirm the app is runnable.
- Confirm working tree status before commit, then commit on `main` and push to `origin main`.
