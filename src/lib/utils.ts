import { 
  Globe, 
  ShoppingBag, 
  CreditCard, 
  ArrowUpDown, 
  Banknote, 
  Users, 
  Activity,
  Clock,
  RefreshCcw,
  Wifi,
  Cpu,
  AlertCircle,
  Smartphone,
  Tablet,
  Laptop,
  KeyRound,
  Shield,
  Database,
  BrainCircuit,
  Lock,
  ShieldAlert,
  CircleCheckBig as CheckCircle2,
  AlertTriangle,
  History,
  Eye,
  Search,
  ShieldCheck,
  ShieldX,
  TrendingUp,
  Zap,
  Info,
  UserX
} from 'lucide-react';
import { Transaction, TransactionStatus } from '../../types';
import { decryptData } from './security';

export const decryptTxField = (
  tx: Transaction, 
  field: 'location' | 'card' | 'ipAddress' | 'customerName' | 'accountNumber' | 'bank'
) => {
  if (tx.isEncrypted) {
    try {
      const val = tx[field as keyof Transaction];
      if (typeof val !== 'string' || !val) return '';
      return decryptData(val);
    } catch (e) {
      console.error(`Failed to decrypt ${field} for transaction ${tx.id}`, e);
      return 'DECRYPTION_ERROR';
    }
  }
  const val = tx[field as keyof Transaction];
  return typeof val === 'string' ? val : '';
};

export const getTypeIcon = (tx: Transaction) => {
  if (tx.activityType === 'login') return KeyRound;
  switch (tx.type) {
    case 'e-Commerce': return ShoppingBag;
    case 'PoS': return CreditCard;
    case 'Wire Transfer': return Globe;
    case 'ACH': return ArrowUpDown;
    case 'ATM Withdrawal': return Banknote;
    case 'P2P Transfer': return Users;
    default: return Activity;
  }
};

export const getTypeIconCorrected = getTypeIcon;

export const getRiskFactorIcon = (factor: string) => {
  const f = factor.toLowerCase();
  if (f.includes('location') || f.includes('foreign') || f.includes('country') || f.includes('geo')) return Globe;
  if (f.includes('time') || f.includes('hour') || f.includes('temporal')) return Clock;
  if (f.includes('amount') || f.includes('high value') || f.includes('financial') || f.includes('price')) return ShoppingBag;
  if (f.includes('merchant') || f.includes('vendor') || f.includes('new entity')) return Users;
  if (f.includes('rapid') || f.includes('frequency') || f.includes('velocity') || f.includes('multiple') || f.includes('burst')) return RefreshCcw;
  if (f.includes('ip') || f.includes('network') || f.includes('vpn') || f.includes('proxy')) return Wifi;
  if (f.includes('device') || f.includes('hardware') || f.includes('browser') || f.includes('fingerprint')) return Cpu;
  return AlertCircle;
};

export const getDeviceIcon = (device: string) => {
  if (device.includes('Mobile') || device.includes('iPhone') || device.includes('Android')) return Smartphone;
  if (device.includes('Tablet') || device.includes('iPad')) return Tablet;
  return Laptop;
};

export const getConnectorIcon = (iconName: string) => {
    switch (iconName.toLowerCase()) {
        case 'shield': return Shield;
        case 'activity': return Activity;
        case 'database': return Database;
        case 'users': return Users;
        case 'brain': return BrainCircuit;
        case 'clock': return Clock;
        case 'lock': return Lock;
        case 'globe': return Globe;
        default: return RefreshCcw;
    }
}

export const severityStyles: Record<string, any> = {
  'Low': { color: 'text-emerald-400', bg: 'bg-emerald-400/10', bar: 'bg-emerald-500', border: 'border-emerald-400/20', shadow: 'shadow-[0_0_10px_rgba(16,185,129,0.3)]' },
  'Medium': { color: 'text-amber-400', bg: 'bg-amber-400/10', bar: 'bg-amber-400', border: 'border-amber-400/20', shadow: 'shadow-[0_0_10px_rgba(251,191,36,0.3)]' },
  'High': { color: 'text-rose-500', bg: 'bg-rose-500/10', bar: 'bg-rose-500', border: 'border-rose-500/20', shadow: 'shadow-[0_0_10px_rgba(244,63,94,0.3)]' },
  'Critical': { color: 'text-rose-600', bg: 'bg-rose-600/10', bar: 'bg-rose-600', border: 'border-rose-600/20', shadow: 'shadow-[0_0_15px_rgba(225,29,72,0.4)]' },
  'fallback': { color: 'text-slate-400', bg: 'bg-slate-400/10', bar: 'bg-slate-500', border: 'border-slate-400/20', shadow: 'shadow-none' }
};

export const getSeverityStyle = (severity: string) => {
  switch (severity) {
    case 'Low': return severityStyles['Low'];
    case 'Medium': return severityStyles['Medium'];
    case 'High': return severityStyles['High'];
    case 'Critical': return severityStyles['Critical'];
    default: return severityStyles.fallback;
  }
};

export const classificationStyles: Record<string, any> = {
  'Approved': { color: 'text-emerald-400', bg: 'bg-emerald-400/10', border: 'border-emerald-400/20', icon: ShieldCheck, label: 'Approved' },
  'Declined': { color: 'text-rose-500', bg: 'bg-rose-500/10', border: 'border-rose-500/20', icon: ShieldX, label: 'Declined' },
  'Flagged': { color: 'text-amber-400', bg: 'bg-amber-400/10', border: 'border-amber-400/20', icon: AlertTriangle, label: 'Flagged' },
  'Under Review': { color: 'text-blue-400', bg: 'bg-blue-400/10', border: 'border-blue-400/20', icon: Clock, label: 'Review' },
  'Escalated': { color: 'text-purple-400', bg: 'bg-purple-400/10', border: 'border-purple-400/20', icon: TrendingUp, label: 'Escalated' },
  'Automation Triggered': { color: 'text-blue-500', bg: 'bg-blue-500/10', border: 'border-blue-500/20', icon: Zap, label: 'Automated' },
  'High Risk': { color: 'text-rose-600', bg: 'bg-rose-600/10', border: 'border-rose-600/20', icon: ShieldAlert, label: 'High Risk' },
  'Legitimate': { color: 'text-emerald-500', bg: 'bg-emerald-500/10', border: 'border-emerald-500/20', icon: CheckCircle2, label: 'Correct' },
  'False Positive': { color: 'text-slate-400', bg: 'bg-slate-400/10', border: 'border-slate-400/20', icon: Info, label: 'False Pos' },
  'Suspected Fraud': { color: 'text-rose-500', bg: 'bg-rose-500/10', border: 'border-rose-500/20', icon: AlertTriangle, label: 'Suspect' },
  'Investigating': { color: 'text-indigo-400', bg: 'bg-indigo-400/10', border: 'border-indigo-400/20', icon: History, label: 'Inv.' },
  'Account Compromise': { color: 'text-rose-600', bg: 'bg-rose-600/10', border: 'border-rose-600/20', icon: UserX, label: 'Compromise' },
  'Merchant Analysis': { color: 'text-blue-400', bg: 'bg-blue-400/10', border: 'border-blue-400/20', icon: Eye, label: 'Merchant' },
  'Pattern Matching': { color: 'text-teal-400', bg: 'bg-teal-400/10', border: 'border-teal-400/20', icon: Search, label: 'Pattern' },
  'Confirmed Fraud': { color: 'text-rose-500', bg: 'bg-rose-500/10', border: 'border-rose-500/20', icon: ShieldAlert, label: 'Confirmed Fraud' },
  'fallback': { color: 'text-slate-500', bg: 'bg-slate-500/10', border: 'border-slate-500/20', icon: History, label: 'Standard' }
};

export const getClassificationStyle = (status: string) => {
  switch (status) {
    case 'Approved': return classificationStyles['Approved'];
    case 'Declined': return classificationStyles['Declined'];
    case 'Flagged': return classificationStyles['Flagged'];
    case 'Under Review': return classificationStyles['Under Review'];
    case 'Escalated': return classificationStyles['Escalated'];
    case 'Automation Triggered': return classificationStyles['Automation Triggered'];
    case 'High Risk': return classificationStyles['High Risk'];
    case 'Legitimate': return classificationStyles['Legitimate'];
    case 'False Positive': return classificationStyles['False Positive'];
    case 'Suspected Fraud': return classificationStyles['Suspected Fraud'];
    case 'Investigating': return classificationStyles['Investigating'];
    case 'Account Compromise': return classificationStyles['Account Compromise'];
    case 'Merchant Analysis': return classificationStyles['Merchant Analysis'];
    case 'Pattern Matching': return classificationStyles['Pattern Matching'];
    case 'Confirmed Fraud': return classificationStyles['Confirmed Fraud'];
    default: return classificationStyles.fallback;
  }
};

export const getScoreSeverity = (score: number): string => {
  if (score >= 90) return 'Critical';
  if (score >= 70) return 'High';
  if (score >= 40) return 'Medium';
  return 'Low';
};

export const getStatusSeverity = (status: TransactionStatus) => {
  switch (status) {
    case TransactionStatus.BLOCKED: return 'Critical';
    case TransactionStatus.FLAGGED: return 'High';
    case TransactionStatus.APPROVED: return 'Low';
    default: return 'Medium';
  }
};
