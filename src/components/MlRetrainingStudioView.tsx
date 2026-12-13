import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Sliders,
  ShieldCheck,
  TrendingUp,
  RotateCcw,
  ArrowUpRight,
  Layers,
  Activity,
  PlusCircle,
  Check,
  History
} from 'lucide-react';
import { Transaction, TransactionStatus } from '../../types';
import {
  FRAUD_FEATURE_SPECS,
  FraudFeatureKey,
  FraudModelWeights,
  EmergingFraudVector,
  ManagedMlModel,
  RetrainingConfig,
  RetrainingRunResult,
  RetrainingAuditEntry,
  DEFAULT_RETRAINING_CONFIG,
  INITIAL_MANAGED_MODELS,
  discoverEmergingFraudVectors,
  runMlRetrainingCycle,
  applyRetrainedModelToTransactions,
  generateEmergingAttackWaveTransactions
} from '../lib/mlRetrainingEngine';

interface MlRetrainingStudioViewProps {
  transactions: Transaction[];
  analystId?: string;
  onApplyRetrainedTransactions: (
    updatedTransactions: Transaction[],
    summary: {
      modelName: string;
      version: string;
      newlyCaughtCount: number;
      falsePositivesClearedCount: number;
      emergingRecallPct: number;
      falsePositiveRatePct: number;
    }
  ) => void;
  onInjectEmergingTransactions?: (newTransactions: Transaction[]) => void;
  onInspectTransaction?: (txId: string) => void;
  onNavigateToServing?: () => void;
  onAddLog?: (msg: string) => void;
  onAddSecurityLog?: (event: string, severity: 'INFO' | 'WARNING' | 'CRITICAL', details: string) => void;
}

function getWeightValue(weights: FraudModelWeights, key: FraudFeatureKey): number {
  switch (key) {
    case 'amountLogNorm':
      return weights.amountLogNorm;
    case 'newAccountRisk':
      return weights.newAccountRisk;
    case 'afterHoursSignal':
      return weights.afterHoursSignal;
    case 'skimmingOrAtmRisk':
      return weights.skimmingOrAtmRisk;
    case 'biometricAnomaly':
      return weights.biometricAnomaly;
    case 'geoVelocityMismatch':
      return weights.geoVelocityMismatch;
    case 'networkSubgraphDensity':
      return weights.networkSubgraphDensity;
    case 'emergingVectorMatch':
      return weights.emergingVectorMatch;
  }
}

export const MlRetrainingStudioView: React.FC<MlRetrainingStudioViewProps> = ({
  transactions,
  analystId,
  onApplyRetrainedTransactions,
  onInjectEmergingTransactions,
  onInspectTransaction,
  onNavigateToServing,
  onAddLog,
  onAddSecurityLog
}) => {
  const [models, setModels] = useState<ManagedMlModel[]>(INITIAL_MANAGED_MODELS);
  const [selectedModelId, setSelectedModelId] = useState<string>(INITIAL_MANAGED_MODELS[0].id);
  const [config, setConfig] = useState<RetrainingConfig>(DEFAULT_RETRAINING_CONFIG);
  const [vectorSelections, setVectorSelections] = useState<Record<string, boolean>>({});
  const [isRetraining, setIsRetraining] = useState<boolean>(false);
  const [activeRunResult, setActiveRunResult] = useState<RetrainingRunResult | null>(null);
  const [impactFilter, setImpactFilter] = useState<'ALL' | 'NEWLY_DETECTED_FRAUD' | 'FALSE_POSITIVE_SUPPRESSED'>('ALL');
  const [feedbackNotice, setFeedbackNotice] = useState<{ type: 'success' | 'warning'; text: string } | null>(null);
  const [previousModelSnapshots, setPreviousModelSnapshots] = useState<Record<string, ManagedMlModel>>({});
  const [runHistory, setRunHistory] = useState<RetrainingAuditEntry[]>([
    {
      runId: 'RETRAIN-BASE-01',
      timestamp: 'Yesterday 22:15',
      modelId: 'MDL-GNN-SAGE-01',
      modelName: 'GraphSAGE + GAT Bipartite Fraud Ring Engine',
      fromVersion: 'v4.1.9',
      toVersion: 'v4.2.0',
      vectorsTrained: 3,
      recallBefore: 69.0,
      recallAfter: 74.2,
      fprBefore: 3.2,
      fprAfter: 2.6,
      status: 'PROMOTED'
    }
  ]);

  const selectedModel = useMemo(
    () => models.find(m => m.id === selectedModelId) || models[0],
    [models, selectedModelId]
  );

  // Discover emerging fraud vectors live from the active ledger transactions
  const emergingVectors: EmergingFraudVector[] = useMemo(() => {
    const discovered = discoverEmergingFraudVectors(transactions);
    return discovered.map(vec => ({
      ...vec,
      enabledForTraining: vectorSelections[vec.id] !== undefined ? vectorSelections[vec.id] : true
    }));
  }, [transactions, vectorSelections]);

  // Live analyst ground-truth feedback stats
  const corpusStats = useMemo(() => {
    let confirmedFraudCount = 0;
    let falsePositiveCount = 0;
    let flaggedCount = 0;
    let blockedCount = 0;

    for (const tx of transactions) {
      if (tx.annotation === 'Confirmed Fraud' || tx.annotation === 'Critical' || tx.annotation === 'Escalation') {
        confirmedFraudCount += 1;
      }
      if (tx.annotation === 'False Positive') {
        falsePositiveCount += 1;
      }
      if (tx.status === TransactionStatus.FLAGGED) flaggedCount += 1;
      if (tx.status === TransactionStatus.BLOCKED) blockedCount += 1;
    }

    const totalAnnotated = confirmedFraudCount + falsePositiveCount;
    return {
      totalTransactions: transactions.length,
      confirmedFraudCount,
      falsePositiveCount,
      totalAnnotated,
      flaggedCount,
      blockedCount
    };
  }, [transactions]);

  // Track analyst feedback count to trigger automatic drift/label retraining if enabled
  const lastAutoTrainedLabelCountRef = useRef<number>(corpusStats.totalAnnotated);
  const [autoRetrainTriggeredCount, setAutoRetrainTriggeredCount] = useState<number>(0);

  const executeRetraining = (targetModel: ManagedMlModel, reasonLabel: string) => {
    setIsRetraining(true);
    setFeedbackNotice(null);

    setModels(prev =>
      prev.map(m => (m.id === targetModel.id ? { ...m, status: 'RETRAINING' } : m))
    );

    if (onAddLog) {
      onAddLog(
        `ML_RETRAIN_START: Retraining ${targetModel.name} (${targetModel.version}) [${reasonLabel}] with FPR cap <= ${config.targetMaxFprPct}% and ${config.fpPenaltyMultiplier}x false-positive penalty.`
      );
    }

    setTimeout(() => {
      const result = runMlRetrainingCycle(targetModel, transactions, emergingVectors, config);
      setActiveRunResult(result);
      setModels(prev =>
        prev.map(m =>
          m.id === targetModel.id
            ? {
                ...m,
                status: 'CANDIDATE_READY'
              }
            : m
        )
      );

      const historyEntry: RetrainingAuditEntry = {
        runId: result.runId,
        timestamp: result.completedAt,
        modelId: result.modelId,
        modelName: result.modelName,
        fromVersion: result.previousVersion,
        toVersion: result.candidateVersion,
        vectorsTrained: result.selectedVectorIds.length,
        recallBefore: result.beforeMetrics.emergingRecallPct,
        recallAfter: result.afterMetrics.emergingRecallPct,
        fprBefore: result.beforeMetrics.falsePositiveRatePct,
        fprAfter: result.afterMetrics.falsePositiveRatePct,
        status: 'SHADOW_READY'
      };
      setRunHistory(prev => [historyEntry, ...prev].slice(0, 12));
      setIsRetraining(false);

      setFeedbackNotice({
        type: result.guardrailPassed ? 'success' : 'warning',
        text: `${result.modelName} retrained to ${result.candidateVersion}. ${result.guardrailSummary}`
      });

      if (onAddLog) {
        onAddLog(
          `ML_RETRAIN_COMPLETE: Candidate ${result.candidateVersion} ready — Emerging Recall ${result.beforeMetrics.emergingRecallPct}% -> ${result.afterMetrics.emergingRecallPct}%, FPR ${result.beforeMetrics.falsePositiveRatePct}% -> ${result.afterMetrics.falsePositiveRatePct}%.`
        );
      }
      if (onAddSecurityLog) {
        onAddSecurityLog(
          'ML_MODEL_RETRAINED',
          result.guardrailPassed ? 'INFO' : 'WARNING',
          `Retrained ${result.modelName} (${result.previousVersion} -> ${result.candidateVersion}) across ${result.selectedVectorIds.length} emerging vectors. ${result.guardrailSummary}`
        );
      }
    }, 520);
  };

  useEffect(() => {
    if (!config.autoRetrainOnDrift) return;
    const delta = corpusStats.totalAnnotated - lastAutoTrainedLabelCountRef.current;
    if (delta >= config.autoRetrainLabelThreshold && !isRetraining) {
      lastAutoTrainedLabelCountRef.current = corpusStats.totalAnnotated;
      setAutoRetrainTriggeredCount(c => c + 1);
      executeRetraining(selectedModel, `Auto-Retrain (${delta} new analyst labels)`);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [corpusStats.totalAnnotated, config.autoRetrainOnDrift, config.autoRetrainLabelThreshold]);

  const handleRetrainSelectedModel = () => {
    executeRetraining(selectedModel, 'Manual Retraining Cycle');
  };

  const handleRetrainAllFleet = () => {
    setIsRetraining(true);
    setFeedbackNotice(null);

    setTimeout(() => {
      let latestSelectedResult: RetrainingRunResult | null = null;
      const newAuditEntries: RetrainingAuditEntry[] = [];

      const updatedFleet = models.map(mdl => {
        const res = runMlRetrainingCycle(mdl, transactions, emergingVectors, config);
        if (mdl.id === selectedModel.id) {
          latestSelectedResult = res;
        }
        newAuditEntries.push({
          runId: res.runId,
          timestamp: res.completedAt,
          modelId: res.modelId,
          modelName: res.modelName,
          fromVersion: res.previousVersion,
          toVersion: res.candidateVersion,
          vectorsTrained: res.selectedVectorIds.length,
          recallBefore: res.beforeMetrics.emergingRecallPct,
          recallAfter: res.afterMetrics.emergingRecallPct,
          fprBefore: res.beforeMetrics.falsePositiveRatePct,
          fprAfter: res.afterMetrics.falsePositiveRatePct,
          status: 'PROMOTED'
        });
        return {
          ...mdl,
          version: res.candidateVersion,
          minorRevision: mdl.minorRevision + 1,
          status: 'CHAMPION' as const,
          lastRetrainedAt: 'Just now',
          weights: res.afterWeights,
          flagThreshold: res.afterMetrics.flagThreshold,
          blockThreshold: res.afterMetrics.blockThreshold,
          emergingRecallPct: res.afterMetrics.emergingRecallPct,
          falsePositiveRatePct: res.afterMetrics.falsePositiveRatePct,
          precisionPct: res.afterMetrics.precisionPct,
          f1ScorePct: res.afterMetrics.f1ScorePct,
          driftPsi: Number(Math.max(0.06, mdl.driftPsi * 0.42).toFixed(2))
        };
      });

      setModels(updatedFleet);
      setRunHistory(prev => [...newAuditEntries, ...prev].slice(0, 14));

      if (latestSelectedResult) {
        const chosenRes: RetrainingRunResult = latestSelectedResult;
        setActiveRunResult(chosenRes);
        const applied = applyRetrainedModelToTransactions(transactions, chosenRes, emergingVectors);
        onApplyRetrainedTransactions(applied.updatedTransactions, {
          modelName: 'Full Fraud ML Fleet (4 Models)',
          version: chosenRes.candidateVersion,
          newlyCaughtCount: applied.newlyCaughtCount,
          falsePositivesClearedCount: applied.falsePositivesClearedCount,
          emergingRecallPct: chosenRes.afterMetrics.emergingRecallPct,
          falsePositiveRatePct: chosenRes.afterMetrics.falsePositiveRatePct
        });
        setFeedbackNotice({
          type: 'success',
          text: `Retrained and promoted all ${updatedFleet.length} production models. Re-scored ${transactions.length} transactions: ${applied.newlyCaughtCount} emerging threats flagged, ${applied.falsePositivesClearedCount} false positives cleared.`
        });
      }

      setIsRetraining(false);
    }, 650);
  };

  const handlePromoteCandidate = () => {
    if (!activeRunResult) return;

    const currentChampion = models.find(m => m.id === activeRunResult.modelId);
    if (currentChampion) {
      setPreviousModelSnapshots(prev => ({
        ...prev,
        [currentChampion.id]: currentChampion
      }));
    }

    const applied = applyRetrainedModelToTransactions(transactions, activeRunResult, emergingVectors);

    setModels(prev =>
      prev.map(m =>
        m.id === activeRunResult.modelId
          ? {
              ...m,
              version: activeRunResult.candidateVersion,
              minorRevision: m.minorRevision + 1,
              status: 'CHAMPION',
              lastRetrainedAt: 'Just now',
              weights: activeRunResult.afterWeights,
              flagThreshold: activeRunResult.afterMetrics.flagThreshold,
              blockThreshold: activeRunResult.afterMetrics.blockThreshold,
              emergingRecallPct: activeRunResult.afterMetrics.emergingRecallPct,
              falsePositiveRatePct: activeRunResult.afterMetrics.falsePositiveRatePct,
              precisionPct: activeRunResult.afterMetrics.precisionPct,
              f1ScorePct: activeRunResult.afterMetrics.f1ScorePct,
              driftPsi: Number(Math.max(0.06, m.driftPsi * 0.45).toFixed(2))
            }
          : m
      )
    );

    setRunHistory(prev =>
      prev.map(entry =>
        entry.runId === activeRunResult.runId ? { ...entry, status: 'PROMOTED' } : entry
      )
    );

    onApplyRetrainedTransactions(applied.updatedTransactions, {
      modelName: activeRunResult.modelName,
      version: activeRunResult.candidateVersion,
      newlyCaughtCount: applied.newlyCaughtCount,
      falsePositivesClearedCount: applied.falsePositivesClearedCount,
      emergingRecallPct: activeRunResult.afterMetrics.emergingRecallPct,
      falsePositiveRatePct: activeRunResult.afterMetrics.falsePositiveRatePct
    });

    setFeedbackNotice({
      type: 'success',
      text: `Promoted ${activeRunResult.modelName} ${activeRunResult.candidateVersion} to production and re-scored ledger: ${applied.newlyCaughtCount} newly caught fraud records, ${applied.falsePositivesClearedCount} false positives cleared.`
    });
  };

  const handleRollbackModel = (modelId: string) => {
    const snapshot = previousModelSnapshots[modelId];
    if (!snapshot) return;
    setModels(prev => prev.map(m => (m.id === modelId ? { ...snapshot, status: 'CHAMPION' } : m)));
    setRunHistory(prev =>
      prev.map((entry, idx) =>
        idx === 0 && entry.modelId === modelId ? { ...entry, status: 'ROLLED_BACK' } : entry
      )
    );
    setActiveRunResult(null);
    setFeedbackNotice({
      type: 'warning',
      text: `Rolled back ${snapshot.name} to prior champion ${snapshot.version}.`
    });
    if (onAddLog) {
      onAddLog(`ML_MODEL_ROLLBACK: Restored ${snapshot.name} to ${snapshot.version}.`);
    }
  };

  const handleSimulateEmergingWave = () => {
    if (!onInjectEmergingTransactions) return;
    const wave = generateEmergingAttackWaveTransactions(analystId);
    onInjectEmergingTransactions(wave);
    setFeedbackNotice({
      type: 'warning',
      text: `Injected 3 live test transactions (2 novel emerging-vector attacks currently missed + 1 tenured customer false positive). Click "Retrain Model" to adapt weights and re-score.`
    });
  };

  const handleToggleVector = (vecId: string) => {
    setVectorSelections(prev => {
      const current = prev[vecId] !== undefined ? prev[vecId] : true;
      return { ...prev, [vecId]: !current };
    });
  };

  const filteredImpacts = useMemo(() => {
    if (!activeRunResult) return [];
    if (impactFilter === 'ALL') return activeRunResult.impactedTransactions;
    return activeRunResult.impactedTransactions.filter(item => item.impactType === impactFilter);
  }, [activeRunResult, impactFilter]);

  const enabledVectorCount = emergingVectors.filter(v => v.enabledForTraining).length;

  // Build SVG polyline points for training convergence chart
  const chartGeometry = useMemo(() => {
    if (!activeRunResult || activeRunResult.epochCurve.length === 0) return null;
    const pts = activeRunResult.epochCurve;
    const width = 560;
    const height = 165;
    const padX = 34;
    const padY = 16;
    const innerW = width - padX * 2;
    const innerH = height - padY * 2;

    const maxLoss = Math.max(0.5, ...pts.map(p => p.loss));
    const recallPoints = pts
      .map((p, i) => {
        const x = padX + (pts.length > 1 ? (i / (pts.length - 1)) * innerW : 0);
        const y = padY + innerH - (Math.min(100, Math.max(0, p.emergingRecallPct)) / 100) * innerH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    const fprPoints = pts
      .map((p, i) => {
        const x = padX + (pts.length > 1 ? (i / (pts.length - 1)) * innerW : 0);
        // Scale FPR 0-15% across the chart height for visual clarity
        const scaled = Math.min(1, p.falsePositiveRatePct / 15);
        const y = padY + innerH - scaled * innerH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    const lossPoints = pts
      .map((p, i) => {
        const x = padX + (pts.length > 1 ? (i / (pts.length - 1)) * innerW : 0);
        const y = padY + innerH - (p.loss / maxLoss) * innerH;
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');

    const targetFprY = padY + innerH - Math.min(1, config.targetMaxFprPct / 15) * innerH;

    return { width, height, padX, padY, innerW, innerH, recallPoints, fprPoints, lossPoints, targetFprY };
  }, [activeRunResult, config.targetMaxFprPct]);

  return (
    <div
      id="ml-retraining-studio-view"
      data-testid="ml-retraining-studio-view"
      className="space-y-6 text-slate-100"
    >
      {/* Top Header & Primary Actions */}
      <div className="p-6 rounded-2xl bg-[#0b1220] border border-white/10 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>Machine Learning Operations</span>
              <span aria-hidden="true">·</span>
              <span>Continuous Retraining & Calibration</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-emerald-400">
                {corpusStats.totalTransactions} Active Ledger Samples
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Adaptive Fraud Model Retraining & False-Positive Guardrails
            </h1>
            <p className="text-sm text-slate-400 max-w-3xl leading-relaxed">
              Retrain production fraud classifiers on newly detected emerging attack vectors and analyst ground-truth
              labels while enforcing asymmetric false-positive cost penalties and ROC threshold calibration.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            {onInjectEmergingTransactions && (
              <button
                id="btn-simulate-emerging-wave"
                data-testid="btn-simulate-emerging-wave"
                type="button"
                onClick={handleSimulateEmergingWave}
                className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-medium text-slate-200 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
              >
                <PlusCircle className="w-3.5 h-3.5 text-amber-400" />
                <span>Simulate Emerging Wave</span>
              </button>
            )}

            <button
              id="btn-retrain-selected-model"
              data-testid="btn-retrain-selected-model"
              type="button"
              disabled={isRetraining || enabledVectorCount === 0}
              onClick={handleRetrainSelectedModel}
              className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 font-semibold text-xs flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRetraining ? 'animate-spin' : ''}`} />
              <span>{isRetraining ? 'Retraining Model...' : 'Retrain Selected Model'}</span>
            </button>

            <button
              id="btn-retrain-all-fleet"
              data-testid="btn-retrain-all-fleet"
              type="button"
              disabled={isRetraining || enabledVectorCount === 0}
              onClick={handleRetrainAllFleet}
              className="px-4 py-2 rounded-lg bg-blue-500/15 hover:bg-blue-500/25 disabled:opacity-50 border border-blue-500/40 text-blue-200 font-semibold text-xs flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Layers className="w-3.5 h-3.5 text-blue-400" />
              <span>Retrain & Promote All Models</span>
            </button>

            {onNavigateToServing && (
              <button
                type="button"
                onClick={onNavigateToServing}
                className="px-3.5 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-300 flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                <span>Model Serving</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {feedbackNotice && (
          <div
            id="ml-retraining-feedback-banner"
            data-testid="ml-retraining-feedback-banner"
            className={`px-4 py-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
              feedbackNotice.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                : 'bg-amber-500/10 border-amber-500/35 text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {feedbackNotice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span>{feedbackNotice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackNotice(null)}
              className="text-xs text-slate-400 hover:text-white shrink-0"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* 4-Column KPI Summary Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-1">
            <div className="text-xs text-slate-400">Active Champion Model</div>
            <div className="text-xl font-semibold text-white font-mono tabular-nums">
              {selectedModel.version}
            </div>
            <div className="text-xs text-slate-400 truncate">
              {selectedModel.name} · Retrained {selectedModel.lastRetrainedAt}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-1">
            <div className="text-xs text-slate-400">Emerging Vector Recall</div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-semibold text-emerald-400 font-mono tabular-nums">
                {activeRunResult && activeRunResult.modelId === selectedModel.id
                  ? `${activeRunResult.afterMetrics.emergingRecallPct}%`
                  : `${selectedModel.emergingRecallPct}%`}
              </span>
              {activeRunResult && activeRunResult.modelId === selectedModel.id && (
                <span className="text-xs font-mono tabular-nums text-emerald-300">
                  {activeRunResult.afterMetrics.emergingRecallPct - activeRunResult.beforeMetrics.emergingRecallPct >= 0
                    ? '+'
                    : ''}
                  {(
                    activeRunResult.afterMetrics.emergingRecallPct - activeRunResult.beforeMetrics.emergingRecallPct
                  ).toFixed(1)}
                  % vs prior
                </span>
              )}
            </div>
            <div className="text-xs text-slate-400 font-mono tabular-nums">
              {enabledVectorCount} of {emergingVectors.length} emerging vectors selected
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-1">
            <div className="text-xs text-slate-400">False Positive Rate (Guardrail)</div>
            <div className="flex items-baseline gap-2">
              <span
                className={`text-xl font-semibold font-mono tabular-nums ${
                  (activeRunResult && activeRunResult.modelId === selectedModel.id
                    ? activeRunResult.afterMetrics.falsePositiveRatePct
                    : selectedModel.falsePositiveRatePct) <= config.targetMaxFprPct
                    ? 'text-emerald-400'
                    : 'text-amber-400'
                }`}
              >
                {activeRunResult && activeRunResult.modelId === selectedModel.id
                  ? `${activeRunResult.afterMetrics.falsePositiveRatePct}%`
                  : `${selectedModel.falsePositiveRatePct}%`}
              </span>
              <span className="text-xs text-slate-400 font-mono tabular-nums">
                Cap &le; {config.targetMaxFprPct.toFixed(1)}%
              </span>
            </div>
            <div className="text-xs text-slate-400 font-mono tabular-nums">
              FP Cost Penalty {config.fpPenaltyMultiplier.toFixed(1)}x · Flag Thr{' '}
              {activeRunResult && activeRunResult.modelId === selectedModel.id
                ? activeRunResult.afterMetrics.flagThreshold
                : selectedModel.flagThreshold}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-1">
            <div className="text-xs text-slate-400">Ground-Truth Feedback Corpus</div>
            <div className="text-xl font-semibold text-white font-mono tabular-nums">
              {corpusStats.totalAnnotated}{' '}
              <span className="text-xs font-normal text-slate-400">analyst labels</span>
            </div>
            <div className="text-xs text-slate-400 font-mono tabular-nums">
              {corpusStats.confirmedFraudCount} Confirmed Fraud · {corpusStats.falsePositiveCount} False Positive
            </div>
          </div>
        </div>
      </div>

      {/* Main 2-Column Workspace: Left Controls + Emerging Vectors | Right Model Fleet + Evaluation */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left Column (5 cols): Retraining Guardrails + Emerging Fraud Vectors */}
        <div className="xl:col-span-5 space-y-6">
          {/* Retraining Parameters & False-Positive Guardrail Controls */}
          <div className="p-5 rounded-2xl bg-[#0b1220] border border-white/10 space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-white">False-Positive Guardrails & Optimizer</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Asymmetric loss weighting prevents legitimate transactions from being over-flagged
                </p>
              </div>
              <Sliders className="w-4 h-4 text-slate-400 shrink-0" />
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="slider-max-fpr" className="text-slate-300 font-medium">
                    Target Max False Positive Rate Cap
                  </label>
                  <span className="font-mono tabular-nums text-emerald-400 font-semibold">
                    &le; {config.targetMaxFprPct.toFixed(1)}%
                  </span>
                </div>
                <input
                  id="slider-max-fpr"
                  type="range"
                  min={0.5}
                  max={4.0}
                  step={0.1}
                  value={config.targetMaxFprPct}
                  onChange={e =>
                    setConfig(prev => ({ ...prev, targetMaxFprPct: Number(e.target.value) }))
                  }
                  className="w-full accent-emerald-500 cursor-pointer"
                />
                <p className="text-[11px] text-slate-500">
                  Threshold calibration automatically sweeps ROC cutoffs to keep false alerts below this ceiling.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="slider-fp-penalty" className="text-slate-300 font-medium">
                    False-Positive Cost Penalty Multiplier
                  </label>
                  <span className="font-mono tabular-nums text-blue-300 font-semibold">
                    {config.fpPenaltyMultiplier.toFixed(1)}x weight
                  </span>
                </div>
                <input
                  id="slider-fp-penalty"
                  type="range"
                  min={1.0}
                  max={4.0}
                  step={0.2}
                  value={config.fpPenaltyMultiplier}
                  onChange={e =>
                    setConfig(prev => ({ ...prev, fpPenaltyMultiplier: Number(e.target.value) }))
                  }
                  className="w-full accent-blue-500 cursor-pointer"
                />
                <p className="text-[11px] text-slate-500">
                  Higher multipliers amplify gradients on analyst-marked False Positive records during training.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="slider-epochs" className="text-slate-300 font-medium">
                      Training Epochs
                    </label>
                    <span className="font-mono tabular-nums text-slate-200">{config.epochs}</span>
                  </div>
                  <input
                    id="slider-epochs"
                    type="range"
                    min={10}
                    max={60}
                    step={5}
                    value={config.epochs}
                    onChange={e => setConfig(prev => ({ ...prev, epochs: Number(e.target.value) }))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <label htmlFor="slider-l2-reg" className="text-slate-300 font-medium">
                      L2 Regularization
                    </label>
                    <span className="font-mono tabular-nums text-slate-200">
                      {config.l2Regularization.toFixed(3)}
                    </span>
                  </div>
                  <input
                    id="slider-l2-reg"
                    type="range"
                    min={0.002}
                    max={0.05}
                    step={0.002}
                    value={config.l2Regularization}
                    onChange={e =>
                      setConfig(prev => ({ ...prev, l2Regularization: Number(e.target.value) }))
                    }
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-medium text-white">
                    Auto-Retrain on Drift & Analyst Feedback
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Automatically retrain after every {config.autoRetrainLabelThreshold} new Confirmed Fraud / False Positive annotations
                    {autoRetrainTriggeredCount > 0 ? ` · Triggered ${autoRetrainTriggeredCount}x` : ''}
                  </div>
                </div>
                <button
                  id="btn-toggle-auto-retrain"
                  data-testid="btn-toggle-auto-retrain"
                  type="button"
                  onClick={() =>
                    setConfig(prev => ({ ...prev, autoRetrainOnDrift: !prev.autoRetrainOnDrift }))
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                    config.autoRetrainOnDrift
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  {config.autoRetrainOnDrift ? 'Enabled' : 'Paused'}
                </button>
              </div>
            </div>
          </div>

          {/* Emerging Fraud Vectors Queue */}
          <div className="p-5 rounded-2xl bg-[#0b1220] border border-white/10 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  Emerging Fraud Vectors ({emergingVectors.length})
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Select newly observed attack signatures to incorporate into the next training batch
                </p>
              </div>
              <span className="text-xs font-mono tabular-nums text-emerald-400">
                {enabledVectorCount} Active
              </span>
            </div>

            <div className="divide-y divide-white/10">
              {emergingVectors.map(vec => (
                <div key={vec.id} className="py-3.5 first:pt-0 last:pb-0 space-y-1.5">
                  <div className="flex items-start justify-between gap-3">
                    <label className="flex items-start gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={vec.enabledForTraining}
                        onChange={() => handleToggleVector(vec.id)}
                        className="mt-1 rounded border-white/20 bg-black/50 accent-emerald-500 cursor-pointer"
                      />
                      <div>
                        <div className="text-xs font-semibold text-white">{vec.name}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5">{vec.description}</div>
                      </div>
                    </label>
                    <span
                      className={`text-[11px] font-mono font-semibold shrink-0 ${
                        vec.severity === 'CRITICAL'
                          ? 'text-rose-400'
                          : vec.severity === 'HIGH'
                          ? 'text-amber-400'
                          : 'text-slate-300'
                      }`}
                    >
                      {vec.severity}
                    </span>
                  </div>

                  <div className="pl-6 flex items-center justify-between gap-2 flex-wrap text-[11px] font-mono tabular-nums text-slate-400">
                    <span>
                      {vec.matchedTxIds.length} matched · ${vec.exposureUsd.toLocaleString()} exposure ·{' '}
                      {vec.firstSeenLabel}
                    </span>
                    <span className="text-slate-300">
                      Recall {vec.baselineRecallPct}% &rarr;{' '}
                      <strong className="text-emerald-400">{vec.projectedRecallPct}%</strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column (7 cols): Production Model Fleet + Training Convergence & Challenger Evaluation */}
        <div className="xl:col-span-7 space-y-6">
          {/* Production Model Fleet Table */}
          <div className="p-5 rounded-2xl bg-[#0b1220] border border-white/10 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Production Fraud Model Fleet</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Select a model to inspect drift PSI, false-positive rate, and run a targeted retraining cycle
                </p>
              </div>
              <Activity className="w-4 h-4 text-slate-400 shrink-0" />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] text-slate-400 font-medium">
                    <th className="py-2 pr-3">Model</th>
                    <th className="py-2 px-3">Version</th>
                    <th className="py-2 px-3 text-right">Emerging Recall</th>
                    <th className="py-2 px-3 text-right">FPR</th>
                    <th className="py-2 px-3 text-right">Drift PSI</th>
                    <th className="py-2 pl-3 text-right">State</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-xs">
                  {models.map(mdl => {
                    const isSelected = mdl.id === selectedModel.id;
                    return (
                      <tr
                        key={mdl.id}
                        onClick={() => setSelectedModelId(mdl.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-emerald-500/10' : 'hover:bg-white/[0.03]'
                        }`}
                      >
                        <td className="py-3 pr-3">
                          <div className="font-medium text-white">{mdl.name}</div>
                          <div className="text-[11px] text-slate-400">{mdl.family}</div>
                        </td>
                        <td className="py-3 px-3 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                          {mdl.version}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-emerald-400 font-semibold whitespace-nowrap">
                          {mdl.emergingRecallPct}%
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                            mdl.falsePositiveRatePct <= config.targetMaxFprPct
                              ? 'text-emerald-400'
                              : 'text-amber-400'
                          }`}
                        >
                          {mdl.falsePositiveRatePct}%
                        </td>
                        <td
                          className={`py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap ${
                            mdl.driftPsi >= 0.25 ? 'text-rose-400' : 'text-slate-300'
                          }`}
                        >
                          {mdl.driftPsi.toFixed(2)}
                        </td>
                        <td className="py-3 pl-3 text-right whitespace-nowrap">
                          <span
                            className={`text-[11px] font-medium ${
                              mdl.status === 'CANDIDATE_READY'
                                ? 'text-blue-300'
                                : mdl.status === 'RETRAINING'
                                ? 'text-amber-300'
                                : 'text-emerald-400'
                            }`}
                          >
                            {mdl.status === 'CANDIDATE_READY'
                              ? 'Candidate Ready'
                              : mdl.status === 'RETRAINING'
                              ? 'Retraining...'
                              : 'Champion'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Challenger Evaluation & Promotion Workbench */}
          <div className="p-5 rounded-2xl bg-[#0b1220] border border-white/10 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  {activeRunResult
                    ? `Champion vs. Challenger Evaluation (${activeRunResult.previousVersion} → ${activeRunResult.candidateVersion})`
                    : 'Champion vs. Challenger Evaluation'}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  {activeRunResult
                    ? `Trained on ${activeRunResult.trainingSamples} ledger samples (${activeRunResult.positiveSamples} fraud signals, ${activeRunResult.falsePositiveGuardSamples} FP guard records)`
                    : 'Run a retraining cycle to compare emerging fraud recall, false-positive rate, and learned weights'}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {previousModelSnapshots[selectedModel.id] && (
                  <button
                    type="button"
                    onClick={() => handleRollbackModel(selectedModel.id)}
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-medium text-slate-300 flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Rollback</span>
                  </button>
                )}

                {activeRunResult && (
                  <button
                    id="btn-promote-retrained-model"
                    data-testid="btn-promote-retrained-model"
                    type="button"
                    onClick={handlePromoteCandidate}
                    className="px-4 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Promote &amp; Re-score Ledger</span>
                  </button>
                )}
              </div>
            </div>

            {!activeRunResult ? (
              <div className="py-10 text-center space-y-3">
                <TrendingUp className="w-8 h-8 text-slate-500 mx-auto" />
                <div className="space-y-1">
                  <div className="text-sm font-medium text-white">No candidate challenger run yet</div>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Click <span className="text-emerald-400 font-medium">Retrain Selected Model</span> to optimize feature
                    weights against the {enabledVectorCount} active emerging fraud vectors while enforcing the{' '}
                    &le; {config.targetMaxFprPct.toFixed(1)}% false-positive ceiling.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleRetrainSelectedModel}
                  className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs inline-flex items-center gap-2 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Start Retraining Cycle</span>
                </button>
              </div>
            ) : (
              <div className="space-y-5">
                {/* Side-by-Side Metrics Comparison */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
                  <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                    <div className="text-[11px] font-sans text-slate-400">Emerging Recall</div>
                    <div className="text-sm text-slate-400 mt-1">
                      {activeRunResult.beforeMetrics.emergingRecallPct}% &rarr;{' '}
                      <strong className="text-emerald-400 text-base">
                        {activeRunResult.afterMetrics.emergingRecallPct}%
                      </strong>
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                    <div className="text-[11px] font-sans text-slate-400">False Positive Rate</div>
                    <div className="text-sm text-slate-400 mt-1">
                      {activeRunResult.beforeMetrics.falsePositiveRatePct}% &rarr;{' '}
                      <strong
                        className={`text-base ${
                          activeRunResult.afterMetrics.falsePositiveRatePct <= config.targetMaxFprPct
                            ? 'text-emerald-400'
                            : 'text-amber-400'
                        }`}
                      >
                        {activeRunResult.afterMetrics.falsePositiveRatePct}%
                      </strong>
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                    <div className="text-[11px] font-sans text-slate-400">Precision / F1</div>
                    <div className="text-sm text-white mt-1">
                      <strong>{activeRunResult.afterMetrics.precisionPct}%</strong> /{' '}
                      <span className="text-blue-300">{activeRunResult.afterMetrics.f1ScorePct}%</span>
                    </div>
                  </div>
                  <div className="p-3 rounded-xl bg-white/[0.03] border border-white/10">
                    <div className="text-[11px] font-sans text-slate-400">Calibrated Cutoffs</div>
                    <div className="text-sm text-white mt-1">
                      Flag <strong>{activeRunResult.afterMetrics.flagThreshold}</strong> · Block{' '}
                      <strong className="text-rose-400">{activeRunResult.afterMetrics.blockThreshold}</strong>
                    </div>
                  </div>
                </div>

                {/* Epoch Training Convergence Curve */}
                {chartGeometry && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between flex-wrap gap-2 text-xs">
                      <span className="font-medium text-slate-200">
                        Gradient Descent Convergence ({activeRunResult.epochCurve.length} Epochs)
                      </span>
                      <div className="flex items-center gap-4 text-[11px] font-mono text-slate-400">
                        <span className="text-emerald-400">── Emerging Recall</span>
                        <span className="text-amber-400">── False Positive Rate</span>
                        <span className="text-blue-400">── Weighted Loss</span>
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-black/40 border border-white/10 overflow-x-auto">
                      <svg
                        viewBox={`0 0 ${chartGeometry.width} ${chartGeometry.height}`}
                        className="w-full h-40 min-w-[420px]"
                        role="img"
                        aria-label="Training convergence curves for emerging recall, false positive rate, and weighted loss"
                      >
                        {/* Horizontal subtle grid lines */}
                        {[0, 0.25, 0.5, 0.75, 1].map((frac, idx) => {
                          const y = chartGeometry.padY + frac * chartGeometry.innerH;
                          return (
                            <line
                              key={idx}
                              x1={chartGeometry.padX}
                              y1={y}
                              x2={chartGeometry.width - chartGeometry.padX}
                              y2={y}
                              stroke="rgba(255,255,255,0.06)"
                              strokeWidth="1"
                            />
                          );
                        })}

                        {/* Target Max FPR guardrail dashed reference */}
                        <line
                          x1={chartGeometry.padX}
                          y1={chartGeometry.targetFprY}
                          x2={chartGeometry.width - chartGeometry.padX}
                          y2={chartGeometry.targetFprY}
                          stroke="rgba(245,158,11,0.55)"
                          strokeWidth="1"
                          strokeDasharray="4 4"
                        />

                        <polyline
                          fill="none"
                          stroke="#60a5fa"
                          strokeWidth="2"
                          points={chartGeometry.lossPoints}
                        />
                        <polyline
                          fill="none"
                          stroke="#fbbf24"
                          strokeWidth="2"
                          points={chartGeometry.fprPoints}
                        />
                        <polyline
                          fill="none"
                          stroke="#34d399"
                          strokeWidth="2.5"
                          points={chartGeometry.recallPoints}
                        />
                      </svg>
                    </div>
                  </div>
                )}

                {/* Learned Feature Weight Shifts */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-200">Learned Feature Weight Updates</span>
                    <span className="text-[11px] font-mono text-slate-400">Before &rarr; After L2 Regularization</span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {FRAUD_FEATURE_SPECS.map(spec => {
                      const beforeVal = getWeightValue(activeRunResult.beforeWeights, spec.key);
                      const afterVal = getWeightValue(activeRunResult.afterWeights, spec.key);
                      const delta = afterVal - beforeVal;
                      const barPct = Math.min(100, Math.max(8, (Math.abs(afterVal) / 3.0) * 100));

                      return (
                        <div
                          key={spec.key}
                          className="p-2.5 rounded-lg bg-white/[0.02] border border-white/10 space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-2 text-[11px]">
                            <span className="text-slate-200 font-medium truncate">{spec.label}</span>
                            <span className="font-mono tabular-nums text-slate-400 shrink-0">
                              {beforeVal.toFixed(2)} &rarr;{' '}
                              <span className={delta >= 0 ? 'text-emerald-400' : 'text-blue-300'}>
                                {afterVal.toFixed(2)}
                              </span>
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                spec.key === 'emergingVectorMatch' ? 'bg-emerald-400' : 'bg-blue-400'
                              }`}
                              style={{ width: `${barPct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Live Transaction Re-scoring Impact Preview */}
                <div className="space-y-3 pt-2 border-t border-white/10">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-xs font-medium text-slate-200">
                      Live Ledger Re-scoring Preview ({activeRunResult.impactedTransactions.length} Impacted Records)
                    </span>
                    <div className="flex items-center gap-1 p-1 rounded-lg bg-white/5 border border-white/10">
                      {(
                        [
                          { id: 'ALL', label: 'All Changes' },
                          { id: 'NEWLY_DETECTED_FRAUD', label: 'Newly Caught' },
                          { id: 'FALSE_POSITIVE_SUPPRESSED', label: 'FP Cleared' }
                        ] as const
                      ).map(tab => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setImpactFilter(tab.id)}
                          className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                            impactFilter === tab.id
                              ? 'bg-emerald-500 text-slate-950 font-semibold'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredImpacts.length === 0 ? (
                    <div className="p-4 rounded-xl bg-white/[0.02] border border-white/10 text-xs text-slate-400 text-center">
                      No transactions in this filter category changed classification in the current run. Try clicking
                      &ldquo;Simulate Emerging Wave&rdquo; and retraining again.
                    </div>
                  ) : (
                    <div className="overflow-x-auto max-h-60 overflow-y-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-white/10 text-[11px] text-slate-400 font-medium">
                            <th className="py-2 pr-3">Transaction</th>
                            <th className="py-2 px-2 text-right">Amount</th>
                            <th className="py-2 px-2 text-right">Score</th>
                            <th className="py-2 px-2">Verdict Change</th>
                            <th className="py-2 pl-2 text-right">Outcome</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5 text-xs">
                          {filteredImpacts.map(item => (
                            <tr
                              key={item.txId}
                              onClick={() => onInspectTransaction && onInspectTransaction(item.txId)}
                              className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                            >
                              <td className="py-2 pr-3">
                                <div className="font-mono text-white">{item.txId}</div>
                                <div className="text-[11px] text-slate-400 truncate max-w-[180px]">
                                  {item.merchant}
                                </div>
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                                ${item.amount.toLocaleString()}
                              </td>
                              <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                                <span className="text-slate-400">{item.oldScore}</span> &rarr;{' '}
                                <span
                                  className={
                                    item.newScore > item.oldScore ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold'
                                  }
                                >
                                  {item.newScore}
                                </span>
                              </td>
                              <td className="py-2 px-2 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                                {item.oldStatus.toUpperCase()} &rarr; {item.newStatus.toUpperCase()}
                              </td>
                              <td className="py-2 pl-2 text-right whitespace-nowrap">
                                <span
                                  className={`text-[11px] font-medium ${
                                    item.impactType === 'NEWLY_DETECTED_FRAUD'
                                      ? 'text-rose-400'
                                      : item.impactType === 'FALSE_POSITIVE_SUPPRESSED'
                                      ? 'text-emerald-400'
                                      : 'text-slate-400'
                                  }`}
                                >
                                  {item.impactType === 'NEWLY_DETECTED_FRAUD'
                                    ? 'Emerging Threat Caught'
                                    : item.impactType === 'FALSE_POSITIVE_SUPPRESSED'
                                    ? 'False Positive Cleared'
                                    : 'Score Calibrated'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Auditable Retraining Run History */}
      <div className="p-5 rounded-2xl bg-[#0b1220] border border-white/10 space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-white">Retraining Audit Registry</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Immutable record of model version promotions, emerging vector coverage, and false-positive deltas
            </p>
          </div>
          <History className="w-4 h-4 text-slate-400 shrink-0" />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/10 text-[11px] text-slate-400 font-medium">
                <th className="py-2 pr-3">Run ID</th>
                <th className="py-2 px-3">Model</th>
                <th className="py-2 px-3">Version Transition</th>
                <th className="py-2 px-3 text-right">Vectors</th>
                <th className="py-2 px-3 text-right">Emerging Recall</th>
                <th className="py-2 px-3 text-right">False Positive Rate</th>
                <th className="py-2 pl-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {runHistory.map(row => (
                <tr key={row.runId} className="hover:bg-white/[0.02]">
                  <td className="py-2.5 pr-3 font-mono text-slate-300 whitespace-nowrap">
                    {row.runId}
                    <span className="text-slate-500 ml-2">{row.timestamp}</span>
                  </td>
                  <td className="py-2.5 px-3 text-white">{row.modelName}</td>
                  <td className="py-2.5 px-3 font-mono tabular-nums text-slate-300 whitespace-nowrap">
                    {row.fromVersion} &rarr; <span className="text-emerald-400">{row.toVersion}</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-300">
                    {row.vectorsTrained}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    <span className="text-slate-400">{row.recallBefore}%</span> &rarr;{' '}
                    <span className="text-emerald-400 font-semibold">{row.recallAfter}%</span>
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                    <span className="text-slate-400">{row.fprBefore}%</span> &rarr;{' '}
                    <span className="text-emerald-400 font-semibold">{row.fprAfter}%</span>
                  </td>
                  <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-medium ${
                        row.status === 'PROMOTED'
                          ? 'text-emerald-400'
                          : row.status === 'ROLLED_BACK'
                          ? 'text-amber-400'
                          : 'text-blue-300'
                      }`}
                    >
                      {row.status === 'PROMOTED' && <Check className="w-3 h-3" />}
                      {row.status === 'PROMOTED'
                        ? 'Promoted'
                        : row.status === 'ROLLED_BACK'
                        ? 'Rolled Back'
                        : 'Candidate Ready'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
