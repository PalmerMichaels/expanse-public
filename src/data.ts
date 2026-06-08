import type { DemoDataset, ForecastPoint } from "./types.js";

const forecast = (
  clusterId: string,
  utilization: number[],
  spotDiscount: number[],
  interruptionRisk: number[]
): ForecastPoint[] =>
  utilization.map((expectedUtilization, index) => ({
    clusterId,
    hourOffset: index + 1,
    expectedUtilization,
    spotDiscount: spotDiscount[index] ?? spotDiscount.at(-1) ?? 0,
    interruptionRisk: interruptionRisk[index] ?? interruptionRisk.at(-1) ?? 0
  }));

export const demoData: DemoDataset = {
  generatedAt: "2026-06-08T09:00:00.000Z",
  clusters: [
    {
      id: "aurora-north",
      name: "Aurora North Pool",
      provider: "Mock Nimbus",
      region: "us-west-2",
      gpuModel: "H100",
      totalGpus: 96,
      allocatedGpus: 66,
      reservedGpus: 8,
      committedGpuHours: 5400,
      queueBacklogGpuHours: 220,
      averageQueueMinutes: 42,
      reliabilityScore: 0.98,
      energyScore: 0.88,
      carbonIntensity: 82,
      supportsPreemptible: true,
      pricePerGpuHour: 4.25,
      egressCostPerGb: 0.03
    },
    {
      id: "prairie-lab",
      name: "Prairie Lab Reserve",
      provider: "Mock Nimbus",
      region: "us-central-1",
      gpuModel: "H100",
      totalGpus: 64,
      allocatedGpus: 24,
      reservedGpus: 4,
      committedGpuHours: 3600,
      queueBacklogGpuHours: 18,
      averageQueueMinutes: 9,
      reliabilityScore: 0.96,
      energyScore: 0.93,
      carbonIntensity: 54,
      supportsPreemptible: true,
      pricePerGpuHour: 3.55,
      egressCostPerGb: 0.02
    },
    {
      id: "mesa-east",
      name: "Mesa East Training Grid",
      provider: "Mock Helio",
      region: "us-east-1",
      gpuModel: "A100",
      totalGpus: 128,
      allocatedGpus: 104,
      reservedGpus: 10,
      committedGpuHours: 7200,
      queueBacklogGpuHours: 340,
      averageQueueMinutes: 64,
      reliabilityScore: 0.94,
      energyScore: 0.76,
      carbonIntensity: 116,
      supportsPreemptible: false,
      pricePerGpuHour: 2.15,
      egressCostPerGb: 0.04
    },
    {
      id: "harbor-burst",
      name: "Harbor Burst Shelf",
      provider: "Mock Harbor",
      region: "us-east-1",
      gpuModel: "L40S",
      totalGpus: 80,
      allocatedGpus: 28,
      reservedGpus: 6,
      committedGpuHours: 1900,
      queueBacklogGpuHours: 40,
      averageQueueMinutes: 14,
      reliabilityScore: 0.91,
      energyScore: 0.81,
      carbonIntensity: 93,
      supportsPreemptible: true,
      pricePerGpuHour: 1.05,
      egressCostPerGb: 0.02
    },
    {
      id: "metro-archive",
      name: "Metro Archive Queue",
      provider: "Mock Helio",
      region: "us-west-1",
      gpuModel: "A10",
      totalGpus: 72,
      allocatedGpus: 31,
      reservedGpus: 5,
      committedGpuHours: 1200,
      queueBacklogGpuHours: 26,
      averageQueueMinutes: 11,
      reliabilityScore: 0.89,
      energyScore: 0.79,
      carbonIntensity: 101,
      supportsPreemptible: true,
      pricePerGpuHour: 0.58,
      egressCostPerGb: 0.01
    }
  ],
  workloads: [
    {
      id: "wl-inference-surge",
      name: "Context window inference surge",
      team: "Realtime AI",
      priority: "urgent",
      gpuModel: "H100",
      gpuCount: 20,
      durationHours: 5,
      earliestStartHour: 1,
      latestStartHour: 2,
      maxPricePerGpuHour: 5.8,
      preemptible: false,
      dataGravityRegion: "us-west-2",
      businessValuePerHour: 9600
    },
    {
      id: "wl-finetune",
      name: "Agent fine-tune sweep",
      team: "Model Lab",
      priority: "standard",
      gpuModel: "H100",
      gpuCount: 16,
      durationHours: 8,
      earliestStartHour: 1,
      latestStartHour: 5,
      maxPricePerGpuHour: 4.7,
      preemptible: true,
      dataGravityRegion: "us-central-1",
      businessValuePerHour: 4200
    },
    {
      id: "wl-genomics-batch",
      name: "Synthetic genomics batch",
      team: "Research Ops",
      priority: "flex",
      gpuModel: "A100",
      gpuCount: 32,
      durationHours: 12,
      earliestStartHour: 2,
      latestStartHour: 8,
      maxPricePerGpuHour: 2.3,
      preemptible: true,
      dataGravityRegion: "us-east-1",
      businessValuePerHour: 1800
    },
    {
      id: "wl-render-backlog",
      name: "Render quality backlog",
      team: "Creative Systems",
      priority: "standard",
      gpuModel: "L40S",
      gpuCount: 40,
      durationHours: 6,
      earliestStartHour: 1,
      latestStartHour: 4,
      maxPricePerGpuHour: 1.45,
      preemptible: true,
      dataGravityRegion: "us-east-1",
      businessValuePerHour: 2300
    },
    {
      id: "wl-eval-nightly",
      name: "Nightly benchmark replay",
      team: "Evaluation",
      priority: "flex",
      gpuModel: "A10",
      gpuCount: 24,
      durationHours: 4,
      earliestStartHour: 3,
      latestStartHour: 10,
      maxPricePerGpuHour: 0.72,
      preemptible: true,
      dataGravityRegion: "us-west-1",
      businessValuePerHour: 950
    }
  ],
  forecasts: [
    ...forecast("aurora-north", [0.82, 0.86, 0.9, 0.88, 0.79, 0.71], [0.1, 0.08, 0.06, 0.07, 0.12, 0.16], [0.05, 0.06, 0.07, 0.06, 0.05, 0.04]),
    ...forecast("prairie-lab", [0.42, 0.48, 0.53, 0.58, 0.61, 0.56], [0.28, 0.27, 0.24, 0.22, 0.2, 0.23], [0.07, 0.08, 0.1, 0.1, 0.09, 0.08]),
    ...forecast("mesa-east", [0.91, 0.94, 0.92, 0.89, 0.84, 0.81], [0.04, 0.03, 0.04, 0.06, 0.09, 0.1], [0.04, 0.04, 0.04, 0.05, 0.05, 0.06]),
    ...forecast("harbor-burst", [0.38, 0.41, 0.45, 0.49, 0.52, 0.55], [0.31, 0.3, 0.28, 0.25, 0.24, 0.22], [0.12, 0.13, 0.15, 0.16, 0.16, 0.15]),
    ...forecast("metro-archive", [0.44, 0.39, 0.42, 0.47, 0.5, 0.46], [0.34, 0.36, 0.33, 0.29, 0.26, 0.28], [0.09, 0.1, 0.11, 0.11, 0.12, 0.1])
  ],
  pricing: [
    {
      provider: "Mock Nimbus",
      region: "us-west-2",
      gpuModel: "H100",
      onDemandPrice: 5.6,
      committedFloorPrice: 3.8,
      marketplaceClearingPrice: 4.25
    },
    {
      provider: "Mock Nimbus",
      region: "us-central-1",
      gpuModel: "H100",
      onDemandPrice: 5.35,
      committedFloorPrice: 3.15,
      marketplaceClearingPrice: 3.55
    },
    {
      provider: "Mock Helio",
      region: "us-east-1",
      gpuModel: "A100",
      onDemandPrice: 2.85,
      committedFloorPrice: 1.85,
      marketplaceClearingPrice: 2.15
    },
    {
      provider: "Mock Harbor",
      region: "us-east-1",
      gpuModel: "L40S",
      onDemandPrice: 1.58,
      committedFloorPrice: 0.78,
      marketplaceClearingPrice: 1.05
    },
    {
      provider: "Mock Helio",
      region: "us-west-1",
      gpuModel: "A10",
      onDemandPrice: 0.92,
      committedFloorPrice: 0.42,
      marketplaceClearingPrice: 0.58
    }
  ],
  providers: [
    {
      id: "mock-nimbus-west",
      provider: "Mock Nimbus",
      region: "us-west-2",
      mode: "mock",
      status: "green",
      latencyMs: 36,
      lastSyncMinute: 2,
      note: "Local fixture returned synthetic H100 availability."
    },
    {
      id: "mock-nimbus-central",
      provider: "Mock Nimbus",
      region: "us-central-1",
      mode: "mock",
      status: "green",
      latencyMs: 41,
      lastSyncMinute: 3,
      note: "No cloud API was called; this is a mocked clearing price feed."
    },
    {
      id: "mock-helio-east",
      provider: "Mock Helio",
      region: "us-east-1",
      mode: "mock",
      status: "yellow",
      latencyMs: 58,
      lastSyncMinute: 7,
      note: "Synthetic queue pressure is elevated for A100 jobs."
    },
    {
      id: "mock-harbor-east",
      provider: "Mock Harbor",
      region: "us-east-1",
      mode: "mock",
      status: "green",
      latencyMs: 29,
      lastSyncMinute: 1,
      note: "Mock L40S burst shelf has surplus capacity in this scenario."
    }
  ]
};
