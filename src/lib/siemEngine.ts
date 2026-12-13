import type {
  AmlAlert,
  Case,
  DlpIncident,
  IdsIpsEvent,
  MalwareAlert,
  MuleAccountProfile,
  SecurityLog,
  SiemCorrelatedIncident,
  SiemCorrelationRule,
  SiemEvent,
  SiemSeverity,
  SiemSource,
  ThreatIntelIndicator,
  Transaction,
  UebaEntity,
} from "../../types";
import { CaseStatus, TransactionStatus } from "../../types";

export const DEFAULT_SIEM_CORRELATION_RULES: SiemCorrelationRule[] = [
  {
    id: "CORR-01",
    name: "Multi-Stage Account Takeover & Wire Exfiltration",
    description: "Correlates high-risk ledger wire/transfer with UEBA anomaly or IDS intrusion from the same actor/IP.",
    severity: "CRITICAL",
    mitreTactic: "TA0001 / TA0010 Exfiltration",
    requiredSources: ["LEDGER", "UEBA"],
    enabled: true,
    windowMinutes: 30,
  },
  {
    id: "CORR-02",
    name: "Malware C2 Beacon + Credential/PAN Data Egress",
    description: "Links endpoint malware detections with DLP egress violations or Threat Intel IOCs.",
    severity: "CRITICAL",
    mitreTactic: "TA0011 Command & Control",
    requiredSources: ["MALWARE", "DLP"],
    enabled: true,
    windowMinutes: 45,
  },
  {
    id: "CORR-03",
    name: "Network Intrusion Preceding High-Risk Financial Movement",
    description: "Detects IDS/IPS signature triggers followed by flagged transactions or AML structuring.",
    severity: "HIGH",
    mitreTactic: "TA0008 Lateral Movement",
    requiredSources: ["IDS_IPS", "LEDGER"],
    enabled: true,
    windowMinutes: 20,
  },
  {
    id: "CORR-04",
    name: "Sanctioned Infrastructure & Cross-Border Layering",
    description: "Combines Threat Intel blocklisted IPs with AML layering alerts.",
    severity: "CRITICAL",
    mitreTactic: "TA0040 Financial Impact",
    requiredSources: ["THREAT_INTEL", "AML"],
    enabled: true,
    windowMinutes: 60,
  },
  {
    id: "CORR-05",
    name: "Privileged Audit Tampering During Active Anomaly",
    description: "Triggers when critical security audit changes coincide with DLP or UEBA alerts.",
    severity: "HIGH",
    mitreTactic: "TA0005 Defense Evasion",
    requiredSources: ["SECURITY_AUDIT", "DLP"],
    enabled: true,
    windowMinutes: 30,
  },
  {
    id: "CORR-06",
    name: "Money Mule Fan-In & Rapid Pass-Through Ring",
    description: "Correlates high-velocity mule pass-through accounts with linked ledger wire/P2P movements.",
    severity: "CRITICAL",
    mitreTactic: "TA0040 Financial Exfiltration",
    requiredSources: ["MULE", "LEDGER"],
    enabled: true,
    windowMinutes: 45,
  },
];

export const SIEM_SOURCE_META: Record<
  SiemSource,
  { label: string; shortLabel: string; accent: string }
> = {
  LEDGER: { label: "Unified Activity Ledger", shortLabel: "Ledger", accent: "text-emerald-400" },
  IDS_IPS: { label: "IDS / IPS Network Sensor", shortLabel: "IDS/IPS", accent: "text-cyan-400" },
  MALWARE: { label: "Malware Defense EDR", shortLabel: "Malware", accent: "text-rose-400" },
  DLP: { label: "DLP Monitor", shortLabel: "DLP", accent: "text-amber-400" },
  UEBA: { label: "UEBA Behavioral Engine", shortLabel: "UEBA", accent: "text-violet-400" },
  THREAT_INTEL: { label: "Threat Intel Feeds", shortLabel: "Threat Intel", accent: "text-sky-400" },
  AML: { label: "AML Compliance Engine", shortLabel: "AML", accent: "text-orange-400" },
  MULE: { label: "Money Mule Detection", shortLabel: "Mule", accent: "text-fuchsia-400" },
  SECURITY_AUDIT: { label: "Security Health & Audit", shortLabel: "Audit", accent: "text-slate-300" },
};

export interface SiemSourceBundle {
  transactions: Transaction[];
  idsEvents: IdsIpsEvent[];
  malwareAlerts: MalwareAlert[];
  dlpIncidents: DlpIncident[];
  uebaEntities: UebaEntity[];
  threatIntel: ThreatIntelIndicator[];
  amlAlerts: AmlAlert[];
  muleAccounts?: MuleAccountProfile[];
  securityLogs: SecurityLog[];
}

const scoreToSeverity = (score: number): SiemSeverity => {
  if (score >= 85) return "CRITICAL";
  if (score >= 65) return "HIGH";
  if (score >= 40) return "MEDIUM";
  return "LOW";
};

export function normalizePlatformTelemetryToSiem(bundle: SiemSourceBundle): SiemEvent[] {
  const events: SiemEvent[] = [];

  for (const tx of bundle.transactions) {
    events.push({
      id: `SIEM-TX-${tx.id}`,
      timestamp: tx.timestamp,
      source: "LEDGER",
      severity:
        tx.status === TransactionStatus.BLOCKED
          ? "CRITICAL"
          : tx.status === TransactionStatus.FLAGGED
          ? scoreToSeverity(Math.max(tx.score, 68))
          : scoreToSeverity(tx.score),
      category: tx.activityType === "login" ? "Identity Auth" : tx.type,
      title:
        tx.activityType === "login"
          ? `Login Telemetry: ${tx.userId} (${tx.location})`
          : `${tx.type} $${tx.amount.toLocaleString()} at ${tx.merchant}`,
      description:
        tx.reasons && tx.reasons.length > 0
          ? `${tx.reasons.join("; ")} · Device: ${tx.device} (${tx.os})`
          : `Standard ${tx.merchantType} settlement from ${tx.location} via ${tx.device}`,
      actor: tx.userId,
      ipAddress: tx.ipAddress || "0.0.0.0",
      entity: tx.merchant,
      mitreTechnique: tx.activityType === "login" ? "T1078" : "T1657",
      riskScore: tx.score,
      status: tx.status.toUpperCase(),
      linkedTransactionId: tx.id,
      rawPayload: {
        txId: tx.id,
        amount: tx.amount,
        merchant: tx.merchant,
        card: tx.card,
        location: tx.location,
        score: tx.score,
        status: tx.status,
      },
    });
  }

  for (const ev of bundle.idsEvents) {
    events.push({
      id: `SIEM-IDS-${ev.id}`,
      timestamp: ev.timestamp,
      source: "IDS_IPS",
      severity: ev.severity,
      category: `Network ${ev.protocol}`,
      title: `${ev.signatureId}: ${ev.signatureName}`,
      description: `${ev.action} packet from ${ev.sourceIp} targeting ${ev.destHost}:${ev.port} (${ev.protocol})`,
      actor: ev.actor,
      ipAddress: ev.sourceIp,
      entity: `${ev.destHost}:${ev.port}`,
      mitreTechnique: ev.mitreId,
      riskScore: ev.severity === "CRITICAL" ? 95 : ev.severity === "HIGH" ? 80 : 52,
      status: ev.action,
      rawPayload: { ...ev },
    });
  }

  for (const alert of bundle.malwareAlerts) {
    events.push({
      id: `SIEM-MAL-${alert.id}`,
      timestamp: alert.timestamp,
      source: "MALWARE",
      severity: alert.severity,
      category: "Endpoint EDR",
      title: `${alert.signature} on ${alert.endpoint}`,
      description: `Process ${alert.processName} matched SHA256 ${alert.hash.slice(0, 16)}… · State: ${alert.status}`,
      actor: alert.actor,
      ipAddress: alert.ipAddress,
      entity: alert.endpoint,
      mitreTechnique: alert.mitreId,
      riskScore: alert.severity === "CRITICAL" ? 96 : alert.severity === "HIGH" ? 82 : 55,
      status: alert.status,
      rawPayload: { ...alert },
    });
  }

  for (const dlp of bundle.dlpIncidents) {
    events.push({
      id: `SIEM-DLP-${dlp.id}`,
      timestamp: dlp.timestamp,
      source: "DLP",
      severity: dlp.severity,
      category: dlp.dataClass,
      title: `${dlp.policyName} (${dlp.recordCount.toLocaleString()} records)`,
      description: `${dlp.action} egress via ${dlp.channel} involving ${dlp.dataClass} dataset`,
      actor: dlp.actor,
      ipAddress: dlp.ipAddress,
      entity: dlp.channel,
      mitreTechnique: "T1041",
      riskScore: dlp.severity === "CRITICAL" ? 93 : dlp.severity === "HIGH" ? 78 : 50,
      status: dlp.action,
      rawPayload: { ...dlp },
    });
  }

  for (const ueba of bundle.uebaEntities) {
    events.push({
      id: `SIEM-UEBA-${ueba.id}`,
      timestamp: ueba.lastSeen,
      source: "UEBA",
      severity: ueba.severity,
      category: "Behavioral Drift",
      title: `${ueba.actor}: ${ueba.anomalyType}`,
      description: `Risk jumped from baseline ${ueba.baselineScore} to ${ueba.currentRiskScore} (${ueba.department}, ${ueba.location})`,
      actor: ueba.actor,
      ipAddress: ueba.ipAddress,
      entity: ueba.department,
      mitreTechnique: "T1078.004",
      riskScore: ueba.currentRiskScore,
      status: ueba.status,
      rawPayload: { ...ueba },
    });
  }

  for (const ioc of bundle.threatIntel) {
    events.push({
      id: `SIEM-TI-${ioc.id}`,
      timestamp: ioc.firstSeen,
      source: "THREAT_INTEL",
      severity: ioc.severity,
      category: `IOC ${ioc.iocType}`,
      title: `${ioc.threatActor} — ${ioc.value}`,
      description: `Campaign "${ioc.campaign}" (${ioc.confidence}% confidence, ${ioc.hits} telemetry hits)`,
      actor: ioc.threatActor,
      ipAddress: ioc.iocType === "IP" ? ioc.value : "185.220.101.4",
      entity: ioc.campaign,
      mitreTechnique: "T1583",
      riskScore: Math.min(99, ioc.confidence),
      status: ioc.status,
      rawPayload: { ...ioc },
    });
  }

  for (const aml of bundle.amlAlerts) {
    events.push({
      id: `SIEM-AML-${aml.id}`,
      timestamp: aml.timestamp,
      source: "AML",
      severity: aml.severity,
      category: aml.typology,
      title: `${aml.typology}: $${aml.amount.toLocaleString()}`,
      description: `Corridor ${aml.jurisdictionRoute} · Account ${aml.accountId} · ${aml.sarStatus}`,
      actor: aml.accountId,
      ipAddress: aml.ipAddress,
      entity: aml.jurisdictionRoute,
      mitreTechnique: "T1657",
      riskScore: aml.riskScore,
      status: aml.sarStatus,
      rawPayload: { ...aml },
    });
  }

  for (const mule of bundle.muleAccounts || []) {
    events.push({
      id: `SIEM-MULE-${mule.id}`,
      timestamp: mule.lastActivity,
      source: "MULE",
      severity: scoreToSeverity(mule.muleScore),
      category: mule.typology,
      title: `Mule Ring ${mule.ringId}: ${mule.accountId} (${mule.passThroughRatioPct}% pass-through)`,
      description: `${mule.typology} · ${mule.avgDwellMinutes}m dwell · ${mule.fanInSenders} senders → ${mule.fanOutRecipients} exits · $${mule.inboundVolume.toLocaleString()} inbound · Device ${mule.sharedDeviceHash}`,
      actor: mule.accountId,
      ipAddress: mule.ipAddress,
      entity: mule.ringId,
      mitreTechnique: "T1657",
      riskScore: mule.muleScore,
      status: mule.status.toUpperCase(),
      linkedTransactionId: mule.linkedTransactionIds[0],
      rawPayload: { ...mule },
    });
  }

  for (const log of bundle.securityLogs) {
    const severity: SiemSeverity =
      log.severity === "CRITICAL" ? "CRITICAL" : log.severity === "WARNING" ? "HIGH" : "LOW";
    events.push({
      id: `SIEM-AUD-${log.id}`,
      timestamp: log.timestamp,
      source: "SECURITY_AUDIT",
      severity,
      category: "Control Plane Audit",
      title: log.event,
      description: log.details,
      actor: log.analystId || "SYSTEM",
      ipAddress: log.ipAddress || "10.0.0.1",
      entity: "DEFINE-CONTROL-PLANE",
      mitreTechnique: "T1562",
      riskScore: severity === "CRITICAL" ? 90 : severity === "HIGH" ? 65 : 22,
      status: log.severity,
      rawPayload: { ...log },
    });
  }

  events.sort((a, b) => b.timestamp - a.timestamp);
  return events;
}

export function evaluateSiemCorrelations(
  events: SiemEvent[],
  rules: SiemCorrelationRule[],
  containedIds: Set<string>,
  escalatedMap: Record<string, string>
): SiemCorrelatedIncident[] {
  const incidents: SiemCorrelatedIncident[] = [];
  const activeRules = rules.filter((r) => r.enabled);

  // Group high-signal events by shared actor or shared non-loopback IP
  const buckets = new Map<string, SiemEvent[]>();
  for (const ev of events) {
    if (ev.riskScore < 50 && ev.severity === "LOW") continue;
    const keys = new Set<string>();
    if (ev.actor && ev.actor !== "SYSTEM") keys.add(`actor:${ev.actor}`);
    if (ev.ipAddress && ev.ipAddress !== "0.0.0.0" && ev.ipAddress !== "10.0.0.1") {
      keys.add(`ip:${ev.ipAddress}`);
    }
    for (const key of keys) {
      const list = buckets.get(key) || [];
      list.push(ev);
      buckets.set(key, list);
    }
  }

  const emittedKeys = new Set<string>();

  for (const rule of activeRules) {
    for (const [bucketKey, bucketEvents] of buckets.entries()) {
      const presentSources = new Set(bucketEvents.map((e) => e.source));
      const matchesAll = rule.requiredSources.every((src) => presentSources.has(src));
      if (!matchesAll) continue;

      const sorted = [...bucketEvents].sort((a, b) => b.timestamp - a.timestamp);
      const newest = sorted[0].timestamp;
      const oldest = sorted[sorted.length - 1].timestamp;
      const anchor = sorted[0];
      const incId = `INC-${rule.id}-${bucketKey.replace(/[^a-zA-Z0-9]/g, "")}`;

      if (emittedKeys.has(incId)) continue;
      emittedKeys.add(incId);

      const distinctSources = Array.from(presentSources);
      incidents.push({
        id: incId,
        ruleId: rule.id,
        ruleName: rule.name,
        severity: rule.severity,
        mitreTactic: rule.mitreTactic,
        actor: anchor.actor,
        ipAddress: anchor.ipAddress,
        sources: distinctSources,
        eventIds: sorted.slice(0, 12).map((e) => e.id),
        eventCount: sorted.length,
        firstSeen: oldest,
        lastSeen: newest,
        summary: `${sorted.length} linked events across ${distinctSources.join(", ")} for ${anchor.actor} (${anchor.ipAddress}).`,
        contained: containedIds.has(incId),
        escalatedCaseId: escalatedMap[incId],
      });
    }
  }

  incidents.sort((a, b) => b.lastSeen - a.lastSeen);
  return incidents;
}

export function formatSiemEventAsCef(event: SiemEvent): string {
  const sevNum =
    event.severity === "CRITICAL" ? 10 : event.severity === "HIGH" ? 8 : event.severity === "MEDIUM" ? 5 : 2;
  const cleanTitle = event.title.replace(/\|/g, "/");
  const cleanDesc = event.description.replace(/=/g, ":").replace(/\n/g, " ");
  return `CEF:0|DefineAPlus|EnterpriseSIEM|4.2|${event.source}|${cleanTitle}|${sevNum}|src=${event.ipAddress} suser=${event.actor} dst=${event.entity} cs1=${event.mitreTechnique || "N/A"} cs1Label=MITRE cn1=${event.riskScore} cn1Label=RiskScore msg=${cleanDesc}`;
}

export function exportSiemEventsToCsv(events: SiemEvent[]): string {
  const headers = [
    "ID",
    "Timestamp",
    "Source",
    "Severity",
    "Category",
    "Title",
    "Actor",
    "IP",
    "Entity",
    "MITRE",
    "RiskScore",
    "Status",
  ];
  const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const rows = events.map((e) =>
    [
      e.id,
      new Date(e.timestamp).toISOString(),
      e.source,
      e.severity,
      e.category,
      e.title,
      e.actor,
      e.ipAddress,
      e.entity,
      e.mitreTechnique || "",
      e.riskScore,
      e.status,
    ]
      .map(esc)
      .join(",")
  );
  return [headers.join(","), ...rows].join("\n");
}

export function buildCaseFromSiemIncident(
  incident: SiemCorrelatedIncident,
  analystId: string
): Case {
  const now = Date.now();
  return {
    id: `CASE-SIEM-${now.toString().slice(-6)}`,
    transactionId: incident.eventIds[0] || incident.id,
    status: CaseStatus.ESCALATED,
    assignedTo: analystId,
    openedAt: now,
    updatedAt: now,
    evidence: incident.eventIds,
    notes: [
      `[SIEM ESCALATION] ${incident.ruleName} (${incident.ruleId})`,
      `MITRE Tactic: ${incident.mitreTactic}`,
      `Correlated Sources: ${incident.sources.join(", ")}`,
      `Primary Actor: ${incident.actor} · Source IP: ${incident.ipAddress}`,
    ],
  };
}
