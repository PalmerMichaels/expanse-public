import type {
  CapacityMetrics,
  ClusterHealth,
  DemoDataset,
  ForecastPoint,
  GpuCluster,
  OptimizationRecommendation,
  PlacementOption,
  PricingSignal,
  Priority,
  ProviderSnapshot,
  Workload
} from "./types.js";

const priorityWeight: Record<Priority, number> = {
  urgent: 1.25,
  standard: 1,
  flex: 0.78
};

const clamp = (value: number, min: number, max: number): number => Math.min(Math.max(value, min), max);
const round = (value: number, digits = 0): number => Number(value.toFixed(digits));

export const availableGpus = (cluster: GpuCluster): number =>
  Math.max(cluster.totalGpus - cluster.allocatedGpus - cluster.reservedGpus, 0);

export const utilization = (cluster: GpuCluster): number =>
  cluster.totalGpus === 0 ? 0 : cluster.allocatedGpus / cluster.totalGpus;

export const forecastsForCluster = (data: DemoDataset, clusterId: string): ForecastPoint[] =>
  data.forecasts.filter((point) => point.clusterId === clusterId).sort((a, b) => a.hourOffset - b.hourOffset);

export const priceForCluster = (data: DemoDataset, cluster: GpuCluster): PricingSignal => {
  const signal = data.pricing.find(
    (entry) =>
      entry.provider === cluster.provider && entry.region === cluster.region && entry.gpuModel === cluster.gpuModel
  );

  return (
    signal ?? {
      provider: cluster.provider,
      region: cluster.region,
      gpuModel: cluster.gpuModel,
      onDemandPrice: cluster.pricePerGpuHour,
      committedFloorPrice: cluster.pricePerGpuHour,
      marketplaceClearingPrice: cluster.pricePerGpuHour
    }
  );
};

export const summarizeClusters = (data: DemoDataset): ClusterHealth[] =>
  data.clusters.map((cluster) => {
    const forecast = forecastsForCluster(data, cluster.id);
    const averageForecastUtilization =
      forecast.length === 0
        ? utilization(cluster)
        : forecast.reduce((total, point) => total + point.expectedUtilization, 0) / forecast.length;
    const peakForecastUtilization = Math.max(utilization(cluster), ...forecast.map((point) => point.expectedUtilization));
    const idleGpuHours = forecast.reduce(
      (total, point) => total + Math.max(cluster.totalGpus * (1 - point.expectedUtilization) - cluster.reservedGpus, 0),
      0
    );
    const queuePressure = cluster.queueBacklogGpuHours * (cluster.averageQueueMinutes / 60);

    return {
      clusterId: cluster.id,
      availableGpus: availableGpus(cluster),
      averageForecastUtilization: round(averageForecastUtilization, 3),
      peakForecastUtilization: round(peakForecastUtilization, 3),
      idleGpuHours: round(idleGpuHours, 1),
      queuePressure: round(queuePressure, 1),
      clearingPrice: priceForCluster(data, cluster).marketplaceClearingPrice
    };
  });

const firstFeasibleHour = (cluster: GpuCluster, workload: Workload, forecast: ForecastPoint[]): number | null => {
  const nowCapacity = availableGpus(cluster);
  if (nowCapacity >= workload.gpuCount && workload.earliestStartHour <= 1) {
    return 1;
  }

  const matchingPoint = forecast.find((point) => {
    if (point.hourOffset < workload.earliestStartHour || point.hourOffset > workload.latestStartHour) {
      return false;
    }

    const expectedAvailable = Math.floor(cluster.totalGpus * (1 - point.expectedUtilization) - cluster.reservedGpus);
    return expectedAvailable >= workload.gpuCount;
  });

  return matchingPoint?.hourOffset ?? null;
};

export const rankPlacementOptions = (data: DemoDataset, workload: Workload): PlacementOption[] =>
  data.clusters
    .filter((cluster) => cluster.gpuModel === workload.gpuModel)
    .map((cluster) => {
      const forecast = forecastsForCluster(data, cluster.id);
      const pricing = priceForCluster(data, cluster);
      const startHour = firstFeasibleHour(cluster, workload, forecast);
      const peakRisk = Math.max(...forecast.map((point) => point.interruptionRisk), 0);
      const averageForecast =
        forecast.length === 0
          ? utilization(cluster)
          : forecast.reduce((total, point) => total + point.expectedUtilization, 0) / forecast.length;
      const clearingPrice = pricing.marketplaceClearingPrice;
      const blockers: string[] = [];

      if (startHour === null) {
        blockers.push("insufficient capacity inside requested start window");
      }
      if (clearingPrice > workload.maxPricePerGpuHour) {
        blockers.push("clearing price above workload limit");
      }
      if (!workload.preemptible && peakRisk > 0.2) {
        blockers.push("interrupt risk too high for non-preemptible job");
      }

      const localityBonus = cluster.region === workload.dataGravityRegion ? 12 : -5 - cluster.egressCostPerGb * 30;
      const queuePenalty = clamp(cluster.averageQueueMinutes / 6, 0, 18);
      const riskPenalty = peakRisk * (workload.preemptible ? 20 : 55);
      const priceRatio = clearingPrice / Math.max(workload.maxPricePerGpuHour, 0.01);
      const energyBonus = cluster.energyScore * 8;
      const urgencyBonus = priorityWeight[workload.priority] * 8;
      const startPenalty = startHour === null ? 24 : Math.max(startHour - workload.earliestStartHour, 0) * 4;
      const score = clamp(92 - priceRatio * 20 - queuePenalty - riskPenalty - startPenalty + localityBonus + energyBonus + urgencyBonus, 0, 100);
      const estimatedCostUsd = clearingPrice * workload.gpuCount * workload.durationHours;
      const savingsVsOnDemandUsd = Math.max(
        (pricing.onDemandPrice - clearingPrice) * workload.gpuCount * workload.durationHours,
        0
      );

      return {
        workloadId: workload.id,
        clusterId: cluster.id,
        feasible: blockers.length === 0,
        score: round(score, 1),
        estimatedCostUsd: round(estimatedCostUsd, 2),
        savingsVsOnDemandUsd: round(savingsVsOnDemandUsd, 2),
        startHour: startHour ?? workload.latestStartHour,
        risk: round(peakRisk, 3),
        reason:
          cluster.region === workload.dataGravityRegion
            ? "same-region data gravity and compatible GPU model"
            : "compatible GPU model with egress-aware placement penalty",
        blockers
      };
    })
    .sort((a, b) => Number(b.feasible) - Number(a.feasible) || b.score - a.score);

export const calculateMetrics = (data: DemoDataset): CapacityMetrics => {
  const health = summarizeClusters(data);
  const totalGpus = data.clusters.reduce((total, cluster) => total + cluster.totalGpus, 0);
  const allocatedGpus = data.clusters.reduce((total, cluster) => total + cluster.allocatedGpus, 0);
  const available = data.clusters.reduce((total, cluster) => total + availableGpus(cluster), 0);
  const strandedGpus = health.reduce(
    (total, clusterHealth) => total + (clusterHealth.averageForecastUtilization < 0.68 ? clusterHealth.availableGpus : 0),
    0
  );
  const queueHoursAtRisk = data.workloads.reduce((total, workload) => {
    const best = rankPlacementOptions(data, workload)[0];
    return total + (!best?.feasible ? workload.gpuCount * workload.durationHours * priorityWeight[workload.priority] : 0);
  }, 0);
  const estimatedSavingsUsd = data.workloads.reduce((total, workload) => {
    const best = rankPlacementOptions(data, workload).find((option) => option.feasible);
    return total + (best?.savingsVsOnDemandUsd ?? 0);
  }, 0);

  return {
    totalGpus,
    allocatedGpus,
    availableGpus: available,
    strandedGpus,
    averageUtilization: round(totalGpus === 0 ? 0 : allocatedGpus / totalGpus, 3),
    queueHoursAtRisk: round(queueHoursAtRisk, 1),
    estimatedSavingsUsd: round(estimatedSavingsUsd, 2),
    mockProviderCount: data.providers.filter((provider) => provider.mode === "mock").length
  };
};

const createPlacementRecommendation = (
  data: DemoDataset,
  workload: Workload,
  option: PlacementOption
): OptimizationRecommendation => {
  const cluster = data.clusters.find((entry) => entry.id === option.clusterId);
  const isImmediate = option.startHour <= workload.earliestStartHour;
  const category = isImmediate ? "placement" : "defer";

  return {
    id: `${category}-${workload.id}-${option.clusterId}`,
    category,
    title: isImmediate
      ? `Place ${workload.name} on ${cluster?.name ?? option.clusterId}`
      : `Defer ${workload.name} to hour ${option.startHour}`,
    target: `${workload.gpuCount} ${workload.gpuModel} GPUs for ${workload.durationHours}h`,
    priority: workload.priority,
    score: option.score,
    estimatedSavingsUsd: option.savingsVsOnDemandUsd,
    capacityUnlockedGpuHours: workload.gpuCount * workload.durationHours,
    risk: option.risk,
    rationale: `${option.reason}; estimated local clearing cost $${option.estimatedCostUsd.toLocaleString("en-US")}.`,
    actions: [
      isImmediate ? "reserve synthetic capacity now" : `schedule synthetic start at hour ${option.startHour}`,
      `cap bid at $${workload.maxPricePerGpuHour.toFixed(2)}/GPU-hour`,
      workload.preemptible ? "allow preemptible retry budget" : "pin to non-preemptible execution"
    ]
  };
};

const createRightSizeRecommendation = (data: DemoDataset, workload: Workload): OptimizationRecommendation => {
  const matchingCapacity = data.clusters
    .filter((cluster) => cluster.gpuModel === workload.gpuModel)
    .reduce((max, cluster) => Math.max(max, availableGpus(cluster)), 0);
  const suggestedGpuCount = Math.max(Math.min(workload.gpuCount, matchingCapacity), Math.ceil(workload.gpuCount * 0.62));
  const unlocked = Math.max(workload.gpuCount - suggestedGpuCount, 0) * workload.durationHours;

  return {
    id: `right-size-${workload.id}`,
    category: "right-size",
    title: `Split or right-size ${workload.name}`,
    target: `${workload.gpuModel} queue pressure`,
    priority: workload.priority,
    score: round(58 + priorityWeight[workload.priority] * 12, 1),
    estimatedSavingsUsd: round(unlocked * workload.maxPricePerGpuHour * 0.42, 2),
    capacityUnlockedGpuHours: unlocked,
    risk: workload.preemptible ? 0.18 : 0.1,
    rationale: `No single compatible pool meets the start, price, and risk window; split into ${suggestedGpuCount}-GPU shards or relax latest start.`,
    actions: ["simulate shard plan", "lower reservation block size", "review deadline and retry budget"]
  };
};

const createMarketplaceOffer = (
  data: DemoDataset,
  cluster: GpuCluster,
  health: ClusterHealth
): OptimizationRecommendation => {
  const pricing = priceForCluster(data, cluster);
  const offerGpuHours = Math.floor(Math.min(health.idleGpuHours, health.availableGpus * 6));
  const floorSpread = Math.max(pricing.marketplaceClearingPrice - pricing.committedFloorPrice, 0);

  return {
    id: `marketplace-offer-${cluster.id}`,
    category: "marketplace-offer",
    title: `Offer idle ${cluster.gpuModel} capacity from ${cluster.name}`,
    target: `${offerGpuHours} GPU-hours in ${cluster.region}`,
    priority: "flex",
    score: round(66 + cluster.energyScore * 14 + Math.min(health.availableGpus, 32) / 2, 1),
    estimatedSavingsUsd: round(offerGpuHours * floorSpread, 2),
    capacityUnlockedGpuHours: offerGpuHours,
    risk: round(Math.max(0.05, 1 - cluster.reliabilityScore), 3),
    rationale: `Forecast leaves ${health.availableGpus} immediately idle GPUs and ${health.idleGpuHours} idle GPU-hours below committed inventory.`,
    actions: [
      "publish synthetic marketplace window",
      `floor at $${pricing.committedFloorPrice.toFixed(2)}/GPU-hour`,
      "keep provider integration in mock mode"
    ]
  };
};

export const generateRecommendations = (data: DemoDataset): OptimizationRecommendation[] => {
  const workloadRecommendations = data.workloads.map((workload) => {
    const best = rankPlacementOptions(data, workload).find((option) => option.feasible);
    return best ? createPlacementRecommendation(data, workload, best) : createRightSizeRecommendation(data, workload);
  });

  const healthByCluster = new Map(summarizeClusters(data).map((health) => [health.clusterId, health]));
  const marketplaceRecommendations = data.clusters.flatMap((cluster) => {
    const health = healthByCluster.get(cluster.id);
    if (!health || health.averageForecastUtilization >= 0.7 || health.availableGpus < 8) {
      return [];
    }
    return [createMarketplaceOffer(data, cluster, health)];
  });

  const queueRelief = data.clusters.flatMap((cluster) => {
    const health = healthByCluster.get(cluster.id);
    if (!health || cluster.averageQueueMinutes < 35 || health.peakForecastUtilization < 0.86) {
      return [];
    }
    return [
      {
        id: `right-size-queue-${cluster.id}`,
        category: "right-size" as const,
        title: `Throttle queue pressure on ${cluster.name}`,
        target: `${cluster.queueBacklogGpuHours} backlog GPU-hours`,
        priority: "standard" as const,
        score: round(70 + health.peakForecastUtilization * 20, 1),
        estimatedSavingsUsd: round(cluster.queueBacklogGpuHours * priceForCluster(data, cluster).marketplaceClearingPrice * 0.18, 2),
        capacityUnlockedGpuHours: round(cluster.queueBacklogGpuHours * 0.24, 1),
        risk: round(1 - cluster.reliabilityScore + 0.08, 3),
        rationale: `Queue time is ${cluster.averageQueueMinutes} minutes while forecast utilization peaks at ${round(health.peakForecastUtilization * 100)}%.`,
        actions: ["move flexible jobs to surplus pools", "split large reservations", "raise admission control threshold"]
      }
    ];
  });

  return [...workloadRecommendations, ...marketplaceRecommendations, ...queueRelief]
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
};

export const mockProviderSync = (providers: ProviderSnapshot[]): Array<ProviderSnapshot & { message: string }> =>
  providers.map((provider) => ({
    ...provider,
    message: `${provider.provider} ${provider.region} is ${provider.status}; fixture age ${provider.lastSyncMinute}m, latency ${provider.latencyMs}ms.`
  }));

export const applyScenario = (data: DemoDataset, scenario: "baseline" | "surge" | "slack"): DemoDataset => {
  const scenarioSettings = {
    baseline: { utilizationDelta: 0, priceMultiplier: 1, allocationMultiplier: 1, backlogMultiplier: 1 },
    surge: { utilizationDelta: 0.08, priceMultiplier: 1.12, allocationMultiplier: 1.07, backlogMultiplier: 1.3 },
    slack: { utilizationDelta: -0.1, priceMultiplier: 0.9, allocationMultiplier: 0.88, backlogMultiplier: 0.62 }
  }[scenario];

  return {
    ...data,
    clusters: data.clusters.map((cluster) => ({
      ...cluster,
      allocatedGpus: Math.min(
        Math.max(Math.round(cluster.allocatedGpus * scenarioSettings.allocationMultiplier), 0),
        cluster.totalGpus - cluster.reservedGpus
      ),
      queueBacklogGpuHours: round(cluster.queueBacklogGpuHours * scenarioSettings.backlogMultiplier, 1),
      averageQueueMinutes: round(cluster.averageQueueMinutes * scenarioSettings.backlogMultiplier)
    })),
    forecasts: data.forecasts.map((point) => ({
      ...point,
      expectedUtilization: round(clamp(point.expectedUtilization + scenarioSettings.utilizationDelta, 0.1, 0.98), 3),
      spotDiscount: round(clamp(point.spotDiscount / scenarioSettings.priceMultiplier, 0.02, 0.45), 3),
      interruptionRisk: round(clamp(point.interruptionRisk + (scenario === "surge" ? 0.03 : scenario === "slack" ? -0.02 : 0), 0.01, 0.35), 3)
    })),
    pricing: data.pricing.map((price) => ({
      ...price,
      marketplaceClearingPrice: round(price.marketplaceClearingPrice * scenarioSettings.priceMultiplier, 2)
    }))
  };
};
