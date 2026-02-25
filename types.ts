
export enum TransactionStatus {
  APPROVED = 'approved',
  FLAGGED = 'flagged',
  BLOCKED = 'blocked'
}

export type ActivityType = 'transaction' | 'login';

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
  // New forensic fields
  ipAddress: string;
  device: string;
  os: string;
}

export interface Analyst {
  id: string;
  name: string;
  role: string;
  clearance: number;
  location: {
    city: string;
    coords: { lat: number; lng: number };
  };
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

export interface AIAnalysisResult {
  riskLevel: 'Low' | 'Medium' | 'High' | 'Critical';
  classification: 'false positive' | 'true positive' | 'false negative' | 'suspicious' | 'inconclusive' | 'potential fraud' | 'critical';
  confidence: number;
  forensicSummary: string;
  keyRiskFactors: RiskFactor[];
  recommendedAction: string;
  behavioralInsight: string;
}
