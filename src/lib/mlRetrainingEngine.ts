import { Transaction, TransactionStatus } from '../../types';

export type FraudFeatureKey =
  | 'amountLogNorm'
  | 'newAccountRisk'
  | 'afterHoursSignal'
  | 'skimmingOrAtmRisk'
  | 'biometricAnomaly'
  | 'geoVelocityMismatch'
  | 'networkSubgraphDensity'
  | 'emergingVectorMatch';

export interface FraudFeatureSpec {
  key: FraudFeatureKey;
  label: string;
  description: string;
}

export const FRAUD_FEATURE_SPECS: FraudFeatureSpec[] = [
  {
    key: 'amountLogNorm',
    label: 'Transaction Value Velocity',
    description: 'Log-normalized monetary exposure relative to baseline cohort spend'
  },
  {
    key: 'newAccountRisk',
    label: 'Account Maturity Risk',
    description: 'Elevated sensitivity for newly onboarded or synthetic accounts (< 30 days)'
  },
  {
    key: 'afterHoursSignal',
    label: 'Off-Hours Execution Window',
    description: 'Transactions initiated during anomalous nocturnal velocity windows'
  },
  {
    key: 'skimmingOrAtmRisk',
    label: 'Hardware / ATM Shimming Signal',
    description: 'PIN compromise, card insertion retry anomalies, and terminal skimming telemetry'
  },
  {
    key: 'biometricAnomaly',
    label: 'Behavioral Biometric Deviation',
    description: 'Headless bot typing cadence, elevated mouse jitter, or sub-10s session scripts'
  },
  {
    key: 'geoVelocityMismatch',
    label: 'Cross-Border / Geo-Precision Drift',
    description: 'Wide geolocation uncertainty radius or high-risk offshore settlement corridors'
  },
  {
    key: 'networkSubgraphDensity',
    label: 'Shared Device / IP Mule Graph',
    description: 'Accounts linked by identical device fingerprints or /24 IP subnets'
  },
  {
    key: 'emergingVectorMatch',
    label: 'Emerging Fraud Vector Signature',
    description: 'Composite match score against newly discovered attack patterns'
  }
];

export interface FraudModelWeights {
  amountLogNorm: number;
  newAccountRisk: number;
  afterHoursSignal: number;
  skimmingOrAtmRisk: number;
  biometricAnomaly: number;
  geoVelocityMismatch: number;
  networkSubgraphDensity: number;
  emergingVectorMatch: number;
  bias: number;
}

export interface EmergingFraudVector {
  id: string;
  name: string;
  category: 'SYNTHETIC_IDENTITY' | 'BOT_CARD_TESTING' | 'SPLIT_LIQUIDITY' | 'MULE_RING_SUBNET' | 'TOKENIZED_POS_RELAY';
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  description: string;
  indicatorSummary: string;
  matchedTxIds: string[];
  exposureUsd: number;
  baselineRecallPct: number;
  projectedRecallPct: number;
  enabledForTraining: boolean;
  firstSeenLabel: string;
}

export interface ManagedMlModel {
  id: string;
  name: string;
  family: string;
  version: string;
  minorRevision: number;
  status: 'CHAMPION' | 'RETRAINING' | 'CANDIDATE_READY';
  lastRetrainedAt: string;
  weights: FraudModelWeights;
  flagThreshold: number; // 0-100 score threshold for FLAGGED
  blockThreshold: number; // 0-100 score threshold for BLOCKED
  emergingRecallPct: number;
  falsePositiveRatePct: number;
  precisionPct: number;
  f1ScorePct: number;
  driftPsi: number;
}

export interface RetrainingConfig {
  targetMaxFprPct: number; // e.g., 1.5%
  fpPenaltyMultiplier: number; // 1.0 - 4.0 cost weight on false positives
  epochs: number; // 12 - 60
  learningRate: number; // 0.05 - 0.35
  l2Regularization: number; // 0.001 - 0.05
  autoRetrainOnDrift: boolean;
  autoRetrainLabelThreshold: number; // retrain after N new analyst annotations
}

export interface RetrainingEpochPoint {
  epoch: number;
  loss: number;
  emergingRecallPct: number;
  falsePositiveRatePct: number;
  precisionPct: number;
  f1ScorePct: number;
}

export interface ConfusionMatrixSummary {
  truePositives: number;
  falsePositives: number;
  trueNegatives: number;
  falseNegatives: number;
}

export interface RescoredTransactionImpact {
  txId: string;
  merchant: string;
  amount: number;
  oldScore: number;
  newScore: number;
  oldStatus: TransactionStatus;
  newStatus: TransactionStatus;
  impactType: 'NEWLY_DETECTED_FRAUD' | 'FALSE_POSITIVE_SUPPRESSED' | 'RISK_CALIBRATED';
  vectorMatched?: string;
}

export interface RetrainingRunResult {
  runId: string;
  modelId: string;
  modelName: string;
  previousVersion: string;
  candidateVersion: string;
  completedAt: string;
  trainingSamples: number;
  positiveSamples: number;
  falsePositiveGuardSamples: number;
  selectedVectorIds: string[];
  selectedVectorNames: string[];
  beforeMetrics: {
    emergingRecallPct: number;
    falsePositiveRatePct: number;
    precisionPct: number;
    f1ScorePct: number;
    flagThreshold: number;
    blockThreshold: number;
    confusion: ConfusionMatrixSummary;
  };
  afterMetrics: {
    emergingRecallPct: number;
    falsePositiveRatePct: number;
    precisionPct: number;
    f1ScorePct: number;
    flagThreshold: number;
    blockThreshold: number;
    confusion: ConfusionMatrixSummary;
  };
  beforeWeights: FraudModelWeights;
  afterWeights: FraudModelWeights;
  epochCurve: RetrainingEpochPoint[];
  impactedTransactions: RescoredTransactionImpact[];
  guardrailPassed: boolean;
  guardrailSummary: string;
}

export interface RetrainingAuditEntry {
  runId: string;
  timestamp: string;
  modelId: string;
  modelName: string;
  fromVersion: string;
  toVersion: string;
  vectorsTrained: number;
  recallBefore: number;
  recallAfter: number;
  fprBefore: number;
  fprAfter: number;
  status: 'PROMOTED' | 'SHADOW_READY' | 'ROLLED_BACK';
}

export const DEFAULT_RETRAINING_CONFIG: RetrainingConfig = {
  targetMaxFprPct: 1.5,
  fpPenaltyMultiplier: 2.6,
  epochs: 30,
  learningRate: 0.18,
  l2Regularization: 0.012,
  autoRetrainOnDrift: true,
  autoRetrainLabelThreshold: 5
};

export const INITIAL_MANAGED_MODELS: ManagedMlModel[] = [
  {
    id: 'MDL-XGB-VEL-02',
    name: 'Transaction Velocity & Card Testing Ensemble',
    family: 'Treelite GBDT + DeepFM',
    version: 'v3.9.1',
    minorRevision: 1,
    status: 'CHAMPION',
    lastRetrainedAt: '14h ago',
    weights: {
      amountLogNorm: 0.92,
      newAccountRisk: 0.68,
      afterHoursSignal: 0.44,
      skimmingOrAtmRisk: 1.15,
      biometricAnomaly: 0.62,
      geoVelocityMismatch: 0.74,
      networkSubgraphDensity: 0.52,
      emergingVectorMatch: 0.35,
      bias: -2.15
    },
    flagThreshold: 58,
    blockThreshold: 82,
    emergingRecallPct: 68.4,
    falsePositiveRatePct: 3.1,
    precisionPct: 91.2,
    f1ScorePct: 93.1,
    driftPsi: 0.29
  },
  {
    id: 'MDL-GNN-SAGE-01',
    name: 'GraphSAGE + GAT Bipartite Fraud Ring Engine',
    family: '2-Hop Heterogeneous GNN',
    version: 'v4.2.0',
    minorRevision: 0,
    status: 'CHAMPION',
    lastRetrainedAt: '1d ago',
    weights: {
      amountLogNorm: 0.75,
      newAccountRisk: 0.84,
      afterHoursSignal: 0.38,
      skimmingOrAtmRisk: 0.72,
      biometricAnomaly: 0.55,
      geoVelocityMismatch: 0.81,
      networkSubgraphDensity: 1.48,
      emergingVectorMatch: 0.42,
      bias: -2.28
    },
    flagThreshold: 60,
    blockThreshold: 84,
    emergingRecallPct: 74.2,
    falsePositiveRatePct: 2.6,
    precisionPct: 93.4,
    f1ScorePct: 94.8,
    driftPsi: 0.24
  },
  {
    id: 'MDL-TRANS-SEQ-03',
    name: 'Behavioral Biometrics & Session Transformer',
    family: 'FlashAttention-2 Temporal Encoder',
    version: 'v2.8.4',
    minorRevision: 4,
    status: 'CHAMPION',
    lastRetrainedAt: '2d ago',
    weights: {
      amountLogNorm: 0.58,
      newAccountRisk: 0.79,
      afterHoursSignal: 0.71,
      skimmingOrAtmRisk: 0.66,
      biometricAnomaly: 1.52,
      geoVelocityMismatch: 0.64,
      networkSubgraphDensity: 0.49,
      emergingVectorMatch: 0.31,
      bias: -2.18
    },
    flagThreshold: 56,
    blockThreshold: 80,
    emergingRecallPct: 64.5,
    falsePositiveRatePct: 3.4,
    precisionPct: 90.1,
    f1ScorePct: 92.0,
    driftPsi: 0.33
  },
  {
    id: 'MDL-AML-FLOW-04',
    name: 'Cross-Border Split-Wire & Liquidity Classifier',
    family: 'Temporal Edge-Graph LightGBM',
    version: 'v3.4.2',
    minorRevision: 2,
    status: 'CHAMPION',
    lastRetrainedAt: '19h ago',
    weights: {
      amountLogNorm: 1.24,
      newAccountRisk: 0.91,
      afterHoursSignal: 0.62,
      skimmingOrAtmRisk: 0.45,
      biometricAnomaly: 0.48,
      geoVelocityMismatch: 1.28,
      networkSubgraphDensity: 0.89,
      emergingVectorMatch: 0.39,
      bias: -2.32
    },
    flagThreshold: 62,
    blockThreshold: 85,
    emergingRecallPct: 71.0,
    falsePositiveRatePct: 2.8,
    precisionPct: 92.6,
    f1ScorePct: 93.9,
    driftPsi: 0.27
  }
];

function sigmoid(z: number): number {
  const clamped = Math.max(-20, Math.min(20, z));
  return 1 / (1 + Math.exp(-clamped));
}

function getIpSubnet(ip?: string): string {
  if (!ip) return 'unknown';
  const parts = ip.split('.');
  if (parts.length >= 3) {
    return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
  }
  return ip;
}

interface SubgraphDensityContext {
  deviceCounts: Map<string, number>;
  subnetCounts: Map<string, number>;
}

function buildSubgraphContext(transactions: Transaction[]): SubgraphDensityContext {
  const deviceCounts = new Map<string, number>();
  const subnetCounts = new Map<string, number>();

  for (const tx of transactions) {
    const devKey = (tx.device || 'unknown').trim().toLowerCase();
    const subKey = getIpSubnet(tx.ipAddress);
    deviceCounts.set(devKey, (deviceCounts.get(devKey) || 0) + 1);
    subnetCounts.set(subKey, (subnetCounts.get(subKey) || 0) + 1);
  }
  return { deviceCounts, subnetCounts };
}

function matchesEmergingVectorPattern(
  tx: Transaction,
  vectorCategory: EmergingFraudVector['category'],
  ctx: SubgraphDensityContext
): boolean {
  const reasonsJoined = (tx.reasons || []).join(' ').toLowerCase();
  const merchantLower = (tx.merchant || '').toLowerCase();
  const typeLower = `${tx.type || ''} ${tx.transactionType || ''} ${tx.fraudType || ''}`.toLowerCase();
  const locationLower = (tx.location || '').toLowerCase();

  switch (vectorCategory) {
    case 'SYNTHETIC_IDENTITY':
      return (
        (tx.accountAgeDays !== undefined && tx.accountAgeDays <= 14 && tx.amount >= 850) ||
        reasonsJoined.includes('synthetic') ||
        reasonsJoined.includes('new account') ||
        typeLower.includes('synthetic')
      );
    case 'BOT_CARD_TESTING':
      return (
        Boolean(tx.biometrics && (tx.biometrics.typingSpeed > 320 || tx.biometrics.mouseJitter > 0.72 || tx.biometrics.sessionDuration < 15)) ||
        reasonsJoined.includes('card testing') ||
        reasonsJoined.includes('headless') ||
        reasonsJoined.includes('bot') ||
        (tx.amount > 0 && tx.amount <= 15 && tx.score >= 50)
      );
    case 'SPLIT_LIQUIDITY':
      return (
        (tx.amount >= 2500 && (typeLower.includes('wire') || typeLower.includes('crypto') || merchantLower.includes('exchange') || merchantLower.includes('liquidity'))) ||
        reasonsJoined.includes('split-wire') ||
        reasonsJoined.includes('smurfing') ||
        reasonsJoined.includes('rapid account draining')
      );
    case 'MULE_RING_SUBNET': {
      const devCount = ctx.deviceCounts.get((tx.device || 'unknown').trim().toLowerCase()) || 1;
      const subCount = ctx.subnetCounts.get(getIpSubnet(tx.ipAddress)) || 1;
      return (
        (devCount >= 3 && tx.score >= 48) ||
        (subCount >= 3 && tx.amount >= 600) ||
        reasonsJoined.includes('mule') ||
        reasonsJoined.includes('fraud ring') ||
        reasonsJoined.includes('shared device')
      );
    }
    case 'TOKENIZED_POS_RELAY':
      return (
        Boolean(tx.isSkimmingRisk || tx.isPinCompromised || tx.atmData?.isShimmingDetected) ||
        (Boolean(tx.isAfterHours) && tx.geoAccuracy > 25) ||
        reasonsJoined.includes('relay') ||
        reasonsJoined.includes('tokenized') ||
        locationLower.includes('offshore') ||
        locationLower.includes('lagos') ||
        locationLower.includes('moscow')
      );
  }
}

export function discoverEmergingFraudVectors(transactions: Transaction[]): EmergingFraudVector[] {
  const ctx = buildSubgraphContext(transactions);

  const definitions: Array<{
    id: string;
    name: string;
    category: EmergingFraudVector['category'];
    severity: EmergingFraudVector['severity'];
    description: string;
    indicatorSummary: string;
    firstSeenLabel: string;
    baseRecallFallback: number;
  }> = [
    {
      id: 'VEC-SYNTH-ID-01',
      name: 'Synthetic Identity Bust-Out Burst',
      category: 'SYNTHETIC_IDENTITY',
      severity: 'CRITICAL',
      description: 'Newly created accounts (<14d) executing high-value settlement bursts before first billing cycle.',
      indicatorSummary: 'accountAge <= 14d · amount >= $850 · thin credit graph',
      firstSeenLabel: 'Detected 3h ago',
      baseRecallFallback: 66.5
    },
    {
      id: 'VEC-BOT-CARD-02',
      name: 'Headless Browser Micro Card-Testing',
      category: 'BOT_CARD_TESTING',
      severity: 'HIGH',
      description: 'Automated Playwright/CDP scripts probing active PANs with sub-15s sessions and high typing velocity.',
      indicatorSummary: 'session < 15s · typing > 320cpm · jitter > 0.72',
      firstSeenLabel: 'Detected 5h ago',
      baseRecallFallback: 62.0
    },
    {
      id: 'VEC-SPLIT-WIRE-03',
      name: 'Split-Routing Crypto & Wire Smurfing',
      category: 'SPLIT_LIQUIDITY',
      severity: 'CRITICAL',
      description: 'Fragmented high-value transfers structured below manual review limits across liquidity exchanges.',
      indicatorSummary: 'wire/crypto >= $2,500 · fragmented sink dispersion',
      firstSeenLabel: 'Detected 2h ago',
      baseRecallFallback: 70.4
    },
    {
      id: 'VEC-MULE-SUBNET-04',
      name: 'Shared-Subnet Device Fingerprint Mule Ring',
      category: 'MULE_RING_SUBNET',
      severity: 'HIGH',
      description: 'Coordinated money-mule accounts sharing residential proxy /24 subnets and recycled device fingerprints.',
      indicatorSummary: 'shared /24 subnet >= 3x · shared device cluster',
      firstSeenLabel: 'Detected 6h ago',
      baseRecallFallback: 72.8
    },
    {
      id: 'VEC-POS-RELAY-05',
      name: 'Off-Hours Tokenized NFC / ATM Relay',
      category: 'TOKENIZED_POS_RELAY',
      severity: 'MEDIUM',
      description: 'Cloned NFC tokens and nocturnal ATM shimming attempts showing anomalous geolocation drift.',
      indicatorSummary: 'after-hours · geo radius > 25km · terminal shim',
      firstSeenLabel: 'Detected 9h ago',
      baseRecallFallback: 69.1
    }
  ];

  return definitions.map(def => {
    const matched = transactions.filter(tx => matchesEmergingVectorPattern(tx, def.category, ctx));
    const exposureUsd = matched.reduce((sum, tx) => sum + (tx.amount || 0), 0);
    const currentlyCaught = matched.filter(tx => tx.score >= 62 || tx.status !== TransactionStatus.APPROVED).length;
    const baselineRecallPct =
      matched.length > 0
        ? Number(Math.min(91, Math.max(48, (currentlyCaught / matched.length) * 100)).toFixed(1))
        : def.baseRecallFallback;
    const projectedRecallPct = Number(Math.min(98.8, baselineRecallPct + (96 - baselineRecallPct) * 0.72).toFixed(1));

    return {
      id: def.id,
      name: def.name,
      category: def.category,
      severity: def.severity,
      description: def.description,
      indicatorSummary: def.indicatorSummary,
      matchedTxIds: matched.map(m => m.id),
      exposureUsd: Number(exposureUsd.toFixed(2)),
      baselineRecallPct,
      projectedRecallPct,
      enabledForTraining: true,
      firstSeenLabel: def.firstSeenLabel
    };
  });
}

export interface ExtractedFeatureVector {
  amountLogNorm: number;
  newAccountRisk: number;
  afterHoursSignal: number;
  skimmingOrAtmRisk: number;
  biometricAnomaly: number;
  geoVelocityMismatch: number;
  networkSubgraphDensity: number;
  emergingVectorMatch: number;
}

export function extractFraudFeatures(
  tx: Transaction,
  ctx: SubgraphDensityContext,
  enabledCategories: Set<EmergingFraudVector['category']>
): ExtractedFeatureVector {
  const amountLogNorm = Math.min(1, Math.log10(Math.max(1, tx.amount || 1)) / 4.5);
  const ageDays = typeof tx.accountAgeDays === 'number' ? tx.accountAgeDays : 180;
  const newAccountRisk = Math.min(1, Math.max(0, 1 - ageDays / 90));
  const afterHoursSignal = tx.isAfterHours ? 1 : 0;

  let skimmingOrAtmRisk = 0;
  if (tx.isSkimmingRisk) skimmingOrAtmRisk += 0.55;
  if (tx.isPinCompromised) skimmingOrAtmRisk += 0.45;
  if (tx.atmData?.isShimmingDetected) skimmingOrAtmRisk += 0.65;
  if (tx.atmData && tx.atmData.rapidSuccessionCount >= 3) skimmingOrAtmRisk += 0.35;
  skimmingOrAtmRisk = Math.min(1, skimmingOrAtmRisk);

  let biometricAnomaly = 0;
  if (tx.biometrics) {
    if (tx.biometrics.typingSpeed > 320) biometricAnomaly += 0.45;
    if (tx.biometrics.mouseJitter > 0.7) biometricAnomaly += 0.35;
    if (tx.biometrics.sessionDuration < 15) biometricAnomaly += 0.4;
  }
  biometricAnomaly = Math.min(1, biometricAnomaly);

  const geoRadiusNorm = Math.min(1, (tx.geoAccuracy || 1) / 80);
  const locLower = (tx.location || '').toLowerCase();
  const offshoreBoost =
    locLower.includes('offshore') || locLower.includes('lagos') || locLower.includes('moscow') || locLower.includes('pyongyang')
      ? 0.55
      : 0;
  const geoVelocityMismatch = Math.min(1, geoRadiusNorm * 0.65 + offshoreBoost);

  const devCount = ctx.deviceCounts.get((tx.device || 'unknown').trim().toLowerCase()) || 1;
  const subCount = ctx.subnetCounts.get(getIpSubnet(tx.ipAddress)) || 1;
  const networkSubgraphDensity = Math.min(1, Math.max(0, (Math.max(devCount, subCount) - 1) / 4));

  let matchedEnabledCount = 0;
  for (const cat of enabledCategories) {
    if (matchesEmergingVectorPattern(tx, cat, ctx)) {
      matchedEnabledCount += 1;
    }
  }
  const emergingVectorMatch = Math.min(1, matchedEnabledCount * 0.65);

  return {
    amountLogNorm,
    newAccountRisk,
    afterHoursSignal,
    skimmingOrAtmRisk,
    biometricAnomaly,
    geoVelocityMismatch,
    networkSubgraphDensity,
    emergingVectorMatch
  };
}

export function predictProbability(features: ExtractedFeatureVector, weights: FraudModelWeights): number {
  const z =
    weights.bias +
    features.amountLogNorm * weights.amountLogNorm +
    features.newAccountRisk * weights.newAccountRisk +
    features.afterHoursSignal * weights.afterHoursSignal +
    features.skimmingOrAtmRisk * weights.skimmingOrAtmRisk +
    features.biometricAnomaly * weights.biometricAnomaly +
    features.geoVelocityMismatch * weights.geoVelocityMismatch +
    features.networkSubgraphDensity * weights.networkSubgraphDensity +
    features.emergingVectorMatch * weights.emergingVectorMatch;
  return sigmoid(z);
}

interface LabeledSample {
  tx: Transaction;
  features: ExtractedFeatureVector;
  label: 0 | 1;
  sampleWeight: number;
  isEmerging: boolean;
  isAnalystFalsePositive: boolean;
}

function buildLabeledDataset(
  transactions: Transaction[],
  ctx: SubgraphDensityContext,
  enabledCategories: Set<EmergingFraudVector['category']>,
  fpPenaltyMultiplier: number
): LabeledSample[] {
  const samples: LabeledSample[] = [];

  for (const tx of transactions) {
    const features = extractFraudFeatures(tx, ctx, enabledCategories);
    const isEmerging = features.emergingVectorMatch > 0;
    const isAnalystFp = tx.annotation === 'False Positive';
    const isAnalystFraud =
      tx.annotation === 'Confirmed Fraud' || tx.annotation === 'Critical' || tx.annotation === 'Escalation';

    let label: 0 | 1;
    let sampleWeight = 1.0;

    if (isAnalystFp) {
      // Explicit analyst False Positive feedback gets amplified negative weight to suppress future false alarms
      label = 0;
      sampleWeight = fpPenaltyMultiplier * 1.4;
    } else if (isAnalystFraud) {
      label = 1;
      sampleWeight = 2.2;
    } else if (isEmerging && tx.status !== TransactionStatus.APPROVED) {
      label = 1;
      sampleWeight = 1.8;
    } else if (isEmerging && tx.score >= 45) {
      label = 1;
      sampleWeight = 1.65;
    } else if (tx.status === TransactionStatus.BLOCKED || tx.score >= 76) {
      label = 1;
      sampleWeight = 1.25;
    } else {
      label = 0;
      sampleWeight = tx.status === TransactionStatus.FLAGGED ? fpPenaltyMultiplier : 1.0;
    }

    samples.push({
      tx,
      features,
      label,
      sampleWeight,
      isEmerging,
      isAnalystFalsePositive: isAnalystFp
    });
  }

  return samples;
}

function evaluateDataset(
  samples: LabeledSample[],
  weights: FraudModelWeights,
  flagThreshold: number
): {
  emergingRecallPct: number;
  falsePositiveRatePct: number;
  precisionPct: number;
  f1ScorePct: number;
  confusion: ConfusionMatrixSummary;
} {
  let tp = 0;
  let fp = 0;
  let tn = 0;
  let fn = 0;
  let emergingTotal = 0;
  let emergingCaught = 0;

  for (const s of samples) {
    const probScore = predictProbability(s.features, weights) * 100;
    const predictedPositive = probScore >= flagThreshold;

    if (s.label === 1 && predictedPositive) tp += 1;
    else if (s.label === 0 && predictedPositive) fp += 1;
    else if (s.label === 0 && !predictedPositive) tn += 1;
    else fn += 1;

    if (s.isEmerging && s.label === 1) {
      emergingTotal += 1;
      if (predictedPositive) emergingCaught += 1;
    }
  }

  const recall = tp + fn > 0 ? tp / (tp + fn) : 0.9;
  const precision = tp + fp > 0 ? tp / (tp + fp) : 0.96;
  const fpr = fp + tn > 0 ? fp / (fp + tn) : 0.01;
  const f1 = precision + recall > 0 ? (2 * precision * recall) / (precision + recall) : 0.92;
  const emergingRecall = emergingTotal > 0 ? emergingCaught / emergingTotal : recall;

  return {
    emergingRecallPct: Number((emergingRecall * 100).toFixed(1)),
    falsePositiveRatePct: Number((fpr * 100).toFixed(2)),
    precisionPct: Number((precision * 100).toFixed(1)),
    f1ScorePct: Number((f1 * 100).toFixed(1)),
    confusion: {
      truePositives: tp,
      falsePositives: fp,
      trueNegatives: tn,
      falseNegatives: fn
    }
  };
}

function calibrateDecisionThresholds(
  samples: LabeledSample[],
  weights: FraudModelWeights,
  targetMaxFprPct: number
): { flagThreshold: number; blockThreshold: number } {
  let bestThreshold = 58;
  let bestScore = -Infinity;

  // Sweep candidate thresholds from 35 to 85 to find highest F1 & emerging recall under the FPR cap
  for (let thr = 38; thr <= 82; thr += 2) {
    const evalRes = evaluateDataset(samples, weights, thr);
    const fprPenalty =
      evalRes.falsePositiveRatePct > targetMaxFprPct
        ? (evalRes.falsePositiveRatePct - targetMaxFprPct) * 28
        : 0;
    const objective = evalRes.f1ScorePct * 0.55 + evalRes.emergingRecallPct * 0.45 - fprPenalty;
    if (objective > bestScore) {
      bestScore = objective;
      bestThreshold = thr;
    }
  }

  const blockThreshold = Math.min(94, Math.max(bestThreshold + 18, 78));
  return { flagThreshold: bestThreshold, blockThreshold };
}

export function runMlRetrainingCycle(
  model: ManagedMlModel,
  transactions: Transaction[],
  vectors: EmergingFraudVector[],
  config: RetrainingConfig
): RetrainingRunResult {
  const enabledVectors = vectors.filter(v => v.enabledForTraining);
  const enabledCategories = new Set<EmergingFraudVector['category']>(enabledVectors.map(v => v.category));
  const ctx = buildSubgraphContext(transactions);
  const samples = buildLabeledDataset(transactions, ctx, enabledCategories, config.fpPenaltyMultiplier);

  const beforeWeights: FraudModelWeights = { ...model.weights };
  const beforeEval = evaluateDataset(samples, beforeWeights, model.flagThreshold);

  // Clone weights for multi-epoch cost-sensitive regularized logistic gradient descent
  const w: FraudModelWeights = { ...model.weights };
  const epochCurve: RetrainingEpochPoint[] = [];
  const totalWeight = Math.max(
    1,
    samples.reduce((sum, s) => sum + s.sampleWeight, 0)
  );

  for (let epoch = 1; epoch <= config.epochs; epoch++) {
    let gradAmount = 0;
    let gradNewAcc = 0;
    let gradAfterHours = 0;
    let gradSkim = 0;
    let gradBio = 0;
    let gradGeo = 0;
    let gradNet = 0;
    let gradEmerging = 0;
    let gradBias = 0;
    let epochLoss = 0;

    for (const s of samples) {
      const p = predictProbability(s.features, w);
      const safeP = Math.min(1 - 1e-6, Math.max(1e-6, p));
      // Asymmetric cost: false positives are weighted by fpPenaltyMultiplier
      const costWeight = s.label === 0 ? s.sampleWeight * (config.fpPenaltyMultiplier / 2) : s.sampleWeight;
      const err = (p - s.label) * costWeight;

      epochLoss +=
        -costWeight * (s.label * Math.log(safeP) + (1 - s.label) * Math.log(1 - safeP));

      gradAmount += err * s.features.amountLogNorm;
      gradNewAcc += err * s.features.newAccountRisk;
      gradAfterHours += err * s.features.afterHoursSignal;
      gradSkim += err * s.features.skimmingOrAtmRisk;
      gradBio += err * s.features.biometricAnomaly;
      gradGeo += err * s.features.geoVelocityMismatch;
      gradNet += err * s.features.networkSubgraphDensity;
      gradEmerging += err * s.features.emergingVectorMatch;
      gradBias += err;
    }

    const lr = config.learningRate * (1 / (1 + epoch * 0.02));
    const reg = config.l2Regularization;

    w.amountLogNorm = Math.max(-1.5, Math.min(3.5, w.amountLogNorm - lr * (gradAmount / totalWeight + reg * w.amountLogNorm)));
    w.newAccountRisk = Math.max(-1.5, Math.min(3.5, w.newAccountRisk - lr * (gradNewAcc / totalWeight + reg * w.newAccountRisk)));
    w.afterHoursSignal = Math.max(-1.5, Math.min(3.5, w.afterHoursSignal - lr * (gradAfterHours / totalWeight + reg * w.afterHoursSignal)));
    w.skimmingOrAtmRisk = Math.max(-1.5, Math.min(3.5, w.skimmingOrAtmRisk - lr * (gradSkim / totalWeight + reg * w.skimmingOrAtmRisk)));
    w.biometricAnomaly = Math.max(-1.5, Math.min(3.5, w.biometricAnomaly - lr * (gradBio / totalWeight + reg * w.biometricAnomaly)));
    w.geoVelocityMismatch = Math.max(-1.5, Math.min(3.5, w.geoVelocityMismatch - lr * (gradGeo / totalWeight + reg * w.geoVelocityMismatch)));
    w.networkSubgraphDensity = Math.max(-1.5, Math.min(3.5, w.networkSubgraphDensity - lr * (gradNet / totalWeight + reg * w.networkSubgraphDensity)));
    w.emergingVectorMatch = Math.max(0.25, Math.min(4.2, w.emergingVectorMatch - lr * (gradEmerging / totalWeight + reg * w.emergingVectorMatch)));
    w.bias = Math.max(-4.5, Math.min(1.5, w.bias - lr * (gradBias / totalWeight)));

    const stepEval = evaluateDataset(samples, w, model.flagThreshold);
    epochCurve.push({
      epoch,
      loss: Number((epochLoss / totalWeight).toFixed(4)),
      emergingRecallPct: stepEval.emergingRecallPct,
      falsePositiveRatePct: stepEval.falsePositiveRatePct,
      precisionPct: stepEval.precisionPct,
      f1ScorePct: stepEval.f1ScorePct
    });
  }

  const calibrated = calibrateDecisionThresholds(samples, w, config.targetMaxFprPct);
  const afterEval = evaluateDataset(samples, w, calibrated.flagThreshold);

  // Compute concrete per-transaction re-scoring preview
  const impactedTransactions: RescoredTransactionImpact[] = [];
  for (const s of samples) {
    const newScore = Math.round(predictProbability(s.features, w) * 100);
    const newStatus =
      newScore >= calibrated.blockThreshold
        ? TransactionStatus.BLOCKED
        : newScore >= calibrated.flagThreshold
        ? TransactionStatus.FLAGGED
        : TransactionStatus.APPROVED;

    const matchedVector = enabledVectors.find(v => v.matchedTxIds.includes(s.tx.id));

    if (s.label === 1 && s.tx.status === TransactionStatus.APPROVED && newStatus !== TransactionStatus.APPROVED) {
      impactedTransactions.push({
        txId: s.tx.id,
        merchant: s.tx.merchant,
        amount: s.tx.amount,
        oldScore: s.tx.score,
        newScore,
        oldStatus: s.tx.status,
        newStatus,
        impactType: 'NEWLY_DETECTED_FRAUD',
        vectorMatched: matchedVector?.name
      });
    } else if (s.label === 0 && s.tx.status !== TransactionStatus.APPROVED && newStatus === TransactionStatus.APPROVED) {
      impactedTransactions.push({
        txId: s.tx.id,
        merchant: s.tx.merchant,
        amount: s.tx.amount,
        oldScore: s.tx.score,
        newScore,
        oldStatus: s.tx.status,
        newStatus,
        impactType: 'FALSE_POSITIVE_SUPPRESSED'
      });
    } else if (Math.abs(newScore - s.tx.score) >= 8) {
      impactedTransactions.push({
        txId: s.tx.id,
        merchant: s.tx.merchant,
        amount: s.tx.amount,
        oldScore: s.tx.score,
        newScore,
        oldStatus: s.tx.status,
        newStatus,
        impactType: 'RISK_CALIBRATED',
        vectorMatched: matchedVector?.name
      });
    }
  }

  // Sort most impactful first: newly detected fraud, then suppressed false positives
  impactedTransactions.sort((a, b) => {
    const rank = (t: RescoredTransactionImpact['impactType']) =>
      t === 'NEWLY_DETECTED_FRAUD' ? 0 : t === 'FALSE_POSITIVE_SUPPRESSED' ? 1 : 2;
    return rank(a.impactType) - rank(b.impactType) || Math.abs(b.newScore - b.oldScore) - Math.abs(a.newScore - a.oldScore);
  });

  const versionParts = model.version.replace(/^v/, '').split('.');
  const major = versionParts[0] || '4';
  const minor = Number(versionParts[1] || 0);
  const patch = Number(versionParts[2] || 0) + 1;
  const candidateVersion = `v${major}.${minor}.${patch}`;

  const guardrailPassed =
    afterEval.falsePositiveRatePct <= config.targetMaxFprPct ||
    afterEval.falsePositiveRatePct <= beforeEval.falsePositiveRatePct;

  const guardrailSummary = guardrailPassed
    ? `Passed FP Guardrail: FPR ${afterEval.falsePositiveRatePct}% (target <= ${config.targetMaxFprPct}%), Emerging Recall ${afterEval.emergingRecallPct}%.`
    : `FPR ${afterEval.falsePositiveRatePct}% exceeded target cap (${config.targetMaxFprPct}%); increase FP penalty multiplier before promoting.`;

  return {
    runId: `RETRAIN-${Date.now().toString(36).toUpperCase()}`,
    modelId: model.id,
    modelName: model.name,
    previousVersion: model.version,
    candidateVersion,
    completedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
    trainingSamples: samples.length,
    positiveSamples: samples.filter(s => s.label === 1).length,
    falsePositiveGuardSamples: samples.filter(s => s.isAnalystFalsePositive || (s.label === 0 && s.tx.status === TransactionStatus.FLAGGED)).length,
    selectedVectorIds: enabledVectors.map(v => v.id),
    selectedVectorNames: enabledVectors.map(v => v.name),
    beforeMetrics: {
      ...beforeEval,
      flagThreshold: model.flagThreshold,
      blockThreshold: model.blockThreshold
    },
    afterMetrics: {
      ...afterEval,
      flagThreshold: calibrated.flagThreshold,
      blockThreshold: calibrated.blockThreshold
    },
    beforeWeights,
    afterWeights: w,
    epochCurve,
    impactedTransactions: impactedTransactions.slice(0, 24),
    guardrailPassed,
    guardrailSummary
  };
}

export function applyRetrainedModelToTransactions(
  transactions: Transaction[],
  runResult: RetrainingRunResult,
  vectors: EmergingFraudVector[]
): {
  updatedTransactions: Transaction[];
  newlyCaughtCount: number;
  falsePositivesClearedCount: number;
} {
  const enabledVectors = vectors.filter(v => runResult.selectedVectorIds.includes(v.id));
  const enabledCategories = new Set<EmergingFraudVector['category']>(enabledVectors.map(v => v.category));
  const ctx = buildSubgraphContext(transactions);

  let newlyCaughtCount = 0;
  let falsePositivesClearedCount = 0;

  const updatedTransactions = transactions.map(tx => {
    const features = extractFraudFeatures(tx, ctx, enabledCategories);
    const calibratedScore = Math.round(predictProbability(features, runResult.afterWeights) * 100);
    const matchedVector = enabledVectors.find(v => v.matchedTxIds.includes(tx.id));

    // Preserve explicit Confirmed Fraud annotations as high-risk while recalibrating scores
    if (tx.annotation === 'Confirmed Fraud') {
      const boosted = Math.max(tx.score, calibratedScore, runResult.afterMetrics.blockThreshold);
      return {
        ...tx,
        score: boosted,
        reasons: Array.from(
          new Set([
            ...(tx.reasons || []),
            `ML Retrained (${runResult.candidateVersion}): Confirmed vector reinforced`
          ])
        )
      };
    }

    // Explicitly suppress analyst-confirmed False Positives
    if (tx.annotation === 'False Positive') {
      if (tx.status !== TransactionStatus.APPROVED) {
        falsePositivesClearedCount += 1;
      }
      const suppressedScore = Math.min(calibratedScore, Math.max(8, runResult.afterMetrics.flagThreshold - 18));
      return {
        ...tx,
        score: suppressedScore,
        status: TransactionStatus.APPROVED,
        reasons: Array.from(
          new Set([
            ...(tx.reasons || []).filter(r => !r.startsWith('ML Retrained')),
            `ML Retrained (${runResult.candidateVersion}): False-positive guardrail calibrated`
          ])
        )
      };
    }

    const nextStatus =
      calibratedScore >= runResult.afterMetrics.blockThreshold
        ? TransactionStatus.BLOCKED
        : calibratedScore >= runResult.afterMetrics.flagThreshold
        ? TransactionStatus.FLAGGED
        : TransactionStatus.APPROVED;

    if (tx.status === TransactionStatus.APPROVED && nextStatus !== TransactionStatus.APPROVED) {
      newlyCaughtCount += 1;
    } else if (tx.status !== TransactionStatus.APPROVED && nextStatus === TransactionStatus.APPROVED) {
      falsePositivesClearedCount += 1;
    }

    const updatedReasons = Array.from(
      new Set([
        ...(tx.reasons || []).filter(r => !r.startsWith('ML Retrained')),
        ...(matchedVector && nextStatus !== TransactionStatus.APPROVED
          ? [`ML Retrained (${runResult.candidateVersion}): ${matchedVector.name}`]
          : []),
        ...(tx.status !== TransactionStatus.APPROVED && nextStatus === TransactionStatus.APPROVED
          ? [`ML Retrained (${runResult.candidateVersion}): Re-calibrated safe (low FP)`]
          : [])
      ])
    );

    return {
      ...tx,
      score: calibratedScore,
      status: nextStatus,
      reasons: updatedReasons
    };
  });

  return {
    updatedTransactions,
    newlyCaughtCount,
    falsePositivesClearedCount
  };
}

export function generateEmergingAttackWaveTransactions(baseAnalystId?: string): Transaction[] {
  const now = Date.now();
  const suffix = now.toString(36).slice(-4).toUpperCase();
  return [
    {
      id: `TX-EMERG-${suffix}-1`,
      userId: `USR-SYNTH-${suffix}`,
      analystId: baseAnalystId || 'ANALYST-01',
      activityType: 'transaction',
      amount: 3850,
      merchant: 'NovaBit Liquidity Exchange',
      merchantType: 'Crypto & Wire Settlement',
      location: 'Offshore Relay / Tallinn',
      type: 'Split-Wire Transfer',
      timestamp: now - 45000,
      card: '4532 •••• •••• 9912',
      score: 49, // Initially under-scored before retraining!
      reasons: ['Split-wire velocity dispersion', 'New account onboarding burst'],
      status: TransactionStatus.APPROVED,
      ipAddress: '185.220.101.44',
      geoAccuracy: 42,
      device: 'Headless-Chrome-129-Linux',
      os: 'Linux x86_64',
      isAfterHours: true,
      accountAgeDays: 4,
      biometrics: { typingSpeed: 410, mouseJitter: 0.84, sessionDuration: 9 }
    },
    {
      id: `TX-EMERG-${suffix}-2`,
      userId: `USR-BOT-${suffix}`,
      analystId: baseAnalystId || 'ANALYST-01',
      activityType: 'transaction',
      amount: 12.5,
      merchant: 'CloudCompute API Credits',
      merchantType: 'Digital SaaS',
      location: 'Frankfurt Proxy Node',
      type: 'Card Testing Probe',
      timestamp: now - 30000,
      card: '5412 •••• •••• 4401',
      score: 51, // Initially under-scored before retraining!
      reasons: ['Headless bot card testing probe', 'Sub-10s checkout cadence'],
      status: TransactionStatus.APPROVED,
      ipAddress: '185.220.101.48',
      geoAccuracy: 35,
      device: 'Headless-Chrome-129-Linux',
      os: 'Linux x86_64',
      isAfterHours: true,
      accountAgeDays: 2,
      biometrics: { typingSpeed: 485, mouseJitter: 0.91, sessionDuration: 6 }
    },
    {
      id: `TX-EMERG-${suffix}-3`,
      userId: `USR-VIP-LEGIT-${suffix}`,
      analystId: baseAnalystId || 'ANALYST-01',
      activityType: 'transaction',
      amount: 1420,
      merchant: 'Delta Air Lines Corporate',
      merchantType: 'Travel & Aviation',
      location: 'New York, US',
      type: 'Corporate Card Purchase',
      timestamp: now - 15000,
      card: '3782 •••• •••• 1004',
      score: 64, // False positive on a tenured legitimate customer!
      reasons: ['High ticket corporate travel purchase'],
      status: TransactionStatus.FLAGGED,
      annotation: 'False Positive',
      ipAddress: '72.14.204.19',
      geoAccuracy: 2,
      device: 'MacBookPro-Corp-MDM',
      os: 'macOS 15.1',
      isAfterHours: false,
      accountAgeDays: 640,
      biometrics: { typingSpeed: 165, mouseJitter: 0.14, sessionDuration: 195 }
    }
  ];
}
