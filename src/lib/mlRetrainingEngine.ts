export interface FraudVectorCluster {
  id: string;
  name: string;
  category: "Synthetic Identity" | "ATO Velocity" | "Card Testing" | "APP Scam" | "Crypto Layering";
  emergenceRatePct: number;
  sampleCount: number;
  currentRecall: number;
  falsePositiveImpact: number;
  selectedForTraining: boolean;
  topFeatures: string[];
}

export interface ModelCandidateVersion {
  version: string;
  architecture: string;
  trainedAt: number;
  status: "Champion" | "Challenger" | "Archived";
  precision: number;
  recall: number;
  falsePositiveRate: number;
  f1Score: number;
  p99LatencyMs: number;
  emergingVectorCoverage: number;
  trainingSamples: number;
  notes: string;
}

export interface RetrainingConfig {
  fpPenaltyWeight: number; // 1.0 - 5.0
  decisionThreshold: number; // 0.50 - 0.95
  hardNegativeMining: boolean;
  focalLossGamma: number; // 1.0 - 3.5
  smoteBalanceRatio: number; // 0.1 - 0.6
  driftWindowDays: number;
}

export const INITIAL_FRAUD_VECTORS: FraudVectorCluster[] = [
  {
    id: "VEC-01",
    name: "Headless Browser Biometric Replay",
    category: "ATO Velocity",
    emergenceRatePct: 38.4,
    sampleCount: 1420,
    currentRecall: 76.2,
    falsePositiveImpact: 0.42,
    selectedForTraining: true,
    topFeatures: ["mouse_jitter_entropy", "typing_cadence_zscore", "tls_ja4_mismatch"],
  },
  {
    id: "VEC-02",
    name: "Sub-$15 BIN Micro-Probing Burst",
    category: "Card Testing",
    emergenceRatePct: 29.1,
    sampleCount: 3890,
    currentRecall: 81.5,
    falsePositiveImpact: 0.68,
    selectedForTraining: true,
    topFeatures: ["tx_count_5m_card", "decline_ratio_15m", "merchant_entropy_1h"],
  },
  {
    id: "VEC-03",
    name: "Deepfake KYC Synthetic Mule Rings",
    category: "Synthetic Identity",
    emergenceRatePct: 44.7,
    sampleCount: 910,
    currentRecall: 71.8,
    falsePositiveImpact: 0.31,
    selectedForTraining: true,
    topFeatures: ["account_age_days", "device_graph_degree", "funding_source_fanin"],
  },
  {
    id: "VEC-04",
    name: "Authorized Push Payment Social Engineering",
    category: "APP Scam",
    emergenceRatePct: 22.6,
    sampleCount: 1180,
    currentRecall: 79.4,
    falsePositiveImpact: 0.54,
    selectedForTraining: false,
    topFeatures: ["first_time_payee_amt_ratio", "call_session_overlap", "off_hours_wire_flag"],
  },
  {
    id: "VEC-05",
    name: "Cross-Chain Stablecoin Bridge Peeling",
    category: "Crypto Layering",
    emergenceRatePct: 31.9,
    sampleCount: 740,
    currentRecall: 74.0,
    falsePositiveImpact: 0.25,
    selectedForTraining: true,
    topFeatures: ["bridge_hop_velocity", "jurisdiction_risk_score", "amount_structuring_delta"],
  },
];

export const INITIAL_MODEL_VERSIONS: ModelCandidateVersion[] = [
  {
    version: "define-xgb-gnn-v4.2.0",
    architecture: "XGBoost + Temporal GraphSAGE Ensemble",
    trainedAt: Date.now() - 1000 * 60 * 60 * 24 * 6,
    status: "Champion",
    precision: 96.4,
    recall: 89.2,
    falsePositiveRate: 0.62,
    f1Score: 92.7,
    p99LatencyMs: 11.4,
    emergingVectorCoverage: 76.5,
    trainingSamples: 1420000,
    notes: "Production champion calibrated for low customer friction.",
  },
  {
    version: "define-xgb-gnn-v4.1.3",
    architecture: "XGBoost + LightGBM Stack",
    trainedAt: Date.now() - 1000 * 60 * 60 * 24 * 21,
    status: "Archived",
    precision: 94.8,
    recall: 86.7,
    falsePositiveRate: 0.94,
    f1Score: 90.6,
    p99LatencyMs: 9.8,
    emergingVectorCoverage: 68.1,
    trainingSamples: 1180000,
    notes: "Superseded after synthetic identity drift in Q4.",
  },
];

export function simulateModelRetraining(
  vectors: FraudVectorCluster[],
  config: RetrainingConfig,
  falsePositiveFeedbackCount: number,
  confirmedFraudFeedbackCount: number,
  currentChampion: ModelCandidateVersion
): ModelCandidateVersion {
  const selected = vectors.filter((v) => v.selectedForTraining);
  const selectedSamples = selected.reduce((sum, v) => sum + v.sampleCount, 0);

  // Higher FP penalty + hard negative mining + analyst FP annotations directly reduce FPR
  const fpReduction =
    (config.fpPenaltyWeight - 1) * 0.09 +
    (config.hardNegativeMining ? 0.14 : 0) +
    Math.min(0.12, falsePositiveFeedbackCount * 0.015) +
    Math.max(0, (config.decisionThreshold - 0.72) * 0.6);

  const nextFpr = Number(
    Math.max(0.14, currentChampion.falsePositiveRate - fpReduction).toFixed(2)
  );

  // Selected emerging vectors + focal loss + confirmed fraud labels lift recall & coverage
  const recallGain =
    selected.length * 1.45 +
    (config.focalLossGamma - 1.5) * 0.9 +
    Math.min(2.2, confirmedFraudFeedbackCount * 0.25) -
    Math.max(0, (config.decisionThreshold - 0.8) * 14);

  const nextRecall = Number(
    Math.min(98.4, Math.max(82.0, currentChampion.recall + recallGain)).toFixed(1)
  );

  const precisionGain =
    (currentChampion.falsePositiveRate - nextFpr) * 4.2 +
    (config.hardNegativeMining ? 0.7 : 0);
  const nextPrecision = Number(
    Math.min(99.2, Math.max(91.0, currentChampion.precision + precisionGain)).toFixed(1)
  );

  const f1Score = Number(
    ((2 * nextPrecision * nextRecall) / (nextPrecision + nextRecall)).toFixed(1)
  );

  const coverage = Number(
    Math.min(
      98.8,
      currentChampion.emergingVectorCoverage + selected.length * 4.4 + (config.focalLossGamma > 2 ? 1.8 : 0)
    ).toFixed(1)
  );

  const minorBump = Math.floor(Math.random() * 9) + 1;

  return {
    version: `define-xgb-gnn-v4.3.${minorBump}`,
    architecture: config.hardNegativeMining
      ? "XGBoost + Temporal GraphSAGE (Hard-Negative Calibrated)"
      : "XGBoost + Temporal GraphSAGE Ensemble",
    trainedAt: Date.now(),
    status: "Challenger",
    precision: nextPrecision,
    recall: nextRecall,
    falsePositiveRate: nextFpr,
    f1Score,
    p99LatencyMs: Number((currentChampion.p99LatencyMs + 0.4).toFixed(1)),
    emergingVectorCoverage: coverage,
    trainingSamples: currentChampion.trainingSamples + selectedSamples + falsePositiveFeedbackCount + confirmedFraudFeedbackCount,
    notes: `Trained on ${selected.length} emerging vector clusters with FP penalty ${config.fpPenaltyWeight.toFixed(1)}x and ${falsePositiveFeedbackCount} analyst FP calibrations.`,
  };
}
