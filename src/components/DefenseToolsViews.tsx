import React, { useState } from "react";
import {
  Activity,
  AlertTriangle,
  Ban,
  CheckCircle2,
  Database,
  Eye,
  FileWarning,
  Globe,
  KeyRound,
  Lock,
  Network,
  Play,
  Radar,
  RefreshCcw,
  Server,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  UserX,
  Zap,
} from "lucide-react";
import type {
  AmlAlert,
  ApiEndpointRecord,
  DlpIncident,
  IdsIpsEvent,
  MalwareAlert,
  SecurityLog,
  SiemSeverity,
  ThreatIntelIndicator,
  UebaEntity,
} from "../../types";

const severityText = (sev: SiemSeverity) => {
  switch (sev) {
    case "CRITICAL":
      return "text-rose-400 font-semibold";
    case "HIGH":
      return "text-orange-400 font-semibold";
    case "MEDIUM":
      return "text-amber-400 font-medium";
    default:
      return "text-slate-400";
  }
};

// ============================================================================
// 1. MALWARE DEFENSE VIEW (EDR)
// ============================================================================
export const MalwareDefenseView: React.FC<{
  alerts: MalwareAlert[];
  onUpdateStatus: (id: string, status: MalwareAlert["status"]) => void;
  onSimulateDetection: () => void;
}> = ({ alerts, onUpdateStatus, onSimulateDetection }) => {
  const [filter, setFilter] = useState<"ALL" | MalwareAlert["status"]>("ALL");
  const visible = filter === "ALL" ? alerts : alerts.filter((a) => a.status === filter);
  const activeCount = alerts.filter((a) => a.status === "Active").length;
  const quarantinedCount = alerts.filter((a) => a.status === "Quarantined" || a.status === "Terminated").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <ShieldAlert className="w-5 h-5 text-rose-400" />
            Malware Defense & Endpoint EDR
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Real-time process telemetry, behavioral hash blocking, and instant host quarantine streamed directly to SIEM.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {(["ALL", "Active", "Quarantined", "Terminated"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilter(tab)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                filter === tab
                  ? "bg-white/15 text-white border border-white/20"
                  : "bg-white/5 text-slate-400 hover:text-white border border-white/5"
              }`}
            >
              {tab}
            </button>
          ))}
          <button
            type="button"
            onClick={onSimulateDetection}
            className="px-3.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <Zap className="w-3.5 h-3.5" /> Simulate Malware Probe
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Active Detections</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-rose-400 mt-1">{activeCount}</div>
        </div>
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Contained / Terminated</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-1">{quarantinedCount}</div>
        </div>
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Protected Endpoints</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white mt-1">1,482</div>
        </div>
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Mean Containment</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-cyan-400 mt-1">4.2s</div>
        </div>
      </div>

      <div className="bg-slate-900/70 border border-white/10 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400 bg-white/[0.02]">
              <th className="py-3 px-4">Endpoint & Process</th>
              <th className="py-3 px-4">Signature / MITRE</th>
              <th className="py-3 px-4">Actor / IP</th>
              <th className="py-3 px-4">Severity</th>
              <th className="py-3 px-4">State</th>
              <th className="py-3 px-4 text-right">Response Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-xs">
            {visible.map((alert) => (
              <tr key={alert.id} className="hover:bg-white/[0.03] transition-colors">
                <td className="py-3 px-4">
                  <div className="font-semibold text-white font-mono">{alert.endpoint}</div>
                  <div className="text-slate-400 font-mono text-[11px]">{alert.processName} · {alert.hash.slice(0, 14)}…</div>
                </td>
                <td className="py-3 px-4">
                  <div className="text-slate-200 font-medium">{alert.signature}</div>
                  <div className="text-slate-400 font-mono text-[11px]">{alert.mitreId}</div>
                </td>
                <td className="py-3 px-4 font-mono">
                  <div className="text-slate-200">{alert.actor}</div>
                  <div className="text-slate-400 text-[11px]">{alert.ipAddress}</div>
                </td>
                <td className={`py-3 px-4 font-mono ${severityText(alert.severity)}`}>{alert.severity}</td>
                <td className="py-3 px-4 font-mono text-slate-200">{alert.status}</td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(alert.id, "Quarantined")}
                      disabled={alert.status === "Quarantined"}
                      className="px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 text-amber-300 text-[11px] font-semibold border border-amber-500/30"
                    >
                      Quarantine
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(alert.id, "Terminated")}
                      disabled={alert.status === "Terminated"}
                      className="px-2.5 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 text-rose-300 text-[11px] font-semibold border border-rose-500/30"
                    >
                      Kill PID
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ============================================================================
// 2. IDS / IPS NETWORK SENSOR VIEW
// ============================================================================
export const IdsIpsView: React.FC<{
  events: IdsIpsEvent[];
  onDeployRule: (id: string, action: IdsIpsEvent["action"]) => void;
  onSimulateIntrusion: () => void;
}> = ({ events, onDeployRule, onSimulateIntrusion }) => {
  const blocked = events.filter((e) => e.action === "Blocked" || e.action === "Dropped").length;
  const critical = events.filter((e) => e.severity === "CRITICAL").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <Network className="w-5 h-5 text-cyan-400" />
            IDS / IPS Intrusion Prevention
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Deep packet inspection signatures, TLS JA4 anomaly matching, and inline edge DROP rule enforcement.
          </p>
        </div>
        <button
          type="button"
          onClick={onSimulateIntrusion}
          className="px-3.5 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors"
        >
          <Radar className="w-3.5 h-3.5" /> Trigger IDS Signature Test
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Network Alerts</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white mt-1">{events.length}</div>
        </div>
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Critical Signatures</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-rose-400 mt-1">{critical}</div>
        </div>
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Inline Dropped / Blocked</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-1">{blocked}</div>
        </div>
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Inspection Throughput</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-cyan-400 mt-1">18.4 Gbps</div>
        </div>
      </div>

      <div className="bg-slate-900/70 border border-white/10 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400 bg-white/[0.02]">
              <th className="py-3 px-4">Signature</th>
              <th className="py-3 px-4">Source IP → Destination</th>
              <th className="py-3 px-4">Protocol</th>
              <th className="py-3 px-4">Severity</th>
              <th className="py-3 px-4">Disposition</th>
              <th className="py-3 px-4 text-right">IPS Enforcement</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-xs">
            {events.map((ev) => (
              <tr key={ev.id} className="hover:bg-white/[0.03] transition-colors">
                <td className="py-3 px-4">
                  <div className="font-semibold text-white">{ev.signatureName}</div>
                  <div className="text-slate-400 font-mono text-[11px]">{ev.signatureId} · {ev.mitreId}</div>
                </td>
                <td className="py-3 px-4 font-mono">
                  <div className="text-cyan-300">{ev.sourceIp}</div>
                  <div className="text-slate-400 text-[11px]">→ {ev.destHost}:{ev.port}</div>
                </td>
                <td className="py-3 px-4 font-mono text-slate-300">{ev.protocol}</td>
                <td className={`py-3 px-4 font-mono ${severityText(ev.severity)}`}>{ev.severity}</td>
                <td className="py-3 px-4 font-mono text-slate-200">{ev.action}</td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onDeployRule(ev.id, "Blocked")}
                      disabled={ev.action === "Blocked"}
                      className="px-2.5 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 text-rose-300 text-[11px] font-semibold border border-rose-500/30"
                    >
                      Block IP
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeployRule(ev.id, "Dropped")}
                      disabled={ev.action === "Dropped"}
                      className="px-2.5 py-1 rounded bg-cyan-500/15 hover:bg-cyan-500/25 disabled:opacity-40 text-cyan-300 text-[11px] font-semibold border border-cyan-500/30"
                    >
                      Drop Flow
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ============================================================================
// 3. DLP MONITOR DASHBOARD
// ============================================================================
export const DlpMonitorDashboard: React.FC<{
  incidents: DlpIncident[];
  onEnforceAction: (id: string, action: DlpIncident["action"]) => void;
  onSimulateExfil: () => void;
}> = ({ incidents, onEnforceAction, onSimulateExfil }) => {
  const totalRecordsProtected = incidents.reduce((sum, i) => sum + i.recordCount, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <FileWarning className="w-5 h-5 text-amber-400" />
            Data Loss Prevention (DLP) Monitor
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Inspects outbound PCI PAN, PII/SSN, wire ledgers, and credential transfers across egress gateways.
          </p>
        </div>
        <button
          type="button"
          onClick={onSimulateExfil}
          className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors"
        >
          <Lock className="w-3.5 h-3.5" /> Test Egress Policy
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">DLP Policy Matches</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white mt-1">{incidents.length}</div>
        </div>
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Records Interdicted</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-400 mt-1">{totalRecordsProtected.toLocaleString()}</div>
        </div>
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Strict Block Rate</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-1">98.4%</div>
        </div>
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Active Detectors</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-cyan-400 mt-1">24</div>
        </div>
      </div>

      <div className="bg-slate-900/70 border border-white/10 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400 bg-white/[0.02]">
              <th className="py-3 px-4">Policy & Data Class</th>
              <th className="py-3 px-4">Channel</th>
              <th className="py-3 px-4">Actor / IP</th>
              <th className="py-3 px-4 text-right">Records</th>
              <th className="py-3 px-4">Severity</th>
              <th className="py-3 px-4">Disposition</th>
              <th className="py-3 px-4 text-right">Controls</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-xs">
            {incidents.map((inc) => (
              <tr key={inc.id} className="hover:bg-white/[0.03] transition-colors">
                <td className="py-3 px-4">
                  <div className="font-semibold text-white">{inc.policyName}</div>
                  <div className="text-amber-300/90 font-mono text-[11px]">{inc.dataClass}</div>
                </td>
                <td className="py-3 px-4 text-slate-300">{inc.channel}</td>
                <td className="py-3 px-4 font-mono">
                  <div className="text-slate-200">{inc.actor}</div>
                  <div className="text-slate-400 text-[11px]">{inc.ipAddress}</div>
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-white">
                  {inc.recordCount.toLocaleString()}
                </td>
                <td className={`py-3 px-4 font-mono ${severityText(inc.severity)}`}>{inc.severity}</td>
                <td className="py-3 px-4 font-mono text-slate-200">{inc.action}</td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onEnforceAction(inc.id, "Blocked")}
                      disabled={inc.action === "Blocked"}
                      className="px-2.5 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 text-rose-300 text-[11px] font-semibold border border-rose-500/30"
                    >
                      Block
                    </button>
                    <button
                      type="button"
                      onClick={() => onEnforceAction(inc.id, "Redacted")}
                      disabled={inc.action === "Redacted"}
                      className="px-2.5 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-emerald-300 text-[11px] font-semibold border border-emerald-500/30"
                    >
                      Redact
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ============================================================================
// 4. UEBA BEHAVIORAL ANALYTICS DASHBOARD
// ============================================================================
export const UebaDashboard: React.FC<{
  entities: UebaEntity[];
  onUpdateEntityStatus: (id: string, status: UebaEntity["status"]) => void;
}> = ({ entities, onUpdateEntityStatus }) => {
  const highRisk = entities.filter((e) => e.currentRiskScore >= 80).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <UserX className="w-5 h-5 text-violet-400" />
            User & Entity Behavior Analytics (UEBA)
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Peer-group baseline deviation scoring, impossible-travel detection, and automated Zero-Trust step-up enforcement.
          </p>
        </div>
        <div className="text-xs font-mono text-slate-400">
          High-Risk Entities: <span className="text-rose-400 font-bold">{highRisk}</span> / {entities.length}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {entities.map((ent) => {
          const delta = ent.currentRiskScore - ent.baselineScore;
          return (
            <div key={ent.id} className="bg-slate-900/70 border border-white/10 rounded-xl p-5 flex flex-col justify-between gap-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-mono text-sm font-bold text-white">{ent.actor}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{ent.department} · {ent.location} · {ent.ipAddress}</div>
                </div>
                <div className="text-right font-mono">
                  <div className="text-xl font-bold tabular-nums text-rose-400">{ent.currentRiskScore}</div>
                  <div className="text-[11px] text-amber-400">+{delta} vs baseline ({ent.baselineScore})</div>
                </div>
              </div>
              <div className="text-xs text-slate-200 bg-white/[0.03] border border-white/5 rounded-lg p-3">
                <span className="text-violet-400 font-semibold">Anomaly:</span> {ent.anomalyType}
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/5">
                <span className="text-xs font-mono text-slate-300">State: {ent.status}</span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateEntityStatus(ent.id, "Step-Up MFA")}
                    disabled={ent.status === "Step-Up MFA"}
                    className="px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 text-amber-300 text-[11px] font-semibold border border-amber-500/30"
                  >
                    Step-Up MFA
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateEntityStatus(ent.id, "Session Revoked")}
                    disabled={ent.status === "Session Revoked"}
                    className="px-2.5 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 text-rose-300 text-[11px] font-semibold border border-rose-500/30"
                  >
                    Revoke Session
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ============================================================================
// 5. THREAT INTEL VIEW
// ============================================================================
export const ThreatIntelView: React.FC<{
  indicators: ThreatIntelIndicator[];
  onUpdateStatus: (id: string, status: ThreatIntelIndicator["status"]) => void;
  onAddIndicator: (ioc: Omit<ThreatIntelIndicator, "id" | "firstSeen" | "hits">) => void;
}> = ({ indicators, onUpdateStatus, onAddIndicator }) => {
  const [newValue, setNewValue] = useState("");
  const [newActor, setNewActor] = useState("FIN12-Cluster");
  const [newType, setNewType] = useState<ThreatIntelIndicator["iocType"]>("IP");

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newValue.trim()) return;
    onAddIndicator({
      iocType: newType,
      value: newValue.trim(),
      threatActor: newActor.trim() || "Unknown Adversary",
      campaign: "Analyst-Submitted Watchlist",
      confidence: 92,
      severity: "HIGH",
      status: "Blocklisted",
    });
    setNewValue("");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <Globe className="w-5 h-5 text-sky-400" />
            Threat Intelligence & IOC Watchlist
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            STIX/TAXII adversary infrastructure feeds correlated continuously against Ledger, IDS/IPS, and AML flows.
          </p>
        </div>
      </div>

      <form onSubmit={handleAdd} className="bg-slate-900/70 border border-white/10 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <select
          value={newType}
          onChange={(e) => setNewType(e.target.value as ThreatIntelIndicator["iocType"])}
          className="bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white"
        >
          <option value="IP">IP Address</option>
          <option value="Domain">Domain</option>
          <option value="SHA256">SHA256 Hash</option>
          <option value="ASN">ASN</option>
          <option value="BIN Range">BIN Range</option>
        </select>
        <input
          type="text"
          value={newValue}
          onChange={(e) => setNewValue(e.target.value)}
          placeholder="Add IOC (e.g. 91.214.124.71 or malicious-pay.ru)..."
          className="flex-1 min-w-[220px] bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white font-mono placeholder:text-slate-500"
        />
        <input
          type="text"
          value={newActor}
          onChange={(e) => setNewActor(e.target.value)}
          placeholder="Threat Actor"
          className="w-44 bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder:text-slate-500"
        />
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition-colors"
        >
          Ingest & Blocklist
        </button>
      </form>

      <div className="bg-slate-900/70 border border-white/10 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400 bg-white/[0.02]">
              <th className="py-3 px-4">IOC Value</th>
              <th className="py-3 px-4">Type</th>
              <th className="py-3 px-4">Threat Actor / Campaign</th>
              <th className="py-3 px-4 text-right">Confidence</th>
              <th className="py-3 px-4 text-right">Telemetry Hits</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-xs">
            {indicators.map((ioc) => (
              <tr key={ioc.id} className="hover:bg-white/[0.03] transition-colors">
                <td className="py-3 px-4 font-mono text-sky-300 font-semibold">{ioc.value}</td>
                <td className="py-3 px-4 font-mono text-slate-300">{ioc.iocType}</td>
                <td className="py-3 px-4">
                  <div className="text-white font-medium">{ioc.threatActor}</div>
                  <div className="text-slate-400 text-[11px]">{ioc.campaign}</div>
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-400">{ioc.confidence}%</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-white">{ioc.hits}</td>
                <td className="py-3 px-4 font-mono text-slate-200">{ioc.status}</td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(ioc.id, "Blocklisted")}
                      disabled={ioc.status === "Blocklisted"}
                      className="px-2.5 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 disabled:opacity-40 text-rose-300 text-[11px] font-semibold border border-rose-500/30"
                    >
                      Blocklist
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateStatus(ioc.id, "Sinkholed")}
                      disabled={ioc.status === "Sinkholed"}
                      className="px-2.5 py-1 rounded bg-sky-500/15 hover:bg-sky-500/25 disabled:opacity-40 text-sky-300 text-[11px] font-semibold border border-sky-500/30"
                    >
                      Sinkhole
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ============================================================================
// 6. AML COMPLIANCE DASHBOARD
// ============================================================================
export const AmlDashboard: React.FC<{
  alerts: AmlAlert[];
  onUpdateSarStatus: (id: string, status: AmlAlert["sarStatus"]) => void;
}> = ({ alerts, onUpdateSarStatus }) => {
  const totalExposure = alerts.reduce((sum, a) => sum + a.amount, 0);
  const filedCount = alerts.filter((a) => a.sarStatus === "SAR Filed").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-orange-400" />
            Anti-Money Laundering (AML) & SAR Desk
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Multi-hop layering detection, structuring surveillance, OFAC corridor monitoring, and FinCEN SAR disposition.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Flagged AML Exposure</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-orange-400 mt-1">${totalExposure.toLocaleString()}</div>
        </div>
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Active AML Alerts</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white mt-1">{alerts.length}</div>
        </div>
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">SARs Filed</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-1">{filedCount}</div>
        </div>
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">OFAC Screening Latency</div>
          <div className="text-2xl font-bold font-mono tabular-nums text-cyan-400 mt-1">19ms</div>
        </div>
      </div>

      <div className="bg-slate-900/70 border border-white/10 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400 bg-white/[0.02]">
              <th className="py-3 px-4">Account & Typology</th>
              <th className="py-3 px-4">Jurisdiction Route</th>
              <th className="py-3 px-4 text-right">Amount</th>
              <th className="py-3 px-4 text-right">Risk</th>
              <th className="py-3 px-4">SAR Status</th>
              <th className="py-3 px-4 text-right">Disposition</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-xs">
            {alerts.map((a) => (
              <tr key={a.id} className="hover:bg-white/[0.03] transition-colors">
                <td className="py-3 px-4">
                  <div className="font-mono font-semibold text-white">{a.accountId}</div>
                  <div className="text-orange-300/90 text-[11px]">{a.typology}</div>
                </td>
                <td className="py-3 px-4 font-mono text-slate-300">{a.jurisdictionRoute}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-white">${a.amount.toLocaleString()}</td>
                <td className={`py-3 px-4 text-right font-mono tabular-nums ${severityText(a.severity)}`}>{a.riskScore}%</td>
                <td className="py-3 px-4 font-mono text-slate-200">{a.sarStatus}</td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onUpdateSarStatus(a.id, "SAR Drafted")}
                      disabled={a.sarStatus === "SAR Drafted" || a.sarStatus === "SAR Filed"}
                      className="px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 text-amber-300 text-[11px] font-semibold border border-amber-500/30"
                    >
                      Draft SAR
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateSarStatus(a.id, "SAR Filed")}
                      disabled={a.sarStatus === "SAR Filed"}
                      className="px-2.5 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-40 text-emerald-300 text-[11px] font-semibold border border-emerald-500/30"
                    >
                      File SAR
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ============================================================================
// 7. SECURITY HEALTH & AUDIT VIEW
// ============================================================================
export const SecurityHealthView: React.FC<{
  securityLogs: SecurityLog[];
  onRunPostureAudit: () => void;
}> = ({ securityLogs, onRunPostureAudit }) => {
  const checks = [
    { name: "CMEK AES-256-GCM Key Rotation", status: "Compliant", detail: "Cloud KMS HSM rotation verified <30d" },
    { name: "Firestore Rules & Owner-Scoped Isolation", status: "Enforced", detail: "Schema & temporal validation active" },
    { name: "Server-Side Gemini AI Proxy Isolation", status: "Active", detail: "Zero client-exposed credentials" },
    { name: "VPC Service Perimeter & mTLS Mesh", status: "Enforced", detail: "All internal scoring APIs mTLS 1.3" },
    { name: "Immutable SHA-256 Forensic Receipts", status: "Verified", detail: "100% ledger actions cryptographically hashed" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-400" />
            Security Health & Control Plane Audit
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Continuous cryptographic posture verification, KMS health, and immutable operator audit stream.
          </p>
        </div>
        <button
          type="button"
          onClick={onRunPostureAudit}
          className="px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors"
        >
          <RefreshCcw className="w-3.5 h-3.5" /> Run Posture Verification
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {checks.map((c) => (
          <div key={c.name} className="bg-slate-900/70 border border-white/10 rounded-xl p-4 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-white">{c.name}</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            </div>
            <div className="text-[11px] font-mono text-emerald-400">{c.status}</div>
            <p className="text-xs text-slate-400">{c.detail}</p>
          </div>
        ))}
      </div>

      <div className="bg-slate-900/70 border border-white/10 rounded-xl overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-300">Recent Control Plane Audit Trail</span>
          <span className="text-xs font-mono text-slate-400">{securityLogs.length} events</span>
        </div>
        <div className="divide-y divide-white/5 max-h-80 overflow-y-auto">
          {securityLogs.slice(0, 25).map((log) => (
            <div key={log.id} className="px-4 py-2.5 flex items-center justify-between gap-4 text-xs hover:bg-white/[0.02]">
              <div className="min-w-0">
                <div className="text-white font-medium truncate">{log.event}</div>
                <div className="text-slate-400 text-[11px] truncate">{log.details}</div>
              </div>
              <div className="text-right font-mono shrink-0">
                <div className={log.severity === "CRITICAL" ? "text-rose-400" : log.severity === "WARNING" ? "text-amber-400" : "text-emerald-400"}>
                  {log.severity}
                </div>
                <div className="text-[10px] text-slate-500">{new Date(log.timestamp).toLocaleTimeString()}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

// ============================================================================
// 8. API REGISTRY DASHBOARD
// ============================================================================
export const ApiRegistryDashboard: React.FC<{
  endpoints: ApiEndpointRecord[];
  onToggleStatus: (id: string, status: ApiEndpointRecord["status"]) => void;
}> = ({ endpoints, onToggleStatus }) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <Server className="w-5 h-5 text-emerald-400" />
            API Security Registry & Gateway Governance
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Inventory of active scoring, forensic, and settlement APIs with authentication enforcement and emergency rate throttling.
          </p>
        </div>
      </div>

      <div className="bg-slate-900/70 border border-white/10 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400 bg-white/[0.02]">
              <th className="py-3 px-4">Endpoint</th>
              <th className="py-3 px-4">Service</th>
              <th className="py-3 px-4">Auth</th>
              <th className="py-3 px-4 text-right">RPM</th>
              <th className="py-3 px-4 text-right">p95 Latency</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Controls</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-xs">
            {endpoints.map((ep) => (
              <tr key={ep.id} className="hover:bg-white/[0.03] transition-colors">
                <td className="py-3 px-4 font-mono">
                  <span className="text-emerald-400 font-bold mr-2">{ep.method}</span>
                  <span className="text-white">{ep.path}</span>
                </td>
                <td className="py-3 px-4 text-slate-300">{ep.service}</td>
                <td className="py-3 px-4 font-mono text-slate-300">{ep.authMode}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-white">{ep.rpm.toLocaleString()}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-cyan-300">{ep.p95Ms}ms</td>
                <td className="py-3 px-4 font-mono">
                  <span className={ep.status === "Healthy" ? "text-emerald-400" : ep.status === "Throttled" ? "text-amber-400" : "text-rose-400"}>
                    {ep.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleStatus(ep.id, ep.status === "Throttled" ? "Healthy" : "Throttled")}
                      className="px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[11px] font-semibold border border-amber-500/30"
                    >
                      {ep.status === "Throttled" ? "Restore" : "Throttle"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleStatus(ep.id, ep.status === "Blocked" ? "Healthy" : "Blocked")}
                      className="px-2.5 py-1 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-[11px] font-semibold border border-rose-500/30"
                    >
                      {ep.status === "Blocked" ? "Unblock" : "Block"}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// Re-export icons unused suppression helper not needed — clean imports only.
export { Activity, Ban, Database, Eye, KeyRound, Play, Shield, Terminal };
