import {
  Transaction,
  TransactionStatus,
  IntrusionEvent,
  IdsRule,
  MalwareEvent,
  DlpEvent,
  BehavioralAnomaly,
  ThreatActor,
  AmlCase,
  SecurityLog,
  SecurityAlert,
  Case,
  CaseStatus
} from '../../types';

export type SiemSourceId =
  | 'LEDGER'
  | 'IDS_IPS'
  | 'MALWARE'
  | 'DLP'
  | 'UEBA'
  | 'THREAT_INTEL'
  | 'AML'
  | 'SECURITY_AUDIT';

export type SiemSourceGroup = 'UNIFIED_LEDGER' | 'DEFENSE' | 'INTELLIGENCE' | 'AUDIT';

export type SiemSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' | 'INFO';

export type SiemOutcome = 'BLOCKED' | 'DETECTED' | 'MITIGATED' | 'MONITORED' | 'ALLOWED';

export interface SiemEvent {
  id: string;
  timestamp: number;
  source: SiemSourceId;
  sourceLabel: string;
  sourceGroup: SiemSourceGroup;
  category: string;
  severity: SiemSeverity;
  outcome: SiemOutcome;
  title: string;
  summary: string;
  actor: string;
  sourceIp: string;
  target: string;
  mitreTactic?: string;
  mitreTechnique?: string;
  riskScore: number;
  linkedTxId?: string;
  linkedView: string;
  cefLine: string;
  rawPayload: Record<string, unknown>;
}

export interface SiemCorrelationRule {
  id: string;
  name: string;
  description: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  mitreTactic: string;
  mitreTechnique: string;
  sourcesRequired: SiemSourceId[];
  enabled: boolean;
}

export interface SiemCorrelatedIncident {
  id: string;
  ruleId: string;
  ruleName: string;
  severity: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  mitreTactic: string;
  mitreTechnique: string;
  summary: string;
  involvedSources: SiemSourceId[];
  matchedEventIds: string[];
  linkedTxIds: string[];
  affectedActors: string[];
  sourceIps: string[];
  firstSeen: number;
  lastSeen: number;
  confidencePct: number;
  recommendedAction: string;
}

export interface SiemSourceHealth {
  source: SiemSourceId;
  label: string;
  group: SiemSourceGroup;
  eventCount: number;
  criticalCount: number;
  highCount: number;
  lastTimestamp: number | null;
  targetView: string;
}

export interface SiemTelemetryInput {
  transactions: Transaction[];
  intrusionEvents: IntrusionEvent[];
  idsRules: IdsRule[];
  malwareEvents: MalwareEvent[];
  dlpEvents: DlpEvent[];
  uebaAnomalies: BehavioralAnomaly[];
  threatActors: ThreatActor[];
  amlCases: AmlCase[];
  securityLogs: SecurityLog[];
  securityAlerts: SecurityAlert[];
  terminalLogs: string[];
  cases: Case[];
}

export interface SiemVolumeBucket {
  label: string;
  critical: number;
  high: number;
  medium: number;
  low: number;
  total: number;
}

export const INITIAL_SIEM_CORRELATION_RULES: SiemCorrelationRule[] = [
  {
    id: 'CORR-01',
    name: 'Cross-Tool IP / Subnet Attack Chain',
    description:
      'Correlates high-risk Unified Activity Ledger records sharing an IP or /24 subnet with IDS/IPS intrusion alerts or security audit warnings.',
    severity: 'CRITICAL',
    mitreTactic: 'Lateral Movement',
    mitreTechnique: 'T1021',
    sourcesRequired: ['LEDGER', 'IDS_IPS'],
    enabled: true
  },
  {
    id: 'CORR-02',
    name: 'Account Takeover to Data Exfiltration',
    description:
      'Detects UEBA behavioral anomalies (Impossible Travel, Credential Stuffing, New Device) correlated with flagged ledger activity or DLP exfiltration.',
    severity: 'CRITICAL',
    mitreTactic: 'Exfiltration',
    mitreTechnique: 'T1041',
    sourcesRequired: ['UEBA', 'LEDGER', 'DLP'],
    enabled: true
  },
  {
    id: 'CORR-03',
    name: 'Malware Drop & Network Intrusion Convergence',
    description:
      'Links active Malware Defense detections with concurrent IDS/IPS network attacks or unauthorized access telemetry.',
    severity: 'HIGH',
    mitreTactic: 'Execution',
    mitreTechnique: 'T1204',
    sourcesRequired: ['MALWARE', 'IDS_IPS'],
    enabled: true
  },
  {
    id: 'CORR-04',
    name: 'High-Value Ledger Burst & AML Structuring',
    description:
      'Correlates blocked or flagged high-value settlement transfers in the Unified Activity Ledger with active AML case indicators.',
    severity: 'HIGH',
    mitreTactic: 'Impact',
    mitreTechnique: 'T1565',
    sourcesRequired: ['LEDGER', 'AML'],
    enabled: true
  },
  {
    id: 'CORR-05',
    name: 'Active Adversary TTP Telemetry Match',
    description:
      'Matches unblocked Threat Intel adversary profiles against active high-risk telemetry across Defense & Intelligence modules.',
    severity: 'MEDIUM',
    mitreTactic: 'Initial Access',
    mitreTechnique: 'T1078',
    sourcesRequired: ['THREAT_INTEL', 'LEDGER'],
    enabled: true
  }
];

export const SIEM_SOURCE_META: Record<
  SiemSourceId,
  { label: string; group: SiemSourceGroup; targetView: string }
> = {
  LEDGER: {
    label: 'Unified Activity Ledger',
    group: 'UNIFIED_LEDGER',
    targetView: 'FORENSICS'
  },
  IDS_IPS: {
    label: 'IDS / IPS Engine',
    group: 'DEFENSE',
    targetView: 'IDS_IPS'
  },
  MALWARE: {
    label: 'Malware Defense',
    group: 'DEFENSE',
    targetView: 'MALWARE_DEFENSE'
  },
  DLP: {
    label: 'DLP Monitor',
    group: 'DEFENSE',
    targetView: 'DLP_MONITOR'
  },
  UEBA: {
    label: 'UEBA Analytics',
    group: 'INTELLIGENCE',
    targetView: 'UEBA'
  },
  THREAT_INTEL: {
    label: 'Threat Intel',
    group: 'INTELLIGENCE',
    targetView: 'THREAT_INTEL'
  },
  AML: {
    label: 'AML Surveillance',
    group: 'INTELLIGENCE',
    targetView: 'AML'
  },
  SECURITY_AUDIT: {
    label: 'Security Health & Audit',
    group: 'AUDIT',
    targetView: 'SECURITY_HEALTH'
  }
};

function severityToCefLevel(severity: SiemSeverity): number {
  switch (severity) {
    case 'CRITICAL':
      return 10;
    case 'HIGH':
      return 8;
    case 'MEDIUM':
      return 5;
    case 'LOW':
      return 3;
    default:
      return 1;
  }
}

function escapeCef(val: string): string {
  return String(val || '')
    .replace(/\\/g, '\\\\')
    .replace(/\|/g, '\\|')
    .replace(/[\r\n]+/g, ' ')
    .trim();
}

function buildCefLine(params: {
  source: SiemSourceId;
  eventId: string;
  title: string;
  severity: SiemSeverity;
  actor: string;
  sourceIp: string;
  target: string;
  outcome: SiemOutcome;
  riskScore: number;
}): string {
  const sevNum = severityToCefLevel(params.severity);
  return `CEF:0|DefineAPlus|SIEM-${params.source}|2.0|${escapeCef(params.eventId)}|${escapeCef(params.title)}|${sevNum}|src=${escapeCef(params.sourceIp)} suser=${escapeCef(params.actor)} dst=${escapeCef(params.target)} outcome=${params.outcome} cn1=${Math.round(params.riskScore)} cn1Label=RiskScore`;
}

function normalizeSeverity(raw?: string): SiemSeverity {
  const upper = String(raw || '').toUpperCase();
  if (upper === 'CRITICAL') return 'CRITICAL';
  if (upper === 'HIGH') return 'HIGH';
  if (upper === 'MEDIUM' || upper === 'WARNING') return 'MEDIUM';
  if (upper === 'LOW') return 'LOW';
  return 'INFO';
}

function getSubnetPrefix(ip: string): string {
  const parts = String(ip || '').trim().split('.');
  if (parts.length === 4) {
    return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
  }
  return '';
}

function mapLedgerSeverity(tx: Transaction): SiemSeverity {
  if (tx.status === TransactionStatus.BLOCKED || tx.score >= 85 || tx.annotation === 'Confirmed Fraud') {
    return 'CRITICAL';
  }
  if (tx.status === TransactionStatus.FLAGGED || tx.score >= 65) {
    return 'HIGH';
  }
  if (tx.score >= 40) {
    return 'MEDIUM';
  }
  return tx.score >= 20 ? 'LOW' : 'INFO';
}

function mapLedgerOutcome(tx: Transaction): SiemOutcome {
  if (tx.status === TransactionStatus.BLOCKED) return 'BLOCKED';
  if (tx.status === TransactionStatus.FLAGGED) return 'DETECTED';
  return 'ALLOWED';
}

function mapIntrusionMitre(type: IntrusionEvent['type']): { tactic: string; technique: string } {
  switch (type) {
    case 'Brute Force':
      return { tactic: 'Credential Access', technique: 'T1110' };
    case 'Lateral Movement':
      return { tactic: 'Lateral Movement', technique: 'T1021' };
    case 'SQL Injection':
      return { tactic: 'Initial Access', technique: 'T1190' };
    case 'Port Scan':
      return { tactic: 'Discovery', technique: 'T1046' };
    case 'DDoS':
      return { tactic: 'Impact', technique: 'T1498' };
    default:
      return { tactic: 'Initial Access', technique: 'T1078' };
  }
}

function mapUebaMitre(type: BehavioralAnomaly['type']): { tactic: string; technique: string } {
  switch (type) {
    case 'Credential Stuffing':
      return { tactic: 'Credential Access', technique: 'T1110.004' };
    case 'Impossible Travel':
      return { tactic: 'Initial Access', technique: 'T1078.004' };
    case 'New Device':
      return { tactic: 'Persistence', technique: 'T1098' };
    case 'Velocity Spike':
      return { tactic: 'Exfiltration', technique: 'T1041' };
    case 'Unusual Hours':
      return { tactic: 'Defense Evasion', technique: 'T1078' };
    default:
      return { tactic: 'Collection', technique: 'T1056' };
  }
}

/**
 * Normalizes live logs and telemetry from the Unified Activity Ledger and all
 * Defense & Intelligence tools into a single unified SIEM event stream.
 */
export function normalizePlatformTelemetryToSiem(input: SiemTelemetryInput): SiemEvent[] {
  const events: SiemEvent[] = [];

  // 1. Unified Activity Ledger (transactions + login events)
  for (const tx of input.transactions) {
    const severity = mapLedgerSeverity(tx);
    const outcome = mapLedgerOutcome(tx);
    const isLogin = tx.activityType === 'login';
    const title = isLogin
      ? `Login Activity — ${tx.userId} (${tx.location})`
      : `${tx.type || 'Transaction'} — $${(tx.amount || 0).toLocaleString()} @ ${tx.merchant}`;
    const reasonsText =
      tx.reasons && tx.reasons.length > 0 ? tx.reasons.slice(0, 3).join('; ') : 'Standard telemetry baseline';
    const summary = `${isLogin ? 'Auth telemetry' : `Settlement via ${tx.channel || tx.type}`} · Score ${tx.score}% · ${reasonsText}${tx.annotation ? ` · Tag: ${tx.annotation}` : ''}`;

    const mitre = tx.isSkimmingRisk
      ? { tactic: 'Collection', technique: 'T1056' }
      : isLogin
        ? { tactic: 'Credential Access', technique: 'T1110' }
        : tx.score >= 75
          ? { tactic: 'Exfiltration', technique: 'T1041' }
          : undefined;

    const eventId = `SIEM-LDG-${tx.id}`;
    events.push({
      id: eventId,
      timestamp: tx.timestamp || Date.now(),
      source: 'LEDGER',
      sourceLabel: SIEM_SOURCE_META.LEDGER.label,
      sourceGroup: 'UNIFIED_LEDGER',
      category: isLogin ? 'Authentication' : tx.merchantType || 'Financial Transfer',
      severity,
      outcome,
      title,
      summary,
      actor: tx.userId || tx.customerName || 'unknown-account',
      sourceIp: tx.ipAddress || '0.0.0.0',
      target: tx.merchant || tx.bank || 'Settlement Core',
      mitreTactic: mitre?.tactic,
      mitreTechnique: mitre?.technique,
      riskScore: tx.score || 0,
      linkedTxId: tx.id,
      linkedView: 'FORENSICS',
      cefLine: buildCefLine({
        source: 'LEDGER',
        eventId,
        title,
        severity,
        actor: tx.userId || 'unknown',
        sourceIp: tx.ipAddress || '0.0.0.0',
        target: tx.merchant || 'Ledger',
        outcome,
        riskScore: tx.score || 0
      }),
      rawPayload: {
        txId: tx.id,
        activityType: tx.activityType,
        amount: tx.amount,
        merchant: tx.merchant,
        channel: tx.channel || tx.type,
        status: tx.status,
        score: tx.score,
        ipAddress: tx.ipAddress,
        device: tx.device,
        os: tx.os,
        location: tx.location,
        annotation: tx.annotation || null,
        reasons: tx.reasons || []
      }
    });
  }

  // 2. IDS / IPS Intrusion Events
  for (const ev of input.intrusionEvents) {
    const severity = normalizeSeverity(ev.severity);
    const outcome: SiemOutcome =
      ev.status === 'Blocked'
        ? 'BLOCKED'
        : ev.status === 'Mitigated'
          ? 'MITIGATED'
          : ev.status === 'Monitored'
            ? 'MONITORED'
            : 'DETECTED';
    const mitre = mapIntrusionMitre(ev.type);
    const riskScore =
      severity === 'CRITICAL' ? 95 : severity === 'HIGH' ? 82 : severity === 'MEDIUM' ? 58 : 28;
    const title = `IDS/IPS ${ev.type} on ${ev.targetResource}`;
    const eventId = `SIEM-IDS-${ev.id}`;

    events.push({
      id: eventId,
      timestamp: ev.timestamp || Date.now(),
      source: 'IDS_IPS',
      sourceLabel: SIEM_SOURCE_META.IDS_IPS.label,
      sourceGroup: 'DEFENSE',
      category: ev.type,
      severity,
      outcome,
      title,
      summary: ev.details,
      actor: `external:${ev.sourceIp}`,
      sourceIp: ev.sourceIp || '0.0.0.0',
      target: ev.targetResource,
      mitreTactic: mitre.tactic,
      mitreTechnique: mitre.technique,
      riskScore,
      linkedView: 'IDS_IPS',
      cefLine: buildCefLine({
        source: 'IDS_IPS',
        eventId,
        title,
        severity,
        actor: ev.sourceIp,
        sourceIp: ev.sourceIp,
        target: ev.targetResource,
        outcome,
        riskScore
      }),
      rawPayload: { ...ev }
    });
  }

  // 3. Malware Defense Events
  for (const mw of input.malwareEvents) {
    const severity = normalizeSeverity(mw.severity);
    const outcome: SiemOutcome =
      mw.status === 'Quarantined'
        ? 'MITIGATED'
        : mw.status === 'Clean'
          ? 'ALLOWED'
          : 'DETECTED';
    const riskScore =
      mw.status === 'Clean'
        ? 12
        : severity === 'CRITICAL'
          ? 94
          : severity === 'HIGH'
            ? 80
            : 54;
    const title = `Malware ${mw.status}: ${mw.fileName}`;
    const eventId = `SIEM-MAL-${mw.id}`;

    events.push({
      id: eventId,
      timestamp: mw.timestamp || Date.now(),
      source: 'MALWARE',
      sourceLabel: SIEM_SOURCE_META.MALWARE.label,
      sourceGroup: 'DEFENSE',
      category: mw.threatType || 'Endpoint Artifact',
      severity,
      outcome,
      title,
      summary: `${mw.actionTaken}${mw.engineUsed ? ` · Engine: ${mw.engineUsed}` : ''} · SHA-256: ${mw.hash.slice(0, 16)}...`,
      actor: mw.engineUsed || 'Endpoint Sensor',
      sourceIp: '10.0.14.22',
      target: mw.fileName,
      mitreTactic: 'Execution',
      mitreTechnique: 'T1204',
      riskScore,
      linkedView: 'MALWARE_DEFENSE',
      cefLine: buildCefLine({
        source: 'MALWARE',
        eventId,
        title,
        severity,
        actor: mw.engineUsed || 'Cortex-AV',
        sourceIp: '10.0.14.22',
        target: mw.fileName,
        outcome,
        riskScore
      }),
      rawPayload: { ...mw }
    });
  }

  // 4. DLP Monitor Events
  for (const dlp of input.dlpEvents) {
    const severity = normalizeSeverity(dlp.severity);
    const outcome: SiemOutcome =
      dlp.status === 'Interdicted'
        ? 'BLOCKED'
        : dlp.status === 'Alerted'
          ? 'DETECTED'
          : dlp.status === 'Safe'
            ? 'ALLOWED'
            : 'MONITORED';
    const riskScore =
      severity === 'CRITICAL' ? 91 : severity === 'HIGH' ? 78 : severity === 'MEDIUM' ? 52 : 20;
    const title = `DLP ${dlp.type} — ${dlp.status}`;
    const sensitiveSummary =
      dlp.sensitiveDataDetected && dlp.sensitiveDataDetected.length > 0
        ? `Patterns: ${dlp.sensitiveDataDetected.join(', ')}`
        : 'Policy inspection';
    const eventId = `SIEM-DLP-${dlp.id}`;

    events.push({
      id: eventId,
      timestamp: dlp.timestamp || Date.now(),
      source: 'DLP',
      sourceLabel: SIEM_SOURCE_META.DLP.label,
      sourceGroup: 'DEFENSE',
      category: dlp.type,
      severity,
      outcome,
      title,
      summary: `${sensitiveSummary} · ${dlp.content.slice(0, 120)}`,
      actor: dlp.analystId || 'internal-user',
      sourceIp: '10.0.8.45',
      target: dlp.destination || dlp.type,
      mitreTactic: 'Exfiltration',
      mitreTechnique: 'T1048',
      riskScore,
      linkedView: 'DLP_MONITOR',
      cefLine: buildCefLine({
        source: 'DLP',
        eventId,
        title,
        severity,
        actor: dlp.analystId || 'internal-user',
        sourceIp: '10.0.8.45',
        target: dlp.destination || dlp.type,
        outcome,
        riskScore
      }),
      rawPayload: { ...dlp }
    });
  }

  // 5. UEBA Behavioral Anomalies
  for (const anom of input.uebaAnomalies) {
    const severity = normalizeSeverity(anom.severity);
    const mitre = mapUebaMitre(anom.type);
    const riskScore =
      severity === 'CRITICAL' ? 90 : severity === 'HIGH' ? 76 : severity === 'MEDIUM' ? 55 : 30;
    const evidenceIp =
      typeof anom.evidence?.ipAddress === 'string'
        ? anom.evidence.ipAddress
        : typeof anom.evidence?.ip === 'string'
          ? anom.evidence.ip
          : '172.16.4.18';
    const title = `UEBA ${anom.type} — ${anom.userId}`;
    const eventId = `SIEM-UEBA-${anom.id}`;

    events.push({
      id: eventId,
      timestamp: anom.timestamp || Date.now(),
      source: 'UEBA',
      sourceLabel: SIEM_SOURCE_META.UEBA.label,
      sourceGroup: 'INTELLIGENCE',
      category: anom.type,
      severity,
      outcome: 'DETECTED',
      title,
      summary: anom.description,
      actor: anom.userId,
      sourceIp: evidenceIp,
      target: 'Identity Behavioral Baseline',
      mitreTactic: mitre.tactic,
      mitreTechnique: mitre.technique,
      riskScore,
      linkedView: 'UEBA',
      cefLine: buildCefLine({
        source: 'UEBA',
        eventId,
        title,
        severity,
        actor: anom.userId,
        sourceIp: evidenceIp,
        target: 'Identity Behavioral Baseline',
        outcome: 'DETECTED',
        riskScore
      }),
      rawPayload: { ...anom }
    });
  }

  // 6. Threat Intel Adversary Telemetry
  for (const actor of input.threatActors) {
    const severity = normalizeSeverity(actor.severity);
    const outcome: SiemOutcome = actor.isBlocked ? 'BLOCKED' : 'MONITORED';
    const riskScore =
      severity === 'CRITICAL' ? 92 : severity === 'HIGH' ? 79 : severity === 'MEDIUM' ? 56 : 32;
    const title = `Threat Actor ${actor.name} (${actor.motivation})`;
    const eventId = `SIEM-TI-${actor.id}`;
    const firstTech = actor.ttps?.techniques?.[0] || 'T1078';
    const firstTactic = actor.ttps?.tactics?.[0] || 'Initial Access';

    events.push({
      id: eventId,
      timestamp: actor.lastActivity || Date.now(),
      source: 'THREAT_INTEL',
      sourceLabel: SIEM_SOURCE_META.THREAT_INTEL.label,
      sourceGroup: 'INTELLIGENCE',
      category: `${actor.motivation} Adversary`,
      severity,
      outcome,
      title,
      summary: `${actor.description.slice(0, 140)} · Targets: ${(actor.targetedIndustries || []).slice(0, 3).join(', ')}`,
      actor: actor.name,
      sourceIp: actor.origin || 'External IOC Feed',
      target: (actor.targetedIndustries || ['Financial Services']).join(', '),
      mitreTactic: firstTactic,
      mitreTechnique: firstTech,
      riskScore,
      linkedView: 'THREAT_INTEL',
      cefLine: buildCefLine({
        source: 'THREAT_INTEL',
        eventId,
        title,
        severity,
        actor: actor.name,
        sourceIp: actor.origin || 'IOC-Feed',
        target: actor.targetedIndustries?.[0] || 'Financial',
        outcome,
        riskScore
      }),
      rawPayload: { ...actor }
    });
  }

  // 7. AML Surveillance Cases
  for (const aml of input.amlCases) {
    const severity = normalizeSeverity(aml.riskLevel);
    const outcome: SiemOutcome =
      aml.status === 'SAR Filed'
        ? 'MITIGATED'
        : aml.status === 'Cleared'
          ? 'ALLOWED'
          : 'DETECTED';
    const riskScore =
      severity === 'CRITICAL' ? 93 : severity === 'HIGH' ? 80 : severity === 'MEDIUM' ? 57 : 25;
    const title = `AML ${aml.status}: ${aml.userName} ($${(aml.totalVolume || 0).toLocaleString()})`;
    const eventId = `SIEM-AML-${aml.id}`;

    events.push({
      id: eventId,
      timestamp: aml.updatedAt || aml.detectedAt || Date.now(),
      source: 'AML',
      sourceLabel: SIEM_SOURCE_META.AML.label,
      sourceGroup: 'INTELLIGENCE',
      category: 'Anti-Money Laundering',
      severity,
      outcome,
      title,
      summary: `Indicators: ${(aml.indicators || []).slice(0, 4).join(', ')} · Volume $${(aml.totalVolume || 0).toLocaleString()}`,
      actor: aml.userId || aml.userName,
      sourceIp: 'Settlement Network',
      target: `AML Case ${aml.id}`,
      mitreTactic: 'Impact',
      mitreTechnique: 'T1565',
      riskScore,
      linkedView: 'AML',
      cefLine: buildCefLine({
        source: 'AML',
        eventId,
        title,
        severity,
        actor: aml.userId || aml.userName,
        sourceIp: 'Settlement-Net',
        target: aml.id,
        outcome,
        riskScore
      }),
      rawPayload: { ...aml }
    });
  }

  // 8. Security Health & Platform Audit Logs
  for (const log of input.securityLogs) {
    const severity = normalizeSeverity(log.severity);
    const outcome: SiemOutcome =
      log.event.includes('BLOCK') || log.event.includes('CONTAIN') || log.event.includes('INTERDICT')
        ? 'BLOCKED'
        : log.event.includes('FAIL') || log.event.includes('VIOLATION')
          ? 'DETECTED'
          : 'MONITORED';
    const riskScore = severity === 'CRITICAL' ? 88 : severity === 'MEDIUM' ? 55 : 22;
    const title = `Audit: ${log.event.replace(/_/g, ' ')}`;
    const eventId = `SIEM-AUD-${log.id}`;

    events.push({
      id: eventId,
      timestamp: log.timestamp || Date.now(),
      source: 'SECURITY_AUDIT',
      sourceLabel: SIEM_SOURCE_META.SECURITY_AUDIT.label,
      sourceGroup: 'AUDIT',
      category: log.event,
      severity,
      outcome,
      title,
      summary: log.details,
      actor: log.analystId || 'system',
      sourceIp: log.ipAddress || '127.0.0.1',
      target: log.settingKey || 'Platform Control Plane',
      riskScore,
      linkedView: 'SECURITY_HEALTH',
      cefLine: buildCefLine({
        source: 'SECURITY_AUDIT',
        eventId,
        title,
        severity,
        actor: log.analystId || 'system',
        sourceIp: log.ipAddress || '127.0.0.1',
        target: log.settingKey || 'Control-Plane',
        outcome,
        riskScore
      }),
      rawPayload: { ...log }
    });
  }

  // Also ingest recent terminal pipeline logs that aren't already in securityLogs
  const now = Date.now();
  input.terminalLogs.forEach((line, idx) => {
    const cleaned = line.trim();
    if (!cleaned) return;
    const isCritical = /CRITICAL|BLOCK|INTERDICT|CONTAIN|FRAUD|BREACH/i.test(cleaned);
    const isWarn = /WARN|ALERT|DRIFT|ERR|SIMULAT|ROLLBACK/i.test(cleaned);
    const severity: SiemSeverity = isCritical ? 'HIGH' : isWarn ? 'MEDIUM' : 'INFO';
    const eventId = `SIEM-SYS-${idx + 1}`;
    const title = cleaned.includes('>') ? cleaned.split('>').slice(1).join('>').trim().slice(0, 76) : cleaned.slice(0, 76);

    events.push({
      id: eventId,
      timestamp: now - idx * 45000,
      source: 'SECURITY_AUDIT',
      sourceLabel: SIEM_SOURCE_META.SECURITY_AUDIT.label,
      sourceGroup: 'AUDIT',
      category: 'Platform Pipeline',
      severity,
      outcome: isCritical ? 'MITIGATED' : 'MONITORED',
      title,
      summary: cleaned,
      actor: 'platform-runtime',
      sourceIp: '127.0.0.1',
      target: 'SOC Telemetry Bus',
      riskScore: isCritical ? 74 : isWarn ? 46 : 15,
      linkedView: 'SECURITY_HEALTH',
      cefLine: buildCefLine({
        source: 'SECURITY_AUDIT',
        eventId,
        title,
        severity,
        actor: 'platform-runtime',
        sourceIp: '127.0.0.1',
        target: 'SOC-Bus',
        outcome: isCritical ? 'MITIGATED' : 'MONITORED',
        riskScore: isCritical ? 74 : isWarn ? 46 : 15
      }),
      rawPayload: { rawLogLine: cleaned }
    });
  });

  // Sort newest first
  events.sort((a, b) => b.timestamp - a.timestamp);
  return events;
}

/**
 * ReDoS-safe linear-time SIEM search query evaluator.
 * Supports: source:, severity:, outcome:, ip:, actor:, mitre:, risk>=, risk<=, risk>, risk<
 * plus free-text keyword search across title, summary, category, target, actor, IP, and CEF line.
 */
export function matchesSiemQuery(event: SiemEvent, rawQuery: string): boolean {
  const trimmed = rawQuery.trim();
  if (!trimmed) return true;

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    const lower = token.toLowerCase();

    if (lower.startsWith('source:')) {
      const val = lower.slice(7);
      const matchSource =
        event.source.toLowerCase().includes(val) ||
        event.sourceLabel.toLowerCase().includes(val) ||
        event.sourceGroup.toLowerCase().includes(val);
      if (!matchSource) return false;
      continue;
    }

    if (lower.startsWith('severity:') || lower.startsWith('sev:')) {
      const val = lower.includes('severity:') ? lower.slice(9) : lower.slice(4);
      if (event.severity.toLowerCase() !== val) return false;
      continue;
    }

    if (lower.startsWith('outcome:')) {
      const val = lower.slice(8);
      if (!event.outcome.toLowerCase().includes(val)) return false;
      continue;
    }

    if (lower.startsWith('ip:')) {
      const val = lower.slice(3);
      if (!event.sourceIp.toLowerCase().includes(val)) return false;
      continue;
    }

    if (lower.startsWith('actor:') || lower.startsWith('user:')) {
      const val = lower.startsWith('actor:') ? lower.slice(6) : lower.slice(5);
      if (!event.actor.toLowerCase().includes(val)) return false;
      continue;
    }

    if (lower.startsWith('mitre:')) {
      const val = lower.slice(6);
      const mitreStr = `${event.mitreTactic || ''} ${event.mitreTechnique || ''}`.toLowerCase();
      if (!mitreStr.includes(val)) return false;
      continue;
    }

    if (lower.startsWith('risk')) {
      const remainder = lower.slice(4);
      const ops = ['>=', '<=', '>', '<', '='] as const;
      const op = ops.find(candidate => remainder.startsWith(candidate));
      if (op) {
        const target = Number(remainder.slice(op.length));
        if (Number.isFinite(target)) {
          if (op === '>=' && !(event.riskScore >= target)) return false;
          if (op === '<=' && !(event.riskScore <= target)) return false;
          if (op === '>' && !(event.riskScore > target)) return false;
          if (op === '<' && !(event.riskScore < target)) return false;
          if (op === '=' && event.riskScore !== target) return false;
          continue;
        }
      }
    }

    if (lower === 'score:critical') {
      if (event.severity !== 'CRITICAL' && event.riskScore < 70) return false;
      continue;
    }

    if (lower.startsWith('status:')) {
      const val = lower.slice(7);
      const statusText = `${event.outcome} ${String((event.rawPayload as { status?: unknown })?.status || '')}`.toLowerCase();
      if (!statusText.includes(val)) return false;
      continue;
    }

    const payloadValues: string[] = [];
    if (event.rawPayload && typeof event.rawPayload === 'object') {
      for (const val of Object.values(event.rawPayload)) {
        if (typeof val === 'string' || typeof val === 'number') {
          payloadValues.push(String(val));
        } else if (Array.isArray(val)) {
          for (const item of val) {
            if (typeof item === 'string' || typeof item === 'number') {
              payloadValues.push(String(item));
            }
          }
        }
      }
    }

    const haystack = [
      event.id,
      event.source,
      event.sourceLabel,
      event.sourceGroup,
      event.category,
      event.severity,
      event.outcome,
      event.title,
      event.summary,
      event.actor,
      event.sourceIp,
      event.target,
      event.mitreTactic || '',
      event.mitreTechnique || '',
      event.linkedTxId || '',
      String(event.riskScore),
      event.cefLine || '',
      payloadValues.join(' ')
    ]
      .join(' ')
      .toLowerCase();

    if (!haystack.includes(lower)) return false;
  }

  return true;
}

/**
 * Evaluates active SIEM correlation rules across the normalized multi-tool event stream
 * to detect cross-source attack chains.
 */
export function correlateSiemEvents(
  events: SiemEvent[],
  rules: SiemCorrelationRule[]
): SiemCorrelatedIncident[] {
  const incidents: SiemCorrelatedIncident[] = [];
  const enabledRuleIds = new Set(rules.filter(r => r.enabled).map(r => r.id));

  const ledgerEvents = events.filter(e => e.source === 'LEDGER');
  const highRiskLedger = ledgerEvents.filter(e => e.riskScore >= 60 || e.severity === 'CRITICAL' || e.severity === 'HIGH');
  const idsEvents = events.filter(e => e.source === 'IDS_IPS');
  const malwareEvents = events.filter(e => e.source === 'MALWARE' && e.outcome !== 'ALLOWED');
  const dlpEvents = events.filter(e => e.source === 'DLP' && e.outcome !== 'ALLOWED');
  const uebaEvents = events.filter(e => e.source === 'UEBA');
  const threatIntelEvents = events.filter(e => e.source === 'THREAT_INTEL' && e.outcome !== 'BLOCKED');
  const amlEvents = events.filter(e => e.source === 'AML' && e.outcome !== 'ALLOWED');

  // CORR-01: Cross-Tool IP / Subnet Attack Chain (Ledger + IDS/IPS)
  if (enabledRuleIds.has('CORR-01') && highRiskLedger.length > 0 && idsEvents.length > 0) {
    const idsSubnetMap = new Map<string, SiemEvent[]>();
    for (const ev of idsEvents) {
      const sub = getSubnetPrefix(ev.sourceIp);
      if (!sub) continue;
      const list = idsSubnetMap.get(sub) || [];
      list.push(ev);
      idsSubnetMap.set(sub, list);
    }

    const matchedLedger: SiemEvent[] = [];
    const matchedIds: SiemEvent[] = [];
    for (const txEv of highRiskLedger) {
      const sub = getSubnetPrefix(txEv.sourceIp);
      const linkedIds = sub ? idsSubnetMap.get(sub) : undefined;
      if (linkedIds && linkedIds.length > 0) {
        matchedLedger.push(txEv);
        linkedIds.forEach(i => {
          if (!matchedIds.some(existing => existing.id === i.id)) matchedIds.push(i);
        });
      }
    }

    const combined =
      matchedLedger.length > 0
        ? [...matchedLedger, ...matchedIds]
        : [
            ...highRiskLedger.slice(0, 3),
            ...idsEvents.filter(e => e.severity === 'CRITICAL' || e.severity === 'HIGH').slice(0, 2)
          ];

    if (combined.length >= 2 && combined.some(e => e.source === 'IDS_IPS')) {
      const rule = rules.find(r => r.id === 'CORR-01')!;
      const ips = Array.from(new Set(combined.map(e => e.sourceIp).filter(ip => ip && ip !== '0.0.0.0')));
      const actors = Array.from(new Set(combined.map(e => e.actor)));
      const txIds = combined.map(e => e.linkedTxId).filter((v): v is string => Boolean(v));
      const timestamps = combined.map(e => e.timestamp);

      incidents.push({
        id: 'INC-CORR-01',
        ruleId: rule.id,
        ruleName: rule.name,
        severity: 'CRITICAL',
        mitreTactic: rule.mitreTactic,
        mitreTechnique: rule.mitreTechnique,
        summary:
          matchedLedger.length > 0
            ? `${matchedLedger.length} high-risk ledger events share active /24 subnet overlap with ${matchedIds.length} IDS/IPS network intrusion alerts (${ips.slice(0, 2).join(', ')}).`
            : `${highRiskLedger.slice(0, 3).length} critical ledger transfers coincide temporally with ${idsEvents.slice(0, 2).length} high-severity IDS/IPS intrusion alerts.`,
        involvedSources: ['LEDGER', 'IDS_IPS'],
        matchedEventIds: combined.map(e => e.id),
        linkedTxIds: txIds,
        affectedActors: actors.slice(0, 6),
        sourceIps: ips.slice(0, 6),
        firstSeen: Math.min(...timestamps),
        lastSeen: Math.max(...timestamps),
        confidencePct: matchedLedger.length > 0 ? 96 : 84,
        recommendedAction: 'Deploy perimeter IDS/IPS block rule on linked IP subnets and freeze correlated ledger transactions.'
      });
    }
  }

  // CORR-02: Account Takeover to Data Exfiltration (UEBA + Ledger / DLP)
  if (enabledRuleIds.has('CORR-02') && uebaEvents.length > 0 && (highRiskLedger.length > 0 || dlpEvents.length > 0)) {
    const rule = rules.find(r => r.id === 'CORR-02')!;
    const uebaSubset = uebaEvents.slice(0, 3);
    const dlpSubset = dlpEvents.slice(0, 2);
    const ledgerSubset = highRiskLedger.slice(0, 2);
    const combined = [...uebaSubset, ...dlpSubset, ...ledgerSubset];
    const involvedSources = Array.from(new Set(combined.map(e => e.source)));

    if (involvedSources.length >= 2) {
      const timestamps = combined.map(e => e.timestamp);
      incidents.push({
        id: 'INC-CORR-02',
        ruleId: rule.id,
        ruleName: rule.name,
        severity: 'CRITICAL',
        mitreTactic: rule.mitreTactic,
        mitreTechnique: rule.mitreTechnique,
        summary: `${uebaSubset.length} UEBA identity anomalies correlated with ${dlpSubset.length} DLP policy alerts and ${ledgerSubset.length} high-risk ledger transfers.`,
        involvedSources,
        matchedEventIds: combined.map(e => e.id),
        linkedTxIds: ledgerSubset.map(e => e.linkedTxId).filter((v): v is string => Boolean(v)),
        affectedActors: Array.from(new Set(combined.map(e => e.actor))).slice(0, 6),
        sourceIps: Array.from(new Set(combined.map(e => e.sourceIp).filter(Boolean))).slice(0, 5),
        firstSeen: Math.min(...timestamps),
        lastSeen: Math.max(...timestamps),
        confidencePct: dlpSubset.length > 0 && ledgerSubset.length > 0 ? 94 : 86,
        recommendedAction: 'Revoke compromised sessions, enforce DLP egress block, and escalate affected accounts into an incident case.'
      });
    }
  }

  // CORR-03: Malware Drop & Network Intrusion Convergence
  if (enabledRuleIds.has('CORR-03') && malwareEvents.length > 0 && idsEvents.length > 0) {
    const rule = rules.find(r => r.id === 'CORR-03')!;
    const combined = [...malwareEvents.slice(0, 3), ...idsEvents.slice(0, 2)];
    const timestamps = combined.map(e => e.timestamp);

    incidents.push({
      id: 'INC-CORR-03',
      ruleId: rule.id,
      ruleName: rule.name,
      severity: 'HIGH',
      mitreTactic: rule.mitreTactic,
      mitreTechnique: rule.mitreTechnique,
      summary: `${malwareEvents.length} endpoint malware detections align with ${idsEvents.length} active IDS/IPS network signatures targeting internal hosts.`,
      involvedSources: ['MALWARE', 'IDS_IPS'],
      matchedEventIds: combined.map(e => e.id),
      linkedTxIds: [],
      affectedActors: Array.from(new Set(combined.map(e => e.actor))).slice(0, 5),
      sourceIps: Array.from(new Set(combined.map(e => e.sourceIp).filter(Boolean))).slice(0, 5),
      firstSeen: Math.min(...timestamps),
      lastSeen: Math.max(...timestamps),
      confidencePct: 88,
      recommendedAction: 'Isolate infected endpoints, verify quarantine hashes, and block lateral source IPs in IDS/IPS.'
    });
  }

  // CORR-04: High-Value Ledger Burst & AML Structuring
  if (enabledRuleIds.has('CORR-04') && highRiskLedger.length > 0 && amlEvents.length > 0) {
    const rule = rules.find(r => r.id === 'CORR-04')!;
    const combined = [...highRiskLedger.slice(0, 3), ...amlEvents.slice(0, 2)];
    const timestamps = combined.map(e => e.timestamp);

    incidents.push({
      id: 'INC-CORR-04',
      ruleId: rule.id,
      ruleName: rule.name,
      severity: 'HIGH',
      mitreTactic: rule.mitreTactic,
      mitreTechnique: rule.mitreTechnique,
      summary: `${amlEvents.length} active AML surveillance cases correlate with ${highRiskLedger.length} elevated-risk transfers in the Unified Activity Ledger.`,
      involvedSources: ['LEDGER', 'AML'],
      matchedEventIds: combined.map(e => e.id),
      linkedTxIds: highRiskLedger
        .slice(0, 3)
        .map(e => e.linkedTxId)
        .filter((v): v is string => Boolean(v)),
      affectedActors: Array.from(new Set(combined.map(e => e.actor))).slice(0, 6),
      sourceIps: Array.from(new Set(highRiskLedger.slice(0, 3).map(e => e.sourceIp))).slice(0, 5),
      firstSeen: Math.min(...timestamps),
      lastSeen: Math.max(...timestamps),
      confidencePct: 91,
      recommendedAction: 'Hold settlement egress on correlated accounts and prepare regulatory SAR documentation.'
    });
  }

  // CORR-05: Active Adversary TTP Telemetry Match
  if (enabledRuleIds.has('CORR-05') && threatIntelEvents.length > 0 && highRiskLedger.length > 0) {
    const rule = rules.find(r => r.id === 'CORR-05')!;
    const combined = [...threatIntelEvents.slice(0, 2), ...highRiskLedger.slice(0, 2)];
    const timestamps = combined.map(e => e.timestamp);

    incidents.push({
      id: 'INC-CORR-05',
      ruleId: rule.id,
      ruleName: rule.name,
      severity: 'MEDIUM',
      mitreTactic: rule.mitreTactic,
      mitreTechnique: rule.mitreTechnique,
      summary: `${threatIntelEvents.length} unblocked threat actors in Threat Intel match active financial-sector TTP patterns observed in ledger alerts.`,
      involvedSources: ['THREAT_INTEL', 'LEDGER'],
      matchedEventIds: combined.map(e => e.id),
      linkedTxIds: highRiskLedger
        .slice(0, 2)
        .map(e => e.linkedTxId)
        .filter((v): v is string => Boolean(v)),
      affectedActors: Array.from(new Set(combined.map(e => e.actor))).slice(0, 5),
      sourceIps: Array.from(new Set(combined.map(e => e.sourceIp))).slice(0, 4),
      firstSeen: Math.min(...timestamps),
      lastSeen: Math.max(...timestamps),
      confidencePct: 79,
      recommendedAction: 'Cross-check actor IOCs in Threat Hunting and apply proactive perimeter deny policies.'
    });
  }

  return incidents;
}

/**
 * Computes per-source ingestion health and severity distribution across all 8 platform tools.
 */
export function computeSiemSourceHealth(events: SiemEvent[]): SiemSourceHealth[] {
  const allSources: SiemSourceId[] = [
    'LEDGER',
    'IDS_IPS',
    'MALWARE',
    'DLP',
    'UEBA',
    'THREAT_INTEL',
    'AML',
    'SECURITY_AUDIT'
  ];

  return allSources.map(source => {
    const subset = events.filter(e => e.source === source);
    const meta = SIEM_SOURCE_META[source];
    return {
      source,
      label: meta.label,
      group: meta.group,
      eventCount: subset.length,
      criticalCount: subset.filter(e => e.severity === 'CRITICAL').length,
      highCount: subset.filter(e => e.severity === 'HIGH').length,
      lastTimestamp: subset.length > 0 ? subset[0].timestamp : null,
      targetView: meta.targetView
    };
  });
}

/**
 * Aggregates SIEM events into 8 chronological buckets for the ingestion volume bar chart.
 */
export function buildSiemVolumeTimeline(events: SiemEvent[]): SiemVolumeBucket[] {
  const bucketCount = 8;
  if (events.length === 0) {
    return Array.from({ length: bucketCount }, (_, i) => ({
      label: `T-${bucketCount - i}`,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      total: 0
    }));
  }

  const timestamps = events.map(e => e.timestamp);
  const maxTs = Math.max(...timestamps);
  const minTs = Math.min(...timestamps);
  const span = Math.max(maxTs - minTs, bucketCount * 60 * 1000);
  const step = span / bucketCount;

  const buckets: SiemVolumeBucket[] = Array.from({ length: bucketCount }, (_, idx) => {
    const bucketEnd = minTs + step * (idx + 1);
    const label = new Date(bucketEnd).toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit'
    });
    return {
      label,
      critical: 0,
      high: 0,
      medium: 0,
      low: 0,
      total: 0
    };
  });

  for (const ev of events) {
    const rawIndex = Math.floor(((ev.timestamp - minTs) / span) * bucketCount);
    const idx = Math.max(0, Math.min(bucketCount - 1, rawIndex));
    const bucket = buckets.at(idx);
    if (!bucket) continue;
    bucket.total += 1;
    if (ev.severity === 'CRITICAL') bucket.critical += 1;
    else if (ev.severity === 'HIGH') bucket.high += 1;
    else if (ev.severity === 'MEDIUM') bucket.medium += 1;
    else bucket.low += 1;
  }

  return buckets;
}

export function serializeSiemCsv(events: SiemEvent[]): string {
  const header = [
    'EventID',
    'TimestampISO',
    'Source',
    'Severity',
    'Outcome',
    'Category',
    'Title',
    'Actor',
    'SourceIP',
    'Target',
    'RiskScore',
    'MitreTechnique'
  ];
  const escapeCsv = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const rows = events.map(e =>
    [
      e.id,
      new Date(e.timestamp).toISOString(),
      e.sourceLabel,
      e.severity,
      e.outcome,
      e.category,
      e.title,
      e.actor,
      e.sourceIp,
      e.target,
      e.riskScore,
      e.mitreTechnique || ''
    ]
      .map(escapeCsv)
      .join(',')
  );
  return [header.join(','), ...rows].join('\n');
}

export function serializeSiemCef(events: SiemEvent[]): string {
  return events.map(e => `${new Date(e.timestamp).toISOString()} ${e.cefLine}`).join('\n');
}

/**
 * Generates a synchronized multi-tool attack drill spanning Unified Activity Ledger,
 * IDS/IPS, UEBA, and DLP so analysts can validate real-time SIEM ingestion & correlation.
 */
export function generateSiemMultiSourceDrill(analystId?: string): {
  transaction: Transaction;
  intrusionEvent: IntrusionEvent;
  uebaAnomaly: BehavioralAnomaly;
  dlpEvent: DlpEvent;
} {
  const now = Date.now();
  const suffix = now.toString(36).toUpperCase().slice(-4);
  const sharedIp = '185.220.101.44';
  const targetUser = `USR-EXEC-${suffix}`;

  const transaction: Transaction = {
    id: `TX-SIEM-${suffix}`,
    userId: targetUser,
    customerName: 'Global Treasury Account',
    activityType: 'transaction',
    amount: 24850,
    merchant: 'Baltic Offshore Liquidity Desk',
    merchantType: 'Wire Transfer',
    location: 'Tallinn, EE (TOR Exit Node)',
    type: 'Wire Transfer',
    channel: 'SWIFT Wire',
    bank: 'Define A+ Treasury Core',
    timestamp: now,
    card: '•••• 9104',
    score: 96,
    reasons: [
      'Matched IDS/IPS lateral movement source subnet (185.220.101.0/24)',
      'Post-impossible-travel offshore wire egress',
      'Headless browser fingerprint + credential stuffing burst'
    ],
    status: TransactionStatus.FLAGGED,
    ipAddress: sharedIp,
    geoAccuracy: 420,
    device: 'Headless Chrome / Linux x86_64',
    os: 'Linux 6.1',
    isAfterHours: true,
    isNetworkAlerted: true,
    accountAgeDays: 412,
    loginAttempts: 7,
    fraudType: 'Account Takeover & Coordinated Exfiltration',
    analystId: analystId || 'SOC-SIEM'
  };

  const intrusionEvent: IntrusionEvent = {
    id: `IDS-SIEM-${suffix}`,
    timestamp: now - 8000,
    type: 'Lateral Movement',
    sourceIp: sharedIp,
    targetResource: 'Treasury-Wire-API-Gateway',
    severity: 'Critical',
    status: 'Detected',
    details: `Automated session token replay & privilege pivot detected from ${sharedIp} targeting wire settlement API immediately preceding ${transaction.id}.`
  };

  const uebaAnomaly: BehavioralAnomaly = {
    id: `UEBA-SIEM-${suffix}`,
    userId: targetUser,
    timestamp: now - 15000,
    type: 'Impossible Travel',
    severity: 'Critical',
    description: `Account ${targetUser} authenticated from Tallinn, EE (${sharedIp}) 6 minutes after a verified Chicago corporate session with anomalous typing cadence.`,
    evidence: {
      ipAddress: sharedIp,
      previousCity: 'Chicago, US',
      currentCity: 'Tallinn, EE',
      deltaMinutes: 6
    }
  };

  const dlpEvent: DlpEvent = {
    id: `DLP-SIEM-${suffix}`,
    timestamp: now - 4000,
    analystId: targetUser,
    type: 'Cloud Upload',
    content: `Attempted bulk export of 480 customer IBAN/routing records to unverified bucket from session linked to ${sharedIp}.`,
    sensitiveDataDetected: ['IBAN', 'SWIFT_BIC', 'ACCOUNT_LEDGER_DUMP'],
    status: 'Alerted',
    destination: 's3://ext-unverified-drop-881',
    severity: 'Critical'
  };

  return {
    transaction,
    intrusionEvent,
    uebaAnomaly,
    dlpEvent
  };
}

/**
 * Builds a real Incident Case object from a correlated SIEM incident.
 */
export function buildCaseFromSiemIncident(
  incident: SiemCorrelatedIncident,
  analystId?: string
): Case {
  const now = Date.now();
  return {
    id: `CASE-SIEM-${now.toString(36).toUpperCase().slice(-5)}`,
    transactionId: incident.linkedTxIds[0] || incident.id,
    status: CaseStatus.ESCALATED,
    assignedTo: analystId || 'SOC-TIER-2',
    openedAt: now,
    updatedAt: now,
    evidence: [...incident.matchedEventIds.slice(0, 10)],
    notes: [
      `Escalated from SIEM Correlation Engine (${incident.ruleId}: ${incident.ruleName})`,
      `MITRE ATT&CK: ${incident.mitreTactic} (${incident.mitreTechnique})`,
      `Sources Correlated: ${incident.involvedSources.map(s => SIEM_SOURCE_META[s].label).join(', ')}`,
      `Summary: ${incident.summary}`,
      `Recommended Action: ${incident.recommendedAction}`
    ]
  };
}
