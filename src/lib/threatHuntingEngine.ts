import type { SiemEvent, SiemSeverity } from "../../types";

export interface HuntQueryPreset {
  id: string;
  name: string;
  mitreId: string;
  tactic: string;
  query: string;
  description: string;
  severity: SiemSeverity;
}

export interface HuntFinding {
  id: string;
  queryId: string;
  title: string;
  mitreId: string;
  severity: SiemSeverity;
  actor: string;
  ipAddress: string;
  matchedEventIds: string[];
  detectedAt: number;
  status: "Open" | "Contained" | "Dismissed";
  recommendedPlaybookId: string;
}

export interface ContainmentPlaybook {
  id: string;
  name: string;
  description: string;
  targetType: "IP" | "Actor" | "Endpoint" | "Pipeline";
  slaSeconds: number;
  steps: string[];
  autoRollbackSupported: boolean;
}

export interface PlaybookExecutionRecord {
  id: string;
  playbookId: string;
  playbookName: string;
  target: string;
  executedBy: string;
  executedAt: number;
  status: "Executed" | "Rolled Back";
  rollbackSnapshotId: string;
  affectedControls: string[];
}

export const DEFAULT_HUNT_PRESETS: HuntQueryPreset[] = [
  {
    id: "HUNT-01",
    name: "Tor Exit & High-Value Wire Velocity",
    mitreId: "T1090.003",
    tactic: "Command & Control",
    query: "185.220.101.4",
    description: "Hunts for anonymized Tor exit infrastructure coupled with financial movement or IDS alerts.",
    severity: "CRITICAL",
  },
  {
    id: "HUNT-02",
    name: "Credential Stuffing & Impossible Travel",
    mitreId: "T1110.004",
    tactic: "Credential Access",
    query: "source:UEBA",
    description: "Identifies accounts with behavioral score spikes exceeding baseline risk by >45 points.",
    severity: "HIGH",
  },
  {
    id: "HUNT-03",
    name: "Sensitive PAN/PII Bulk Exfiltration",
    mitreId: "T1041",
    tactic: "Exfiltration",
    query: "source:DLP",
    description: "Locates unapproved outbound transfers of PCI/PII datasets across HTTPS or cloud storage.",
    severity: "CRITICAL",
  },
  {
    id: "HUNT-04",
    name: "Cross-Border Structuring & Shell Corridors",
    mitreId: "T1657",
    tactic: "Financial Theft",
    query: "source:AML",
    description: "Surfaces rapid multi-hop layering transactions below regulatory reporting thresholds.",
    severity: "HIGH",
  },
  {
    id: "HUNT-05",
    name: "Endpoint Loader & Memory Injection",
    mitreId: "T1055",
    tactic: "Defense Evasion",
    query: "source:MALWARE",
    description: "Finds unsigned endpoint processes injecting into payment gateway or browser processes.",
    severity: "CRITICAL",
  },
];

export const CONTAINMENT_PLAYBOOKS: ContainmentPlaybook[] = [
  {
    id: "PB-NET-ISOLATE",
    name: "Edge Firewall IP Block + IDS Drop Rule",
    description: "Pushes immediate CIDR block to WAF/IDS sensors and terminates active TCP sessions.",
    targetType: "IP",
    slaSeconds: 4,
    steps: [
      "Snapshot current WAF/IDS ACL policy",
      "Deploy DROP rule for target source IP across edge PoPs",
      "Terminate active TLS/HTTPS connections",
      "Emit signed audit receipt to SIEM",
    ],
    autoRollbackSupported: true,
  },
  {
    id: "PB-IAM-REVOKE",
    name: "Zero-Trust Session Revocation & Card Freeze",
    description: "Revokes OAuth/JWT tokens, forces hardware MFA step-up, and holds outbound wires.",
    targetType: "Actor",
    slaSeconds: 3,
    steps: [
      "Capture current identity session & entitlement snapshot",
      "Invalidate active bearer tokens and refresh grants",
      "Place temporary velocity hold on associated payment instruments",
      "Notify SOC case queue",
    ],
    autoRollbackSupported: true,
  },
  {
    id: "PB-EDR-QUARANTINE",
    name: "EDR Host Quarantine & Process Termination",
    description: "Isolates compromised host to management VLAN and suspends malicious process tree.",
    targetType: "Endpoint",
    slaSeconds: 6,
    steps: [
      "Dump volatile process handle metadata",
      "Suspend suspicious PID tree and block SHA256 globally",
      "Restrict host NIC to SOC forensic VLAN",
      "Sync quarantine state with Malware Defense",
    ],
    autoRollbackSupported: true,
  },
  {
    id: "PB-DLP-LOCKDOWN",
    name: "DLP Egress Lockdown & Token Rotation",
    description: "Blocks sensitive data export channel and rotates exposed service account secrets.",
    targetType: "Pipeline",
    slaSeconds: 5,
    steps: [
      "Snapshot DLP egress rule table",
      "Enable strict redaction & block mode on channel",
      "Trigger KMS key / API token rotation",
      "Record immutable compliance evidence",
    ],
    autoRollbackSupported: true,
  },
];

export function runThreatHunt(
  preset: HuntQueryPreset,
  siemEvents: SiemEvent[]
): HuntFinding[] {
  const q = preset.query.toLowerCase();
  const matched = siemEvents.filter((ev) => {
    if (q.startsWith("source:")) {
      return ev.source.toLowerCase() === q.slice(7);
    }
    const blob = `${ev.title} ${ev.description} ${ev.actor} ${ev.ipAddress} ${ev.entity} ${ev.category} ${ev.mitreTechnique || ""}`.toLowerCase();
    return blob.includes(q);
  });

  if (matched.length === 0) return [];

  // Group matched events by actor
  const byActor = new Map<string, SiemEvent[]>();
  for (const ev of matched) {
    const key = ev.actor || ev.ipAddress;
    const list = byActor.get(key) || [];
    list.push(ev);
    byActor.set(key, list);
  }

  const findings: HuntFinding[] = [];
  let idx = 1;
  for (const [actor, group] of byActor.entries()) {
    const top = group[0];
    const recommendedPlaybookId =
      preset.id === "HUNT-05"
        ? "PB-EDR-QUARANTINE"
        : preset.id === "HUNT-03"
        ? "PB-DLP-LOCKDOWN"
        : preset.id === "HUNT-02"
        ? "PB-IAM-REVOKE"
        : "PB-NET-ISOLATE";

    findings.push({
      id: `FIND-${preset.id}-${idx++}`,
      queryId: preset.id,
      title: `${preset.name} — ${actor} (${group.length} signals)`,
      mitreId: preset.mitreId,
      severity: top.severity,
      actor: top.actor,
      ipAddress: top.ipAddress,
      matchedEventIds: group.map((g) => g.id),
      detectedAt: top.timestamp,
      status: "Open",
      recommendedPlaybookId,
    });
  }

  return findings;
}
