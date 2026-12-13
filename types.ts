
export enum TransactionStatus {
  APPROVED = 'approved',
  FLAGGED = 'flagged',
  BLOCKED = 'blocked'
}

export type ActivityType = 'transaction' | 'login';

export type AnnotationStatus = 'False Positive' | 'Confirmed Fraud' | 'Under Review' | 'Suspicious' | 'Critical' | 'Escalation';

export interface Transaction {
  id: string;
  userId: string;
  activityType: ActivityType;
  amount: number;
  merchant: string;
  merchantType: string;
  location: string;
  type: string;
  timestamp: number;
  card: string;
  score: number;
  reasons: string[];
  status: TransactionStatus;
  annotation?: AnnotationStatus;
  annotationNotes?: string;
  // New forensic fields
  ipAddress: string;
  geoAccuracy: number; // radius in km
  device: string;
  os: string;
  isSkimmingRisk?: boolean;
  isPinCompromised?: boolean;
  isAfterHours?: boolean;
  isNetworkAlerted?: boolean;
  atmData?: {
    insertionRetries: number;
    insertionTiming: number; // ms
    atmLocationId: string;
    isShimmingDetected: boolean;
    rapidSuccessionCount: number;
    pinAttempts: number;
  };
  // Behavioral Biometrics
  biometrics?: {
    typingSpeed: number; // chars per minute
    mouseJitter: number; // normalized 0-1
    sessionDuration: number; // seconds
  };
  integrityHash?: string; // SHA-256 hash for data integrity
  cmekKeyId?: string; // Reference to the CMEK key version used for encryption
  accountAgeDays: number; // Age of the account in days
  isEncrypted?: boolean;
  analystId?: string; // ID of the analyst monitoring this transaction
  batchId?: string;
  batchName?: string;
  // User requested integrated features
  accountNumber?: string;
  customerName?: string;
  bank?: string;
  transactionType?: string;
  channel?: string;
  fraudType?: string;
  loginAttempts?: number;
  date?: string;
  time?: string;
}

export enum Role {
  ANALYST = 'analyst',
  SENIOR_ANALYST = 'senior_analyst',
  AUDITOR = 'auditor',
  ADMIN = 'administrator'
}

export interface Group {
  id: string;
  name: string;
  description: string;
  members: string[]; // Analyst IDs
  roles: string[]; // Roles assigned to this group
  createdAt: number;
}

export interface Analyst {
  id: string;
  name: string;
  role: Role;
  roleLabel?: string;
  title?: string;
  clearance: number;
  location: {
    city: string;
    coords: { lat: number; lng: number };
  };
  avatarColor?: string;
  sessionToken?: string;
  groupIds?: string[]; // IDs of groups this analyst belongs to
}

export const isSeniorAnalyst = (analyst: Analyst | null | undefined): boolean => {
  if (!analyst) return false;
  if (analyst.role === Role.ADMIN || (analyst.role as string) === 'ADMIN' || (analyst.role as string) === 'admin') {
    return true;
  }
  if (analyst.role === Role.SENIOR_ANALYST || (analyst.role as string) === 'senior_analyst') {
    return true;
  }
  const label = (analyst.roleLabel || '').toLowerCase();
  const name = (analyst.name || '').toLowerCase();
  const title = (analyst.title || '').toLowerCase();
  if (label.includes('senior') || name.includes('senior') || title.includes('senior') || label.includes('admin') || title.includes('admin')) {
    return true;
  }
  if (analyst.clearance >= 4) {
    return true;
  }
  return false;
};

export const ADMIN_SPACE_ALLOWLIST = ['Camohg 1', 'Camohg 2', 'Camohg 3'] as const;

export const isAuthorizedForAdminSpace = (
  analyst: Analyst | null | undefined
): boolean => {
  if (!analyst) return false;
  const normalizedName = (analyst.name || '').trim().toLowerCase();
  const normalizedId = (analyst.id || '').trim().toLowerCase();

  const allowedNames = new Set(['camohg 1', 'camohg 2', 'camohg 3']);
  const allowedIds = new Set([
    'camohg1@gmail.com',
    'camohg2@gmail.com',
    'camohg3@gmail.com',
    'an-admin',
    'an-audit',
    'an-sr-analyst'
  ]);

  if (allowedNames.has(normalizedName)) {
    return true;
  }
  // If id matches one of the three Camohg accounts AND name hasn't been switched to a different non-Camohg agent
  if (allowedIds.has(normalizedId) && normalizedName.startsWith('camohg')) {
    return true;
  }
  return false;
};

export interface SecurityLog {
  id: string;
  timestamp: number;
  event: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  analystId?: string;
  details: string;
  ipAddress?: string;
  settingKey?: string;
  previousValue?: string;
  newValue?: string;
}

export type SettingsAuditEventType = 'READ_ONLY' | 'MODIFICATION';

export interface SettingsAuditLog {
  id: string;
  timestamp: number;
  settingCategory: string;
  settingKey: string;
  settingName: string;
  previousValue: string;
  newValue: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  analystId: string;
  analystName?: string;
  analystRole?: string;
  reason?: string;
  ipAddress?: string;
  integrityHash?: string;
  actionType?: SettingsAuditEventType;
}

export interface SecurityAlert {
  id: string;
  type: TransactionStatus;
  message: string;
  timestamp: string;
  transaction: Transaction;
  read?: boolean;
  acknowledged?: boolean;
  severity?: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  riskScore?: number;
  reasons?: string[];
  caseCreated?: boolean;
}

export interface DashboardStats {
  total: number;
  flagged: number;
  blocked: number;
  accuracy: number;
  volume: number;
}

export interface RiskFactor {
  factor: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
}

export interface Connector {
  id: string;
  name: string;
  status: 'Connected' | 'Standby' | 'Disconnected';
  icon: string; // Icon name from lucide-react
  color: string;
  version: string;
  lastSync?: string;
  config: {
    endpoint?: string;
    apiKey?: string;
    syncInterval?: number;
  };
}

export interface CMEKConfig {
  keyProvider: 'Google Cloud KMS' | 'AWS KMS' | 'Azure Key Vault' | 'HashiCorp Vault';
  keyUri: string;
  serviceAccount: string;
  status: 'Active' | 'Rotating' | 'Disabled' | 'Error';
  lastRotation: number;
  rotationPeriodDays: number;
  encryptionAlgorithm: string;
}

export interface IAMPolicy {
  role: string;
  members: string[];
  condition?: string;
}

export interface VPCServicePerimeter {
  id: string;
  name: string;
  status: 'Enforced' | 'Dry Run' | 'Disabled';
  resources: string[];
  restrictedServices: string[];
  accessLevels: string[];
  lastUpdated: number;
}

export interface AIAnalysisResult {
  riskLevel: 'Low' | 'Medium' | 'High' | 'Critical';
  classification: 'false positive' | 'true positive' | 'false negative' | 'suspicious' | 'inconclusive' | 'potential fraud' | 'critical';
  confidence: number;
  forensicSummary: string;
  keyRiskFactors: RiskFactor[];
  recommendedAction: string;
  behavioralInsight: string;
}

export enum CaseStatus {
  OPEN = 'open',
  IN_PROGRESS = 'in_progress',
  RESOLVED = 'resolved',
  ESCALATED = 'escalated'
}

export interface Case {
  id: string;
  transactionId: string;
  status: CaseStatus;
  assignedTo?: string; // Analyst ID
  assignedGroupId?: string; // ID of the group this case is assigned to
  openedAt: number;
  updatedAt: number;
  evidence: string[]; // IDs of related transactions or evidence logs
  notes: string[];
  integrityHash?: string;
  aiAnalysis?: AIAnalysisResult;
}

export interface ComplianceStatus {
  id: string;
  framework: string;
  status: 'Compliant' | 'Non-Compliant' | 'Partial' | 'Under Audit';
  lastAudit: number;
  nextAudit: number;
  score: number;
  controls: {
    id: string;
    name: string;
    status: 'Pass' | 'Fail' | 'N/A';
    description: string;
  }[];
}

export interface DataSubjectRequest {
  id: string;
  userId: string;
  type: 'Access' | 'Deletion' | 'Portability' | 'Rectification';
  status: 'Pending' | 'In Progress' | 'Completed' | 'Rejected';
  requestedAt: number;
  completedAt?: number;
}

export interface ApiEndpoint {
  id: string;
  path: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  description: string;
  status: 'Active' | 'Deprecated' | 'Zombie' | 'Shadow';
  lastAccessed: number;
  version: string;
  isAuthenticated: boolean;
  tags: string[];
  owner: string;
}

export type DlpStatus = 'Monitoring' | 'Interdicted' | 'Alerted' | 'Safe';

export interface DlpEvent {
  id: string;
  timestamp: number;
  analystId: string;
  type: 'Keystroke' | 'File Transfer' | 'Cloud Upload' | 'Email';
  content: string;
  sensitiveDataDetected: string[];
  status: DlpStatus;
  destination?: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
}

export interface MalwareEvent {
  id: string;
  timestamp: number;
  fileName: string;
  status: 'Infected' | 'Clean' | 'Quarantined';
  threatType?: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  hash: string;
  actionTaken: string;
  engineUsed?: string;
  detectionMethod?: string;
  remediationStatus?: string;
}

export interface AntivirusConfig {
  liveProtection: boolean;
  heuristicScanning: boolean;
  cloudAssisted: boolean;
  autoQuarantine: boolean;
  scanInterval: number;
  engineVersion: string;
  databaseVersion: string;
}

export interface IntrusionEvent {
  id: string;
  timestamp: number;
  type: 'Brute Force' | 'Port Scan' | 'Lateral Movement' | 'DDoS' | 'SQL Injection' | 'Unauthorized Access';
  sourceIp: string;
  targetResource: string;
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  status: 'Detected' | 'Blocked' | 'Mitigated' | 'Monitored';
  details: string;
}

export interface IdsRule {
  id: string;
  name: string;
  description: string;
  isEnabled: boolean;
  action: 'Alert' | 'Block' | 'Log';
  threshold?: number;
}

export interface UserBehaviorProfile {
  userId: string;
  baselineTypingSpeed: number;
  baselineMouseJitter: number;
  commonLocations: string[];
  commonDevices: string[];
  normalHours: number[]; // 0-23
  riskScore: number;
  riskTrend: 'up' | 'down' | 'stable';
  lastActivity: number;
}

export interface BehavioralAnomaly {
  id: string;
  userId: string;
  timestamp: number;
  type: 'Impossible Travel' | 'New Device' | 'Unusual Hours' | 'Velocity Spike' | 'Credential Stuffing' | 'Typing Pattern Shift';
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  description: string;
  evidence: any;
}

export interface UebaStats {
  activeUsers: number;
  flaggedEntities: number;
  anomalyDistribution: Record<string, number>;
  riskHeatmap: { hour: number; day: number; count: number }[];
}

export interface ThreatActor {
  id: string;
  name: string;
  aliases: string[];
  description: string;
  motivation: 'Financial' | 'Political' | 'Espionage' | 'Ideological' | 'Industrial' | 'Chaos';
  origin?: string;
  targetedIndustries: string[];
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  ttps: {
    tactics: string[];
    techniques: string[];
  };
  intelLinks: {
    label: string;
    url: string;
  }[];
  lastActivity: number;
  isBlocked?: boolean;
}

export type AmlRiskLevel = 'Low' | 'Medium' | 'High' | 'Critical';
export type AmlCaseStatus = 'Pending' | 'Flagged' | 'SAR Filed' | 'Cleared' | 'Under Investigation';

export interface FundFlow {
  id: string;
  source: string;
  target: string;
  amount: number;
  timestamp: number;
  type: string;
  riskScore: number;
}

export interface AmlCase {
  id: string;
  userId: string;
  userName: string;
  riskLevel: AmlRiskLevel;
  status: AmlCaseStatus;
  detectedAt: number;
  updatedAt: number;
  indicators: string[];
  totalVolume: number;
  transactionCount: number;
  assignedAnalyst?: string;
  notes: string[];
  pepStatus: boolean;
  sanctionMatch: boolean;
  flowRoutes?: FundFlow[];
}

export interface AmlStats {
  activeInvestigations: number;
  sarFiledCount: number;
  totalLaunderingRisk: number;
  flaggedVolume: number;
}

export interface CsvBatch {
  id: string;
  filename: string;
  timestamp: number;
  recordCount: number;
  analystId: string;
}

export type TtpCategory = 'Initial Recon' | 'Credential Access' | 'Execution' | 'Persistence' | 'Exfiltration';

export interface SequenceStep {
  stepNumber: number;
  timeDeltaSeconds: number;
  action: string;
  amount?: number;
  merchantOrTarget?: string;
  indicator: string;
  riskScore: number;
  description: string;
}

export interface FraudPattern {
  id: string;
  ttpCode: string; // e.g. F-TTP-0102
  name: string;
  category: TtpCategory;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  confidenceScore: number; // 0 - 100
  affectedCaseIds: string[];
  affectedTransactionIds: string[];
  totalFinancialExposure: number;
  frequency: number;
  indicators: {
    ips: string[];
    devices: string[];
    merchants: string[];
    users: string[];
  };
  sequence: SequenceStep[];
  aiSynthesis?: {
    modusOperandi: string;
    campaignFingerprint: string;
    suggestedMitigation: string;
    ruleCode: string;
  };
  detectedAt: number;
  status: 'Active' | 'Mitigated' | 'Under Investigation' | 'False Positive';
}

export interface FraudPatternStats {
  totalPatternsDiscovered: number;
  correlatedCasesCount: number;
  totalAtRiskVolume: number;
  averageConfidence: number;
  criticalTtpCount: number;
}

export interface PatternDriftMetric {
  metricName: string;
  baselineValue: number;
  current24hValue: number;
  changePercentage: number;
  deviationLevel: 'Normal' | 'Moderate' | 'Severe';
  unit: string;
  description: string;
}

export interface PatternDriftAnalysis {
  timestamp: number;
  overallDriftScore: number;
  driftStatus: 'Stable' | 'Minor Drift' | 'Significant Drift' | 'Critical Anomaly';
  hasAlertTriggered: boolean;
  alertSeverity: 'INFO' | 'WARNING' | 'CRITICAL';
  metrics: PatternDriftMetric[];
  rootCauseAnalysis: string;
  recommendedInterdictions: string[];
  baselineWindowDays: number;
  comparisonWindowHours: number;
  sampleCount24h: number;
  sampleCountBaseline: number;
}

export interface ImpactForecastResult {
  patternId: string;
  ttpCode: string;
  patternName: string;
  timeHorizonDays: number;
  predictedLossUSD: {
    day1: number;
    day7: number;
    day30: number;
    day90: number;
  };
  compoundingMultiplier: number;
  victimAccountExposures: {
    current: number;
    projected30d: number;
  };
  lossBreakdown: {
    directFraudLosses: number;
    chargebackAndInterchangeFees: number;
    regulatoryNonComplianceFines: number;
    customerChurnAndBrandDamage: number;
  };
  historicalCorrelation: {
    matchedCaseIds: string[];
    similarityScore: number;
    historicalAverageLossPerCase: number;
    insightSummary: string;
  };
  riskEscalationStage: 'Initial Probing' | 'Active Botnet Expansion' | 'Mass Liquidity Drain' | 'Critical Systemic Breach';
  recommendedInterdictions: {
    action: string;
    immediateSavingsUSD: number;
    implementationDifficulty: 'Low' | 'Medium' | 'High';
  }[];
  aiReasoningText: string;
}

export type FeatureStorePlatform = 'Feast' | 'Tecton' | 'Hybrid';

export interface FeatureField {
  name: string;
  type: 'INT64' | 'FLOAT' | 'STRING' | 'VECTOR' | 'BOOL';
  description: string;
  freshnessSlaMinutes: number;
  encrypted: boolean;
  sampleValue?: string | number;
}

export interface FeatureValidationRule {
  ruleId: string;
  type: 'range' | 'not_null' | 'drift_bound' | 'distribution' | 'format';
  name: string;
  status: 'Passed' | 'Violated' | 'Warning';
  details: string;
  threshold?: string;
}

export interface FeatureViewDefinition {
  id: string;
  name: string;
  platform: 'Feast' | 'Tecton';
  entity: 'user_id' | 'merchant_id' | 'card_pan' | 'ip_address' | 'device_id';
  category: 'Velocity & Aggregations' | 'Behavioral & Profile' | 'Network & Geo' | 'ML Embeddings';
  features: FeatureField[];
  sourceType: 'Stream' | 'Batch' | 'OnDemand';
  streamSource: string;
  onlineStore: 'Redis Cluster (AES-256)' | 'Bigtable (CMEK)' | 'DynamoDB';
  offlineStore: 'Parquet / Lakehouse' | 'Snowflake' | 'BigQuery';
  freshnessStatus: 'Fresh' | 'Degraded' | 'Lagging' | 'Quarantined';
  currentLagSeconds: number;
  throughputPerSec: number;
  materializationSchedule: string;
  lastMaterialized: number;
  validationRules: FeatureValidationRule[];
  isQuarantined: boolean;
  pointInTimeCorrect: boolean;
  aggregationWindows?: string[];
}

export interface DataPipelineSecurityPolicy {
  id: string;
  name: string;
  category: 'Anti-Poisoning' | 'Point-In-Time Correctness' | 'Schema Guard' | 'Freshness SLA' | 'CMEK Encryption' | 'Zero-Leakage Join';
  enabled: boolean;
  action: 'Quarantine & Alert' | 'Block Ingestion' | 'Fallback Default' | 'Log & Trace';
  triggerCount: number;
  description: string;
  ruleCode: string;
}

export interface PipelineProtectionEvent {
  id: string;
  timestamp: number;
  pipelineTool: 'Feast' | 'Tecton' | 'Hybrid Engine';
  eventType: 'POISONING_BLOCKED' | 'SCHEMA_VIOLATION_INTERCEPTED' | 'SLA_LAG_SPIKE' | 'POINT_IN_TIME_LEAK_PREVENTED' | 'MATERIALIZATION_COMPLETED' | 'STREAM_QUARANTINED' | 'ENCRYPTION_KEY_ROTATED';
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  targetFeatureView: string;
  details: string;
  mitigation: string;
}

export interface PipelineHealthStats {
  activeFeatureViews: number;
  onlineStoreP99LatencyMs: number;
  totalThroughputPerSec: number;
  quarantinedFeatures: number;
  preventedPoisoningCount: number;
  dataLeakageChecksPassed: number;
  feastVersion: string;
  tectonVersion: string;
  encryptionStatus: string;
  activeTransformations: number;
  totalEntitiesCount: number;
}

export type DriftType = 
  | 'FEATURE_DRIFT' 
  | 'CONCEPT_DRIFT' 
  | 'VELOCITY_SURGE' 
  | 'DISTRIBUTION_SHIFT' 
  | 'PREDICTION_SKEW' 
  | 'CROSS_BORDER_ANOMALY' 
  | 'ADVERSARIAL_INJECTION';

export interface DriftMetricSnapshot {
  name: string;
  baseline: number | string;
  current: number | string;
  deltaPercent: number;
  unit?: string;
  severity: 'NORMAL' | 'ELEVATED' | 'SEVERE';
}

export interface DriftHourlyDataPoint {
  time: string;
  observed: number;
  baseline: number;
  deviationPct?: number;
}

export interface DriftNotificationAlert {
  id: string;
  timestamp: number;
  title: string;
  driftType: DriftType;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
  driftScore: number; // 0 - 100
  status: 'ACTIVE' | 'ACKNOWLEDGED' | 'INVESTIGATING' | 'RESOLVED';
  summary: string;
  rootCause: string;
  metrics: DriftMetricSnapshot[];
  recommendedAction: string;
  appliedInterdiction?: string;
  affectedCohort?: string;
  transactionType?: string;
  geographicOrigin?: string;
  psiScore?: number; // Population Stability Index
  klDivergence?: number; // Kullback-Leibler Divergence
  modelId?: string;
  acknowledgedBy?: string;
  acknowledgedAt?: number;
  assignedAnalystId?: string;
  assignedAnalystName?: string;
  assignedAt?: number;
  hourlyTrend?: DriftHourlyDataPoint[];
}

