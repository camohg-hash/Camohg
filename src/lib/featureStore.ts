export interface FeatureViewDefinition {
  id: string;
  name: string;
  engine: "Feast" | "Tecton";
  entity: string;
  onlineStore: "Redis Cluster" | "DynamoDB" | "Bigtable";
  ttlMinutes: number;
  freshnessMs: number;
  driftScore: number;
  encryption: "CMEK AES-256-GCM";
  status: "Healthy" | "Quarantined" | "Degraded";
  features: string[];
}

export interface PipelineSecurityPolicy {
  id: string;
  name: string;
  scope: "Ingest" | "Feature Store" | "Training" | "Serving";
  enforced: boolean;
  description: string;
  blockedAttempts: number;
}

export const INITIAL_FEATURE_VIEWS: FeatureViewDefinition[] = [
  {
    id: "FV-VEL-01",
    name: "card_velocity_realtime_5m",
    engine: "Tecton",
    entity: "card_token",
    onlineStore: "Redis Cluster",
    ttlMinutes: 15,
    freshnessMs: 14,
    driftScore: 0.04,
    encryption: "CMEK AES-256-GCM",
    status: "Healthy",
    features: ["tx_count_5m", "tx_sum_5m", "unique_merchants_15m", "decline_burst_ratio"],
  },
  {
    id: "FV-BIO-02",
    name: "session_biometrics_online",
    engine: "Feast",
    entity: "user_session_id",
    onlineStore: "Bigtable",
    ttlMinutes: 60,
    freshnessMs: 22,
    driftScore: 0.07,
    encryption: "CMEK AES-256-GCM",
    status: "Healthy",
    features: ["typing_cadence_z", "mouse_jitter_entropy", "scroll_acceleration_p95"],
  },
  {
    id: "FV-GNN-03",
    name: "device_graph_neighborhood",
    engine: "Tecton",
    entity: "device_fingerprint",
    onlineStore: "Redis Cluster",
    ttlMinutes: 120,
    freshnessMs: 31,
    driftScore: 0.11,
    encryption: "CMEK AES-256-GCM",
    status: "Healthy",
    features: ["shared_accounts_24h", "ip_asn_entropy", "pagerank_risk_2hop"],
  },
  {
    id: "FV-AML-04",
    name: "corridor_structuring_rollup",
    engine: "Feast",
    entity: "account_id",
    onlineStore: "DynamoDB",
    ttlMinutes: 1440,
    freshnessMs: 48,
    driftScore: 0.05,
    encryption: "CMEK AES-256-GCM",
    status: "Healthy",
    features: ["sub_threshold_wire_cnt_7d", "high_risk_corridor_ratio", "counterparty_fanout"],
  },
];

export const INITIAL_PIPELINE_POLICIES: PipelineSecurityPolicy[] = [
  {
    id: "POL-SCHEMA",
    name: "Strict Avro/Protobuf Schema Enforcement",
    scope: "Ingest",
    enforced: true,
    description: "Rejects malformed payloads and unexpected null/NaN feature poisoning at Kafka ingress.",
    blockedAttempts: 142,
  },
  {
    id: "POL-POISON",
    name: "Statistical Label-Flip & Poisoning Guard",
    scope: "Training",
    enforced: true,
    description: "Quarantines training batches exhibiting >3.5 sigma label distribution shift.",
    blockedAttempts: 19,
  },
  {
    id: "POL-PII-MASK",
    name: "Deterministic PAN/SSN Tokenization Gate",
    scope: "Feature Store",
    enforced: true,
    description: "Blocks raw PCI/PII attributes from materializing into online Redis or Bigtable stores.",
    blockedAttempts: 64,
  },
  {
    id: "POL-EXTRACT",
    name: "Model Extraction & Query-Rate Throttling",
    scope: "Serving",
    enforced: true,
    description: "Detects systematic boundary probing against scoring APIs and applies adaptive jitter.",
    blockedAttempts: 311,
  },
];
