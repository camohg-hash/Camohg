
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
  clearance: number;
  location: {
    city: string;
    coords: { lat: number; lng: number };
  };
  avatarColor?: string;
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
  ownerId?: string; // Authenticated UID of the case creator/owner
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

