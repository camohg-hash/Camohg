
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { 
  Shield, AlertTriangle, TrendingUp, Zap, CircleCheckBig as CheckCircle2, CircleX as XCircle, Terminal,
  BrainCircuit, Database, ShieldAlert, Fingerprint, RefreshCcw, Upload,
  Filter, Globe, AlertCircle, ArrowUpDown, ChevronUp,
  ChevronDown, Users, ExternalLink,
  ShieldCheck, Eye, History,
  ShieldBan, FileText, Download, Lock, EyeOff, Check, LogOut, KeyRound,
  Settings, Cpu, Layers,
  Target, Sparkles, Trash2, Activity, Grid3X3, Maximize2, Minimize2, BarChart3, Clock, RefreshCw, RotateCcw, SlidersHorizontal,
  ChevronRight, X, User, LayoutDashboard,
  Search as SearchIcon, Send,
  Command, FilterX, ChevronDown as ChevronDownIcon,
  UserPlus, Share2, Info, Bell, Mail, MessageSquare
} from 'lucide-react';
import { Transaction, TransactionStatus, ActivityType, DashboardStats, AIAnalysisResult, Analyst, Role, Connector, Case, CaseStatus, SecurityLog, CMEKConfig, IAMPolicy, VPCServicePerimeter, Group, ComplianceStatus, DataSubjectRequest, ApiEndpoint, DlpEvent, MalwareEvent, IntrusionEvent, IdsRule, UserBehaviorProfile, BehavioralAnomaly, UebaStats, AntivirusConfig, ThreatActor, AmlCase, AmlStats, CsvBatch, SecurityAlert } from './types';
import { analyzeTransactionWithGemini, getExpertSecurityTip, verifyMerchantReputation, investigativeChat, fetchVelocityForensicReport, SecurityGuardrailError } from './services/geminiService';
import { generateVelocityPDF } from './src/lib/pdfReportGenerator';
import { triggerN8nWorkflow, triggerVelocityThresholdNotification } from './src/services/automationService';
import { verifyIntegrity, sanitizeModelInput, sanitizeModelOutput, playSecurityAlert } from './src/lib/security';
import { 
  decryptTxField, 
  getScoreSeverity, 
  getStatusSeverity, 
  getSeverityStyle, 
  getTypeIconCorrected as getTypeIcon, 
  getRiskFactorIcon, 
  getDeviceIcon,
  getConnectorIcon,
  classificationStyles,
  getClassificationStyle
} from './src/lib/utils';
import { generateTransaction, generateValidTransaction } from './src/services/transactionService';
import { RealTimeChart } from './src/components/RealTimeChart';
import { AnomalyHeatmap } from './src/components/AnomalyHeatmap';
import { VelocityHistogram } from './src/components/VelocityHistogram';
import { 
  ConnectorConfigModal, 
  UserManagementModal, 
  GroupManagementModal, 
  CSVUploadModal, 
  DataRetentionModal, 
  AIParametersModal,
  ForensicAnnotationPanel,
  PolicyDesignerModal,
  ProposeTagModal,
  SandboxShellModal
} from './src/components/AppModals';
import { MalwareDefenseView } from './src/components/MalwareDefenseView';
import { IdsIpsView } from './src/components/IdsIpsView';
import { AnalystDashboardPage } from './src/components/AnalystDashboardPage';
import { SecurityHealthView } from './src/components/SecurityHealthView';
import { ReportingPage } from './src/components/ReportingPage';
import { AnnotationRepository } from './src/components/AnnotationRepository';
import { CaseManagementPage } from './src/components/CaseManagementPage';
import { DlpMonitorDashboard } from './src/components/DlpMonitorDashboard';
import { ApiRegistryDashboard } from './src/components/ApiRegistryDashboard';
import { ComplianceDashboard } from './src/components/ComplianceDashboard';
import { UebaDashboard } from './src/components/UebaDashboard';
import { AmlDashboard } from './src/components/AmlDashboard';
import { 
  StatCard, 
  VPCManager, 
  IAMManager, 
  CMEKManager, 
  SecurityStatus, 
  SecurityLogViewer, 
  LogoutConfirmModal
} from './src/components/Common';
import { ThreatIntelView } from './src/components/ThreatIntelView';
import { FraudPatternDiscovery } from './src/components/FraudPatternDiscovery';
import { NotificationCenter } from './src/components/NotificationCenter';
import { RealTimeAlertToast } from './src/components/RealTimeAlertToast';
import { GlobalThreatMapD3 } from './src/components/GlobalThreatMapD3';
import { SoundProfileConfigPanel } from './src/components/SoundProfileConfigPanel';

import { 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut, 
  onAuthStateChanged,
  sendEmailVerification,
  signInWithPopup,
  GoogleAuthProvider,
  User as FirebaseUser
} from 'firebase/auth';
import { auth, db } from './src/lib/firebase';
import { 
  collection, 
  onSnapshot, 
  query, 
  limit, 
  setDoc, 
  deleteDoc,
  doc,
  Timestamp,
  getDocFromServer,
  where
} from 'firebase/firestore';

enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
  }
}

function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  // Not throwing to prevent app crash, logging only
}

type View = 'FORENSICS' | 'ANALYST_DASHBOARD' | 'SETTINGS' | 'REPORTING' | 'CASES' | 'ANNOTATIONS' | 'COMPLIANCE' | 'API_REGISTRY' | 'DLP_MONITOR' | 'SECURITY_HEALTH' | 'MALWARE_DEFENSE' | 'IDS_IPS' | 'UEBA' | 'THREAT_INTEL' | 'AML' | 'PATTERN_DISCOVERY';
type DetailTab = 'OVERVIEW' | 'INTELLIGENCE' | 'INVESTIGATE' | 'AUTOMATION';
type SortKey = 'amount' | 'score' | 'timestamp' | 'location';

export interface ToastNotification {
  id: string;
  tx: Transaction;
  timestamp: number;
}

const AUTHORIZED_OPERATORS = [
  { 
    id: 'camohg1@gmail.com', 
    password: 'password123', 
    name: 'Camohg 1', 
    role: Role.ADMIN, 
    roleLabel: 'Chief Security Officer', 
    clearance: 5, 
    avatarColor: 'from-purple-500 to-indigo-600',
    groupIds: ['GRP-ALPHA', 'GRP-OMEGA'],
    location: { city: 'Global Hub', coords: { lat: 0, lng: 0 } }
  },
  { 
    id: 'camohg2@gmail.com', 
    password: 'password123', 
    name: 'Camohg 2', 
    role: Role.AUDITOR, 
    roleLabel: 'Compliance Overseer', 
    clearance: 3, 
    avatarColor: 'from-amber-500 to-orange-600',
    groupIds: ['GRP-GAMMA'],
    location: { city: 'London', coords: { lat: 51.5074, lng: -0.1278 } }
  },
  { 
    id: 'camohg3@gmail.com', 
    password: 'password123', 
    name: 'Camohg 3', 
    role: Role.ANALYST, 
    roleLabel: 'Senior Forensic Lead', 
    clearance: 4, 
    avatarColor: 'from-emerald-500 to-teal-700',
    groupIds: ['GRP-BETA'],
    location: { city: 'San Francisco', coords: { lat: 37.7749, lng: -122.4194 } }
  }
];

const TRANSACTION_TYPES = ['e-Commerce', 'PoS', 'Wire Transfer', 'ACH', 'ATM Withdrawal', 'P2P Transfer'];

const SENSITIVE_PATTERNS = [
  { name: 'SSN', regex: /\d{3}-\d{2}-\d{4}/ },
  { name: 'Credit Card', regex: /\d{4}-\d{4}-\d{4}-\d{4}/ },
  { name: 'API Key', regex: /sk-[a-zA-Z0-9]{32,}/ },
  { name: 'Private Key', regex: /-----BEGIN RSA PRIVATE KEY-----/ }
];

const AddUserModal = ({ onAdd, onClose }: { onAdd: (user: any) => Promise<void>, onClose: () => void }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>(Role.ANALYST);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError(null);
    try {
      await onAdd({ name, email, password, role });
      onClose();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="w-full max-w-md bg-[#0f0f12] border border-white/10 rounded-[2.5rem] p-8 shadow-2xl animate-in zoom-in-95 duration-300">
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center gap-3">
             <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 shadow-inner">
                <UserPlus className="w-5 h-5 text-emerald-500" />
             </div>
             <h3 className="text-xl font-black text-white uppercase tracking-tight italic">Provision New Agent</h3>
          </div>
          <button onClick={onClose} className="p-2 text-slate-500 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Full Identity Name</label>
            <input 
              required
              type="text" 
              value={name}
              onChange={e => setName(e.target.value)}
              className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/50"
              placeholder="e.g. Agent Alpha"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Secure Email Address</label>
            <input 
              required
              type="email" 
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/50"
              placeholder="agent@define.ai"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Access Credentials</label>
            <input 
              required
              type="password" 
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/50"
              placeholder="••••••••••••"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Assigned Role</label>
            <select 
              value={role}
              onChange={e => setRole(e.target.value as Role)}
              className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/50 appearance-none"
            >
              <option value={Role.ANALYST}>Forensic Analyst</option>
              <option value={Role.AUDITOR}>Compliance Auditor</option>
              <option value={Role.ADMIN}>System Administrator</option>
            </select>
          </div>

          {error && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-[10px] font-bold text-center">
              {error}
            </div>
          )}

          <button 
            type="submit" 
            disabled={isSubmitting}
            className="w-full py-4 bg-emerald-500 text-black rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-400 transition-all flex items-center justify-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-95 disabled:opacity-50"
          >
            {isSubmitting ? <RefreshCcw className="w-4 h-4 animate-spin" /> : <UserPlus className="w-4 h-4" />}
            Authorize & Provision Agent
          </button>
        </form>
      </div>
    </div>
  );
};

const App: React.FC = () => {

  const [currentView, setCurrentView] = useState<View>('FORENSICS');
  const [isAuthLoading, setIsAuthLoading] = useState(true);

  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [csvBatches, setCsvBatches] = useState<CsvBatch[]>([]);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [analysis, setAnalysis] = useState<AIAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>('OVERVIEW');
  const [merchantIntel, setMerchantIntel] = useState<{summary: string; sources: any[]} | null>(null);
  const [isFetchingIntel, setIsFetchingIntel] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(false);
  const [notificationsEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [soundProfile, setSoundProfile] = useState<'siren' | 'chime' | 'pulse'>('chime');
  const [alertThreshold, setAlertThreshold] = useState<number>(50);
  const [securityAlerts, setSecurityAlerts] = useState<SecurityAlert[]>([]);
  const [newAlertIds, setNewAlertIds] = useState<Set<string>>(new Set());
  const [selectedTxIds, setSelectedTxIds] = useState<Set<string>>(new Set());
  const isFirstTxLoadRef = useRef(true);
  const [isExporting, setIsExporting] = useState(false);
  const [stats, setStats] = useState<DashboardStats>({ total: 0, flagged: 0, blocked: 0, accuracy: 98.2, volume: 0 });
  const [securityTip, setSecurityTip] = useState<string>('');
  const [currentAnalyst, setCurrentAnalyst] = useState<Analyst | null>(null);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showAddUserModal, setShowAddUserModal] = useState(false);
  const [isPolicyDesignerOpen, setIsPolicyDesignerOpen] = useState(false);
  const [isProposeTagOpen, setIsProposeTagOpen] = useState(false);
  const [isSandboxShellOpen, setIsSandboxShellOpen] = useState(false);
  const [dlpEvents, setDlpEvents] = useState<DlpEvent[]>([]);
  const [, setKeystrokeBuffer] = useState('');
  
  // Layered Defense states
  const [securityLogs, setSecurityLogs] = useState<SecurityLog[]>([]);
  const [isIntegrityCheckRunning, setIsIntegrityCheckRunning] = useState(false);
  const [integrityAlerts, setIntegrityAlerts] = useState<string[]>([]);
  const [modelHealth, setModelHealth] = useState<'Optimal' | 'Degraded' | 'Attacked'>('Optimal');
  const [guardrailTriggers, setGuardrailTriggers] = useState(0);
  const [malwareEvents, setMalwareEvents] = useState<MalwareEvent[]>([]);
  const [isScanningMalware, setIsScanningMalware] = useState(false);
  const [avConfig, setAvConfig] = useState<AntivirusConfig>({
    liveProtection: true,
    heuristicScanning: true,
    cloudAssisted: true,
    autoQuarantine: true,
    scanInterval: 60,
    engineVersion: 'Cortex-AV v4.2.0',
    databaseVersion: '2026.05.06.12'
  });
  const [intrusionEvents, setIntrusionEvents] = useState<IntrusionEvent[]>([]);
  const [isSimulatingIntrusion, setIsSimulatingIntrusion] = useState(false);
  const [idsRules, setIdsRules] = useState<IdsRule[]>([]);

  const [threatActors, setThreatActors] = useState<ThreatActor[]>([]);

  const [cmekConfig, setCmekConfig] = useState<CMEKConfig>({
    keyProvider: 'Google Cloud KMS',
    keyUri: 'projects/define-aplus/locations/global/keyRings/forensics-ring/cryptoKeys/primary-key',
    serviceAccount: 'cmek-manager@define-aplus.iam.gserviceaccount.com',
    status: 'Active',
    lastRotation: Date.now() - (86400000 * 45), // 45 days ago
    rotationPeriodDays: 90,
    encryptionAlgorithm: 'AES-256-GCM'
  });

  const [vpcPerimeter, setVpcPerimeter] = useState<VPCServicePerimeter>({
    id: 'sp-forensics-perimeter',
    name: 'Forensics Data Perimeter',
    status: 'Enforced',
    resources: ['projects/define-aplus'],
    restrictedServices: ['storage.googleapis.com', 'bigquery.googleapis.com', 'logging.googleapis.com', 'crypto.googleapis.com', 'cloudkms.googleapis.com'],
    accessLevels: ['accessPolicies/define-aplus/accessLevels/corp_network'],
    lastUpdated: Date.now() - 86400000
  });

  const [iamPolicies, setIamPolicies] = useState<IAMPolicy[]>([]);

  const [amlCases, setAmlCases] = useState<AmlCase[]>([]);
  console.log('AML Cases active:', amlCases.length); // Avoid unused warning
  const [isCleaningThreats, setIsCleaningThreats] = useState<boolean>(false);
  const [velocityViewMode, setVelocityViewMode] = useState<'chart' | 'heatmap' | 'histogram' | 'map'>('chart');
  const [isFullscreenVelocity, setIsFullscreenVelocity] = useState<boolean>(false);
  const [velocityRefreshInterval, setVelocityRefreshInterval] = useState<'5s' | '10s' | '30s' | 'manual'>('10s');
  const [velocityRiskFilter, setVelocityRiskFilter] = useState<'ALL' | 'CRITICAL' | 'HIGH' | 'STANDARD'>('ALL');
  const [velocityThresholdScore, setVelocityThresholdScore] = useState<number>(70);
  const [velocityThresholdVolume, setVelocityThresholdVolume] = useState<number>(5);
  const [isVelocityThresholdEnabled, setIsVelocityThresholdEnabled] = useState<boolean>(true);
  const [showVelocityThresholdPopover, setShowVelocityThresholdPopover] = useState<boolean>(false);
  const [velocityNotifyChannel, setVelocityNotifyChannel] = useState<'email' | 'slack' | 'both'>('both');
  const [autoNotifyOnThreshold, setAutoNotifyOnThreshold] = useState<boolean>(true);
  const [customN8nWebhookUrl, setCustomN8nWebhookUrl] = useState<string>('');
  const [isDispatchingN8nAlert, setIsDispatchingN8nAlert] = useState<boolean>(false);
  const [n8nAlertStatusMsg, setN8nAlertStatusMsg] = useState<string | null>(null);
  const [lastN8nAutoAlertTime, setLastN8nAutoAlertTime] = useState<number>(0);
  const [isGeneratingPdfReport, setIsGeneratingPdfReport] = useState<boolean>(false);
  const [isManualRefreshing, setIsManualRefreshing] = useState<boolean>(false);
  const [lastVelocityRefreshTime, setLastVelocityRefreshTime] = useState<number>(Date.now());
  console.log('Last velocity refresh:', lastVelocityRefreshTime); // avoid unused warning

  const velocityFilteredTransactions = useMemo(() => {
    if (velocityRiskFilter === 'CRITICAL') {
      return transactions.filter(tx => tx.score >= 80 || tx.status === TransactionStatus.BLOCKED || tx.status === 'blocked');
    }
    if (velocityRiskFilter === 'HIGH') {
      return transactions.filter(tx => (tx.score >= 60 && tx.score < 80) || tx.status === TransactionStatus.FLAGGED || tx.status === 'flagged');
    }
    if (velocityRiskFilter === 'STANDARD') {
      return transactions.filter(tx => tx.score < 60 && tx.status !== TransactionStatus.BLOCKED && tx.status !== 'blocked' && tx.status !== TransactionStatus.FLAGGED && tx.status !== 'flagged');
    }
    return transactions;
  }, [transactions, velocityRiskFilter]);

  const [amlStats, setAmlStats] = useState<AmlStats>({
    activeInvestigations: 0,
    sarFiledCount: 0,
    totalLaunderingRisk: 0,
    flaggedVolume: 0
  });

  const handleUpdateAmlCase = (caseId: string, status: AmlCase['status']) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !currentAnalyst) return;
    const updatedCase = amlCases.find(c => c.id === caseId);
    if (!updatedCase) return;

    const newCaseData = { 
      ...updatedCase, 
      status, 
      updatedAt: Date.now(), 
      assignedAnalyst: updatedCase.assignedAnalyst || uid,
      notes: [...updatedCase.notes, `Status changed to ${status} by ${currentAnalyst.name}`] 
    };

    setDoc(doc(db, 'aml_cases', caseId), newCaseData)
      .then(() => {
        addSecurityLog('AML_STATUS_CHANGE', 'INFO', `AML Case ${caseId} status changed to ${status} by ${uid}`);
        addLog(`AML Compliance: Case ${caseId} updated to ${status}.`);
      })
      .catch(err => handleFirestoreError(err, OperationType.UPDATE, `aml_cases/${caseId}`));
  };

  const handleProvisionAgent = async (userData: any) => {
    // In a real system, we would use Firebase Admin SDK to create users without auto-login
    // or use a cloud function. For this interface, we simulate the backend provision.
    
    return new Promise<void>((resolve) => {
      setTimeout(() => {
        addLog(`SEC_OPS: Provisioning new identity: ${userData.name} (${userData.email})...`);
        addSecurityLog('AGENT_PROVISIONED', 'CRITICAL', `New agent identity ${userData.email} authorized with role ${userData.role} by ${currentAnalyst?.id}`);
        addLog(`SUCCESS: Agent ${userData.name} has been added to the registry.`);
        resolve();
      }, 1500);
    });
  };

  const handleFileSar = (caseId: string) => {
    const uid = auth.currentUser?.uid;
    if (!uid || !currentAnalyst) return;
    const updatedCase = amlCases.find(c => c.id === caseId);
    if (!updatedCase) return;

    const newCaseData = { 
      ...updatedCase, 
      status: 'SAR Filed' as const, 
      updatedAt: Date.now(), 
      assignedAnalyst: updatedCase.assignedAnalyst || uid,
      notes: [...updatedCase.notes, `SAR File submitted to FinCEN by ${currentAnalyst.name}`] 
    };

    setDoc(doc(db, 'aml_cases', caseId), newCaseData)
      .then(() => {
        setAmlStats(prev => ({ ...prev, sarFiledCount: prev.sarFiledCount + 1 }));
        addSecurityLog('AML_SAR_FILED', 'CRITICAL', `Suspicious Activity Report (SAR) filed for Case ${caseId} by ${uid}`);
        addLog(`REGULATORY ALERT: SAR filed for ${caseId}. FinCEN portal updated.`);
      })
      .catch(err => handleFirestoreError(err, OperationType.UPDATE, `aml_cases/${caseId}`));
  };

  const [uebaProfiles, setUebaProfiles] = useState<UserBehaviorProfile[]>([]);
  const [uebaAnomalies, setUebaAnomalies] = useState<BehavioralAnomaly[]>([]);
  const [uebaStats, setUebaStats] = useState<UebaStats>({
    activeUsers: 0,
    flaggedEntities: 0,
    anomalyDistribution: {},
    riskHeatmap: []
  });

  const [groups] = useState<Group[]>([]);

  const [searchTerm, setSearchTerm] = useState('');
  const [filterClassification, setFilterClassification] = useState<string | null>(null);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [hideClosed, setHideClosed] = useState(false);
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
  const typeDropdownRef = useRef<HTMLDivElement>(null);

  const [terminalLogs, setTerminalLogs] = useState<string[]>([]);
  const [loginName, setLoginName] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [showManualLogin, setShowManualLogin] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const addLog = useCallback((msg: string) => {
    setTerminalLogs(prev => [`${new Date().toLocaleTimeString([], { hour12: false })} > ${msg}`, ...prev].slice(0, 10));
  }, []);

  const addSecurityLog = useCallback((event: string, severity: 'INFO' | 'WARNING' | 'CRITICAL', details: string) => {
    const uid = auth.currentUser?.uid;
    const logId = `SEC-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
    const newLog: SecurityLog = {
      id: logId,
      timestamp: Date.now(),
      event,
      severity,
      analystId: uid || currentAnalyst?.id || 'SYSTEM',
      details,
      ipAddress: '127.0.0.1'
    };
    setSecurityLogs(prev => [newLog, ...prev].slice(0, 100));
    if (severity === 'CRITICAL') {
      addLog(`SECURITY_ALERT: ${event} - ${details}`);
    }

    // Persist to Firestore only when authenticated
    if (uid) {
      setDoc(doc(db, 'security_logs', logId), {
        ...newLog,
        analystId: uid,
        timestamp: Timestamp.now().toMillis()
      }).catch(err => {
        handleFirestoreError(err, OperationType.CREATE, `security_logs/${logId}`);
      });
    }
  }, [currentAnalyst, addLog]);

  const triggerVelocityRefresh = useCallback(() => {
    const uid = auth.currentUser?.uid;
    if (!uid || !currentAnalyst) return;
    setIsManualRefreshing(true);
    const nextTx = Math.random() < 0.85 ? generateValidTransaction() : generateTransaction();
    const nextTxWithOwner = { ...nextTx, analystId: uid };

    setDoc(doc(db, 'transactions', nextTxWithOwner.id), nextTxWithOwner)
      .then(() => {
        setLastVelocityRefreshTime(Date.now());
        addLog(`VELOCITY_REFRESH: Activity Velocity snapshot updated manually.`);
      })
      .catch(e => handleFirestoreError(e, OperationType.CREATE, 'transactions'))
      .finally(() => {
        setTimeout(() => setIsManualRefreshing(false), 600);
      });
  }, [currentAnalyst, addLog]);

  const handleResetVelocityView = useCallback(() => {
    setVelocityRiskFilter('ALL');
    setVelocityViewMode('chart');
    setVelocityRefreshInterval('10s');
    setIsFullscreenVelocity(false);
    setVelocityThresholdScore(70);
    setVelocityThresholdVolume(5);
    setIsVelocityThresholdEnabled(true);
    setShowVelocityThresholdPopover(false);
    setAutoNotifyOnThreshold(true);
    setVelocityNotifyChannel('both');
    setN8nAlertStatusMsg(null);
    addLog('VELOCITY_RESET: Activity Velocity risk filters, thresholds, and notification settings reset to defaults.');
  }, [addLog]);

  useEffect(() => {
    if (velocityRefreshInterval === 'manual' || !currentAnalyst || !auth.currentUser) return;

    const intervalMs = velocityRefreshInterval === '5s' ? 5000 : velocityRefreshInterval === '30s' ? 30000 : 10000;

    const timer = setInterval(() => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      const nextTx = Math.random() < 0.85 ? generateValidTransaction() : generateTransaction();
      const nextTxWithOwner = { ...nextTx, analystId: uid };

      setDoc(doc(db, 'transactions', nextTxWithOwner.id), nextTxWithOwner)
        .then(() => {
          setLastVelocityRefreshTime(Date.now());
        })
        .catch(e => handleFirestoreError(e, OperationType.CREATE, 'transactions'));
    }, intervalMs);

    return () => clearInterval(timer);
  }, [velocityRefreshInterval, currentAnalyst]);

  const handleMalwareScan = useCallback(async () => {
    setIsScanningMalware(true);
    addLog('AV_ENGINE: Starting deep system artifact analysis...');
    addSecurityLog('MALWARE_SCAN_INITIATED', 'INFO', `${currentAnalyst?.id} initiated manual system scan.`);
    
    await new Promise(resolve => setTimeout(resolve, 3500));
    
    // Simulate finding malware on first scan or randomly
    const foundMalware = Math.random() > 0.5;
    
    if (foundMalware) {
      const threat: MalwareEvent = {
        id: `THREAT-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
        timestamp: Date.now(),
        fileName: Math.random() > 0.5 ? 'kernel_hook_debug.vxd' : 'unrecognized_daemon_v4.exe',
        status: 'Infected',
        threatType: Math.random() > 0.5 ? 'Rootkit.Stealth.V2' : 'Trojan.Backdoor.Win32',
        severity: 'Critical',
        hash: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        actionTaken: avConfig.autoQuarantine ? 'Interdicted & Quarantined' : 'Logged Only',
        engineUsed: 'Cortex Heuristic Engine',
        detectionMethod: avConfig.heuristicScanning ? 'Heuristic' : 'Signature',
        remediationStatus: avConfig.autoQuarantine ? 'Completed' : 'Pending'
      };
      
      setMalwareEvents(prev => [threat, ...prev]);
      addSecurityLog('MALWARE_DETECTED', 'CRITICAL', `Malicious signature ${threat.threatType} detected in system memory. Action: ${threat.actionTaken}.`);
      addLog(`FATAL_ERROR: Malware detected! ${threat.fileName} has been ${avConfig.autoQuarantine ? 'neutralized' : 'flagged'}.`);
      
      // Update platform health
      if (threat.severity === 'Critical') {
        setModelHealth('Attacked');
      }
    } else {
      addLog('AV_ENGINE: Scan complete. No infection signatures detected.');
      addSecurityLog('MALWARE_SCAN_COMPLETE', 'INFO', 'System scan finished: No threats found.');
    }
    
    setIsScanningMalware(false);
  }, [currentAnalyst, addLog, addSecurityLog, avConfig]);

  const toggleAvConfig = (key: keyof AntivirusConfig) => {
    let newVal = false;
    setAvConfig(prev => {
      const currentVal = (() => {
        switch (key) {
          case 'liveProtection': return prev.liveProtection;
          case 'heuristicScanning': return prev.heuristicScanning;
          case 'cloudAssisted': return prev.cloudAssisted;
          case 'autoQuarantine': return prev.autoQuarantine;
          case 'scanInterval': return prev.scanInterval;
          case 'engineVersion': return prev.engineVersion;
          case 'databaseVersion': return prev.databaseVersion;
          default: return false;
        }
      })();
      newVal = !currentVal;
      return { ...prev, [key]: newVal };
    });
    // Side effects outside the state updater
    addLog(`AV_CONFIG: ${String(key)} is now ${newVal ? 'ENABLED' : 'DISABLED'}.`);
    addSecurityLog('AV_CONFIG_CHANGE', 'INFO', `${currentAnalyst?.id || 'SYSTEM'} changed AV configuration: ${String(key)}=${newVal}`);
  };

  const handleRemoveMalware = useCallback(async (id: string) => {
    const event = malwareEvents.find(e => e.id === id);
    if (!event) return;

    addLog(`AV_ENGINE: Initiating removal of ${event.fileName}...`);
    addSecurityLog('MALWARE_REMOVAL_INITIATED', 'WARNING', `Removal of ${event.fileName} (${event.id}) initiated by ${currentAnalyst?.id}.`);

    await new Promise(resolve => setTimeout(resolve, 2000));

    setMalwareEvents(prev => prev.map(e => e.id === id ? {
      ...e,
      status: 'Clean' as const,
      actionTaken: 'Threat Neutralized & System Sanitized',
      timestamp: Date.now()
    } : e));

    addLog(`AV_ENGINE: ${event.fileName} successfully removed.`);
    addSecurityLog('MALWARE_REMOVAL_SUCCESS', 'INFO', `${event.fileName} removed from system.`);
    
    // Check if any infected items remain
    setMalwareEvents(current => {
        const remainingInfected = current.filter(e => e.status === 'Infected' || e.status === 'Quarantined').length;
        if (remainingInfected === 0) {
            setModelHealth('Optimal');
        }
        return current;
    });
  }, [malwareEvents, currentAnalyst, addLog, addSecurityLog]);

  const handleSimulateIntrusion = useCallback(async () => {
    setIsSimulatingIntrusion(true);
    addLog('IDS/IPS: Analyzing real-time packet stream for anomalies...');
    
    await new Promise(resolve => setTimeout(resolve, 2500));
    
    const intrusionTypes: IntrusionEvent['type'][] = ['Brute Force', 'Port Scan', 'Lateral Movement', 'DDoS', 'SQL Injection', 'Unauthorized Access'];
    const selectedType = intrusionTypes[Math.floor(Math.random() * intrusionTypes.length)];
    const sourceIps = ['192.168.1.45', '10.0.0.122', '45.77.12.8', '88.192.34.21', '172.16.0.4'];
    const targets = ['/api/auth/login', '/db/fraud_transactions', 'internal_service_alpha', 'analytics_engine_v2', '/admin/settings'];
    
    const event: IntrusionEvent = {
        id: `IDS-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
        timestamp: Date.now(),
        type: selectedType,
        sourceIp: sourceIps[Math.floor(Math.random() * sourceIps.length)],
        targetResource: targets[Math.floor(Math.random() * targets.length)],
        severity: Math.random() > 0.5 ? 'Critical' : 'High',
        status: Math.random() > 0.3 ? 'Blocked' : 'Mitigated',
        details: `Anomaly detected in packet payload. Signature matches known ${selectedType} pattern. Action enforced by platform IPS.`
    };
    
    const mapSeverity = (sev: string): 'INFO' | 'WARNING' | 'CRITICAL' => {
      const s = sev.toLowerCase();
      if (s === 'critical') return 'CRITICAL';
      if (s === 'high') return 'WARNING';
      return 'INFO';
    };

    setIntrusionEvents(prev => [event, ...prev].slice(0, 50));
    addSecurityLog('IDS_INTRUSION_DETECTED', mapSeverity(event.severity), `${event.type} attempt from ${event.sourceIp} on ${event.targetResource}. Status: ${event.status}`);
    addLog(`IDS_ALERT: ${event.type} from ${event.sourceIp} ${event.status === 'Blocked' ? 'intercepted and blocked' : 'mitigated'}.`);
    
    if (event.severity === 'Critical') {
        setModelHealth('Attacked');
    }
    
    setIsSimulatingIntrusion(false);
  }, [addLog, addSecurityLog]);

  const handleClearIntrusionEvents = useCallback(() => {
    setIntrusionEvents([]);
    addSecurityLog('IDS_LOG_CLEAR', 'INFO', `Intrusion detection history cleared by analyst: ${currentAnalyst?.name}`);
    addLog('IDS: Intrusion event history has been purged from system memory.');
  }, [addLog, addSecurityLog, currentAnalyst]);

  const handleRotateCMEK = useCallback(async () => {
    addLog('CMEK: Initiating manual key rotation...');
    setCmekConfig(prev => ({ ...prev, status: 'Rotating' }));
    
    // Simulate KMS API call
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    const now = Date.now();
    setCmekConfig(prev => ({
      ...prev,
      status: 'Active',
      lastRotation: now
    }));
    
    addSecurityLog('CMEK_KEY_ROTATED', 'INFO', `Key rotated successfully by ${currentAnalyst?.id}`);
    addLog('CMEK: Key rotation complete. New version active.');
  }, [currentAnalyst, addLog, addSecurityLog, setCmekConfig]);

  const handleUpdateVPCPerimeter = useCallback((status: VPCServicePerimeter['status']) => {
    setVpcPerimeter(prev => ({ ...prev, status, lastUpdated: Date.now() }));
    addSecurityLog('VPC_SC_POLICY_UPDATE', 'WARNING', `Perimeter status changed to ${status} by ${currentAnalyst?.id}`);
    addLog(`VPC-SC: Perimeter policy updated to ${status}.`);
  }, [currentAnalyst, addSecurityLog, addLog]);

  useEffect(() => {
    if (!currentAnalyst) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (['Control', 'Shift', 'Alt', 'Meta', 'CapsLock', 'Tab'].includes(e.key)) return;

      setKeystrokeBuffer(prev => {
        const newBuffer = (prev + e.key).slice(-500);
        
        let matched = false;
        SENSITIVE_PATTERNS.forEach(pattern => {
          if (pattern.regex.test(newBuffer)) {
            matched = true;
            const matchedContent = newBuffer.match(pattern.regex)?.[0] || 'REDACTED';
            
            const event: DlpEvent = {
              id: `DLP-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
              timestamp: Date.now(),
              analystId: currentAnalyst.id,
              type: 'Keystroke',
              content: matchedContent.replace(/./g, '*'),
              sensitiveDataDetected: [pattern.name],
              status: 'Interdicted',
              severity: 'Critical'
            };

            setDlpEvents(prevEvents => [event, ...prevEvents].slice(0, 50));
            addSecurityLog('DLP_INTERDICTION', 'CRITICAL', `Sensitive data (${pattern.name}) detected in keystroke stream. Input interdicted.`);
            addLog(`DLP_ALERT: Interdicted ${pattern.name} movement.`);
          }
        });
        return matched ? '' : newBuffer;
      });
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [currentAnalyst, addSecurityLog, addLog, setKeystrokeBuffer]);

  const handleSimulateDlp = useCallback((type: DlpEvent['type'], content: string, destination: string) => {
    if (!currentAnalyst) return;

    const detected: string[] = [];
    SENSITIVE_PATTERNS.forEach(pattern => {
      if (pattern.regex.test(content)) {
        detected.push(pattern.name);
      }
    });

    const event: DlpEvent = {
      id: `DLP-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
      timestamp: Date.now(),
      analystId: currentAnalyst.id,
      type,
      content: content.replace(/./g, '*'),
      sensitiveDataDetected: detected.length > 0 ? detected : ['Anomalous Data'],
      status: 'Interdicted',
      destination,
      severity: 'Critical'
    };

    setDlpEvents(prev => [event, ...prev].slice(0, 50));
    addSecurityLog('DLP_INTERDICTION', 'CRITICAL', `${type} attempt to ${destination} blocked. Sensitive data detected.`);
    addLog(`DLP_ALERT: Interdicted ${type} to ${destination}.`);
  }, [currentAnalyst, addSecurityLog, addLog]);

  const handleUpdateIAMPolicy = useCallback((role: string, member: string, action: 'add' | 'remove') => {
    setIamPolicies(prev => prev.map(policy => {
      if (policy.role === role) {
        const newMembers = action === 'add' 
          ? [...new Set([...policy.members, member])]
          : policy.members.filter(m => m !== member);
        return { ...policy, members: newMembers };
      }
      return policy;
    }));
    addSecurityLog('IAM_POLICY_UPDATE', 'WARNING', `${action === 'add' ? 'Added' : 'Removed'} ${member} ${action === 'add' ? 'to' : 'from'} ${role}`);
    addLog(`IAM: Updated policy for ${role}.`);
  }, [addSecurityLog, addLog]);

  // Sorting state
  const [sortConfig, setSortConfig] = useState<{ key: SortKey, direction: 'asc' | 'desc' }>({ key: 'timestamp', direction: 'desc' });

  // Chat states
  const [chatHistory, setChatHistory] = useState<{role: 'user' | 'model', parts: {text: string}[]}[]>([]);
  const [chatMessage, setChatMessage] = useState('');
  const [isChatting, setIsChatting] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Automation states
  const [isAutomating, setIsAutomating] = useState(false);
  const [automationResult, setAutomationResult] = useState<{success: boolean, message: string} | null>(null);

  // Analyst Notes states
  const [notes, setNotes] = useState('');
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [saveDropdownOpen, setSaveDropdownOpen] = useState(false);

  // Connector states
  const [connectors, setConnectors] = useState<Connector[]>([]);
  const [selectedConnector, setSelectedConnector] = useState<Connector | null>(null);
  const [isConfiguringConnector, setIsConfiguringConnector] = useState(false);

  // Case Management states
  const [cases, setCases] = useState<Case[]>([]);

  // System Config states
  const [showUserManagement, setShowUserManagement] = useState(false);
  const [showGroupManagement, setShowGroupManagement] = useState(false);
  const [showCSVUpload, setShowCSVUpload] = useState(false);
  const [showDataRetention, setShowDataRetention] = useState(false);
  const [showAIParameters, setShowAIParameters] = useState(false);
  const [complianceData] = useState<ComplianceStatus[]>([]);
  const [dsrRequests, setDsrRequests] = useState<DataSubjectRequest[]>([]);

  const [apiRegistry] = useState<ApiEndpoint[]>([]);

  const [retentionDays, setRetentionDays] = useState(90);
  const [aiSensitivity, setAiSensitivity] = useState(75);
  const [autoInterdiction, setAutoInterdiction] = useState(false);

  useEffect(() => {
    const savedRetention = localStorage.getItem('system_retention');
    if (savedRetention) setRetentionDays(parseInt(savedRetention));
    
    const savedSensitivity = localStorage.getItem('system_sensitivity');
    if (savedSensitivity) setAiSensitivity(parseInt(savedSensitivity));

    const savedAuto = localStorage.getItem('system_auto_interdiction');
    if (savedAuto) setAutoInterdiction(savedAuto === 'true');
  }, []);

  const handleSaveRetention = (days: number) => {
    setRetentionDays(days);
    localStorage.setItem('system_retention', days.toString());
    setShowDataRetention(false);
  };

  const handleSaveAIParams = (sensitivity: number, auto: boolean) => {
    setAiSensitivity(sensitivity);
    setAutoInterdiction(auto);
    localStorage.setItem('system_sensitivity', sensitivity.toString());
    localStorage.setItem('system_auto_interdiction', auto.toString());
    setShowAIParameters(false);
  };

  useEffect(() => {
    setUebaProfiles([]);
    setUebaAnomalies([]);
    setUebaStats({
      activeUsers: 0,
      flaggedEntities: 0,
      anomalyDistribution: {},
      riskHeatmap: []
    });
  }, []);

  useEffect(() => {
    const savedConnectors = localStorage.getItem('system_connectors');
    if (savedConnectors) {
      setConnectors(JSON.parse(savedConnectors));
    } else {
      const defaultConnectors: Connector[] = [
        {
          id: 'CONN-001',
          name: 'Main Banking Feed',
          status: 'Connected',
          icon: 'Database',
          color: 'text-emerald-500',
          version: 'v2.4.1',
          lastSync: new Date().toISOString(),
          config: { syncInterval: 60 }
        },
        {
          id: 'CONN-002',
          name: 'CSV File Ingest',
          status: 'Standby',
          icon: 'FileText',
          color: 'text-blue-500',
          version: 'v1.0.0',
          config: {}
        }
      ];
      setConnectors(defaultConnectors);
      localStorage.setItem('system_connectors', JSON.stringify(defaultConnectors));
    }
  }, []);

  const handleCSVUpload = async (data: any[], filename: string) => {
    const uid = auth.currentUser?.uid;
    if (!currentAnalyst || !uid) return;
    const batchId = `csv_${Date.now()}`;
    
    // Map CSV data to Transaction type with robust mapping for the requested features
    const newTransactions: Transaction[] = data.map((row, index) => {
      // Extract properties checking multiple potential key formats
      const rawTxId = row.id || row['Transaction ID'] || row['transaction_id'] || `CSV-${Date.now()}-${index}`;
      const rawAmount = parseFloat(row.amount || row['Amount (USD)'] || row['amount_usd'] || row['Amount'] || 0);
      const rawScore = parseInt(row.score || row['Risk Score'] || row['risk_score'] || row['Score'] || 0);
      
      const rawAccountNumber = row.accountNumber || row['Account Number'] || row['account_number'] || 'ACT-' + (Math.floor(Math.random() * 8999999999) + 1000000000);
      const rawCustomerName = row.customerName || row['Customer Name'] || row['customer_name'] || 'Customer Name Unavailable';
      const rawBank = row.bank || row['Bank'] || 'Bank Network';
      const rawType = row.type || row['Transaction Type'] || row['transaction_type'] || 'Wire Transfer';
      const rawChannel = row.channel || row['Channel'] || 'Web Portal';
      const rawIpAddress = row.ipAddress || row['IP Address'] || row['ip_address'] || row.ip || '0.0.0.0';
      const rawLocation = row.location || row['Location'] || 'Unknown';
      const rawDevice = row.device || row['Device'] || 'Unknown';
      const rawFraudType = row.fraudType || row['Fraud Type'] || row['fraud_type'] || (rawScore >= 75 ? 'Critical Risk' : rawScore >= 50 ? 'Suspicious Behavior' : 'None / Low Risk');
      const rawLoginAttempts = parseInt(row.loginAttempts || row['Login Attempts'] || row['login_attempts'] || (rawScore >= 50 ? '3' : '1'));
      
      const parsedTimestamp = row.timestamp ? new Date(row.timestamp).getTime() : Date.now();
      const rawDate = row.date || row['Date'] || new Date(parsedTimestamp).toISOString().split('T')[0];
      const rawTime = row.time || row['Time'] || new Date(parsedTimestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

      return {
        id: rawTxId,
        userId: row.userId || row.user_id || 'ID-UNKNOWN',
        analystId: uid,
        activityType: (row.activityType || row.activity || 'transaction').toLowerCase() as ActivityType,
        amount: rawAmount,
        merchant: row.merchant || row.entity || rawCustomerName || 'Unknown Merchant',
        merchantType: row.merchantType || 'Retail',
        location: rawLocation,
        type: rawType,
        timestamp: parsedTimestamp,
        card: row.card || '****',
        score: rawScore,
        reasons: Array.isArray(row.reasons) ? row.reasons : (row.reasons ? row.reasons.split(';') : []),
        status: (row.status || (rawScore >= 75 ? 'blocked' : rawScore >= 50 ? 'flagged' : 'approved')).toLowerCase() as TransactionStatus,
        ipAddress: rawIpAddress,
        geoAccuracy: parseFloat(row.geoAccuracy || 5),
        device: rawDevice,
        os: row.os || 'Unknown',
        accountAgeDays: parseInt(row.accountAgeDays || 180),
        batchId,
        batchName: filename,
        // Integrated fields
        accountNumber: rawAccountNumber,
        customerName: rawCustomerName,
        bank: rawBank,
        transactionType: rawType,
        channel: rawChannel,
        fraudType: rawFraudType,
        loginAttempts: rawLoginAttempts,
        date: rawDate,
        time: rawTime
      };
    });

    // Commit transactions to Firestore
    newTransactions.forEach(tx => {
      setDoc(doc(db, 'transactions', tx.id), tx).catch(e => handleFirestoreError(e, OperationType.CREATE, 'transactions'));
    });

    // Save batch record to Firestore
    const batchData: CsvBatch = {
      id: batchId,
      filename,
      timestamp: Date.now(),
      recordCount: newTransactions.length,
      analystId: uid
    };
    
    setDoc(doc(db, 'csv_batches', batchId), batchData)
      .catch(e => handleFirestoreError(e, OperationType.CREATE, 'csv_batches'));

    setTransactions(prev => [...newTransactions, ...prev]);
    addLog(`INGEST_SUCCESS: ${newTransactions.length} forensic artifacts extracted from CSV: "${filename}".`);
    addSecurityLog('DATA_INGESTION', 'INFO', `Uploaded CSV "${filename}" with ${newTransactions.length} records by ${currentAnalyst?.id}`);
    
    // Update CSV connector status
    setConnectors(prev => prev.map(c => 
      c.id === 'CONN-002' ? { ...c, status: 'Connected', lastSync: new Date().toISOString() } : c
    ));
    
    setShowCSVUpload(false);
  };

  const handleRemoveCSVBatch = async (batchId: string, filename: string, recordCount: number) => {
    if (!currentAnalyst || !auth.currentUser) return;
    try {
      // Find all transactions matching the batchId
      const txsToRemove = transactions.filter(tx => tx.batchId === batchId);
      
      const deletePromises = txsToRemove.map(tx => 
        deleteDoc(doc(db, 'transactions', tx.id))
          .catch(e => handleFirestoreError(e, OperationType.DELETE, `transactions/${tx.id}`))
      );
      
      await Promise.all(deletePromises);
      
      // Delete the batch record itself
      await deleteDoc(doc(db, 'csv_batches', batchId))
        .catch(e => handleFirestoreError(e, OperationType.DELETE, `csv_batches/${batchId}`));
      
      addLog(`INGEST_REMOVED: CSV dataset "${filename}" containing ${recordCount} records has been securely purged.`);
      addSecurityLog('DATA_INGESTION', 'WARNING', `Removed CSV upload "${filename}" with ${recordCount} records by ${currentAnalyst.id}`);
      
      // Update connector standby if no CSV batches are left
      const stillHasCSV = csvBatches.some(b => b.id !== batchId);
      if (!stillHasCSV) {
        setConnectors(prev => prev.map(c => 
          c.id === 'CONN-002' ? { ...c, status: 'Standby', lastSync: undefined } : c
        ));
      }
    } catch (err: any) {
      addLog(`ERR: Purging CSV batch failed: ${err.message}`);
    }
  };

  const handleUpdateConnector = (updated: Connector) => {
    const newConnectors = connectors.map(c => c.id === updated.id ? updated : c);
    setConnectors(newConnectors);
    localStorage.setItem('system_connectors', JSON.stringify(newConnectors));
    setIsConfiguringConnector(false);
    setSelectedConnector(null);
  };

  const handleClaimCase = async (caseId: string) => {
    if (!currentAnalyst || !auth.currentUser) return;
    try {
      await setDoc(doc(db, 'cases', caseId), { 
        status: CaseStatus.IN_PROGRESS, 
        assignedTo: auth.currentUser.uid, 
        updatedAt: Date.now() 
      }, { merge: true });
      addLog(`CASE_CLAIM: ${caseId} assigned to ${currentAnalyst.name}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cases/${caseId}`);
    }
  };

  const handleResolveCase = async (caseId: string, status: CaseStatus) => {
    if (!auth.currentUser) return;
    try {
      await setDoc(doc(db, 'cases', caseId), { 
        status, 
        updatedAt: Date.now() 
      }, { merge: true });
      addLog(`CASE_RESOLVE: ${caseId} marked as ${status.toUpperCase()}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cases/${caseId}`);
    }
  };

  const handleRunAIReasoning = async (caseId: string) => {
    if (!currentAnalyst || !auth.currentUser) return;
    try {
      addLog(`AI_CO_REASONING: Invoking Gemini Forensic Auditing interface for case ${caseId}...`);
      const matchedCase = cases.find(c => c.id === caseId);
      if (!matchedCase) return;
      const tx = transactions.find(t => t.id === matchedCase.transactionId);
      if (!tx) {
        addLog(`AI_CO_REASONING_ERROR: Transaction evidence not found for case ${caseId}.`);
        return;
      }
      const aiResult = await analyzeTransactionWithGemini(tx, currentAnalyst);
      await setDoc(doc(db, 'cases', caseId), {
        aiAnalysis: aiResult,
        updatedAt: Date.now()
      }, { merge: true });
      addLog(`AI_CO_REASONING_COMPLETE: Real-time decision framework enriched for case ${caseId}.`);
    } catch (err: any) {
      addLog(`AI_CO_REASONING_ERROR: Analysis failure during case evaluation: ${err.message || err}`);
    }
  };

  const handleAddCaseNote = async (caseId: string, noteText: string, imageDataUrl?: string) => {
    if (!caseId || !auth.currentUser) return;
    const targetCase = cases.find(c => c.id === caseId);
    const existingNotes = targetCase?.notes || [];
    const authorName = currentAnalyst?.name || 'Analyst';
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    
    let formattedNote = `[${timestamp}] ${authorName}: ${noteText}`;
    if (imageDataUrl) {
      formattedNote += `\n[EVIDENCE_IMAGE]:${imageDataUrl}`;
    }

    try {
      await setDoc(doc(db, 'cases', caseId), {
        notes: [...existingNotes, formattedNote],
        updatedAt: Date.now()
      }, { merge: true });
      
      addLog(`CASE_EVIDENCE_ATTACHED: Saved topology snapshot evidence to Case ${caseId}`);
      addSecurityLog('EVIDENCE_SNAPSHOT', 'INFO', `Evidence image attached to Case ${caseId} by ${authorName}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `cases/${caseId}`);
    }
  };

  const handleBulkInject = async (count: number, onlyValid: boolean) => {
    const uid = auth.currentUser?.uid;
    if (!currentAnalyst || !uid) return;
    addLog(`MOCK_POPULATOR: Initiating safe injection of ${count} simulated ${onlyValid ? 'valid' : 'mixed'} transactions...`);
    try {
      const txs = Array.from({ length: count }, () => onlyValid ? generateValidTransaction() : generateTransaction());
      for (const tx of txs) {
        const txWithOwner = { ...tx, analystId: uid };
        await setDoc(doc(db, 'transactions', tx.id), txWithOwner);
        // If it's suspicious, we also create the case and trigger real-time alert
        if (txWithOwner.status === TransactionStatus.FLAGGED || txWithOwner.status === TransactionStatus.BLOCKED || txWithOwner.score >= 50) {
          triggerToast(txWithOwner);
          const caseId = `CASE-${txWithOwner.id.split('-')[1] || Date.now()}`;
          const newCase: Case = {
            id: caseId,
            transactionId: txWithOwner.id,
            ownerId: uid,
            status: CaseStatus.OPEN,
            assignedGroupId: Math.random() > 0.5 ? 'GRP-ALPHA' : 'GRP-BETA',
            openedAt: txWithOwner.timestamp,
            updatedAt: txWithOwner.timestamp,
            evidence: [txWithOwner.id],
            notes: [`Simulated Bulk Injection AI detection: ${txWithOwner.reasons.join(', ')}`]
          };
          await setDoc(doc(db, 'cases', caseId), newCase);
        }
      }
      addLog(`MOCK_POPULATOR_SUCCESS: Successfully loaded ${count} simulated ${onlyValid ? 'valid' : 'mixed'} records into Firebase.`);
    } catch (e: any) {
      addLog(`MOCK_POPULATOR_ERROR: Bulk injection failure: ${e.message || e}`);
    }
  };

  const handleCleanMixedThreats = async () => {
    if (!currentAnalyst || !auth.currentUser) return;
    setIsCleaningThreats(true);
    addLog(`MOCK_POPULATOR_CLEAN: Initiating purge of active mixed threat transactions and associated threat cases...`);
    try {
      // Identify all flagged, blocked, or high-risk threat transactions
      const threatsToClean = transactions.filter(tx => 
        tx.status === TransactionStatus.FLAGGED || 
        tx.status === TransactionStatus.BLOCKED || 
        tx.score >= 50
      );

      const threatTxIds = new Set(threatsToClean.map(tx => tx.id));

      // Find cases linked to those transactions or flagged as simulated threats
      const casesToClean = cases.filter(c => 
        threatTxIds.has(c.transactionId) || 
        c.notes.some(n => n.includes('Simulated Bulk Injection') || n.includes('Threat'))
      );

      // Execute bulk deletes from Firestore
      const txDeletePromises = threatsToClean.map(tx =>
        deleteDoc(doc(db, 'transactions', tx.id)).catch(e => handleFirestoreError(e, OperationType.DELETE, `transactions/${tx.id}`))
      );
      const caseDeletePromises = casesToClean.map(c =>
        deleteDoc(doc(db, 'cases', c.id)).catch(e => handleFirestoreError(e, OperationType.DELETE, `cases/${c.id}`))
      );

      await Promise.all([...txDeletePromises, ...caseDeletePromises]);

      addLog(`MOCK_POPULATOR_CLEAN_SUCCESS: Cleaned and purged ${threatsToClean.length} threat transactions and ${casesToClean.length} associated cases.`);
      addSecurityLog('THREAT_CLEANUP', 'INFO', `Purged ${threatsToClean.length} mixed threat transactions by ${currentAnalyst.id}`);
    } catch (e: any) {
      addLog(`MOCK_POPULATOR_CLEAN_ERROR: Failed to clean mixed threats: ${e.message || e}`);
    } finally {
      setIsCleaningThreats(false);
    }
  };

  const handleProcessDSR = (id: string, status: DataSubjectRequest['status']) => {
    setDsrRequests(prev => prev.map(r => 
      r.id === id ? { ...r, status, completedAt: status === 'Completed' ? Date.now() : undefined } : r
    ));
    const request = dsrRequests.find(r => r.id === id);
    if (request) {
      addSecurityLog('GDPR_DSR_PROCESS', 'INFO', `GDPR ${request.type} request for ${request.userId} marked as ${status.toUpperCase()} by ${currentAnalyst?.id}`);
      addLog(`GDPR Protocol: ${request.type} request for ${request.userId} ${status === 'Completed' ? 'executed' : 'rejected'}.`);
    }
  };

  const handleSaveNotes = useCallback(() => {
    if (!currentAnalyst) return;
    setIsSavingNotes(true);
    localStorage.setItem(`analyst_notes_${currentAnalyst.id}`, notes);
    setTimeout(() => {
      setIsSavingNotes(false);
      setSaveDropdownOpen(false);
    }, 800);
  }, [currentAnalyst, notes]);

  useEffect(() => {
    if (currentAnalyst) {
      setNotes(localStorage.getItem(`analyst_notes_${currentAnalyst.id}`) || '');
    } else {
      setNotes('');
    }
  }, [currentAnalyst]);

  // Behavioral Biometrics Tracking
  const [biometrics, setBiometrics] = useState({ typingSpeed: 0, mouseJitter: 0, lastActivity: Date.now() });
  const keyCount = useRef(0);
  const startTime = useRef(Date.now());
  const mouseMoves = useRef<{x: number, y: number, t: number}[]>([]);

  useEffect(() => {
    const handleKeyPress = () => {
      keyCount.current += 1;
      const elapsed = (Date.now() - startTime.current) / 60000; // minutes
      if (elapsed > 0) {
        setBiometrics(prev => ({ ...prev, typingSpeed: Math.floor(keyCount.current / elapsed), lastActivity: Date.now() }));
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      mouseMoves.current.push({ x: e.clientX, y: e.clientY, t: Date.now() });
      if (mouseMoves.current.length > 100) mouseMoves.current.shift();
      
      // Calculate jitter (variance in movement speed/direction)
      if (mouseMoves.current.length > 10) {
        let totalJitter = 0;
        let prevMove: {x: number, y: number, t: number} | null = null;
        for (const move of mouseMoves.current) {
          if (prevMove) {
            const dx = move.x - prevMove.x;
            const dy = move.y - prevMove.y;
            totalJitter += Math.sqrt(dx * dx + dy * dy);
          }
          prevMove = move;
        }
        setBiometrics(prev => ({ ...prev, mouseJitter: Math.min(totalJitter / 5000, 1), lastActivity: Date.now() }));
      }
    };

    window.addEventListener('keypress', handleKeyPress);
    window.addEventListener('mousemove', handleMouseMove);
    return () => {
      window.removeEventListener('keypress', handleKeyPress);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  // Persistence - Load session
  useEffect(() => {
    const savedAnalyst = localStorage.getItem('define_aplus_active_session');
    if (savedAnalyst) {
      try {
        setCurrentAnalyst(JSON.parse(savedAnalyst));
      } catch {
        localStorage.removeItem('define_aplus_active_session');
      }
    }
  }, []);

  // Persistence - Save session
  useEffect(() => {
    if (currentAnalyst) {
      localStorage.setItem('define_aplus_active_session', JSON.stringify(currentAnalyst));
    } else {
      localStorage.removeItem('define_aplus_active_session');
    }
  }, [currentAnalyst]);

  useEffect(() => {
    const init = async () => {
      setTransactions([]);
      setCases([]);
      addSecurityLog('SYSTEM_BOOT', 'INFO', 'Layered defense system initialized');
      addSecurityLog('CMEK_ACTIVE', 'INFO', `Data encryption managed by ${cmekConfig.keyProvider}`);
    };
    init();
  }, [addSecurityLog, cmekConfig]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (typeDropdownRef.current && !typeDropdownRef.current.contains(e.target as Node)) {
        setIsTypeDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Integrity Monitoring Loop
  useEffect(() => {
    const monitorIntegrity = async () => {
      if (transactions.length === 0) return;
      
      setIsIntegrityCheckRunning(true);
      const alerts: string[] = [];
      
      for (const tx of transactions) {
        if (tx.integrityHash) {
          const { integrityHash, ...data } = tx;
          const isValid = await verifyIntegrity(data, integrityHash);
          if (!isValid) {
            alerts.push(`TX_TAMPER_DETECTED: ${tx.id}`);
            addSecurityLog('DATA_INTEGRITY_VIOLATION', 'CRITICAL', `Hash mismatch for transaction ${tx.id}`);
          }
        }
      }
      
      setIntegrityAlerts(alerts);
      setIsIntegrityCheckRunning(false);
    };

    const interval = setInterval(monitorIntegrity, 30000); // Check every 30s
    return () => clearInterval(interval);
  }, [transactions, addSecurityLog]);

  const processedTransactions = useMemo(() => {
    const filtered = transactions.filter(tx => {
      const matchesSearch = tx.id.toLowerCase().includes(searchTerm.toLowerCase()) || 
        tx.merchant.toLowerCase().includes(searchTerm.toLowerCase()) ||
        tx.userId.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesType = selectedTypes.length === 0 || selectedTypes.includes(tx.type) || (selectedTypes.includes('Logins') && tx.activityType === 'login');
      
      const matchesClassification = !filterClassification || tx.annotation?.toLowerCase() === filterClassification.toLowerCase();

      const isClosed = tx.annotation === 'False Positive' || tx.annotation === 'Confirmed Fraud';
      const matchesClosedFilter = !hideClosed || !isClosed;

      return matchesSearch && matchesType && matchesClassification && matchesClosedFilter;
    });
    
    return filtered.sort((a, b) => {
      const factor = sortConfig.direction === 'asc' ? 1 : -1;
      if (a[sortConfig.key] < b[sortConfig.key]) return -1 * factor;
      if (a[sortConfig.key] > b[sortConfig.key]) return 1 * factor;
      return 0;
    });
  }, [transactions, searchTerm, sortConfig, selectedTypes, filterClassification, hideClosed]);

  useEffect(() => {
    const flagged = transactions.filter(t => t.status === TransactionStatus.FLAGGED).length;
    const blocked = transactions.filter(t => t.status === TransactionStatus.BLOCKED).length;
    setStats({
      total: transactions.length, flagged, blocked, accuracy: 98.2 + (Math.random() * 0.5),
      volume: transactions.reduce((acc, t) => acc + t.amount, 0)
    });
  }, [transactions]);

  useEffect(() => {
    if (currentAnalyst) getExpertSecurityTip(stats).then(tip => setSecurityTip(sanitizeModelOutput(tip)));
  }, [stats, currentAnalyst]);

  useEffect(() => {
    if (!autoRefresh || !currentAnalyst || !auth.currentUser) return;
    const interval = setInterval(() => {
      const uid = auth.currentUser?.uid;
      if (!uid) return;
      // 85% chance to generate a highly valid, low-risk transaction; 15% chance to generate mixed traffic (potentially suspicious)
      const nextTx = Math.random() < 0.85 ? generateValidTransaction() : generateTransaction();
      
      if (notificationsEnabled && (nextTx.status === TransactionStatus.FLAGGED || nextTx.status === TransactionStatus.BLOCKED)) {
        playSecurityAlert();
        setNewAlertIds(prev => {
          const next = new Set(prev);
          next.add(nextTx.id);
          return next;
        });
        setTimeout(() => {
          setNewAlertIds(prev => {
            const next = new Set(prev);
            next.delete(nextTx.id);
            return next;
          });
        }, 6000);
      }

      // 1. Enrich with current context
      const nextTxWithOwner = { ...nextTx, analystId: uid };

      // 2. Persist real-time simulated transaction to Firestore
      setDoc(doc(db, 'transactions', nextTxWithOwner.id), nextTxWithOwner)
        .catch(e => handleFirestoreError(e, OperationType.CREATE, 'transactions'));

      // 3. Persist automated case to Firestore
      if (nextTxWithOwner.status === TransactionStatus.FLAGGED || nextTxWithOwner.status === TransactionStatus.BLOCKED || nextTxWithOwner.score >= 50) {
        const caseId = `CASE-${nextTxWithOwner.id.split('-')[1] || Date.now()}`;
        const newCase: Case = {
          id: caseId,
          transactionId: nextTxWithOwner.id,
          ownerId: uid,
          status: CaseStatus.OPEN,
          assignedGroupId: Math.random() > 0.5 ? 'GRP-ALPHA' : 'GRP-BETA',
          openedAt: nextTxWithOwner.timestamp,
          updatedAt: nextTxWithOwner.timestamp,
          evidence: [nextTxWithOwner.id],
          notes: [`Real-time AI detection: ${nextTxWithOwner.reasons.join(', ')}`]
        };
        setDoc(doc(db, 'cases', caseId), newCase)
          .then(() => {
            // Background async trigger of Gemini AI reasoning
            analyzeTransactionWithGemini(nextTxWithOwner, currentAnalyst)
              .then(aiResult => {
                if (!auth.currentUser) return;
                setDoc(doc(db, 'cases', caseId), { aiAnalysis: aiResult, updatedAt: Date.now() }, { merge: true })
                  .catch(e => console.error("Could not update real-time case with Gemini reasoning:", e));
              })
              .catch(e => console.error("Background Gemini co-reasoning failure:", e));
          })
          .catch(e => handleFirestoreError(e, OperationType.CREATE, 'cases'));
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [autoRefresh, currentAnalyst, notificationsEnabled, cmekConfig]);

  const handleRemoveThreatActor = (id: string) => {
    setThreatActors(prev => prev.filter(actor => actor.id !== id));
    addSecurityLog('THREAT_ACTOR_REMOVED', 'WARNING', `Threat actor ${id} removed from intelligence database by ${currentAnalyst?.id}`);
    addLog(`Dossier for ${id} has been securely purged.`);
  };

  const handleBlockThreatActor = (id: string) => {
    const actor = threatActors.find(a => a.id === id);
    if (!actor) return;

    setThreatActors(prev => prev.map(a => a.id === id ? { ...a, isBlocked: true } : a));
    
    const newRule: IdsRule = {
      id: `BLOCK-${actor.id}-${Math.floor(Math.random() * 1000)}`,
      name: `DEFENSE: ${actor.name}`,
      description: `Targeted IPS block for ${actor.name}. Identified TTPs: ${actor.ttps.techniques.slice(0, 2).join(', ')}`,
      isEnabled: true,
      action: 'Block',
      threshold: 1
    };
    
    setIdsRules(prev => [...prev, newRule]);
    addSecurityLog('IPS_TARGETED_BLOCK', 'CRITICAL', `Targeted block enforced for ${actor.name} (${actor.id}).`);
    addLog(`ACTIVE DEFENSE: Targeted perimeter updated. ${actor.name} is now permanently blocked.`);
  };

  const handleBlockAllThreats = () => {
    threatActors.forEach(actor => {
      if (actor.isBlocked) return;
      handleBlockThreatActor(actor.id);
    });
  };

  const handleBlockAndHardenLazarus = useCallback(() => {
    const actorId = 'TA-042';
    
    // 1. Mark as blocked if not already
    setThreatActors(prev => prev.map(a => a.id === actorId ? { ...a, isBlocked: true } : a));

    // 2. Enhance IPS Perimeter
    const hardeningRules: IdsRule[] = [
      { id: 'LOCK-042-X1', name: 'CRYPTO_PROTECT: Financial Vault Lockdown', description: 'Blocking unauthorized egress to suspected Lazarus C2 financial infrastructure.', isEnabled: true, action: 'Block' },
      { id: 'LOCK-042-X2', name: 'HEURISTIC: Social Engineering Shield', description: 'Harden inbound communication headers for Lazarus spearphishing patterns.', isEnabled: true, action: 'Block' }
    ];
    setIdsRules(prev => {
      const existingIds = prev.map(r => r.id);
      const newRules = hardeningRules.filter(r => !existingIds.includes(r.id));
      return [...prev, ...newRules];
    });

    // 3. VPC Hardening
    setVpcPerimeter(prev => ({
      ...prev,
      restrictedServices: Array.from(new Set([...prev.restrictedServices, 'crypto.googleapis.com', 'compute.googleapis.com']))
    }));

    // 4. Critical Audit Log
    addSecurityLog('HARDENING_PROTOCOL_EXECUTED', 'CRITICAL', 'PLATFORM HARDENING: Zero-Trust perimeter established specifically for Lazarus Gourd (TA-042). All crypto-related services locked to high-assurance access levels.');
    addLog('CRITICAL: Platform hardening successfully deployed against Lazarus Gourd signatures.');
  }, [addLog, addSecurityLog]);

  const handleBlockAndHardenSilverfish = useCallback(() => {
    const actorId = 'TA-019';
    
    // 1. Mark as blocked
    setThreatActors(prev => prev.map(a => a.id === actorId ? { ...a, isBlocked: true } : a));

    // 2. Enhance IPS Perimeter
    const hardeningRules: IdsRule[] = [
      { id: 'LOCK-019-X1', name: 'SUPPLY_CHAIN_SHIELD: Binary Integrity', description: 'Blocking execution of unsigned binaries across industrial zones.', isEnabled: true, action: 'Block' },
      { id: 'LOCK-019-X2', name: 'LATERAL_SENTRY: Credential Isolation', description: 'Restricting NTLM/Kerberos traversal in micro-segmented zones.', isEnabled: true, action: 'Block' }
    ];
    setIdsRules(prev => {
      const existingIds = prev.map(r => r.id);
      const newRules = hardeningRules.filter(r => !existingIds.includes(r.id));
      return [...prev, ...newRules];
    });

    // 3. VPC Hardening
    setVpcPerimeter(prev => ({
      ...prev,
      restrictedServices: Array.from(new Set([...prev.restrictedServices, 'artifactregistry.googleapis.com', 'container.googleapis.com']))
    }));

    // 4. Critical Audit Log
    addSecurityLog('HARDENING_PROTOCOL_EXECUTED', 'CRITICAL', 'PLATFORM HARDENING: Industrial-grade integrity protocols activated for SILVERFISH-7 (TA-019).');
    addLog('CRITICAL: Platform hardening successfully deployed against SILVERFISH-7 supply-chain signatures.');
  }, [addLog, addSecurityLog]);

  const handleHardenActor = useCallback((id: string) => {
    if (id === 'TA-042') {
      handleBlockAndHardenLazarus();
    } else if (id === 'TA-019') {
      handleBlockAndHardenSilverfish();
    }
  }, [handleBlockAndHardenLazarus, handleBlockAndHardenSilverfish]);

  const handleSort = (key: SortKey) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc'
    }));
  };

  const toggleTypeSelection = (type: string) => {
    setSelectedTypes(prev => 
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
  };

  const handleAnalyze = async (tx: Transaction) => {
    setSelectedTx(tx);
    setAnalysis(null);
    setMerchantIntel(null);
    setChatHistory([]);
    setAutomationResult(null);
    setDetailTab('OVERVIEW');
    setIsAnalyzing(true);
    addLog(`Initiating AI forensic scan for ${tx.id}...`);
    addSecurityLog('FORENSIC_SCAN_INIT', 'INFO', `Analyst ${currentAnalyst?.id} initiated scan for ${tx.id}`);
    setCurrentView('FORENSICS');
    try {
      const result = await analyzeTransactionWithGemini(tx, currentAnalyst);
      
      // Apply Output Filtering to all string fields in the result
      const sanitizedResult: AIAnalysisResult = {
        ...result,
        forensicSummary: sanitizeModelOutput(result.forensicSummary),
        recommendedAction: sanitizeModelOutput(result.recommendedAction),
        behavioralInsight: sanitizeModelOutput(result.behavioralInsight),
        keyRiskFactors: result.keyRiskFactors.map(rf => ({
          ...rf,
          factor: sanitizeModelOutput(rf.factor)
        }))
      };
      
      setAnalysis(sanitizedResult);
      addLog(`Forensic scan complete for ${tx.id}.`);
    } catch (_err) {
      if (_err instanceof SecurityGuardrailError) {
        addLog(`SECURITY_ALERT: ${_err.message}`);
        addSecurityLog('GUARDRAIL_TRIGGERED', 'CRITICAL', `Action: ${_err.type} | Details: ${_err.message}`);
        setGuardrailTriggers(prev => prev + 1);
        setModelHealth('Attacked');
      } else {
        addLog(`ERR: Forensic scan failed.`);
        addSecurityLog('MODEL_ERROR', 'WARNING', `Scan failed for ${tx.id}`);
      }
    } finally {
      setIsAnalyzing(false);
    }
  };

  const triggerToast = useCallback((tx: Transaction) => {
    const score = tx.score ?? 70;
    if (score < alertThreshold && tx.status !== TransactionStatus.FLAGGED && tx.status !== TransactionStatus.BLOCKED) {
      return;
    }

    const newAlert: SecurityAlert = {
      id: `alert-${tx.id}-${Date.now()}`,
      type: tx.status,
      message: `${tx.status === TransactionStatus.BLOCKED ? 'CRITICAL INTERDICTION' : 'SUSPICIOUS TRANSACTION DETECTED'}: Transaction ${tx.id} ($${tx.amount?.toLocaleString()}) flagged at ${tx.merchant}`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      transaction: tx,
      read: false,
      acknowledged: false,
      severity: score >= 85 || tx.status === TransactionStatus.BLOCKED ? 'CRITICAL' : score >= 70 ? 'HIGH' : 'MEDIUM',
      riskScore: score,
      reasons: tx.reasons
    };

    setSecurityAlerts(prev => {
      if (prev.some(a => a.transaction?.id === tx.id)) return prev;
      return [...prev, newAlert];
    });

    if (soundEnabled) {
      playSecurityAlert(soundProfile);
    }

    setNewAlertIds(prev => {
      const next = new Set(prev);
      next.add(tx.id);
      return next;
    });

    setTimeout(() => {
      setNewAlertIds(prev => {
        const next = new Set(prev);
        next.delete(tx.id);
        return next;
      });
    }, 6000);
  }, [alertThreshold, soundEnabled, soundProfile]);

  const handleAcknowledgeAlert = (alertId: string) => {
    setSecurityAlerts(prev => prev.map(a => a.id === alertId ? { ...a, acknowledged: true, read: true } : a));
  };

  const handleDismissAlertToast = (alertId: string) => {
    setSecurityAlerts(prev => prev.map(a => a.id === alertId ? { ...a, read: true } : a));
  };

  const handleAcknowledgeAllAlerts = () => {
    setSecurityAlerts(prev => prev.map(a => ({ ...a, acknowledged: true, read: true })));
    addLog('ALERT_CENTER: Acknowledged all active suspicious transaction alerts.');
  };

  const handleClearAllAlerts = () => {
    setSecurityAlerts([]);
    addLog('ALERT_CENTER: Cleared real-time alert stream.');
  };

  const handleBlockTxFromAlert = async (txId: string) => {
    if (!auth.currentUser) return;
    try {
      await setDoc(doc(db, 'transactions', txId), {
        status: TransactionStatus.BLOCKED,
        reasons: ['INTERDICTED_VIA_REALTIME_ALERT_CENTER']
      }, { merge: true });

      addLog(`INTERDICTION_EXECUTE: Transaction ${txId} blocked via Real-Time Alert Center.`);
      addSecurityLog('ALERT_INTERDICTION', 'CRITICAL', `Analyst ${auth.currentUser.uid} interdicted TX ${txId}`);

      setSecurityAlerts(prev => prev.map(a => a.transaction?.id === txId ? {
        ...a,
        read: true,
        acknowledged: true,
        transaction: { ...a.transaction, status: TransactionStatus.BLOCKED }
      } : a));
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `transactions/${txId}`);
    }
  };

  const handleInspectTxFromAlert = (alert: SecurityAlert) => {
    handleDismissAlertToast(alert.id);
    if (alert.transaction) {
      handleAnalyze(alert.transaction);
      setCurrentView('FORENSICS');
    }
  };

  const handleTriggerTestAlert = () => {
    const testTx = generateTransaction();
    testTx.score = 92;
    testTx.status = TransactionStatus.FLAGGED;
    testTx.reasons = ['TEST_ALERT_TRIGGERED', 'GEO_JUMP_SUSPICION', 'HIGH_VELOCITY_STRUCTURING'];
    triggerToast(testTx);
    addLog('ALERT_TEST: Generated synthetic real-time suspicious transaction alert.');
  };

  const handleUpdateAnnotation = async (txId: string, annotation: any) => {
    if (!auth.currentUser) return;
    try {
      await setDoc(doc(db, 'transactions', txId), { annotation }, { merge: true });
      addLog(`Updated annotation for ${txId} to ${annotation}`);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `transactions/${txId}`);
    }
  };

  const handleUpdateAnnotationNotes = async (txId: string, notes: string) => {
    if (!auth.currentUser) return;
    try {
      await setDoc(doc(db, 'transactions', txId), { annotationNotes: notes }, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `transactions/${txId}`);
    }
  };

  const handleTriggerAutomation = async () => {
    if (!selectedTx || !currentAnalyst) return;
    setIsAutomating(true);
    setAutomationResult(null);
    try {
      const res = await triggerN8nWorkflow(selectedTx, 'MANUAL_TRIGGER', currentAnalyst.name);
      setAutomationResult(res);
      if (res.success) {
        addLog(`AUTOMATION: ${res.message} for ${selectedTx.id}`);
      } else {
        addLog(`AUTOMATION ERROR: ${res.message} for ${selectedTx.id}`);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown error';
      setAutomationResult({ success: false, message: msg });
      addLog(`AUTOMATION ERROR: ${msg}`);
    } finally {
      setIsAutomating(false);
    }
  };

  const handleFetchMerchantIntel = async () => {
    if (!selectedTx) return;
    setIsFetchingIntel(true);
    addLog(`Querying global intelligence for entity: ${selectedTx.merchant}`);
    try {
      const intel = await verifyMerchantReputation(selectedTx.merchant);
      const filteredIntel = {
        ...intel,
        summary: sanitizeModelOutput(intel.summary)
      };
      setMerchantIntel(filteredIntel);
      addLog(`Reputation analysis received.`);
    } catch (err) {
      if (err instanceof SecurityGuardrailError) {
        addLog(`SECURITY_ALERT: ${err.message}`);
        addSecurityLog('GUARDRAIL_TRIGGERED', 'CRITICAL', `Action: ${err.type} | Details: ${err.message}`);
        setGuardrailTriggers(prev => prev + 1);
      } else {
        addLog(`ERR: Merchant intelligence stream failed.`);
      }
    } finally {
      setIsFetchingIntel(false);
    }
  };

  const handleChat = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!chatMessage.trim() || !selectedTx || isChatting) return;

    const userMsg = chatMessage;
    const sanitizedMsg = sanitizeModelInput(userMsg);
    
    if (sanitizedMsg !== userMsg) {
      const newTriggers = guardrailTriggers + 1;
      setGuardrailTriggers(newTriggers);
      addSecurityLog('MODEL_PROTECTION_TRIGGER', 'WARNING', `Sanitized prompt from ${currentAnalyst?.id}`);
      
      if (newTriggers >= 3) {
        setModelHealth('Attacked');
        addSecurityLog('MODEL_UNDER_ATTACK', 'CRITICAL', `Multiple prompt injection attempts from ${currentAnalyst?.id}`);
      } else {
        setModelHealth('Degraded');
      }
    }

    setChatMessage('');
    setIsChatting(true);
    
    const newHistory = [...chatHistory, { role: 'user' as const, parts: [{ text: sanitizedMsg }] }];
    setChatHistory(newHistory);

    try {
      const response = await investigativeChat(selectedTx, chatHistory, sanitizedMsg);
      const filteredResponse = sanitizeModelOutput(response);
      setChatHistory(prev => [...prev, { role: 'model' as const, parts: [{ text: filteredResponse }] }]);
    } catch (err) {
      if (err instanceof SecurityGuardrailError) {
        addLog(`SECURITY_ALERT: ${err.message}`);
        addSecurityLog('GUARDRAIL_TRIGGERED', 'CRITICAL', `Action: ${err.type} | Details: ${err.message}`);
        setGuardrailTriggers(prev => prev + 1);
      } else {
        addSecurityLog('MODEL_ERROR', 'WARNING', 'Chat response failure');
        addLog(`ERR: Investigation stream interrupted.`);
      }
    } finally {
      setIsChatting(false);
    }
  };

  const downloadCSVReport = useCallback(() => {
    if (processedTransactions.length === 0) return;
    setIsExporting(true);
    // Use setTimeout to allow UI to update to "Exporting..." state before heavy processing
    setTimeout(() => {
      exportTransactionsToCSV(processedTransactions, `define_aplus_forensic_report_${new Date().toISOString().split('T')[0]}.csv`);
      addLog('Security forensic report exported to CSV.');
      setIsExporting(false);
    }, 10);
  }, [processedTransactions, addLog]);

  const exportTransactionsToCSV = (txs: Transaction[], filename: string) => {
    if (txs.length === 0) return;
    
    // Optimized CSV generation containing exactly the requested features
    const headers = [
      'Transaction ID', 
      'Date', 
      'Time', 
      'Account Number', 
      'Customer Name', 
      'Bank', 
      'Transaction Type', 
      'Amount (USD)', 
      'Channel', 
      'IP Address', 
      'Location', 
      'Device', 
      'Fraud Type', 
      'Login Attempts', 
      'Risk Score'
    ];
    const csvRows = [headers.join(',')];
    
    for (const tx of txs) {
      // Format Date and Time
      const dateStr = tx.date || new Date(tx.timestamp).toISOString().split('T')[0];
      const timeStr = tx.time || new Date(tx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      
      const row = [
        tx.id,
        dateStr,
        timeStr,
        `"${(tx.accountNumber || '').replace(/"/g, '""')}"`,
        `"${(tx.customerName || '').replace(/"/g, '""')}"`,
        `"${(tx.bank || '').replace(/"/g, '""')}"`,
        `"${(tx.transactionType || tx.type || '').replace(/"/g, '""')}"`,
        tx.amount,
        `"${(tx.channel || 'Web Portal').replace(/"/g, '""')}"`,
        decryptTxField(tx, 'ipAddress'),
        `"${decryptTxField(tx, 'location').replace(/"/g, '""')}"`,
        `"${tx.device.replace(/"/g, '""')}"`,
        `"${(tx.fraudType || '').replace(/"/g, '""')}"`,
        tx.loginAttempts || 1,
        tx.score
      ];
      csvRows.push(row.join(','));
    }
    
    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    
    // Clean up: remove link and revoke URL to prevent memory leaks
    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 100);
  };

  const exportSelectedToCSV = useCallback(() => {
    const selectedTxs = transactions.filter(tx => selectedTxIds.has(tx.id));
    if (selectedTxs.length === 0) return;
    setIsExporting(true);
    setTimeout(() => {
      exportTransactionsToCSV(selectedTxs, `define_aplus_selected_report_${new Date().toISOString().split('T')[0]}.csv`);
      addLog(`Exported ${selectedTxs.length} selected activities to CSV.`);
      setIsExporting(false);
    }, 10);
  }, [selectedTxIds, transactions, addLog]);

  const exportVelocityDataToCSV = useCallback(() => {
    if (velocityFilteredTransactions.length === 0) return;
    setIsExporting(true);
    setTimeout(() => {
      const modeStr = velocityViewMode === 'chart' 
        ? 'time_series' 
        : velocityViewMode === 'heatmap' 
          ? 'heatmap_density' 
          : 'volume_histogram';
      exportTransactionsToCSV(
        velocityFilteredTransactions,
        `activity_velocity_${modeStr}_${velocityRiskFilter.toLowerCase()}_${new Date().toISOString().split('T')[0]}.csv`
      );
      addLog(`Exported ${velocityFilteredTransactions.length} Activity Velocity raw data points (${velocityViewMode} view, ${velocityRiskFilter} filter) to CSV.`);
      setIsExporting(false);
    }, 10);
  }, [velocityFilteredTransactions, velocityViewMode, velocityRiskFilter, addLog]);

  const handleGenerateVelocityPdfReport = useCallback(async () => {
    if (velocityFilteredTransactions.length === 0) return;
    setIsGeneratingPdfReport(true);
    addLog(`PDF_REPORT_INIT: Generating Gemini AI Forensic Velocity Report for ${velocityFilteredTransactions.length} filtered transactions...`);
    
    try {
      const aiReport = await fetchVelocityForensicReport(
        velocityFilteredTransactions,
        velocityRiskFilter,
        velocityViewMode,
        {
          score: velocityThresholdScore,
          volume: velocityThresholdVolume,
          enabled: isVelocityThresholdEnabled
        },
        currentAnalyst
      );

      generateVelocityPDF(
        velocityFilteredTransactions,
        velocityRiskFilter,
        velocityViewMode,
        {
          score: velocityThresholdScore,
          volume: velocityThresholdVolume,
          enabled: isVelocityThresholdEnabled
        },
        aiReport,
        currentAnalyst
      );

      addLog(`PDF_REPORT_SUCCESS: Exported Forensic Velocity Report PDF (${velocityFilteredTransactions.length} txs, ${velocityRiskFilter} filter).`);
    } catch (err: any) {
      console.error("Failed to generate PDF forensic report:", err);
      addLog(`PDF_REPORT_ERROR: PDF generation failed: ${err.message || 'Unknown error'}`);
    } finally {
      setIsGeneratingPdfReport(false);
    }
  }, [velocityFilteredTransactions, velocityRiskFilter, velocityViewMode, velocityThresholdScore, velocityThresholdVolume, isVelocityThresholdEnabled, currentAnalyst, addLog]);

  const handleDispatchN8nThresholdAlert = useCallback(async (isAuto = false) => {
    if (!isVelocityThresholdEnabled) {
      if (!isAuto) {
        setN8nAlertStatusMsg('Threshold markers are disabled. Enable threshold markers to dispatch alerts.');
        setTimeout(() => setN8nAlertStatusMsg(null), 4000);
      }
      return;
    }

    const scoreBreached = velocityFilteredTransactions.filter(tx => tx.score >= velocityThresholdScore);
    const isVolumeSurge = velocityFilteredTransactions.length >= velocityThresholdVolume;

    if (scoreBreached.length === 0 && !isVolumeSurge) {
      if (!isAuto) {
        setN8nAlertStatusMsg('No current transactions surpass configured threshold markers.');
        setTimeout(() => setN8nAlertStatusMsg(null), 4000);
      }
      return;
    }

    const breachType = (scoreBreached.length > 0 && isVolumeSurge)
      ? 'CRITICAL_SURGE'
      : scoreBreached.length > 0
        ? 'SCORE'
        : 'VOLUME';

    const breachedList = scoreBreached.length > 0 ? scoreBreached : velocityFilteredTransactions;

    setIsDispatchingN8nAlert(true);
    setN8nAlertStatusMsg(`Dispatching n8n ${velocityNotifyChannel.toUpperCase()} alert...`);

    try {
      const res = await triggerVelocityThresholdNotification({
        breachedTransactions: breachedList,
        thresholds: {
          score: velocityThresholdScore,
          volume: velocityThresholdVolume,
          enabled: isVelocityThresholdEnabled
        },
        channel: velocityNotifyChannel,
        analystName: currentAnalyst ? currentAnalyst.name : 'System Security Lead',
        breachType,
        customWebhookUrl: customN8nWebhookUrl || undefined
      });

      if (res.success) {
        const msg = `${res.simulated ? 'SIMULATED' : 'DISPATCHED'}: n8n ${velocityNotifyChannel.toUpperCase()} alert sent (${breachType}: ${breachedList.length} txs).`;
        setN8nAlertStatusMsg(msg);
        addLog(`N8N_VELOCITY_ALERT: ${msg}`);
        setLastN8nAutoAlertTime(Date.now());
      } else {
        setN8nAlertStatusMsg(`ERROR: ${res.message}`);
        addLog(`N8N_VELOCITY_ALERT_ERROR: ${res.message}`);
      }
    } catch (err: any) {
      setN8nAlertStatusMsg(`ERROR: ${err.message || 'Dispatch failed'}`);
    } finally {
      setIsDispatchingN8nAlert(false);
      setTimeout(() => setN8nAlertStatusMsg(null), 6000);
    }
  }, [
    isVelocityThresholdEnabled,
    velocityFilteredTransactions,
    velocityThresholdScore,
    velocityThresholdVolume,
    velocityNotifyChannel,
    currentAnalyst,
    customN8nWebhookUrl,
    addLog
  ]);

  useEffect(() => {
    if (!isVelocityThresholdEnabled || !autoNotifyOnThreshold) return;
    if (velocityFilteredTransactions.length === 0) return;

    const now = Date.now();
    // 30 seconds cooldown for automated alert triggers
    if (now - lastN8nAutoAlertTime < 30000) return;

    const scoreBreached = velocityFilteredTransactions.filter(tx => tx.score >= velocityThresholdScore);
    const isVolumeSurge = velocityFilteredTransactions.length >= velocityThresholdVolume;

    if (scoreBreached.length > 0 || isVolumeSurge) {
      handleDispatchN8nThresholdAlert(true);
    }
  }, [
    isVelocityThresholdEnabled,
    autoNotifyOnThreshold,
    velocityFilteredTransactions,
    velocityThresholdScore,
    velocityThresholdVolume,
    lastN8nAutoAlertTime,
    handleDispatchN8nThresholdAlert
  ]);

  const handleInterdictIp = useCallback((ip: string) => {
    addLog(`IPS_INTERDICT_ENFORCED: Implemented immediate perimeter firewall drop rule for origin IP ${ip}.`);
    addSecurityLog('IPS_TARGETED_BLOCK', 'CRITICAL', `Interdicted origin IP address ${ip} across perimeter firewalls.`);
    playSecurityAlert();
  }, [addLog, addSecurityLog]);

  const toggleTxSelection = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedTxIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleAllSelection = () => {
    if (selectedTxIds.size === processedTransactions.length && processedTransactions.length > 0) {
      setSelectedTxIds(new Set());
    } else {
      setSelectedTxIds(new Set(processedTransactions.map(tx => tx.id)));
    }
  };

  const latestAddSecurityLog = useRef(addSecurityLog);
  useEffect(() => {
    latestAddSecurityLog.current = addSecurityLog;
  }, [addSecurityLog]);

  const [lastEmailSent, setLastEmailSent] = useState(0);

  const seededTxsForUidRef = useRef<string | null>(null);
  const seededCasesForUidRef = useRef<string | null>(null);
  const seededAmlForUidRef = useRef<string | null>(null);

  useEffect(() => {
    const testConnection = async () => {
      try {
        await getDocFromServer(doc(db, 'test', 'connection'));
        console.log("Firestore connection verified.");
      } catch (error) {
        if(error instanceof Error && error.message.includes('the client is offline')) {
          console.error("Please check your Firebase configuration.");
        }
      }
    };
    testConnection();

    const unsubscribe = onAuthStateChanged(auth, async (user: FirebaseUser | null) => {
      setIsAuthLoading(false);
      if (user) {
        const userEmail = user.email?.toLowerCase();
        let operator = AUTHORIZED_OPERATORS.find(op => op.id.toLowerCase() === userEmail);
        if (!operator && userEmail === 'camohg@gmail.com') {
          operator = AUTHORIZED_OPERATORS[0]; // Default to Camohg 1 (Admin) for Google log-in
        }

        // 1. Immediately set the local profile from operator source-of-truth if available
        if (operator) {
          setCurrentAnalyst({
            id: user.uid,
            name: operator.name,
            role: operator.role,
            roleLabel: operator.roleLabel || 'Security Analyst',
            clearance: operator.clearance,
            avatarColor: operator.avatarColor || 'from-purple-500 to-indigo-600',
            location: operator.location || { city: 'Global Hub', coords: { lat: 0, lng: 0 } },
            groupIds: operator.groupIds || []
          });
        } else {
          setCurrentAnalyst({
            id: user.uid,
            name: user.displayName || user.email?.split('@')[0] || 'Unknown Agent',
            role: Role.ANALYST,
            roleLabel: 'External Investigator',
            clearance: 1,
            avatarColor: 'from-slate-500 to-slate-700',
            location: { city: 'Digital Nexus', coords: { lat: 0, lng: 0 } },
            groupIds: []
          });
        }

        // 2. Fetch or update profile in Firestore in the background
        const analystRef = doc(db, 'analysts', user.uid);
        try {
          const snapshot = await getDocFromServer(analystRef);
          let currentProfile: Analyst | null = null;

          if (snapshot.exists()) {
            const data = snapshot.data() as Analyst;
            if (operator && (data.role !== operator.role || data.clearance !== operator.clearance || data.name !== operator.name)) {
              // Update stale profile in DB
              const updatedProfile = {
                ...data,
                name: operator.name,
                role: operator.role,
                clearance: operator.clearance,
                location: operator.location || data.location,
                groupIds: operator.groupIds || data.groupIds
              };
              await setDoc(analystRef, updatedProfile);
              currentProfile = updatedProfile;
            } else {
              currentProfile = data;
            }
          } else {
            const newProfile: Analyst = operator ? {
              id: user.uid,
              name: operator.name,
              role: operator.role,
              clearance: operator.clearance,
              location: operator.location,
              groupIds: operator.groupIds,
              avatarColor: operator.avatarColor || 'from-purple-500 to-indigo-600',
            } as any : {
              id: user.uid,
              name: user.displayName || user.email?.split('@')[0] || 'Unknown Agent',
              role: Role.ANALYST,
              clearance: 1,
              avatarColor: 'from-slate-500 to-slate-700',
              location: { city: 'Digital Nexus', coords: { lat: 0, lng: 0 } },
              groupIds: []
            } as any;
            
            await setDoc(analystRef, newProfile);
            currentProfile = newProfile;
          }
          if (currentProfile) {
            setCurrentAnalyst(currentProfile);
          }
        } catch (err) {
          handleFirestoreError(err, OperationType.GET, `analysts/${user.uid}`);
          // If we had an operator already loaded, do NOT overwrite it with local fallback
          if (!operator) {
            setCurrentAnalyst({
              id: user.uid,
              name: user.displayName || user.email?.split('@')[0] || 'Unknown Agent',
              role: Role.ANALYST,
              roleLabel: 'External Investigator',
              clearance: 1,
              avatarColor: 'from-slate-500 to-slate-700',
              location: { city: 'Digital Nexus', coords: { lat: 0, lng: 0 } },
              groupIds: []
            });
          }
        }
        latestAddSecurityLog.current('AUTH_SUCCESS', 'INFO', `Session established for ${user.email}`);
      } else {
        setCurrentAnalyst(null);
      }
    });

    return unsubscribe;
  }, []);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!currentAnalyst || !uid) {
      setTransactions([]);
      return;
    }

    const unsubTxs = onSnapshot(query(
      collection(db, 'transactions'),
      where('analystId', '==', uid),
      limit(100)
    ), (snapshot) => {
      const txs = snapshot.docs.map(d => d.data() as Transaction);
      txs.sort((a, b) => b.timestamp - a.timestamp);
      setTransactions(txs);
      
      // Seed data once per authenticated user if empty
      if (txs.length === 0 && auth.currentUser && seededTxsForUidRef.current !== uid) {
        seededTxsForUidRef.current = uid;
        addLog("SEC_OPS: Primary datastore empty. Synchronizing initial forensic set with robust valid transaction streams...");
        const validSet = Array.from({ length: 25 }, () => generateValidTransaction());
        const mixedSet = Array.from({ length: 5 }, () => generateTransaction());
        const initialSet = [...validSet, ...mixedSet];
        initialSet.forEach(tx => {
          const txWithOwner = { ...tx, analystId: uid };
          setDoc(doc(db, 'transactions', tx.id), txWithOwner).catch(e => handleFirestoreError(e, OperationType.CREATE, 'transactions'));
        });
      } else if (!isFirstTxLoadRef.current) {
        // Trigger alerts for newly added real-time high-risk transactions
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const tx = change.doc.data() as Transaction;
            const isHighRisk = tx.status === TransactionStatus.FLAGGED || tx.status === TransactionStatus.BLOCKED || tx.score >= 70;
            if (isHighRisk) {
              triggerToast(tx);
            }
          }
        });
      } else {
        isFirstTxLoadRef.current = false;
      }
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'transactions'));

    return () => unsubTxs();
  }, [currentAnalyst?.id, addLog, triggerToast]);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!currentAnalyst || !uid) {
      setCsvBatches([]);
      return;
    }

    const unsubBatches = onSnapshot(query(
      collection(db, 'csv_batches'),
      where('analystId', '==', uid),
      limit(50)
    ), (snapshot) => {
      const batches = snapshot.docs.map(d => d.data() as CsvBatch);
      batches.sort((a, b) => b.timestamp - a.timestamp);
      setCsvBatches(batches);
      
      // Auto-purge any currently uploaded CSV streams/datasets from the platform
      if (batches.length > 0) {
        batches.forEach(batch => {
          handleRemoveCSVBatch(batch.id, batch.filename, batch.recordCount)
            .then(() => {
              addLog(`AUTO_PURGE: Securely removed uploaded CSV "${batch.filename}" from the platform.`);
            })
            .catch(e => {
              console.error("Auto-purge error:", e);
            });
        });
      }
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'csv_batches'));

    return () => unsubBatches();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentAnalyst?.id]);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!currentAnalyst || !uid) {
      setCases([]);
      return;
    }

    const unsubCases = onSnapshot(query(
      collection(db, 'cases'),
      where('ownerId', '==', uid),
      limit(100)
    ), (snapshot) => {
      const c = snapshot.docs.map(d => d.data() as Case);
      c.sort((a, b) => b.updatedAt - a.updatedAt);
      setCases(c);
      
      // Seed cases once per authenticated user if empty and txs exist in state
      if (c.length === 0 && auth.currentUser && seededCasesForUidRef.current !== uid) {
        setTransactions(prevTxs => {
          const userTxs = prevTxs.filter(tx => tx.analystId === uid);
          if (userTxs.length > 0) {
            seededCasesForUidRef.current = uid;
            const now = Date.now();
            const seedCase: Case = {
              id: `CASE-${now}`,
              transactionId: userTxs[0].id,
              ownerId: uid,
              status: CaseStatus.OPEN,
              assignedTo: uid,
              notes: ['Initial automated case generation'],
              openedAt: now,
              updatedAt: now,
              evidence: [userTxs[0].id]
            };
            setDoc(doc(db, 'cases', seedCase.id), seedCase).catch(e => handleFirestoreError(e, OperationType.CREATE, 'cases'));
          }
          return prevTxs;
        });
      }
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'cases'));

    return () => unsubCases();
  }, [currentAnalyst?.id]);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!currentAnalyst || !uid) {
      setSecurityLogs([]);
      return;
    }

    const unsubLogs = onSnapshot(query(
      collection(db, 'security_logs'), 
      where('analystId', '==', uid),
      limit(100)
    ), (snapshot) => {
      const logs = snapshot.docs.map(d => d.data() as SecurityLog);
      logs.sort((a, b) => b.timestamp - a.timestamp);
      setSecurityLogs(logs);
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'security_logs'));

    return () => unsubLogs();
  }, [currentAnalyst?.id]);

  useEffect(() => {
    const uid = auth.currentUser?.uid;
    if (!currentAnalyst || !uid) {
      setAmlCases([]);
      return;
    }

    const unsubAml = onSnapshot(query(
      collection(db, 'aml_cases'),
      where('assignedAnalyst', '==', uid),
      limit(20)
    ), (snapshot) => {
      const cases = snapshot.docs.map(d => d.data() as AmlCase);
      cases.sort((a, b) => b.updatedAt - a.updatedAt);
      setAmlCases(cases);

      // Update AML Stats based on fetched cases
      setAmlStats({
        activeInvestigations: cases.filter(c => c.status === 'Under Investigation').length,
        sarFiledCount: cases.filter(c => c.status === 'SAR Filed').length,
        totalLaunderingRisk: cases.length > 0 ? (cases.filter(c => c.riskLevel === 'Critical' || c.riskLevel === 'High').length / cases.length) : 0,
        flaggedVolume: cases.reduce((acc, c) => acc + c.totalVolume, 0)
      });
      
      // Seed AML cases once per authenticated user if empty
      if (cases.length === 0 && auth.currentUser && seededAmlForUidRef.current !== uid) {
        seededAmlForUidRef.current = uid;
        addLog("AML_SYNC: Compliance vault empty. Initializing regulatory seed targets...");
        const seedAmlCases: AmlCase[] = [
          {
            id: `AML-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
            userId: 'USER-9921',
            userName: 'Hyperion Global Holdings',
            riskLevel: 'Critical',
            status: 'Under Investigation',
            detectedAt: Date.now() - 86400000 * 2,
            updatedAt: Date.now(),
            indicators: ['Rapid Layering', 'Offshore Smurfing', 'Sanctioned Region Hop'],
            totalVolume: 12500000,
            transactionCount: 45,
            assignedAnalyst: uid,
            notes: ['Initial AI flagging based on velocity spike.'],
            pepStatus: true,
            sanctionMatch: true,
            flowRoutes: [
              { id: '1', source: 'Internal-Ops', target: 'Cayman-Offshore', amount: 450000, timestamp: Date.now(), type: 'Wire', riskScore: 88 },
              { id: '2', source: 'Cayman-Offshore', target: 'Shell-Corp-A', amount: 400000, timestamp: Date.now(), type: 'ACH', riskScore: 92 }
            ]
          },
          {
            id: `AML-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
            userId: 'USER-1102',
            userName: 'Elena Petrova',
            riskLevel: 'High',
            status: 'Pending',
            detectedAt: Date.now() - 86400000 * 5,
            updatedAt: Date.now(),
            indicators: ['Unusual Round Dollar Amts', 'Structuring'],
            totalVolume: 850000,
            transactionCount: 12,
            assignedAnalyst: uid,
            notes: ['Repeated sub-$10k cash deposits across 12 branches.'],
            pepStatus: false,
            sanctionMatch: false
          }
        ];

        seedAmlCases.forEach(ac => {
          setDoc(doc(db, 'aml_cases', ac.id), ac).catch(e => handleFirestoreError(e, OperationType.CREATE, 'aml_cases'));
        });
      }
    }, (err) => handleFirestoreError(err, OperationType.LIST, 'aml_cases'));

    return () => unsubAml();
  }, [currentAnalyst?.id, addLog]);

  const handleGoogleLogin = async () => {
    setIsLoggingIn(true);
    setLoginError(null);
    const provider = new GoogleAuthProvider();
    
    try {
      const result = await signInWithPopup(auth, provider);
      addLog(`AUTH_SUCCESS: Session authorized via Google for ${result.user.email}`);
    } catch (err: any) {
      const msg = err.message || 'Google authentication sequence failed.';
      setLoginError(msg);
      addSecurityLog('AUTH_FAILURE', 'CRITICAL', `Failed Google auth attempt: ${msg}`);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleManualLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError(null);
    
    try {
      if (isSignUp) {
        const userCredential = await createUserWithEmailAndPassword(auth, loginName, loginPassword);
        await sendEmailVerification(userCredential.user);
        addLog(`SIGNUP_SUCCESS: New agent account provisioned for ${loginName}. Verification email sent.`);
        setLoginError('Verification email sent. Please verify your account to access sensitive dashboards.');
      } else {
        await signInWithEmailAndPassword(auth, loginName, loginPassword);
        addLog(`AUTH_SUCCESS: Session authorized for ${loginName}`);
      }
      setLoginName('');
      setLoginPassword('');
    } catch (err: any) {
      const msg = err.message || 'Authentication sequence failed.';
      setLoginError(msg);
      addSecurityLog('AUTH_FAILURE', 'CRITICAL', `Failed auth attempt for: ${loginName}`);
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
      setCurrentView('FORENSICS');
      setSelectedTx(null);
      setShowLogoutConfirm(false);
      addSecurityLog('AUTH_REVOKED', 'INFO', `Session terminated by analyst.`);
      addLog('SESSION: Analyst session terminated successfully.');
    } catch (err: any) {
      addLog(`ERR: Session termination failed: ${err.message}`);
    }
  };

  const selectOperator = async (op: typeof AUTHORIZED_OPERATORS[0]) => {
    setIsLoggingIn(true);
    setLoginError(null);
    try {
      // For the simulation users, we attempt to sign in with their predefined email/password
      await signInWithEmailAndPassword(auth, op.id, op.password);
      addLog(`AUTH_SUCCESS: Session authorized for ${op.name}`);
    } catch (err: any) {
      // If the user doesn't exist yet, we create it for them in this demo environment
      if (err.code === 'auth/user-not-found' || err.code === 'auth/invalid-credential') {
        try {
          await createUserWithEmailAndPassword(auth, op.id, op.password);
          addLog(`AUTH_SUCCESS: New persona provisioned for ${op.name}`);
        } catch (createErr: any) {
          if (createErr.code === 'auth/email-already-in-use') {
            setLoginError("Invalid credentials for this operator.");
          } else {
            setLoginError(createErr.message);
          }
        }
      } else {
        setLoginError(err.message);
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const SortIndicator = ({ active, direction }: { active: boolean, direction: 'asc' | 'desc' }) => {
    if (!active) return <ArrowUpDown className="w-2.5 h-2.5 opacity-30" />;
    return direction === 'asc' ? <ChevronUp className="w-2.5 h-2.5 text-emerald-500" /> : <ChevronDown className="w-2.5 h-2.5 text-emerald-500" />;
  };

  if (isAuthLoading) {
    return (
      <div className="min-h-screen bg-[#020203] flex items-center justify-center p-6 font-sans overflow-hidden">
        <div className="flex flex-col items-center gap-6">
          <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center animate-pulse">
            <Shield className="text-emerald-500 w-8 h-8" />
          </div>
          <div className="text-[10px] uppercase font-black text-slate-500 tracking-[0.4em] animate-pulse">Initializing Neural Link...</div>
        </div>
      </div>
    );
  }

  if (!currentAnalyst) {
    return (
      <div className="min-h-screen bg-[#020203] flex items-center justify-center p-6 font-sans overflow-hidden relative">
        {/* Abstract background elements */}
        <div className="absolute top-0 left-0 w-full h-full opacity-30 pointer-events-none">
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-emerald-500/10 blur-[120px] rounded-full"></div>
          <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/10 blur-[120px] rounded-full"></div>
        </div>

        <div className="max-w-[440px] w-full bg-[#0a0a0c]/80 backdrop-blur-2xl border border-white/10 rounded-[3rem] p-10 shadow-2xl relative z-10 animate-in fade-in zoom-in-95 duration-700">
          <div className="flex flex-col items-center mb-10">
            <div className="w-16 h-16 rounded-3xl bg-emerald-500 flex items-center justify-center mb-6 shadow-xl shadow-emerald-500/20 rotate-3 hover:rotate-0 transition-transform cursor-pointer">
              <Shield className="text-black w-8 h-8" />
            </div>
            <h1 className="text-2xl font-black text-white tracking-tighter mb-2">DEFINE A+ <span className="text-emerald-500">AI</span></h1>
            <p className="text-[10px] uppercase font-black text-slate-500 tracking-[0.3em]">Operational Security Interface</p>
          </div>
          
          {!showManualLogin ? (
            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <h2 className="text-xs font-black uppercase text-slate-400 tracking-widest text-center mb-6">Select Authorized Profile</h2>
              
              <button 
                onClick={handleGoogleLogin}
                className="w-full p-6 rounded-[2rem] bg-white text-black hover:bg-emerald-500 transition-all flex items-center justify-center gap-3 group relative overflow-hidden mb-6"
              >
                <div className="absolute inset-0 bg-gradient-to-tr from-emerald-500/0 to-emerald-500/20 group-hover:to-white/20 transition-all" />
                <div className="w-8 h-8 rounded-full bg-black/5 flex items-center justify-center font-black text-xs group-hover:scale-110 transition-transform">G</div>
                <span className="font-black text-xs uppercase tracking-widest">Sign in with Google</span>
              </button>

              <div className="relative py-4 flex items-center">
                <div className="flex-grow border-t border-white/5"></div>
                <span className="flex-shrink mx-4 text-[9px] font-black text-slate-600 uppercase tracking-widest">or simulation</span>
                <div className="flex-grow border-t border-white/5"></div>
              </div>

              {AUTHORIZED_OPERATORS.map((op) => (
                <button 
                  key={op.id}
                  onClick={() => selectOperator(op)}
                  className="w-full p-4 rounded-3xl bg-white/5 border border-white/5 hover:bg-white/10 hover:border-white/10 transition-all flex items-center gap-4 group"
                >
                  <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${op.avatarColor} p-[1px] shadow-lg`}>
                    <div className="w-full h-full bg-black/40 rounded-[calc(1rem-1px)] flex items-center justify-center">
                      <User className="text-white w-5 h-5 group-hover:scale-110 transition-transform" />
                    </div>
                  </div>
                  <div className="text-left flex-grow">
                    <div className="text-sm font-bold text-white tracking-tight">{op.name}</div>
                    <div className="text-[9px] font-black uppercase text-slate-500">{op.role} // Clearance {op.clearance}</div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-emerald-500 group-hover:translate-x-1 transition-all" />
                </button>
              ))}
              <div className="pt-6 flex flex-col items-center gap-4">
                <button 
                  onClick={() => { setShowManualLogin(true); setIsSignUp(false); }}
                  className="text-[9px] font-black uppercase text-slate-600 hover:text-emerald-500 flex items-center gap-2 transition-colors"
                >
                  <Lock className="w-3.5 h-3.5" /> Existing Operator Login
                </button>
                <button 
                  onClick={() => { setShowManualLogin(true); setIsSignUp(true); }}
                  className="text-[9px] font-black uppercase text-slate-600 hover:text-emerald-500 flex items-center gap-2 transition-colors"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Provision New Agent (Sign Up)
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleManualLogin} className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center justify-between mb-4">
                <button type="button" onClick={() => {setShowManualLogin(false); setLoginError(null);}} className="text-slate-500 hover:text-white transition-colors"><ChevronRight className="w-5 h-5 rotate-180" /></button>
                <div className="text-center">
                  <h2 className="text-xs font-black uppercase text-emerald-500 tracking-widest">Operator Verification</h2>
                  <p className="text-[8px] font-bold text-slate-500 uppercase">Input encrypted credentials</p>
                </div>
                <div className="w-5" />
              </div>
              
              <div className="space-y-4">
                <div className="relative group">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 group-focus-within:text-emerald-500 transition-colors" />
                  <input 
                    type="email" 
                    placeholder="Operator Email" 
                    value={loginName} 
                    onChange={e => setLoginName(e.target.value)} 
                    className="w-full bg-black/40 border border-white/5 rounded-2xl py-4 pl-12 pr-6 text-white text-sm focus:bg-black/60 focus:border-emerald-500/50 outline-none transition-all placeholder:text-slate-700 font-bold" 
                  />
                </div>
                <div className="relative group">
                  <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 group-focus-within:text-emerald-500 transition-colors" />
                  <input 
                    type="password" 
                    placeholder="Secure credentials" 
                    value={loginPassword} 
                    onChange={e => setLoginPassword(e.target.value)} 
                    className="w-full bg-black/40 border border-white/5 rounded-2xl py-4 pl-12 pr-6 text-white text-sm focus:bg-black/60 focus:border-emerald-500/50 outline-none transition-all placeholder:text-slate-700 font-bold" 
                  />
                </div>
              </div>

              {loginError && (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-[10px] font-bold text-center animate-shake">
                  <AlertCircle className="w-4 h-4 inline-block mr-2 mb-0.5" /> {loginError}
                </div>
              )}

              <button 
                type="submit" 
                disabled={isLoggingIn}
                className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/50 text-black font-black uppercase text-xs rounded-2xl transition-all shadow-xl shadow-emerald-500/20 active:scale-95 flex items-center justify-center gap-3"
              >
                {isLoggingIn ? (
                  <>
                    <RefreshCcw className="w-4 h-4 animate-spin" />
                    {isSignUp ? 'Provisioning...' : 'Verifying...'}
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    {isSignUp ? 'Register Agent' : 'Authorize Session'}
                  </>
                )}
              </button>

              <div className="relative py-4 flex items-center">
                <div className="flex-grow border-t border-white/5"></div>
                <span className="flex-shrink mx-4 text-[9px] font-black text-slate-600 uppercase tracking-widest">or use Google</span>
                <div className="flex-grow border-t border-white/5"></div>
              </div>

              <button 
                type="button"
                onClick={handleGoogleLogin}
                className="w-full py-4 bg-white/5 border border-white/5 hover:bg-white/10 text-white font-black uppercase text-xs rounded-2xl transition-all flex items-center justify-center gap-3 active:scale-95 group"
              >
                <div className="w-6 h-6 rounded-full bg-white/10 flex items-center justify-center font-black text-[10px] group-hover:bg-emerald-500 group-hover:text-black transition-colors">G</div>
                Google Sign In
              </button>
            </form>
          )}

          <div className="mt-10 pt-8 border-t border-white/5 text-center">
            <p className="text-[8px] font-black text-slate-700 uppercase tracking-[0.2em] leading-relaxed">
              Define A+ Unified Forensic Interface<br />
              Secure Link Encryption Active
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-slate-200 font-sans selection:bg-emerald-500/30">
      <header className="border-b border-white/5 bg-black/60 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-[1600px] mx-auto px-6 h-20 flex items-center justify-between gap-8">
          <div className="flex items-center gap-8 shrink-0">
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => setCurrentView('ANALYST_DASHBOARD')}>
              <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/10"><Shield className="text-black w-6 h-6" /></div>
              <h1 className="text-lg font-bold text-white tracking-tight hidden xl:block">DEFINE A+ <span className="text-emerald-500">AI</span></h1>
            </div>
            <nav className="flex bg-white/5 rounded-xl p-1 border border-white/5">
              <button onClick={() => setCurrentView('FORENSICS')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'FORENSICS' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}>Forensics</button>
              <button onClick={() => setCurrentView('DLP_MONITOR')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'DLP_MONITOR' ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20' : 'text-slate-400 hover:text-white'}`}>DLP Monitor</button>
              <button onClick={() => setCurrentView('ANALYST_DASHBOARD')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'ANALYST_DASHBOARD' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}>Analyst Dashboard</button>
              <button onClick={() => setCurrentView('UEBA')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'UEBA' ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : 'text-slate-400 hover:text-white'}`}>UEBA</button>
              <button onClick={() => setCurrentView('CASES')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'CASES' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}>Case Management View</button>
              <button onClick={() => setCurrentView('ANNOTATIONS')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'ANNOTATIONS' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}>Evidence Vault</button>
              <button onClick={() => setCurrentView('REPORTING')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'REPORTING' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}>Reporting</button>
              <button onClick={() => setCurrentView('COMPLIANCE')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'COMPLIANCE' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}>Compliance</button>
              <button onClick={() => setCurrentView('API_REGISTRY')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'API_REGISTRY' ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/20' : 'text-slate-400 hover:text-white'}`}>API Registry</button>
              <button onClick={() => setCurrentView('SECURITY_HEALTH')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'SECURITY_HEALTH' ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20' : 'text-slate-400 hover:text-white'}`}>Security Health</button>
              <button onClick={() => setCurrentView('MALWARE_DEFENSE')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'MALWARE_DEFENSE' ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20' : 'text-slate-400 hover:text-white'}`}>Malware Defense</button>
              <button onClick={() => setCurrentView('IDS_IPS')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'IDS_IPS' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}>IDS/IPS</button>
              <button onClick={() => setCurrentView('THREAT_INTEL')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'THREAT_INTEL' ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20' : 'text-slate-400 hover:text-white'}`}>Threat Intel</button>
              <button onClick={() => setCurrentView('PATTERN_DISCOVERY')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'PATTERN_DISCOVERY' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}>Pattern Discovery</button>
              <button onClick={() => setCurrentView('AML')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'AML' ? 'bg-amber-600 text-white shadow-lg shadow-amber-500/20' : 'text-slate-400 hover:text-white'}`}>AML</button>
              {(currentAnalyst?.role === Role.ADMIN || currentAnalyst?.role === Role.AUDITOR) && (
                <button onClick={() => setCurrentView('SETTINGS')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'SETTINGS' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}>Settings</button>
              )}
            </nav>
          </div>

          <div className="flex-grow max-w-2xl relative group">
            <SearchIcon className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors" />
            <input 
              ref={searchInputRef}
              type="text" 
              value={searchTerm} 
              onChange={e => setSearchTerm(e.target.value)} 
              placeholder="Search TXID, User, or Entity..." 
              className="w-full bg-white/5 border border-white/5 rounded-2xl py-3 pl-12 pr-12 text-sm text-white focus:bg-white/10 focus:border-emerald-500/50 outline-none transition-all placeholder:text-slate-600 font-medium" 
            />
            <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
              {searchTerm && (
                <button onClick={() => setSearchTerm('')} className="p-1 hover:bg-white/10 rounded-lg text-slate-500 hover:text-white transition-colors"><X className="w-3.5 h-3.5" /></button>
              )}
              <div className="hidden sm:flex items-center gap-1 px-1.5 py-0.5 rounded border border-white/10 bg-black/40 text-[9px] font-black text-slate-500 select-none">
                <Command className="w-2.5 h-2.5" /> K
              </div>
            </div>
          </div>

          {currentView === 'ANALYST_DASHBOARD' && (
            <div className="flex items-center gap-3 flex-grow max-w-md">
              <div className="relative flex-grow group">
                <FileText className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors" />
                <input 
                  type="text" 
                  value={notes} 
                  onChange={e => setNotes(e.target.value)} 
                  placeholder="Investigation Notes..." 
                  className="w-full bg-white/5 border border-white/5 rounded-2xl py-3 pl-12 pr-4 text-xs text-white focus:bg-white/10 focus:border-emerald-500/50 outline-none transition-all placeholder:text-slate-600 font-medium" 
                />
              </div>
              <div className="relative">
                <button 
                  onClick={() => setSaveDropdownOpen(!saveDropdownOpen)}
                  className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-emerald-500 text-black text-[10px] font-black uppercase tracking-widest hover:bg-emerald-400 transition-all active:scale-95 shadow-lg shadow-emerald-500/20"
                >
                  {isSavingNotes ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  Save
                  <ChevronDown className={`w-3 h-3 transition-transform ${saveDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
                
                {saveDropdownOpen && (
                  <div className="absolute top-full mt-2 right-0 w-48 bg-[#151518] border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-[100] animate-in slide-in-from-top-2 duration-200">
                    <button 
                      onClick={handleSaveNotes}
                      className="w-full px-4 py-3 text-left text-[9px] font-black uppercase tracking-widest text-slate-300 hover:bg-white/5 hover:text-emerald-400 transition-all flex items-center gap-3 border-b border-white/5"
                    >
                      <Database className="w-3.5 h-3.5" /> Commit to Case
                    </button>
                    <button 
                      onClick={handleSaveNotes}
                      className="w-full px-4 py-3 text-left text-[9px] font-black uppercase tracking-widest text-slate-300 hover:bg-white/5 hover:text-blue-400 transition-all flex items-center gap-3 border-b border-white/5"
                    >
                      <History className="w-3.5 h-3.5" /> Save Draft
                    </button>
                    <button 
                      onClick={() => setSaveDropdownOpen(false)}
                      className="w-full px-4 py-3 text-left text-[9px] font-black uppercase tracking-widest text-rose-500 hover:bg-rose-500/10 transition-all flex items-center gap-3"
                    >
                      <X className="w-3.5 h-3.5" /> Discard
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center gap-3 shrink-0">
             <NotificationCenter
               alerts={securityAlerts}
               onAcknowledgeAlert={handleAcknowledgeAlert}
               onAcknowledgeAll={handleAcknowledgeAllAlerts}
               onClearAll={handleClearAllAlerts}
               onBlockTx={handleBlockTxFromAlert}
               onInspectTx={handleInspectTxFromAlert}
               soundEnabled={soundEnabled}
               onToggleSound={() => setSoundEnabled(!soundEnabled)}
               soundProfile={soundProfile}
               onChangeSoundProfile={setSoundProfile}
               alertThreshold={alertThreshold}
               onChangeAlertThreshold={setAlertThreshold}
               onTriggerTestAlert={handleTriggerTestAlert}
             />
             <div className="hidden lg:block mr-2">
               <SecurityStatus />
             </div>
             <div className="text-right hidden md:block mr-2">
                <div className="text-xs font-bold text-white leading-none mb-1">{currentAnalyst.name}</div>
                <div className="text-[8px] uppercase font-black text-emerald-500 tracking-wider">SEC_OP // LVL {currentAnalyst.clearance}</div>
             </div>
             <button 
                onClick={() => setShowLogoutConfirm(true)} 
                className="p-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-rose-500/20 text-rose-500 transition-all active:scale-95 group relative"
                title="Terminate Session"
             >
                <LogOut className="w-4 h-4" />
                <span className="absolute top-full mt-3 right-0 bg-rose-600 text-white text-[8px] font-black uppercase px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-[100]">Disconnect Profile</span>
             </button>
          </div>
        </div>
      </header>
      
      {currentAnalyst && !auth.currentUser?.emailVerified && (
        <div className="bg-amber-500/10 border-b border-amber-500/20 px-6 py-2 flex items-center justify-between">
          <div className="flex items-center gap-3 text-amber-500">
            <AlertTriangle className="w-4 h-4" />
            <span className="text-[10px] font-bold uppercase tracking-widest leading-none">Security Restriction: Email verification pending. Access to records and dashboards may be limited.</span>
          </div>
          <button 
            onClick={() => {
              if (auth.currentUser && Date.now() - lastEmailSent > 60000) {
                sendEmailVerification(auth.currentUser).then(() => {
                  addLog('SECURITY: Verification email re-sent.');
                  setLastEmailSent(Date.now());
                }).catch(err => addLog(`ERR: ${err.message}`));
              } else {
                addLog('INFO: Please wait 60s before resending verification.');
              }
            }}
            className="text-[10px] font-black text-amber-500 hover:text-amber-400 underline underline-offset-4 uppercase tracking-tighter"
          >
            {Date.now() - lastEmailSent < 60000 ? 'Wait 60s' : 'Resend Link'}
          </button>
        </div>
      )}

      {/* Real-Time Mock Seeding Control Center Bar */}
      <div className="bg-[#0f0f13] border-b border-white/5 py-4 px-6">
        <div className="max-w-[1600px] mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="p-2 bg-gradient-to-br from-emerald-500/10 to-teal-500/10 rounded-xl border border-emerald-500/25">
              <Sparkles className="w-4 h-4 text-emerald-400 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-black text-white uppercase tracking-wider">Unified AI-Simulation Seeding Engine</span>
                <span className={`w-2 h-2 rounded-full ${autoRefresh ? 'bg-emerald-500 animate-ping' : 'bg-rose-500'}`} />
                <span className={`text-[8px] font-extrabold uppercase tracking-widest ${autoRefresh ? 'text-emerald-400' : 'text-rose-500'}`}>
                  {autoRefresh ? 'STREAMING ACTIVE [10s INTERVAL]' : 'STREAMING PAUSED'}
                </span>
              </div>
              <div className="text-[9px] text-slate-500 uppercase font-bold mt-0.5">Control live-mock transaction streams or inject diagnostic evidence stacks immediately</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center md:justify-end gap-2.5 sm:gap-3 w-full md:w-auto">
            {/* Automatic Engine Toggle Tab */}
            <div className="flex bg-white/5 rounded-xl p-1 border border-white/5 shrink-0">
              <button 
                onClick={() => {
                  setAutoRefresh(true);
                  addLog("SIM_STREAM: Real-time simulation flow activated. Pushing mixed transaction streams every 10s...");
                }}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 sm:gap-2 ${autoRefresh ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}
              >
                <div className={`w-1.5 h-1.5 rounded-full ${autoRefresh ? 'bg-black animate-pulse' : 'bg-slate-500'}`} />
                Start Stream
              </button>
              <button 
                onClick={() => {
                  setAutoRefresh(false);
                  addLog("SIM_STREAM: Real-time simulation stream paused by operator.");
                }}
                className={`px-2.5 sm:px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${!autoRefresh ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20' : 'text-slate-400 hover:text-white'}`}
              >
                <div className={`w-1.5 h-1.5 rounded-full ${!autoRefresh ? 'bg-white' : 'bg-slate-500'}`} />
                Pause Stream
              </button>
            </div>

            <div className="h-4 w-[1px] bg-white/10 hidden sm:block" />

            {/* Quick Bulk Access Tabs */}
            <div className="flex flex-wrap sm:flex-nowrap bg-white/5 rounded-xl p-1 border border-white/5 items-center gap-1.5 sm:gap-2 w-full sm:w-auto justify-center">
              <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest pl-2 hidden xs:inline sm:inline">Quick Seed:</span>
              <button
                onClick={() => handleBulkInject(30, true)}
                className="flex-1 sm:flex-none justify-center px-2.5 sm:px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest text-emerald-400 bg-emerald-500/5 hover:bg-emerald-500/15 border border-emerald-500/10 transition-all flex items-center gap-1.5 whitespace-nowrap"
                title="Populate 30 low-risk valid/legitimate payment transactions immediately"
              >
                <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>+30 Valid</span>
              </button>
              <button
                onClick={() => handleBulkInject(10, false)}
                className="flex-1 sm:flex-none justify-center px-2.5 sm:px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest text-rose-400 bg-rose-500/5 hover:bg-rose-500/15 border border-rose-500/10 transition-all flex items-center gap-1.5 whitespace-nowrap"
                title="Populate 10 mixed payment transactions with randomized high score alerts and cases for training"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                <span>+10 Mixed Threat</span>
              </button>
              <button
                onClick={handleCleanMixedThreats}
                disabled={isCleaningThreats}
                className="flex-1 sm:flex-none justify-center px-2.5 sm:px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest text-amber-400 hover:text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 transition-all flex items-center gap-1.5 disabled:opacity-50 whitespace-nowrap"
                title="Purge and clean active mixed threat transactions and associated threat cases"
              >
                <Trash2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{isCleaningThreats ? 'Cleaning...' : 'Clean Mixed Threat'}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {currentView === 'FORENSICS' ? (
        <main className="max-w-[1600px] mx-auto p-6 grid grid-cols-12 gap-6 animate-in fade-in duration-500">
          
          <div className="col-span-12 xl:col-span-2 space-y-6">
            <section className="bg-white/5 border border-white/5 rounded-3xl overflow-hidden shadow-2xl p-5 sticky top-24">
              <div className="flex items-center gap-2 mb-6 border-b border-white/5 pb-4">
                <LayoutDashboard className="w-4 h-4 text-emerald-500" />
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Status Badges</h3>
              </div>
              <div className="space-y-2">
                {Object.entries(classificationStyles)
                  .filter(([k]) => k !== 'fallback' && !['Escalated', 'Legitimate', 'Suspected Fraud', 'Investigating', 'Account Compromise', 'High Risk', 'Merchant Analysis', 'Pattern Matching', 'Confirmed Fraud'].includes(k))
                  .map(([key, style]: [string, any]) => (
                  <button 
                    key={key}
                    onClick={() => setFilterClassification(filterClassification === key ? null : key)}
                    className={`w-full flex items-center justify-between p-3 rounded-2xl border transition-all group ${filterClassification === key ? `${style.bg} ${style.border} scale-105` : 'bg-transparent border-transparent hover:bg-white/5'}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-xl ${style.bg} border ${style.border} group-hover:scale-110 transition-transform`}>
                        {React.createElement(style.icon, { className: `w-3.5 h-3.5 ${style.color}` })}
                      </div>
                      <span className={`text-[10px] font-bold uppercase tracking-tight ${filterClassification === key ? style.color : 'text-slate-500 group-hover:text-slate-300'}`}>
                        {style.label}
                      </span>
                    </div>
                  </button>
                ))}
                
                {filterClassification && (
                  <button onClick={() => setFilterClassification(null)} className="w-full flex items-center justify-center gap-2 mt-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest text-slate-500 hover:text-white hover:bg-white/5 transition-all">
                    <FilterX className="w-3 h-3" /> Clear Protocol
                  </button>
                )}
              </div>
              
              <div className="mt-8 pt-8 border-t border-white/5 space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <Fingerprint className="w-4 h-4 text-emerald-500" />
                  <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Analyst Biometrics</h3>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-tighter">Typing Speed</span>
                    <span className="text-[10px] font-mono text-emerald-500 font-black">{biometrics.typingSpeed} <span className="text-[8px] opacity-50">CPM</span></span>
                  </div>
                  <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden border border-white/5">
                    <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${Math.min((biometrics.typingSpeed / 200) * 100, 100)}%` }} />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-tighter">Mouse Jitter</span>
                    <span className="text-[10px] font-mono text-emerald-500 font-black">{(biometrics.mouseJitter * 100).toFixed(0)}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden border border-white/5">
                    <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${biometrics.mouseJitter * 100}%` }} />
                  </div>

                  <div className="pt-2 flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[8px] font-black text-slate-600 uppercase tracking-widest">Active Monitoring</span>
                  </div>
                </div>
              </div>

              <div className="mt-8 p-4 rounded-2xl bg-black/40 border border-white/5">
                <p className="text-[8px] font-black text-slate-600 uppercase mb-2 tracking-widest text-center">Protocol Efficiency</p>
                <div className="flex items-end justify-center gap-1.5 h-12">
                   {[40, 70, 45, 90, 65, 80, 55].map((h, i) => (
                     <div key={i} className="w-1 bg-emerald-500/20 rounded-full relative overflow-hidden h-full">
                       <div className="absolute bottom-0 left-0 w-full bg-emerald-500 rounded-full transition-all duration-1000" style={{ height: `${h}%` }}></div>
                     </div>
                   ))}
                </div>
              </div>

              <div className="mt-8 pt-8 border-t border-white/5 space-y-4">
                <button 
                  onClick={() => setShowLogoutConfirm(true)}
                  className="w-full flex items-center justify-center gap-3 p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 hover:bg-rose-500/20 transition-all active:scale-95 group"
                >
                  <LogOut className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
                  <span className="text-[10px] font-black uppercase tracking-widest">Log Off Session</span>
                </button>

                {currentAnalyst?.role === Role.ADMIN && (
                  <button 
                    onClick={() => setShowAddUserModal(true)}
                    className="w-full flex items-center justify-center gap-3 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 hover:bg-emerald-500/20 transition-all active:scale-95 group"
                  >
                    <UserPlus className="w-4 h-4 group-hover:scale-110 transition-transform" />
                    <span className="text-[10px] font-black uppercase tracking-widest">Provision New Agent</span>
                  </button>
                )}
              </div>
            </section>
          </div>

          <div className="col-span-12 xl:col-span-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard icon={Zap} label="Processed" value={`$${stats.volume.toLocaleString()}`} color="text-blue-400" />
              <StatCard icon={AlertTriangle} label="Flagged" value={stats.flagged} color="text-amber-400" />
              <StatCard icon={ShieldAlert} label="Interdicted" value={stats.blocked} color="text-rose-500" />
              <StatCard icon={Target} label="AI Precision" value={`${stats.accuracy.toFixed(1)}%`} color="text-emerald-400" />
            </div>

            <section className={
              isFullscreenVelocity
                ? "fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-2xl p-6 md:p-10 overflow-y-auto flex flex-col justify-start border-0 rounded-none shadow-2xl h-screen w-screen"
                : "bg-white/5 border border-white/5 rounded-3xl overflow-hidden shadow-2xl p-6 relative"
            }>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 pb-3 border-b border-white/5">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <TrendingUp className="w-4 h-4 text-emerald-500" />
                    <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">
                      Activity Velocity Monitor {isFullscreenVelocity && <span className="text-emerald-400 text-[10px] ml-2 font-mono">[FULLSCREEN ANALYSIS]</span>}
                    </h2>
                  </div>
                  <p className="text-[10px] text-slate-500 uppercase font-bold flex flex-wrap items-center gap-2">
                    <span>
                      {velocityViewMode === 'chart' 
                        ? 'Real-time behavior pattern recognition' 
                        : velocityViewMode === 'heatmap'
                          ? '24-hour threat density distribution'
                          : 'Transaction volume distribution by tier'}
                    </span>
                    <span className="hidden sm:inline-block w-1 h-1 rounded-full bg-slate-600" />
                    <span className="text-emerald-400 font-mono text-[9px]">
                      {velocityRefreshInterval === 'manual' ? '• MANUAL SYNC' : `• AUTO-REFRESH: ${velocityRefreshInterval}`}
                    </span>
                    {velocityRiskFilter !== 'ALL' && (
                      <>
                        <span className="hidden sm:inline-block w-1 h-1 rounded-full bg-slate-600" />
                        <span className="text-amber-400 font-mono text-[9px]">
                          • RISK FILTER: {velocityRiskFilter} ({velocityFilteredTransactions.length} txs)
                        </span>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  {/* Risk Level Filter Chips */}
                  <div className="flex items-center bg-black/50 border border-white/10 rounded-xl p-1 gap-1">
                    <button
                      onClick={() => {
                        const next = velocityRiskFilter === 'CRITICAL' ? 'ALL' : 'CRITICAL';
                        setVelocityRiskFilter(next);
                        addLog(`VELOCITY_FILTER: Filter set to ${next === 'ALL' ? 'All Risk Levels' : 'Critical Only'}`);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border ${
                        velocityRiskFilter === 'CRITICAL'
                          ? 'bg-rose-500 text-white border-rose-400 shadow-md shadow-rose-500/20'
                          : 'bg-transparent text-slate-400 border-transparent hover:text-rose-400 hover:bg-rose-500/10'
                      }`}
                      title="Filter to Critical Risk data points (Score 80+ / Blocked)"
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${velocityRiskFilter === 'CRITICAL' ? 'bg-white' : 'bg-rose-500'}`} />
                      <span>Critical Only</span>
                    </button>

                    <button
                      onClick={() => {
                        const next = velocityRiskFilter === 'HIGH' ? 'ALL' : 'HIGH';
                        setVelocityRiskFilter(next);
                        addLog(`VELOCITY_FILTER: Filter set to ${next === 'ALL' ? 'All Risk Levels' : 'High Risk'}`);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border ${
                        velocityRiskFilter === 'HIGH'
                          ? 'bg-amber-500 text-black border-amber-400 shadow-md shadow-amber-500/20'
                          : 'bg-transparent text-slate-400 border-transparent hover:text-amber-400 hover:bg-amber-500/10'
                      }`}
                      title="Filter to High Risk data points (Score 60-79 / Flagged)"
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${velocityRiskFilter === 'HIGH' ? 'bg-black' : 'bg-amber-500'}`} />
                      <span>High Risk</span>
                    </button>

                    <button
                      onClick={() => {
                        const next = velocityRiskFilter === 'STANDARD' ? 'ALL' : 'STANDARD';
                        setVelocityRiskFilter(next);
                        addLog(`VELOCITY_FILTER: Filter set to ${next === 'ALL' ? 'All Risk Levels' : 'Standard'}`);
                      }}
                      className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border ${
                        velocityRiskFilter === 'STANDARD'
                          ? 'bg-emerald-500 text-black border-emerald-400 shadow-md shadow-emerald-500/20'
                          : 'bg-transparent text-slate-400 border-transparent hover:text-emerald-400 hover:bg-emerald-500/10'
                      }`}
                      title="Filter to Standard Low Risk data points (Score <60 / Approved)"
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${velocityRiskFilter === 'STANDARD' ? 'bg-black' : 'bg-emerald-500'}`} />
                      <span>Standard</span>
                    </button>
                  </div>

                  {velocityViewMode === 'chart' && (
                    <div className="hidden lg:flex items-center gap-2 mr-1">
                      <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div><span className="text-[8px] font-black uppercase text-slate-500">Risk Intensity</span></div>
                      <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]"></div><span className="text-[8px] font-black uppercase text-slate-500">Volume</span></div>
                    </div>
                  )}

                  {/* Refresh Interval Custom Dropdown */}
                  <div className="flex items-center gap-1.5 bg-black/50 border border-white/10 rounded-xl px-2.5 py-1">
                    <Clock className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="hidden lg:inline text-[9px] font-black uppercase tracking-wider text-slate-400">Refresh:</span>
                    <select
                      value={velocityRefreshInterval}
                      onChange={(e) => {
                        const val = e.target.value as '5s' | '10s' | '30s' | 'manual';
                        setVelocityRefreshInterval(val);
                        addLog(`VELOCITY_CONFIG: Refresh interval set to ${val === 'manual' ? 'Manual' : val}.`);
                      }}
                      className="bg-transparent text-emerald-400 text-[9px] font-black uppercase tracking-wider focus:outline-none cursor-pointer py-0.5"
                    >
                      <option value="5s" className="bg-slate-900 text-white">5s</option>
                      <option value="10s" className="bg-slate-900 text-white">10s</option>
                      <option value="30s" className="bg-slate-900 text-white">30s</option>
                      <option value="manual" className="bg-slate-900 text-amber-400">Manual</option>
                    </select>
                    {velocityRefreshInterval === 'manual' && (
                      <button
                        onClick={triggerVelocityRefresh}
                        disabled={isManualRefreshing}
                        className={`ml-1 px-2 py-0.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 transition-all active:scale-95 flex items-center gap-1 border border-emerald-500/30 ${
                          isManualRefreshing ? 'animate-spin' : ''
                        }`}
                        title="Trigger Manual Data Refresh Now"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span className="text-[8px] font-black uppercase hidden sm:inline">Sync</span>
                      </button>
                    )}
                  </div>

                  {/* Dynamic Threshold Markers Popover Trigger */}
                  <div className="relative">
                    <button
                      onClick={() => setShowVelocityThresholdPopover(!showVelocityThresholdPopover)}
                      className={`p-2 sm:px-3 sm:py-1.5 rounded-xl border transition-all active:scale-95 flex items-center gap-1.5 ${
                        isVelocityThresholdEnabled
                          ? 'bg-rose-500/15 hover:bg-rose-500/25 border-rose-500/30 text-rose-300 shadow-sm shadow-rose-500/10'
                          : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-400 hover:text-white'
                      }`}
                      title="Configure Dynamic Chart Threshold Markers & Alert Levels"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                      <span className="hidden sm:inline text-[9px] font-black uppercase tracking-wider">Thresholds</span>
                      {isVelocityThresholdEnabled && (
                        <span className="text-[8px] font-mono px-1 py-0.2 bg-rose-500/30 text-rose-200 rounded font-black">
                          {velocityThresholdScore}
                        </span>
                      )}
                    </button>

                    {/* Threshold Configuration Dropdown/Popover */}
                    {showVelocityThresholdPopover && (
                      <div className="absolute right-0 sm:right-auto sm:left-0 mt-2 w-72 bg-slate-950/95 border border-white/15 rounded-2xl p-4 shadow-2xl backdrop-blur-2xl z-50 space-y-3.5 text-slate-200">
                        <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                          <div className="flex items-center gap-2">
                            <Target className="w-4 h-4 text-rose-400" />
                            <span className="text-xs font-black uppercase tracking-wider text-white">Dynamic Chart Markers</span>
                          </div>
                          <button
                            onClick={() => setShowVelocityThresholdPopover(false)}
                            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-all"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Enable/Disable Toggle */}
                        <div className="flex items-center justify-between bg-white/5 p-2.5 rounded-xl border border-white/5">
                          <span className="text-[10px] font-bold text-slate-300">Enable Threshold Markers</span>
                          <button
                            onClick={() => setIsVelocityThresholdEnabled(!isVelocityThresholdEnabled)}
                            className={`w-10 h-5 rounded-full p-0.5 transition-colors duration-200 ease-in-out relative ${
                              isVelocityThresholdEnabled ? 'bg-rose-500' : 'bg-slate-700'
                            }`}
                          >
                            <div
                              className={`w-4 h-4 rounded-full bg-white shadow-md transform transition-transform duration-200 ease-in-out ${
                                isVelocityThresholdEnabled ? 'translate-x-5' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>

                        {/* Risk Score Threshold Slider */}
                        <div className="space-y-1.5">
                          <div className="flex justify-between items-center text-[10px]">
                            <span className="font-extrabold uppercase text-slate-400">Risk Score Marker</span>
                            <span className="font-mono font-black text-rose-400">{velocityThresholdScore} / 100</span>
                          </div>
                          <input
                            type="range"
                            min="10"
                            max="100"
                            step="5"
                            value={velocityThresholdScore}
                            disabled={!isVelocityThresholdEnabled}
                            onChange={(e) => setVelocityThresholdScore(parseInt(e.target.value))}
                            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-rose-500 disabled:opacity-40"
                          />
                          <div className="flex justify-between text-[8px] text-slate-500 font-mono">
                            <span>10 (Sens)</span>
                            <span>50 (Med)</span>
                            <span>90 (Strict)</span>
                          </div>
                        </div>

                        {/* Volume Threshold Slider */}
                        <div className="space-y-1.5 pt-1 border-t border-white/5">
                          <div className="flex justify-between items-center text-[10px]">
                            <span className="font-extrabold uppercase text-slate-400">Volume Surge Marker</span>
                            <span className="font-mono font-black text-amber-400">{velocityThresholdVolume} txs / window</span>
                          </div>
                          <input
                            type="range"
                            min="1"
                            max="20"
                            step="1"
                            value={velocityThresholdVolume}
                            disabled={!isVelocityThresholdEnabled}
                            onChange={(e) => setVelocityThresholdVolume(parseInt(e.target.value))}
                            className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-amber-500 disabled:opacity-40"
                          />
                          <div className="flex justify-between text-[8px] text-slate-500 font-mono">
                            <span>1 tx</span>
                            <span>10 txs</span>
                            <span>20 txs</span>
                          </div>
                        </div>

                        {/* Quick Presets */}
                        <div className="pt-2 border-t border-white/10 space-y-1.5">
                          <span className="text-[9px] font-extrabold uppercase text-slate-400 block">Preset Levels</span>
                          <div className="grid grid-cols-3 gap-1.5">
                            <button
                              onClick={() => {
                                setVelocityThresholdScore(80);
                                setVelocityThresholdVolume(8);
                                setIsVelocityThresholdEnabled(true);
                              }}
                              className="px-2 py-1 bg-white/5 hover:bg-rose-500/20 text-rose-300 border border-white/10 hover:border-rose-500/30 rounded-lg text-[8px] font-black uppercase tracking-wider transition-all"
                            >
                              Strict (80)
                            </button>
                            <button
                              onClick={() => {
                                setVelocityThresholdScore(70);
                                setVelocityThresholdVolume(5);
                                setIsVelocityThresholdEnabled(true);
                              }}
                              className="px-2 py-1 bg-white/5 hover:bg-amber-500/20 text-amber-300 border border-white/10 hover:border-amber-500/30 rounded-lg text-[8px] font-black uppercase tracking-wider transition-all"
                            >
                              Std (70)
                            </button>
                            <button
                              onClick={() => {
                                setVelocityThresholdScore(50);
                                setVelocityThresholdVolume(3);
                                setIsVelocityThresholdEnabled(true);
                              }}
                              className="px-2 py-1 bg-white/5 hover:bg-emerald-500/20 text-emerald-300 border border-white/10 hover:border-emerald-500/30 rounded-lg text-[8px] font-black uppercase tracking-wider transition-all"
                            >
                              Sens (50)
                            </button>
                          </div>
                        </div>

                        {/* Automated n8n Alerting Section */}
                        <div className="pt-2.5 border-t border-white/10 space-y-2">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-1.5 text-rose-400">
                              <Bell className="w-3.5 h-3.5" />
                              <span className="text-[10px] font-black uppercase tracking-wider text-white">n8n Automated Alerts</span>
                            </div>
                            <span className="text-[8px] font-mono px-1.5 py-0.5 bg-rose-500/20 text-rose-300 rounded border border-rose-500/30">
                              {autoNotifyOnThreshold ? 'Auto Active' : 'Manual'}
                            </span>
                          </div>

                          {/* Auto-Dispatch Toggle */}
                          <div className="flex items-center justify-between bg-white/5 p-2 rounded-xl border border-white/5">
                            <span className="text-[9px] font-bold text-slate-300">Auto-Alert on Threshold Breach</span>
                            <button
                              onClick={() => setAutoNotifyOnThreshold(!autoNotifyOnThreshold)}
                              className={`w-8 h-4 rounded-full p-0.5 transition-colors duration-200 ease-in-out relative ${
                                autoNotifyOnThreshold ? 'bg-rose-500' : 'bg-slate-700'
                              }`}
                            >
                              <div
                                className={`w-3 h-3 rounded-full bg-white shadow-md transform transition-transform duration-200 ease-in-out ${
                                  autoNotifyOnThreshold ? 'translate-x-4' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </div>

                          {/* Target Channel Selector */}
                          <div className="space-y-1">
                            <span className="text-[8.5px] font-extrabold uppercase text-slate-400">Target Channel</span>
                            <div className="grid grid-cols-3 gap-1">
                              <button
                                onClick={() => setVelocityNotifyChannel('email')}
                                className={`px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1 border ${
                                  velocityNotifyChannel === 'email'
                                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                                    : 'bg-white/5 text-slate-400 border-white/5 hover:text-white'
                                }`}
                              >
                                <Mail className="w-2.5 h-2.5" />
                                Email
                              </button>
                              <button
                                onClick={() => setVelocityNotifyChannel('slack')}
                                className={`px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1 border ${
                                  velocityNotifyChannel === 'slack'
                                    ? 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
                                    : 'bg-white/5 text-slate-400 border-white/5 hover:text-white'
                                }`}
                              >
                                <MessageSquare className="w-2.5 h-2.5" />
                                Slack
                              </button>
                              <button
                                onClick={() => setVelocityNotifyChannel('both')}
                                className={`px-2 py-1 rounded-lg text-[8px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-1 border ${
                                  velocityNotifyChannel === 'both'
                                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/40'
                                    : 'bg-white/5 text-slate-400 border-white/5 hover:text-white'
                                }`}
                              >
                                <Bell className="w-2.5 h-2.5" />
                                Both
                              </button>
                            </div>
                          </div>

                          {/* Custom n8n Webhook Endpoint Input */}
                          <div className="space-y-1">
                            <span className="text-[8.5px] font-extrabold uppercase text-slate-400 flex justify-between">
                              <span>n8n Webhook URL</span>
                              <span className="text-[7.5px] font-mono text-slate-500">{customN8nWebhookUrl ? 'Custom' : 'Default / Simulation'}</span>
                            </span>
                            <input
                              type="url"
                              placeholder="https://n8n.yourdomain.com/webhook/..."
                              value={customN8nWebhookUrl}
                              onChange={(e) => setCustomN8nWebhookUrl(e.target.value)}
                              className="w-full px-2 py-1 bg-slate-900 border border-white/10 rounded-lg text-[9px] font-mono text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-rose-500/50"
                            />
                          </div>

                          {/* Dispatch Breach Alert Button */}
                          <button
                            onClick={() => handleDispatchN8nThresholdAlert(false)}
                            disabled={isDispatchingN8nAlert || !isVelocityThresholdEnabled}
                            className="w-full py-1.5 bg-rose-500 hover:bg-rose-600 active:scale-95 text-white rounded-xl text-[9px] font-black uppercase tracking-wider transition-all shadow-md shadow-rose-500/20 disabled:opacity-50 flex items-center justify-center gap-1.5"
                          >
                            {isDispatchingN8nAlert ? (
                              <>
                                <RefreshCw className="w-3 h-3 animate-spin" />
                                <span>Dispatching n8n Alert...</span>
                              </>
                            ) : (
                              <>
                                <Send className="w-3 h-3" />
                                <span>Dispatch n8n Breach Alert Now</span>
                              </>
                            )}
                          </button>

                          {/* Status Message Display */}
                          {n8nAlertStatusMsg && (
                            <div className={`p-2 rounded-lg text-[8.5px] font-mono leading-tight border ${
                              n8nAlertStatusMsg.startsWith('ERROR')
                                ? 'bg-rose-500/20 text-rose-300 border-rose-500/30'
                                : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                            }`}>
                              {n8nAlertStatusMsg}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Interactive View Toggle */}
                  <div className="flex bg-black/50 border border-white/10 rounded-xl p-1 gap-1">
                    <button
                      onClick={() => setVelocityViewMode('chart')}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                        velocityViewMode === 'chart'
                          ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                      title="Switch to Real-time Line Chart View"
                    >
                      <Activity className="w-3.5 h-3.5" />
                      <span>Line Chart</span>
                    </button>
                    <button
                      onClick={() => setVelocityViewMode('heatmap')}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                        velocityViewMode === 'heatmap'
                          ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                      title="Switch to Anomaly Heatmap View"
                    >
                      <Grid3X3 className="w-3.5 h-3.5" />
                      <span>Heatmap View</span>
                    </button>
                    <button
                      onClick={() => setVelocityViewMode('histogram')}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                        velocityViewMode === 'histogram'
                          ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                      title="Switch to Volume Distribution Histogram View"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      <span>Histogram</span>
                    </button>
                    <button
                      onClick={() => setVelocityViewMode('map')}
                      className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                        velocityViewMode === 'map'
                          ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                      title="Switch to Real-time d3-geo Global Threat Map View"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Threat Map</span>
                    </button>
                  </div>

                  {/* Export CSV Data Button */}
                  <button
                    onClick={exportVelocityDataToCSV}
                    disabled={isExporting || velocityFilteredTransactions.length === 0}
                    className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-white/5 hover:bg-emerald-500/10 border border-white/10 hover:border-emerald-500/20 text-slate-300 hover:text-emerald-400 transition-all active:scale-95 disabled:opacity-50 flex items-center gap-1.5"
                    title={`Export Activity Velocity Data (${velocityViewMode === 'chart' ? 'Line Chart' : velocityViewMode === 'heatmap' ? 'Heatmap' : 'Histogram'} view, ${velocityRiskFilter} filter) to CSV`}
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="hidden sm:inline text-[9px] font-black uppercase tracking-wider">Export CSV</span>
                  </button>

                  {/* Generate PDF Forensic Report Button */}
                  <button
                    onClick={handleGenerateVelocityPdfReport}
                    disabled={isGeneratingPdfReport || velocityFilteredTransactions.length === 0}
                    className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 hover:text-rose-200 transition-all active:scale-95 disabled:opacity-50 flex items-center gap-1.5 shadow-sm shadow-rose-500/10"
                    title="Generate AI Forensic PDF Report summarizing filtered dataset, threat patterns, and recommendations"
                  >
                    {isGeneratingPdfReport ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 text-rose-400 animate-spin shrink-0" />
                        <span className="hidden sm:inline text-[9px] font-black uppercase tracking-wider">Generating PDF...</span>
                      </>
                    ) : (
                      <>
                        <FileText className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                        <span className="hidden sm:inline text-[9px] font-black uppercase tracking-wider">Generate PDF Report</span>
                      </>
                    )}
                  </button>

                  {/* Reset Filters & View Customizations Button */}
                  <button
                    onClick={handleResetVelocityView}
                    className={`p-2 sm:px-3 sm:py-1.5 rounded-xl border transition-all active:scale-95 flex items-center gap-1.5 ${
                      velocityRiskFilter !== 'ALL' || velocityViewMode !== 'chart' || velocityRefreshInterval !== '10s' || isFullscreenVelocity || velocityThresholdScore !== 70 || velocityThresholdVolume !== 5 || !isVelocityThresholdEnabled
                        ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/30 text-amber-400 shadow-sm shadow-amber-500/10'
                        : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-400 hover:text-white'
                    }`}
                    title="Reset risk filter to ALL, view mode to Line Chart, refresh interval to 10s, and dynamic thresholds"
                  >
                    <RotateCcw className="w-3.5 h-3.5 shrink-0" />
                    <span className="hidden sm:inline text-[9px] font-black uppercase tracking-wider">Reset</span>
                  </button>

                  {/* Fullscreen Button */}
                  <button
                    onClick={() => setIsFullscreenVelocity(!isFullscreenVelocity)}
                    className="p-2 sm:px-3 sm:py-1.5 rounded-xl bg-white/5 hover:bg-emerald-500/10 border border-white/10 hover:border-emerald-500/20 text-slate-300 hover:text-emerald-400 transition-all active:scale-95 flex items-center gap-1.5"
                    title={isFullscreenVelocity ? "Exit Fullscreen View" : "Expand Section to Fullscreen"}
                  >
                    {isFullscreenVelocity ? (
                      <>
                        <Minimize2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="hidden sm:inline text-[9px] font-black uppercase tracking-wider">Exit Fullscreen</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span className="hidden sm:inline text-[9px] font-black uppercase tracking-wider">Fullscreen</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* View Content */}
              {velocityViewMode === 'chart' ? (
                <RealTimeChart 
                  transactions={velocityFilteredTransactions} 
                  onSelectTransaction={(tx) => setSelectedTx(tx)}
                  thresholdScore={velocityThresholdScore}
                  thresholdVolume={velocityThresholdVolume}
                  isThresholdEnabled={isVelocityThresholdEnabled}
                />
              ) : velocityViewMode === 'heatmap' ? (
                <div className="mt-2">
                  <AnomalyHeatmap 
                    transactions={velocityFilteredTransactions} 
                    hideCardWrapper={true}
                    onSelectTransaction={(tx) => setSelectedTx(tx)}
                  />
                </div>
              ) : velocityViewMode === 'map' ? (
                <div className="mt-2">
                  <GlobalThreatMapD3
                    transactions={velocityFilteredTransactions}
                    onSelectTransaction={(tx) => setSelectedTx(tx)}
                    onInterdictIp={handleInterdictIp}
                    selectedTxId={selectedTx?.id}
                  />
                </div>
              ) : (
                <VelocityHistogram 
                  transactions={velocityFilteredTransactions}
                  onSelectTransaction={(tx) => setSelectedTx(tx)}
                />
              )}
            </section>

            {/* Standalone Real-Time Global Threat Map Section in Forensics Dashboard */}
            {velocityViewMode !== 'map' && (
              <section className="mt-6">
                <GlobalThreatMapD3
                  transactions={velocityFilteredTransactions}
                  onSelectTransaction={(tx) => setSelectedTx(tx)}
                  onInterdictIp={handleInterdictIp}
                  selectedTxId={selectedTx?.id}
                />
              </section>
            )}

            <section className="bg-white/5 border border-white/5 rounded-3xl overflow-hidden shadow-2xl">
              <div className="p-4 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
                <div className="flex items-center gap-2"><Database className="w-4 h-4 text-emerald-500" /><h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">Unified Activity Ledger</h2></div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => setHideClosed(!hideClosed)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl border transition-all text-[10px] font-black uppercase tracking-widest active:scale-95 ${hideClosed ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'}`}
                    title={hideClosed ? "Showing Active Only" : "Showing All Activities"}
                  >
                    {hideClosed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {hideClosed ? 'Active Only' : 'All Activities'}
                  </button>
                  <div className="relative" ref={typeDropdownRef}>
                    <button 
                      onClick={() => setIsTypeDropdownOpen(!isTypeDropdownOpen)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl border transition-all text-[10px] font-black uppercase tracking-widest active:scale-95 ${selectedTypes.length > 0 ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'}`}
                    >
                      <Filter className="w-3.5 h-3.5" />
                      {selectedTypes.length === 0 ? 'All Types' : `${selectedTypes.length} Active`}
                      <ChevronDownIcon className={`w-3 h-3 transition-transform ${isTypeDropdownOpen ? 'rotate-180' : ''}`} />
                    </button>
                    
                    {isTypeDropdownOpen && (
                      <div className="absolute right-0 top-full mt-2 w-56 bg-[#0f172a] border border-white/10 rounded-2xl shadow-2xl z-20 py-2 animate-in fade-in zoom-in-95 duration-100 origin-top-right">
                        <div className="px-4 py-2 border-b border-white/5 mb-1 flex items-center justify-between">
                          <span className="text-[9px] font-black uppercase text-slate-500 tracking-widest">Filter Activity</span>
                          <button 
                            onClick={() => setSelectedTypes([])}
                            className="text-[8px] font-black uppercase text-emerald-500 hover:text-emerald-400"
                          >
                            Reset
                          </button>
                        </div>
                        <button 
                          onClick={() => setSelectedTypes([])}
                          className={`w-full px-4 py-2.5 flex items-center justify-between hover:bg-white/5 transition-colors group border-b border-white/5 mb-1`}
                        >
                          <span className={`text-[10px] font-bold ${selectedTypes.length === 0 ? 'text-emerald-400' : 'text-slate-400 group-hover:text-white'}`}>
                            All Types
                          </span>
                          {selectedTypes.length === 0 && <Check className="w-3 h-3 text-emerald-500" />}
                        </button>
                        {[...TRANSACTION_TYPES, 'Logins'].map(type => {
                          const isSelected = selectedTypes.includes(type);
                          return (
                            <button 
                              key={type} 
                              onClick={() => toggleTypeSelection(type)}
                              className={`w-full px-4 py-2.5 flex items-center justify-between hover:bg-white/5 transition-colors group`}
                            >
                              <span className={`text-[10px] font-bold ${isSelected ? 'text-emerald-400' : 'text-slate-400 group-hover:text-white'}`}>
                                {type}
                              </span>
                              {isSelected && <Check className="w-3 h-3 text-emerald-500" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <button 
                    onClick={downloadCSVReport} 
                    disabled={isExporting}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all active:scale-95 ${isExporting ? 'bg-white/5 border-white/10 text-slate-500 cursor-not-allowed' : 'bg-emerald-500/10 hover:bg-emerald-500 hover:text-black border-emerald-500/20'}`}
                  >
                    {isExporting ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                    {isExporting ? 'Processing...' : 'Export All'}
                  </button>
                  {selectedTxIds.size > 0 && (
                    <div className="flex items-center gap-2 animate-in slide-in-from-right-2">
                      <button 
                        onClick={exportSelectedToCSV} 
                        disabled={isExporting}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all active:scale-95 ${isExporting ? 'bg-white/5 border-white/10 text-slate-500 cursor-not-allowed' : 'bg-blue-500 text-white border-blue-400/20'}`}
                      >
                        {isExporting ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                        {isExporting ? 'Processing...' : `Export Selected (${selectedTxIds.size})`}
                      </button>
                      <button 
                        onClick={() => {
                          setSelectedTxIds(new Set());
                          addLog('Forensic selection cleared.');
                        }}
                        className="p-2 rounded-xl bg-white/5 border border-white/10 text-slate-500 hover:text-white hover:bg-rose-500/20 hover:border-rose-500/30 transition-all"
                        title="Clear Selection"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto max-h-[600px] overflow-y-auto custom-scrollbar">
                <table className="w-full text-left">
                  <thead className="text-[10px] uppercase text-slate-500 tracking-wider font-bold bg-black/20 sticky top-0 z-10">
                    <tr>
                      <th className="px-6 py-4 w-10">
                        <button 
                          onClick={toggleAllSelection}
                          className={`w-4 h-4 rounded border transition-all flex items-center justify-center ${selectedTxIds.size === processedTransactions.length && processedTransactions.length > 0 ? 'bg-emerald-500 border-emerald-500 text-black' : 'bg-white/5 border-white/10 hover:border-white/30'}`}
                        >
                          {selectedTxIds.size === processedTransactions.length && processedTransactions.length > 0 && <Check className="w-3 h-3" />}
                        </button>
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-white/5 transition-colors group relative" onClick={() => handleSort('location')}>
                        <div className="flex items-center gap-2">
                          Subject / Entity 
                          <SortIndicator active={sortConfig.key === 'location'} direction={sortConfig.direction} />
                          <Info className="w-3 h-3 text-slate-500 opacity-60 group-hover:opacity-100 transition-opacity" />
                        </div>
                        {/* Tooltip */}
                        <div className="absolute left-6 top-full mt-1 hidden group-hover:block z-50 w-72 p-3 bg-black/95 border border-white/10 rounded-xl shadow-2xl backdrop-blur-md text-left pointer-events-none transition-all duration-200 animate-in fade-in slide-in-from-top-1">
                          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-400 mb-1 flex items-center gap-1.5">
                            <Info className="w-3.5 h-3.5 text-emerald-400" /> Subject & Entity Vector
                          </div>
                          <div className="text-[10px] text-slate-400 font-medium normal-case tracking-normal leading-relaxed">
                            Identifies the core actors of the event. Tracks entity identity (Merchant Name), unique trace identifiers (User ID & Event ID), activity class (Transaction or Auth Login), client geolocation, and account age (critical for identifying synthetic accounts and new-account fraud patterns).
                          </div>
                        </div>
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-white/5 transition-colors group relative" onClick={() => handleSort('amount')}>
                        <div className="flex items-center gap-2">
                          Financials 
                          <SortIndicator active={sortConfig.key === 'amount'} direction={sortConfig.direction} />
                          <Info className="w-3 h-3 text-slate-500 opacity-60 group-hover:opacity-100 transition-opacity" />
                        </div>
                        {/* Tooltip */}
                        <div className="absolute left-6 top-full mt-1 hidden group-hover:block z-50 w-72 p-3 bg-black/95 border border-white/10 rounded-xl shadow-2xl backdrop-blur-md text-left pointer-events-none transition-all duration-200 animate-in fade-in slide-in-from-top-1">
                          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-400 mb-1 flex items-center gap-1.5">
                            <Info className="w-3.5 h-3.5 text-emerald-400" /> Financial Metric & Auth Spec
                          </div>
                          <div className="text-[10px] text-slate-400 font-medium normal-case tracking-normal leading-relaxed">
                            Represents the financial exposure of the transaction or metadata of authentication events. Displays transaction value and credit/debit instrument, or IP address with radial GPS accuracy (in km) for auth requests.
                          </div>
                        </div>
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-white/5 transition-colors group relative" onClick={() => handleSort('score')}>
                        <div className="flex items-center gap-2">
                          Risk Vector 
                          <SortIndicator active={sortConfig.key === 'score'} direction={sortConfig.direction} />
                          <Info className="w-3 h-3 text-slate-500 opacity-60 group-hover:opacity-100 transition-opacity" />
                        </div>
                        {/* Tooltip */}
                        <div className="absolute left-6 top-full mt-1 hidden group-hover:block z-50 w-72 p-3 bg-black/95 border border-white/10 rounded-xl shadow-2xl backdrop-blur-md text-left pointer-events-none transition-all duration-200 animate-in fade-in slide-in-from-top-1">
                          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-400 mb-1 flex items-center gap-1.5">
                            <Info className="w-3.5 h-3.5 text-emerald-400" /> AI Threat Index Score
                          </div>
                          <div className="text-[10px] text-slate-400 font-medium normal-case tracking-normal leading-relaxed">
                            Calculated composite risk intensity (0-100%) determined by the neural layer. Combines behavioral risk components (skimming threat indicators, abnormal after-hours velocities, and compromised authentication signals).
                          </div>
                        </div>
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-white/5 transition-colors group relative" onClick={() => handleSort('timestamp')}>
                        <div className="flex items-center gap-2">
                          Temporal 
                          <SortIndicator active={sortConfig.key === 'timestamp'} direction={sortConfig.direction} />
                          <Info className="w-3 h-3 text-slate-500 opacity-60 group-hover:opacity-100 transition-opacity" />
                        </div>
                        {/* Tooltip */}
                        <div className="absolute right-6 top-full mt-1 hidden group-hover:block z-50 w-72 p-3 bg-black/95 border border-white/10 rounded-xl shadow-2xl backdrop-blur-md text-left pointer-events-none transition-all duration-200 animate-in fade-in slide-in-from-top-1">
                          <div className="text-[10px] font-black uppercase tracking-wider text-emerald-400 mb-1 flex items-center gap-1.5">
                            <Info className="w-3.5 h-3.5 text-emerald-400" /> Temporal Stamp & Clock State
                          </div>
                          <div className="text-[10px] text-slate-400 font-medium normal-case tracking-normal leading-relaxed">
                            The precise timestamp of the transaction normalized to system standard. Essential for chronological order reconstruction and identifying velocity anomalies within specific time windows.
                          </div>
                        </div>
                      </th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {processedTransactions.length > 0 ? processedTransactions.map(tx => {
                      const severity = getScoreSeverity(tx.score);
                      const isNewAlert = newAlertIds.has(tx.id);
                      const isCritical = tx.status === TransactionStatus.BLOCKED || severity === 'Critical';
                      const isHigh = severity === 'High';
                      const isMedium = severity === 'Medium';

                      let rowHighlightClass = 'border-transparent';
                      if (isNewAlert) {
                        rowHighlightClass = 'border-rose-500 bg-rose-500/[0.08] animate-pulse duration-1000';
                      } else if (isCritical) {
                        rowHighlightClass = 'border-rose-600 bg-rose-600/[0.04]';
                      } else if (isHigh) {
                        rowHighlightClass = 'border-rose-500/40 bg-rose-500/[0.02]';
                      } else if (isMedium) {
                        rowHighlightClass = 'border-amber-400/20 bg-amber-400/[0.01]';
                      }

                      return (
                        <tr 
                          key={tx.id} 
                          className={`group hover:bg-white/[0.02] transition-all cursor-pointer border-l-4 ${rowHighlightClass} ${selectedTxIds.has(tx.id) ? 'bg-emerald-500/[0.03]' : ''}`} 
                          onClick={() => handleAnalyze(tx)}
                        >
                          <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                            <button 
                              onClick={(e) => toggleTxSelection(tx.id, e)}
                              className={`w-4 h-4 rounded border transition-all flex items-center justify-center ${selectedTxIds.has(tx.id) ? 'bg-emerald-500 border-emerald-500 text-black' : 'bg-white/5 border-white/10 hover:border-white/30'}`}
                            >
                              {selectedTxIds.has(tx.id) && <Check className="w-3 h-3" />}
                            </button>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className={`p-2.5 rounded-xl ${getSeverityStyle(getStatusSeverity(tx.status)).bg} border border-white/5 group-hover:scale-110 transition-transform`}>{React.createElement(getTypeIcon(tx), { className: `w-4 h-4 ${getSeverityStyle(getStatusSeverity(tx.status)).color}` })}</div>
                              <div>
                                <div className="text-sm font-bold text-white flex items-center gap-2">
                                  {tx.merchant}
                                  {tx.status === TransactionStatus.BLOCKED && <ShieldAlert className="w-3 h-3 text-rose-600 animate-bounce" />}
                                  {severity === 'Critical' && tx.status !== TransactionStatus.BLOCKED && <AlertTriangle className="w-3 h-3 text-rose-500" />}
                                  {isHigh && <div className="w-1.5 h-1.5 rounded-full bg-rose-500/60 shadow-[0_0_8px_rgba(244,63,94,0.4)]" />}
                                  {tx.isSkimmingRisk && <div className="px-1.5 py-0.5 rounded bg-purple-500/10 border border-purple-500/20 text-[8px] font-black text-purple-400 uppercase tracking-tighter">Skimming Risk</div>}
                                  {tx.isPinCompromised && <div className="px-1.5 py-0.5 rounded bg-orange-500/10 border border-orange-500/20 text-[8px] font-black text-orange-400 uppercase tracking-tighter">PIN Compromise</div>}
                                  {tx.isAfterHours && <div className="px-1.5 py-0.5 rounded bg-slate-500/10 border border-slate-500/20 text-[8px] font-black text-slate-400 uppercase tracking-tighter">After-Hours</div>}
                                  {tx.isNetworkAlerted && <div className="px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/20 text-[8px] font-black text-rose-400 uppercase tracking-tighter animate-pulse">Network Alerted</div>}
                                </div>
                                <div className="text-[10px] text-slate-500 uppercase tracking-tighter flex items-center gap-1.5 flex-wrap">
                                  <span>{tx.userId}</span> <span className="opacity-30">•</span> <span>{tx.activityType}</span> <span className="opacity-30">•</span> <span className="font-mono text-slate-400">{tx.id}</span> <span className="opacity-30">•</span> <span className="text-emerald-400 font-mono font-bold">IP: {decryptTxField(tx, 'ipAddress')}</span> <span className="opacity-30">•</span> <span className="text-blue-400 font-bold">{decryptTxField(tx, 'location')}</span> <span className="opacity-30">•</span> <span className={tx.accountAgeDays < 30 ? 'text-rose-400' : tx.accountAgeDays < 90 ? 'text-amber-400' : ''}>{tx.accountAgeDays}d Age</span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            {tx.activityType === 'transaction' ? (
                              <>
                                <div className="text-sm font-bold text-white">${tx.amount.toLocaleString()}</div>
                                <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5 flex-wrap">
                                  <span>{decryptTxField(tx, 'card')}</span>
                                  <span className="text-emerald-400 font-bold">IP: {decryptTxField(tx, 'ipAddress')}</span>
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="text-sm font-bold text-blue-400">AUTH</div>
                                <div className="text-[10px] text-slate-500 font-mono opacity-50 flex items-center gap-1.5">
                                  {decryptTxField(tx, 'ipAddress')}
                                  <span className="text-[8px] text-emerald-500/60 font-black">±{tx.geoAccuracy}km</span>
                                </div>
                              </>
                            )}
                          </td>
                          <td className="px-6 py-4 min-w-[140px]">
                             <div className="flex flex-col gap-1.5">
                                <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden relative border border-white/5">
                                  <div className={`h-full absolute left-0 top-0 transition-all duration-700 ${getSeverityStyle(getScoreSeverity(tx.score)).bar} ${getSeverityStyle(getScoreSeverity(tx.score)).shadow}`} style={{ width: `${tx.score}%` }} />
                                </div>
                                <div className={`text-[9px] font-black uppercase flex justify-between ${getSeverityStyle(getScoreSeverity(tx.score)).color}`}>
                                  <span>Threat Index</span>
                                  <span>{tx.score}%</span>
                                </div>
                             </div>
                          </td>
                          <td className="px-6 py-4">
                             <div className="text-xs font-bold text-slate-200 font-mono">{tx.time || new Date(tx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</div>
                             <div className="text-[9px] uppercase font-bold text-amber-400/90 tracking-wider font-mono">{tx.date || new Date(tx.timestamp).toLocaleDateString()}</div>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  exportTransactionsToCSV([tx], `define_aplus_tx_${tx.id}.csv`);
                                  addLog(`Exported transaction ${tx.id} to CSV.`);
                                }}
                                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-blue-500/10 hover:bg-blue-500 text-blue-400 hover:text-white border border-blue-500/20 transition-all active:scale-90 text-[9px] font-black uppercase tracking-widest"
                                title="Export to CSV"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Export
                              </button>
                              <button className="p-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500 hover:text-black transition-all active:scale-90"><BrainCircuit className="w-4 h-4" /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    }) : (
                      <tr><td colSpan={5} className="py-20 text-center"><div className="flex flex-col items-center justify-center text-slate-600 gap-4"><SearchIcon className="w-12 h-12 opacity-10" /><div className="text-xs font-black uppercase tracking-widest">No matching results</div></div></td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <div className="col-span-12 xl:col-span-4">
            <div className="sticky top-24 space-y-6">
              <section className={`bg-black/40 backdrop-blur-md border border-white/10 rounded-[2.5rem] overflow-hidden shadow-2xl transition-all duration-500 ${selectedTx ? 'opacity-100 scale-100' : 'opacity-40 scale-[0.98] blur-sm grayscale pointer-events-none'}`}>
                <div className="flex border-b border-white/10 bg-white/5 overflow-x-auto no-scrollbar">
                  <button onClick={() => setDetailTab('OVERVIEW')} className={`flex-1 min-w-[100px] py-4 text-[10px] font-black uppercase tracking-widest transition-colors ${detailTab === 'OVERVIEW' ? 'text-emerald-500 bg-emerald-500/5' : 'text-slate-500 hover:text-white'}`}>Forensics</button>
                  <button onClick={() => setDetailTab('INTELLIGENCE')} className={`flex-1 min-w-[100px] py-4 text-[10px] font-black uppercase tracking-widest transition-colors ${detailTab === 'INTELLIGENCE' ? 'text-blue-500 bg-blue-500/5' : 'text-slate-500 hover:text-white'}`}>Intelligence</button>
                  <button onClick={() => setDetailTab('INVESTIGATE')} className={`flex-1 min-w-[100px] py-4 text-[10px] font-black uppercase tracking-widest transition-colors ${detailTab === 'INVESTIGATE' ? 'text-purple-500 bg-purple-500/5' : 'text-slate-500 hover:text-white'}`}>Investigate</button>
                  <button onClick={() => setDetailTab('AUTOMATION')} className={`flex-1 min-w-[100px] py-4 text-[10px] font-black uppercase tracking-widest transition-colors ${detailTab === 'AUTOMATION' ? 'text-emerald-400 bg-emerald-400/5' : 'text-slate-500 hover:text-white'}`}>Automation</button>
                </div>

                <div className="p-6 min-h-[450px] flex flex-col">
                  {isAnalyzing ? (
                    <div className="flex flex-col items-center justify-center py-20 text-emerald-500 gap-4"><RefreshCcw className="w-10 h-10 animate-spin" /><span className="text-[10px] font-black uppercase tracking-tighter">Analyzing Activity Trace...</span></div>
                  ) : selectedTx ? (
                    <>
                      {detailTab === 'OVERVIEW' && (
                        <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                          <div className="p-5 rounded-2xl bg-white/5 border border-white/10 shadow-inner">
                            <div className="flex justify-between items-end mb-3">
                              <h3 className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Risk Score</h3>
                              <div className="flex items-baseline gap-1"><span className={`text-xl font-black ${getSeverityStyle(getScoreSeverity(selectedTx.score)).color}`}>{selectedTx.score}</span><span className="text-[10px] font-bold text-slate-500">%</span></div>
                            </div>
                            <div className="h-3 w-full bg-black/40 rounded-full overflow-hidden border border-white/5 mb-2 p-[1px]">
                              <div className={`h-full rounded-full transition-all duration-1000 ease-out ${getSeverityStyle(getScoreSeverity(selectedTx.score)).bar} ${getSeverityStyle(getScoreSeverity(selectedTx.score)).shadow}`} style={{ width: `${selectedTx.score}%` }} />
                            </div>
                            <div className="flex justify-between text-[8px] font-black uppercase text-slate-600"><span>Minimal</span><span>Elevated</span><span>Critical</span></div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <button 
                              onClick={() => {
                                exportTransactionsToCSV([selectedTx], `define_aplus_tx_${selectedTx.id}.csv`);
                                addLog(`Quick Export: Transaction ${selectedTx.id} saved to CSV.`);
                              }}
                              disabled={isExporting}
                              className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-slate-300 text-[9px] font-black uppercase tracking-widest hover:bg-white/10 transition-all active:scale-95 disabled:opacity-50"
                            >
                              {isExporting ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                              Quick Export
                            </button>
                            <button 
                              onClick={() => toggleTxSelection(selectedTx.id)}
                              className={`flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border text-[9px] font-black uppercase tracking-widest transition-all active:scale-95 ${selectedTxIds.has(selectedTx.id) ? 'bg-emerald-500 border-emerald-500 text-black' : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'}`}
                            >
                              {selectedTxIds.has(selectedTx.id) ? <Check className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5" />}
                              {selectedTxIds.has(selectedTx.id) ? 'Selected' : 'Select Case'}
                            </button>
                          </div>

                          <div className="p-5 rounded-2xl bg-white/5 border border-white/10">
                            <h3 className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-4">Case Classification</h3>
                            <div className="relative group/dropdown">
                              <select 
                                value={selectedTx.annotation || ''} 
                                onChange={(e) => handleUpdateAnnotation(selectedTx.id, e.target.value)}
                                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-emerald-500/50 appearance-none cursor-pointer font-bold"
                              >
                                <option value="" disabled>Select Classification...</option>
                                {Object.entries(classificationStyles)
                                  .filter(([k]) => k !== 'fallback' && !['Escalated', 'Legitimate', 'Suspected Fraud', 'Investigating', 'Account Compromise', 'High Risk', 'Merchant Analysis', 'Pattern Matching', 'Confirmed Fraud'].includes(k))
                                  .map(([key, style]) => (
                                  <option key={key} value={style.label}>{style.label}</option>
                                ))}
                              </select>
                              <ChevronDown className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none group-focus-within/dropdown:text-emerald-500 transition-colors" />
                            </div>
                            {selectedTx.annotation && (
                              <div className={`mt-3 flex items-center gap-2 px-3 py-2 rounded-lg border ${getClassificationStyle(selectedTx.annotation).bg} ${getClassificationStyle(selectedTx.annotation).border}`}>
                                {React.createElement(getClassificationStyle(selectedTx.annotation).icon, { className: `w-3.5 h-3.5 ${getClassificationStyle(selectedTx.annotation).color}` })}
                                <span className={`text-[10px] font-black uppercase tracking-widest ${getClassificationStyle(selectedTx.annotation).color}`}>{selectedTx.annotation}</span>
                              </div>
                            )}
                          </div>

                          <ForensicAnnotationPanel 
                            initialNotes={selectedTx.annotationNotes || ''}
                            onSave={(notes) => handleUpdateAnnotationNotes(selectedTx.id, notes)}
                          />

                          <div className="p-5 rounded-3xl bg-white/5 border border-white/10 space-y-4 animate-in fade-in duration-500">
                            <div className="flex items-center justify-between border-b border-white/5 pb-3">
                              <h3 className="text-[10px] font-black uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                                <ShieldCheck className="w-4 h-4 text-emerald-500" /> Integrated Cyber-Ops Profile
                              </h3>
                              <span className="text-[8px] font-black uppercase tracking-widest text-[#10b981] bg-[#10b981]/10 px-2 py-0.5 rounded border border-[#10b981]/20">15 Operational Features</span>
                            </div>

                            <div className="grid grid-cols-2 gap-3 text-left">
                              {/* 1. Transaction ID */}
                              <div className="p-3 rounded-xl bg-black/40 border border-white/5">
                                <div className="text-[8px] font-black text-slate-500 uppercase tracking-wider">Transaction ID</div>
                                <div className="text-xs font-mono text-white font-bold mt-0.5">{selectedTx.id}</div>
                              </div>

                              {/* 2 & 3. Date & Time */}
                              <div className="p-3 rounded-xl bg-black/40 border border-white/5">
                                <div className="text-[8px] font-black text-slate-500 uppercase tracking-wider">Temporal Origin</div>
                                <div className="text-xs font-bold text-white mt-0.5">
                                  {selectedTx.date || new Date(selectedTx.timestamp).toISOString().split('T')[0]} @ {selectedTx.time || new Date(selectedTx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                                </div>
                              </div>

                              {/* 4. Account Number */}
                              <div className="p-3 rounded-xl bg-black/40 border border-white/5">
                                <div className="text-[8px] font-black text-slate-500 uppercase tracking-wider">Account Number</div>
                                <div className="text-xs font-mono text-emerald-400 font-bold mt-0.5">{selectedTx.accountNumber || 'ACT-3918204918'}</div>
                              </div>

                              {/* 5. Customer Name */}
                              <div className="p-3 rounded-xl bg-black/40 border border-white/5">
                                <div className="text-[8px] font-black text-slate-500 uppercase tracking-wider">Customer Name</div>
                                <div className="text-xs font-bold text-white mt-0.5">{selectedTx.customerName || 'Alexander Wright'}</div>
                              </div>

                              {/* 6. Bank */}
                              <div className="p-3 rounded-xl bg-black/40 border border-white/5">
                                <div className="text-[8px] font-black text-slate-500 uppercase tracking-wider">Origin Bank</div>
                                <div className="text-xs font-bold text-yellow-500 mt-0.5">{selectedTx.bank || 'Chase Bank'}</div>
                              </div>

                              {/* 7. Transaction Type */}
                              <div className="p-3 rounded-xl bg-black/40 border border-white/5">
                                <div className="text-[8px] font-black text-slate-500 uppercase tracking-wider">Transaction Type</div>
                                <div className="text-xs font-bold text-blue-400 mt-0.5">{selectedTx.transactionType || selectedTx.type || 'Wire Transfer'}</div>
                              </div>

                              {/* 8. Amount (USD) */}
                              <div className="p-3 rounded-xl bg-black/40 border border-white/5">
                                <div className="text-[8px] font-black text-slate-500 uppercase tracking-wider">Amount (USD)</div>
                                <div className="text-xs font-bold text-emerald-500 mt-0.5">${(selectedTx.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                              </div>

                              {/* 9. Channel */}
                              <div className="p-3 rounded-xl bg-black/40 border border-white/5">
                                <div className="text-[8px] font-black text-slate-500 uppercase tracking-wider">Access Channel</div>
                                <div className="text-xs font-bold text-purple-400 mt-0.5">{selectedTx.channel || 'Web Portal'}</div>
                              </div>

                              {/* 10. IP Address */}
                              <div className="p-3 rounded-xl bg-black/40 border border-white/5">
                                <div className="text-[8px] font-black text-slate-500 uppercase tracking-wider">IP Address</div>
                                <div className="text-xs font-mono text-white mt-0.5">{decryptTxField(selectedTx, 'ipAddress')}</div>
                              </div>

                              {/* 11. Location */}
                              <div className="p-3 rounded-xl bg-black/40 border border-white/5">
                                <div className="text-[8px] font-black text-slate-500 uppercase tracking-wider">Access Location</div>
                                <div className="text-xs font-bold text-slate-300 mt-0.5">{decryptTxField(selectedTx, 'location')}</div>
                              </div>

                              {/* 12. Device */}
                              <div className="col-span-2 p-3 rounded-xl bg-black/40 border border-white/5 flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-black/20">{React.createElement(getDeviceIcon(selectedTx.device), { className: "w-4 h-4 text-slate-400" })}</div>
                                <div>
                                  <div className="text-[8px] font-black text-slate-500 uppercase tracking-wider">Device Fingerprint</div>
                                  <div className="text-xs font-bold text-white">{selectedTx.device} <span className="text-slate-500 font-normal">({selectedTx.os})</span></div>
                                </div>
                              </div>

                              {/* 13. Fraud Type */}
                              <div className="p-3 rounded-xl bg-black/40 border border-white/5">
                                <div className="text-[8px] font-black text-slate-500 uppercase tracking-wider">Fraud Type</div>
                                <span className={`text-[10px] font-black uppercase inline-block px-2 py-0.5 mt-1.5 rounded ${
                                  selectedTx.score >= 75 ? 'bg-rose-500/10 border border-rose-500/20 text-rose-400' :
                                  selectedTx.score >= 50 ? 'bg-amber-500/10 border border-amber-500/20 text-amber-400' :
                                  'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
                                }`}>
                                  {selectedTx.fraudType || (selectedTx.score >= 75 ? 'Identity Theft' : selectedTx.score >= 50 ? 'Suspicious Velocity' : 'None / Low Risk')}
                                </span>
                              </div>

                              {/* 14. Login Attempts */}
                              <div className="p-3 rounded-xl bg-black/40 border border-white/5">
                                <div className="text-[8px] font-black text-slate-500 uppercase tracking-wider">Login Attempts</div>
                                <div className="text-xs font-bold mt-0.5 flex items-center gap-1.5">
                                  <span className={selectedTx.loginAttempts && selectedTx.loginAttempts > 2 ? "text-rose-400 font-black" : "text-emerald-400 font-black"}>
                                    {selectedTx.loginAttempts || 1}
                                  </span>
                                  <span className="text-[9px] text-slate-500 tracking-widest uppercase">Attempts</span>
                                </div>
                              </div>

                              {/* 15. Risk Score */}
                              <div className="p-3 rounded-xl bg-black/40 border border-white/5 col-span-2">
                                <div className="flex justify-between items-center mb-1">
                                  <span className="text-[8px] font-black text-slate-500 uppercase tracking-wider">Integrated Risk score</span>
                                  <span className={`text-xs font-mono font-black ${getSeverityStyle(getScoreSeverity(selectedTx.score)).color}`}>{selectedTx.score}% / 100%</span>
                                </div>
                                <div className="w-full bg-black/60 rounded-full h-1.5 p-[1px] border border-white/5">
                                  <div className={`h-full rounded-full ${getSeverityStyle(getScoreSeverity(selectedTx.score)).bar}`} style={{ width: `${selectedTx.score}%` }} />
                                </div>
                              </div>
                            </div>
                          </div>

                          {selectedTx.biometrics && (
                            <div className="space-y-3">
                              <h3 className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-1">Behavioral Biometrics</h3>
                              <div className="grid grid-cols-3 gap-2">
                                <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 flex flex-col items-center justify-center gap-1">
                                  <div className="text-[8px] font-black text-slate-500 uppercase">Typing</div>
                                  <div className="text-xs font-bold text-white">{selectedTx.biometrics.typingSpeed} <span className="text-[8px] text-slate-500">CPM</span></div>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 flex flex-col items-center justify-center gap-1">
                                  <div className="text-[8px] font-black text-slate-500 uppercase">Jitter</div>
                                  <div className="text-xs font-bold text-white">{(selectedTx.biometrics.mouseJitter * 100).toFixed(0)}%</div>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 flex flex-col items-center justify-center gap-1">
                                  <div className="text-[8px] font-black text-slate-500 uppercase">Session</div>
                                  <div className="text-xs font-bold text-white">{Math.floor(selectedTx.biometrics.sessionDuration / 60)}m</div>
                                </div>
                              </div>
                            </div>
                          )}

                          {(selectedTx.type === 'ACH' || selectedTx.type === 'Wire Transfer') && (
                            <div className="space-y-3">
                              <h3 className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-1">Bank Rail Analysis</h3>
                              <div className="p-4 rounded-2xl bg-blue-500/5 border border-blue-500/10 space-y-3">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Globe className="w-3.5 h-3.5 text-blue-400" />
                                    <span className="text-[10px] font-bold text-slate-300 uppercase">Network Protocol</span>
                                  </div>
                                  <span className="text-[10px] font-mono text-blue-400 font-black">{selectedTx.type === 'ACH' ? 'NACHA-SEC' : 'SWIFT/ISO20022'}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <ShieldAlert className="w-3.5 h-3.5 text-blue-400" />
                                    <span className="text-[10px] font-bold text-slate-300 uppercase">Settlement Risk</span>
                                  </div>
                                  <span className={`text-[10px] font-black uppercase ${selectedTx.score > 60 ? 'text-rose-500' : 'text-emerald-500'}`}>
                                    {selectedTx.score > 60 ? 'High (T+0)' : 'Standard'}
                                  </span>
                                </div>
                                <div className="pt-2 border-t border-white/5 flex items-center justify-between">
                                  <div>
                                    <div className="text-[8px] font-black text-slate-500 uppercase mb-1">Trace ID</div>
                                    <div className="text-[10px] font-mono text-slate-400 break-all">{selectedTx.id.replace('TXN-', 'TRACE-')}</div>
                                  </div>
                                  {selectedTx.cmekKeyId && (
                                    <div className="text-right">
                                      <div className="text-[8px] font-black text-emerald-500 uppercase mb-1 flex items-center gap-1 justify-end"><KeyRound className="w-2.5 h-2.5" /> CMEK Protected</div>
                                      <div className="text-[9px] font-mono text-slate-500">{selectedTx.cmekKeyId}</div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}

                          {selectedTx.type === 'ATM Withdrawal' && selectedTx.atmData && (
                            <div className="space-y-3">
                              <h3 className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-1">ATM Skimming/Shimming Analysis</h3>
                              <div className="p-4 rounded-2xl bg-purple-500/5 border border-purple-500/10 space-y-3">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Target className="w-3.5 h-3.5 text-purple-400" />
                                    <span className="text-[10px] font-bold text-slate-300 uppercase">ATM Location ID</span>
                                  </div>
                                  <span className="text-[10px] font-mono text-purple-400 font-black">{selectedTx.atmData.atmLocationId}</span>
                                </div>

                                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/5">
                                  <div>
                                    <div className="text-[8px] font-black text-slate-500 uppercase">Insertion Timing</div>
                                    <div className={`text-xs font-bold ${selectedTx.atmData.insertionTiming < 400 || selectedTx.atmData.insertionTiming > 1400 ? 'text-rose-400' : 'text-white'}`}>
                                      {selectedTx.atmData.insertionTiming}ms
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-[8px] font-black text-slate-500 uppercase">Retries</div>
                                    <div className={`text-xs font-bold ${selectedTx.atmData.insertionRetries > 0 ? 'text-rose-400' : 'text-slate-400'}`}>
                                      {selectedTx.atmData.insertionRetries}
                                    </div>
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/5">
                                  <div>
                                    <div className="text-[8px] font-black text-slate-500 uppercase">PIN Attempts</div>
                                    <div className={`text-xs font-bold ${selectedTx.atmData.pinAttempts > 2 ? 'text-rose-400' : 'text-white'}`}>
                                      {selectedTx.atmData.pinAttempts}
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-[8px] font-black text-slate-500 uppercase">Access Window</div>
                                    <div className={`text-xs font-bold ${selectedTx.isAfterHours ? 'text-amber-400' : 'text-emerald-400'}`}>
                                      {selectedTx.isAfterHours ? 'After-Hours' : 'Standard'}
                                    </div>
                                  </div>
                                </div>

                                <div className="space-y-2 pt-2 border-t border-white/5">
                                  <div className="text-[8px] font-black text-slate-500 uppercase">Physical & Logic Anomalies</div>
                                  <div className="flex flex-wrap gap-2">
                                    {selectedTx.isNetworkAlerted && (
                                      <span className="px-2 py-0.5 rounded bg-rose-500/20 text-[8px] font-black text-rose-400 uppercase animate-pulse">Network Ops Alerted</span>
                                    )}
                                    {selectedTx.atmData.isShimmingDetected && (
                                      <span className="px-2 py-0.5 rounded bg-rose-500/20 text-[8px] font-black text-rose-400 uppercase">Shimmer Detected</span>
                                    )}
                                    {selectedTx.atmData.pinAttempts > 2 && (
                                      <span className="px-2 py-0.5 rounded bg-rose-500/20 text-[8px] font-black text-rose-400 uppercase">PIN Brute-Force</span>
                                    )}
                                    {selectedTx.isAfterHours && (
                                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-[8px] font-black text-amber-400 uppercase">After-Hours Access</span>
                                    )}
                                    {selectedTx.atmData.insertionTiming < 400 && (
                                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-[8px] font-black text-amber-400 uppercase">Ultra-Fast Insertion</span>
                                    )}
                                    {selectedTx.atmData.insertionTiming > 1400 && (
                                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-[8px] font-black text-amber-400 uppercase">Sluggish Insertion</span>
                                    )}
                                    {selectedTx.atmData.rapidSuccessionCount > 0 && (
                                      <span className="px-2 py-0.5 rounded bg-rose-500/20 text-[8px] font-black text-rose-400 uppercase">Rapid ATM Succession</span>
                                    )}
                                    {!selectedTx.isSkimmingRisk && (
                                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-[8px] font-black text-emerald-400 uppercase">Standard Insertion</span>
                                    )}
                                  </div>
                                </div>

                                {selectedTx.atmData.rapidSuccessionCount > 0 && (
                                  <div className="pt-2 border-t border-white/5">
                                    <div className="text-[8px] font-black text-slate-500 uppercase mb-1">Harvesting Intelligence</div>
                                    <p className="text-[10px] text-slate-400 leading-relaxed italic">
                                      Card used at {selectedTx.atmData.rapidSuccessionCount + 1} distinct ATM terminals within 60 minutes. Pattern matches automated cash-out of harvested magnetic stripe data.
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {selectedTx.reasons && selectedTx.reasons.length > 0 && (
                            <div className="space-y-2">
                              <h3 className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-1">System Risk Factors</h3>
                              <div className="flex flex-wrap gap-2">
                                {selectedTx.reasons.map((reason, i) => (
                                  <div key={i} className="px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-[10px] text-rose-400 font-bold flex items-center gap-2">
                                    <AlertTriangle className="w-3 h-3" />
                                    {reason}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {analysis && (
                            <>
                              <div className={`p-4 rounded-2xl border ${getClassificationStyle(analysis.classification).border} ${getClassificationStyle(analysis.classification).bg}`}>
                                <div className="flex items-center justify-between mb-2">
                                  <div className="flex items-center gap-2">
                                    {analysis.classification && React.createElement(getClassificationStyle(analysis.classification).icon, { className: `w-3.5 h-3.5 ${getClassificationStyle(analysis.classification).color}` })}
                                    <span className={`text-[10px] font-black uppercase tracking-widest ${getClassificationStyle(analysis.classification).color}`}>{getClassificationStyle(analysis.classification).label}</span>
                                  </div>
                                  <div className="text-[10px] font-bold text-white bg-black/40 px-2 py-0.5 rounded border border-white/10">AI Conf: {(analysis.confidence * 100).toFixed(0)}%</div>
                                </div>
                                <p className="text-xs text-slate-300 italic leading-relaxed">"{analysis.forensicSummary}"</p>
                              </div>
                              <div className="space-y-3">
                                <h3 className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-1">Behavioral Markers</h3>
                                {analysis.keyRiskFactors?.map((rf, i) => (
                                  <div key={i} className={`flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5 group/rf`}>
                                    <div className="flex items-center gap-3">
                                      <div className={`p-1.5 rounded-lg bg-black/20 ${getSeverityStyle(rf.severity).color}`}>
                                        {React.createElement(getRiskFactorIcon(rf.factor), { className: "w-3.5 h-3.5" })}
                                      </div>
                                      <span className="text-xs font-medium text-slate-300">{rf.factor}</span>
                                    </div>
                                    <span className={`text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-tighter ${getSeverityStyle(rf.severity).bg} ${getSeverityStyle(rf.severity).color}`}>{rf.severity}</span>
                                  </div>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                      )}
                      {detailTab === 'INTELLIGENCE' && (
                        <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                          <div className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-xl">
                            <h4 className="text-[10px] font-black text-blue-400 uppercase tracking-widest flex items-center gap-2 mb-2"><Globe className="w-3.5 h-3.5" /> Entity Intelligence</h4>
                            <p className="text-xs text-blue-100 mb-4 leading-relaxed">Analyze history and reputation of {selectedTx.activityType === 'login' ? 'Auth Node' : 'Merchant Entity'}.</p>
                            <button disabled={isFetchingIntel} onClick={handleFetchMerchantIntel} className="w-full py-2.5 bg-blue-500 hover:bg-blue-400 text-black font-black uppercase text-[10px] rounded-lg transition-all flex items-center justify-center gap-2">{isFetchingIntel ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <SearchIcon className="w-3.5 h-3.5" />} Scan Reputation</button>
                          </div>
                          {merchantIntel && (
                            <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-4 max-h-[250px] overflow-y-auto custom-scrollbar">
                              <p className="text-xs text-slate-300 leading-relaxed font-medium">"{merchantIntel.summary}"</p>
                              {merchantIntel.sources?.length > 0 && (
                                <div className="pt-3 border-t border-white/5">
                                  <h5 className="text-[9px] font-black uppercase text-slate-500 mb-2">Sources</h5>
                                  <div className="space-y-1">
                                    {merchantIntel.sources.slice(0, 5).map((s: any, idx: number) => (
                                      <a key={idx} href={s.web?.uri} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[10px] text-blue-400 truncate hover:text-blue-300 transition-colors">
                                        <ExternalLink className="w-3 h-3 shrink-0" /> 
                                        <span className="truncate">{s.web?.title || `Report Source ${idx + 1}`}</span>
                                      </a>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                      {detailTab === 'INVESTIGATE' && (
                        <div className="flex-grow flex flex-col h-[400px] animate-in slide-in-from-right-4 duration-300">
                          <div className="flex-grow overflow-y-auto custom-scrollbar space-y-4 mb-4 pr-2" ref={chatScrollRef}>
                            <div className="bg-purple-500/10 border border-purple-500/20 p-3 rounded-xl"><p className="text-[10px] text-purple-400 uppercase font-black mb-1">AI Assistant</p><p className="text-xs text-slate-300">I am monitoring activity {selectedTx.id}. Ask me about auth patterns, device consistency, or behavioral drift.</p></div>
                            {chatHistory.map((msg, i) => (
                              <div key={i} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                                <p className={`text-[8px] font-black uppercase mb-1 ${msg.role === 'user' ? 'text-blue-400' : 'text-emerald-400'}`}>{msg.role === 'user' ? currentAnalyst?.name : 'AI Analysis'}</p>
                                <div className={`p-3 rounded-2xl text-xs max-w-[90%] ${msg.role === 'user' ? 'bg-blue-500/10 border border-blue-500/20 text-white' : 'bg-emerald-500/5 border border-emerald-500/20 text-slate-300'}`}>{msg.parts[0]?.text}</div>
                              </div>
                            ))}
                            {isChatting && <div className="flex items-center gap-2 text-[10px] text-emerald-500 animate-pulse"><RefreshCcw className="w-3 h-3 animate-spin" /> Reasoning...</div>}
                          </div>
                          <form onSubmit={handleChat} className="flex gap-2">
                            <input type="text" value={chatMessage} onChange={e => setChatMessage(e.target.value)} placeholder="Ask AI Investigator..." className="flex-grow bg-black/40 border border-white/10 rounded-xl px-4 py-2 text-xs text-white outline-none focus:border-purple-500/50" />
                            <button type="submit" className="p-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl transition-all"><Send className="w-4 h-4" /></button>
                          </form>
                        </div>
                      )}
                      {detailTab === 'AUTOMATION' && (
                        <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                          <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl">
                            <h4 className="text-[10px] font-black text-emerald-400 uppercase tracking-widest flex items-center gap-2 mb-2"><Cpu className="w-3.5 h-3.5" /> n8n Workflow Engine</h4>
                            <p className="text-xs text-emerald-100 mb-4 leading-relaxed">Trigger automated response workflows, notify stakeholders, or initiate secondary verification via n8n.</p>
                            <button 
                              disabled={isAutomating || !currentAnalyst || currentAnalyst.role === 'auditor'} 
                              onClick={handleTriggerAutomation} 
                              className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black uppercase text-[10px] rounded-lg transition-all flex items-center justify-center gap-2"
                            >
                              {isAutomating ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />} 
                              Trigger Workflow
                            </button>
                          </div>
                          
                          {automationResult && (
                            <div className={`p-4 rounded-xl border ${automationResult.success ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400' : 'bg-rose-500/5 border-rose-500/20 text-rose-400'} space-y-2`}>
                              <div className="flex items-center gap-2">
                                {automationResult.success ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                                <span className="text-[10px] font-black uppercase tracking-widest">{automationResult.success ? 'Success' : 'Failed'}</span>
                              </div>
                              <p className="text-xs leading-relaxed opacity-80">{automationResult.message}</p>
                            </div>
                          )}

                          <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
                            <h5 className="text-[9px] font-black uppercase text-slate-500">Automation History</h5>
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="text-slate-400">Status Sync</span>
                                <span className="text-emerald-500 font-bold">ACTIVE</span>
                              </div>
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="text-slate-400">Slack Notification</span>
                                <span className="text-slate-500">PENDING</span>
                              </div>
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="text-slate-400">Email Dispatch</span>
                                <span className="text-slate-500">PENDING</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/10 mt-4">
                        <button 
                          disabled={currentAnalyst.role === 'auditor'}
                          onClick={async () => {
                            addLog(`MANUAL OVERRIDE: APPROVED ${selectedTx.id}`);
                            const res = await triggerN8nWorkflow(selectedTx, 'APPROVE', currentAnalyst.name);
                            if (res.success) {
                              addLog(`AUTOMATION: ${res.message}`);
                            } else {
                              addLog(`AUTOMATION FAILED: ${res.message}`);
                            }
                            setSelectedTx(null);
                          }} 
                          className="flex items-center justify-center gap-2 py-3 bg-emerald-500 text-black font-black uppercase text-[10px] rounded-xl active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button 
                          disabled={currentAnalyst.role === 'auditor'}
                          onClick={async () => {
                            addLog(`INTERDICTION: BLOCKED ${selectedTx.id}`);
                            const res = await triggerN8nWorkflow(selectedTx, 'BLOCK', currentAnalyst.name);
                            if (res.success) {
                              addLog(`AUTOMATION: ${res.message}`);
                            } else {
                              addLog(`AUTOMATION FAILED: ${res.message}`);
                            }
                            setSelectedTx(null);
                          }} 
                          className="flex items-center justify-center gap-2 py-3 bg-rose-600 text-white font-black uppercase text-[10px] rounded-xl active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <ShieldBan className="w-3.5 h-3.5" /> Block
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-slate-600 py-20"><Fingerprint className="w-12 h-12 mb-4 opacity-20" /><p className="text-xs uppercase font-bold tracking-widest text-slate-700">Select activity for forensic deep-dive</p></div>
                  )}
                </div>
              </section>

              <div className="bg-black border border-white/10 rounded-3xl overflow-hidden shadow-xl">
                 <div className="px-4 py-2 border-b border-white/10 bg-white/5 text-slate-500 flex items-center justify-between">
                    <div className="flex items-center gap-2"><Terminal className="w-3.5 h-3.5" /><span className="text-[9px] font-black uppercase tracking-widest">Security Terminal</span></div>
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
                 </div>
                 <div className="p-4 h-[120px] overflow-y-auto custom-scrollbar font-mono text-[10px] bg-black/40">
                    <div className="text-emerald-500 opacity-60 mb-2 italic">"{securityTip}"</div>
                    {terminalLogs.map((log, i) => <div key={i} className="text-slate-500 mb-1 animate-in fade-in slide-in-from-left-2">&gt; {log}</div>)}
                 </div>
              </div>
            </div>
          </div>
        </main>
      ) : currentView === 'ANALYST_DASHBOARD' ? (
        <AnalystDashboardPage 
          currentAnalyst={currentAnalyst} 
          stats={stats} 
          transactions={transactions} 
          onAnalyze={handleAnalyze} 
          hideClosed={hideClosed} 
          onToggleHideClosed={() => setHideClosed(!hideClosed)}
        />
      ) : currentView === 'REPORTING' ? (
        <ReportingPage 
          transactions={transactions} 
          stats={stats} 
          hideClosed={hideClosed} 
          onToggleHideClosed={() => setHideClosed(!hideClosed)}
        />
      ) : currentView === 'ANNOTATIONS' ? (
        <AnnotationRepository 
          transactions={transactions} 
          onViewDetails={(tx) => {
            setSelectedTx(tx);
            setCurrentView('FORENSICS');
          }}
          onProposeTag={() => setIsProposeTagOpen(true)}
        />
      ) : currentView === 'CASES' && currentAnalyst ? (
        <CaseManagementPage 
          cases={cases} 
          transactions={transactions} 
          currentAnalyst={currentAnalyst}
          groups={groups}
          onClaim={handleClaimCase}
          onResolve={handleResolveCase}
          onViewDetails={(tx) => {
            setSelectedTx(tx);
            setCurrentView('FORENSICS');
          }}
          onRunAIReasoning={handleRunAIReasoning}
          onAddNote={handleAddCaseNote}
        />
      ) : currentView === 'COMPLIANCE' ? (
        <ComplianceDashboard 
          complianceData={complianceData} 
          dsrRequests={dsrRequests} 
          onProcessDSR={handleProcessDSR} 
        />
      ) : currentView === 'API_REGISTRY' ? (
        <ApiRegistryDashboard endpoints={apiRegistry} />
      ) : currentView === 'SECURITY_HEALTH' ? (
        <SecurityHealthView 
          logs={securityLogs}
          modelHealth={modelHealth}
          guardrailTriggers={guardrailTriggers}
          integrityAlerts={integrityAlerts}
          isIntegrityCheckRunning={isIntegrityCheckRunning}
          onRunIntegrityCheck={async () => {
            setIsIntegrityCheckRunning(true);
            addLog('INTEGRITY: Initiating full system scan...');
            await new Promise(r => setTimeout(r, 2000));
            
            const newAlerts = [];
            if (guardrailTriggers > 5) newAlerts.push('High frequency of guardrail triggers detected.');
            if (modelHealth !== 'Optimal') newAlerts.push('Model health is currently degraded.');
            
            setIntegrityAlerts(newAlerts);
            setIsIntegrityCheckRunning(false);
            addLog('INTEGRITY: Scan complete. System verified.');
            addSecurityLog('INTEGRITY_SCAN', 'INFO', 'Manual integrity scan completed.');
          }}
        />
      ) : currentView === 'MALWARE_DEFENSE' ? (
        <MalwareDefenseView 
           events={malwareEvents}
           onScan={handleMalwareScan}
           isScanning={isScanningMalware}
           onRemove={handleRemoveMalware}
           avConfig={avConfig}
           onToggleConfig={toggleAvConfig}
           onOpenSandbox={() => setIsSandboxShellOpen(true)}
        />
      ) : currentView === 'IDS_IPS' ? (
        <IdsIpsView 
           events={intrusionEvents}
           rules={idsRules}
           onSimulate={handleSimulateIntrusion}
           isSimulating={isSimulatingIntrusion}
           onRemoveAll={handleClearIntrusionEvents}
        />
      ) : currentView === 'DLP_MONITOR' ? (
        <DlpMonitorDashboard 
          events={dlpEvents} 
          onSimulate={handleSimulateDlp} 
          onOpenDesigner={() => setIsPolicyDesignerOpen(true)} 
        />
      ) : currentView === 'UEBA' ? (
        <main className="max-w-[1600px] mx-auto p-6 animate-in fade-in duration-500">
          <UebaDashboard 
            profiles={uebaProfiles} 
            anomalies={uebaAnomalies} 
            stats={uebaStats} 
          />
        </main>
      ) : currentView === 'THREAT_INTEL' ? (
        <main className="max-w-[1600px] mx-auto p-6 animate-in fade-in duration-500 h-[calc(100vh-120px)]">
            <ThreatIntelView 
              actors={threatActors} 
              onRemoveActor={handleRemoveThreatActor} 
              onBlockActor={handleBlockThreatActor} 
              onHardenActor={handleHardenActor} 
              onBlockAll={handleBlockAllThreats} 
            />
        </main>
      ) : currentView === 'AML' ? (
        <main className="max-w-[1600px] mx-auto p-6 animate-in fade-in duration-500">
           <AmlDashboard 
             cases={amlCases} 
             stats={amlStats} 
             onUpdateCase={handleUpdateAmlCase}
             onFileSar={handleFileSar}
           />
        </main>
      ) : currentView === 'PATTERN_DISCOVERY' ? (
        <main className="max-w-[1600px] mx-auto p-6 animate-in fade-in duration-500">
          <FraudPatternDiscovery
            transactions={transactions}
            cases={cases}
            currentAnalyst={currentAnalyst}
            onAddLog={addLog}
            onDeployRule={(ruleCode, ruleName) => {
              addLog(`RULE_DEPLOYMENT_SUCCESS: Real-time filter policy ${ruleCode} (${ruleName}) deployed to edge engine`);
              addSecurityLog('POLICY_DEPLOYMENT', 'INFO', `Activated firewall rule ${ruleCode}`);
            }}
            onAddCaseNote={handleAddCaseNote}
          />
        </main>
      ) : (currentView === 'SETTINGS' && (currentAnalyst?.role === Role.ADMIN || currentAnalyst?.role === Role.AUDITOR)) ? (
        <main className="max-w-[1600px] mx-auto p-6 animate-in fade-in duration-500">
          <div className="bg-white/5 border border-white/10 rounded-3xl p-12 text-center">
            <Settings className="w-16 h-16 text-emerald-500 mx-auto mb-6 opacity-20" />
            <h2 className="text-3xl font-black text-white uppercase tracking-tight mb-2">System Configuration</h2>
            <p className="text-xs text-slate-500 uppercase font-bold tracking-widest mb-12">Administrative Control Panel</p>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto text-left">
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <h3 className="text-sm font-black text-white uppercase mb-4 flex items-center gap-2"><Users className="w-4 h-4 text-blue-400" /> User Management</h3>
                <p className="text-xs text-slate-500 mb-6">Configure authorized operators and clearance levels.</p>
                <button onClick={() => setShowUserManagement(true)} className="w-full py-2 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all">Manage Users</button>
              </div>
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <h3 className="text-sm font-black text-white uppercase mb-4 flex items-center gap-2"><Share2 className="w-4 h-4 text-purple-400" /> Group Access</h3>
                <p className="text-xs text-slate-500 mb-6">Manage collaborative units and shared case permissions.</p>
                <button onClick={() => setShowGroupManagement(true)} className="w-full py-2 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all">Manage Groups</button>
              </div>
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <h3 className="text-sm font-black text-white uppercase mb-4 flex items-center gap-2"><Database className="w-4 h-4 text-emerald-400" /> Data Retention</h3>
                <p className="text-xs text-slate-500 mb-6">Set archival policies for forensic activity logs.</p>
                <button onClick={() => setShowDataRetention(true)} className="w-full py-2 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all">Configure Logs</button>
              </div>

              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <h3 className="text-sm font-black text-white uppercase mb-4 flex items-center gap-2"><ShieldAlert className="w-4 h-4 text-red-400" /> Security Pipeline</h3>
                <p className="text-xs text-slate-500 mb-6">Automated SAST/DAST scanning integrated into CI/CD.</p>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                    <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">SAST (Static)</span>
                    <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Active</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20">
                    <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Dependency Check</span>
                    <span className="text-[10px] font-black text-emerald-400 uppercase tracking-widest">Active</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-lg bg-blue-500/10 border border-blue-500/20">
                    <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">DAST (Dynamic)</span>
                    <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest">Configured</span>
                  </div>
                </div>
              </div>
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <h3 className="text-sm font-black text-white uppercase mb-4 flex items-center gap-2"><FileText className="w-4 h-4 text-orange-400" /> Data Ingestion</h3>
                <p className="text-xs text-slate-500 mb-6">Bulk import transaction evidence via CSV files.</p>
                <button onClick={() => setShowCSVUpload(true)} className="w-full py-2 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all">Upload CSV</button>
              </div>
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <h3 className="text-sm font-black text-white uppercase mb-4 flex items-center gap-2"><Cpu className="w-4 h-4 text-purple-400" /> AI Parameters</h3>
                <p className="text-xs text-slate-500 mb-6">Adjust sensitivity thresholds for behavior modeling.</p>
                <button onClick={() => setShowAIParameters(true)} className="w-full py-2 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all">Tune Model</button>
              </div>
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <h3 className="text-sm font-black text-white uppercase mb-4 flex items-center gap-2"><Sparkles className="w-4 h-4 text-emerald-400" /> Real-Time Mock Seeding</h3>
                <p className="text-xs text-slate-500 mb-6">Populate or sanitize the platform with low-risk valid streams or purge injected mixed threat queues.</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
                  <button 
                    onClick={() => handleBulkInject(30, true)} 
                    className="py-2.5 px-3 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/25 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5"
                  >
                    <TrendingUp className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    +30 Valid
                  </button>
                  <button 
                    onClick={() => handleBulkInject(10, false)} 
                    className="py-2.5 px-3 bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/25 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5"
                  >
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    +10 Mixed Threat
                  </button>
                  <button 
                    onClick={handleCleanMixedThreats}
                    disabled={isCleaningThreats}
                    className="py-2.5 px-3 bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/25 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-50 flex items-center justify-center gap-1.5"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    {isCleaningThreats ? 'Cleaning...' : 'Clean Mixed Threat'}
                  </button>
                </div>
              </div>
            </div>

            {/* Alert Sound Profiles Configuration Panel */}
            <div className="mt-8 max-w-4xl mx-auto text-left">
              <SoundProfileConfigPanel
                soundEnabled={soundEnabled}
                onToggleSound={() => setSoundEnabled(!soundEnabled)}
                selectedProfile={soundProfile}
                onChangeProfile={setSoundProfile}
                alertThreshold={alertThreshold}
                onChangeAlertThreshold={setAlertThreshold}
              />
            </div>

            <div className="mt-12 max-w-4xl mx-auto text-left">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-500" />
                  <h3 className="text-lg font-black text-white uppercase tracking-tight">Layered Defense Strategy</h3>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${isIntegrityCheckRunning ? 'bg-blue-500 animate-pulse' : 'bg-emerald-500'}`} />
                    <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Integrity: {isIntegrityCheckRunning ? 'Scanning' : 'Verified'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${modelHealth === 'Optimal' ? 'bg-emerald-500' : modelHealth === 'Degraded' ? 'bg-amber-500' : 'bg-rose-500 animate-pulse'}`} />
                    <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Model: {modelHealth}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">
                <div className="space-y-4">
                  <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                    <h4 className="text-xs font-black text-white uppercase mb-2 flex items-center gap-2">
                      <Fingerprint className="w-3.5 h-3.5 text-blue-400" /> Data Integrity (SHA-256)
                    </h4>
                    <p className="text-[10px] text-slate-500 mb-4 uppercase font-bold tracking-tight">Cryptographic hashing ensures forensic evidence remains untampered.</p>
                    {integrityAlerts.length > 0 ? (
                      <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-[9px] font-black uppercase tracking-widest flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4" /> {integrityAlerts.length} Integrity Violations Detected
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[9px] font-black uppercase tracking-widest flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4" /> All data blocks verified
                      </div>
                    )}
                  </div>

                  <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                    <h4 className="text-xs font-black text-white uppercase mb-2 flex items-center gap-2">
                      <BrainCircuit className="w-3.5 h-3.5 text-purple-400" /> Model Protection (Guardrails)
                    </h4>
                    <p className="text-[10px] text-slate-500 mb-4 uppercase font-bold tracking-tight">Active prompt sanitization and adversarial attack detection.</p>
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Sanitization Engine</span>
                      <span className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">Active</span>
                    </div>
                    <div className="w-full h-1 bg-white/5 rounded-full mt-2 overflow-hidden">
                      <div className="h-full bg-emerald-500 w-[100%]" />
                    </div>
                  </div>

                  <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                    <h4 className="text-xs font-black text-white uppercase mb-2 flex items-center gap-2">
                      <Lock className="w-3.5 h-3.5 text-amber-400" /> Access Control (RBAC)
                    </h4>
                    <p className="text-[10px] text-slate-500 mb-4 uppercase font-bold tracking-tight">Role-based authorization with session integrity verification.</p>
                    <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest">
                      <span className="text-slate-400">Your Clearance</span>
                      <span className="text-amber-500">Level {currentAnalyst?.clearance}</span>
                    </div>
                  </div>

                  <CMEKManager config={cmekConfig} onRotate={handleRotateCMEK} />
                  <VPCManager perimeter={vpcPerimeter} onUpdate={handleUpdateVPCPerimeter} />
                  <IAMManager policies={iamPolicies} onUpdate={handleUpdateIAMPolicy} />
                </div>

                <SecurityLogViewer logs={securityLogs} />
              </div>

              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <Share2 className="w-5 h-5 text-emerald-500" />
                  <h3 className="text-lg font-black text-white uppercase tracking-tight">Data Source Connectors</h3>
                </div>
                <button 
                  onClick={() => setShowCSVUpload(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-black text-[10px] font-black uppercase tracking-widest rounded-xl hover:bg-blue-400 transition-all active:scale-95 shadow-lg shadow-blue-500/20"
                >
                  <Upload className="w-3.5 h-3.5" /> Ingest Forensic CSV
                </button>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {connectors.map((connector, i) => (
                  <div key={i} className="p-4 rounded-2xl bg-white/5 border border-white/5 hover:border-white/10 transition-all group">
                    <div className="flex items-center justify-between mb-3">
                      <div className={`p-2 rounded-xl bg-black/40 border border-white/5 ${connector.color}`}>
                        {React.createElement(getConnectorIcon(connector.icon), { className: "w-4 h-4" })}
                      </div>
                      <div className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full ${connector.status === 'Connected' ? 'bg-emerald-500/10 text-emerald-500' : connector.status === 'Standby' ? 'bg-amber-500/10 text-amber-500' : 'bg-slate-500/10 text-slate-500'}`}>
                        {connector.status}
                      </div>
                    </div>
                    <div className="text-xs font-black text-white uppercase tracking-widest mb-1">{connector.name}</div>
                    <div className="text-[9px] text-slate-500 font-bold uppercase tracking-tighter">{connector.version} // SEC_TUNNEL</div>
                    <button 
                      onClick={() => {
                        setSelectedConnector(connector);
                        setIsConfiguringConnector(true);
                      }}
                      className="mt-4 w-full py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-[8px] font-black uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-all"
                    >
                      Configure
                    </button>
                  </div>
                ))}
              </div>

              <div className="mt-8 p-6 rounded-3xl bg-white/5 border border-white/5 animate-in fade-in slide-in-from-bottom-3 duration-300">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <FileText className="w-4 h-4 text-blue-400 animate-pulse" />
                    <h4 className="text-xs font-black text-white uppercase tracking-wider">Ingested Forensic CSV Streams</h4>
                  </div>
                  <span className="text-[9px] font-black bg-blue-500/15 text-blue-400 px-2.5 py-1 rounded-full uppercase tracking-widest">
                    {csvBatches.length} {csvBatches.length === 1 ? 'Dataset' : 'Datasets'} Active
                  </span>
                </div>
                
                <div className="space-y-3">
                  {csvBatches.length === 0 ? (
                    <div className="flex flex-col items-center justify-center p-8 bg-black/20 border border-white/5 border-dashed rounded-2xl text-center">
                      <FileText className="w-8 h-8 text-slate-600 mb-3 animate-bounce" />
                      <h5 className="text-xs font-black text-slate-400 uppercase tracking-wider mb-1">No Active Forensic CSV Streams Found</h5>
                      <p className="text-[10px] text-slate-500 uppercase font-bold tracking-tight mb-4">Ingest bulk CSV transactions under "Data Ingestion" above to begin stream analysis.</p>
                      <button
                        onClick={() => setShowCSVUpload(true)}
                        className="px-4 py-2 bg-blue-500 text-black text-[9px] font-black uppercase tracking-widest rounded-lg hover:bg-blue-400 transition-all active:scale-95 shadow-lg shadow-blue-500/20"
                      >
                        <Upload className="w-3 h-3 inline mr-1" /> Load CSV File
                      </button>
                    </div>
                  ) : (
                    csvBatches.map((batch) => (
                      <div key={batch.id} className="flex items-center justify-between p-4 bg-black/40 border border-white/5 rounded-2xl hover:border-white/10 transition-all group">
                        <div className="flex items-center gap-4">
                          <div className="p-2.5 rounded-xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
                            <FileText className="w-4 h-4" />
                          </div>
                          <div>
                            <div className="text-xs font-black text-white uppercase tracking-wider">{batch.filename}</div>
                            <div className="flex items-center gap-3 mt-1 text-[9px] text-slate-500 font-bold uppercase tracking-tight">
                              <span>{batch.recordCount} records</span>
                              <span>•</span>
                              <span>Ingested: {new Date(batch.timestamp).toLocaleString()}</span>
                            </div>
                          </div>
                        </div>
                        
                        <button
                          onClick={() => handleRemoveCSVBatch(batch.id, batch.filename, batch.recordCount)}
                          className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-rose-500/20 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 text-[9px] font-black uppercase tracking-widest transition-all scale-95 hover:scale-100"
                          title="Purge transaction data from this CSV"
                        >
                          <X className="w-3 h-3" /> Purge Stream
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </main>
      ) : (
        <main className="max-w-[1600px] mx-auto p-6 flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <ShieldAlert className="w-16 h-16 text-rose-500 mx-auto mb-6 opacity-20" />
            <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-2">Access Restricted</h2>
            <p className="text-xs text-slate-500 uppercase font-bold tracking-widest">Insufficient Clearance for Forensic Configuration</p>
            <button 
              onClick={() => setCurrentView('FORENSICS')}
              className="mt-8 px-6 py-3 bg-white/5 border border-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-white transition-all"
            >
              Return to Forensics
            </button>
          </div>
        </main>
      )}

      {isConfiguringConnector && selectedConnector && (
        <ConnectorConfigModal 
          connector={selectedConnector} 
          onSave={handleUpdateConnector} 
          onClose={() => {
            setIsConfiguringConnector(false);
            setSelectedConnector(null);
          }} 
        />
      )}

      {showUserManagement && (
        <UserManagementModal 
          onClose={() => setShowUserManagement(false)} 
        />
      )}

      {showGroupManagement && (
        <GroupManagementModal 
          onClose={() => setShowGroupManagement(false)} 
        />
      )}

      {showCSVUpload && (
        <CSVUploadModal 
          onUpload={handleCSVUpload}
          onClose={() => setShowCSVUpload(false)}
        />
      )}

      {showDataRetention && (
        <DataRetentionModal 
          currentDays={retentionDays} 
          onSave={handleSaveRetention} 
          onClose={() => setShowDataRetention(false)} 
        />
      )}

      {showAIParameters && (
        <AIParametersModal 
          currentSensitivity={aiSensitivity} 
          currentAuto={autoInterdiction} 
          onSave={handleSaveAIParams} 
          onClose={() => setShowAIParameters(false)} 
        />
      )}

      {isPolicyDesignerOpen && (
        <PolicyDesignerModal 
          onClose={() => setIsPolicyDesignerOpen(false)}
        />
      )}

      {showAddUserModal && (
        <AddUserModal 
          onAdd={handleProvisionAgent} 
          onClose={() => setShowAddUserModal(false)} 
        />
      )}

      
      {isProposeTagOpen && (
        <ProposeTagModal 
          onClose={() => setIsProposeTagOpen(false)}
          onPropose={(tag, justification) => {
            addSecurityLog('TAG_PROPOSAL', 'INFO', `New forensic tag proposed: ${tag}. Justification: ${justification}`);
            addLog(`COMMUNITY INTEL: New tag [${tag}] proposed for consensus.`);
          }}
        />
      )}

      {isSandboxShellOpen && (
        <SandboxShellModal 
          onClose={() => setIsSandboxShellOpen(false)}
        />
      )}

      {showLogoutConfirm && (
        <LogoutConfirmModal 
          onConfirm={handleLogout}
          onCancel={() => setShowLogoutConfirm(false)}
        />
      )}

      <footer className="mt-12 border-t border-white/5 p-8 bg-black/20 text-center">
        <div className="flex flex-col items-center gap-4">
          <div className="flex items-center gap-2 opacity-20">
            <Shield className="w-4 h-4" />
            <div className="w-px h-3 bg-white"></div>
            <Zap className="w-4 h-4" />
          </div>
          <p className="text-[10px] font-black uppercase text-slate-600 tracking-[0.4em]">© 2024 DEFINE A+ AI // ADVANCED FORENSIC UNIT // SYSTEM PROTOCOL v3.0.1</p>
        </div>
      </footer>

      {/* Real-time System Notification Toasts */}
      <RealTimeAlertToast
        alerts={securityAlerts.filter(a => !a.read)}
        onDismiss={handleDismissAlertToast}
        onBlockTx={handleBlockTxFromAlert}
        onInspectTx={handleInspectTxFromAlert}
        soundEnabled={soundEnabled}
        onToggleSound={() => setSoundEnabled(!soundEnabled)}
      />
    </div>
  );
};

export default App;
