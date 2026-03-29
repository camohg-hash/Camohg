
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
