import React, { useState, useMemo, useEffect, useRef, useCallback } from 'react';
import {
  Search,
  ShieldAlert,
  ShieldCheck,
  ShieldBan,
  AlertTriangle,
  Download,
  Copy,
  Check,
  ExternalLink,
  RotateCcw,
  Layers,
  Filter,
  ArrowUpRight,
  SlidersHorizontal,
  PlusCircle,
  CheckCircle2,
  X,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid
} from 'recharts';
import {
  Transaction,
  IntrusionEvent,
  IdsRule,
  MalwareEvent,
  DlpEvent,
  BehavioralAnomaly,
  ThreatActor,
  AmlCase,
  SecurityLog,
  SecurityAlert,
  Case
} from '../../types';
import {
  SiemSourceId,
  SiemSeverity,
  SiemEvent,
  SiemCorrelationRule,
  SiemCorrelatedIncident,
  INITIAL_SIEM_CORRELATION_RULES,
  SIEM_SOURCE_META,
  normalizePlatformTelemetryToSiem,
  correlateSiemEvents,
  computeSiemSourceHealth,
  buildSiemVolumeTimeline,
  serializeSiemCsv,
  serializeSiemCef,
  generateSiemMultiSourceDrill,
  buildCaseFromSiemIncident
} from '../lib/siemEngine';
import { buildSiemIndex, querySiemIndex } from '../lib/indexingPipelineEngine';

interface SiemCenterViewProps {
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
  analystId?: string;
  onInspectTransaction: (txId: string) => void;
  onNavigateToTool: (viewName: string) => void;
  onEscalateIncidentToCase: (newCase: Case, incident: SiemCorrelatedIncident) => void;
  onContainSiemIncident: (payload: {
    incident: SiemCorrelatedIncident;
    txIdsToBlock: string[];
    newIdsRule: IdsRule | null;
  }) => void;
  onBlockSingleTransaction: (txId: string, reason: string) => void;
  onDeployIdsRule: (rule: IdsRule) => void;
  onInjectMultiSourceDrill: (drill: {
    transaction: Transaction;
    intrusionEvent: IntrusionEvent;
    uebaAnomaly: BehavioralAnomaly;
    dlpEvent: DlpEvent;
  }) => void;
  onAddLog?: (msg: string) => void;
  externalQuery?: string;
  externalSelectedEventId?: string | null;
  onSyncExternalQuery?: (query: string) => void;
}

const SAVED_QUERIES: { label: string; query: string }[] = [
  { label: 'Critical Severity', query: 'severity:critical' },
  { label: 'High-Risk Ledger', query: 'source:ledger risk>=75' },
  { label: 'IDS/IPS Detections', query: 'source:ids' },
  { label: 'DLP Exfiltration', query: 'source:dlp' },
  { label: 'UEBA Anomalies', query: 'source:ueba' },
  { label: 'Blocked Actions', query: 'outcome:blocked' }
];

const STREAM_HEIGHT_STEPS = [
  { label: '380px', className: 'max-h-[380px]' },
  { label: '540px', className: 'max-h-[540px]' },
  { label: '700px', className: 'max-h-[700px]' },
  { label: '860px', className: 'max-h-[860px]' },
  { label: '1040px', className: 'max-h-[1040px]' }
] as const;

function triggerDownload(content: string, filename: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function getSeverityTextClass(severity: SiemSeverity): string {
  switch (severity) {
    case 'CRITICAL':
      return 'text-rose-400';
    case 'HIGH':
      return 'text-amber-400';
    case 'MEDIUM':
      return 'text-sky-400';
    case 'LOW':
      return 'text-slate-300';
    default:
      return 'text-slate-400';
  }
}

function getOutcomeTextClass(outcome: SiemEvent['outcome']): string {
  switch (outcome) {
    case 'BLOCKED':
      return 'text-rose-300';
    case 'MITIGATED':
      return 'text-emerald-400';
    case 'DETECTED':
      return 'text-amber-300';
    case 'ALLOWED':
      return 'text-slate-300';
    default:
      return 'text-slate-400';
  }
}

export const SiemCenterView: React.FC<SiemCenterViewProps> = ({
  transactions,
  intrusionEvents,
  idsRules,
  malwareEvents,
  dlpEvents,
  uebaAnomalies,
  threatActors,
  amlCases,
  securityLogs,
  securityAlerts,
  terminalLogs,
  cases,
  analystId,
  onInspectTransaction,
  onNavigateToTool,
  onEscalateIncidentToCase,
  onContainSiemIncident,
  onBlockSingleTransaction,
  onDeployIdsRule,
  onInjectMultiSourceDrill,
  onAddLog,
  externalQuery,
  externalSelectedEventId,
  onSyncExternalQuery
}) => {
  const [queryInput, setQueryInput] = useState<string>(externalQuery || '');
  const [activeSourceFilter, setActiveSourceFilter] = useState<SiemSourceId | 'ALL'>('ALL');
  const [activeSeverityFilter, setActiveSeverityFilter] = useState<SiemSeverity | 'ALL'>('ALL');
  const [activeEventIdFilter, setActiveEventIdFilter] = useState<string[] | null>(null);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(externalSelectedEventId || null);

  useEffect(() => {
    if (externalQuery !== undefined) {
      setQueryInput(externalQuery);
      setActiveEventIdFilter(null);
    }
  }, [externalQuery]);

  useEffect(() => {
    if (externalSelectedEventId) {
      setSelectedEventId(externalSelectedEventId);
    }
  }, [externalSelectedEventId]);
  const [inspectorTab, setInspectorTab] = useState<'PARSED' | 'JSON' | 'CEF'>('PARSED');
  const [correlationRules, setCorrelationRules] = useState<SiemCorrelationRule[]>(
    INITIAL_SIEM_CORRELATION_RULES
  );
  const [containedIncidentIds, setContainedIncidentIds] = useState<Record<string, boolean>>({});
  const [escalatedIncidentIds, setEscalatedIncidentIds] = useState<Record<string, string>>({});
  const [copiedCef, setCopiedCef] = useState<boolean>(false);
  const [statusNotice, setStatusNotice] = useState<{ type: 'success' | 'info'; text: string } | null>(null);
  const streamScrollRef = useRef<HTMLDivElement>(null);
  const [streamScrollMetrics, setStreamScrollMetrics] = useState<{ scrollLeft: number; maxScrollLeft: number }>({
    scrollLeft: 0,
    maxScrollLeft: 0
  });
  const [streamHeightStep, setStreamHeightStep] = useState<number>(1);

  const syncStreamScrollMetrics = useCallback(() => {
    const el = streamScrollRef.current;
    if (!el) return;
    const maxScrollLeft = Math.max(0, Math.round(el.scrollWidth - el.clientWidth));
    const scrollLeft = Math.min(maxScrollLeft, Math.max(0, Math.round(el.scrollLeft)));
    setStreamScrollMetrics(prev =>
      prev.scrollLeft === scrollLeft && prev.maxScrollLeft === maxScrollLeft
        ? prev
        : { scrollLeft, maxScrollLeft }
    );
  }, []);

  // Normalize all platform telemetry streams into unified SIEM records
  const allEvents = useMemo(
    () =>
      normalizePlatformTelemetryToSiem({
        transactions,
        intrusionEvents,
        idsRules,
        malwareEvents,
        dlpEvents,
        uebaAnomalies,
        threatActors,
        amlCases,
        securityLogs,
        securityAlerts,
        terminalLogs,
        cases
      }),
    [
      transactions,
      intrusionEvents,
      idsRules,
      malwareEvents,
      dlpEvents,
      uebaAnomalies,
      threatActors,
      amlCases,
      securityLogs,
      securityAlerts,
      terminalLogs,
      cases
    ]
  );

  const sourceHealth = useMemo(() => computeSiemSourceHealth(allEvents), [allEvents]);

  const correlatedIncidents = useMemo(
    () => correlateSiemEvents(allEvents, correlationRules),
    [allEvents, correlationRules]
  );

  // Build inverted token/trigram index, Bloom pre-filter, B-Tree numeric range index, and LRU cache
  const siemIndex = useMemo(() => buildSiemIndex(allEvents, 8), [allEvents]);

  const indexedQueryResult = useMemo(
    () =>
      querySiemIndex(siemIndex, {
        query: queryInput,
        sourceFilter: activeSourceFilter,
        severityFilter: activeSeverityFilter,
        eventIdFilter: activeEventIdFilter
      }),
    [siemIndex, queryInput, activeSourceFilter, activeSeverityFilter, activeEventIdFilter]
  );

  const filteredEvents = indexedQueryResult.items;

  useEffect(() => {
    const el = streamScrollRef.current;
    if (!el) return;

    const rafId = window.requestAnimationFrame(syncStreamScrollMetrics);
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(() => {
        syncStreamScrollMetrics();
      });
      observer.observe(el);
      if (el.firstElementChild) {
        observer.observe(el.firstElementChild);
      }
    }
    window.addEventListener('resize', syncStreamScrollMetrics);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('resize', syncStreamScrollMetrics);
    };
  }, [filteredEvents.length, streamHeightStep, syncStreamScrollMetrics]);

  const handleStreamSliderChange = useCallback((nextScrollLeft: number) => {
    const el = streamScrollRef.current;
    if (!el) return;
    el.scrollLeft = nextScrollLeft;
    setStreamScrollMetrics(prev => ({
      ...prev,
      scrollLeft: Math.min(prev.maxScrollLeft, Math.max(0, nextScrollLeft))
    }));
  }, []);

  const handleStepStreamScroll = useCallback((deltaPx: number) => {
    const el = streamScrollRef.current;
    if (!el) return;
    const target = Math.min(
      Math.max(0, el.scrollWidth - el.clientWidth),
      Math.max(0, el.scrollLeft + deltaPx)
    );
    el.scrollTo({ left: target, behavior: 'smooth' });
  }, []);

  const volumeTimeline = useMemo(
    () => buildSiemVolumeTimeline(filteredEvents),
    [filteredEvents]
  );

  const selectedEvent = useMemo(
    () => filteredEvents.find(e => e.id === selectedEventId) || filteredEvents[0] || null,
    [filteredEvents, selectedEventId]
  );

  const metrics = useMemo(() => {
    const activeSourcesCount = sourceHealth.filter(s => s.eventCount > 0).length;
    const criticalCount = allEvents.filter(e => e.severity === 'CRITICAL').length;
    const highCount = allEvents.filter(e => e.severity === 'HIGH').length;
    const blockedOrMitigated = allEvents.filter(
      e => e.outcome === 'BLOCKED' || e.outcome === 'MITIGATED'
    ).length;
    const ledgerCount = allEvents.filter(e => e.source === 'LEDGER').length;
    const defenseIntelCount = allEvents.length - ledgerCount;

    return {
      totalEvents: allEvents.length,
      ledgerCount,
      defenseIntelCount,
      activeSourcesCount,
      criticalCount,
      highCount,
      blockedOrMitigated,
      openIncidents: correlatedIncidents.filter(inc => !containedIncidentIds[inc.id]).length
    };
  }, [allEvents, sourceHealth, correlatedIncidents, containedIncidentIds]);

  const handleResetFilters = () => {
    setQueryInput('');
    setActiveSourceFilter('ALL');
    setActiveSeverityFilter('ALL');
    setActiveEventIdFilter(null);
    setStatusNotice({ type: 'info', text: 'Cleared SIEM search query and source filters.' });
  };

  const handleToggleRule = (ruleId: string) => {
    setCorrelationRules(prev =>
      prev.map(r => (r.id === ruleId ? { ...r, enabled: !r.enabled } : r))
    );
  };

  const handlePivotByEntity = (field: 'ip' | 'actor', value: string) => {
    if (!value || value === '0.0.0.0') return;
    const nextToken = `${field}:${value}`;
    setActiveEventIdFilter(null);
    setActiveSourceFilter('ALL');
    setActiveSeverityFilter('ALL');
    setQueryInput(nextToken);
    setStatusNotice({
      type: 'info',
      text: `Pivoted SIEM stream to all cross-tool events matching ${nextToken}.`
    });
  };

  const handleFilterIncidentEvents = (incident: SiemCorrelatedIncident) => {
    setActiveSourceFilter('ALL');
    setActiveSeverityFilter('ALL');
    setQueryInput('');
    setActiveEventIdFilter(incident.matchedEventIds);
    if (incident.matchedEventIds[0]) {
      setSelectedEventId(incident.matchedEventIds[0]);
    }
    setStatusNotice({
      type: 'info',
      text: `Filtered event stream to ${incident.matchedEventIds.length} events linked to ${incident.ruleName}.`
    });
  };

  const handleEscalateIncident = (incident: SiemCorrelatedIncident) => {
    const newCase = buildCaseFromSiemIncident(incident, analystId);
    onEscalateIncidentToCase(newCase, incident);
    setEscalatedIncidentIds(prev => ({ ...prev, [incident.id]: newCase.id }));
    setStatusNotice({
      type: 'success',
      text: `Escalated "${incident.ruleName}" into Case ${newCase.id} with ${newCase.evidence.length} correlated evidence records.`
    });
  };

  const handleContainIncident = (incident: SiemCorrelatedIncident) => {
    const primaryIp = incident.sourceIps.find(ip => ip.includes('.'));
    const newRule: IdsRule | null = primaryIp
      ? {
          id: `RULE-SIEM-${Date.now().toString(36).toUpperCase().slice(-4)}`,
          name: `SIEM Auto-Block (${incident.ruleId}: ${primaryIp})`,
          description: `Automated perimeter deny rule deployed from SIEM correlation ${incident.ruleName} (${incident.mitreTechnique}).`,
          isEnabled: true,
          action: 'Block',
          threshold: 1
        }
      : null;

    onContainSiemIncident({
      incident,
      txIdsToBlock: incident.linkedTxIds,
      newIdsRule: newRule
    });

    setContainedIncidentIds(prev => ({ ...prev, [incident.id]: true }));
    setStatusNotice({
      type: 'success',
      text: `Contained ${incident.ruleName}: ${incident.linkedTxIds.length} ledger transaction(s) blocked${newRule ? ` and IDS/IPS rule ${newRule.id} deployed` : ''}.`
    });
  };

  const handleInjectDrill = () => {
    const drill = generateSiemMultiSourceDrill(analystId);
    onInjectMultiSourceDrill(drill);
    setActiveEventIdFilter(null);
    setActiveSourceFilter('ALL');
    setActiveSeverityFilter('ALL');
    setQueryInput('');
    setStatusNotice({
      type: 'success',
      text: `Ingested synchronized 4-tool attack drill (${drill.transaction.id}, ${drill.intrusionEvent.id}, ${drill.uebaAnomaly.id}, ${drill.dlpEvent.id}) sharing IP ${drill.transaction.ipAddress}.`
    });
  };

  const handleExport = (format: 'CSV' | 'JSON' | 'CEF') => {
    const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
    if (format === 'CSV') {
      triggerDownload(serializeSiemCsv(filteredEvents), `siem-events-${stamp}.csv`, 'text/csv;charset=utf-8;');
    } else if (format === 'CEF') {
      triggerDownload(serializeSiemCef(filteredEvents), `siem-events-${stamp}.cef`, 'text/plain;charset=utf-8;');
    } else {
      triggerDownload(
        JSON.stringify(
          {
            exportedAt: new Date().toISOString(),
            recordCount: filteredEvents.length,
            activeQuery: queryInput || null,
            sourceFilter: activeSourceFilter,
            events: filteredEvents
          },
          null,
          2
        ),
        `siem-events-${stamp}.json`,
        'application/json;charset=utf-8;'
      );
    }

    if (onAddLog) {
      onAddLog(`SIEM_EXPORT: Exported ${filteredEvents.length} normalized events as ${format}.`);
    }
    setStatusNotice({
      type: 'success',
      text: `Exported ${filteredEvents.length} normalized SIEM events as ${format}.`
    });
  };

  const handleCopyCef = (cefLine: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(cefLine).catch(() => {});
    }
    setCopiedCef(true);
    setTimeout(() => setCopiedCef(false), 1800);
  };

  return (
    <div
      id="siem-center-view"
      data-testid="siem-center-view"
      className="space-y-6 text-slate-100"
    >
      {/* Top Workspace Header */}
      <div className="p-6 rounded-2xl bg-[#0b1220] border border-white/10 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>Security Operations</span>
              <span aria-hidden="true">/</span>
              <span>Unified Log Ingestion & Correlation</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight text-white">
              SIEM Event &amp; Correlation Center
            </h1>
            <p className="text-sm text-slate-400 max-w-3xl">
              Real-time log normalization, KQL/SPL query search, CEF export, and multi-source attack chain correlation across the Unified Activity Ledger and every Defense &amp; Intelligence tool.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap shrink-0">
            <button
              id="btn-siem-inject-drill"
              data-testid="btn-siem-inject-drill"
              type="button"
              onClick={handleInjectDrill}
              className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Simulate Multi-Source Attack</span>
            </button>

            <div className="flex items-center rounded-lg border border-white/10 bg-white/[0.03] overflow-hidden">
              <button
                type="button"
                onClick={() => handleExport('CEF')}
                className="px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors flex items-center gap-1.5 whitespace-nowrap"
                title="Download ArcSight CEF syslog file"
              >
                <Download className="w-3.5 h-3.5 text-slate-400" />
                <span>CEF</span>
              </button>
              <div className="w-px h-4 bg-white/10" aria-hidden="true" />
              <button
                type="button"
                onClick={() => handleExport('CSV')}
                className="px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap"
                title="Download CSV table"
              >
                CSV
              </button>
              <div className="w-px h-4 bg-white/10" aria-hidden="true" />
              <button
                type="button"
                onClick={() => handleExport('JSON')}
                className="px-3 py-2 text-xs font-medium text-slate-200 hover:bg-white/10 transition-colors whitespace-nowrap"
                title="Download structured JSON bundle"
              >
                JSON
              </button>
            </div>
          </div>
        </div>

        {/* 4-Column KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 border-t border-white/10">
          <div className="space-y-1">
            <div className="text-xs text-slate-400">Normalized Events Ingested</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-white">
              {metrics.totalEvents.toLocaleString()}
            </div>
            <div className="text-xs text-slate-400 font-mono tabular-nums">
              {metrics.ledgerCount} Ledger · {metrics.defenseIntelCount} Defense &amp; Intel
            </div>
          </div>

          <div className="space-y-1 sm:border-l sm:border-white/10 sm:pl-4">
            <div className="text-xs text-slate-400">Integrated Telemetry Sources</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-emerald-400">
              {metrics.activeSourcesCount} / {sourceHealth.length}
            </div>
            <div className="text-xs text-slate-400">
              Ledger, IDS/IPS, Malware, DLP, UEBA, Intel, AML, Audit
            </div>
          </div>

          <div className="space-y-1 lg:border-l lg:border-white/10 lg:pl-4">
            <div className="text-xs text-slate-400">Correlated Attack Chains</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-rose-400">
              {metrics.openIncidents}
            </div>
            <div className="text-xs text-slate-400 font-mono tabular-nums">
              {correlatedIncidents.length} total detected · {correlationRules.filter(r => r.enabled).length} rules active
            </div>
          </div>

          <div className="space-y-1 sm:border-l sm:border-white/10 sm:pl-4">
            <div className="text-xs text-slate-400">Critical &amp; High Severity</div>
            <div className="text-2xl font-semibold font-mono tabular-nums text-amber-400">
              {metrics.criticalCount + metrics.highCount}
            </div>
            <div className="text-xs text-slate-400 font-mono tabular-nums">
              {metrics.criticalCount} Critical · {metrics.blockedOrMitigated} Blocked / Mitigated
            </div>
          </div>
        </div>
      </div>

      {/* Inline Feedback Notice */}
      {statusNotice && (
        <div className="px-4 py-3 rounded-xl bg-[#0b1220] border border-white/15 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 text-slate-200">
            {statusNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <Filter className="w-4 h-4 text-sky-400 shrink-0" />
            )}
            <span>{statusNotice.text}</span>
          </div>
          <button
            type="button"
            aria-label="Dismiss status notice"
            onClick={() => setStatusNotice(null)}
            className="p-1 text-slate-400 hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Telemetry Source Connector Grid (Interactive Source Filter) */}
      <div className="p-5 rounded-2xl bg-[#0b1220] border border-white/10 space-y-3.5">
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div>
            <h2 className="text-sm font-semibold text-white">
              Integrated Log Connectors
            </h2>
            <p className="text-xs text-slate-400">
              Select any platform tool to scope the SIEM event stream, or open the source module directly.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setActiveSourceFilter('ALL');
              setActiveEventIdFilter(null);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
              activeSourceFilter === 'ALL'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : 'text-slate-300 hover:text-white hover:bg-white/5 border border-white/10'
            }`}
          >
            All Sources ({allEvents.length})
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {sourceHealth.map(connector => {
            const isActive = activeSourceFilter === connector.source;
            return (
              <div
                key={connector.source}
                className={`p-3 rounded-xl border transition-colors flex flex-col justify-between gap-2 ${
                  isActive
                    ? 'bg-emerald-500/10 border-emerald-500/40'
                    : 'bg-white/[0.02] border-white/10 hover:border-white/20'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveEventIdFilter(null);
                      setActiveSourceFilter(isActive ? 'ALL' : connector.source);
                    }}
                    className="text-left flex-1 min-w-0"
                  >
                    <div className="text-xs font-semibold text-white truncate">
                      {connector.label}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      {connector.group === 'UNIFIED_LEDGER'
                        ? 'Unified Ledger'
                        : connector.group === 'DEFENSE'
                          ? 'Defense Tool'
                          : connector.group === 'INTELLIGENCE'
                            ? 'Intelligence Tool'
                            : 'Platform Audit'}
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateToTool(connector.targetView)}
                    title={`Open ${connector.label}`}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between text-xs font-mono tabular-nums pt-1 border-t border-white/5">
                  <span className="text-white font-semibold">{connector.eventCount} events</span>
                  <span className={connector.criticalCount > 0 ? 'text-rose-400' : 'text-slate-400'}>
                    {connector.criticalCount} crit · {connector.highCount} high
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Search Console & Ingestion Volume Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* KQL/SPL Query Console */}
        <div className="lg:col-span-7 p-5 rounded-2xl bg-[#0b1220] border border-white/10 flex flex-col justify-between gap-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-sm font-semibold text-white">SIEM Query Console</h2>
                <span className="text-[11px] text-emerald-400 font-mono tabular-nums">
                  {indexedQueryResult.executionMs} ms · {indexedQueryResult.pruningPct}% pruned · {indexedQueryResult.strategy} · {siemIndex.trigramPostings.size.toLocaleString()} index keys
                </span>
              </div>
              <button
                type="button"
                onClick={() => onNavigateToTool('DATA_PIPELINE')}
                className="text-xs text-slate-300 hover:text-emerald-300 transition-colors flex items-center gap-1 whitespace-nowrap"
              >
                <span>Pipeline Indexing</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="text-[11px] text-slate-400 font-mono">
              Tokens: source: · severity: · outcome: · ip: · actor: · mitre: · risk&gt;=
            </div>

            <form
              onSubmit={e => {
                e.preventDefault();
                setActiveEventIdFilter(null);
                onSyncExternalQuery?.(queryInput);
                if (queryInput.trim()) {
                  setStatusNotice({
                    type: 'info',
                    text: `Found ${filteredEvents.length} matching event(s) for "${queryInput.trim()}" in ${indexedQueryResult.executionMs} ms (${indexedQueryResult.strategy}).`
                  });
                  onAddLog?.(`SIEM_SEARCH: Executed "${queryInput.trim()}" — ${filteredEvents.length} match(es) in ${indexedQueryResult.executionMs}ms`);
                }
              }}
              className="flex items-center gap-2"
            >
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="input-siem-query"
                  data-testid="input-siem-query"
                  type="text"
                  value={queryInput}
                  onChange={e => {
                    setActiveEventIdFilter(null);
                    setQueryInput(e.target.value);
                    onSyncExternalQuery?.(e.target.value);
                  }}
                  placeholder="Search any event, IP, actor, TXID, alert, or e.g. source:ledger risk>=80"
                  className="w-full pl-10 pr-9 py-2.5 rounded-xl bg-black/50 border border-white/15 focus:border-emerald-500/60 text-xs font-mono text-white placeholder:text-slate-500 outline-none"
                />
                {queryInput && (
                  <button
                    type="button"
                    aria-label="Clear SIEM query"
                    onClick={() => {
                      setQueryInput('');
                      setActiveEventIdFilter(null);
                      onSyncExternalQuery?.('');
                    }}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-white transition-colors"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                id="btn-siem-search-submit"
                className="px-3.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-xs transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0"
              >
                <Search className="w-3.5 h-3.5" />
                <span>Search</span>
              </button>
              {(queryInput || activeSourceFilter !== 'ALL' || activeSeverityFilter !== 'ALL' || activeEventIdFilter) && (
                <button
                  type="button"
                  onClick={() => {
                    handleResetFilters();
                    onSyncExternalQuery?.('');
                  }}
                  className="px-3 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-slate-300 flex items-center gap-1.5 whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </form>

            {/* Saved Query Presets */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {SAVED_QUERIES.map(preset => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() => {
                    setActiveEventIdFilter(null);
                    setActiveSourceFilter('ALL');
                    setActiveSeverityFilter('ALL');
                    setQueryInput(preset.query);
                  }}
                  className={`px-2.5 py-1 rounded-lg text-xs border transition-colors whitespace-nowrap ${
                    queryInput === preset.query
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-white/[0.03] hover:bg-white/[0.07] border-white/10 text-slate-300'
                  }`}
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          {/* Severity Segmented Control */}
          <div className="flex items-center justify-between gap-3 flex-wrap pt-3 border-t border-white/10">
            <div className="flex items-center gap-1 p-1 rounded-lg bg-black/40 border border-white/10">
              {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'] as const).map(sev => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setActiveSeverityFilter(sev)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    activeSeverityFilter === sev
                      ? 'bg-white/15 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {sev === 'ALL' ? 'All Severities' : sev.charAt(0) + sev.slice(1).toLowerCase()}
                </button>
              ))}
            </div>

            <div className="text-xs font-mono tabular-nums text-slate-400">
              Showing {filteredEvents.length} of {allEvents.length} events
              {activeEventIdFilter && (
                <span className="text-amber-300 ml-2">
                  (Correlation Scope Active)
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Ingestion Volume Histogram */}
        <div className="lg:col-span-5 p-5 rounded-2xl bg-[#0b1220] border border-white/10 flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Event Ingestion Volume</h2>
              <p className="text-xs text-slate-400">Chronological severity distribution across filtered logs</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] text-slate-400 font-mono">
              <span className="text-rose-400">Crit</span>
              <span className="text-amber-400">High</span>
              <span className="text-sky-400">Med</span>
              <span className="text-slate-400">Low</span>
            </div>
          </div>

          <div className="h-36 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={volumeTimeline} margin={{ top: 4, right: 6, left: -24, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#94a3b8', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid rgba(255,255,255,0.12)',
                    borderRadius: '0.75rem',
                    fontSize: '12px',
                    color: '#f8fafc'
                  }}
                />
                <Bar dataKey="low" stackId="sev" fill="#475569" name="Low / Info" />
                <Bar dataKey="medium" stackId="sev" fill="#38bdf8" name="Medium" />
                <Bar dataKey="high" stackId="sev" fill="#f59e0b" name="High" />
                <Bar dataKey="critical" stackId="sev" fill="#f43f5e" radius={[3, 3, 0, 0]} name="Critical" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Main Operational Split: Normalized Event Stream + Forensic Inspector */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Normalized Event Stream Table */}
        <div className="lg:col-span-7 p-5 rounded-2xl bg-[#0b1220] border border-white/10 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">Unified SIEM Event Stream</h2>
              <p className="text-xs text-slate-400">
                Click any row to inspect parsed attributes, pivot by entity, or copy CEF output.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {filteredEvents.length} records
            </span>
          </div>

          {filteredEvents.length === 0 ? (
            <div className="py-12 text-center space-y-3 border border-dashed border-white/10 rounded-xl">
              <ShieldCheck className="w-8 h-8 text-slate-500 mx-auto" />
              <div className="text-sm font-medium text-white">No SIEM events match the current filter</div>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Reset your active query or run a multi-source attack simulation to generate live cross-tool telemetry.
              </p>
              <div className="flex items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-medium text-white transition-colors"
                >
                  Reset Filters
                </button>
                <button
                  type="button"
                  onClick={handleInjectDrill}
                  className="px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white transition-colors"
                >
                  Simulate Multi-Source Attack
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              <div
                ref={streamScrollRef}
                onScroll={syncStreamScrollMetrics}
                className={`overflow-x-auto ${STREAM_HEIGHT_STEPS[streamHeightStep]?.className || 'max-h-[540px]'} overflow-y-auto custom-scrollbar`}
              >
                <table className="w-full min-w-[960px] text-left border-collapse">
                  <thead className="sticky top-0 bg-[#0b1220] z-10">
                    <tr className="border-b border-white/10 text-[11px] font-medium text-slate-400">
                      <th className="py-2.5 pr-3 whitespace-nowrap">Time</th>
                      <th className="py-2.5 px-2.5 whitespace-nowrap">Source</th>
                      <th className="py-2.5 px-2.5 whitespace-nowrap">Severity</th>
                      <th className="py-2.5 px-2.5 whitespace-nowrap">Event Summary</th>
                      <th className="py-2.5 px-2.5 whitespace-nowrap">Actor &amp; Source IP</th>
                      <th className="py-2.5 px-2.5 whitespace-nowrap">Target / MITRE</th>
                      <th className="py-2.5 px-2.5 whitespace-nowrap">Outcome</th>
                      <th className="py-2.5 pl-2.5 text-right whitespace-nowrap">Risk</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-xs">
                    {filteredEvents.slice(0, 120).map(ev => {
                      const isSelected = selectedEvent?.id === ev.id;
                      return (
                        <tr
                          key={ev.id}
                          onClick={() => setSelectedEventId(ev.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-emerald-500/10' : 'hover:bg-white/[0.03]'
                          }`}
                        >
                          <td className="py-2.5 pr-3 font-mono tabular-nums text-[11px] text-slate-400 whitespace-nowrap">
                            {new Date(ev.timestamp).toLocaleTimeString([], {
                              hour12: false,
                              hour: '2-digit',
                              minute: '2-digit',
                              second: '2-digit'
                            })}
                          </td>
                          <td className="py-2.5 px-2.5 text-slate-300 whitespace-nowrap">
                            <div className="font-medium text-slate-200">{ev.sourceLabel}</div>
                            <div className="text-[10px] text-slate-500">{ev.category}</div>
                          </td>
                          <td className={`py-2.5 px-2.5 font-mono text-[11px] font-semibold whitespace-nowrap ${getSeverityTextClass(ev.severity)}`}>
                            {ev.severity}
                          </td>
                          <td className="py-2.5 px-2.5 min-w-[240px] max-w-[320px]">
                            <div className="text-white font-medium truncate">{ev.title}</div>
                            <div className="text-[11px] text-slate-400 truncate">
                              {ev.summary}
                            </div>
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-[11px] whitespace-nowrap">
                            <div className="text-slate-200">{ev.actor}</div>
                            <div className="text-slate-400">{ev.sourceIp}</div>
                          </td>
                          <td className="py-2.5 px-2.5 font-mono text-[11px] whitespace-nowrap">
                            <div className="text-slate-300 max-w-[160px] truncate">{ev.target}</div>
                            <div className="text-slate-500">{ev.mitreTechnique || '—'}</div>
                          </td>
                          <td className={`py-2.5 px-2.5 font-mono text-[11px] whitespace-nowrap ${getOutcomeTextClass(ev.outcome)}`}>
                            {ev.outcome}
                          </td>
                          <td className="py-2.5 pl-2.5 text-right font-mono tabular-nums font-semibold text-white whitespace-nowrap">
                            {ev.riskScore}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Bottom Visibility & Horizontal Pan Slider Bar */}
              <div
                id="siem-stream-slider-bar"
                data-testid="siem-stream-slider-bar"
                className="pt-3 border-t border-white/10 space-y-2.5"
              >
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    aria-label="Scroll event stream left"
                    disabled={streamScrollMetrics.scrollLeft <= 0}
                    onClick={() => handleStepStreamScroll(-180)}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors shrink-0"
                    title="Scroll columns left"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>

                  <div className="flex-1 flex items-center gap-3 min-w-0">
                    <span className="text-[11px] text-slate-400 font-medium whitespace-nowrap shrink-0">
                      Columns
                    </span>
                    <input
                      id="slider-siem-stream-horizontal"
                      data-testid="slider-siem-stream-horizontal"
                      type="range"
                      aria-label="Pan Unified SIEM Event Stream columns horizontally"
                      min={0}
                      max={Math.max(1, streamScrollMetrics.maxScrollLeft)}
                      step={1}
                      disabled={streamScrollMetrics.maxScrollLeft === 0}
                      value={streamScrollMetrics.maxScrollLeft === 0 ? 0 : streamScrollMetrics.scrollLeft}
                      onChange={e => handleStreamSliderChange(Number(e.target.value))}
                      className="w-full h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-400 disabled:opacity-40 disabled:cursor-default focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60"
                    />
                    <span className="text-[11px] font-mono tabular-nums text-emerald-300 w-9 text-right shrink-0">
                      {streamScrollMetrics.maxScrollLeft > 0
                        ? `${Math.round((streamScrollMetrics.scrollLeft / streamScrollMetrics.maxScrollLeft) * 100)}%`
                        : '100%'}
                    </span>
                  </div>

                  <button
                    type="button"
                    aria-label="Scroll event stream right"
                    disabled={
                      streamScrollMetrics.maxScrollLeft === 0 ||
                      streamScrollMetrics.scrollLeft >= streamScrollMetrics.maxScrollLeft - 1
                    }
                    onClick={() => handleStepStreamScroll(180)}
                    className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white disabled:opacity-35 disabled:cursor-not-allowed transition-colors shrink-0"
                    title="Scroll columns right"
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 flex-wrap text-[11px] text-slate-400">
                  <span className="font-mono tabular-nums">
                    Showing {Math.min(120, filteredEvents.length)} of {filteredEvents.length} events
                  </span>

                  <div className="flex items-center gap-2.5">
                    <label
                      htmlFor="slider-siem-stream-height"
                      className="text-[11px] text-slate-400 whitespace-nowrap"
                    >
                      Panel Height
                    </label>
                    <input
                      id="slider-siem-stream-height"
                      data-testid="slider-siem-stream-height"
                      type="range"
                      aria-label="Adjust Unified SIEM Event Stream panel height"
                      min={0}
                      max={STREAM_HEIGHT_STEPS.length - 1}
                      step={1}
                      value={streamHeightStep}
                      onChange={e => setStreamHeightStep(Number(e.target.value))}
                      className="w-24 h-1.5 bg-slate-800 rounded-lg appearance-none cursor-pointer accent-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60"
                    />
                    <span className="font-mono tabular-nums text-slate-300 w-12 text-right">
                      {STREAM_HEIGHT_STEPS[streamHeightStep]?.label || '540px'}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Event Forensic Inspector & Entity Pivot */}
        <div className="lg:col-span-5 p-5 rounded-2xl bg-[#0b1220] border border-white/10 space-y-4">
          {!selectedEvent ? (
            <div className="py-12 text-center text-xs text-slate-400">
              Select a SIEM event row to inspect normalized telemetry fields and entity pivots.
            </div>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-400 font-mono">
                    <span>{selectedEvent.id}</span>
                    <span aria-hidden="true">·</span>
                    <span className={getSeverityTextClass(selectedEvent.severity)}>
                      {selectedEvent.severity}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedEvent.sourceLabel}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-white break-words">
                    {selectedEvent.title}
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    {selectedEvent.summary}
                  </p>
                </div>
              </div>

              {/* Direct Response & Pivot Actions */}
              <div className="flex items-center gap-2 flex-wrap">
                {selectedEvent.linkedTxId && (
                  <button
                    type="button"
                    onClick={() => onInspectTransaction(selectedEvent.linkedTxId!)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span>Inspect in Forensics</span>
                  </button>
                )}

                {selectedEvent.linkedTxId && selectedEvent.outcome !== 'BLOCKED' && (
                  <button
                    type="button"
                    onClick={() => {
                      onBlockSingleTransaction(
                        selectedEvent.linkedTxId!,
                        `SIEM_DIRECT_INTERDICTION (${selectedEvent.id})`
                      );
                      setStatusNotice({
                        type: 'success',
                        text: `Blocked transaction ${selectedEvent.linkedTxId} directly from SIEM event ${selectedEvent.id}.`
                      });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <ShieldBan className="w-3.5 h-3.5" />
                    <span>Block Transaction</span>
                  </button>
                )}

                {selectedEvent.sourceIp &&
                  selectedEvent.sourceIp.includes('.') &&
                  selectedEvent.sourceIp !== '127.0.0.1' &&
                  selectedEvent.sourceIp !== '0.0.0.0' && (
                    <button
                      type="button"
                      onClick={() => {
                        const newRule: IdsRule = {
                          id: `RULE-SIEM-${Date.now().toString(36).toUpperCase().slice(-4)}`,
                          name: `SIEM IP Deny (${selectedEvent.sourceIp})`,
                          description: `Deployed from SIEM inspector on ${selectedEvent.id} (${selectedEvent.sourceLabel}).`,
                          isEnabled: true,
                          action: 'Block',
                          threshold: 1
                        };
                        onDeployIdsRule(newRule);
                        setStatusNotice({
                          type: 'success',
                          text: `Deployed IDS/IPS Block rule ${newRule.id} for source IP ${selectedEvent.sourceIp}.`
                        });
                      }}
                      className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <ShieldAlert className="w-3.5 h-3.5 text-amber-400" />
                      <span>Block IP in IDS/IPS</span>
                    </button>
                  )}

                <button
                  type="button"
                  onClick={() => onNavigateToTool(selectedEvent.linkedView)}
                  className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open {selectedEvent.sourceLabel}</span>
                </button>
              </div>

              {/* Inspector Format Tabs */}
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                <div className="flex items-center gap-1">
                  {(['PARSED', 'JSON', 'CEF'] as const).map(tab => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setInspectorTab(tab)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                        inspectorTab === tab
                          ? 'bg-white/15 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {tab === 'PARSED' ? 'Normalized Fields' : tab === 'JSON' ? 'Raw JSON' : 'CEF Syslog'}
                    </button>
                  ))}
                </div>
                {inspectorTab === 'CEF' && (
                  <button
                    type="button"
                    onClick={() => handleCopyCef(selectedEvent.cefLine)}
                    className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-xs text-slate-300 flex items-center gap-1.5"
                  >
                    {copiedCef ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy CEF</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {inspectorTab === 'PARSED' && (
                <div className="space-y-3 text-xs">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-0.5">
                      <div className="text-[11px] text-slate-400">Timestamp (UTC)</div>
                      <div className="font-mono text-slate-200 tabular-nums">
                        {new Date(selectedEvent.timestamp).toISOString().replace('T', ' ').slice(0, 19)}
                      </div>
                    </div>
                    <div className="space-y-0.5">
                      <div className="text-[11px] text-slate-400">Risk Score &amp; Outcome</div>
                      <div className="font-mono tabular-nums text-white">
                        {selectedEvent.riskScore}/100 ·{' '}
                        <span className={getOutcomeTextClass(selectedEvent.outcome)}>
                          {selectedEvent.outcome}
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] text-slate-400">Actor / Account</div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-slate-200 truncate">{selectedEvent.actor}</span>
                        <button
                          type="button"
                          onClick={() => handlePivotByEntity('actor', selectedEvent.actor)}
                          className="text-[11px] text-emerald-400 hover:underline shrink-0"
                        >
                          Pivot
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] text-slate-400">Source IP / Origin</div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-slate-200 truncate">{selectedEvent.sourceIp}</span>
                        {selectedEvent.sourceIp && selectedEvent.sourceIp !== '0.0.0.0' && (
                          <button
                            type="button"
                            onClick={() => handlePivotByEntity('ip', selectedEvent.sourceIp)}
                            className="text-[11px] text-emerald-400 hover:underline shrink-0"
                          >
                            Pivot
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="space-y-0.5">
                      <div className="text-[11px] text-slate-400">Target Resource / Merchant</div>
                      <div className="text-slate-200 truncate">{selectedEvent.target}</div>
                    </div>

                    <div className="space-y-0.5">
                      <div className="text-[11px] text-slate-400">MITRE ATT&amp;CK Mapping</div>
                      <div className="font-mono text-slate-200">
                        {selectedEvent.mitreTechnique
                          ? `${selectedEvent.mitreTechnique} · ${selectedEvent.mitreTactic}`
                          : 'General Telemetry'}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {inspectorTab === 'JSON' && (
                <pre className="p-3.5 rounded-xl bg-black/60 border border-white/10 text-[11px] font-mono text-slate-200 overflow-x-auto max-h-72 overflow-y-auto custom-scrollbar">
                  {JSON.stringify(selectedEvent.rawPayload, null, 2)}
                </pre>
              )}

              {inspectorTab === 'CEF' && (
                <div className="p-3.5 rounded-xl bg-black/60 border border-white/10 text-[11px] font-mono text-emerald-300 break-all leading-relaxed">
                  {new Date(selectedEvent.timestamp).toISOString()} {selectedEvent.cefLine}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Bottom Split: Multi-Source Correlated Incidents + Correlation Rules Engine */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Detected Cross-Tool Attack Chains */}
        <div className="lg:col-span-7 p-5 rounded-2xl bg-[#0b1220] border border-white/10 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-rose-400" />
                <span>Correlated Cross-Tool Attack Chains</span>
              </h2>
              <p className="text-xs text-slate-400">
                Multi-source incidents automatically stitched across Unified Activity Ledger and Defense &amp; Intelligence telemetry.
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              {correlatedIncidents.length} active
            </span>
          </div>

          {correlatedIncidents.length === 0 ? (
            <div className="py-10 text-center space-y-2 border border-dashed border-white/10 rounded-xl">
              <ShieldCheck className="w-7 h-7 text-emerald-400/80 mx-auto" />
              <div className="text-sm font-medium text-white">No cross-tool attack chains detected</div>
              <p className="text-xs text-slate-400">
                Enable correlation rules on the right or click &ldquo;Simulate Multi-Source Attack&rdquo; to validate cross-tool stitching.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/10">
              {correlatedIncidents.map(inc => {
                const isContained = Boolean(containedIncidentIds[inc.id]);
                const escalatedCaseId = escalatedIncidentIds[inc.id];

                return (
                  <div key={inc.id} className="py-4 first:pt-0 last:pb-0 space-y-2.5">
                    <div className="flex items-start justify-between gap-3 flex-wrap">
                      <div className="space-y-1 min-w-0">
                        <div className="flex items-center gap-2 text-xs font-mono">
                          <span className={getSeverityTextClass(inc.severity)}>{inc.severity}</span>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span className="text-slate-300">{inc.ruleId}</span>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span className="text-slate-400">
                            {inc.mitreTechnique} ({inc.mitreTactic})
                          </span>
                          <span className="text-slate-600" aria-hidden="true">·</span>
                          <span className="text-slate-300 tabular-nums">{inc.confidencePct}% confidence</span>
                        </div>
                        <h3 className="text-sm font-semibold text-white">{inc.ruleName}</h3>
                        <p className="text-xs text-slate-300 leading-relaxed">{inc.summary}</p>
                        <div className="text-[11px] text-slate-400 font-mono">
                          Sources: {inc.involvedSources.map(s => SIEM_SOURCE_META[s].label).join(' + ')}
                          {inc.sourceIps.length > 0 && ` · IPs: ${inc.sourceIps.slice(0, 3).join(', ')}`}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 flex-wrap pt-1">
                      <span className="text-xs text-slate-400">
                        {inc.matchedEventIds.length} linked events · {inc.linkedTxIds.length} ledger tx
                      </span>

                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => handleFilterIncidentEvents(inc)}
                          className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 transition-colors whitespace-nowrap"
                        >
                          View Linked Events
                        </button>

                        <button
                          type="button"
                          disabled={Boolean(escalatedCaseId)}
                          onClick={() => handleEscalateIncident(inc)}
                          className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-60 border border-white/15 text-xs font-medium text-amber-300 transition-colors whitespace-nowrap"
                        >
                          {escalatedCaseId ? `Escalated (${escalatedCaseId})` : 'Escalate to Case'}
                        </button>

                        <button
                          type="button"
                          disabled={isContained}
                          onClick={() => handleContainIncident(inc)}
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:bg-emerald-500/20 disabled:text-emerald-300 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap"
                        >
                          {isContained ? (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Contained</span>
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>Auto-Contain Chain</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Correlation Rules Management */}
        <div className="lg:col-span-5 p-5 rounded-2xl bg-[#0b1220] border border-white/10 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-white flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-emerald-400" />
              <span>Correlation Rule Engine</span>
            </h2>
            <p className="text-xs text-slate-400">
              Toggle real-time correlation signatures evaluating normalized multi-tool logs.
            </p>
          </div>

          <div className="divide-y divide-white/10">
            {correlationRules.map(rule => (
              <div key={rule.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <span className="text-slate-300">{rule.id}</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className={getSeverityTextClass(rule.severity)}>{rule.severity}</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span className="text-slate-400">{rule.mitreTechnique}</span>
                  </div>
                  <div className="text-xs font-semibold text-white">{rule.name}</div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">{rule.description}</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={rule.enabled}
                  aria-label={`Toggle ${rule.name}`}
                  onClick={() => handleToggleRule(rule.id)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors shrink-0 ${
                    rule.enabled
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                      : 'bg-white/5 border-white/10 text-slate-400'
                  }`}
                >
                  {rule.enabled ? 'Enabled' : 'Paused'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
