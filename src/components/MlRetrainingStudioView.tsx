import React, { useMemo, useState } from "react";
import {
  BrainCircuit,
  CheckCircle2,
  Cpu,
  Play,
  RefreshCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import {
  INITIAL_FRAUD_VECTORS,
  INITIAL_MODEL_VERSIONS,
  simulateModelRetraining,
  type FraudVectorCluster,
  type ModelCandidateVersion,
  type RetrainingConfig,
} from "../lib/mlRetrainingEngine";
import type { Transaction } from "../../types";

interface MlRetrainingStudioViewProps {
  transactions: Transaction[];
  onLogSecurityEvent: (event: string, details: string, severity?: "INFO" | "WARNING" | "CRITICAL") => void;
}

export const MlRetrainingStudioView: React.FC<MlRetrainingStudioViewProps> = ({
  transactions,
  onLogSecurityEvent,
}) => {
  const [vectors, setVectors] = useState<FraudVectorCluster[]>(INITIAL_FRAUD_VECTORS);
  const [versions, setVersions] = useState<ModelCandidateVersion[]>(INITIAL_MODEL_VERSIONS);
  const [isTraining, setIsTraining] = useState(false);
  const [config, setConfig] = useState<RetrainingConfig>({
    fpPenaltyWeight: 2.6,
    decisionThreshold: 0.76,
    hardNegativeMining: true,
    focalLossGamma: 2.2,
    smoteBalanceRatio: 0.35,
    driftWindowDays: 14,
  });

  const feedbackCounts = useMemo(() => {
    let falsePositives = 0;
    let confirmedFraud = 0;
    for (const tx of transactions) {
      if (tx.annotation === "False Positive") falsePositives++;
      if (tx.annotation === "Confirmed Fraud" || tx.annotation === "Critical") confirmedFraud++;
    }
    return { falsePositives, confirmedFraud };
  }, [transactions]);

  const champion = useMemo(
    () => versions.find((v) => v.status === "Champion") || versions[0],
    [versions]
  );

  const toggleVector = (id: string) => {
    setVectors((prev) =>
      prev.map((v) => (v.id === id ? { ...v, selectedForTraining: !v.selectedForTraining } : v))
    );
  };

  const handleRunRetraining = () => {
    if (isTraining) return;
    setIsTraining(true);
    setTimeout(() => {
      const candidate = simulateModelRetraining(
        vectors,
        config,
        feedbackCounts.falsePositives,
        feedbackCounts.confirmedFraud,
        champion
      );
      setVersions((prev) => [candidate, ...prev]);
      setIsTraining(false);
      onLogSecurityEvent(
        "ML Model Retraining Completed",
        `Built challenger ${candidate.version}: Precision ${candidate.precision}%, Recall ${candidate.recall}%, FPR ${candidate.falsePositiveRate}%.`,
        "INFO"
      );
    }, 650);
  };

  const handlePromoteCandidate = (versionId: string) => {
    setVersions((prev) =>
      prev.map((v) => {
        if (v.version === versionId) return { ...v, status: "Champion" };
        if (v.status === "Champion") return { ...v, status: "Archived" };
        return v;
      })
    );
    onLogSecurityEvent(
      "ML Champion Promoted to Production",
      `Promoted ${versionId} to active fraud scoring traffic with hard-negative FP calibration.`,
      "WARNING"
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <BrainCircuit className="w-5 h-5 text-emerald-400" />
            ML Model Retraining Studio
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Retrain production fraud ensembles on emerging attack vectors while calibrating hard-negative mining to minimize false positives.
          </p>
        </div>
        <button
          type="button"
          onClick={handleRunRetraining}
          disabled={isTraining || !vectors.some((v) => v.selectedForTraining)}
          className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-xs font-bold flex items-center gap-2 transition-colors"
        >
          {isTraining ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
          {isTraining ? "Training Challenger Ensemble..." : "Launch Retraining Run"}
        </button>
      </div>

      {/* Champion KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Active Champion</div>
          <div className="text-sm font-bold font-mono text-emerald-400 mt-1 truncate">{champion.version}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">p99 {champion.p99LatencyMs}ms</div>
        </div>
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Precision / Recall</div>
          <div className="text-xl font-bold font-mono tabular-nums text-white mt-1">
            {champion.precision}% / {champion.recall}%
          </div>
        </div>
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <TrendingDown className="w-3.5 h-3.5 text-emerald-400" /> False Positive Rate
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-emerald-400 mt-1">
            {champion.falsePositiveRate}%
          </div>
        </div>
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400 flex items-center gap-1">
            <TrendingUp className="w-3.5 h-3.5 text-cyan-400" /> Emerging Vector Coverage
          </div>
          <div className="text-xl font-bold font-mono tabular-nums text-cyan-400 mt-1">
            {champion.emergingVectorCoverage}%
          </div>
        </div>
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Live Analyst Labels</div>
          <div className="text-sm font-mono tabular-nums text-white mt-1">
            {feedbackCounts.falsePositives} FP · {feedbackCounts.confirmedFraud} Fraud
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">Injected into next epoch</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Emerging Fraud Vectors Selection */}
        <div className="lg:col-span-7 bg-slate-900/70 border border-white/10 rounded-xl overflow-hidden">
          <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              Emerging Fraud Vector Clusters
            </span>
            <span className="text-xs font-mono text-slate-400">
              {vectors.filter((v) => v.selectedForTraining).length} / {vectors.length} selected
            </span>
          </div>
          <div className="divide-y divide-white/5">
            {vectors.map((vec) => (
              <label
                key={vec.id}
                className="flex items-start gap-3 p-4 hover:bg-white/[0.02] cursor-pointer transition-colors"
              >
                <input
                  type="checkbox"
                  checked={vec.selectedForTraining}
                  onChange={() => toggleVector(vec.id)}
                  className="mt-1 accent-emerald-500 w-4 h-4"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white">{vec.name}</span>
                    <span className="text-[11px] font-mono text-amber-400">+{vec.emergenceRatePct}% drift</span>
                  </div>
                  <div className="text-[11px] text-slate-400 mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono">
                    <span>Category: {vec.category}</span>
                    <span>Samples: {vec.sampleCount.toLocaleString()}</span>
                    <span>Current Recall: {vec.currentRecall}%</span>
                    <span>FP Impact: +{vec.falsePositiveImpact}%</span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1 font-mono truncate">
                    Features: {vec.topFeatures.join(", ")}
                  </div>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* False-Positive Minimization Hyperparameters */}
        <div className="lg:col-span-5 bg-slate-900/70 border border-white/10 rounded-xl p-5 space-y-4">
          <div className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2 border-b border-white/10 pb-3">
            <Sliders className="w-4 h-4 text-emerald-400" />
            False-Positive Minimization & Calibration
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-300">False Positive Penalty Weight</span>
                <span className="font-mono text-emerald-400">{config.fpPenaltyWeight.toFixed(1)}x</span>
              </div>
              <input
                type="range"
                min={1.0}
                max={5.0}
                step={0.1}
                value={config.fpPenaltyWeight}
                onChange={(e) => setConfig((c) => ({ ...c, fpPenaltyWeight: Number(e.target.value) }))}
                className="w-full accent-emerald-500"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-300">Decision Threshold (Precision Guard)</span>
                <span className="font-mono text-cyan-400">{config.decisionThreshold.toFixed(2)}</span>
              </div>
              <input
                type="range"
                min={0.55}
                max={0.92}
                step={0.01}
                value={config.decisionThreshold}
                onChange={(e) => setConfig((c) => ({ ...c, decisionThreshold: Number(e.target.value) }))}
                className="w-full accent-cyan-500"
              />
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-300">Focal Loss Gamma (Hard Emerging Patterns)</span>
                <span className="font-mono text-amber-400">{config.focalLossGamma.toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={1.0}
                max={3.5}
                step={0.1}
                value={config.focalLossGamma}
                onChange={(e) => setConfig((c) => ({ ...c, focalLossGamma: Number(e.target.value) }))}
                className="w-full accent-amber-500"
              />
            </div>

            <label className="flex items-center justify-between pt-2 border-t border-white/10 cursor-pointer">
              <div>
                <div className="text-slate-200 font-semibold">Hard-Negative Mining (Analyst FP Corpus)</div>
                <div className="text-[11px] text-slate-400">Upweights legitimate high-value transactions previously flagged</div>
              </div>
              <input
                type="checkbox"
                checked={config.hardNegativeMining}
                onChange={(e) => setConfig((c) => ({ ...c, hardNegativeMining: e.target.checked }))}
                className="accent-emerald-500 w-4 h-4"
              />
            </label>
          </div>
        </div>
      </div>

      {/* Model Registry Table */}
      <div className="bg-slate-900/70 border border-white/10 rounded-xl overflow-x-auto">
        <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-white flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyan-400" />
            Champion / Challenger Model Registry
          </span>
        </div>
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400 bg-white/[0.02]">
              <th className="py-3 px-4">Version & Architecture</th>
              <th className="py-3 px-4 text-right">Precision</th>
              <th className="py-3 px-4 text-right">Recall</th>
              <th className="py-3 px-4 text-right">FPR</th>
              <th className="py-3 px-4 text-right">Vector Cov.</th>
              <th className="py-3 px-4">Stage</th>
              <th className="py-3 px-4 text-right">Deployment</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5 text-xs">
            {versions.map((v) => (
              <tr key={v.version} className="hover:bg-white/[0.03] transition-colors">
                <td className="py-3 px-4">
                  <div className="font-mono font-bold text-white">{v.version}</div>
                  <div className="text-slate-400 text-[11px]">{v.architecture} · {v.notes}</div>
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-white">{v.precision}%</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-white">{v.recall}%</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-400">{v.falsePositiveRate}%</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums text-cyan-400">{v.emergingVectorCoverage}%</td>
                <td className="py-3 px-4 font-mono">
                  <span className={v.status === "Champion" ? "text-emerald-400 font-bold" : v.status === "Challenger" ? "text-amber-400 font-semibold" : "text-slate-500"}>
                    {v.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-right">
                  {v.status === "Champion" ? (
                    <span className="inline-flex items-center gap-1 text-emerald-400 font-mono text-[11px]">
                      <CheckCircle2 className="w-3.5 h-3.5" /> Live Traffic
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handlePromoteCandidate(v.version)}
                      className="px-2.5 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11px] font-semibold border border-emerald-500/30 inline-flex items-center gap-1"
                    >
                      <ShieldCheck className="w-3 h-3" /> Promote Champion
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
