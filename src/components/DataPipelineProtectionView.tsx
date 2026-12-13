import React, { useState } from "react";
import { Database, Lock, ShieldAlert, ShieldCheck, Zap } from "lucide-react";
import {
  INITIAL_FEATURE_VIEWS,
  INITIAL_PIPELINE_POLICIES,
  type FeatureViewDefinition,
  type PipelineSecurityPolicy,
} from "../lib/featureStore";
import type { SiemSearchIndex } from "../lib/indexingPipelineEngine";
import { IndexingOptimizationPanel } from "./IndexingOptimizationPanel";

interface DataPipelineProtectionViewProps {
  siemIndex: SiemSearchIndex;
  ledgerIndexBuildMs: number;
  onLogSecurityEvent: (event: string, details: string, severity?: "INFO" | "WARNING" | "CRITICAL") => void;
}

export const DataPipelineProtectionView: React.FC<DataPipelineProtectionViewProps> = ({
  siemIndex,
  ledgerIndexBuildMs,
  onLogSecurityEvent,
}) => {
  const [featureViews, setFeatureViews] = useState<FeatureViewDefinition[]>(INITIAL_FEATURE_VIEWS);
  const [policies, setPolicies] = useState<PipelineSecurityPolicy[]>(INITIAL_PIPELINE_POLICIES);
  const [lastSimResult, setLastSimResult] = useState<string | null>(null);

  const toggleQuarantine = (id: string) => {
    const target = featureViews.find((fv) => fv.id === id);
    if (!target) return;
    const nextStatus = target.status === "Quarantined" ? "Healthy" : "Quarantined";
    setFeatureViews((prev) =>
      prev.map((fv) => (fv.id === id ? { ...fv, status: nextStatus } : fv))
    );
    onLogSecurityEvent(
      `Feature View ${nextStatus}`,
      `${target.name} (${target.engine} / ${target.onlineStore}) switched to ${nextStatus}.`,
      nextStatus === "Quarantined" ? "WARNING" : "INFO"
    );
  };

  const togglePolicy = (id: string) => {
    const target = policies.find((p) => p.id === id);
    if (!target) return;
    const next = !target.enforced;
    setPolicies((prev) =>
      prev.map((p) => (p.id === id ? { ...p, enforced: next } : p))
    );
    onLogSecurityEvent(
      `Pipeline Policy ${next ? "Enforced" : "Bypassed"}`,
      `${target.name} (${target.scope}) set to ${next ? "ENFORCED" : "DISABLED"}.`,
      next ? "INFO" : "CRITICAL"
    );
  };

  const simulatePoisoningAttack = () => {
    const poisonGuard = policies.find((p) => p.id === "POL-POISON");
    const blocked = Boolean(poisonGuard?.enforced);
    if (blocked) {
      setPolicies((prev) =>
        prev.map((p) => (p.id === "POL-POISON" ? { ...p, blockedAttempts: p.blockedAttempts + 1 } : p))
      );
      setLastSimResult("BLOCKED: 4.1-sigma label-flip poisoning batch quarantined prior to Feast/Tecton materialization.");
      onLogSecurityEvent(
        "ML Poisoning Probe Blocked",
        "Statistical Label-Flip Guard rejected anomalous training batch before feature store commit.",
        "WARNING"
      );
    } else {
      setFeatureViews((prev) =>
        prev.map((fv, idx) => (idx === 0 ? { ...fv, driftScore: 0.42, status: "Degraded" } : fv))
      );
      setLastSimResult("ALERT: Poisoning guard was disabled! Drift surged on card_velocity_realtime_5m — re-enable policy immediately.");
      onLogSecurityEvent(
        "ML Pipeline Poisoning Drift Detected",
        "Unprotected ingest allowed synthetic label drift into card_velocity_realtime_5m.",
        "CRITICAL"
      );
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <Database className="w-5 h-5 text-cyan-400" />
            Data Pipeline Protection & Indexed Search Architecture
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Feast/Tecton online feature store governance, anti-poisoning controls, and live indexing/pipeline performance telemetry.
          </p>
        </div>
        <button
          type="button"
          onClick={simulatePoisoningAttack}
          className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors"
        >
          <Zap className="w-3.5 h-3.5" /> Simulate Poisoning Probe
        </button>
      </div>

      {lastSimResult && (
        <div className="bg-slate-900 border border-amber-500/30 rounded-xl px-4 py-3 text-xs text-amber-200 flex items-center justify-between gap-3">
          <span>{lastSimResult}</span>
          <button
            type="button"
            onClick={() => setLastSimResult(null)}
            className="text-slate-400 hover:text-white font-mono text-[11px]"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Indexing & Pipeline Optimization Panel */}
      <IndexingOptimizationPanel
        siemIndex={siemIndex}
        ledgerIndexBuildMs={ledgerIndexBuildMs}
      />

      {/* Feast / Tecton Feature Views */}
      <div className="bg-slate-900/70 border border-white/10 rounded-xl overflow-x-auto">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-emerald-400" />
            Protected Feature Store Views (Feast / Tecton)
          </span>
          <span className="text-xs font-mono text-slate-400">{featureViews.length} active views</span>
        </div>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400 bg-white/[0.02]">
              <th className="py-3 px-4">Feature View</th>
              <th className="py-3 px-4">Engine / Store</th>
              <th className="py-3 px-4 text-right">Freshness</th>
              <th className="py-3 px-4 text-right">PSI Drift</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-xs">
            {featureViews.map((fv) => (
              <tr key={fv.id} className="hover:bg-white/[0.03] transition-colors">
                <td className="py-3 px-4">
                  <div className="font-mono font-bold text-white">{fv.name}</div>
                  <div className="text-slate-400 text-[11px] font-mono">{fv.features.join(", ")}</div>
                </td>
                <td className="py-3 px-4 font-mono text-slate-300">
                  {fv.engine} · {fv.onlineStore}
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-cyan-300">{fv.freshnessMs}ms</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-200">{fv.driftScore.toFixed(2)}</td>
                <td className="py-3 px-4 font-mono">
                  <span className={fv.status === "Healthy" ? "text-emerald-400" : fv.status === "Degraded" ? "text-amber-400" : "text-rose-400"}>
                    {fv.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => toggleQuarantine(fv.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold border ${
                      fv.status === "Quarantined"
                        ? "bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/30"
                        : "bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border-rose-500/30"
                    }`}
                  >
                    {fv.status === "Quarantined" ? "Restore View" : "Quarantine"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Security Policies */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {policies.map((pol) => (
          <div key={pol.id} className="bg-slate-900/70 border border-white/10 rounded-xl p-4 flex items-start justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                {pol.enforced ? (
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                )}
                <span className="text-xs font-bold text-white">{pol.name}</span>
              </div>
              <p className="text-xs text-slate-400">{pol.description}</p>
              <div className="text-[11px] font-mono text-slate-500">
                Scope: {pol.scope} · Blocked Probes: {pol.blockedAttempts}
              </div>
            </div>
            <button
              type="button"
              onClick={() => togglePolicy(pol.id)}
              className={`px-3 py-1.5 rounded-lg text-[11px] font-bold shrink-0 border transition-colors ${
                pol.enforced
                  ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25"
                  : "bg-rose-500/15 text-rose-300 border-rose-500/30 hover:bg-rose-500/25"
              }`}
            >
              {pol.enforced ? "Enforced" : "Disabled"}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
