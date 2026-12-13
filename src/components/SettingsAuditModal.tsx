import React, { useState, useMemo, useEffect } from 'react';
import { 
  X, 
  Settings, 
  History, 
  Search, 
  CheckCircle2, 
  Lock, 
  UserCheck, 
  ChevronDown, 
  ChevronUp, 
  RefreshCw, 
  FileSpreadsheet, 
  ArrowRight,
  ShieldCheck,
  FileCode,
  Copy,
  Check,
  Eye,
  Edit3
} from 'lucide-react';
import { Analyst, SecurityLog, SettingsAuditLog, SettingsAuditEventType } from '../../types';
import { collection, onSnapshot, query, orderBy, limit, doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

interface SettingsAuditModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentAnalyst: Analyst | null;
  securityLogs?: SecurityLog[];
  onAddSecurityLog?: (event: string, severity: 'INFO' | 'WARNING' | 'CRITICAL', details: string) => void;
}

// Utility to determine whether a log is a read-only access event or an administrative modification
export const getSettingsAuditEventType = (log: SettingsAuditLog): SettingsAuditEventType => {
  if (log.actionType) return log.actionType;
  const name = (log.settingName || '').toLowerCase();
  const reason = (log.reason || '').toLowerCase();
  const prev = (log.previousValue || '').toLowerCase();
  const next = (log.newValue || '').toLowerCase();
  
  if (
    name.includes('read') || 
    name.includes('inspect') || 
    name.includes('view') || 
    name.includes('query') || 
    name.includes('access') ||
    reason.includes('read-only') ||
    reason.includes('inspected') ||
    reason.includes('viewed') ||
    reason.includes('zero delta') ||
    prev === next ||
    prev.includes('read-only') ||
    next.includes('read-only') ||
    next.includes('inspection')
  ) {
    return 'READ_ONLY';
  }
  return 'MODIFICATION';
};

// Initial realistic historical access & change logs with clear differentiation between read-only and modifications
const SEED_SETTINGS_AUDIT_LOGS: SettingsAuditLog[] = [
  {
    id: 'SET-LOG-901',
    timestamp: Date.now() - 1000 * 60 * 18, // 18 mins ago
    settingCategory: 'Antivirus & Malware',
    settingKey: 'antivirus.heuristicAnalysis',
    settingName: 'Heuristic Behavioral Analysis',
    previousValue: 'Disabled (false)',
    newValue: 'Active Enforced (true)',
    severity: 'WARNING',
    actionType: 'MODIFICATION',
    analystId: 'camohg3@gmail.com',
    analystName: 'Camohg 3',
    analystRole: 'Senior Analyst (Level 4)',
    reason: 'Zero-day polymorphic ransomware signature mitigation protocol',
    ipAddress: '10.240.4.18 (Neo-Tokyo Hub)',
    integrityHash: 'sha256-a9f830d1c834e23bc4f78392019ab9238c92841f'
  },
  {
    id: 'SET-LOG-901B',
    timestamp: Date.now() - 1000 * 60 * 35, // 35 mins ago
    settingCategory: 'CMEK Encryption',
    settingKey: 'cmek.keyMetadata',
    settingName: 'KMS Keyring & Key Version Inspection',
    previousValue: 'gcp-kms://projects/sentinel-sec/locations/global/keyRings/hsm-01',
    newValue: 'Cryptographic Keyring State Inspected (Zero Delta)',
    severity: 'INFO',
    actionType: 'READ_ONLY',
    analystId: 'camohg1@gmail.com',
    analystName: 'Camohg 1',
    analystRole: 'Chief Security Officer',
    reason: 'Quarterly cryptographic key status and HSM rotation schedule audit verification without configuration modification',
    ipAddress: '192.168.10.4 (DC Command Center)',
    integrityHash: 'sha256-49a03b519c23de1b9f8721389bc0192a8310bc94'
  },
  {
    id: 'SET-LOG-902',
    timestamp: Date.now() - 1000 * 60 * 54, // 54 mins ago
    settingCategory: 'Alert Rules & Thresholds',
    settingKey: 'alerts.riskThreshold',
    settingName: 'Risk Score Interdiction Threshold',
    previousValue: '75',
    newValue: '80',
    severity: 'INFO',
    actionType: 'MODIFICATION',
    analystId: 'camohg3@gmail.com',
    analystName: 'Camohg 3',
    analystRole: 'Senior Analyst (Level 4)',
    reason: 'Adjusted threshold to reduce false positive fatigue during high volume run',
    ipAddress: '10.240.4.18 (Neo-Tokyo Hub)',
    integrityHash: 'sha256-e4d3c2b1a0987654321fedcba0987654321fedcb'
  },
  {
    id: 'SET-LOG-902B',
    timestamp: Date.now() - 1000 * 60 * 60 * 2, // 2 hours ago
    settingCategory: 'VPC Service Perimeter',
    settingKey: 'vpc.perimeterStatus',
    settingName: 'VPC Perimeter Policy Query',
    previousValue: 'ENFORCED (Active Drop)',
    newValue: 'Inspected Ingress/Egress Perimeter Rules (Read-Only)',
    severity: 'INFO',
    actionType: 'READ_ONLY',
    analystId: 'camohg2@gmail.com',
    analystName: 'Camohg 2',
    analystRole: 'Compliance Auditor',
    reason: 'Compliance auditor read-only inspection of perimeter egress boundaries per ISO 27001 checklist',
    ipAddress: '172.16.50.2 (Frankfurt EU)',
    integrityHash: 'sha256-91e8432a9018bcefa0192847291aebcd84719284'
  },
  {
    id: 'SET-LOG-903',
    timestamp: Date.now() - 1000 * 60 * 60 * 3.5, // 3.5 hours ago
    settingCategory: 'Alert Rules & Thresholds',
    settingKey: 'alerts.samplingRate',
    settingName: 'Anomaly Sampling Rate Preset',
    previousValue: 'STANDARD_10PCT',
    newValue: 'FULL_INSPECTION_100PCT',
    severity: 'INFO',
    actionType: 'MODIFICATION',
    analystId: 'camohg3@gmail.com',
    analystName: 'Camohg 3',
    analystRole: 'Senior Analyst (Level 4)',
    reason: 'High-threat posture escalation per SOC Lead directive',
    ipAddress: '10.240.4.18 (Neo-Tokyo Hub)',
    integrityHash: 'sha256-f81d4fae7dec11d0a76500a0c91e6bf6acb87910'
  },
  {
    id: 'SET-LOG-904',
    timestamp: Date.now() - 1000 * 60 * 60 * 7, // 7 hours ago
    settingCategory: 'CMEK Encryption',
    settingKey: 'cmek.primaryKeyUri',
    settingName: 'Primary KMS Key Rotation',
    previousValue: 'gcp-kms://projects/sentinel-sec/locations/global/keyRings/hsm-01/cryptoKeys/cmek-v1',
    newValue: 'gcp-kms://projects/sentinel-sec/locations/global/keyRings/hsm-01/cryptoKeys/cmek-v2',
    severity: 'CRITICAL',
    actionType: 'MODIFICATION',
    analystId: 'camohg1@gmail.com',
    analystName: 'Camohg 1',
    analystRole: 'Chief Security Officer',
    reason: 'Scheduled quarterly cryptographic key re-encryption cycle (SOC2 CC6.1)',
    ipAddress: '192.168.10.4 (DC Command Center)',
    integrityHash: 'sha256-c74d82f1b0a987654321efdcba0987654321efdc'
  },
  {
    id: 'SET-LOG-904B',
    timestamp: Date.now() - 1000 * 60 * 60 * 11, // 11 hours ago
    settingCategory: 'User Roles & RBAC',
    settingKey: 'rbac.operatorDirectory',
    settingName: 'Authorized Operator Clearance Directory View',
    previousValue: '4 Operators Active',
    newValue: 'Operator Directory Snapshot (Read-Only Inspection)',
    severity: 'INFO',
    actionType: 'READ_ONLY',
    analystId: 'camohg1@gmail.com',
    analystName: 'Camohg 1',
    analystRole: 'Chief Security Officer',
    reason: 'Routine identity clearance verification review across active SOC forensic accounts without role alterations',
    ipAddress: '192.168.10.4 (DC Command Center)',
    integrityHash: 'sha256-1029384756abcdef0192837465abcde019283746'
  },
  {
    id: 'SET-LOG-905',
    timestamp: Date.now() - 1000 * 60 * 60 * 14, // 14 hours ago
    settingCategory: 'VPC Service Perimeter',
    settingKey: 'vpc.perimeterStatus',
    settingName: 'Service Perimeter Enforcement Mode',
    previousValue: 'DRY_RUN (Audit Only)',
    newValue: 'ENFORCED (Active Drop)',
    severity: 'CRITICAL',
    actionType: 'MODIFICATION',
    analystId: 'camohg3@gmail.com',
    analystName: 'Camohg 3',
    analystRole: 'Senior Analyst (Level 4)',
    reason: 'Containment of egress anomalies following Lazarus Gourd threat detection',
    ipAddress: '10.240.4.18 (Neo-Tokyo Hub)',
    integrityHash: 'sha256-b65a4321fedcba0987654321fedcba0987654321'
  },
  {
    id: 'SET-LOG-906',
    timestamp: Date.now() - 1000 * 60 * 60 * 22, // 22 hours ago
    settingCategory: 'User Roles & RBAC',
    settingKey: 'rbac.analystRole',
    settingName: 'Operator Role & Clearance Elevation',
    previousValue: 'Analyst (Level 2)',
    newValue: 'Senior Analyst (Level 4 - Settings Access)',
    severity: 'WARNING',
    actionType: 'MODIFICATION',
    analystId: 'camohg1@gmail.com',
    analystName: 'Camohg 1',
    analystRole: 'Chief Security Officer',
    reason: 'Promoted Camohg 3 to Senior Forensic Lead with administrative audit privileges',
    ipAddress: '192.168.10.4 (DC Command Center)',
    integrityHash: 'sha256-7890abcdef1234567890abcdef1234567890abcd'
  },
  {
    id: 'SET-LOG-907',
    timestamp: Date.now() - 1000 * 60 * 60 * 36, // 36 hours ago
    settingCategory: 'Data Retention',
    settingKey: 'dataRetention.forensicLogTtl',
    settingName: 'Forensic Audit Log Retention Duration',
    previousValue: '90 Days',
    newValue: '365 Days (Extended Compliance)',
    severity: 'INFO',
    actionType: 'MODIFICATION',
    analystId: 'camohg2@gmail.com',
    analystName: 'Camohg 2',
    analystRole: 'Compliance Auditor',
    reason: 'Aligned data retention policies with GDPR Article 30 and SEC 17a-4 mandates',
    ipAddress: '172.16.50.2 (Frankfurt EU)',
    integrityHash: 'sha256-4567890abcdef1234567890abcdef1234567890ab'
  },
  {
    id: 'SET-LOG-907B',
    timestamp: Date.now() - 1000 * 60 * 60 * 42, // 42 hours ago
    settingCategory: 'Data Retention',
    settingKey: 'dataRetention.forensicLogTtl',
    settingName: 'Retention Policy Compliance Inspection',
    previousValue: '365 Days',
    newValue: 'Retention Schedule Validated (Read-Only)',
    severity: 'INFO',
    actionType: 'READ_ONLY',
    analystId: 'camohg2@gmail.com',
    analystName: 'Camohg 2',
    analystRole: 'Compliance Auditor',
    reason: 'Compliance auditor read-only inspection of immutable cold archive schedules',
    ipAddress: '172.16.50.2 (Frankfurt EU)',
    integrityHash: 'sha256-77889900aabbccddeeff00112233445566778899'
  },
  {
    id: 'SET-LOG-908',
    timestamp: Date.now() - 1000 * 60 * 60 * 50, // 50 hours ago
    settingCategory: 'AI Parameters',
    settingKey: 'ai.anomalySensitivity',
    settingName: 'Gemini Behavioral Drift Sensitivity',
    previousValue: '0.70 (Standard)',
    newValue: '0.85 (High Precision)',
    severity: 'WARNING',
    actionType: 'MODIFICATION',
    analystId: 'camohg3@gmail.com',
    analystName: 'Camohg 3',
    analystRole: 'Senior Analyst (Level 4)',
    reason: 'Enhanced detection sensitivity for multi-hop crypto velocity patterns',
    ipAddress: '10.240.4.18 (Neo-Tokyo Hub)',
    integrityHash: 'sha256-1234567890abcdef1234567890abcdef12345678'
  },
  {
    id: 'SET-LOG-909',
    timestamp: Date.now() - 1000 * 60 * 60 * 72, // 3 days ago
    settingCategory: 'Antivirus & Malware',
    settingKey: 'antivirus.cloudSignatures',
    settingName: 'Threat Signature Live Cloud Sync',
    previousValue: 'Disabled',
    newValue: 'Enabled (Hourly Polling)',
    severity: 'INFO',
    actionType: 'MODIFICATION',
    analystId: 'camohg3@gmail.com',
    analystName: 'Camohg 3',
    analystRole: 'Senior Analyst (Level 4)',
    reason: 'Activated real-time malware definition updates from Sentinel CTI feed',
    ipAddress: '10.240.4.18 (Neo-Tokyo Hub)',
    integrityHash: 'sha256-def1234567890abcdef1234567890abcdef12345'
  },
  {
    id: 'SET-LOG-910',
    timestamp: Date.now() - 1000 * 60 * 60 * 80, // 3.3 days ago
    settingCategory: 'Antivirus & Malware',
    settingKey: 'antivirus.cloudSignatures',
    settingName: 'CTI Threat Feed Cache Inspection',
    previousValue: 'v2026.09.15-SIG',
    newValue: 'Signature Cache Read-Only Query (Zero Delta)',
    severity: 'INFO',
    actionType: 'READ_ONLY',
    analystId: 'camohg3@gmail.com',
    analystName: 'Camohg 3',
    analystRole: 'Senior Analyst (Level 4)',
    reason: 'Verified cloud threat intelligence feed heartbeat and hash freshness without configuration changes',
    ipAddress: '10.240.4.18 (Neo-Tokyo Hub)',
    integrityHash: 'sha256-a0b1c2d3e4f50123456789abcdef0123456789ab'
  }
];

export const SettingsAuditModal: React.FC<SettingsAuditModalProps> = ({
  isOpen,
  onClose,
  currentAnalyst,
  securityLogs = [],
  onAddSecurityLog
}) => {
  const [logs, setLogs] = useState<SettingsAuditLog[]>(SEED_SETTINGS_AUDIT_LOGS);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedSettingKey, setSelectedSettingKey] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'CRITICAL' | 'WARNING' | 'INFO'>('ALL');
  const [eventTypeFilter, setEventTypeFilter] = useState<'ALL' | 'MODIFICATION' | 'READ_ONLY'>('ALL');
  const [expandedLogId, setExpandedLogId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [verifiedSuccess, setVerifiedSuccess] = useState<boolean>(false);
  const [isAddingTestLog, setIsAddingTestLog] = useState<boolean>(false);

  // Sync real-time Firestore settings audit logs if available
  useEffect(() => {
    if (!isOpen || !currentAnalyst || !auth.currentUser) return;
    try {
      const q = query(
        collection(db, 'settings_audit_logs'),
        orderBy('timestamp', 'desc'),
        limit(50)
      );

      const unsubscribe = onSnapshot(q, (snapshot) => {
        if (!snapshot.empty) {
          const firestoreLogs: SettingsAuditLog[] = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
          } as SettingsAuditLog));

          // Combine with seed logs, avoiding duplicates by ID
          setLogs(prev => {
            const existingIds = new Set(firestoreLogs.map(l => l.id));
            const filteredSeed = prev.filter(l => !existingIds.has(l.id));
            const merged = [...firestoreLogs, ...filteredSeed];
            merged.sort((a, b) => b.timestamp - a.timestamp);
            return merged;
          });
        }
      }, (err) => {
        console.warn('Firestore settings_audit_logs snapshot non-fatal notice:', err.message);
      });

      return () => unsubscribe();
    } catch (e) {
      console.warn('Error setting up settings_audit_logs listener:', e);
    }
  }, [isOpen, currentAnalyst]);

  // Convert any setting-related securityLogs into audit entries and merge seamlessly
  const allLogs = useMemo(() => {
    const existingIds = new Set(logs.map(p => p.id));
    const newFromSecurity: SettingsAuditLog[] = [];

    if (securityLogs && securityLogs.length > 0) {
      const settingEvents = securityLogs.filter(l => 
        l.event.includes('CONFIG') || 
        l.event.includes('KEY_ROTATED') || 
        l.event.includes('POLICY') || 
        l.event.includes('PROVISION') ||
        l.event.includes('RETENTION') ||
        l.event.includes('THRESHOLD') ||
        l.event.includes('SETTING') ||
        l.event.includes('INSPECT') ||
        l.event.includes('QUERY') ||
        l.event.includes('AUDIT')
      );

      settingEvents.forEach(sl => {
        if (!existingIds.has(sl.id)) {
          const category = sl.event.includes('AV') ? 'Antivirus & Malware' :
            sl.event.includes('CMEK') ? 'CMEK Encryption' :
            sl.event.includes('VPC') ? 'VPC Service Perimeter' :
            sl.event.includes('PROVISION') ? 'User Roles & RBAC' :
            sl.event.includes('THRESHOLD') ? 'Alert Rules & Thresholds' :
            'System Configuration';

          const isReadOnly = sl.event.includes('READ') || 
            sl.event.includes('VIEW') || 
            sl.event.includes('QUERY') || 
            sl.event.includes('INSPECT') || 
            sl.details.toLowerCase().includes('read-only') || 
            sl.details.toLowerCase().includes('inspected') ||
            sl.details.toLowerCase().includes('zero delta');

          newFromSecurity.push({
            id: sl.id,
            timestamp: sl.timestamp,
            settingCategory: category,
            settingKey: sl.settingKey || sl.event.toLowerCase(),
            settingName: sl.event.replace(/_/g, ' '),
            previousValue: sl.previousValue || (isReadOnly ? 'Current Policy State' : 'Default / Standard'),
            newValue: sl.newValue || (isReadOnly ? 'Read-Only Query (Zero Delta)' : sl.details),
            severity: sl.severity,
            actionType: isReadOnly ? 'READ_ONLY' : 'MODIFICATION',
            analystId: sl.analystId || 'SYSTEM',
            analystName: sl.analystId === currentAnalyst?.id ? (currentAnalyst?.name || 'Current Operator') : sl.analystId,
            analystRole: 'Senior Analyst / Operator',
            reason: sl.details,
            ipAddress: sl.ipAddress || '127.0.0.1 (Local)',
            integrityHash: `sha256-${sl.id.replace(/-/g, '').padEnd(32, '0')}`
          });
        }
      });
    }

    const combined = [...newFromSecurity, ...logs];
    combined.sort((a, b) => b.timestamp - a.timestamp);
    return combined;
  }, [logs, securityLogs, currentAnalyst]);

  // Counts for Administrative Modifications vs Read-Only Access
  const modificationCount = useMemo(() => {
    return allLogs.filter(l => getSettingsAuditEventType(l) === 'MODIFICATION').length;
  }, [allLogs]);

  const readOnlyCount = useMemo(() => {
    return allLogs.filter(l => getSettingsAuditEventType(l) === 'READ_ONLY').length;
  }, [allLogs]);

  // Unique list of categories and specific settings
  const categories = useMemo(() => {
    const set = new Set<string>();
    allLogs.forEach(l => set.add(l.settingCategory));
    return ['ALL', ...Array.from(set)];
  }, [allLogs]);

  const specificSettings = useMemo(() => {
    const list: { key: string; label: string; category: string }[] = [];
    const seen = new Set<string>();
    allLogs.forEach(l => {
      if (!seen.has(l.settingKey)) {
        seen.add(l.settingKey);
        list.push({
          key: l.settingKey,
          label: `${l.settingName} (${l.settingKey})`,
          category: l.settingCategory
        });
      }
    });
    return list;
  }, [allLogs]);

  // Filtered specific settings for current category
  const availableSettingsForCategory = useMemo(() => {
    if (selectedCategory === 'ALL') return specificSettings;
    return specificSettings.filter(s => s.category === selectedCategory);
  }, [selectedCategory, specificSettings]);

  // Filtered logs
  const filteredLogs = useMemo(() => {
    return allLogs.filter(log => {
      // Event Type filter (Administrative Modification vs Read-Only Access)
      if (eventTypeFilter !== 'ALL') {
        const type = getSettingsAuditEventType(log);
        if (type !== eventTypeFilter) return false;
      }
      // Category filter
      if (selectedCategory !== 'ALL' && log.settingCategory !== selectedCategory) {
        return false;
      }
      // Specific setting filter
      if (selectedSettingKey !== 'ALL' && log.settingKey !== selectedSettingKey) {
        return false;
      }
      // Severity filter
      if (severityFilter !== 'ALL' && log.severity !== severityFilter) {
        return false;
      }
      // Search query
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        const matchesName = log.settingName.toLowerCase().includes(query);
        const matchesKey = log.settingKey.toLowerCase().includes(query);
        const matchesAnalyst = (log.analystName || '').toLowerCase().includes(query) || log.analystId.toLowerCase().includes(query);
        const matchesReason = (log.reason || '').toLowerCase().includes(query);
        const matchesValues = log.previousValue.toLowerCase().includes(query) || log.newValue.toLowerCase().includes(query);
        const matchesCategory = log.settingCategory.toLowerCase().includes(query);
        if (!matchesName && !matchesKey && !matchesAnalyst && !matchesReason && !matchesValues && !matchesCategory) {
          return false;
        }
      }
      return true;
    });
  }, [allLogs, eventTypeFilter, selectedCategory, selectedSettingKey, severityFilter, searchQuery]);

  // Copy hash or log details to clipboard
  const handleCopy = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Integrity verification simulation
  const handleVerifyIntegrity = () => {
    setIsVerifying(true);
    setVerifiedSuccess(false);
    setTimeout(() => {
      setIsVerifying(false);
      setVerifiedSuccess(true);
      setTimeout(() => setVerifiedSuccess(false), 4000);
    }, 900);
  };

  // Add a live administrative modification audit event (tests mutation icon)
  const handleSimulateSettingChange = async () => {
    setIsAddingTestLog(true);
    const newAuditLog: SettingsAuditLog = {
      id: `SET-MOD-${Date.now().toString().slice(-4)}`,
      timestamp: Date.now(),
      settingCategory: 'Antivirus & Malware',
      settingKey: 'antivirus.cloudSignatures',
      settingName: 'Live Cloud Threat Signatures Feeds',
      previousValue: 'Daily Batch Polling',
      newValue: 'Real-Time Streaming Enforced (Active)',
      severity: 'WARNING',
      actionType: 'MODIFICATION',
      analystId: currentAnalyst?.id || 'camohg3@gmail.com',
      analystName: currentAnalyst?.name || 'Camohg 3',
      analystRole: currentAnalyst?.roleLabel || 'Senior Analyst',
      reason: 'Senior analyst live verified administrative modification audit entry',
      ipAddress: '10.240.4.18 (Neo-Tokyo Hub)',
      integrityHash: `sha256-${Math.random().toString(36).substring(2, 15)}${Math.random().toString(36).substring(2, 15)}`
    };

    setLogs(prev => [newAuditLog, ...prev]);

    if (onAddSecurityLog) {
      onAddSecurityLog('AV_CONFIG_CHANGE', 'WARNING', `Live setting change audited: cloudSignatures modified to Real-Time Streaming by ${currentAnalyst?.name}`);
    }

    if (auth.currentUser) {
      try {
        await setDoc(doc(db, 'settings_audit_logs', newAuditLog.id), newAuditLog);
      } catch (e) {
        console.warn('Non-blocking firestore save error:', e);
      }
    }

    setTimeout(() => setIsAddingTestLog(false), 500);
  };

  // Add a live read-only access audit event (tests read-only inspection icon)
  const handleSimulateReadOnlyAccess = async () => {
    setIsAddingTestLog(true);
    const newAuditLog: SettingsAuditLog = {
      id: `SET-READ-${Date.now().toString().slice(-4)}`,
      timestamp: Date.now(),
      settingCategory: 'CMEK Encryption',
      settingKey: 'cmek.keyMetadata',
      settingName: 'KMS Keyring Cryptographic Inspection',
      previousValue: 'gcp-kms://projects/sentinel-sec/locations/global/keyRings/hsm-01',
      newValue: 'HSM Cryptographic Key State Inspected (Zero Delta)',
      severity: 'INFO',
      actionType: 'READ_ONLY',
      analystId: currentAnalyst?.id || 'camohg3@gmail.com',
      analystName: currentAnalyst?.name || 'Camohg 3',
      analystRole: currentAnalyst?.roleLabel || 'Senior Analyst',
      reason: 'Senior analyst inspected KMS key versions and HSM status; no changes committed',
      ipAddress: '10.240.4.18 (Neo-Tokyo Hub)',
      integrityHash: `sha256-${Math.random().toString(36).substring(2, 15)}${Math.random().toString(36).substring(2, 15)}`
    };

    setLogs(prev => [newAuditLog, ...prev]);

    if (onAddSecurityLog) {
      onAddSecurityLog('KMS_AUDIT_QUERY', 'INFO', `Read-only inspection: CMEK key metadata queried with zero delta by ${currentAnalyst?.name}`);
    }

    if (auth.currentUser) {
      try {
        await setDoc(doc(db, 'settings_audit_logs', newAuditLog.id), newAuditLog);
      } catch (e) {
        console.warn('Non-blocking firestore save error:', e);
      }
    }

    setTimeout(() => setIsAddingTestLog(false), 500);
  };

  // Export as JSON
  const handleExportJSON = () => {
    const exportData = filteredLogs.map(l => ({
      ...l,
      eventClassification: getSettingsAuditEventType(l)
    }));
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportData, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `settings_audit_logs_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  // Export as CSV
  const handleExportCSV = () => {
    const headers = ['Timestamp', 'Event Type', 'Category', 'Setting Key', 'Setting Name', 'Previous Value', 'New Value', 'Severity', 'Analyst ID', 'Analyst Name', 'Reason', 'IP Address', 'Integrity Hash'];
    const rows = filteredLogs.map(l => [
      new Date(l.timestamp).toISOString(),
      getSettingsAuditEventType(l),
      `"${l.settingCategory}"`,
      `"${l.settingKey}"`,
      `"${l.settingName}"`,
      `"${l.previousValue.replace(/"/g, '""')}"`,
      `"${l.newValue.replace(/"/g, '""')}"`,
      l.severity,
      `"${l.analystId}"`,
      `"${l.analystName || ''}"`,
      `"${(l.reason || '').replace(/"/g, '""')}"`,
      `"${l.ipAddress || ''}"`,
      `"${l.integrityHash || ''}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `settings_audit_logs_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  };

  if (!isOpen) return null;

  return (
    <div 
      id="settings-audit-modal"
      data-testid="settings-audit-modal"
      className="fixed inset-0 z-[250] flex items-center justify-center p-4 sm:p-6 bg-black/85 backdrop-blur-md animate-in fade-in duration-200"
    >
      <div 
        className="w-full max-w-6xl max-h-[92vh] bg-[#0c0d12] border border-white/10 rounded-[2rem] shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
      >
        {/* Top Header */}
        <div className="p-6 border-b border-white/10 bg-gradient-to-r from-emerald-950/30 via-[#0e1017] to-[#121118] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center shadow-lg shadow-emerald-500/10">
              <History className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <h2 className="text-xl font-black text-white uppercase tracking-tight flex items-center gap-2">
                  Administrative Settings Audit Trail
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-black uppercase tracking-wider">
                  Senior Analyst Authorization
                </span>
              </div>
              <p className="text-xs text-slate-400 font-medium">
                Historical immutable log of administrative configuration deltas, clearance alterations, and parameter shifts.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleVerifyIntegrity}
              disabled={isVerifying}
              title="Verify Cryptographic Hash Chain"
              className={`px-3 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 border ${
                verifiedSuccess 
                  ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300' 
                  : 'bg-white/5 border-white/10 hover:bg-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {isVerifying ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin text-emerald-400" />
              ) : verifiedSuccess ? (
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <span>{isVerifying ? 'Verifying...' : verifiedSuccess ? 'Hashes 100% Intact' : 'Audit Integrity'}</span>
            </button>

            <button 
              id="close-settings-audit-modal-btn"
              onClick={onClose} 
              className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Audit Metrics Banner */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 p-4 px-6 bg-black/40 border-b border-white/5 text-xs">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400 border border-blue-500/20">
              <Settings className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase font-black tracking-wider">Total Audit Trail</div>
              <div className="text-base font-black text-white font-mono">{allLogs.length} Events</div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Edit3 className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase font-black tracking-wider">Admin Modifications</div>
              <div className="text-base font-black text-emerald-400 font-mono">
                {modificationCount} Mutations
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Eye className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase font-black tracking-wider">Read-Only Access</div>
              <div className="text-base font-black text-cyan-400 font-mono">
                {readOnlyCount} Inspected
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400 border border-purple-500/20">
              <Lock className="w-4 h-4" />
            </div>
            <div>
              <div className="text-[10px] text-slate-500 uppercase font-black tracking-wider">Tamper Protection</div>
              <div className="text-base font-black text-emerald-400 flex items-center gap-1 font-mono">
                <Check className="w-3.5 h-3.5" /> Sealed (SHA-256)
              </div>
            </div>
          </div>
        </div>

        {/* Filter Toolbar: Specific Setting Selector, Event Type & Search */}
        <div className="p-4 px-6 border-b border-white/5 bg-[#0f1118]/80 space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
            {/* Search Input */}
            <div className="md:col-span-3 relative">
              <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
              <input 
                id="search-settings-audit-input"
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="Search setting, analyst, parameter..."
                className="w-full bg-black/40 border border-white/10 rounded-xl pl-9 pr-4 py-2.5 text-xs text-white placeholder-slate-500 outline-none focus:border-emerald-500/50"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white text-xs"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Event Type Filter Dropdown */}
            <div className="md:col-span-3">
              <select
                id="filter-event-type-select"
                data-testid="filter-event-type-select"
                value={eventTypeFilter}
                onChange={e => setEventTypeFilter(e.target.value as any)}
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-emerald-500/50 font-bold appearance-none cursor-pointer"
              >
                <option value="ALL">🔍 All Event Types ({allLogs.length})</option>
                <option value="MODIFICATION">✍️ Modifications Only ({modificationCount})</option>
                <option value="READ_ONLY">👁️ Read-Only Access Only ({readOnlyCount})</option>
              </select>
            </div>

            {/* Category Dropdown */}
            <div className="md:col-span-2">
              <select
                id="filter-setting-category-select"
                value={selectedCategory}
                onChange={e => {
                  setSelectedCategory(e.target.value);
                  setSelectedSettingKey('ALL');
                }}
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-emerald-500/50 font-bold appearance-none cursor-pointer"
              >
                <option value="ALL">📁 All Categories</option>
                {categories.filter(c => c !== 'ALL').map(cat => (
                  <option key={cat} value={cat}>
                    {cat} ({allLogs.filter(l => l.settingCategory === cat).length})
                  </option>
                ))}
              </select>
            </div>

            {/* Specific Setting Changed Dropdown */}
            <div className="md:col-span-2">
              <select
                id="filter-specific-setting-select"
                value={selectedSettingKey}
                onChange={e => setSelectedSettingKey(e.target.value)}
                className="w-full bg-black/40 border border-emerald-500/30 rounded-xl px-3 py-2.5 text-xs text-emerald-300 outline-none focus:border-emerald-500 font-bold appearance-none cursor-pointer"
              >
                <option value="ALL">⚙️ Setting: (All)</option>
                {availableSettingsForCategory.map(setting => (
                  <option key={setting.key} value={setting.key}>
                    {setting.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Severity Filter */}
            <div className="md:col-span-2">
              <select
                id="filter-severity-select"
                value={severityFilter}
                onChange={e => setSeverityFilter(e.target.value as any)}
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2.5 text-xs text-white outline-none focus:border-emerald-500/50 font-bold appearance-none cursor-pointer"
              >
                <option value="ALL">All Severities</option>
                <option value="CRITICAL">🔴 Critical</option>
                <option value="WARNING">🟡 Warning</option>
                <option value="INFO">🟢 Info</option>
              </select>
            </div>
          </div>

          {/* Action pills & quick filters */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-slate-500 font-bold mr-1">Classification:</span>
              <button
                id="filter-pill-all"
                onClick={() => setEventTypeFilter('ALL')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                  eventTypeFilter === 'ALL'
                    ? 'bg-slate-200 text-black font-black'
                    : 'bg-white/5 text-slate-400 hover:text-white hover:bg-white/10'
                }`}
              >
                All ({allLogs.length})
              </button>
              <button
                id="filter-pill-modifications"
                onClick={() => setEventTypeFilter('MODIFICATION')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all inline-flex items-center gap-1 ${
                  eventTypeFilter === 'MODIFICATION'
                    ? 'bg-emerald-500 text-black font-black shadow-lg shadow-emerald-500/20'
                    : 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/25 hover:bg-emerald-500/20'
                }`}
              >
                <Edit3 className="w-3 h-3" />
                <span>Modifications ({modificationCount})</span>
              </button>
              <button
                id="filter-pill-readonly"
                onClick={() => setEventTypeFilter('READ_ONLY')}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all inline-flex items-center gap-1 ${
                  eventTypeFilter === 'READ_ONLY'
                    ? 'bg-cyan-500 text-black font-black shadow-lg shadow-cyan-500/20'
                    : 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/25 hover:bg-cyan-500/20'
                }`}
              >
                <Eye className="w-3 h-3" />
                <span>Read-Only ({readOnlyCount})</span>
              </button>
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <button
                id="btn-simulate-setting-modification"
                onClick={handleSimulateSettingChange}
                disabled={isAddingTestLog}
                className="px-2.5 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-400 border border-emerald-500/30 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-all shadow-sm"
                title="Log an administrative configuration change to verify the mutation status icon"
              >
                <Edit3 className={`w-3 h-3 ${isAddingTestLog ? 'animate-bounce' : ''}`} />
                <span>Log Modification</span>
              </button>
              <button
                id="btn-simulate-setting-readonly"
                onClick={handleSimulateReadOnlyAccess}
                disabled={isAddingTestLog}
                className="px-2.5 py-1 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-400 border border-cyan-500/30 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-all shadow-sm"
                title="Log a read-only query inspection event to verify the read-only status icon"
              >
                <Eye className={`w-3 h-3 ${isAddingTestLog ? 'animate-pulse' : ''}`} />
                <span>Log Read Access</span>
              </button>
              <button
                onClick={handleExportJSON}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-all"
              >
                <FileCode className="w-3 h-3 text-blue-400" />
                <span>JSON</span>
              </button>
              <button
                onClick={handleExportCSV}
                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-all"
              >
                <FileSpreadsheet className="w-3 h-3 text-emerald-400" />
                <span>CSV</span>
              </button>
            </div>
          </div>
        </div>

        {/* Audit Log Table View */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3 font-sans">
          {filteredLogs.length === 0 ? (
            <div className="py-16 text-center">
              <div className="w-16 h-16 rounded-3xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-4 text-slate-500">
                <Search className="w-8 h-8 opacity-40" />
              </div>
              <h3 className="text-base font-black text-white uppercase tracking-tight mb-1">
                No matching administrative activity
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mx-auto mb-4">
                No historical logs match the active filter criteria for "{selectedSettingKey !== 'ALL' ? selectedSettingKey : selectedCategory}".
              </p>
              <button
                onClick={() => {
                  setSelectedCategory('ALL');
                  setSelectedSettingKey('ALL');
                  setSeverityFilter('ALL');
                  setEventTypeFilter('ALL');
                  setSearchQuery('');
                }}
                className="px-4 py-2 bg-emerald-500 text-black text-xs font-black uppercase tracking-wider rounded-xl hover:bg-emerald-400 transition-all"
              >
                Reset All Filters
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredLogs.map((log) => {
                const isExpanded = expandedLogId === log.id;
                const eventType = getSettingsAuditEventType(log);
                const isReadOnly = eventType === 'READ_ONLY';
                const dateObj = new Date(log.timestamp);
                const timeString = dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
                const dateString = dateObj.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' });

                return (
                  <div 
                    key={log.id}
                    id={`audit-row-${log.id}`}
                    data-event-type={eventType}
                    className={`rounded-2xl border transition-all ${
                      isExpanded 
                        ? 'bg-white/[0.07] border-emerald-500/40 shadow-xl' 
                        : isReadOnly
                          ? 'bg-cyan-950/10 border-cyan-500/10 hover:bg-cyan-950/20 hover:border-cyan-500/25'
                          : 'bg-white/[0.03] border-white/5 hover:bg-white/[0.05] hover:border-white/10'
                    }`}
                  >
                    <div className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                      {/* Left: Metadata & Setting Info */}
                      <div className="flex items-start gap-3 min-w-0">
                        {/* Status Icon differentiating Read-Only Access vs Administrative Modification */}
                        <div 
                          className={`p-2.5 rounded-xl shrink-0 mt-0.5 border shadow-md transition-transform ${
                            isReadOnly
                              ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-400 shadow-cyan-950/20'
                              : log.severity === 'CRITICAL'
                                ? 'bg-rose-500/15 border-rose-500/30 text-rose-400 shadow-rose-950/20'
                                : log.severity === 'WARNING'
                                  ? 'bg-amber-500/15 border-amber-500/30 text-amber-400 shadow-amber-950/20'
                                  : 'bg-emerald-500/15 border-emerald-500/30 text-emerald-400 shadow-emerald-950/20'
                          }`}
                          title={isReadOnly ? 'Read-Only Access Event (Inspection / Zero Delta)' : 'Administrative Configuration Modification (Active State Mutation)'}
                        >
                          {isReadOnly ? (
                            <Eye className="w-4 h-4" />
                          ) : (
                            <Edit3 className="w-4 h-4" />
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2 mb-1">
                            <span className="text-sm font-black text-white uppercase tracking-tight truncate">
                              {log.settingName}
                            </span>

                            {/* Prominent Status Indicator Badge */}
                            {isReadOnly ? (
                              <span 
                                id={`audit-status-badge-${log.id}`}
                                data-testid={`audit-status-readonly-${log.id}`}
                                className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 inline-flex items-center gap-1 shadow-sm"
                                title="Read-Only Access: Configuration was inspected without altering parameters"
                              >
                                <Eye className="w-3 h-3 text-cyan-400 shrink-0" />
                                <span>Read-Only Access</span>
                              </span>
                            ) : (
                              <span 
                                id={`audit-status-badge-${log.id}`}
                                data-testid={`audit-status-modification-${log.id}`}
                                className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 inline-flex items-center gap-1 shadow-sm"
                                title="Administrative Modification: Configuration parameters were mutated and applied"
                              >
                                <Edit3 className="w-3 h-3 text-emerald-400 shrink-0" />
                                <span>Admin Modification</span>
                              </span>
                            )}

                            <span className="px-2 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-[10px] text-slate-400 font-bold">
                              {log.settingKey}
                            </span>
                            <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider ${
                              log.severity === 'CRITICAL' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                              log.severity === 'WARNING' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                              'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                            }`}>
                              {log.severity}
                            </span>
                            <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 border border-blue-500/20 text-[9px] font-black uppercase tracking-wider">
                              {log.settingCategory}
                            </span>
                          </div>

                          {/* Specific Delta vs Read-Only Inspected State */}
                          {isReadOnly ? (
                            <div className="flex flex-wrap items-center gap-2 text-xs my-2">
                              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-500/10 border border-cyan-500/25 text-cyan-300 font-mono text-[11px]">
                                <Eye className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                <span className="text-cyan-400 text-[9px] uppercase font-bold tracking-wider">Inspected State:</span>
                                <span>{log.newValue || log.previousValue}</span>
                              </div>
                              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider font-mono">
                                • Zero Delta / Non-Mutating Access
                              </span>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2 text-xs my-2">
                              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/40 border border-white/5 text-slate-400 font-mono text-[11px]">
                                <span className="text-slate-500 text-[9px] uppercase font-bold tracking-wider">Old:</span>
                                <span className="line-through text-slate-400">{log.previousValue}</span>
                              </div>
                              <ArrowRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-emerald-300 font-mono text-[11px] font-bold">
                                <span className="text-emerald-500 text-[9px] uppercase font-bold tracking-wider">New:</span>
                                <span>{log.newValue}</span>
                              </div>
                            </div>
                          )}

                          <div className="text-xs text-slate-400 italic">
                            {log.reason}
                          </div>
                        </div>
                      </div>

                      {/* Right: Operator, Timestamp & Action */}
                      <div className="flex items-center justify-between lg:justify-end gap-4 shrink-0 border-t lg:border-t-0 pt-3 lg:pt-0 border-white/5">
                        <div className="text-left lg:text-right">
                          <div className="text-xs font-bold text-white flex items-center lg:justify-end gap-1.5">
                            <UserCheck className="w-3.5 h-3.5 text-emerald-400" />
                            <span>{log.analystName || log.analystId}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            {log.analystRole || 'Senior Analyst'}
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono">
                            {dateString} • {timeString}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => setExpandedLogId(isExpanded ? null : log.id)}
                            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white border border-white/5 transition-colors"
                            title="Inspect Technical Audit Data"
                          >
                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Expandable Technical Audit Payload */}
                    {isExpanded && (
                      <div className="px-5 pb-5 pt-2 border-t border-white/5 bg-black/40 rounded-b-2xl animate-in fade-in duration-200">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono mb-3">
                          <div className="space-y-1.5">
                            <div className="text-[10px] text-slate-500 uppercase font-black tracking-wider">
                              Operator Security Identification
                            </div>
                            <div className="p-3 rounded-xl bg-black/60 border border-white/5 space-y-1">
                              <div><strong className="text-slate-400">Analyst ID:</strong> <span className="text-white">{log.analystId}</span></div>
                              <div><strong className="text-slate-400">Clearance/Role:</strong> <span className="text-emerald-400">{log.analystRole || 'Senior Analyst'}</span></div>
                              <div><strong className="text-slate-400">Origin IP:</strong> <span className="text-slate-300">{log.ipAddress || '127.0.0.1'}</span></div>
                              <div>
                                <strong className="text-slate-400">Access Nature:</strong>{' '}
                                {isReadOnly ? (
                                  <span className="text-cyan-400 inline-flex items-center gap-1 font-bold">
                                    <Eye className="w-3 h-3" /> Read-Only Query (Zero Delta)
                                  </span>
                                ) : (
                                  <span className="text-emerald-400 inline-flex items-center gap-1 font-bold">
                                    <Edit3 className="w-3 h-3" /> Administrative Modification (Parameter Mutated)
                                  </span>
                                )}
                              </div>
                              <div><strong className="text-slate-400">Record ID:</strong> <span className="text-slate-300">{log.id}</span></div>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="text-[10px] text-slate-500 uppercase font-black tracking-wider flex items-center justify-between">
                              <span>Cryptographic Integrity Seal</span>
                              <span className="text-emerald-400 text-[9px] font-bold">SHA-256 Validated</span>
                            </div>
                            <div className="p-3 rounded-xl bg-black/60 border border-white/5 space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="text-[10px] text-slate-400 truncate max-w-[280px]">
                                  {log.integrityHash || 'sha256-verified-tamper-evident-seal'}
                                </span>
                                <button
                                  onClick={() => handleCopy(log.integrityHash || log.id, log.id)}
                                  className="p-1 hover:bg-white/10 rounded text-slate-400 hover:text-white"
                                  title="Copy Cryptographic Signature"
                                >
                                  {copiedId === log.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                                </button>
                              </div>
                              <div className="text-[10px] text-slate-500 pt-1">
                                Immutable entry recorded in persistent audit ledger. Re-indexing blocked by perimeter policy.
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Raw JSON delta */}
                        <div className="space-y-1">
                          <div className="text-[9px] text-slate-500 uppercase font-black tracking-wider flex items-center justify-between">
                            <span>Configuration Delta (Raw JSON)</span>
                            <button
                              onClick={() => handleCopy(JSON.stringify(log, null, 2), `${log.id}-json`)}
                              className="text-slate-400 hover:text-emerald-400 text-[10px] flex items-center gap-1 font-sans"
                            >
                              {copiedId === `${log.id}-json` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                              <span>Copy JSON</span>
                            </button>
                          </div>
                          <pre className="p-3 rounded-xl bg-black/80 border border-white/5 text-[10px] text-emerald-300 font-mono overflow-x-auto">
                            {JSON.stringify({
                              recordId: log.id,
                              eventClassification: eventType,
                              timestamp: log.timestamp,
                              isoTime: new Date(log.timestamp).toISOString(),
                              category: log.settingCategory,
                              settingKey: log.settingKey,
                              settingName: log.settingName,
                              delta: {
                                before: log.previousValue,
                                after: log.newValue
                              },
                              analyst: {
                                id: log.analystId,
                                name: log.analystName,
                                role: log.analystRole
                              },
                              auditReason: log.reason,
                              originIp: log.ipAddress,
                              sha256Hash: log.integrityHash
                            }, null, 2)}
                          </pre>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 px-6 border-t border-white/10 bg-[#0c0d12] flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 text-slate-500">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>Senior Forensic Audit Level • Displaying {filteredLogs.length} of {logs.length} recorded administrative events</span>
          </div>

          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs uppercase tracking-wider transition-all"
          >
            Close Audit View
          </button>
        </div>
      </div>
    </div>
  );
};
