import React, { useState, useMemo } from 'react';
import {
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldBan,
  Play,
  RotateCcw,
  PlusCircle,
  CheckCircle2,
  AlertTriangle,
  Crosshair,
  Lock,
  Unlock,
  Eye,
  ArrowUpRight,
  History,
  Terminal,
  X
} from 'lucide-react';
import {
  Transaction,
  ThreatActor,
  IntrusionEvent,
  MalwareEvent,
  BehavioralAnomaly,
  DlpEvent,
  IdsRule,
  Case
} from '../../types';
import {
  THREAT_HUNT_HYPOTHESES,
  INITIAL_CONTAINMENT_PLAYBOOKS,
  ThreatHuntFinding,
  ContainmentPlaybook,
  QuarantinedAsset,
  ContainmentExecutionRecord,
  executeThreatHunt,
  executeContainmentPlaybook,
  generateLiveThreatHuntScenario
} from '../lib/threatHuntingEngine';

interface ThreatHuntingContainmentViewProps {
  transactions: Transaction[];
  threatActors: ThreatActor[];
  intrusionEvents: IntrusionEvent[];
  malwareEvents: MalwareEvent[];
  uebaAnomalies: BehavioralAnomaly[];
  dlpEvents: DlpEvent[];
  analystId?: string;
  onApplyContainment: (payload: {
    updatedTransactions: Transaction[];
    newIdsRules: IdsRule[];
    newIncidentCase: Case | null;
    blockedActorIds: string[];
    executionRecord: ContainmentExecutionRecord;
    finding: ThreatHuntFinding;
  }) => void;
  onRollbackContainment: (record: ContainmentExecutionRecord) => void;
  onInjectThreatScenario: (scenario: {
    transactions: Transaction[];
    intrusionEvent: IntrusionEvent;
  }) => void;
  onInspectTransaction: (txId: string) => void;
  onNavigateToView?: (viewName: string) => void;
  onAddLog?: (msg: string) => void;
  onAddSecurityLog?: (event: string, severity: 'INFO' | 'WARNING' | 'CRITICAL', details: string) => void;
}

export const ThreatHuntingContainmentView: React.FC<ThreatHuntingContainmentViewProps> = ({
  transactions,
  threatActors,
  intrusionEvents,
  malwareEvents,
  uebaAnomalies,
  dlpEvents,
  analystId,
  onApplyContainment,
  onRollbackContainment,
  onInjectThreatScenario,
  onInspectTransaction,
  onNavigateToView,
  onAddLog,
  onAddSecurityLog
}) => {
  const [huntQuery, setHuntQuery] = useState<string>('');
  const [activeHypothesisId, setActiveHypothesisId] = useState<string | null>(null);
  const [severityFilter, setSeverityFilter] = useState<'ALL' | 'UNCONTAINED' | 'CONTAINED' | 'CRITICAL'>('ALL');
  const [autonomousContainmentEnabled, setAutonomousContainmentEnabled] = useState<boolean>(true);
  const [playbooks, setPlaybooks] = useState<ContainmentPlaybook[]>(INITIAL_CONTAINMENT_PLAYBOOKS);
  const [selectedPlaybookId, setSelectedPlaybookId] = useState<string | null>(null);
  const [isHunting, setIsHunting] = useState<boolean>(false);
  const [isContaining, setIsContaining] = useState<boolean>(false);

  const [containmentOverrides, setContainmentOverrides] = useState<
    Record<string, { status: 'CONTAINED' | 'UNCONTAINED'; containedAt?: string; containedByPlaybook?: string }>
  >({});
  const [selectedFindingId, setSelectedFindingId] = useState<string | null>(null);
  const [quarantinedAssets, setQuarantinedAssets] = useState<QuarantinedAsset[]>([]);
  const [executionHistory, setExecutionHistory] = useState<ContainmentExecutionRecord[]>([]);
  const [statusNotice, setStatusNotice] = useState<{ type: 'success' | 'warning'; text: string } | null>(null);

  // Derive threat hunt findings synchronously from live telemetry and current hunt query
  const huntResult = useMemo(
    () =>
      executeThreatHunt(
        { transactions, threatActors, intrusionEvents, malwareEvents, uebaAnomalies, dlpEvents },
        huntQuery
      ),
    [transactions, threatActors, intrusionEvents, malwareEvents, uebaAnomalies, dlpEvents, huntQuery]
  );

  const findings = useMemo<ThreatHuntFinding[]>(() => {
    return huntResult.findings.map(nextF => {
      const override = containmentOverrides[nextF.id];
      if (!override) return nextF;
      if (override.status === 'CONTAINED') {
        return {
          ...nextF,
          containmentStatus: 'CONTAINED',
          containedAt: override.containedAt,
          containedByPlaybook: override.containedByPlaybook
        };
      }
      return {
        ...nextF,
        containmentStatus: 'UNCONTAINED',
        containedAt: undefined,
        containedByPlaybook: undefined
      };
    });
  }, [huntResult.findings, containmentOverrides]);

  const customMatches = huntResult.customMatches;
  const scannedEventsCount = huntResult.scannedEventsCount;

  const selectedFinding = useMemo(
    () => findings.find(f => f.id === selectedFindingId) || findings[0] || null,
    [findings, selectedFindingId]
  );

  const activePlaybookId = selectedPlaybookId || selectedFinding?.recommendedPlaybookId || playbooks[0].id;

  const selectedPlaybook = useMemo(
    () => playbooks.find(p => p.id === activePlaybookId) || playbooks[0],
    [playbooks, activePlaybookId]
  );

  const filteredFindings = useMemo(() => {
    return findings.filter(f => {
      if (severityFilter === 'UNCONTAINED') return f.containmentStatus === 'UNCONTAINED';
      if (severityFilter === 'CONTAINED') return f.containmentStatus === 'CONTAINED';
      if (severityFilter === 'CRITICAL') return f.severity === 'CRITICAL';
      return true;
    });
  }, [findings, severityFilter]);

  const selectedFindingTransactions = useMemo(() => {
    if (!selectedFinding) return [];
    const idSet = new Set(selectedFinding.matchedTxIds);
    return transactions.filter(tx => idSet.has(tx.id));
  }, [selectedFinding, transactions]);

  const metrics = useMemo(() => {
    const uncontainedCount = findings.filter(f => f.containmentStatus === 'UNCONTAINED').length;
    const criticalCount = findings.filter(f => f.severity === 'CRITICAL' && f.containmentStatus === 'UNCONTAINED').length;
    const activeExposureUsd = findings
      .filter(f => f.containmentStatus === 'UNCONTAINED')
      .reduce((sum, f) => sum + f.exposureUsd, 0);
    const activeQuarantines = quarantinedAssets.filter(q => q.status === 'ACTIVE').length;
    const containedRuns = executionHistory.filter(e => e.status === 'CONTAINED');
    const avgLatencyMs =
      containedRuns.length > 0
        ? Math.round(containedRuns.reduce((s, r) => s + r.latencyMs, 0) / containedRuns.length)
        : 168;

    return {
      totalFindings: findings.length,
      uncontainedCount,
      criticalCount,
      activeExposureUsd,
      activeQuarantines,
      containmentsCount: containedRuns.length,
      avgLatencyMs
    };
  }, [findings, quarantinedAssets, executionHistory]);

  const handleRunHunt = (queryOverride?: string, hypothesisId?: string | null) => {
    setIsHunting(true);
    const activeQuery = queryOverride !== undefined ? queryOverride : huntQuery;
    if (queryOverride !== undefined) setHuntQuery(queryOverride);
    if (hypothesisId !== undefined) setActiveHypothesisId(hypothesisId);

    setTimeout(() => {
      const result = executeThreatHunt(
        { transactions, threatActors, intrusionEvents, malwareEvents, uebaAnomalies, dlpEvents },
        activeQuery
      );
      if (result.findings.length > 0) {
        const matchingHypothesis = hypothesisId
          ? result.findings.find(f => f.hypothesisId === hypothesisId)
          : null;
        const nextSelection = matchingHypothesis || result.findings[0];
        setSelectedFindingId(nextSelection.id);
        setSelectedPlaybookId(nextSelection.recommendedPlaybookId);
      }
      setIsHunting(false);

      const queryNote = activeQuery.trim()
        ? `Query "${activeQuery.trim()}" matched ${result.customMatches.length} live transactions.`
        : `Swept ${result.scannedEventsCount} telemetry records across 5 MITRE ATT&CK hypotheses.`;

      setStatusNotice({
        type: 'success',
        text: `Threat hunt complete: ${result.findings.length} active findings surfaced. ${queryNote}`
      });

      if (onAddLog) {
        onAddLog(`THREAT_HUNT_EXECUTED: ${result.findings.length} findings across ${result.scannedEventsCount} events. ${queryNote}`);
      }
    }, 320);
  };

  const handleExecuteContainment = (
    targetFinding: ThreatHuntFinding,
    targetPlaybook: ContainmentPlaybook,
    mode: 'AUTONOMOUS' | 'ANALYST_TRIGGERED'
  ) => {
    setIsContaining(true);
    setTimeout(() => {
      const outcome = executeContainmentPlaybook({
        finding: targetFinding,
        playbook: targetPlaybook,
        transactions,
        mode,
        analystId
      });

      setQuarantinedAssets(prev => {
        const existingKeys = new Set(prev.filter(a => a.status === 'ACTIVE').map(a => `${a.assetType}:${a.value}`));
        const dedupedNew = outcome.newQuarantinedAssets.filter(
          a => !existingKeys.has(`${a.assetType}:${a.value}`)
        );
        return [...dedupedNew, ...prev];
      });

      setExecutionHistory(prev => [outcome.executionRecord, ...prev].slice(0, 20));
      setContainmentOverrides(prev => ({
        ...prev,
        [targetFinding.id]: {
          status: 'CONTAINED',
          containedAt: outcome.executionRecord.timestamp,
          containedByPlaybook: targetPlaybook.name
        }
      }));

      onApplyContainment({
        updatedTransactions: outcome.updatedTransactions,
        newIdsRules: outcome.newIdsRules,
        newIncidentCase: outcome.newIncidentCase,
        blockedActorIds: outcome.blockedActorIds,
        executionRecord: outcome.executionRecord,
        finding: targetFinding
      });

      setIsContaining(false);
      setStatusNotice({
        type: 'success',
        text: `Contained "${targetFinding.title}" via ${targetPlaybook.name} in ${outcome.executionRecord.latencyMs}ms (${outcome.executionRecord.transactionsBlocked} transactions frozen, ${outcome.executionRecord.idsRulesDeployed} IDS rules deployed, ${outcome.executionRecord.quarantinedAssetCount} assets quarantined).`
      });
    }, 350);
  };

  const handleAutoContainAllCritical = () => {
    const targets = findings.filter(
      f =>
        f.containmentStatus === 'UNCONTAINED' &&
        (f.severity === 'CRITICAL' || (autonomousContainmentEnabled && f.severity === 'HIGH'))
    );
    if (targets.length === 0) {
      setStatusNotice({
        type: 'warning',
        text: 'All critical and high-severity findings are already contained.'
      });
      return;
    }

    setIsContaining(true);
    setTimeout(() => {
      let rollingTransactions = [...transactions];
      const allNewIdsRules: IdsRule[] = [];
      const allNewAssets: QuarantinedAsset[] = [];
      const allBlockedActors: string[] = [];
      const newExecRecords: ContainmentExecutionRecord[] = [];
      let totalBlockedTx = 0;

      for (const finding of targets) {
        const matchedPlaybook =
          playbooks.find(p => p.id === finding.recommendedPlaybookId) || playbooks[0];
        const outcome = executeContainmentPlaybook({
          finding,
          playbook: matchedPlaybook,
          transactions: rollingTransactions,
          mode: 'AUTONOMOUS',
          analystId
        });
        rollingTransactions = outcome.updatedTransactions;
        allNewIdsRules.push(...outcome.newIdsRules);
        allNewAssets.push(...outcome.newQuarantinedAssets);
        allBlockedActors.push(...outcome.blockedActorIds);
        newExecRecords.push(outcome.executionRecord);
        totalBlockedTx += outcome.executionRecord.transactionsBlocked;

        onApplyContainment({
          updatedTransactions: rollingTransactions,
          newIdsRules: outcome.newIdsRules,
          newIncidentCase: outcome.newIncidentCase,
          blockedActorIds: outcome.blockedActorIds,
          executionRecord: outcome.executionRecord,
          finding
        });
      }

      setQuarantinedAssets(prev => {
        const existingKeys = new Set(prev.filter(a => a.status === 'ACTIVE').map(a => `${a.assetType}:${a.value}`));
        const dedupedNew = allNewAssets.filter(a => !existingKeys.has(`${a.assetType}:${a.value}`));
        return [...dedupedNew, ...prev];
      });
      setExecutionHistory(prev => [...newExecRecords, ...prev].slice(0, 20));
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setContainmentOverrides(prev => {
        const next = { ...prev };
        for (const t of targets) {
          next[t.id] = {
            status: 'CONTAINED',
            containedAt: nowTime,
            containedByPlaybook: 'Autonomous SOAR Sweep'
          };
        }
        return next;
      });

      setIsContaining(false);
      setStatusNotice({
        type: 'success',
        text: `Autonomous containment neutralized ${targets.length} active findings: ${totalBlockedTx} transactions frozen, ${allNewIdsRules.length} IDS Block rules deployed, ${allNewAssets.length} entities quarantined.`
      });
    }, 450);
  };

  const handleRollbackExecution = (record: ContainmentExecutionRecord) => {
    onRollbackContainment(record);
    const assetIdSet = new Set(record.rollbackSnapshot.quarantinedAssetIds);
    setQuarantinedAssets(prev =>
      prev.map(a => (assetIdSet.has(a.id) ? { ...a, status: 'RELEASED' } : a))
    );
    setExecutionHistory(prev =>
      prev.map(r => (r.executionId === record.executionId ? { ...r, status: 'ROLLED_BACK' } : r))
    );
    setContainmentOverrides(prev => ({
      ...prev,
      [record.findingId]: { status: 'UNCONTAINED' }
    }));
    setStatusNotice({
      type: 'warning',
      text: `Rolled back containment run ${record.executionId}. Restored prior transaction states and released ${record.rollbackSnapshot.quarantinedAssetIds.length} quarantined assets.`
    });
  };

  const handleReleaseQuarantinedAsset = (assetId: string) => {
    const target = quarantinedAssets.find(a => a.id === assetId);
    setQuarantinedAssets(prev => prev.map(a => (a.id === assetId ? { ...a, status: 'RELEASED' } : a)));
    if (target && onAddLog) {
      onAddLog(`CONTAINMENT_RELEASE: Released quarantined ${target.assetType} (${target.value}).`);
    }
  };

  const handleTogglePlaybookAuto = (playbookId: string) => {
    setPlaybooks(prev =>
      prev.map(p => (p.id === playbookId ? { ...p, autoExecuteEnabled: !p.autoExecuteEnabled } : p))
    );
  };

  const handleSimulateLiveIntrusion = () => {
    const scenario = generateLiveThreatHuntScenario(analystId);
    onInjectThreatScenario(scenario);

    if (autonomousContainmentEnabled) {
      // Automatically hunt and report so analyst can observe or contain
      setStatusNotice({
        type: 'warning',
        text: `Simulated live intrusion (${scenario.intrusionEvent.id}) & 2 linked offshore split-wire transfers from 194.26.135.0/24. Autonomous containment is armed — click "Auto-Contain Critical" or inspect the surfaced findings below.`
      });
    } else {
      setStatusNotice({
        type: 'warning',
        text: `Injected live threat scenario (${scenario.intrusionEvent.id}) across 194.26.135.0/24. Run a threat hunt or select a finding to trigger containment.`
      });
    }

    if (onAddSecurityLog) {
      onAddSecurityLog(
        'THREAT_HUNT_SIMULATION',
        'CRITICAL',
        `Injected coordinated lateral movement & split-wire intrusion from 194.26.135.0/24 (${scenario.transactions.map(t => t.id).join(', ')}).`
      );
    }
  };

  return (
    <div
      id="threat-hunting-containment-view"
      data-testid="threat-hunting-containment-view"
      className="space-y-6 text-slate-100"
    >
      {/* Top Header & Primary Actions */}
      <div className="p-6 rounded-2xl bg-[#0b1220] border border-white/10 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>Proactive Security Operations</span>
              <span aria-hidden="true">·</span>
              <span>MITRE ATT&amp;CK Telemetry Sweeps</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-emerald-400">
                {scannedEventsCount} Correlated Events
              </span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              Threat Hunting &amp; Automated Containment Response
            </h1>
            <p className="text-sm text-slate-400 max-w-3xl leading-relaxed">
              Actively hunt covert fraud rings, credential hijacking, and network intrusions across live telemetry, then
              execute reversible SOAR containment playbooks to freeze transfers, quarantine subnets, deploy IDS drop rules,
              and escalate incident cases.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              id="btn-toggle-autonomous-containment"
              data-testid="btn-toggle-autonomous-containment"
              type="button"
              onClick={() => setAutonomousContainmentEnabled(prev => !prev)}
              className={`px-3.5 py-2 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                autonomousContainmentEnabled
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-white/5 border-white/15 text-slate-400 hover:text-white'
              }`}
            >
              Auto-Contain: {autonomousContainmentEnabled ? 'Armed' : 'Manual Only'}
            </button>

            <button
              id="btn-simulate-threat-hunt-intrusion"
              data-testid="btn-simulate-threat-hunt-intrusion"
              type="button"
              onClick={handleSimulateLiveIntrusion}
              className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-xs font-medium text-slate-200 flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-3.5 h-3.5 text-amber-400" />
              <span>Simulate Intrusion</span>
            </button>

            <button
              id="btn-run-threat-hunt"
              data-testid="btn-run-threat-hunt"
              type="button"
              disabled={isHunting}
              onClick={() => handleRunHunt()}
              className="px-4 py-2 rounded-lg bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/40 text-blue-200 font-semibold text-xs flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <Crosshair className={`w-3.5 h-3.5 ${isHunting ? 'animate-spin' : ''}`} />
              <span>{isHunting ? 'Hunting...' : 'Run Threat Hunt'}</span>
            </button>

            <button
              id="btn-auto-contain-critical"
              data-testid="btn-auto-contain-critical"
              type="button"
              disabled={isContaining || metrics.uncontainedCount === 0}
              onClick={handleAutoContainAllCritical}
              className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white font-semibold text-xs flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <ShieldBan className="w-3.5 h-3.5" />
              <span>{isContaining ? 'Containing...' : 'Auto-Contain Critical'}</span>
            </button>
          </div>
        </div>

        {statusNotice && (
          <div
            id="threat-hunting-status-banner"
            data-testid="threat-hunting-status-banner"
            className={`px-4 py-3 rounded-xl border text-xs flex items-center justify-between gap-3 ${
              statusNotice.type === 'success'
                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                : 'bg-amber-500/10 border-amber-500/35 text-amber-200'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {statusNotice.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
              )}
              <span>{statusNotice.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setStatusNotice(null)}
              className="text-slate-400 hover:text-white shrink-0"
              aria-label="Dismiss status notice"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* 4-Column KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-1">
          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-1">
            <div className="text-xs text-slate-400">Active Hunt Findings</div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-semibold text-white font-mono tabular-nums">
                {metrics.uncontainedCount}
              </span>
              <span className="text-xs font-mono tabular-nums text-rose-400">
                {metrics.criticalCount} Critical uncontained
              </span>
            </div>
            <div className="text-xs text-slate-400 font-mono tabular-nums">
              {metrics.totalFindings} total hypotheses matched
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-1">
            <div className="text-xs text-slate-400">Uncontained Exposure</div>
            <div className="text-xl font-semibold text-amber-400 font-mono tabular-nums">
              ${metrics.activeExposureUsd.toLocaleString()}
            </div>
            <div className="text-xs text-slate-400">
              Across flagged transfers &amp; correlated accounts
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-1">
            <div className="text-xs text-slate-400">Automated Containments</div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl font-semibold text-emerald-400 font-mono tabular-nums">
                {metrics.containmentsCount}
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-400">
                MTTC {metrics.avgLatencyMs}ms
              </span>
            </div>
            <div className="text-xs text-slate-400">
              Reversible ledger blocks &amp; IDS/IPS drop rules
            </div>
          </div>

          <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-1">
            <div className="text-xs text-slate-400">Quarantined Entities</div>
            <div className="text-xl font-semibold text-white font-mono tabular-nums">
              {metrics.activeQuarantines}
            </div>
            <div className="text-xs text-slate-400">
              Active IP subnets, device bans &amp; isolated users
            </div>
          </div>
        </div>
      </div>

      {/* Interactive Threat Hunt Query Bar & MITRE Hypothesis Presets */}
      <div className="p-5 rounded-2xl bg-[#0b1220] border border-white/10 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Terminal className="w-4 h-4 text-emerald-400 shrink-0" />
            <h2 className="text-sm font-semibold text-white">Structured Threat Hunt Query Console</h2>
          </div>
          <div className="text-xs font-mono text-slate-400">
            Syntax: score&gt;=75 · amount&gt;=2000 · age&lt;=14 · ip:194.26 · device:Headless · afterhours:true · subnet_cluster&gt;=2
          </div>
        </div>

        <form
          onSubmit={e => {
            e.preventDefault();
            handleRunHunt(huntQuery, null);
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="input-threat-hunt-query"
              data-testid="input-threat-hunt-query"
              type="text"
              value={huntQuery}
              onChange={e => setHuntQuery(e.target.value)}
              placeholder='Enter structured hunt query (e.g. "score>=75 afterhours:true" or "ip:194.26")...'
              className="w-full bg-black/50 border border-white/15 focus:border-emerald-500/60 rounded-xl py-2.5 pl-10 pr-10 text-xs font-mono text-white placeholder:text-slate-500 outline-none"
            />
            {huntQuery && (
              <button
                type="button"
                onClick={() => handleRunHunt('', null)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                aria-label="Clear query"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors whitespace-nowrap shrink-0"
          >
            Execute Query
          </button>
        </form>

        {/* Hypothesis Quick Launchers */}
        <div className="flex items-center gap-2 flex-wrap pt-1">
          <span className="text-xs text-slate-400 mr-1">MITRE Hypotheses:</span>
          {THREAT_HUNT_HYPOTHESES.map(hyp => (
            <button
              key={hyp.id}
              type="button"
              onClick={() => handleRunHunt(hyp.defaultQuery, hyp.id)}
              className={`px-3 py-1.5 rounded-lg text-xs border transition-colors whitespace-nowrap ${
                activeHypothesisId === hyp.id
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 font-medium'
                  : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/10 text-slate-300'
              }`}
            >
              <span className="font-mono text-slate-400 mr-1.5">{hyp.mitreTechniqueId}</span>
              <span>{hyp.name}</span>
            </button>
          ))}
        </div>

        {/* Live Custom Query Matches Strip */}
        {huntQuery.trim() && (
          <div className="pt-3 border-t border-white/10 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-200">
                Direct Query Matches ({customMatches.length} live transactions matched &ldquo;{huntQuery.trim()}&rdquo;)
              </span>
              <span className="font-mono tabular-nums text-slate-400">
                Total Volume: ${customMatches.reduce((s, t) => s + (t.amount || 0), 0).toLocaleString()}
              </span>
            </div>

            {customMatches.length === 0 ? (
              <div className="p-3 rounded-lg bg-white/[0.02] border border-white/10 text-xs text-slate-400">
                No transactions currently match this filter expression. Try broadening the threshold or clicking &ldquo;Simulate Intrusion&rdquo;.
              </div>
            ) : (
              <div className="overflow-x-auto max-h-48 overflow-y-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] text-slate-400 font-medium">
                      <th className="py-1.5 pr-3">Transaction</th>
                      <th className="py-1.5 px-2">Account</th>
                      <th className="py-1.5 px-2">IP / Device</th>
                      <th className="py-1.5 px-2 text-right">Amount</th>
                      <th className="py-1.5 px-2 text-right">Risk</th>
                      <th className="py-1.5 pl-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-xs">
                    {customMatches.slice(0, 12).map(tx => (
                      <tr
                        key={tx.id}
                        onClick={() => onInspectTransaction(tx.id)}
                        className="hover:bg-white/[0.03] cursor-pointer transition-colors"
                      >
                        <td className="py-2 pr-3 font-mono text-white whitespace-nowrap">{tx.id}</td>
                        <td className="py-2 px-2 text-slate-300 whitespace-nowrap">{tx.userId}</td>
                        <td className="py-2 px-2 font-mono text-[11px] text-slate-400 truncate max-w-[220px]">
                          {tx.ipAddress} · {tx.device}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-white whitespace-nowrap">
                          ${tx.amount.toLocaleString()}
                        </td>
                        <td className="py-2 px-2 text-right font-mono tabular-nums text-rose-400 font-semibold whitespace-nowrap">
                          {tx.score}%
                        </td>
                        <td className="py-2 pl-2 text-right font-mono text-[11px] uppercase text-slate-300 whitespace-nowrap">
                          {tx.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Main 2-Column Workspace: Left Findings & Evidence Inspector | Right Containment Playbooks & Quarantines */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 7 Columns: Surfaced Threat Findings + Selected Finding Containment Workbench */}
        <div className="xl:col-span-7 space-y-6">
          <div className="p-5 rounded-2xl bg-[#0b1220] border border-white/10 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Active Threat Hunt Findings</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Select a finding to inspect correlated IOCs and trigger automated containment playbooks
                </p>
              </div>
              <div className="flex items-center gap-1 p-1 rounded-lg bg-white/5 border border-white/10">
                {(
                  [
                    { id: 'ALL', label: 'All' },
                    { id: 'UNCONTAINED', label: 'Uncontained' },
                    { id: 'CRITICAL', label: 'Critical' },
                    { id: 'CONTAINED', label: 'Contained' }
                  ] as const
                ).map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setSeverityFilter(tab.id)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-medium transition-colors whitespace-nowrap ${
                      severityFilter === tab.id
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {filteredFindings.length === 0 ? (
              <div className="py-10 text-center space-y-2">
                <ShieldCheck className="w-8 h-8 text-emerald-400/70 mx-auto" />
                <div className="text-sm font-medium text-white">No findings in this filter view</div>
                <p className="text-xs text-slate-400">
                  Switch filters or run a fresh threat hunt sweep across active telemetry.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] text-slate-400 font-medium">
                      <th className="py-2 pr-3">Threat Finding</th>
                      <th className="py-2 px-2">MITRE</th>
                      <th className="py-2 px-2 text-right">Exposure</th>
                      <th className="py-2 px-2 text-right">Confidence</th>
                      <th className="py-2 pl-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-xs">
                    {filteredFindings.map(finding => {
                      const isSelected = selectedFinding?.id === finding.id;
                      return (
                        <tr
                          key={finding.id}
                          onClick={() => {
                            setSelectedFindingId(finding.id);
                            setSelectedPlaybookId(finding.recommendedPlaybookId);
                          }}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-emerald-500/10' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <td className="py-3 pr-3">
                            <div className="font-medium text-white">{finding.title}</div>
                            <div className="text-[11px] text-slate-400 mt-0.5">
                              {finding.matchedTxIds.length} records · {finding.affectedUsers.length} accounts ·{' '}
                              {finding.suspiciousSubnets.length} subnets
                            </div>
                          </td>
                          <td className="py-3 px-2 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                            {finding.mitreTechniqueId}
                            <div className="text-[10px] font-sans text-slate-500">{finding.mitreTactic}</div>
                          </td>
                          <td className="py-3 px-2 text-right font-mono tabular-nums text-white whitespace-nowrap">
                            ${finding.exposureUsd.toLocaleString()}
                          </td>
                          <td className="py-3 px-2 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                            {finding.confidencePct}%
                          </td>
                          <td className="py-3 pl-2 text-right whitespace-nowrap">
                            <span
                              className={`text-[11px] font-semibold ${
                                finding.containmentStatus === 'CONTAINED'
                                  ? 'text-emerald-400'
                                  : finding.severity === 'CRITICAL'
                                  ? 'text-rose-400'
                                  : 'text-amber-400'
                              }`}
                            >
                              {finding.containmentStatus === 'CONTAINED'
                                ? 'Contained'
                                : `${finding.severity} · Active`}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Selected Finding Deep Evidence & Response Workbench */}
          {selectedFinding && (
            <div
              id="selected-threat-finding-workbench"
              data-testid="selected-threat-finding-workbench"
              className="p-5 rounded-2xl bg-[#0b1220] border border-white/10 space-y-5"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 border-b border-white/10 pb-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
                    <span
                      className={
                        selectedFinding.severity === 'CRITICAL'
                          ? 'text-rose-400 font-semibold'
                          : 'text-amber-400 font-semibold'
                      }
                    >
                      {selectedFinding.severity}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedFinding.mitreTechniqueId}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedFinding.mitreTactic}</span>
                    <span aria-hidden="true">·</span>
                    <span>Detected {selectedFinding.detectedAt}</span>
                  </div>
                  <h3 className="text-base font-semibold text-white">{selectedFinding.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed">{selectedFinding.evidenceSummary}</p>
                </div>

                <button
                  id="btn-execute-selected-containment"
                  data-testid="btn-execute-selected-containment"
                  type="button"
                  disabled={isContaining || selectedFinding.containmentStatus === 'CONTAINED'}
                  onClick={() =>
                    handleExecuteContainment(selectedFinding, selectedPlaybook, 'ANALYST_TRIGGERED')
                  }
                  className="px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:bg-emerald-500/20 disabled:text-emerald-300 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                >
                  {selectedFinding.containmentStatus === 'CONTAINED' ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Contained</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5" />
                      <span>Execute Containment</span>
                    </>
                  )}
                </button>
              </div>

              {/* Extracted IOCs Grid */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-white/[0.02] border border-white/10 space-y-1">
                  <div className="text-[11px] text-slate-400">Suspicious Subnets / IPs</div>
                  <div className="font-mono text-slate-200 break-all">
                    {selectedFinding.suspiciousSubnets.slice(0, 3).join(', ') || 'None extracted'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.02] border border-white/10 space-y-1">
                  <div className="text-[11px] text-slate-400">Linked Device Fingerprints</div>
                  <div className="font-mono text-slate-200 break-all">
                    {selectedFinding.suspiciousDevices.slice(0, 2).join(', ') || 'None extracted'}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-white/[0.02] border border-white/10 space-y-1">
                  <div className="text-[11px] text-slate-400">Affected Accounts</div>
                  <div className="font-mono text-slate-200 break-all">
                    {selectedFinding.affectedUsers.slice(0, 3).join(', ') || 'None extracted'}
                  </div>
                </div>
              </div>

              {/* Playbook Selector for this Finding */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-white/[0.03] border border-white/10">
                <div className="text-xs">
                  <div className="font-medium text-white">Selected Containment Playbook</div>
                  <div className="text-slate-400 mt-0.5">{selectedPlaybook.description}</div>
                </div>
                <select
                  aria-label="Select containment playbook"
                  value={activePlaybookId}
                  onChange={e => setSelectedPlaybookId(e.target.value)}
                  className="bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-emerald-500/60 shrink-0"
                >
                  {playbooks.map(pb => (
                    <option key={pb.id} value={pb.id}>
                      {pb.name}
                    </option>
                  ))}
                </select>
              </div>

              {/* Correlated Transactions Evidence List */}
              {selectedFindingTransactions.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-slate-300">
                    Correlated Ledger Evidence ({selectedFindingTransactions.length} Transactions)
                  </div>
                  <div className="overflow-x-auto max-h-52 overflow-y-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/10 text-[11px] text-slate-400 font-medium">
                          <th className="py-1.5 pr-3">Transaction</th>
                          <th className="py-1.5 px-2">Merchant</th>
                          <th className="py-1.5 px-2 text-right">Amount</th>
                          <th className="py-1.5 px-2 text-right">Score</th>
                          <th className="py-1.5 pl-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/5 text-xs">
                        {selectedFindingTransactions.map(tx => (
                          <tr key={tx.id} className="hover:bg-white/[0.02]">
                            <td className="py-2 pr-3 font-mono text-white whitespace-nowrap">{tx.id}</td>
                            <td className="py-2 px-2 text-slate-300 truncate max-w-[160px]">{tx.merchant}</td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-white whitespace-nowrap">
                              ${tx.amount.toLocaleString()}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-rose-400 font-semibold whitespace-nowrap">
                              {tx.score}%
                            </td>
                            <td className="py-2 pl-2 text-right whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => onInspectTransaction(tx.id)}
                                className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-300 hover:text-white transition-colors"
                              >
                                <Eye className="w-3 h-3" />
                                <span>Inspect</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right 5 Columns: Automated Containment Playbooks & Active Quarantine Registry */}
        <div className="xl:col-span-5 space-y-6">
          {/* SOAR Containment Playbooks */}
          <div className="p-5 rounded-2xl bg-[#0b1220] border border-white/10 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Automated Containment Playbooks</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Configure autonomous SOAR response policies across gateway, IDS/IPS, and case workflows
                </p>
              </div>
              <ShieldAlert className="w-4 h-4 text-slate-400 shrink-0" />
            </div>

            <div className="divide-y divide-white/10">
              {playbooks.map(pb => (
                <div key={pb.id} className="py-3.5 first:pt-0 last:pb-0 space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-white">{pb.name}</div>
                      <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">{pb.description}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleTogglePlaybookAuto(pb.id)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap shrink-0 ${
                        pb.autoExecuteEnabled
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                      }`}
                    >
                      {pb.autoExecuteEnabled ? 'Auto-Run ON' : 'Manual'}
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap text-[11px] font-mono text-slate-400">
                    <span>
                      Trigger &ge; {pb.minSeverityForAuto} · SLA ~{pb.estimatedLatencyMs}ms
                    </span>
                    {selectedFinding && selectedFinding.containmentStatus !== 'CONTAINED' && (
                      <button
                        type="button"
                        onClick={() => handleExecuteContainment(selectedFinding, pb, 'ANALYST_TRIGGERED')}
                        className="text-emerald-400 hover:text-emerald-300 font-sans font-medium"
                      >
                        Run on Selected Finding &rarr;
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Active Quarantine Registry */}
          <div className="p-5 rounded-2xl bg-[#0b1220] border border-white/10 space-y-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-white">Active Quarantine Registry</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Live blocked IP subnets, banned device fingerprints, and isolated user accounts
                </p>
              </div>
              {onNavigateToView && (
                <button
                  type="button"
                  onClick={() => onNavigateToView('IDS_IPS')}
                  className="text-xs text-blue-300 hover:text-white inline-flex items-center gap-1 whitespace-nowrap"
                >
                  <span>IDS/IPS Rules</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {quarantinedAssets.length === 0 ? (
              <div className="py-8 text-center space-y-1.5">
                <Lock className="w-6 h-6 text-slate-500 mx-auto" />
                <div className="text-xs font-medium text-slate-300">No entities currently quarantined</div>
                <p className="text-[11px] text-slate-500">
                  Execute a containment playbook to isolate attacking subnets, devices, or compromised accounts.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/10 max-h-72 overflow-y-auto">
                {quarantinedAssets.map(asset => (
                  <div key={asset.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-mono text-white truncate">{asset.value}</div>
                      <div className="text-[11px] text-slate-400">
                        {asset.assetType.replace('_', ' ')} · {asset.quarantinedAt}
                      </div>
                    </div>
                    {asset.status === 'ACTIVE' ? (
                      <button
                        type="button"
                        onClick={() => handleReleaseQuarantinedAsset(asset.id)}
                        className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-[11px] font-medium text-slate-200 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                      >
                        <Unlock className="w-3 h-3 text-amber-400" />
                        <span>Release</span>
                      </button>
                    ) : (
                      <span className="text-[11px] font-mono text-slate-500 shrink-0">Released</span>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Containment Execution Audit Log */}
      <div className="p-5 rounded-2xl bg-[#0b1220] border border-white/10 space-y-4">
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div>
            <h2 className="text-sm font-semibold text-white">Containment Execution &amp; Rollback Log</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Verifiable SOAR response timeline with one-click rollback to prior ledger and firewall state
            </p>
          </div>
          <History className="w-4 h-4 text-slate-400 shrink-0" />
        </div>

        {executionHistory.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            No containment playbooks have been executed in this session yet. Click &ldquo;Execute Containment&rdquo; or
            &ldquo;Auto-Contain Critical&rdquo; to neutralize active findings.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 text-[11px] text-slate-400 font-medium">
                  <th className="py-2 pr-3">Execution ID</th>
                  <th className="py-2 px-3">Finding &amp; Playbook</th>
                  <th className="py-2 px-3 text-right">Tx Frozen</th>
                  <th className="py-2 px-3 text-right">IDS Rules</th>
                  <th className="py-2 px-3 text-right">Latency</th>
                  <th className="py-2 pl-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs">
                {executionHistory.map(rec => (
                  <tr key={rec.executionId} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-3 font-mono text-slate-300 whitespace-nowrap">
                      {rec.executionId}
                      <div className="text-[10px] text-slate-500">
                        {rec.timestamp} · {rec.mode === 'AUTONOMOUS' ? 'Autonomous' : 'Analyst'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-white">{rec.findingTitle}</div>
                      <div className="text-[11px] text-slate-400">
                        {rec.playbookName}
                        {rec.caseCreatedId ? ` · Case ${rec.caseCreatedId}` : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white whitespace-nowrap">
                      {rec.transactionsBlocked}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-blue-300 whitespace-nowrap">
                      {rec.idsRulesDeployed}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-400 whitespace-nowrap">
                      {rec.latencyMs}ms
                    </td>
                    <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                      {rec.status === 'CONTAINED' ? (
                        <button
                          type="button"
                          onClick={() => handleRollbackExecution(rec)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-[11px] font-medium text-slate-200 transition-colors"
                        >
                          <RotateCcw className="w-3 h-3 text-amber-400" />
                          <span>Rollback</span>
                        </button>
                      ) : (
                        <span className="text-[11px] font-mono text-amber-400">Rolled Back</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
