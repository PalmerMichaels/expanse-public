import { demoData } from "./data.js";
import {
  applyScenario,
  calculateMetrics,
  forecastsForCluster,
  generateRecommendations,
  mockProviderSync,
  rankPlacementOptions,
  summarizeClusters,
  utilization
} from "./optimizer.js";
import type { DemoDataset, GpuCluster, OptimizationRecommendation, ProviderStatus, Workload } from "./types.js";

type Scenario = "baseline" | "surge" | "slack";

const app = document.querySelector<HTMLDivElement>("#app");
if (!app) {
  throw new Error("Missing app mount point");
}

let selectedScenario: Scenario = "baseline";

const scenarioCopy: Record<Scenario, string> = {
  baseline: "Baseline uses the synthetic capacity snapshot exactly as seeded.",
  surge: "Demand surge raises utilization, queue pressure, mock clearing prices, and interrupt risk.",
  slack: "Weekend slack lowers utilization and exposes more inventory for synthetic marketplace offers."
};

const escapeHtml = (value: string): string =>
  value.replace(/[&<>'"]/g, (char) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[char] ?? char
  );

const formatUsd = (value: number): string =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

const formatDecimalUsd = (value: number): string =>
  value.toLocaleString("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 2 });

const formatPercent = (value: number): string => `${Math.round(value * 100)}%`;

const statusClass = (status: ProviderStatus): string => {
  if (status === "green") {
    return "good";
  }
  if (status === "yellow") {
    return "warn";
  }
  return "hot";
};

const priorityClass = (priority: string): string => {
  if (priority === "urgent") {
    return "hot";
  }
  if (priority === "standard") {
    return "warn";
  }
  return "good";
};

const renderKpis = (data: DemoDataset): string => {
  const metrics = calculateMetrics(data);
  return `
    <section class="kpi-grid" aria-label="Capacity metrics">
      <article class="kpi-card">
        <span>Total GPU fleet</span>
        <strong>${metrics.totalGpus}</strong>
        <p>${metrics.allocatedGpus} allocated, ${metrics.availableGpus} currently open.</p>
      </article>
      <article class="kpi-card">
        <span>Average utilization</span>
        <strong>${formatPercent(metrics.averageUtilization)}</strong>
        <p>${metrics.strandedGpus} GPUs look stranded under the six-hour forecast.</p>
      </article>
      <article class="kpi-card">
        <span>Queue hours at risk</span>
        <strong>${metrics.queueHoursAtRisk}</strong>
        <p>Weighted GPU-hours without a clean placement window.</p>
      </article>
      <article class="kpi-card">
        <span>Modeled savings</span>
        <strong>${formatUsd(metrics.estimatedSavingsUsd)}</strong>
        <p>Compared with synthetic on-demand reference prices.</p>
      </article>
    </section>
  `;
};

const renderRecommendation = (recommendation: OptimizationRecommendation): string => `
  <article class="recommendation-card">
    <div>
      <span class="pill ${priorityClass(recommendation.priority)}">${escapeHtml(recommendation.category)}</span>
      <h3>${escapeHtml(recommendation.title)}</h3>
      <p>${escapeHtml(recommendation.rationale)}</p>
      <div class="meta-grid">
        <span class="metric-chip">${escapeHtml(recommendation.target)}</span>
        <span class="metric-chip">${formatUsd(recommendation.estimatedSavingsUsd)} modeled savings</span>
        <span class="metric-chip">${recommendation.capacityUnlockedGpuHours} GPU-hours</span>
        <span class="metric-chip">${formatPercent(recommendation.risk)} risk</span>
      </div>
      <div class="card-actions">
        ${recommendation.actions.map((action) => `<span class="mini-action">${escapeHtml(action)}</span>`).join("")}
      </div>
    </div>
    <div class="score-ring" aria-label="Recommendation score ${recommendation.score}">${recommendation.score}</div>
  </article>
`;

const renderRecommendations = (data: DemoDataset): string => {
  const recommendations = generateRecommendations(data);
  return `
    <section class="panel wide">
      <div class="panel-header">
        <div>
          <span class="panel-kicker">Optimization board</span>
          <h2>Recommended capacity moves</h2>
          <p class="panel-subtitle">Deterministic recommendations from local synthetic data, not a live broker or cloud scheduler.</p>
        </div>
        <span class="pill good">${recommendations.length} moves</span>
      </div>
      <div class="recommendation-list">
        ${recommendations.length > 0 ? recommendations.map(renderRecommendation).join("") : '<div class="empty-state">No recommendations for this scenario.</div>'}
      </div>
    </section>
  `;
};

const renderForecastStrip = (data: DemoDataset, cluster: GpuCluster): string => {
  const cells = forecastsForCluster(data, cluster.id)
    .map(
      (point) => `
        <div class="forecast-cell">
          <strong>+${point.hourOffset}h</strong>
          ${formatPercent(point.expectedUtilization)} util<br />
          ${formatPercent(point.spotDiscount)} off
        </div>
      `
    )
    .join("");
  return `<div class="forecast-strip">${cells}</div>`;
};

const renderClusters = (data: DemoDataset): string => {
  const health = new Map(summarizeClusters(data).map((entry) => [entry.clusterId, entry]));
  return `
    <section class="panel wide">
      <div class="panel-header">
        <div>
          <span class="panel-kicker">Synthetic fleet</span>
          <h2>Cluster capacity map</h2>
          <p class="panel-subtitle">Each card combines current allocation, six-hour utilization forecast, and local mock pricing.</p>
        </div>
      </div>
      <div class="cluster-list">
        ${data.clusters
          .map((cluster) => {
            const clusterHealth = health.get(cluster.id);
            const currentUtilization = utilization(cluster);
            const isHot = (clusterHealth?.peakForecastUtilization ?? currentUtilization) > 0.85;
            return `
              <article class="cluster-card">
                <div class="cluster-topline">
                  <div>
                    <h3>${escapeHtml(cluster.name)}</h3>
                    <p>${escapeHtml(cluster.provider)} ${escapeHtml(cluster.region)} · ${escapeHtml(cluster.gpuModel)}</p>
                  </div>
                  <span class="pill ${isHot ? "hot" : "good"}">${clusterHealth?.availableGpus ?? 0} open</span>
                </div>
                <div class="meter ${isHot ? "hot" : ""}" aria-label="Current utilization ${formatPercent(currentUtilization)}">
                  <span style="width: ${Math.min(Math.round(currentUtilization * 100), 100)}%"></span>
                </div>
                <div class="cluster-metrics">
                  <span class="metric-chip">${cluster.totalGpus} GPUs total</span>
                  <span class="metric-chip">${formatPercent(clusterHealth?.peakForecastUtilization ?? currentUtilization)} peak</span>
                  <span class="metric-chip">${formatDecimalUsd(clusterHealth?.clearingPrice ?? cluster.pricePerGpuHour)}/GPU-h</span>
                  <span class="metric-chip">${cluster.averageQueueMinutes}m avg queue</span>
                  <span class="metric-chip">energy ${Math.round(cluster.energyScore * 100)}</span>
                </div>
                ${renderForecastStrip(data, cluster)}
              </article>
            `;
          })
          .join("")}
      </div>
    </section>
  `;
};

const renderWorkloads = (data: DemoDataset): string => `
  <section class="panel">
    <div class="panel-header">
      <div>
        <span class="panel-kicker">Queue planner</span>
        <h2>Workload intake</h2>
        <p class="panel-subtitle">Synthetic workload requests with price, deadline, and data-gravity constraints.</p>
      </div>
    </div>
    <div class="workload-list">
      ${data.workloads
        .map((workload: Workload) => {
          const best = rankPlacementOptions(data, workload)[0];
          const bestCluster = data.clusters.find((cluster) => cluster.id === best?.clusterId);
          return `
            <article class="workload-card">
              <div class="workload-topline">
                <div>
                  <h3>${escapeHtml(workload.name)}</h3>
                  <p>${escapeHtml(workload.team)} · ${workload.gpuCount} ${escapeHtml(workload.gpuModel)} GPUs · ${workload.durationHours}h</p>
                </div>
                <span class="pill ${priorityClass(workload.priority)}">${workload.priority}</span>
              </div>
              <div class="meta-grid">
                <span class="metric-chip">start +${workload.earliestStartHour}h to +${workload.latestStartHour}h</span>
                <span class="metric-chip">max ${formatDecimalUsd(workload.maxPricePerGpuHour)}/GPU-h</span>
                <span class="metric-chip">${workload.preemptible ? "preemptible ok" : "non-preemptible"}</span>
              </div>
              <p>${
                best
                  ? `${best.feasible ? "Best fit" : "Closest fit"}: ${escapeHtml(bestCluster?.name ?? best.clusterId)} at score ${best.score}. ${best.blockers.length ? `Blockers: ${escapeHtml(best.blockers.join(", "))}.` : escapeHtml(best.reason)}.`
                  : "No compatible cluster found."
              }</p>
            </article>
          `;
        })
        .join("")}
    </div>
  </section>
`;

const renderProviders = (data: DemoDataset): string => `
  <section class="panel">
    <div class="panel-header">
      <div>
        <span class="panel-kicker">Mock integrations</span>
        <h2>Provider sync</h2>
        <p class="panel-subtitle">All provider status is loaded from local fixtures. No credentials, provisioning, or external APIs are used.</p>
      </div>
    </div>
    <div class="provider-list">
      ${mockProviderSync(data.providers)
        .map(
          (provider) => `
            <article class="provider-card">
              <div class="provider-topline">
                <div>
                  <h3>${escapeHtml(provider.provider)}</h3>
                  <p>${escapeHtml(provider.region)} · mode ${escapeHtml(provider.mode)}</p>
                </div>
                <span class="pill ${statusClass(provider.status)}">${provider.status}</span>
              </div>
              <p>${escapeHtml(provider.message)} ${escapeHtml(provider.note)}</p>
            </article>
          `
        )
        .join("")}
    </div>
  </section>
`;

const render = (): void => {
  const data = applyScenario(demoData, selectedScenario);
  const metrics = calculateMetrics(data);

  app.innerHTML = `
    <div class="shell">
      <header class="hero">
        <div class="hero-copy">
          <div class="eyebrow">Clean-room public concept</div>
          <h1>GPU Capacity Exchange Simulator</h1>
          <p>
            A TypeScript planning workspace that finds stranded GPU inventory, ranks synthetic workload placements,
            and sketches marketplace offers using original local logic.
          </p>
          <div class="disclaimer">
            Clean-room, non-regulated demo: all clusters, queues, prices, forecasts, and provider syncs are synthetic fixtures.
            This app does not call cloud APIs, provision compute, execute trades, provide financial advice, or represent delivered services.
          </div>
        </div>
        <aside class="hero-card" aria-label="Synthetic opportunity summary">
          <span class="panel-kicker">Modeled unlock</span>
          <span class="big-number">${metrics.strandedGpus}</span>
          <p>currently stranded GPUs across low-pressure synthetic pools.</p>
        </aside>
      </header>
      <section class="controls">
        <label for="scenario-select">
          Scenario
          <select id="scenario-select" aria-label="Select synthetic scenario">
            <option value="baseline" ${selectedScenario === "baseline" ? "selected" : ""}>Baseline capacity snapshot</option>
            <option value="surge" ${selectedScenario === "surge" ? "selected" : ""}>Demand surge stress test</option>
            <option value="slack" ${selectedScenario === "slack" ? "selected" : ""}>Weekend slack marketplace</option>
          </select>
        </label>
        <p class="scenario-note">${scenarioCopy[selectedScenario]}</p>
      </section>
      ${renderKpis(data)}
      <main class="workspace-grid">
        ${renderRecommendations(data)}
        ${renderProviders(data)}
        ${renderClusters(data)}
        ${renderWorkloads(data)}
      </main>
      <footer>
        Built for the Expanse public-copy clean-room scope with original UI, original scoring logic, synthetic seed data,
        and mocked integrations only.
      </footer>
    </div>
  `;

  document.querySelector<HTMLSelectElement>("#scenario-select")?.addEventListener("change", (event) => {
    const value = (event.target as HTMLSelectElement).value;
    if (value === "baseline" || value === "surge" || value === "slack") {
      selectedScenario = value;
      render();
    }
  });
};

render();
