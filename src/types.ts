export type Priority = "urgent" | "standard" | "flex";
export type RecommendationCategory = "placement" | "defer" | "right-size" | "marketplace-offer";
export type ProviderStatus = "green" | "yellow" | "red";

export interface GpuCluster {
  id: string;
  name: string;
  provider: string;
  region: string;
  gpuModel: string;
  totalGpus: number;
  allocatedGpus: number;
  reservedGpus: number;
  committedGpuHours: number;
  queueBacklogGpuHours: number;
  averageQueueMinutes: number;
  reliabilityScore: number;
  energyScore: number;
  carbonIntensity: number;
  supportsPreemptible: boolean;
  pricePerGpuHour: number;
  egressCostPerGb: number;
}

export interface Workload {
  id: string;
  name: string;
  team: string;
  priority: Priority;
  gpuModel: string;
  gpuCount: number;
  durationHours: number;
  earliestStartHour: number;
  latestStartHour: number;
  maxPricePerGpuHour: number;
  preemptible: boolean;
  dataGravityRegion: string;
  businessValuePerHour: number;
}

export interface ForecastPoint {
  clusterId: string;
  hourOffset: number;
  expectedUtilization: number;
  spotDiscount: number;
  interruptionRisk: number;
}

export interface PricingSignal {
  provider: string;
  region: string;
  gpuModel: string;
  onDemandPrice: number;
  committedFloorPrice: number;
  marketplaceClearingPrice: number;
}

export interface ProviderSnapshot {
  id: string;
  provider: string;
  region: string;
  mode: "mock";
  status: ProviderStatus;
  latencyMs: number;
  lastSyncMinute: number;
  note: string;
}

export interface DemoDataset {
  generatedAt: string;
  clusters: GpuCluster[];
  workloads: Workload[];
  forecasts: ForecastPoint[];
  pricing: PricingSignal[];
  providers: ProviderSnapshot[];
}

export interface ClusterHealth {
  clusterId: string;
  availableGpus: number;
  averageForecastUtilization: number;
  peakForecastUtilization: number;
  idleGpuHours: number;
  queuePressure: number;
  clearingPrice: number;
}

export interface PlacementOption {
  workloadId: string;
  clusterId: string;
  feasible: boolean;
  score: number;
  estimatedCostUsd: number;
  savingsVsOnDemandUsd: number;
  startHour: number;
  risk: number;
  reason: string;
  blockers: string[];
}

export interface OptimizationRecommendation {
  id: string;
  category: RecommendationCategory;
  title: string;
  target: string;
  priority: Priority;
  score: number;
  estimatedSavingsUsd: number;
  capacityUnlockedGpuHours: number;
  risk: number;
  rationale: string;
  actions: string[];
}

export interface CapacityMetrics {
  totalGpus: number;
  allocatedGpus: number;
  availableGpus: number;
  strandedGpus: number;
  averageUtilization: number;
  queueHoursAtRisk: number;
  estimatedSavingsUsd: number;
  mockProviderCount: number;
}
