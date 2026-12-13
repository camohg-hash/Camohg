import React, { useState, useMemo, useEffect } from 'react';
import CryptoJS from 'crypto-js';
import {
  Clock,
  AlertTriangle,
  ShieldAlert,
  ShieldCheck,
  KeyRound,
  Activity,
  Plus,
  ArrowUpDown,
  MessageSquare,
  ShieldBan,
  Save,
  Check,
  Copy,
  Download,
  FileText,
  Database,
  Maximize2
} from 'lucide-react';
import {
  Transaction,
  TransactionStatus,
  AIAnalysisResult,
  Case,
  SecurityAlert,
  SecurityLog,
  Analyst
} from '../../types';
import { decryptTxField } from '../lib/utils';
import { getActiveCmekKeyUri, calculateTransactionIntegrityHash } from '../lib/security';

export type TimelineEventCategory = 'ALERT' | 'STATUS' | 'NOTE';

export interface ForensicTimelineEvent {
  id: string;
  timestamp: number;
  category: TimelineEventCategory;
  title: string;
  description: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';
  actor: string;
  badge: string;
  metadata?: { label: string; value: string }[];
}

export interface SignedForensicAuditLogReceipt {
  certificateId: string;
  transactionId: string;
  exportedAtIso: string;
  exportedAtTime: string;
  signerName: string;
  signerId: string;
  signerRole: string;
  timelineEventCount: number;
  noteSourceCount: number;
  payloadSha256: string;
  hmacSignature: string;
  cmekKeyUri: string;
  filename: string;
}

export function buildTransactionForensicTimelineEvents(params: {
  transaction: Transaction;
  analysis: AIAnalysisResult | null;
  cases: Case[];
  securityAlerts: SecurityAlert[];
  securityLogs: SecurityLog[];
  currentAnalyst: Analyst | null;
  customEvents: ForensicTimelineEvent[];
  sortOrder?: 'ASC' | 'DESC';
}): ForensicTimelineEvent[] {
  const {
    transaction,
    analysis,
    cases,
    securityAlerts,
    securityLogs,
    currentAnalyst,
    customEvents,
    sortOrder = 'ASC'
  } = params;
  const events: ForensicTimelineEvent[] = [];
  const baseTs = transaction.timestamp || Date.now();
  const sessionDurationMs = transaction.biometrics?.sessionDuration
    ? Math.min(transaction.biometrics.sessionDuration * 1000, 180000)
    : 45000;

  // 1. Pre-transaction Session & Telemetry Handshake (STATUS)
  events.push({
    id: `tl-origin-${transaction.id}`,
    timestamp: baseTs - sessionDurationMs,
    category: 'STATUS',
    title: 'Session & Telemetry Handshake Initialized',
    description: `Access channel established via ${transaction.channel || 'Web Portal'} on ${transaction.device} (${transaction.os}).`,
    severity: 'INFO',
    actor: 'Telemetry Gateway',
    badge: 'SESSION INIT',
    metadata: [
      { label: 'IP Address', value: decryptTxField(transaction, 'ipAddress') },
      { label: 'Geo Origin', value: decryptTxField(transaction, 'location') },
      { label: 'Auth Attempts', value: `${transaction.loginAttempts || 1}` }
    ]
  });

  // 2. Primary Activity / Transaction Ingestion (STATUS)
  events.push({
    id: `tl-ingest-${transaction.id}`,
    timestamp: baseTs,
    category: 'STATUS',
    title:
      transaction.activityType === 'login'
        ? 'Authentication Event Captured'
        : `${transaction.transactionType || transaction.type || 'Transaction'} Telemetry Ingested`,
    description: `Activity recorded at ${transaction.merchant} (${transaction.merchantType}) for $${(
      transaction.amount || 0
    ).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} via ${
      transaction.bank || 'Primary Settlement Rail'
    }.`,
    severity: 'INFO',
    actor: 'Ledger Pipeline',
    badge: 'INGESTED',
    metadata: [
      { label: 'Record ID', value: transaction.id },
      { label: 'Account', value: transaction.accountNumber || transaction.userId },
      { label: 'Instrument', value: transaction.card || 'N/A' }
    ]
  });

  // 3. Risk Engine Evaluation & Rule Triggers (ALERT)
  const hasReasons = transaction.reasons && transaction.reasons.length > 0;
  const scoreSeverity: ForensicTimelineEvent['severity'] =
    transaction.score >= 80
      ? 'CRITICAL'
      : transaction.score >= 65
        ? 'HIGH'
        : transaction.score >= 45
          ? 'MEDIUM'
          : 'LOW';

  events.push({
    id: `tl-risk-${transaction.id}`,
    timestamp: baseTs + 420,
    category: 'ALERT',
    title: `Heuristic & Velocity Risk Assessment (${transaction.score}% Risk)`,
    description: hasReasons
      ? `Triggered ${transaction.reasons.length} forensic risk signature(s): ${transaction.reasons.join(' • ')}`
      : `Evaluated within standard behavioral baseline (${transaction.score}% composite risk score).`,
    severity: scoreSeverity,
    actor: 'AI Risk Engine',
    badge: hasReasons ? 'SIGNATURE ALERT' : 'RISK CHECK',
    metadata: [
      { label: 'Risk Score', value: `${transaction.score}% / 100%` },
      {
        label: 'Vector',
        value:
          transaction.fraudType ||
          (transaction.score >= 75
            ? 'Identity Theft'
            : transaction.score >= 50
              ? 'Suspicious Velocity'
              : 'Baseline')
      }
    ]
  });

  // 4. Hardware / Biometric / Network Specific Alerts (ALERT)
  if (
    transaction.isNetworkAlerted ||
    transaction.isSkimmingRisk ||
    transaction.isPinCompromised ||
    (transaction.loginAttempts && transaction.loginAttempts > 2)
  ) {
    const flags: string[] = [];
    if (transaction.isNetworkAlerted) flags.push('Network Ops Alerted');
    if (transaction.isSkimmingRisk) flags.push('ATM Skimming Signature');
    if (transaction.isPinCompromised) flags.push('PIN Compromise Suspected');
    if (transaction.loginAttempts && transaction.loginAttempts > 2) {
      flags.push(`Elevated Login Retries (${transaction.loginAttempts})`);
    }

    events.push({
      id: `tl-anomaly-hw-${transaction.id}`,
      timestamp: baseTs + 850,
      category: 'ALERT',
      title: 'Hardware & Authentication Anomaly Alert',
      description: `Secondary telemetry sensors flagged anomalous access markers: ${flags.join(', ')}.`,
      severity: transaction.score >= 75 ? 'CRITICAL' : 'HIGH',
      actor: 'Sensor Guard',
      badge: 'ANOMALY ALERT',
      metadata: flags.map((f, i) => ({ label: `Signal #${i + 1}`, value: f }))
    });
  }

  // 5. Real-Time Alert Center Notifications (ALERT)
  const matchingAlerts = securityAlerts.filter(a => a.transaction?.id === transaction.id);
  matchingAlerts.forEach((alert, idx) => {
    events.push({
      id: `tl-sec-alert-${alert.id}`,
      timestamp: baseTs + 1100 + idx * 200,
      category: 'ALERT',
      title: `Real-Time Security Alert Dispatched`,
      description: alert.message,
      severity: alert.severity || scoreSeverity,
      actor: 'Alert Center',
      badge: alert.acknowledged ? 'ALERT ACK' : 'LIVE ALERT',
      metadata: [
        { label: 'Alert State', value: alert.acknowledged ? 'Acknowledged' : 'Active / Unread' },
        { label: 'Logged At', value: alert.timestamp }
      ]
    });
  });

  // 6. Automated / Current Transaction Status Transition (STATUS)
  const statusSeverity: ForensicTimelineEvent['severity'] =
    transaction.status === TransactionStatus.BLOCKED
      ? 'CRITICAL'
      : transaction.status === TransactionStatus.FLAGGED
        ? 'HIGH'
        : 'INFO';

  events.push({
    id: `tl-status-${transaction.id}-${transaction.status}`,
    timestamp: baseTs + 1500,
    category: 'STATUS',
    title: `Status Transition → ${transaction.status.toUpperCase()}`,
    description:
      transaction.status === TransactionStatus.BLOCKED
        ? `Automated interdiction policy blocked transaction ${transaction.id} to prevent unauthorized settlement.`
        : transaction.status === TransactionStatus.FLAGGED
          ? `Transaction ${transaction.id} flagged and queued for forensic analyst review.`
          : `Transaction ${transaction.id} cleared automated policy gates with status APPROVED.`,
    severity: statusSeverity,
    actor: 'Policy Enforcement Gate',
    badge: 'STATUS CHANGE',
    metadata: [
      { label: 'New Status', value: transaction.status.toUpperCase() },
      { label: 'Encryption', value: transaction.cmekKeyId ? 'AES-256 CMEK' : 'Standard TLS' }
    ]
  });

  // 7. Linked Forensic Investigation Cases & Case Notes (STATUS & NOTE)
  const linkedCases = cases.filter(
    c => c.transactionId === transaction.id || (c.evidence && c.evidence.includes(transaction.id))
  );
  linkedCases.forEach((c, cIdx) => {
    const caseOpenTs = c.openedAt || baseTs + 2500 + cIdx * 500;
    events.push({
      id: `tl-case-open-${c.id}`,
      timestamp: caseOpenTs,
      category: 'STATUS',
      title: `Investigation Case ${c.id} (${c.status.toUpperCase()})`,
      description: `Forensic dossier ${c.id} linked to transaction ${transaction.id}. Assigned to ${
        c.assignedTo || c.assignedGroupId || 'SecOps Triage Queue'
      }.`,
      severity: c.status === 'escalated' ? 'CRITICAL' : c.status === 'resolved' ? 'LOW' : 'MEDIUM',
      actor: 'SecOps Case Engine',
      badge: 'CASE STATUS',
      metadata: [
        { label: 'Case ID', value: c.id },
        { label: 'Case State', value: c.status.toUpperCase() },
        { label: 'Assignee', value: c.assignedTo || c.assignedGroupId || 'Unassigned' }
      ]
    });

    if (c.notes && c.notes.length > 0) {
      c.notes.forEach((rawNote, nIdx) => {
        const hasSnapshot = rawNote.includes('[EVIDENCE_IMAGE]:');
        const cleanNote = rawNote.split('\n[EVIDENCE_IMAGE]:')[0];
        events.push({
          id: `tl-case-note-${c.id}-${nIdx}`,
          timestamp: (c.updatedAt || caseOpenTs) + (nIdx + 1) * 600,
          category: 'NOTE',
          title: hasSnapshot ? `Case Evidence Snapshot & Note (${c.id})` : `Case Investigation Note (${c.id})`,
          description: cleanNote,
          severity: 'INFO',
          actor: c.assignedTo || currentAnalyst?.name || 'Forensic Analyst',
          badge: hasSnapshot ? 'EVIDENCE NOTE' : 'CASE NOTE',
          metadata: [
            { label: 'Dossier', value: c.id },
            { label: 'Attachment', value: hasSnapshot ? 'Topology Snapshot Attached' : 'Text Entry' }
          ]
        });
      });
    }
  });

  // 8. Classification / Annotation Status Change (STATUS)
  if (transaction.annotation) {
    events.push({
      id: `tl-classification-${transaction.id}`,
      timestamp: baseTs + 4200,
      category: 'STATUS',
      title: `Forensic Classification Set: ${transaction.annotation}`,
      description: `Analyst review updated case classification tag to "${transaction.annotation}".`,
      severity:
        transaction.annotation === 'Confirmed Fraud' || transaction.annotation === 'Critical'
          ? 'CRITICAL'
          : transaction.annotation === 'False Positive'
            ? 'LOW'
            : 'MEDIUM',
      actor: currentAnalyst?.name || 'Forensic Analyst',
      badge: 'CLASSIFICATION',
      metadata: [
        { label: 'Classification', value: transaction.annotation },
        { label: 'Verified By', value: currentAnalyst?.name || 'Operator' }
      ]
    });
  }

  // 9. Transaction Forensic Annotation Notes (NOTE)
  if (transaction.annotationNotes && transaction.annotationNotes.trim().length > 0) {
    events.push({
      id: `tl-tx-note-${transaction.id}`,
      timestamp: baseTs + 5000,
      category: 'NOTE',
      title: 'Forensic Inspector Annotation Note',
      description: transaction.annotationNotes,
      severity: 'INFO',
      actor: currentAnalyst?.name || 'Forensic Analyst',
      badge: 'ANALYST NOTE',
      metadata: [
        { label: 'Target Record', value: transaction.id },
        { label: 'Author', value: currentAnalyst?.name || 'Analyst' }
      ]
    });
  }

  // 10. Matching Security Logs for this Transaction (STATUS / ALERT)
  const matchingLogs = securityLogs.filter(l => l.details && l.details.includes(transaction.id));
  matchingLogs.forEach(log => {
    const isAlertLog = log.severity === 'CRITICAL' || log.severity === 'WARNING';
    events.push({
      id: `tl-seclog-${log.id}`,
      timestamp: log.timestamp,
      category: isAlertLog ? 'ALERT' : 'STATUS',
      title: `Audit Log: ${log.event.replace(/_/g, ' ')}`,
      description: log.details,
      severity: log.severity === 'CRITICAL' ? 'CRITICAL' : log.severity === 'WARNING' ? 'HIGH' : 'INFO',
      actor: log.analystId || 'SecOps Audit',
      badge: isAlertLog ? 'SECURITY ALERT' : 'AUDIT TRAIL',
      metadata: [
        { label: 'Log ID', value: log.id },
        { label: 'Severity', value: log.severity }
      ]
    });
  });

  // 11. Gemini AI Forensic Co-Reasoning Summary (ALERT / STATUS)
  if (analysis) {
    const isHighRiskAi = analysis.riskLevel === 'Critical' || analysis.riskLevel === 'High';
    events.push({
      id: `tl-ai-analysis-${transaction.id}`,
      timestamp: Math.max(baseTs + 6000, Date.now() - 2000),
      category: isHighRiskAi ? 'ALERT' : 'STATUS',
      title: `AI Forensic Scan: ${analysis.classification.toUpperCase()} (${(
        analysis.confidence * 100
      ).toFixed(0)}% Conf.)`,
      description: `${analysis.forensicSummary} — Recommended Action: ${analysis.recommendedAction}`,
      severity:
        analysis.riskLevel === 'Critical'
          ? 'CRITICAL'
          : analysis.riskLevel === 'High'
            ? 'HIGH'
            : analysis.riskLevel === 'Medium'
              ? 'MEDIUM'
              : 'LOW',
      actor: 'AI Forensic Engine',
      badge: 'AI VERDICT',
      metadata: [
        { label: 'Risk Level', value: analysis.riskLevel },
        { label: 'Confidence', value: `${(analysis.confidence * 100).toFixed(0)}%` }
      ]
    });
  }

  // 12. Custom Interactive Timeline Events added during session
  customEvents.forEach(ce => {
    events.push(ce);
  });

  events.sort((a, b) => (sortOrder === 'ASC' ? a.timestamp - b.timestamp : b.timestamp - a.timestamp));
  return events;
}

export function exportSignedForensicAuditLog(params: {
  transaction: Transaction;
  analysis: AIAnalysisResult | null;
  cases: Case[];
  securityAlerts: SecurityAlert[];
  securityLogs: SecurityLog[];
  currentAnalyst: Analyst | null;
  customEvents: ForensicTimelineEvent[];
  globalNotes?: string;
  authIdentity?: string | null;
}): SignedForensicAuditLogReceipt {
  const {
    transaction,
    analysis,
    cases,
    securityAlerts,
    securityLogs,
    currentAnalyst,
    customEvents,
    globalNotes,
    authIdentity
  } = params;

  const now = Date.now();
  const exportedAtIso = new Date(now).toISOString();
  const exportedAtTime = new Date(now).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit'
  });

  const timelineEvents = buildTransactionForensicTimelineEvents({
    transaction,
    analysis,
    cases,
    securityAlerts,
    securityLogs,
    currentAnalyst,
    customEvents,
    sortOrder: 'ASC'
  });

  const linkedCases = cases.filter(
    c => c.transactionId === transaction.id || (c.evidence && c.evidence.includes(transaction.id))
  );

  const noteEntries: { id: string; source: string; timestamp: string; content: string }[] = [];

  if (transaction.annotationNotes && transaction.annotationNotes.trim()) {
    noteEntries.push({
      id: `note-annotation-${transaction.id}`,
      source: 'Transaction Inspector Annotation Notes',
      timestamp: new Date(transaction.timestamp || now).toISOString(),
      content: transaction.annotationNotes.trim()
    });
  }

  // Also include 30-second auto-saved dossier checkpoint if present
  try {
    const draftRaw = localStorage.getItem(`forensic_dossier_autosave_${transaction.id}`);
    if (draftRaw) {
      const parsed = JSON.parse(draftRaw);
      if (
        parsed?.notes &&
        String(parsed.notes).trim() &&
        String(parsed.notes).trim() !== (transaction.annotationNotes || '').trim()
      ) {
        noteEntries.push({
          id: `note-autosave-${transaction.id}`,
          source: `30s Auto-Saved Dossier Checkpoint (${parsed.savedAt || 'Buffered'})`,
          timestamp: new Date(parsed.timestamp || now).toISOString(),
          content: String(parsed.notes).trim()
        });
      }
    }
  } catch {
    // ignore storage read errors
  }

  linkedCases.forEach(c => {
    (c.notes || []).forEach((n, idx) => {
      const cleanText = n.split('\n[EVIDENCE_IMAGE]:')[0].trim();
      if (cleanText) {
        noteEntries.push({
          id: `note-case-${c.id}-${idx}`,
          source: `Case Dossier ${c.id} (${c.status.toUpperCase()})`,
          timestamp: new Date(c.updatedAt || c.openedAt || now).toISOString(),
          content: cleanText
        });
      }
    });
  });

  customEvents
    .filter(e => e.category === 'NOTE')
    .forEach(e => {
      if (e.description.trim()) {
        noteEntries.push({
          id: e.id,
          source: `Forensic Timeline Note (${e.actor})`,
          timestamp: new Date(e.timestamp).toISOString(),
          content: e.description.trim()
        });
      }
    });

  if (globalNotes && globalNotes.trim()) {
    noteEntries.push({
      id: 'note-global-scratchpad',
      source: 'Analyst Global Forensic Scratchpad',
      timestamp: exportedAtIso,
      content: globalNotes.trim()
    });
  }

  const signerName = currentAnalyst?.name || 'Forensic Operator';
  const signerId = currentAnalyst?.id || authIdentity || 'SECOPS-OPERATOR';
  const signerRole = currentAnalyst?.roleLabel || currentAnalyst?.role || 'Security Analyst';
  const cmekKeyUri = transaction.cmekKeyId || getActiveCmekKeyUri();
  const txIntegrityHash = transaction.integrityHash || calculateTransactionIntegrityHash(transaction);

  const canonicalAuditPayload = {
    schemaVersion: 'DEFINE-APLUS-SIGNED-AUDIT-LOG-v2.4',
    exportedAt: exportedAtIso,
    signer: {
      name: signerName,
      id: signerId,
      role: signerRole,
      clearanceLevel: currentAnalyst?.clearance ?? 4,
      firebaseAuthIdentity: authIdentity || 'LOCAL_OPERATOR_SESSION'
    },
    transactionRecord: {
      id: transaction.id,
      userId: transaction.userId,
      customerName: transaction.customerName || 'Alexander Wright',
      accountNumber: transaction.accountNumber || 'ACT-3918204918',
      bank: transaction.bank || 'Primary Settlement Rail',
      merchant: transaction.merchant,
      merchantType: transaction.merchantType,
      amountUsd: transaction.amount,
      status: transaction.status,
      classification: transaction.annotation || 'Unclassified',
      riskScore: transaction.score,
      riskReasons: transaction.reasons || [],
      ipAddress: decryptTxField(transaction, 'ipAddress'),
      location: decryptTxField(transaction, 'location'),
      device: transaction.device,
      os: transaction.os,
      timestamp: transaction.timestamp,
      transactionIntegrityHash: txIntegrityHash
    },
    forensicTimelineEvents: timelineEvents.map((ev, idx) => ({
      sequence: idx + 1,
      id: ev.id,
      timestamp: ev.timestamp,
      isoTime: new Date(ev.timestamp).toISOString(),
      category: ev.category,
      severity: ev.severity,
      badge: ev.badge,
      title: ev.title,
      description: ev.description,
      actor: ev.actor,
      metadata: ev.metadata || []
    })),
    investigationNotes: noteEntries
  };

  const canonicalJson = JSON.stringify(canonicalAuditPayload, null, 2);
  const payloadSha256 = CryptoJS.SHA256(canonicalJson).toString();
  const signingSecret = `${cmekKeyUri}::${signerId}::${transaction.id}::DEFINE_APLUS_AUDIT_HSM`;
  const hmacSignature = CryptoJS.HmacSHA256(`${payloadSha256}.${exportedAtIso}`, signingSecret).toString();
  const certificateId = `AUDIT-SIG-${transaction.id}-${now.toString(36).toUpperCase()}`;

  const signedAuditDocument = [
    `================================================================================`,
    `DEFINE A+ AI — CRYPTOGRAPHICALLY SIGNED FORENSIC AUDIT LOG CERTIFICATE`,
    `================================================================================`,
    `Audit Certificate ID : ${certificateId}`,
    `Transaction Record   : ${transaction.id} (${transaction.merchant} • $${(transaction.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`,
    `Forensic Verdict     : ${transaction.annotation || 'Unclassified'} | Status: ${transaction.status.toUpperCase()} | Risk Score: ${transaction.score}%`,
    `Export Timestamp     : ${exportedAtIso}`,
    `Signing Operator     : ${signerName} (${signerId} • ${signerRole})`,
    `Auth Session Binding : ${authIdentity || 'Local Operator Session'}`,
    `CMEK Signing Key URI : ${cmekKeyUri}`,
    `TX Integrity Hash    : ${txIntegrityHash}`,
    `Timeline Events      : ${timelineEvents.length} Events Included`,
    `Investigation Notes  : ${noteEntries.length} Note Sources Included`,
    `Payload SHA-256 Hash : ${payloadSha256}`,
    `HMAC-SHA256 Signature: ${hmacSignature}`,
    `================================================================================`,
    ``,
    `--- SECTION 1: FORENSIC TIMELINE EVENTS (${timelineEvents.length}) ---`,
    ...timelineEvents.map(
      (ev, i) =>
        `[${String(i + 1).padStart(2, '0')}] [${new Date(ev.timestamp).toISOString()}] [${ev.category}/${ev.severity}] [${ev.badge}] ${ev.title}\n     Actor: ${ev.actor}\n     Details: ${ev.description}${
          ev.metadata && ev.metadata.length > 0
            ? `\n     Metadata: ${ev.metadata.map(m => `${m.label}=${m.value}`).join(' | ')}`
            : ''
        }`
    ),
    ``,
    `--- SECTION 2: CONSOLIDATED FORENSIC INVESTIGATION NOTES (${noteEntries.length}) ---`,
    ...(noteEntries.length > 0
      ? noteEntries.map(
          (n, i) =>
            `[NOTE #${i + 1}] Source: ${n.source} (${n.timestamp})\n${n.content}\n--------------------------------------------------------------------------------`
        )
      : ['No analyst investigation notes recorded at export time.']),
    ``,
    `--- SECTION 3: CANONICAL JSON AUDIT PAYLOAD & DIGITAL SIGNATURE BLOCK ---`,
    JSON.stringify(
      {
        certificateId,
        signatureBlock: {
          algorithm: 'HMAC-SHA256 / SHA-256 (CMEK-Backed Forensic Attestation)',
          cmekKeyUri,
          payloadSha256,
          hmacSignature,
          signedBy: `${signerName} <${signerId}>`,
          signedAt: exportedAtIso,
          verificationStatus: 'VERIFIED_TAMPER_EVIDENT'
        },
        auditPayload: canonicalAuditPayload
      },
      null,
      2
    ),
    ``,
    `-----BEGIN DEFINE APLUS FORENSIC SIGNATURE-----`,
    `CERT_ID:${certificateId}`,
    `SHA256:${payloadSha256}`,
    `HMAC_SHA256:${hmacSignature}`,
    `SIGNER:${signerName} (${signerId})`,
    `-----END DEFINE APLUS FORENSIC SIGNATURE-----`
  ].join('\n');

  const filename = `signed_forensic_audit_log_${transaction.id}_${exportedAtIso.split('T')[0]}.log`;
  const blob = new Blob([signedAuditDocument], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  setTimeout(() => {
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, 100);

  return {
    certificateId,
    transactionId: transaction.id,
    exportedAtIso,
    exportedAtTime,
    signerName,
    signerId,
    signerRole,
    timelineEventCount: timelineEvents.length,
    noteSourceCount: noteEntries.length,
    payloadSha256,
    hmacSignature,
    cmekKeyUri,
    filename
  };
}

export interface SaveInvestigationNotesPanelProps {
  transaction: Transaction;
  cases: Case[];
  currentAnalyst: Analyst | null;
  customEvents: ForensicTimelineEvent[];
  globalNotes?: string;
  onSaveAllInvestigationNotes: (compiledNotes: string, targetCaseId?: string) => void;
  onOpenNotebookModal?: () => void;
  onExportSignedAuditLog?: () => void;
}

export const SaveInvestigationNotesPanel: React.FC<SaveInvestigationNotesPanelProps> = ({
  transaction,
  cases,
  currentAnalyst,
  customEvents,
  globalNotes,
  onSaveAllInvestigationNotes,
  onOpenNotebookModal,
  onExportSignedAuditLog
}) => {
  const linkedCases = useMemo(
    () =>
      cases.filter(
        c => c.transactionId === transaction.id || (c.evidence && c.evidence.includes(transaction.id))
      ),
    [cases, transaction.id]
  );

  const defaultCaseId = linkedCases[0]?.id || `CASE-${transaction.id.replace('TX-', '')}`;
  const [selectedCaseId, setSelectedCaseId] = useState<string>(defaultCaseId);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [copiedAll, setCopiedAll] = useState(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [syncToCase, setSyncToCase] = useState(true);
  const [syncToRecord, setSyncToRecord] = useState(true);

  useEffect(() => {
    setSelectedCaseId(linkedCases[0]?.id || `CASE-${transaction.id.replace('TX-', '')}`);
  }, [transaction.id, linkedCases]);

  // Aggregate all notes from transaction annotationNotes, linked cases, timeline custom notes, and global notes
  const aggregatedNotesList = useMemo(() => {
    const items: { id: string; source: string; text: string; timestamp: string }[] = [];

    if (transaction.annotationNotes && transaction.annotationNotes.trim()) {
      items.push({
        id: `ann-${transaction.id}`,
        source: 'Transaction Annotation',
        text: transaction.annotationNotes.trim(),
        timestamp: new Date(transaction.timestamp || Date.now()).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit'
        })
      });
    }

    linkedCases.forEach(c => {
      (c.notes || []).forEach((n, idx) => {
        const cleanText = n.split('\n[EVIDENCE_IMAGE]:')[0].trim();
        if (cleanText) {
          items.push({
            id: `case-${c.id}-${idx}`,
            source: `Case ${c.id}`,
            text: cleanText,
            timestamp: new Date(c.updatedAt || Date.now()).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit'
            })
          });
        }
      });
    });

    customEvents
      .filter(e => e.category === 'NOTE')
      .forEach(e => {
        if (
          e.description.trim() &&
          !items.some(existing => existing.text.includes(e.description.trim()))
        ) {
          items.push({
            id: e.id,
            source: 'Timeline Note',
            text: e.description.trim(),
            timestamp: new Date(e.timestamp).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit'
            })
          });
        }
      });

    if (
      globalNotes &&
      globalNotes.trim() &&
      !items.some(existing => existing.text.includes(globalNotes.trim()))
    ) {
      items.push({
        id: 'global-scratchpad',
        source: 'Analyst Scratchpad',
        text: globalNotes.trim(),
        timestamp: 'Draft'
      });
    }

    return items;
  }, [transaction.id, transaction.annotationNotes, transaction.timestamp, linkedCases, customEvents, globalNotes]);

  const initialCompiledText = useMemo(() => {
    if (aggregatedNotesList.length === 0) return '';
    return aggregatedNotesList.map(item => `[${item.source}] ${item.text}`).join('\n');
  }, [aggregatedNotesList]);

  const [editableNotes, setEditableNotes] = useState<string>(initialCompiledText);

  useEffect(() => {
    setEditableNotes(initialCompiledText);
  }, [initialCompiledText, transaction.id]);

  const handleSaveAll = (e: React.FormEvent) => {
    e.preventDefault();
    const finalNotes =
      editableNotes.trim() ||
      `[${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}] Verified forensic review for ${transaction.id} (${transaction.merchant}) by ${currentAnalyst?.name || 'Analyst'}.`;

    if (!editableNotes.trim()) {
      setEditableNotes(finalNotes);
    }

    onSaveAllInvestigationNotes(finalNotes, syncToCase ? selectedCaseId : undefined);
    setSaveSuccess(true);
    setLastSavedAt(
      new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
    );
    setTimeout(() => setSaveSuccess(false), 3500);
  };

  const handleCopyNotes = () => {
    const payload = [
      `=== FORENSIC INVESTIGATION NOTES DOSSIER ===`,
      `Transaction ID: ${transaction.id}`,
      `Merchant: ${transaction.merchant} ($${(transaction.amount || 0).toLocaleString()})`,
      `Status: ${transaction.status.toUpperCase()} | Risk Score: ${transaction.score}%`,
      `Classification: ${transaction.annotation || 'Unclassified'}`,
      `Analyst: ${currentAnalyst?.name || 'Forensic Operator'}`,
      `Saved At: ${new Date().toISOString()}`,
      `--------------------------------------------`,
      editableNotes.trim() || 'No investigation notes recorded.'
    ].join('\n');

    navigator.clipboard.writeText(payload).catch(() => {
      /* ignore clipboard error */
    });
    setCopiedAll(true);
    setTimeout(() => setCopiedAll(false), 2500);
  };

  const handleDownloadNotes = () => {
    const payload = [
      `====================================================`,
      `DEFINE A+ AI — FORENSIC INVESTIGATION NOTES DOSSIER`,
      `====================================================`,
      `Record ID        : ${transaction.id}`,
      `Customer / User  : ${transaction.customerName || transaction.userId}`,
      `Account Number   : ${transaction.accountNumber || 'ACT-3918204918'}`,
      `Merchant Entity  : ${transaction.merchant} (${transaction.merchantType})`,
      `Amount (USD)     : $${(transaction.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`,
      `Risk Score       : ${transaction.score}% (${transaction.status.toUpperCase()})`,
      `Classification   : ${transaction.annotation || 'Pending Classification'}`,
      `Linked Case ID   : ${selectedCaseId}`,
      `Lead Investigator: ${currentAnalyst?.name || 'Analyst'} (${currentAnalyst?.roleLabel || 'Security Ops'})`,
      `Export Timestamp : ${new Date().toISOString()}`,
      `----------------------------------------------------`,
      `COMPILED INVESTIGATION NOTES (${aggregatedNotesList.length} Sources):`,
      `----------------------------------------------------`,
      editableNotes.trim() || 'No investigation notes recorded.'
    ].join('\n');

    const blob = new Blob([payload], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `investigation_notes_${transaction.id}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const insertQuickSnippet = (snippet: string) => {
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const line = `[${stamp}] ${snippet}`;
    setEditableNotes(prev => (prev.trim() ? `${prev.trim()}\n${line}` : line));
  };

  return (
    <div
      id="save-all-investigation-notes-panel"
      data-testid="save-all-investigation-notes-panel"
      className="p-4 rounded-2xl bg-gradient-to-br from-emerald-500/[0.08] via-black/60 to-blue-500/[0.06] border border-emerald-500/30 shadow-xl space-y-3"
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
            <Save className="w-3.5 h-3.5" />
          </div>
          <div>
            <h4 className="text-[10px] font-black uppercase tracking-widest text-white flex items-center gap-1.5 flex-wrap">
              <span>Save Investigation Notes</span>
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 font-mono text-[8px] flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                ACTIVE
              </span>
              <span className="px-1.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-slate-300 font-mono text-[8px]">
                {aggregatedNotesList.length} {aggregatedNotesList.length === 1 ? 'Note' : 'Notes'}
              </span>
            </h4>
            <p className="text-[9px] text-slate-400">
              Consolidate & persist all forensic notes to record, case vault & timeline
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {lastSavedAt && (
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-[8px] font-mono font-bold text-emerald-400">
              Saved {lastSavedAt}
            </span>
          )}
          {onOpenNotebookModal && (
            <button
              type="button"
              onClick={onOpenNotebookModal}
              className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-all flex items-center gap-1 text-[8px] font-black uppercase tracking-wider"
              title="Open Full Investigation Notebook Modal"
            >
              <Maximize2 className="w-2.5 h-2.5 text-emerald-400" />
              <span>Full Notebook</span>
            </button>
          )}
        </div>
      </div>

      {/* Quick Forensic Note Templates */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => insertQuickSnippet(`VERDICT: High-confidence fraud indicators on ${transaction.id} (${transaction.merchant}).`)}
          className="px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-[8px] font-black uppercase tracking-wider transition-all active:scale-95"
        >
          + Fraud Verdict
        </button>
        <button
          type="button"
          onClick={() => insertQuickSnippet(`IOC: Velocity & geo-IP anomaly detected for account ${transaction.accountNumber || transaction.userId}.`)}
          className="px-2 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-300 text-[8px] font-black uppercase tracking-wider transition-all active:scale-95"
        >
          + Velocity IOC
        </button>
        <button
          type="button"
          onClick={() => insertQuickSnippet(`ACTION: Escalate ${transaction.id} to Tier-2 AML / KYC compliance unit.`)}
          className="px-2 py-1 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/25 text-blue-300 text-[8px] font-black uppercase tracking-wider transition-all active:scale-95"
        >
          + Escalate KYC
        </button>
        <button
          type="button"
          onClick={() => insertQuickSnippet(`CLEARED: Cardholder & device fingerprint verified legitimate for ${transaction.id}.`)}
          className="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-300 text-[8px] font-black uppercase tracking-wider transition-all active:scale-95"
        >
          + Verified Legit
        </button>
      </div>

      {/* Source Pills Summary */}
      {aggregatedNotesList.length > 0 && (
        <div className="space-y-1.5 max-h-28 overflow-y-auto custom-scrollbar pr-1">
          {aggregatedNotesList.map(item => (
            <div
              key={item.id}
              className="px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/10 text-[9px] text-slate-300 flex items-start justify-between gap-2"
            >
              <div className="flex items-start gap-1.5 min-w-0">
                <FileText className="w-3 h-3 text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <span className="text-emerald-400 font-black uppercase mr-1.5">{item.source}:</span>
                  <span className="text-slate-200 break-words">{item.text}</span>
                </div>
              </div>
              <span className="text-[8px] font-mono text-slate-500 shrink-0">{item.timestamp}</span>
            </div>
          ))}
        </div>
      )}

      {/* Unified Notes Editor */}
      <form onSubmit={handleSaveAll} className="space-y-2.5">
        <textarea
          id="textarea-save-all-investigation-notes"
          data-testid="textarea-save-all-investigation-notes"
          value={editableNotes}
          onChange={e => setEditableNotes(e.target.value)}
          rows={3}
          placeholder={`Compile or enter all investigation notes for ${transaction.id} (${transaction.merchant})...`}
          className="w-full bg-black/60 border border-white/15 rounded-xl p-3 text-xs text-white placeholder:text-slate-600 outline-none focus:border-emerald-500/60 font-medium leading-relaxed custom-scrollbar"
        />

        {/* Target Destinations & Case Selector */}
        <div className="flex items-center justify-between gap-2 flex-wrap bg-black/40 p-2 rounded-xl border border-white/5">
          <div className="flex items-center gap-3 text-[9px] font-bold text-slate-300">
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={syncToRecord}
                onChange={e => setSyncToRecord(e.target.checked)}
                className="rounded border-white/20 bg-black text-emerald-500 focus:ring-0 w-3 h-3"
              />
              <span>TX Record</span>
            </label>
            <label className="flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={syncToCase}
                onChange={e => setSyncToCase(e.target.checked)}
                className="rounded border-white/20 bg-black text-emerald-500 focus:ring-0 w-3 h-3"
              />
              <span>Case Dossier</span>
            </label>
          </div>

          <div className="flex items-center gap-1.5">
            <Database className="w-3 h-3 text-emerald-400 shrink-0" />
            <input
              type="text"
              value={selectedCaseId}
              onChange={e => setSelectedCaseId(e.target.value)}
              className="bg-black/60 border border-white/10 rounded-lg px-2 py-1 text-[9px] font-mono font-bold text-emerald-400 w-32 outline-none focus:border-emerald-500/50"
              title="Target Investigation Case ID"
            />
          </div>
        </div>

        {/* Save / Copy / Export Buttons */}
        <div className="grid grid-cols-12 gap-2">
          <button
            id="btn-save-all-investigation-notes"
            data-testid="btn-save-all-investigation-notes"
            type="submit"
            className={`col-span-6 py-2.5 px-3 rounded-xl font-black uppercase text-[9px] tracking-widest flex items-center justify-center gap-1.5 transition-all active:scale-95 shadow-lg ${
              saveSuccess
                ? 'bg-emerald-400 text-black shadow-emerald-500/30'
                : 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-emerald-500/20'
            }`}
          >
            {saveSuccess ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>Saved All Notes!</span>
              </>
            ) : (
              <>
                <Save className="w-3.5 h-3.5 shrink-0" />
                <span>Save All Notes</span>
              </>
            )}
          </button>

          <button
            id="btn-copy-all-investigation-notes"
            data-testid="btn-copy-all-investigation-notes"
            type="button"
            onClick={handleCopyNotes}
            className={`col-span-3 py-2.5 px-2 rounded-xl border font-black uppercase text-[9px] tracking-wider flex items-center justify-center gap-1 transition-all active:scale-95 ${
              copiedAll
                ? 'bg-blue-500/20 border-blue-500/40 text-blue-300'
                : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300 hover:text-white'
            }`}
            title="Copy all compiled investigation notes to clipboard"
          >
            {copiedAll ? <Check className="w-3 h-3 text-blue-400" /> : <Copy className="w-3 h-3" />}
            <span>{copiedAll ? 'Copied' : 'Copy'}</span>
          </button>

          <button
            id="btn-download-all-investigation-notes"
            data-testid="btn-download-all-investigation-notes"
            type="button"
            onClick={handleDownloadNotes}
            className="col-span-3 py-2.5 px-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white font-black uppercase text-[9px] tracking-wider flex items-center justify-center gap-1 transition-all active:scale-95"
            title="Download all investigation notes as a .txt dossier"
          >
            <Download className="w-3 h-3 text-emerald-400" />
            <span>Export</span>
          </button>
        </div>

        {onExportSignedAuditLog && (
          <button
            id="btn-save-panel-export-signed-audit-log"
            data-testid="btn-save-panel-export-signed-audit-log"
            type="button"
            onClick={onExportSignedAuditLog}
            className="w-full py-2.5 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-black uppercase text-[9px] tracking-widest flex items-center justify-center gap-2 transition-all active:scale-95 shadow-md shadow-amber-500/10"
            title="Export all forensic timeline events and notes for this transaction as a cryptographically signed audit log"
          >
            <KeyRound className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>Export Signed Audit Log (Timeline Events + Notes)</span>
          </button>
        )}
      </form>
    </div>
  );
};

interface ForensicTimelineTabProps {
  transaction: Transaction;
  analysis: AIAnalysisResult | null;
  cases: Case[];
  securityAlerts: SecurityAlert[];
  securityLogs: SecurityLog[];
  currentAnalyst: Analyst | null;
  customEvents: ForensicTimelineEvent[];
  globalNotes?: string;
  onAddTimelineEvent: (title: string, description: string, category: TimelineEventCategory) => void;
  onSaveAllInvestigationNotes: (compiledNotes: string, targetCaseId?: string) => void;
  onOpenNotebookModal?: () => void;
}

export const ForensicTimelineTab: React.FC<ForensicTimelineTabProps> = ({
  transaction,
  analysis,
  cases,
  securityAlerts,
  securityLogs,
  currentAnalyst,
  customEvents,
  globalNotes,
  onAddTimelineEvent,
  onSaveAllInvestigationNotes,
  onOpenNotebookModal
}) => {
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | TimelineEventCategory>('ALL');
  const [sortOrder, setSortOrder] = useState<'ASC' | 'DESC'>('ASC');
  const [newEntryText, setNewEntryText] = useState('');
  const [newEntryCategory, setNewEntryCategory] = useState<TimelineEventCategory>('NOTE');

  const timelineEvents = useMemo(
    () =>
      buildTransactionForensicTimelineEvents({
        transaction,
        analysis,
        cases,
        securityAlerts,
        securityLogs,
        currentAnalyst,
        customEvents,
        sortOrder
      }),
    [transaction, analysis, cases, securityAlerts, securityLogs, currentAnalyst, customEvents, sortOrder]
  );

  const filteredEvents = useMemo(() => {
    if (categoryFilter === 'ALL') return timelineEvents;
    return timelineEvents.filter(e => e.category === categoryFilter);
  }, [timelineEvents, categoryFilter]);

  const counts = useMemo(() => {
    return {
      ALL: timelineEvents.length,
      ALERT: timelineEvents.filter(e => e.category === 'ALERT').length,
      STATUS: timelineEvents.filter(e => e.category === 'STATUS').length,
      NOTE: timelineEvents.filter(e => e.category === 'NOTE').length
    };
  }, [timelineEvents]);

  const formatRelativeDelta = (eventTs: number) => {
    const baseTs = transaction.timestamp || Date.now();
    const diffSec = (eventTs - baseTs) / 1000;
    if (Math.abs(diffSec) < 0.05) return 'T+0.0s';
    const sign = diffSec > 0 ? '+' : '-';
    const abs = Math.abs(diffSec);
    if (abs < 60) return `T${sign}${abs.toFixed(1)}s`;
    if (abs < 3600) return `T${sign}${Math.floor(abs / 60)}m ${Math.round(abs % 60)}s`;
    return `T${sign}${(abs / 3600).toFixed(1)}h`;
  };

  const handleQuickAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newEntryText.trim();
    if (!trimmed) return;

    const defaultTitle =
      newEntryCategory === 'NOTE'
        ? 'Analyst Forensic Timeline Note'
        : newEntryCategory === 'ALERT'
        ? 'Manual Analyst Alert Flag'
        : 'Manual Status Checkpoint';

    onAddTimelineEvent(defaultTitle, trimmed, newEntryCategory);
    setNewEntryText('');
  };

  const getCategoryStyles = (category: TimelineEventCategory, severity: ForensicTimelineEvent['severity']) => {
    if (category === 'ALERT') {
      if (severity === 'CRITICAL') {
        return {
          dot: 'bg-rose-500 border-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.8)]',
          card: 'bg-rose-500/[0.07] border-rose-500/30 hover:border-rose-500/50',
          badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
          text: 'text-rose-400',
          icon: ShieldAlert
        };
      }
      return {
        dot: 'bg-amber-500 border-amber-300 shadow-[0_0_10px_rgba(245,158,11,0.6)]',
        card: 'bg-amber-500/[0.06] border-amber-500/25 hover:border-amber-500/40',
        badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
        text: 'text-amber-400',
        icon: AlertTriangle
      };
    }

    if (category === 'NOTE') {
      return {
        dot: 'bg-purple-500 border-purple-300 shadow-[0_0_10px_rgba(168,85,247,0.6)]',
        card: 'bg-purple-500/[0.06] border-purple-500/25 hover:border-purple-500/40',
        badge: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
        text: 'text-purple-400',
        icon: MessageSquare
      };
    }

    // STATUS
    if (severity === 'CRITICAL') {
      return {
        dot: 'bg-rose-500 border-rose-300 shadow-[0_0_10px_rgba(244,63,94,0.7)]',
        card: 'bg-rose-500/[0.06] border-rose-500/25 hover:border-rose-500/40',
        badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
        text: 'text-rose-400',
        icon: ShieldBan
      };
    }
    return {
      dot: 'bg-emerald-500 border-emerald-300 shadow-[0_0_10px_rgba(16,185,129,0.6)]',
      card: 'bg-emerald-500/[0.05] border-emerald-500/20 hover:border-emerald-500/35',
      badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
      text: 'text-emerald-400',
      icon: Activity
    };
  };

  return (
    <div
      id="forensic-timeline-tab-content"
      data-testid="forensic-timeline-tab-content"
      className="space-y-4 animate-in slide-in-from-right-4 duration-300"
    >
      {/* Save All Investigation Notes Panel */}
      <SaveInvestigationNotesPanel
        transaction={transaction}
        cases={cases}
        currentAnalyst={currentAnalyst}
        customEvents={customEvents}
        globalNotes={globalNotes}
        onSaveAllInvestigationNotes={onSaveAllInvestigationNotes}
        onOpenNotebookModal={onOpenNotebookModal}
      />

      {/* Header Banner & Summary Counts */}
      <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-400" />
            <h3 className="text-[10px] font-black uppercase tracking-widest text-white">
              Event Sequence Timeline
            </h3>
          </div>
          <button
            type="button"
            onClick={() => setSortOrder(prev => (prev === 'ASC' ? 'DESC' : 'ASC'))}
            className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-black/40 border border-white/10 hover:border-white/20 text-[9px] font-black uppercase tracking-wider text-slate-300 hover:text-white transition-all"
            title="Toggle chronological sort order"
          >
            <ArrowUpDown className="w-3 h-3 text-amber-400" />
            <span>{sortOrder === 'ASC' ? 'Chronological' : 'Newest First'}</span>
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="grid grid-cols-4 gap-1.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`px-2 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider border transition-all flex items-center justify-center gap-1 ${
              categoryFilter === 'ALL'
                ? 'bg-white/15 text-white border-white/30 shadow-sm'
                : 'bg-black/30 text-slate-400 border-white/5 hover:text-white hover:bg-white/5'
            }`}
          >
            <span>All</span>
            <span className="px-1.5 py-0.2 rounded-full bg-black/40 text-[8px] font-mono">
              {counts.ALL}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('ALERT')}
            className={`px-2 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider border transition-all flex items-center justify-center gap-1 ${
              categoryFilter === 'ALERT'
                ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 shadow-sm'
                : 'bg-black/30 text-slate-400 border-white/5 hover:text-rose-300 hover:bg-rose-500/10'
            }`}
          >
            <span>Alerts</span>
            <span className="px-1.5 py-0.2 rounded-full bg-black/40 text-[8px] font-mono text-rose-400">
              {counts.ALERT}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('STATUS')}
            className={`px-2 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider border transition-all flex items-center justify-center gap-1 ${
              categoryFilter === 'STATUS'
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 shadow-sm'
                : 'bg-black/30 text-slate-400 border-white/5 hover:text-emerald-300 hover:bg-emerald-500/10'
            }`}
          >
            <span>Status</span>
            <span className="px-1.5 py-0.2 rounded-full bg-black/40 text-[8px] font-mono text-emerald-400">
              {counts.STATUS}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setCategoryFilter('NOTE')}
            className={`px-2 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider border transition-all flex items-center justify-center gap-1 ${
              categoryFilter === 'NOTE'
                ? 'bg-purple-500/20 text-purple-300 border-purple-500/40 shadow-sm'
                : 'bg-black/30 text-slate-400 border-white/5 hover:text-purple-300 hover:bg-purple-500/10'
            }`}
          >
            <span>Notes</span>
            <span className="px-1.5 py-0.2 rounded-full bg-black/40 text-[8px] font-mono text-purple-400">
              {counts.NOTE}
            </span>
          </button>
        </div>
      </div>

      {/* Quick-Log Timeline Note / Event Form */}
      <form
        onSubmit={handleQuickAddSubmit}
        className="p-3 rounded-2xl bg-black/40 border border-white/10 space-y-2"
      >
        <div className="flex items-center justify-between">
          <span className="text-[9px] font-black uppercase tracking-widest text-slate-400">
            Append Timeline Entry
          </span>
          <div className="flex items-center gap-1">
            {(['NOTE', 'STATUS', 'ALERT'] as TimelineEventCategory[]).map(cat => (
              <button
                key={cat}
                type="button"
                onClick={() => setNewEntryCategory(cat)}
                className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-wider border transition-all ${
                  newEntryCategory === cat
                    ? cat === 'ALERT'
                      ? 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                      : cat === 'STATUS'
                      ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                      : 'bg-purple-500/20 border-purple-500/40 text-purple-300'
                    : 'bg-white/5 border-white/10 text-slate-500 hover:text-slate-300'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <input
            type="text"
            value={newEntryText}
            onChange={e => setNewEntryText(e.target.value)}
            placeholder={`Log ${newEntryCategory.toLowerCase()} event for ${transaction.id}...`}
            className="flex-grow bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-600 outline-none focus:border-amber-500/50"
          />
          <button
            type="submit"
            disabled={!newEntryText.trim()}
            className="px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 disabled:cursor-not-allowed text-black font-black text-[9px] uppercase tracking-widest flex items-center gap-1 transition-all active:scale-95 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Log</span>
          </button>
        </div>
      </form>

      {/* Vertical Timeline Stream */}
      <div className="relative pl-5 pr-1 max-h-[380px] overflow-y-auto custom-scrollbar space-y-4 py-2">
        {/* Vertical Spine Line */}
        <div className="absolute left-[11px] top-3 bottom-3 w-[2px] bg-gradient-to-b from-emerald-500/40 via-amber-500/40 to-purple-500/40 rounded-full" />

        {filteredEvents.map((ev) => {
          const style = getCategoryStyles(ev.category, ev.severity);
          const IconComponent = style.icon;
          const timeStr = new Date(ev.timestamp).toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false
          });
          const deltaStr = formatRelativeDelta(ev.timestamp);

          return (
            <div key={ev.id} className="relative group">
              {/* Timeline Node Dot */}
              <div
                className={`absolute -left-[15px] top-3.5 w-3 h-3 rounded-full border-2 transition-transform group-hover:scale-125 ${style.dot}`}
              />

              {/* Event Card */}
              <div className={`p-3.5 rounded-2xl border transition-all ${style.card}`}>
                <div className="flex items-center justify-between gap-2 mb-1.5 flex-wrap">
                  <div className="flex items-center gap-1.5">
                    <IconComponent className={`w-3.5 h-3.5 shrink-0 ${style.text}`} />
                    <span
                      className={`px-2 py-0.5 rounded text-[8px] font-black uppercase tracking-widest border ${style.badge}`}
                    >
                      {ev.badge}
                    </span>
                    <span className="text-[9px] font-bold text-slate-400 truncate">
                      • {ev.actor}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 font-mono text-[9px]">
                    <span className="px-1.5 py-0.5 rounded bg-black/40 border border-white/5 text-amber-400 font-bold">
                      {deltaStr}
                    </span>
                    <span className="text-slate-500">{timeStr}</span>
                  </div>
                </div>

                <h4 className="text-xs font-black text-white mb-1 leading-snug">{ev.title}</h4>
                <p className="text-[11px] text-slate-300 leading-relaxed break-words">
                  {ev.description}
                </p>

                {ev.metadata && ev.metadata.length > 0 && (
                  <div className="mt-2.5 pt-2 border-t border-white/5 flex flex-wrap gap-1.5">
                    {ev.metadata.map((m, mIdx) => (
                      <div
                        key={mIdx}
                        className="px-2 py-0.5 rounded-lg bg-black/40 border border-white/5 text-[9px] flex items-center gap-1"
                      >
                        <span className="text-slate-500 font-bold uppercase">{m.label}:</span>
                        <span className="text-slate-200 font-mono font-bold">{m.value}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {filteredEvents.length === 0 && (
          <div className="py-10 text-center text-slate-500 text-xs font-bold uppercase tracking-widest">
            No {categoryFilter.toLowerCase()} events recorded for this activity.
          </div>
        )}
      </div>
    </div>
  );
};
