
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
}

export type Role = 'analyst' | 'auditor' | 'administrator';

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
  clearance: number;
  location: {
    city: string;
    coords: { lat: number; lng: number };
  };
  sessionToken?: string;
  groupIds?: string[]; // IDs of groups this analyst belongs to
}

export interface SecurityLog {
  id: string;
  timestamp: number;
  event: string;
  severity: 'INFO' | 'WARNING' | 'CRITICAL';
  analystId?: string;
  details: string;
  ipAddress?: string;
}

export interface SecurityAlert {
  id: string;
  type: TransactionStatus;
  message: string;
  timestamp: string;
  transaction: Transaction;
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

// --- Defense & Intelligence Platform Types ---

export type PlatformView =
  | 'forensics'
  | 'analyst'
  | 'cases'
  | 'annotations'
  | 'compliance'
  | 'reports'
  | 'settings'
  | 'siem'
  | 'malware'
  | 'ids'
  | 'dlp'
  | 'ueba'
  | 'threat-intel'
  | 'threat-hunting'
  | 'aml'
  | 'mule-detection'
  | 'ml-retraining'
  | 'data-pipeline'
  | 'security-health'
  | 'api-registry';

export type SiemSource =
  | 'LEDGER'
  | 'IDS_IPS'
  | 'MALWARE'
  | 'DLP'
  | 'UEBA'
  | 'THREAT_INTEL'
  | 'AML'
  | 'MULE'
  | 'SECURITY_AUDIT';

export type MuleTypology =
  | 'Rapid Pass-Through'
  | 'Fan-In Collector'
  | 'Synthetic Mule Account'
  | 'Smurfing Funnel'
  | 'Crypto Off-Ramp Mule';

export type MuleAccountStatus = 'Active' | 'Frozen' | 'SAR Escalated' | 'Cleared';

export interface MuleAccountProfile {
  id: string;
  accountId: string;
  holderAlias: string;
  ringId: string;
  typology: MuleTypology;
  muleScore: number;
  passThroughRatioPct: number;
  avgDwellMinutes: number;
  fanInSenders: number;
  fanOutRecipients: number;
  inboundVolume: number;
  outboundVolume: number;
  accountAgeDays: number;
  sharedDeviceHash: string;
  ipAddress: string;
  location: string;
  status: MuleAccountStatus;
  lastActivity: number;
  linkedTransactionIds: string[];
  signals: string[];
}

export interface MuleRingEdge {
  id: string;
  from: string;
  fromRole: 'Victim / Feeder' | 'Mule Layer' | 'Cash-Out / VASP';
  to: string;
  toRole: 'Victim / Feeder' | 'Mule Layer' | 'Cash-Out / VASP';
  amount: number;
  dwellMinutes: number;
  channel: string;
}

export interface MuleRingCluster {
  id: string;
  name: string;
  primaryTypology: MuleTypology;
  severity: SiemSeverity;
  totalFlowVolume: number;
  memberAccountIds: string[];
  sharedInfrastructure: string;
  controllerIp: string;
  avgPassThroughPct: number;
  avgDwellMinutes: number;
  status: 'Active' | 'Interdicted';
  edges: MuleRingEdge[];
}

export type SiemSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface SiemEvent {
  id: string;
  timestamp: number;
  source: SiemSource;
  severity: SiemSeverity;
  category: string;
  title: string;
  description: string;
  actor: string;
  ipAddress: string;
  entity: string;
  mitreTechnique?: string;
  riskScore: number;
  status: string;
  linkedTransactionId?: string;
  rawPayload: Record<string, unknown>;
}

export interface SiemCorrelationRule {
  id: string;
  name: string;
  description: string;
  severity: SiemSeverity;
  mitreTactic: string;
  requiredSources: SiemSource[];
  enabled: boolean;
  windowMinutes: number;
}

export interface SiemCorrelatedIncident {
  id: string;
  ruleId: string;
  ruleName: string;
  severity: SiemSeverity;
  mitreTactic: string;
  actor: string;
  ipAddress: string;
  sources: SiemSource[];
  eventIds: string[];
  eventCount: number;
  firstSeen: number;
  lastSeen: number;
  summary: string;
  contained: boolean;
  escalatedCaseId?: string;
}

export interface MalwareAlert {
  id: string;
  timestamp: number;
  endpoint: string;
  processName: string;
  signature: string;
  hash: string;
  severity: SiemSeverity;
  actor: string;
  ipAddress: string;
  status: 'Active' | 'Quarantined' | 'Terminated' | 'Clean';
  mitreId: string;
}

export interface IdsIpsEvent {
  id: string;
  timestamp: number;
  signatureId: string;
  signatureName: string;
  protocol: 'TCP' | 'UDP' | 'HTTPS' | 'TLS/1.3' | 'DNS';
  sourceIp: string;
  destHost: string;
  port: number;
  severity: SiemSeverity;
  action: 'Alert' | 'Dropped' | 'Blocked';
  actor: string;
  mitreId: string;
}

export interface DlpIncident {
  id: string;
  timestamp: number;
  policyName: string;
  dataClass: 'PAN/PCI' | 'PII/SSN' | 'API Credentials' | 'Wire Ledger' | 'ML Weights';
  channel: 'HTTPS Egress' | 'Cloud Storage' | 'Email Gateway' | 'USB/Endpoint' | 'API Export';
  actor: string;
  ipAddress: string;
  recordCount: number;
  severity: SiemSeverity;
  action: 'Blocked' | 'Redacted' | 'Quarantined' | 'Investigating';
}

export interface UebaEntity {
  id: string;
  actor: string;
  department: string;
  baselineScore: number;
  currentRiskScore: number;
  anomalyType: string;
  ipAddress: string;
  location: string;
  lastSeen: number;
  severity: SiemSeverity;
  status: 'Monitoring' | 'Step-Up MFA' | 'Session Revoked';
}

export interface ThreatIntelIndicator {
  id: string;
  iocType: 'IP' | 'Domain' | 'SHA256' | 'ASN' | 'BIN Range';
  value: string;
  threatActor: string;
  campaign: string;
  confidence: number;
  severity: SiemSeverity;
  firstSeen: number;
  hits: number;
  status: 'Active' | 'Sinkholed' | 'Blocklisted';
}

export interface AmlAlert {
  id: string;
  timestamp: number;
  accountId: string;
  typology: 'Structuring / Smurfing' | 'Layering Hop' | 'Shell Jurisdiction' | 'Crypto Mixer Egress' | 'Sanctions Hit' | 'Money Mule Funnel';
  jurisdictionRoute: string;
  amount: number;
  riskScore: number;
  severity: SiemSeverity;
  ipAddress: string;
  sarStatus: 'Pending Review' | 'SAR Drafted' | 'SAR Filed' | 'Cleared';
}

export interface ApiEndpointRecord {
  id: string;
  path: string;
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  service: string;
  authMode: 'mTLS + OAuth2' | 'JWT RS256' | 'HMAC-SHA256' | 'API Key';
  rpm: number;
  errorRate: number;
  p95Ms: number;
  status: 'Healthy' | 'Throttled' | 'Blocked';
  piiExposure: boolean;
}

