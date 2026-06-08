import assert from "node:assert/strict";
import test from "node:test";

import { demoData } from "../dist/assets/data.js";
import {
  applyScenario,
  calculateMetrics,
  generateRecommendations,
  mockProviderSync,
  rankPlacementOptions
} from "../dist/assets/optimizer.js";

test("baseline metrics expose stranded synthetic GPU capacity", () => {
  const metrics = calculateMetrics(demoData);

  assert.equal(metrics.totalGpus, 440);
  assert.ok(metrics.availableGpus > 100, "expected open synthetic capacity");
  assert.ok(metrics.strandedGpus >= 80, "expected low-utilization pools to be marked stranded");
  assert.equal(metrics.mockProviderCount, demoData.providers.length);
});

test("recommendations include placements and marketplace offers", () => {
  const recommendations = generateRecommendations(demoData);
  const categories = new Set(recommendations.map((recommendation) => recommendation.category));

  assert.ok(recommendations.length >= demoData.workloads.length);
  assert.ok(categories.has("placement"), "expected at least one placement recommendation");
  assert.ok(categories.has("marketplace-offer"), "expected at least one marketplace offer");
  assert.ok(recommendations.every((recommendation) => recommendation.score >= 0 && recommendation.score <= 100));
});

test("placement ranking respects GPU model, price, and feasibility constraints", () => {
  const h100Workload = demoData.workloads.find((workload) => workload.id === "wl-finetune");
  assert.ok(h100Workload);

  const options = rankPlacementOptions(demoData, h100Workload);
  const best = options[0];

  assert.ok(best.feasible, "expected a feasible H100 placement");
  assert.equal(best.clusterId, "prairie-lab");
  assert.ok(best.estimatedCostUsd <= h100Workload.maxPricePerGpuHour * h100Workload.gpuCount * h100Workload.durationHours);
});

test("surge scenario increases queue risk compared with slack", () => {
  const surge = calculateMetrics(applyScenario(demoData, "surge"));
  const slack = calculateMetrics(applyScenario(demoData, "slack"));

  assert.ok(surge.averageUtilization > slack.averageUtilization);
  assert.ok(surge.queueHoursAtRisk >= slack.queueHoursAtRisk);
});

test("provider sync remains mocked and local", () => {
  const providerSync = mockProviderSync(demoData.providers);

  assert.equal(providerSync.length, demoData.providers.length);
  assert.ok(providerSync.every((provider) => provider.mode === "mock"));
  assert.ok(providerSync.every((provider) => provider.message.includes("fixture")));
});
