import React, { useState } from "react";
import {
  Crosshair,
  History,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Target,
  Zap,
} from "lucide-react";
import type { SiemEvent } from "../../types";
import {
  CONTAINMENT_PLAYBOOKS,
  DEFAULT_HUNT_PRESETS,
  runThreatHunt,
  type ContainmentPlaybook,
  type HuntFinding,
  type HuntQueryPreset,
  type PlaybookExecutionRecord,
} from "../lib/threatHuntingEngine";

interface ThreatHuntingContainmentViewProps {
  siemEvents: SiemEvent[];
  analystName: string;
  onExecuteContainmentAction: (playbook: ContainmentPlaybook, target: string) => void;
  onTriggerAdversarialDrill: () => void;
}

export const ThreatHuntingContainmentView: React.FC<ThreatHuntingContainmentViewProps> = ({
  siemEvents,
  analystName,
  onExecuteContainmentAction,
  onTriggerAdversarialDrill,
}) => {
  const [selectedPreset, setSelectedPreset] = useState<HuntQueryPreset>(DEFAULT_HUNT_PRESETS[0]);
  const [customQuery, setCustomQuery] = useState("");
  const [findings, setFindings] = useState<HuntFinding[]>(() =>
    runThreatHunt(DEFAULT_HUNT_PRESETS[0], siemEvents)
  );
  const [executions, setExecutions] = useState<PlaybookExecutionRecord[]>([]);

  const handleRunPreset = (preset: HuntQueryPreset) => {
    setSelectedPreset(preset);
    setFindings(runThreatHunt(preset, siemEvents));
  };

  const handleRunCustomHunt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customQuery.trim()) return;
    const adHoc: HuntQueryPreset = {
      id: "HUNT-CUSTOM",
      name: `Custom Hunt: "${customQuery.trim()}"`,
      mitreId: "T1078",
      tactic: "Ad-Hoc Investigation",
      query: customQuery.trim(),
      description: "Analyst-defined hypothesis executed across normalized SIEM corpus.",
      severity: "HIGH",
    };
    setSelectedPreset(adHoc);
    setFindings(runThreatHunt(adHoc, siemEvents));
  };

  const handleExecutePlaybook = (playbook: ContainmentPlaybook, target: string, findingId?: string) => {
    onExecuteContainmentAction(playbook, target);
    const record: PlaybookExecutionRecord = {
      id: `EXEC-${Date.now().toString().slice(-6)}`,
      playbookId: playbook.id,
      playbookName: playbook.name,
      target,
      executedBy: analystName,
      executedAt: Date.now(),
      status: "Executed",
      rollbackSnapshotId: `SNAP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
      affectedControls: playbook.steps,
    };
    setExecutions((prev) => [record, ...prev]);
    if (findingId) {
      setFindings((prev) =>
        prev.map((f) => (f.id === findingId ? { ...f, status: "Contained" } : f))
      );
    }
  };

  const handleRollback = (execId: string) => {
    setExecutions((prev) =>
      prev.map((e) => (e.id === execId ? { ...e, status: "Rolled Back" } : e))
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <Crosshair className="w-5 h-5 text-rose-400" />
            Proactive Threat Hunting & Automated Containment
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Execute MITRE ATT&CK hypotheses across unified SIEM telemetry and trigger reversible SOAR containment playbooks.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            onTriggerAdversarialDrill();
            setTimeout(() => setFindings(runThreatHunt(DEFAULT_HUNT_PRESETS[0], siemEvents)), 120);
          }}
          className="px-3.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors"
        >
          <Zap className="w-3.5 h-3.5" /> Launch Adversarial Scenario
        </button>
      </div>

      {/* Custom Hunt Bar */}
      <form onSubmit={handleRunCustomHunt} className="bg-slate-900/70 border border-white/10 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <Target className="w-4 h-4 text-emerald-400 shrink-0" />
        <input
          type="text"
          value={customQuery}
          onChange={(e) => setCustomQuery(e.target.value)}
          placeholder="Enter threat hunt hypothesis (IP, actor ID, source:MALWARE, MITRE ID, or keyword)..."
          className="flex-1 min-w-[240px] bg-slate-950 border border-white/10 rounded-lg px-3 py-2 text-xs font-mono text-white placeholder:text-slate-500"
        />
        <button
          type="submit"
          className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
        >
          <Play className="w-3.5 h-3.5" /> Execute Hunt
        </button>
      </form>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Hunt Presets */}
        <div className="lg:col-span-5 bg-slate-900/70 border border-white/10 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 text-xs font-bold uppercase tracking-wider text-white">
            MITRE ATT&CK Hunt Packs
          </div>
          <div className="divide-y divide-white/5">
            {DEFAULT_HUNT_PRESETS.map((preset) => {
              const active = selectedPreset.id === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleRunPreset(preset)}
                  className={`w-full text-left p-4 transition-colors ${
                    active ? "bg-emerald-500/15" : "hover:bg-white/[0.03]"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-amber-300">{preset.mitreId} · {preset.tactic}</span>
                    <span className="text-rose-400 font-semibold">{preset.severity}</span>
                  </div>
                  <div className="text-xs font-bold text-white mt-1">{preset.name}</div>
                  <p className="text-[11px] text-slate-400 mt-1">{preset.description}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Findings */}
        <div className="lg:col-span-7 bg-slate-900/70 border border-white/10 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-white">
              Hunt Findings — {selectedPreset.name}
            </span>
            <span className="text-xs font-mono text-slate-400">{findings.length} hits</span>
          </div>
          <div className="divide-y divide-white/5 flex-1">
            {findings.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No telemetry hits for this hunt query. Run a different pack or launch an adversarial scenario.
              </div>
            ) : (
              findings.map((finding) => {
                const pb =
                  CONTAINMENT_PLAYBOOKS.find((p) => p.id === finding.recommendedPlaybookId) ||
                  CONTAINMENT_PLAYBOOKS[0];
                return (
                  <div key={finding.id} className="p-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-mono">
                        <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                        <span className="text-white font-semibold">{finding.title}</span>
                      </div>
                      <div className="text-[11px] font-mono text-slate-400">
                        Actor: <span className="text-slate-200">{finding.actor}</span> · IP:{" "}
                        <span className="text-cyan-300">{finding.ipAddress}</span> · MITRE:{" "}
                        <span className="text-amber-300">{finding.mitreId}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      {finding.status === "Contained" ? (
                        <span className="text-xs font-mono text-emerald-400 inline-flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5" /> Contained
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            handleExecutePlaybook(
                              pb,
                              pb.targetType === "IP" ? finding.ipAddress : finding.actor,
                              finding.id
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 text-xs font-bold"
                        >
                          Run {pb.id}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {/* Playbooks + Rollback Execution Log */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 grid grid-cols-1 md:grid-cols-2 gap-4">
          {CONTAINMENT_PLAYBOOKS.map((pb) => (
            <div key={pb.id} className="bg-slate-900/70 border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between text-[11px] font-mono">
                  <span className="text-emerald-400 font-bold">{pb.id}</span>
                  <span className="text-slate-400">SLA {pb.slaSeconds}s</span>
                </div>
                <div className="text-xs font-bold text-white mt-1">{pb.name}</div>
                <p className="text-[11px] text-slate-400 mt-1">{pb.description}</p>
              </div>
              <button
                type="button"
                onClick={() => handleExecutePlaybook(pb, pb.targetType === "IP" ? "185.220.101.4" : "USR-8821")}
                className="w-full py-1.5 rounded-lg bg-white/5 hover:bg-emerald-500/20 text-slate-200 hover:text-emerald-300 border border-white/10 text-xs font-semibold transition-colors"
              >
                Execute Playbook
              </button>
            </div>
          ))}
        </div>

        <div className="lg:col-span-5 bg-slate-900/70 border border-white/10 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-1.5">
              <History className="w-3.5 h-3.5 text-cyan-400" />
              Containment Execution & Rollback Ledger
            </span>
            <span className="text-xs font-mono text-slate-400">{executions.length}</span>
          </div>
          <div className="divide-y divide-white/5 max-h-72 overflow-y-auto">
            {executions.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No containment playbooks executed in this session yet.
              </div>
            ) : (
              executions.map((ex) => (
                <div key={ex.id} className="p-3.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <div className="text-white font-semibold truncate">{ex.playbookName}</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      Target: {ex.target} · Snapshot: {ex.rollbackSnapshotId}
                    </div>
                  </div>
                  <div className="shrink-0">
                    {ex.status === "Executed" ? (
                      <button
                        type="button"
                        onClick={() => handleRollback(ex.id)}
                        className="px-2.5 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[11px] font-semibold border border-amber-500/30 inline-flex items-center gap-1"
                      >
                        <RotateCcw className="w-3 h-3" /> Rollback
                      </button>
                    ) : (
                      <span className="text-[11px] font-mono text-slate-400">Rolled Back</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
