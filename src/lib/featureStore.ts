import { 
  FeatureViewDefinition, 
  DataPipelineSecurityPolicy, 
  PipelineProtectionEvent, 
  PipelineHealthStats,
  Transaction 
} from '../../types';

export const INITIAL_FEATURE_VIEWS: FeatureViewDefinition[] = [
  {
    id: 'fv-user-velocity-tecton',
    name: 'user_transaction_velocity_aggregations',
    platform: 'Tecton',
    entity: 'user_id',
    category: 'Velocity & Aggregations',
    sourceType: 'Stream',
    streamSource: 'Kafka: prod-cyber-transactions.v2',
    onlineStore: 'Redis Cluster (AES-256)',
    offlineStore: 'Parquet / Lakehouse',
    freshnessStatus: 'Fresh',
    currentLagSeconds: 0.18,
    throughputPerSec: 4250,
    materializationSchedule: 'Continuous Streaming (Sub-second)',
    lastMaterialized: Date.now() - 1000 * 12,
    isQuarantined: false,
    pointInTimeCorrect: true,
    aggregationWindows: ['1m', '5m', '30m', '24h', '7d'],
    features: [
      { name: 'tx_count_30m', type: 'INT64', description: 'Total transaction count in last 30 minutes', freshnessSlaMinutes: 1, encrypted: false, sampleValue: 7 },
      { name: 'total_amount_usd_30m', type: 'FLOAT', description: 'Cumulative dollar amount spent in last 30 mins', freshnessSlaMinutes: 1, encrypted: false, sampleValue: 3450.50 },
      { name: 'distinct_merchants_24h', type: 'INT64', description: 'Count of unique merchant IDs transacted with in 24 hours', freshnessSlaMinutes: 5, encrypted: false, sampleValue: 4 },
      { name: 'max_single_tx_7d', type: 'FLOAT', description: 'Largest transaction amount in trailing 7 days', freshnessSlaMinutes: 15, encrypted: false, sampleValue: 12000.00 },
      { name: 'avg_velocity_delta_stddev', type: 'FLOAT', description: 'Standard deviation of inter-transaction arrival interval', freshnessSlaMinutes: 2, encrypted: false, sampleValue: 1.42 }
    ],
    validationRules: [
      { ruleId: 'rule-range-tx-count', type: 'range', name: 'tx_count_30m < 500', status: 'Passed', details: 'Normal human velocity boundary check', threshold: '< 500' },
      { ruleId: 'rule-amount-non-negative', type: 'not_null', name: 'total_amount_usd_30m >= 0', status: 'Passed', details: 'Positive currency amount assertion' },
      { ruleId: 'rule-drift-stddev', type: 'drift_bound', name: 'stddev_delta < 5.0', status: 'Passed', details: 'Behavioral interval variance bound', threshold: '< 5.0 sigma' }
    ]
  },
  {
    id: 'fv-card-profile-feast',
    name: 'card_pan_security_profile',
    platform: 'Feast',
    entity: 'card_pan',
    category: 'Behavioral & Profile',
    sourceType: 'Stream',
    streamSource: 'Google Pub/Sub: authorization-telemetry',
    onlineStore: 'Redis Cluster (AES-256)',
    offlineStore: 'BigQuery',
    freshnessStatus: 'Fresh',
    currentLagSeconds: 0.35,
    throughputPerSec: 6800,
    materializationSchedule: 'Incremental Batch (Every 5 mins)',
    lastMaterialized: Date.now() - 1000 * 60 * 3,
    isQuarantined: false,
    pointInTimeCorrect: true,
    features: [
      { name: 'card_hash_masked', type: 'STRING', description: 'AES-256 CMEK encrypted Card Identifier', freshnessSlaMinutes: 1, encrypted: true, sampleValue: 'c7a8...92d1' },
      { name: 'card_risk_tier', type: 'STRING', description: 'Issuer baseline card tier: HighRisk / Tier1 / Standard', freshnessSlaMinutes: 60, encrypted: false, sampleValue: 'Standard' },
      { name: 'historical_chargeback_count', type: 'INT64', description: 'Total lifetime dispute and chargeback records', freshnessSlaMinutes: 1440, encrypted: false, sampleValue: 0 },
      { name: 'cross_border_velocity_ratio', type: 'FLOAT', description: 'Ratio of cross-border to domestic spend volume in 30d', freshnessSlaMinutes: 10, encrypted: false, sampleValue: 0.12 },
      { name: 'card_not_present_ratio', type: 'FLOAT', description: 'Percentage of CNP vs Chip/EMV transactions', freshnessSlaMinutes: 10, encrypted: false, sampleValue: 0.85 }
    ],
    validationRules: [
      { ruleId: 'rule-card-chargeback-bound', type: 'range', name: 'historical_chargeback_count < 100', status: 'Passed', details: 'Chargeback anomaly ceiling' },
      { ruleId: 'rule-cross-border-ratio', type: 'range', name: 'cross_border_velocity_ratio <= 1.0', status: 'Passed', details: 'Ratio bound check 0.0 to 1.0' },
      { ruleId: 'rule-encryption-active', type: 'format', name: 'card_hash_masked is_encrypted', status: 'Passed', details: 'FIPS 140-2 compliance verification' }
    ]
  },
  {
    id: 'fv-ip-geo-risk-tecton',
    name: 'ip_geo_velocity_and_trust_vector',
    platform: 'Tecton',
    entity: 'ip_address',
    category: 'Network & Geo',
    sourceType: 'OnDemand',
    streamSource: 'Tecton Real-Time On-Demand Transformation + MaxMind ASN',
    onlineStore: 'Bigtable (CMEK)',
    offlineStore: 'Snowflake',
    freshnessStatus: 'Fresh',
    currentLagSeconds: 0.05,
    throughputPerSec: 12400,
    materializationSchedule: 'Real-Time Request Time Calculation',
    lastMaterialized: Date.now() - 1000 * 5,
    isQuarantined: false,
    pointInTimeCorrect: true,
    aggregationWindows: ['10m', '1h', '24h'],
    features: [
      { name: 'ip_speed_over_ground_kmh', type: 'FLOAT', description: 'Calculated travel speed from prior transaction coordinates', freshnessSlaMinutes: 0, encrypted: false, sampleValue: 34.2 },
      { name: 'is_vpn_tor_datacenter', type: 'BOOL', description: 'Real-time proxy/anonymizer detection flag', freshnessSlaMinutes: 5, encrypted: false, sampleValue: 'false' },
      { name: 'ip_subnet_user_collision_count', type: 'INT64', description: 'Count of distinct customer accounts transacting from /24 subnet in 1h', freshnessSlaMinutes: 1, encrypted: false, sampleValue: 2 },
      { name: 'asn_threat_reputation_score', type: 'FLOAT', description: 'BGP Autonomous System reputation index (0.0 to 100.0)', freshnessSlaMinutes: 60, encrypted: false, sampleValue: 12.5 },
      { name: 'country_mismatch_flag', type: 'BOOL', description: 'Mismatch between billing address country and IP geo country', freshnessSlaMinutes: 0, encrypted: false, sampleValue: 'false' }
    ],
    validationRules: [
      { ruleId: 'rule-speed-physics-check', type: 'range', name: 'ip_speed_over_ground_kmh < 1200.0', status: 'Passed', details: 'Sub-sonic physical travel assertion (< 1200 km/h)' },
      { ruleId: 'rule-asn-score-range', type: 'range', name: 'asn_threat_reputation_score BETWEEN 0.0 AND 100.0', status: 'Passed', details: 'Valid probability bounds' }
    ]
  },
  {
    id: 'fv-merchant-embedding-feast',
    name: 'merchant_forensic_embeddings_feast',
    platform: 'Feast',
    entity: 'merchant_id',
    category: 'ML Embeddings',
    sourceType: 'Batch',
    streamSource: 'Lakehouse Delta / Snowflake Daily Batch Ingestion',
    onlineStore: 'Redis Cluster (AES-256)',
    offlineStore: 'Parquet / Lakehouse',
    freshnessStatus: 'Fresh',
    currentLagSeconds: 1.20,
    throughputPerSec: 1850,
    materializationSchedule: 'Scheduled Batch (Hourly)',
    lastMaterialized: Date.now() - 1000 * 60 * 45,
    isQuarantined: false,
    pointInTimeCorrect: true,
    features: [
      { name: 'merchant_cluster_embedding_vector', type: 'VECTOR', description: '128-dim dense embedding representing merchant risk behavior', freshnessSlaMinutes: 60, encrypted: false, sampleValue: '[0.042, -0.198, 0.812, ...]' },
      { name: 'merchant_return_rate_30d', type: 'FLOAT', description: 'Trailing 30-day refund and return ratio', freshnessSlaMinutes: 120, encrypted: false, sampleValue: 0.038 },
      { name: 'merchant_velocity_spike_factor', type: 'FLOAT', description: 'Current hourly volume relative to 90-day moving average', freshnessSlaMinutes: 15, encrypted: false, sampleValue: 1.08 },
      { name: 'merchant_high_risk_mcc_flag', type: 'BOOL', description: 'MCC belongs to regulatory elevated risk category', freshnessSlaMinutes: 1440, encrypted: false, sampleValue: 'false' }
    ],
    validationRules: [
      { ruleId: 'rule-vector-dimension', type: 'format', name: 'embedding.dimension == 128', status: 'Passed', details: 'Strict vector dimensionality validation' },
      { ruleId: 'rule-return-rate-ceiling', type: 'range', name: 'merchant_return_rate_30d <= 1.0', status: 'Passed', details: 'Percentage bound assertion' }
    ]
  },
  {
    id: 'fv-device-fingerprint-tecton',
    name: 'device_behavioral_fingerprint_stream',
    platform: 'Tecton',
    entity: 'device_id',
    category: 'Behavioral & Profile',
    sourceType: 'Stream',
    streamSource: 'Kafka: client-telemetry-beacon',
    onlineStore: 'Redis Cluster (AES-256)',
    offlineStore: 'BigQuery',
    freshnessStatus: 'Fresh',
    currentLagSeconds: 0.12,
    throughputPerSec: 8900,
    materializationSchedule: 'Real-Time Sliding Window',
    lastMaterialized: Date.now() - 1000 * 8,
    isQuarantined: false,
    pointInTimeCorrect: true,
    aggregationWindows: ['5m', '1h', '7d'],
    features: [
      { name: 'device_user_id_switch_count_24h', type: 'INT64', description: 'Number of distinct users logging in from single device identifier', freshnessSlaMinutes: 1, encrypted: false, sampleValue: 1 },
      { name: 'device_os_emulator_probability', type: 'FLOAT', description: 'Heuristic detection score for Android/iOS virtualization/emulator', freshnessSlaMinutes: 5, encrypted: false, sampleValue: 0.02 },
      { name: 'canvas_hash_entropy', type: 'FLOAT', description: 'Browser hardware canvas rendering uniqueness entropy', freshnessSlaMinutes: 30, encrypted: false, sampleValue: 8.94 },
      { name: 'keystroke_biometric_flight_variance', type: 'FLOAT', description: 'Typing cadence flight-time variance score', freshnessSlaMinutes: 2, encrypted: false, sampleValue: 0.045 }
    ],
    validationRules: [
      { ruleId: 'rule-emulator-prob-range', type: 'range', name: 'device_os_emulator_probability BETWEEN 0.0 AND 1.0', status: 'Passed', details: 'Probability score boundary' },
      { ruleId: 'rule-device-switch-ceiling', type: 'range', name: 'device_user_id_switch_count_24h < 20', status: 'Passed', details: 'Device farming / credential stuffing detection threshold' }
    ]
  }
];

export const INITIAL_PIPELINE_POLICIES: DataPipelineSecurityPolicy[] = [
  {
    id: 'pol-anti-poisoning-feast',
    name: 'Adversarial Data Poisoning & Spike Interceptor',
    category: 'Anti-Poisoning',
    enabled: true,
    action: 'Quarantine & Alert',
    triggerCount: 14,
    description: 'Intercepts anomalous feature injections exceeding 6-sigma from historical rolling baselines before materialization into Feast online Redis store.',
    ruleCode: 'FEAST_ASSERT_DISTRIBUTION_6SIGMA'
  },
  {
    id: 'pol-pit-correctness-tecton',
    name: 'Tecton Point-In-Time Correctness & Zero-Leakage Join',
    category: 'Point-In-Time Correctness',
    enabled: true,
    action: 'Block Ingestion',
    triggerCount: 8,
    description: 'Enforces strict time-travel timestamp fencing to guarantee feature values served to inference models contain zero future information.',
    ruleCode: 'TECTON_AS_OF_TIMESTAMP_BARRIER'
  },
  {
    id: 'pol-schema-guard',
    name: 'Strict Schema Evolution & Type Mutation Guard',
    category: 'Schema Guard',
    enabled: true,
    action: 'Block Ingestion',
    triggerCount: 3,
    description: 'Prevents untyped or unverified schema alterations from upstream Kafka / Delta tables from polluting the Feast feature registry.',
    ruleCode: 'FEAST_STRICT_SCHEMA_ENFORCEMENT'
  },
  {
    id: 'pol-freshness-sla',
    name: 'Feature Freshness SLA & Lag Auto-Mitigator',
    category: 'Freshness SLA',
    enabled: true,
    action: 'Fallback Default',
    triggerCount: 21,
    description: 'Monitors streaming ingestion lag; automatically fails over to deterministic cached safe defaults if stream lag exceeds 2.0 seconds.',
    ruleCode: 'TECTON_MAX_LAG_CIRCUIT_BREAKER'
  },
  {
    id: 'pol-cmek-online-store',
    name: 'CMEK AES-256 Online Store Feature Table Encryption',
    category: 'CMEK Encryption',
    enabled: true,
    action: 'Log & Trace',
    triggerCount: 0,
    description: 'Enforces hardware security module (Cloud KMS) key encryption on all Redis/Bigtable feature cache records at rest.',
    ruleCode: 'AES_256_CMEK_REDIS_FEATURE_ENCRYPTION'
  }
];

export const INITIAL_PIPELINE_EVENTS: PipelineProtectionEvent[] = [
  {
    id: 'evt-pip-101',
    timestamp: Date.now() - 1000 * 60 * 18,
    pipelineTool: 'Tecton',
    eventType: 'POISONING_BLOCKED',
    severity: 'CRITICAL',
    targetFeatureView: 'user_transaction_velocity_aggregations',
    details: 'Blocked synthetic velocity burst (+920 txs in 200ms) attempting to poison rolling 30m velocity features.',
    mitigation: 'Isolated stream partition, dropped malicious packets, triggered SOC alert.'
  },
  {
    id: 'evt-pip-102',
    timestamp: Date.now() - 1000 * 60 * 42,
    pipelineTool: 'Feast',
    eventType: 'POINT_IN_TIME_LEAK_PREVENTED',
    severity: 'WARNING',
    targetFeatureView: 'card_pan_security_profile',
    details: 'Point-in-time join barrier detected 14 record timestamps in offline training dataset postdating the label event timestamp.',
    mitigation: 'Adjusted as-of timestamp window to prevent label leakage during batch feature extraction.'
  },
  {
    id: 'evt-pip-103',
    timestamp: Date.now() - 1000 * 60 * 110,
    pipelineTool: 'Tecton',
    eventType: 'SCHEMA_VIOLATION_INTERCEPTED',
    severity: 'WARNING',
    targetFeatureView: 'device_behavioral_fingerprint_stream',
    details: 'Upstream stream emitted unexpected string payload for field "canvas_hash_entropy" (expected FLOAT).',
    mitigation: 'Schema guard rejected untyped payload, routed to dead-letter queue, feature view preserved.'
  },
  {
    id: 'evt-pip-104',
    timestamp: Date.now() - 1000 * 60 * 240,
    pipelineTool: 'Feast',
    eventType: 'MATERIALIZATION_COMPLETED',
    severity: 'INFO',
    targetFeatureView: 'merchant_forensic_embeddings_feast',
    details: 'Materialized 28,450 merchant vector embeddings from Lakehouse into Redis online cluster in 1.42s.',
    mitigation: 'Zero downtime hot-swap in Redis Cluster cache.'
  }
];

export const INITIAL_PIPELINE_STATS: PipelineHealthStats = {
  activeFeatureViews: 5,
  onlineStoreP99LatencyMs: 1.85,
  totalThroughputPerSec: 34200,
  quarantinedFeatures: 0,
  preventedPoisoningCount: 14,
  dataLeakageChecksPassed: 2840,
  feastVersion: 'v0.42.1-fips',
  tectonVersion: 'v1.4.8-enterprise',
  encryptionStatus: 'AES-256 CMEK Active',
  activeTransformations: 18,
  totalEntitiesCount: 142500
};

/**
 * Calculates point-in-time features for a given transaction using simulated Feast / Tecton online store.
 */
export function extractFeaturesForTransaction(tx: Transaction, _views?: FeatureViewDefinition[]) {
  const amount = tx.amount || 150;
  const score = tx.score || 50;
  
  // Calculate simulated derived features
  const calculated = {
    entity: tx.userId || 'USER-UNKNOWN',
    timestamp: tx.timestamp || Date.now(),
    features: {
      'user_transaction_velocity_aggregations.tx_count_30m': Math.min(25, Math.floor(score / 4) + 1),
      'user_transaction_velocity_aggregations.total_amount_usd_30m': amount * 1.8,
      'user_transaction_velocity_aggregations.distinct_merchants_24h': Math.min(8, Math.floor(score / 15) + 1),
      'card_pan_security_profile.cross_border_velocity_ratio': score > 70 ? 0.85 : 0.05,
      'ip_geo_velocity_and_trust_vector.ip_speed_over_ground_kmh': score > 80 ? 940.0 : 42.5,
      'ip_geo_velocity_and_trust_vector.is_vpn_tor_datacenter': score > 75,
      'device_behavioral_fingerprint_stream.device_user_id_switch_count_24h': score > 85 ? 4 : 1,
      'merchant_forensic_embeddings_feast.merchant_velocity_spike_factor': score > 70 ? 2.45 : 1.02
    },
    latencyMs: 1.4,
    source: 'Feast & Tecton Unified Online Cache (Redis)',
    pointInTimeValid: true,
    cmekEncrypted: true
  };

  return calculated;
}
