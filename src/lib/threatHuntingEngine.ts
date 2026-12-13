import {
  Transaction,
  TransactionStatus,
  ThreatActor,
  IntrusionEvent,
  MalwareEvent,
  BehavioralAnomaly,
  DlpEvent,
  IdsRule,
  Case,
  CaseStatus
} from '../../types';

export type HuntSeverity = 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
export type ContainmentStatus = 'UNCONTAINED' | 'CONTAINED' | 'ESCALATED' | 'DISMISSED';

export interface ThreatHuntHypothesis {
  id: string;
  name: string;
  mitreTactic: string;
  mitreTechniqueId: string;
  defaultQuery: string;
  description: string;
  severity: HuntSeverity;
  recommendedPlaybookId: string;
}

export interface ThreatHuntFinding {
  id: string;
  hypothesisId: string;
  title: string;
  mitreTactic: string;
  mitreTechniqueId: string;
  severity: HuntSeverity;
  confidencePct: number;
  matchedTxIds: string[];
  affectedUsers: string[];
  suspiciousIps: string[];
  suspiciousSubnets: string[];
  suspiciousDevices: string[];
  correlatedActorIds: string[];
  correlatedIntrusionIds: string[];
  exposureUsd: number;
  evidenceSummary: string;
  indicators: string[];
  recommendedPlaybookId: string;
  containmentStatus: ContainmentStatus;
  detectedAt: string;
  containedAt?: string;
  containedByPlaybook?: string;
}

export interface ContainmentPlaybook {
  id: string;
  name: string;
  description: string;
  autoExecuteEnabled: boolean;
  minSeverityForAuto: 'CRITICAL' | 'HIGH';
  actions: Array<
    | 'BLOCK_TRANSACTIONS'
    | 'QUARANTINE_IP_SUBNETS'
    | 'BAN_DEVICE_FINGERPRINTS'
    | 'ISOLATE_ACCOUNTS'
    | 'DEPLOY_IDS_RULES'
    | 'OPEN_INCIDENT_CASE'
    | 'BLOCK_THREAT_ACTORS'
  >;
  estimatedLatencyMs: number;
}

export interface QuarantinedAsset {
  id: string;
  assetType: 'IP_SUBNET' | 'DEVICE_FINGERPRINT' | 'USER_ACCOUNT';
  value: string;
  findingId: string;
  playbookName: string;
  quarantinedAt: string;
  status: 'ACTIVE' | 'RELEASED';
}

export interface ContainmentExecutionRecord {
  executionId: string;
  timestamp: string;
  findingId: string;
  findingTitle: string;
  playbookId: string;
  playbookName: string;
  mode: 'AUTONOMOUS' | 'ANALYST_TRIGGERED';
  latencyMs: number;
  transactionsBlocked: number;
  idsRulesDeployed: number;
  quarantinedAssetCount: number;
  caseCreatedId?: string;
  steps: string[];
  status: 'CONTAINED' | 'ROLLED_BACK';
  rollbackSnapshot: {
    previousTxStates: Array<{
      id: string;
      status: TransactionStatus;
      annotation?: Transaction['annotation'];
      reasons: string[];
    }>;
    deployedRuleIds: string[];
    quarantinedAssetIds: string[];
  };
}

export interface HuntTelemetryBundle {
  transactions: Transaction[];
  threatActors: ThreatActor[];
  intrusionEvents: IntrusionEvent[];
  malwareEvents: MalwareEvent[];
  uebaAnomalies: BehavioralAnomaly[];
  dlpEvents: DlpEvent[];
}

export const THREAT_HUNT_HYPOTHESES: ThreatHuntHypothesis[] = [
  {
    id: 'HUNT-CRED-HIJACK',
    name: 'Credential Stuffing & Session Hijacking Sweep',
    mitreTactic: 'Credential Access',
    mitreTechniqueId: 'T1110.004',
    defaultQuery: 'score>=68 afterhours:true',
    description:
      'Hunts automated credential stuffing, headless biometric cadence shifts, impossible geo velocity, and hijacked login sessions.',
    severity: 'CRITICAL',
    recommendedPlaybookId: 'PB-CREDENTIAL-REVOKE'
  },
  {
    id: 'HUNT-MULE-SUBNET',
    name: 'Shared-Subnet C2 & Mule Ring Pivot',
    mitreTactic: 'Command and Control',
    mitreTechniqueId: 'T1090.002',
    defaultQuery: 'subnet_cluster>=2 score>=55',
    description:
      'Pivots across /24 residential proxy subnets and recycled device fingerprints linked to multiple accounts executing synchronized transfers.',
    severity: 'CRITICAL',
    recommendedPlaybookId: 'PB-IP-SUBNET-QUARANTINE'
  },
  {
    id: 'HUNT-LIQUIDITY-EXFIL',
    name: 'Rapid Liquidity Exfiltration & Split-Wire Smurfing',
    mitreTactic: 'Exfiltration',
    mitreTechniqueId: 'T1041',
    defaultQuery: 'amount>=2000 age<=30',
    description:
      'Detects newly onboarded or compromised accounts draining liquidity through high-value wire, crypto exchange, or cross-border channels.',
    severity: 'HIGH',
    recommendedPlaybookId: 'PB-ISOLATE-FREEZE'
  },
  {
    id: 'HUNT-ATM-RELAY',
    name: 'Hardware Skimming & Tokenized NFC Relay Hunt',
    mitreTactic: 'Collection',
    mitreTechniqueId: 'T1056',
    defaultQuery: 'skimming:true',
    description:
      'Surfaces physical ATM shimming, compromised PIN retries, and wide-radius geolocation drift indicative of cloned card relays.',
    severity: 'HIGH',
    recommendedPlaybookId: 'PB-DEVICE-FINGERPRINT-BAN'
  },
  {
    id: 'HUNT-ADVERSARY-IOC',
    name: 'Adversary IOC & Multi-Domain Intrusion Correlation',
    mitreTactic: 'Initial Access',
    mitreTechniqueId: 'T1078',
    defaultQuery: 'status:flagged',
    description:
      'Correlates active intrusion events, malware artifacts, DLP alerts, and live ledger IPs against known adversary TTP profiles.',
    severity: 'CRITICAL',
    recommendedPlaybookId: 'PB-ISOLATE-FREEZE'
  }
];

export const INITIAL_CONTAINMENT_PLAYBOOKS: ContainmentPlaybook[] = [
  {
    id: 'PB-ISOLATE-FREEZE',
    name: 'Freeze Transactions & Isolate Compromised Accounts',
    description:
      'Immediately blocks matched transactions, tags Confirmed Fraud, isolates compromised user accounts, and opens an escalated incident case.',
    autoExecuteEnabled: true,
    minSeverityForAuto: 'CRITICAL',
    actions: ['BLOCK_TRANSACTIONS', 'ISOLATE_ACCOUNTS', 'OPEN_INCIDENT_CASE'],
    estimatedLatencyMs: 140
  },
  {
    id: 'PB-IP-SUBNET-QUARANTINE',
    name: 'Quarantine Malicious IP Subnets & Deploy IDS Drop Rules',
    description:
      'Extracts attacking /24 IP subnets, deploys automated IDS/IPS Block rules, quarantines egress IPs, and freezes correlated transactions.',
    autoExecuteEnabled: true,
    minSeverityForAuto: 'CRITICAL',
    actions: ['BLOCK_TRANSACTIONS', 'QUARANTINE_IP_SUBNETS', 'DEPLOY_IDS_RULES'],
    estimatedLatencyMs: 185
  },
  {
    id: 'PB-DEVICE-FINGERPRINT-BAN',
    name: 'Ban Shared Device Fingerprints & Escalate Forensics',
    description:
      'Blacklists compromised device fingerprints across the payment gateway, blocks linked transfers, and files a forensic escalation case.',
    autoExecuteEnabled: false,
    minSeverityForAuto: 'HIGH',
    actions: ['BLOCK_TRANSACTIONS', 'BAN_DEVICE_FINGERPRINTS', 'OPEN_INCIDENT_CASE'],
    estimatedLatencyMs: 165
  },
  {
    id: 'PB-CREDENTIAL-REVOKE',
    name: 'Revoke Compromised Sessions & Block Linked Threat Actors',
    description:
      'Terminates active sessions, isolates hijacked accounts, blocks correlated adversary profiles, and deploys IDS credential-stuffing blocks.',
    autoExecuteEnabled: true,
    minSeverityForAuto: 'CRITICAL',
    actions: ['BLOCK_TRANSACTIONS', 'ISOLATE_ACCOUNTS', 'DEPLOY_IDS_RULES', 'BLOCK_THREAT_ACTORS'],
    estimatedLatencyMs: 210
  }
];

function getIpSubnet(ip?: string): string {
  if (!ip) return 'unknown';
  const parts = ip.split('.');
  if (parts.length >= 3) {
    return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
  }
  return ip;
}

function formatNowTime(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

interface ClusterMaps {
  subnetMap: Map<string, Transaction[]>;
  deviceMap: Map<string, Transaction[]>;
}

function buildClusterMaps(transactions: Transaction[]): ClusterMaps {
  const subnetMap = new Map<string, Transaction[]>();
  const deviceMap = new Map<string, Transaction[]>();

  for (const tx of transactions) {
    const sub = getIpSubnet(tx.ipAddress);
    const subList = subnetMap.get(sub) || [];
    subList.push(tx);
    subnetMap.set(sub, subList);

    const dev = (tx.device || 'Unknown Device').trim();
    const devList = deviceMap.get(dev) || [];
    devList.push(tx);
    deviceMap.set(dev, devList);
  }
  return { subnetMap, deviceMap };
}

function uniqueNonEmpty(values: Array<string | undefined | null>): string[] {
  const set = new Set<string>();
  for (const v of values) {
    if (v && v.trim() && v !== 'unknown') {
      set.add(v.trim());
    }
  }
  return Array.from(set);
}

/**
 * Evaluates a structured Threat Hunt query expression against a transaction.
 * Supports tokens like: score>=75, amount>2000, age<=14, ip:185., device:Headless,
 * location:Offshore, status:flagged, afterhours:true, skimming:true, subnet_cluster>=2,
 * plus free-text keyword search across merchant, userId, ID, device, IP, and reasons.
 */
export function matchesHuntQuery(
  tx: Transaction,
  rawQuery: string,
  clusters: ClusterMaps
): boolean {
  const trimmed = rawQuery.trim();
  if (!trimmed) return true;

  const tokens = trimmed.split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    const lower = token.toLowerCase();

    const numericFields = ['subnet_cluster', 'score', 'amount', 'age'] as const;
    const numericOps = ['>=', '<=', '>', '<', '='] as const;
    let parsedNumeric = false;

    for (const field of numericFields) {
      if (!lower.startsWith(field)) continue;
      const remainder = lower.slice(field.length);
      const op = numericOps.find(candidate => remainder.startsWith(candidate));
      if (!op) continue;
      const rawValue = remainder.slice(op.length);
      if (!rawValue || rawValue.includes(' ')) continue;
      const target = Number(rawValue);
      if (!Number.isFinite(target)) continue;

      let actual = 0;
      if (field === 'score') actual = tx.score || 0;
      else if (field === 'amount') actual = tx.amount || 0;
      else if (field === 'age') actual = typeof tx.accountAgeDays === 'number' ? tx.accountAgeDays : 180;
      else if (field === 'subnet_cluster') {
        actual = (clusters.subnetMap.get(getIpSubnet(tx.ipAddress)) || []).length;
      }

      if (op === '>=' && !(actual >= target)) return false;
      if (op === '<=' && !(actual <= target)) return false;
      if (op === '>' && !(actual > target)) return false;
      if (op === '<' && !(actual < target)) return false;
      if (op === '=' && actual !== target) return false;
      parsedNumeric = true;
      break;
    }
    if (parsedNumeric) continue;

    if (lower.startsWith('ip:')) {
      const val = lower.slice(3);
      if (!(tx.ipAddress || '').toLowerCase().includes(val)) return false;
      continue;
    }

    if (lower.startsWith('device:')) {
      const val = lower.slice(7);
      if (!(tx.device || '').toLowerCase().includes(val)) return false;
      continue;
    }

    if (lower.startsWith('location:')) {
      const val = lower.slice(9);
      if (!(tx.location || '').toLowerCase().includes(val)) return false;
      continue;
    }

    if (lower.startsWith('status:')) {
      const val = lower.slice(7);
      if ((tx.status || '').toLowerCase() !== val) return false;
      continue;
    }

    if (lower === 'afterhours:true') {
      if (!tx.isAfterHours) return false;
      continue;
    }

    if (lower === 'skimming:true') {
      if (!tx.isSkimmingRisk && !tx.isPinCompromised && !tx.atmData?.isShimmingDetected) return false;
      continue;
    }

    // Free-text fallback across core forensic fields
    const haystack = [
      tx.id,
      tx.userId,
      tx.merchant,
      tx.location,
      tx.ipAddress,
      tx.device,
      tx.type,
      tx.annotation || '',
      ...(tx.reasons || [])
    ]
      .join(' ')
      .toLowerCase();

    if (!haystack.includes(lower)) return false;
  }

  return true;
}

export function executeThreatHunt(
  telemetry: HuntTelemetryBundle,
  customQuery?: string
): {
  findings: ThreatHuntFinding[];
  customMatches: Transaction[];
  scannedEventsCount: number;
} {
  const { transactions, threatActors, intrusionEvents, malwareEvents, uebaAnomalies, dlpEvents } = telemetry;
  const clusters = buildClusterMaps(transactions);
  const nowLabel = formatNowTime();
  const findings: ThreatHuntFinding[] = [];

  // 1. Credential Stuffing & Session Hijacking Sweep
  const credTxs = transactions.filter(tx => {
    const bioAnomaly =
      Boolean(tx.biometrics) &&
      ((tx.biometrics?.typingSpeed || 0) > 310 ||
        (tx.biometrics?.mouseJitter || 0) > 0.7 ||
        (tx.biometrics?.sessionDuration || 999) < 18);
    const reasonsStr = (tx.reasons || []).join(' ').toLowerCase();
    return (
      tx.activityType === 'login' ||
      bioAnomaly ||
      (tx.isAfterHours && tx.score >= 65) ||
      reasonsStr.includes('credential') ||
      reasonsStr.includes('hijack') ||
      reasonsStr.includes('headless') ||
      reasonsStr.includes('bot')
    );
  });

  if (credTxs.length > 0 || uebaAnomalies.length > 0) {
    const matched = credTxs.slice(0, 12);
    const ips = uniqueNonEmpty(matched.map(t => t.ipAddress));
    const subnets = uniqueNonEmpty(matched.map(t => getIpSubnet(t.ipAddress)));
    const devices = uniqueNonEmpty(matched.map(t => t.device));
    const users = uniqueNonEmpty([
      ...matched.map(t => t.userId),
      ...uebaAnomalies.slice(0, 4).map(a => a.userId)
    ]);
    const allAlreadyBlocked = matched.length > 0 && matched.every(t => t.status === TransactionStatus.BLOCKED);
    const exposure = matched.reduce((s, t) => s + (t.amount || 0), 0);

    findings.push({
      id: 'FIND-CRED-HIJACK',
      hypothesisId: 'HUNT-CRED-HIJACK',
      title: 'Automated Credential Stuffing & Biometric Session Hijack',
      mitreTactic: 'Credential Access',
      mitreTechniqueId: 'T1110.004',
      severity: matched.some(t => t.score >= 82) ? 'CRITICAL' : 'HIGH',
      confidencePct: Math.min(98, 76 + matched.length * 3 + uebaAnomalies.length * 2),
      matchedTxIds: matched.map(t => t.id),
      affectedUsers: users,
      suspiciousIps: ips,
      suspiciousSubnets: subnets,
      suspiciousDevices: devices,
      correlatedActorIds: threatActors.filter(a => !a.isBlocked).slice(0, 1).map(a => a.id),
      correlatedIntrusionIds: intrusionEvents.filter(e => e.type === 'Brute Force' || e.type === 'Unauthorized Access').map(e => e.id),
      exposureUsd: Number(exposure.toFixed(2)),
      evidenceSummary: `Identified ${matched.length} anomalous session/transaction records and ${uebaAnomalies.length} UEBA behavioral shifts exhibiting bot cadence or nocturnal access.`,
      indicators: [
        `${users.length} targeted accounts`,
        `${ips.length} source IPs across ${subnets.length} subnets`,
        `${uebaAnomalies.length} UEBA behavioral anomalies`
      ],
      recommendedPlaybookId: 'PB-CREDENTIAL-REVOKE',
      containmentStatus: allAlreadyBlocked ? 'CONTAINED' : 'UNCONTAINED',
      detectedAt: nowLabel
    });
  }

  // 2. Shared-Subnet C2 & Mule Ring Pivot
  const sharedClusterTxs: Transaction[] = [];
  const seenSharedIds = new Set<string>();
  for (const [, list] of clusters.subnetMap.entries()) {
    const distinctUsers = new Set(list.map(t => t.userId));
    if (list.length >= 2 && (distinctUsers.size >= 2 || list.some(t => t.score >= 65))) {
      for (const tx of list) {
        if (!seenSharedIds.has(tx.id) && (tx.score >= 52 || tx.status !== TransactionStatus.APPROVED)) {
          seenSharedIds.add(tx.id);
          sharedClusterTxs.push(tx);
        }
      }
    }
  }
  for (const [, list] of clusters.deviceMap.entries()) {
    const distinctUsers = new Set(list.map(t => t.userId));
    if (list.length >= 2 && distinctUsers.size >= 2) {
      for (const tx of list) {
        if (!seenSharedIds.has(tx.id) && tx.score >= 50) {
          seenSharedIds.add(tx.id);
          sharedClusterTxs.push(tx);
        }
      }
    }
  }

  if (sharedClusterTxs.length > 0) {
    const matched = sharedClusterTxs.slice(0, 12);
    const ips = uniqueNonEmpty(matched.map(t => t.ipAddress));
    const subnets = uniqueNonEmpty(matched.map(t => getIpSubnet(t.ipAddress)));
    const devices = uniqueNonEmpty(matched.map(t => t.device));
    const users = uniqueNonEmpty(matched.map(t => t.userId));
    const allAlreadyBlocked = matched.every(t => t.status === TransactionStatus.BLOCKED);
    const exposure = matched.reduce((s, t) => s + (t.amount || 0), 0);

    findings.push({
      id: 'FIND-MULE-SUBNET',
      hypothesisId: 'HUNT-MULE-SUBNET',
      title: 'Shared /24 Proxy Subnet & Recycled Device Mule Cluster',
      mitreTactic: 'Command and Control',
      mitreTechniqueId: 'T1090.002',
      severity: matched.length >= 3 || exposure >= 5000 ? 'CRITICAL' : 'HIGH',
      confidencePct: Math.min(97, 79 + matched.length * 2),
      matchedTxIds: matched.map(t => t.id),
      affectedUsers: users,
      suspiciousIps: ips,
      suspiciousSubnets: subnets,
      suspiciousDevices: devices,
      correlatedActorIds: threatActors.filter(a => !a.isBlocked).slice(0, 2).map(a => a.id),
      correlatedIntrusionIds: intrusionEvents.filter(e => e.type === 'Lateral Movement' || e.type === 'Port Scan').map(e => e.id),
      exposureUsd: Number(exposure.toFixed(2)),
      evidenceSummary: `Pivoted ${matched.length} linked transfers sharing ${subnets.length} proxy subnets and ${devices.length} device fingerprints across ${users.length} distinct accounts.`,
      indicators: [
        `${subnets.slice(0, 2).join(', ') || 'Shared subnet'}`,
        `${devices.slice(0, 2).join(', ') || 'Shared device'}`,
        `$${exposure.toLocaleString()} linked volume`
      ],
      recommendedPlaybookId: 'PB-IP-SUBNET-QUARANTINE',
      containmentStatus: allAlreadyBlocked ? 'CONTAINED' : 'UNCONTAINED',
      detectedAt: nowLabel
    });
  }

  // 3. Rapid Liquidity Exfiltration & Split-Wire Smurfing
  const exfilTxs = transactions.filter(tx => {
    const typeLower = `${tx.type || ''} ${tx.merchant || ''} ${(tx.reasons || []).join(' ')}`.toLowerCase();
    return (
      (tx.amount >= 2000 && (tx.score >= 60 || (tx.accountAgeDays !== undefined && tx.accountAgeDays <= 30))) ||
      typeLower.includes('wire') ||
      typeLower.includes('crypto') ||
      typeLower.includes('liquidity') ||
      typeLower.includes('exfil')
    );
  });

  if (exfilTxs.length > 0) {
    const matched = exfilTxs.slice(0, 12);
    const ips = uniqueNonEmpty(matched.map(t => t.ipAddress));
    const subnets = uniqueNonEmpty(matched.map(t => getIpSubnet(t.ipAddress)));
    const devices = uniqueNonEmpty(matched.map(t => t.device));
    const users = uniqueNonEmpty(matched.map(t => t.userId));
    const allAlreadyBlocked = matched.every(t => t.status === TransactionStatus.BLOCKED);
    const exposure = matched.reduce((s, t) => s + (t.amount || 0), 0);

    findings.push({
      id: 'FIND-LIQUIDITY-EXFIL',
      hypothesisId: 'HUNT-LIQUIDITY-EXFIL',
      title: 'High-Value Liquidity Drain & Split-Wire Exfiltration',
      mitreTactic: 'Exfiltration',
      mitreTechniqueId: 'T1041',
      severity: exposure >= 8000 || matched.some(t => t.score >= 85) ? 'CRITICAL' : 'HIGH',
      confidencePct: Math.min(96, 74 + matched.length * 3),
      matchedTxIds: matched.map(t => t.id),
      affectedUsers: users,
      suspiciousIps: ips,
      suspiciousSubnets: subnets,
      suspiciousDevices: devices,
      correlatedActorIds: [],
      correlatedIntrusionIds: [],
      exposureUsd: Number(exposure.toFixed(2)),
      evidenceSummary: `Detected ${matched.length} high-value outbound liquidity transfers totaling $${exposure.toLocaleString()} with ${dlpEvents.length} DLP policy telemetry hits.`,
      indicators: [
        `$${exposure.toLocaleString()} at-risk liquidity`,
        `${users.length} originating accounts`,
        `${dlpEvents.length} correlated DLP events`
      ],
      recommendedPlaybookId: 'PB-ISOLATE-FREEZE',
      containmentStatus: allAlreadyBlocked ? 'CONTAINED' : 'UNCONTAINED',
      detectedAt: nowLabel
    });
  }

  // 4. Hardware Skimming & Tokenized NFC Relay Hunt
  const skimTxs = transactions.filter(
    tx =>
      Boolean(tx.isSkimmingRisk || tx.isPinCompromised || tx.atmData?.isShimmingDetected) ||
      (tx.geoAccuracy > 30 && tx.score >= 65)
  );

  if (skimTxs.length > 0) {
    const matched = skimTxs.slice(0, 10);
    const ips = uniqueNonEmpty(matched.map(t => t.ipAddress));
    const subnets = uniqueNonEmpty(matched.map(t => getIpSubnet(t.ipAddress)));
    const devices = uniqueNonEmpty(matched.map(t => t.device));
    const users = uniqueNonEmpty(matched.map(t => t.userId));
    const allAlreadyBlocked = matched.every(t => t.status === TransactionStatus.BLOCKED);
    const exposure = matched.reduce((s, t) => s + (t.amount || 0), 0);

    findings.push({
      id: 'FIND-ATM-RELAY',
      hypothesisId: 'HUNT-ATM-RELAY',
      title: 'Hardware Shimming & Wide-Radius Geolocation Relay',
      mitreTactic: 'Collection',
      mitreTechniqueId: 'T1056',
      severity: matched.some(t => t.isPinCompromised || t.atmData?.isShimmingDetected) ? 'HIGH' : 'MEDIUM',
      confidencePct: Math.min(95, 72 + matched.length * 4),
      matchedTxIds: matched.map(t => t.id),
      affectedUsers: users,
      suspiciousIps: ips,
      suspiciousSubnets: subnets,
      suspiciousDevices: devices,
      correlatedActorIds: [],
      correlatedIntrusionIds: [],
      exposureUsd: Number(exposure.toFixed(2)),
      evidenceSummary: `Flagged ${matched.length} card-present / relay anomalies showing hardware skimming signals, compromised PINs, or geo-radius drift > 30km.`,
      indicators: [
        `${matched.length} terminal/relay anomalies`,
        `${devices.length} terminal fingerprints`,
        `$${exposure.toLocaleString()} card exposure`
      ],
      recommendedPlaybookId: 'PB-DEVICE-FINGERPRINT-BAN',
      containmentStatus: allAlreadyBlocked ? 'CONTAINED' : 'UNCONTAINED',
      detectedAt: nowLabel
    });
  }

  // 5. Adversary IOC & Multi-Domain Intrusion Correlation
  const activeIntrusions = intrusionEvents.filter(e => e.status === 'Detected' || e.status === 'Monitored');
  const activeMalware = malwareEvents.filter(e => e.status === 'Infected');
  const activeFlaggedTxs = transactions.filter(t => t.status === TransactionStatus.FLAGGED && t.score >= 72);

  if (activeIntrusions.length > 0 || activeMalware.length > 0 || activeFlaggedTxs.length > 0) {
    const matched = activeFlaggedTxs.slice(0, 10);
    const ips = uniqueNonEmpty([
      ...matched.map(t => t.ipAddress),
      ...activeIntrusions.map(i => i.sourceIp)
    ]);
    const subnets = uniqueNonEmpty(ips.map(ip => getIpSubnet(ip)));
    const devices = uniqueNonEmpty(matched.map(t => t.device));
    const users = uniqueNonEmpty(matched.map(t => t.userId));
    const allAlreadyBlocked = matched.length > 0 && matched.every(t => t.status === TransactionStatus.BLOCKED) && activeIntrusions.length === 0;
    const exposure = matched.reduce((s, t) => s + (t.amount || 0), 0);

    findings.push({
      id: 'FIND-ADVERSARY-IOC',
      hypothesisId: 'HUNT-ADVERSARY-IOC',
      title: 'Correlated Intrusion, Malware & High-Risk Adversary IOCs',
      mitreTactic: 'Initial Access',
      mitreTechniqueId: 'T1078',
      severity: activeIntrusions.length > 0 || activeMalware.length > 0 ? 'CRITICAL' : 'HIGH',
      confidencePct: Math.min(99, 78 + activeIntrusions.length * 4 + activeMalware.length * 5 + matched.length),
      matchedTxIds: matched.map(t => t.id),
      affectedUsers: users,
      suspiciousIps: ips,
      suspiciousSubnets: subnets,
      suspiciousDevices: devices,
      correlatedActorIds: threatActors.filter(a => !a.isBlocked).map(a => a.id),
      correlatedIntrusionIds: activeIntrusions.map(i => i.id),
      exposureUsd: Number(exposure.toFixed(2)),
      evidenceSummary: `Correlated ${activeIntrusions.length} live network intrusions, ${activeMalware.length} active malware payloads, and ${matched.length} high-risk flagged transactions.`,
      indicators: [
        `${activeIntrusions.length} active IDS/IPS intrusions`,
        `${activeMalware.length} unquarantined malware payloads`,
        `${threatActors.filter(a => !a.isBlocked).length} unblocked adversary profiles`
      ],
      recommendedPlaybookId: 'PB-ISOLATE-FREEZE',
      containmentStatus: allAlreadyBlocked ? 'CONTAINED' : 'UNCONTAINED',
      detectedAt: nowLabel
    });
  }

  // Sort findings: Uncontained first, then Critical -> High -> Medium -> Low
  const severityOrder: Record<HuntSeverity, number> = {
    CRITICAL: 0,
    HIGH: 1,
    MEDIUM: 2,
    LOW: 3
  };
  findings.sort((a, b) => {
    if (a.containmentStatus !== b.containmentStatus) {
      return a.containmentStatus === 'UNCONTAINED' ? -1 : 1;
    }
    return severityOrder[a.severity] - severityOrder[b.severity] || b.exposureUsd - a.exposureUsd;
  });

  const customMatches =
    customQuery && customQuery.trim()
      ? transactions.filter(tx => matchesHuntQuery(tx, customQuery, clusters))
      : [];

  const scannedEventsCount =
    transactions.length +
    intrusionEvents.length +
    malwareEvents.length +
    uebaAnomalies.length +
    dlpEvents.length +
    threatActors.length;

  return {
    findings,
    customMatches,
    scannedEventsCount
  };
}

export function executeContainmentPlaybook(params: {
  finding: ThreatHuntFinding;
  playbook: ContainmentPlaybook;
  transactions: Transaction[];
  mode: 'AUTONOMOUS' | 'ANALYST_TRIGGERED';
  analystId?: string;
}): {
  updatedTransactions: Transaction[];
  newIdsRules: IdsRule[];
  newQuarantinedAssets: QuarantinedAsset[];
  newIncidentCase: Case | null;
  blockedActorIds: string[];
  executionRecord: ContainmentExecutionRecord;
} {
  const { finding, playbook, transactions, mode, analystId } = params;
  const now = Date.now();
  const timeLabel = formatNowTime();
  const executionId = `SOAR-${now.toString(36).toUpperCase()}`;

  const matchedTxSet = new Set(finding.matchedTxIds);
  const suspiciousIpSet = new Set(finding.suspiciousIps);
  const suspiciousDeviceSet = new Set(finding.suspiciousDevices);

  const previousTxStates: ContainmentExecutionRecord['rollbackSnapshot']['previousTxStates'] = [];
  const steps: string[] = [];
  let transactionsBlocked = 0;

  const shouldBlockTx = playbook.actions.includes('BLOCK_TRANSACTIONS');
  const shouldBanDevices = playbook.actions.includes('BAN_DEVICE_FINGERPRINTS');
  const shouldQuarantineIps = playbook.actions.includes('QUARANTINE_IP_SUBNETS');

  const updatedTransactions = transactions.map(tx => {
    const targetedByFinding = matchedTxSet.has(tx.id);
    const targetedByIp = shouldQuarantineIps && suspiciousIpSet.has(tx.ipAddress);
    const targetedByDevice = shouldBanDevices && suspiciousDeviceSet.has(tx.device);

    if (shouldBlockTx && (targetedByFinding || targetedByIp || targetedByDevice)) {
      previousTxStates.push({
        id: tx.id,
        status: tx.status,
        annotation: tx.annotation,
        reasons: [...(tx.reasons || [])]
      });
      transactionsBlocked += 1;

      const containmentTag = `AUTO_CONTAINED [${playbook.id} // ${finding.mitreTechniqueId}]`;
      return {
        ...tx,
        status: TransactionStatus.BLOCKED,
        annotation: 'Confirmed Fraud' as const,
        reasons: Array.from(new Set([...(tx.reasons || []), containmentTag]))
      };
    }
    return tx;
  });

  if (transactionsBlocked > 0) {
    steps.push(`Frozen & blocked ${transactionsBlocked} correlated ledger transactions (${finding.mitreTechniqueId}).`);
  }

  const newQuarantinedAssets: QuarantinedAsset[] = [];

  if (shouldQuarantineIps) {
    for (const subnet of finding.suspiciousSubnets.slice(0, 6)) {
      newQuarantinedAssets.push({
        id: `QA-IP-${now.toString(36)}-${newQuarantinedAssets.length}`,
        assetType: 'IP_SUBNET',
        value: subnet,
        findingId: finding.id,
        playbookName: playbook.name,
        quarantinedAt: timeLabel,
        status: 'ACTIVE'
      });
    }
    if (finding.suspiciousSubnets.length > 0) {
      steps.push(`Quarantined ${Math.min(6, finding.suspiciousSubnets.length)} malicious IP subnets at perimeter gateway.`);
    }
  }

  if (shouldBanDevices) {
    for (const dev of finding.suspiciousDevices.slice(0, 6)) {
      newQuarantinedAssets.push({
        id: `QA-DEV-${now.toString(36)}-${newQuarantinedAssets.length}`,
        assetType: 'DEVICE_FINGERPRINT',
        value: dev,
        findingId: finding.id,
        playbookName: playbook.name,
        quarantinedAt: timeLabel,
        status: 'ACTIVE'
      });
    }
    if (finding.suspiciousDevices.length > 0) {
      steps.push(`Banned ${Math.min(6, finding.suspiciousDevices.length)} device fingerprints across payment APIs.`);
    }
  }

  if (playbook.actions.includes('ISOLATE_ACCOUNTS')) {
    for (const userId of finding.affectedUsers.slice(0, 6)) {
      newQuarantinedAssets.push({
        id: `QA-USR-${now.toString(36)}-${newQuarantinedAssets.length}`,
        assetType: 'USER_ACCOUNT',
        value: userId,
        findingId: finding.id,
        playbookName: playbook.name,
        quarantinedAt: timeLabel,
        status: 'ACTIVE'
      });
    }
    if (finding.affectedUsers.length > 0) {
      steps.push(`Isolated ${Math.min(6, finding.affectedUsers.length)} compromised accounts & revoked active session tokens.`);
    }
  }

  const newIdsRules: IdsRule[] = [];
  if (playbook.actions.includes('DEPLOY_IDS_RULES')) {
    const targetSubnets = finding.suspiciousSubnets.slice(0, 3);
    if (targetSubnets.length > 0) {
      targetSubnets.forEach((subnet, idx) => {
        newIdsRules.push({
          id: `IDS-SOAR-${now.toString(36).toUpperCase()}-${idx + 1}`,
          name: `Auto-Containment Drop: ${subnet} (${finding.mitreTechniqueId})`,
          description: `Deployed by ${playbook.name} for threat hunt finding ${finding.id} (${finding.title}).`,
          isEnabled: true,
          action: 'Block',
          threshold: 1
        });
      });
    } else {
      newIdsRules.push({
        id: `IDS-SOAR-${now.toString(36).toUpperCase()}-1`,
        name: `Auto-Containment Signature: ${finding.mitreTechniqueId}`,
        description: `Automated containment block rule deployed for ${finding.title}.`,
        isEnabled: true,
        action: 'Block',
        threshold: 1
      });
    }
    steps.push(`Deployed ${newIdsRules.length} automated IDS/IPS Block rules.`);
  }

  let newIncidentCase: Case | null = null;
  if (playbook.actions.includes('OPEN_INCIDENT_CASE')) {
    const primaryTxId = finding.matchedTxIds[0] || `HUNT-${finding.id}`;
    newIncidentCase = {
      id: `CASE-SOAR-${now.toString(36).toUpperCase()}`,
      transactionId: primaryTxId,
      status: CaseStatus.ESCALATED,
      assignedTo: analystId || 'ANALYST-01',
      openedAt: now,
      updatedAt: now,
      evidence: [
        ...finding.matchedTxIds.slice(0, 6),
        ...finding.suspiciousSubnets.slice(0, 4).map(s => `SUBNET:${s}`)
      ],
      notes: [
        `[${timeLabel}] Automated Containment (${playbook.name}) escalated finding ${finding.id} (${finding.mitreTechniqueId}).`,
        `Exposure contained: $${finding.exposureUsd.toLocaleString()} across ${finding.affectedUsers.length} accounts.`
      ]
    };
    steps.push(`Opened escalated incident case ${newIncidentCase.id} in Case Management.`);
  }

  const blockedActorIds = playbook.actions.includes('BLOCK_THREAT_ACTORS')
    ? [...finding.correlatedActorIds]
    : [];
  if (blockedActorIds.length > 0) {
    steps.push(`Blocked ${blockedActorIds.length} correlated adversary profiles in Threat Intel.`);
  }

  const executionRecord: ContainmentExecutionRecord = {
    executionId,
    timestamp: timeLabel,
    findingId: finding.id,
    findingTitle: finding.title,
    playbookId: playbook.id,
    playbookName: playbook.name,
    mode,
    latencyMs: playbook.estimatedLatencyMs,
    transactionsBlocked,
    idsRulesDeployed: newIdsRules.length,
    quarantinedAssetCount: newQuarantinedAssets.length,
    caseCreatedId: newIncidentCase?.id,
    steps,
    status: 'CONTAINED',
    rollbackSnapshot: {
      previousTxStates,
      deployedRuleIds: newIdsRules.map(r => r.id),
      quarantinedAssetIds: newQuarantinedAssets.map(a => a.id)
    }
  };

  return {
    updatedTransactions,
    newIdsRules,
    newQuarantinedAssets,
    newIncidentCase,
    blockedActorIds,
    executionRecord
  };
}

export function generateLiveThreatHuntScenario(analystId?: string): {
  transactions: Transaction[];
  intrusionEvent: IntrusionEvent;
} {
  const now = Date.now();
  const tag = now.toString(36).slice(-4).toUpperCase();

  const transactions: Transaction[] = [
    {
      id: `TX-HUNT-${tag}-A`,
      userId: `USR-CORP-${tag}-1`,
      analystId: analystId || 'ANALYST-01',
      activityType: 'transaction',
      amount: 6450,
      merchant: 'Apex Offshore Crypto Wire',
      merchantType: 'Digital Asset Liquidity',
      location: 'Offshore Relay / Bucharest',
      type: 'Cross-Border Wire',
      timestamp: now - 12000,
      card: '4539 •••• •••• 7741',
      score: 91,
      reasons: ['Credential hijack velocity spike', 'Shared /24 C2 proxy subnet', 'Headless bot session cadence'],
      status: TransactionStatus.FLAGGED,
      ipAddress: '194.26.135.42',
      geoAccuracy: 58,
      device: 'Headless-Playwright-Bot-v4',
      os: 'Linux x86_64',
      isAfterHours: true,
      accountAgeDays: 6,
      biometrics: { typingSpeed: 440, mouseJitter: 0.89, sessionDuration: 7 }
    },
    {
      id: `TX-HUNT-${tag}-B`,
      userId: `USR-CORP-${tag}-2`,
      analystId: analystId || 'ANALYST-01',
      activityType: 'transaction',
      amount: 4920,
      merchant: 'Vanguard Offshore Wire Desk',
      merchantType: 'Wire Settlement',
      location: 'Offshore Relay / Bucharest',
      type: 'Split-Wire Transfer',
      timestamp: now - 6000,
      card: '5200 •••• •••• 3109',
      score: 88,
      reasons: ['Shared /24 C2 proxy subnet', 'Mule ring synchronized egress'],
      status: TransactionStatus.FLAGGED,
      ipAddress: '194.26.135.49',
      geoAccuracy: 54,
      device: 'Headless-Playwright-Bot-v4',
      os: 'Linux x86_64',
      isAfterHours: true,
      accountAgeDays: 9,
      biometrics: { typingSpeed: 425, mouseJitter: 0.86, sessionDuration: 8 }
    }
  ];

  const intrusionEvent: IntrusionEvent = {
    id: `INT-HUNT-${tag}`,
    timestamp: now,
    type: 'Lateral Movement',
    sourceIp: '194.26.135.42',
    targetResource: '/api/v2/settlement/wire-batch',
    severity: 'Critical',
    status: 'Detected',
    details: `Coordinated session hijack and split-wire staging detected from proxy subnet 194.26.135.0/24 targeting ${transactions.length} accounts.`
  };

  return { transactions, intrusionEvent };
}
