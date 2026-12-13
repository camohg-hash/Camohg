import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertOctagon,
  Check,
  Copy,
  Download,
  ExternalLink,
  Filter,
  Link2,
  Maximize2,
  MoveHorizontal,
  Radar,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Terminal,
  X,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type {
  SiemCorrelatedIncident,
  SiemCorrelationRule,
  SiemEvent,
  SiemSeverity,
  SiemSource,
} from "../../types";
import {
  exportSiemEventsToCsv,
  formatSiemEventAsCef,
  SIEM_SOURCE_META,
} from "../lib/siemEngine";
import { querySiemIndex, type SiemSearchIndex } from "../lib/indexingPipelineEngine";

interface SiemCenterViewProps {
  siemIndex: SiemSearchIndex;
  allEvents: SiemEvent[];
  rules: SiemCorrelationRule[];
  incidents: SiemCorrelatedIncident[];
  initialQuery?: string;
  onToggleRule: (ruleId: string) => void;
  onRunAttackDrill: () => void;
  onEscalateIncident: (incident: SiemCorrelatedIncident) => void;
  onContainIncident: (incident: SiemCorrelatedIncident) => void;
  onInspectTransaction: (txId: string) => void;
  onBlockIpFromSiem: (ip: string, reason: string) => void;
  onDeployIdsDropFromSiem: (event: SiemEvent) => void;
}

const STREAM_HEIGHT_CLASSES = [
  "h-[280px]",
  "h-[360px]",
  "h-[460px]",
  "h-[560px]",
  "h-[660px]",
  "h-[760px]",
] as const;

const STREAM_HEIGHT_LABELS = ["280px", "360px", "460px", "560px", "660px", "760px"] as const;

const sevColor = (sev: SiemSeverity) => {
  switch (sev) {
    case "CRITICAL":
      return "text-rose-400 font-bold";
    case "HIGH":
      return "text-orange-400 font-semibold";
    case "MEDIUM":
      return "text-amber-400";
    default:
      return "text-slate-400";
  }
};

export const SiemCenterView: React.FC<SiemCenterViewProps> = ({
  siemIndex,
  allEvents,
  rules,
  incidents,
  initialQuery = "",
  onToggleRule,
  onRunAttackDrill,
  onEscalateIncident,
  onContainIncident,
  onInspectTransaction,
  onBlockIpFromSiem,
  onDeployIdsDropFromSiem,
}) => {
  const [queryInput, setQueryInput] = useState(initialQuery);
  const [appliedQuery, setAppliedQuery] = useState(initialQuery);
  const [sourceFilter, setSourceFilter] = useState<SiemSource | "ALL">("ALL");
  const [severityFilter, setSeverityFilter] = useState<SiemSeverity | "ALL">("ALL");
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [inspectorTab, setInspectorTab] = useState<"parsed" | "json" | "cef">("parsed");
  const [copiedCef, setCopiedCef] = useState(false);
  const [activeSubTab, setActiveSubTab] = useState<"stream" | "incidents" | "rules">("stream");

  // Unified SIEM Event Stream bottom visibility sliders
  const streamScrollRef = useRef<HTMLDivElement | null>(null);
  const [horizontalPanPct, setHorizontalPanPct] = useState(0);
  const [maxScrollLeft, setMaxScrollLeft] = useState(0);
  const [heightStep, setHeightStep] = useState<number>(2); // 460px default

  // Sync external initialQuery only if provided and changed via search pivot
  const prevInitialRef = useRef(initialQuery);
  if (prevInitialRef.current !== initialQuery) {
    prevInitialRef.current = initialQuery;
    if (initialQuery) {
      setQueryInput(initialQuery);
      setAppliedQuery(initialQuery);
    }
  }

  const { results: filteredEvents, metrics } = useMemo(
    () =>
      querySiemIndex(siemIndex, {
        queryText: appliedQuery,
        sourceFilter,
        severityFilter,
      }),
    [siemIndex, appliedQuery, sourceFilter, severityFilter]
  );

  const selectedEvent = useMemo(() => {
    if (selectedEventId) {
      const found = filteredEvents.find((e) => e.id === selectedEventId);
      if (found) return found;
    }
    return filteredEvents[0] || null;
  }, [filteredEvents, selectedEventId]);

  const sourceCounts = useMemo(() => {
    const counts: Record<SiemSource, number> = {
      LEDGER: 0,
      IDS_IPS: 0,
      MALWARE: 0,
      DLP: 0,
      UEBA: 0,
      THREAT_INTEL: 0,
      AML: 0,
      MULE: 0,
      SECURITY_AUDIT: 0,
    };
    for (const ev of allEvents) {
      counts[ev.source] = (counts[ev.source] || 0) + 1;
    }
    return counts;
  }, [allEvents]);

  // Histogram buckets across the filtered stream
  const histogramData = useMemo(() => {
    const bucketCount = 8;
    const now = Date.now();
    const spanMs = 1000 * 60 * 60 * 4; // 4-hour window
    const step = spanMs / bucketCount;
    const buckets = Array.from({ length: bucketCount }, (_, i) => {
      const ts = now - (bucketCount - 1 - i) * step;
      return {
        label: new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        CRITICAL: 0,
        HIGH: 0,
        MEDIUM: 0,
        LOW: 0,
      };
    });

    for (const ev of filteredEvents) {
      const age = Math.max(0, now - ev.timestamp);
      const revIdx = Math.min(bucketCount - 1, Math.floor(age / step));
      const idx = bucketCount - 1 - revIdx;
      buckets[idx][ev.severity]++;
    }
    return buckets;
  }, [filteredEvents]);

  // Measure horizontal scroll bounds via ResizeObserver
  useEffect(() => {
    const el = streamScrollRef.current;
    if (!el) return;
    const measure = () => {
      const max = Math.max(0, el.scrollWidth - el.clientWidth);
      setMaxScrollLeft(max);
      if (max === 0) {
        setHorizontalPanPct(0);
      } else {
        setHorizontalPanPct(Math.round((el.scrollLeft / max) * 100));
      }
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [filteredEvents.length, activeSubTab]);

  const handleHorizontalSliderChange = (pct: number) => {
    setHorizontalPanPct(pct);
    const el = streamScrollRef.current;
    if (!el) return;
    const max = Math.max(0, el.scrollWidth - el.clientWidth);
    el.scrollLeft = Math.round((pct / 100) * max);
  };

  const handleStreamScroll = () => {
    const el = streamScrollRef.current;
    if (!el) return;
    const max = Math.max(0, el.scrollWidth - el.clientWidth);
    setMaxScrollLeft(max);
    if (max > 0) {
      setHorizontalPanPct(Math.round((el.scrollLeft / max) * 100));
    }
  };

  const handleApplyQuery = (e: React.FormEvent) => {
    e.preventDefault();
    setAppliedQuery(queryInput);
  };

  const handleResetFilters = () => {
    setQueryInput("");
    setAppliedQuery("");
    setSourceFilter("ALL");
    setSeverityFilter("ALL");
  };

  const handlePivot = (clause: string) => {
    setQueryInput(clause);
    setAppliedQuery(clause);
    setActiveSubTab("stream");
  };

  const handleCopyCef = async () => {
    if (!selectedEvent) return;
    try {
      await navigator.clipboard.writeText(formatSiemEventAsCef(selectedEvent));
      setCopiedCef(true);
      setTimeout(() => setCopiedCef(false), 1800);
    } catch {
      // clipboard unavailable
    }
  };

  const downloadFile = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleExportCef = () => {
    const lines = filteredEvents.map(formatSiemEventAsCef).join("\n");
    downloadFile(`define-siem-${Date.now()}.cef`, lines, "text/plain");
  };

  const handleExportCsv = () => {
    downloadFile(`define-siem-${Date.now()}.csv`, exportSiemEventsToCsv(filteredEvents), "text/csv");
  };

  const handleExportJson = () => {
    downloadFile(
      `define-siem-${Date.now()}.json`,
      JSON.stringify(filteredEvents, null, 2),
      "application/json"
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <Radar className="w-5 h-5 text-emerald-400" />
            Enterprise SIEM Command Center
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Unified telemetry across Activity Ledger and all 8 Defense & Intelligence tools (including Money Mule Detection) with sub-millisecond indexed search and live cross-source correlation.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onRunAttackDrill}
            className="px-3.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 text-xs font-bold flex items-center gap-1.5 transition-colors"
          >
            <Zap className="w-3.5 h-3.5" /> 4-Source Attack Drill
          </button>
          <button
            type="button"
            onClick={handleExportCef}
            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-semibold border border-white/10 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> CEF
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-semibold border border-white/10 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-semibold border border-white/10 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
        </div>
      </div>

      {/* 9-Source Telemetry Connector Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-9 gap-2.5">
        {(Object.keys(SIEM_SOURCE_META) as SiemSource[]).map((src) => {
          const meta = SIEM_SOURCE_META[src];
          const active = sourceFilter === src;
          return (
            <button
              key={src}
              type="button"
              onClick={() => setSourceFilter(active ? "ALL" : src)}
              className={`text-left rounded-xl p-3 border transition-colors ${
                active
                  ? "bg-emerald-500/15 border-emerald-500/50"
                  : "bg-slate-900/70 border-white/10 hover:border-white/25"
              }`}
            >
              <div className={`text-[10px] font-mono uppercase tracking-wider truncate ${meta.accent}`}>
                {meta.shortLabel}
              </div>
              <div className="text-lg font-bold font-mono tabular-nums text-white mt-0.5">
                {sourceCounts[src]}
              </div>
            </button>
          );
        })}
      </div>

      {/* Indexed KQL/SPL Query Console + Histogram */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-slate-900/70 border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-3">
          <form onSubmit={handleApplyQuery} className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                Indexed KQL / SPL Query Console
              </span>
              <div className="flex items-center gap-3 text-[11px] font-mono text-slate-400 tabular-nums">
                <span>
                  Latency: <strong className="text-emerald-400">{metrics.latencyMs}ms</strong>
                </span>
                <span>
                  Pruned: <strong className="text-cyan-400">{metrics.pruningRatio}%</strong>
                </span>
                <span>
                  {metrics.cacheHit ? (
                    <strong className="text-amber-400">LRU HIT</strong>
                  ) : (
                    <span>Scanned {metrics.scannedCount}/{metrics.totalCorpus}</span>
                  )}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={queryInput}
                  onChange={(e) => {
                    setQueryInput(e.target.value);
                    setAppliedQuery(e.target.value);
                  }}
                  placeholder='Filter: source:IDS_IPS severity:CRITICAL ip:185.220.101.4 risk>=80 or keyword...'
                  className="w-full bg-slate-950 border border-white/10 focus:border-emerald-500/60 rounded-lg pl-9 pr-8 py-2 text-xs font-mono text-white placeholder:text-slate-500 outline-none"
                />
                {queryInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setQueryInput("");
                      setAppliedQuery("");
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-rose-400"
                    aria-label="Clear SIEM query"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
              <button
                type="submit"
                className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors"
              >
                Search
              </button>
              <button
                type="button"
                onClick={handleResetFilters}
                className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold border border-white/10 flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset
              </button>
            </div>
          </form>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/5">
            <div className="flex items-center gap-1.5">
              <Filter className="w-3.5 h-3.5 text-slate-500" />
              {(["ALL", "CRITICAL", "HIGH", "MEDIUM", "LOW"] as const).map((sev) => (
                <button
                  key={sev}
                  type="button"
                  onClick={() => setSeverityFilter(sev)}
                  className={`px-2.5 py-1 rounded text-[11px] font-mono font-semibold transition-colors ${
                    severityFilter === sev
                      ? "bg-white/15 text-white border border-white/20"
                      : "text-slate-400 hover:text-white bg-white/[0.03]"
                  }`}
                >
                  {sev}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setActiveSubTab("stream")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                  activeSubTab === "stream"
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Event Stream ({filteredEvents.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab("incidents")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                  activeSubTab === "incidents"
                    ? "bg-rose-500/20 text-rose-300 border border-rose-500/40"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Attack Chains ({incidents.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab("rules")}
                className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                  activeSubTab === "rules"
                    ? "bg-cyan-500/20 text-cyan-300 border border-cyan-500/40"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                Rules ({rules.filter((r) => r.enabled).length}/{rules.length})
              </button>
            </div>
          </div>
        </div>

        {/* Severity Volume Histogram */}
        <div className="lg:col-span-5 bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-cyan-400" />
              Telemetry Volume & Severity Distribution
            </span>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              {filteredEvents.length} events
            </span>
          </div>
          <div className="h-28 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={histogramData}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 10, fill: "#94a3b8" }} axisLine={false} tickLine={false} width={24} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    border: "1px solid rgba(255,255,255,0.12)",
                    borderRadius: "8px",
                    fontSize: "11px",
                  }}
                />
                <Bar dataKey="CRITICAL" stackId="a" fill="#fb7185" />
                <Bar dataKey="HIGH" stackId="a" fill="#fb923c" />
                <Bar dataKey="MEDIUM" stackId="a" fill="#fbbf24" />
                <Bar dataKey="LOW" stackId="a" fill="#34d399" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Main Sub-View Content */}
      {activeSubTab === "stream" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
          {/* Unified SIEM Event Stream Panel with Bottom Visibility Sliders */}
          <div className="xl:col-span-8 bg-slate-900/70 border border-white/10 rounded-xl overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-white">
                Unified SIEM Event Stream
              </span>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                Showing {filteredEvents.length} normalized events
              </span>
            </div>

            <div
              ref={streamScrollRef}
              onScroll={handleStreamScroll}
              className={`overflow-auto ${STREAM_HEIGHT_CLASSES[heightStep]} transition-[height] duration-150`}
            >
              <table className="min-w-[1060px] w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-950 border-b border-white/10 text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-2.5 px-3">Time</th>
                    <th className="py-2.5 px-3">Source</th>
                    <th className="py-2.5 px-3">Sev</th>
                    <th className="py-2.5 px-3">Event Title & Details</th>
                    <th className="py-2.5 px-3">Actor</th>
                    <th className="py-2.5 px-3">Source IP</th>
                    <th className="py-2.5 px-3">MITRE</th>
                    <th className="py-2.5 px-3 text-right">Risk</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-xs">
                  {filteredEvents.map((ev) => {
                    const isSelected = selectedEvent?.id === ev.id;
                    return (
                      <tr
                        key={ev.id}
                        onClick={() => setSelectedEventId(ev.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? "bg-emerald-500/15" : "hover:bg-white/[0.03]"
                        }`}
                      >
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                          {new Date(ev.timestamp).toLocaleTimeString()}
                        </td>
                        <td className={`py-2.5 px-3 font-mono text-[11px] whitespace-nowrap ${SIEM_SOURCE_META[ev.source].accent}`}>
                          {SIEM_SOURCE_META[ev.source].shortLabel}
                        </td>
                        <td className={`py-2.5 px-3 font-mono text-[11px] whitespace-nowrap ${sevColor(ev.severity)}`}>
                          {ev.severity}
                        </td>
                        <td className="py-2.5 px-3 max-w-[320px]">
                          <div className="text-white font-medium truncate">{ev.title}</div>
                          <div className="text-[11px] text-slate-400 truncate">{ev.description}</div>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-200 whitespace-nowrap">{ev.actor}</td>
                        <td className="py-2.5 px-3 font-mono text-cyan-300 whitespace-nowrap">{ev.ipAddress}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-400 whitespace-nowrap">{ev.mitreTechnique || "—"}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums text-white whitespace-nowrap">
                          {ev.riskScore}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                          {ev.status}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredEvents.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-16 text-center text-slate-500 text-xs font-mono">
                        No SIEM events matched your query. Click Reset to view all telemetry.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* Bottom Visibility Slider Controls (Horizontal Column Pan + Panel Height) */}
            <div className="px-4 py-3 border-t border-white/10 bg-slate-950/90 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3 flex-1 min-w-[240px]">
                <label
                  htmlFor="siem-stream-horizontal-slider"
                  className="text-[11px] font-mono text-slate-300 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <MoveHorizontal className="w-3.5 h-3.5 text-emerald-400" />
                  Column Pan
                </label>
                <input
                  id="siem-stream-horizontal-slider"
                  data-testid="slider-siem-stream-horizontal"
                  type="range"
                  min={0}
                  max={100}
                  value={horizontalPanPct}
                  disabled={maxScrollLeft === 0}
                  onChange={(e) => handleHorizontalSliderChange(Number(e.target.value))}
                  aria-label="Pan Unified SIEM Event Stream columns horizontally"
                  className="flex-1 accent-emerald-500 cursor-pointer disabled:opacity-40"
                />
                <span className="text-[11px] font-mono tabular-nums text-emerald-400 w-10 text-right">
                  {horizontalPanPct}%
                </span>
              </div>

              <div className="flex items-center gap-3 min-w-[220px]">
                <label
                  htmlFor="siem-stream-height-slider"
                  className="text-[11px] font-mono text-slate-300 flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Maximize2 className="w-3.5 h-3.5 text-cyan-400" />
                  Stream Height
                </label>
                <input
                  id="siem-stream-height-slider"
                  data-testid="slider-siem-stream-height"
                  type="range"
                  min={0}
                  max={STREAM_HEIGHT_CLASSES.length - 1}
                  step={1}
                  value={heightStep}
                  onChange={(e) => setHeightStep(Number(e.target.value))}
                  aria-label="Adjust Unified SIEM Event Stream panel height"
                  className="w-28 accent-cyan-400 cursor-pointer"
                />
                <span className="text-[11px] font-mono tabular-nums text-cyan-400 w-12 text-right">
                  {STREAM_HEIGHT_LABELS[heightStep]}
                </span>
              </div>
            </div>
          </div>

          {/* Forensic Event Inspector */}
          <div className="xl:col-span-4 bg-slate-900/70 border border-white/10 rounded-xl p-4 flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <span className="text-xs font-bold uppercase tracking-wider text-white">
                Forensic Event Inspector
              </span>
              <div className="flex items-center gap-1">
                {(["parsed", "json", "cef"] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setInspectorTab(tab)}
                    className={`px-2 py-1 rounded text-[10px] font-mono uppercase ${
                      inspectorTab === tab
                        ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                        : "text-slate-400 hover:text-white"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {selectedEvent ? (
              <div className="space-y-4 text-xs flex-1 flex flex-col justify-between">
                {inspectorTab === "parsed" && (
                  <div className="space-y-3">
                    <div>
                      <div className="text-[10px] font-mono text-slate-400">{selectedEvent.id}</div>
                      <div className="text-sm font-bold text-white mt-0.5">{selectedEvent.title}</div>
                      <p className="text-slate-300 mt-1 leading-relaxed">{selectedEvent.description}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 bg-slate-950/70 border border-white/5 rounded-lg p-3 font-mono text-[11px]">
                      <div>
                        <span className="text-slate-500 block">Source</span>
                        <span className={SIEM_SOURCE_META[selectedEvent.source].accent}>
                          {SIEM_SOURCE_META[selectedEvent.source].label}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Severity / Risk</span>
                        <span className={sevColor(selectedEvent.severity)}>
                          {selectedEvent.severity} ({selectedEvent.riskScore})
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Actor</span>
                        <button
                          type="button"
                          onClick={() => handlePivot(`actor:${selectedEvent.actor}`)}
                          className="text-emerald-300 hover:underline text-left"
                        >
                          {selectedEvent.actor} (Pivot)
                        </button>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Source IP</span>
                        <button
                          type="button"
                          onClick={() => handlePivot(`ip:${selectedEvent.ipAddress}`)}
                          className="text-cyan-300 hover:underline text-left"
                        >
                          {selectedEvent.ipAddress} (Pivot)
                        </button>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Entity</span>
                        <span className="text-slate-200">{selectedEvent.entity}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">MITRE ATT&CK</span>
                        <span className="text-amber-300">{selectedEvent.mitreTechnique || "N/A"}</span>
                      </div>
                    </div>
                  </div>
                )}

                {inspectorTab === "json" && (
                  <pre className="bg-slate-950 border border-white/10 rounded-lg p-3 text-[11px] font-mono text-emerald-300 overflow-auto max-h-72">
                    {JSON.stringify(selectedEvent, null, 2)}
                  </pre>
                )}

                {inspectorTab === "cef" && (
                  <div className="space-y-2">
                    <div className="bg-slate-950 border border-white/10 rounded-lg p-3 text-[11px] font-mono text-cyan-300 break-all">
                      {formatSiemEventAsCef(selectedEvent)}
                    </div>
                    <button
                      type="button"
                      onClick={handleCopyCef}
                      className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-semibold border border-white/10 inline-flex items-center gap-1.5"
                    >
                      {copiedCef ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      {copiedCef ? "Copied CEF String" : "Copy CEF"}
                    </button>
                  </div>
                )}

                {/* Quick Response Actions */}
                <div className="pt-3 border-t border-white/10 flex flex-wrap gap-2">
                  {selectedEvent.linkedTransactionId && (
                    <button
                      type="button"
                      onClick={() => onInspectTransaction(selectedEvent.linkedTransactionId!)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
                    >
                      <ExternalLink className="w-3.5 h-3.5" /> Inspect in Ledger
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onBlockIpFromSiem(selectedEvent.ipAddress, selectedEvent.title)}
                    className="px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-semibold border border-rose-500/30"
                  >
                    Block IP ({selectedEvent.ipAddress})
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeployIdsDropFromSiem(selectedEvent)}
                    className="px-3 py-1.5 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 text-xs font-semibold border border-cyan-500/30"
                  >
                    Deploy IDS Drop
                  </button>
                </div>
              </div>
            ) : (
              <div className="text-xs text-slate-500 py-10 text-center">Select an event to inspect telemetry.</div>
            )}
          </div>
        </div>
      )}

      {activeSubTab === "incidents" && (
        <div className="space-y-4">
          {incidents.length === 0 ? (
            <div className="bg-slate-900/70 border border-white/10 rounded-xl p-10 text-center space-y-3">
              <ShieldCheck className="w-8 h-8 text-emerald-400 mx-auto" />
              <div className="text-sm font-bold text-white">No Active Multi-Source Attack Chains</div>
              <p className="text-xs text-slate-400">
                Click "4-Source Attack Drill" above to synthesize a correlated Ledger + IDS + Malware + DLP campaign.
              </p>
            </div>
          ) : (
            incidents.map((inc) => (
              <div
                key={inc.id}
                className="bg-slate-900/70 border border-white/10 rounded-xl p-5 flex flex-wrap items-start justify-between gap-4"
              >
                <div className="space-y-1.5 max-w-2xl">
                  <div className="flex items-center gap-2 text-xs font-mono">
                    <AlertOctagon className="w-4 h-4 text-rose-400" />
                    <span className={sevColor(inc.severity)}>{inc.severity}</span>
                    <span className="text-slate-500">·</span>
                    <span className="text-slate-300">{inc.ruleId}</span>
                    <span className="text-slate-500">·</span>
                    <span className="text-amber-300">{inc.mitreTactic}</span>
                  </div>
                  <div className="text-sm font-bold text-white">{inc.ruleName}</div>
                  <p className="text-xs text-slate-300">{inc.summary}</p>
                  <div className="text-[11px] font-mono text-slate-400">
                    Sources: {inc.sources.join(" + ")} · Linked Events: {inc.eventCount}
                    {inc.escalatedCaseId && (
                      <span className="text-emerald-400 ml-2">· Escalated: {inc.escalatedCaseId}</span>
                    )}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handlePivot(`actor:${inc.actor}`)}
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-semibold border border-white/10 flex items-center gap-1.5"
                  >
                    <Link2 className="w-3.5 h-3.5" /> View Linked Events
                  </button>
                  <button
                    type="button"
                    onClick={() => onEscalateIncident(inc)}
                    disabled={Boolean(inc.escalatedCaseId)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 disabled:opacity-40 text-amber-300 text-xs font-semibold border border-amber-500/30"
                  >
                    {inc.escalatedCaseId ? "Case Opened" : "Escalate to Case"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onContainIncident(inc)}
                    disabled={inc.contained}
                    className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:bg-emerald-500/20 disabled:text-emerald-300 text-slate-950 text-xs font-bold"
                  >
                    {inc.contained ? "Chain Contained" : "Auto-Contain Chain"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {activeSubTab === "rules" && (
        <div className="bg-slate-900/70 border border-white/10 rounded-xl divide-y divide-white/5">
          {rules.map((rule) => (
            <div key={rule.id} className="p-4 flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1 max-w-2xl">
                <div className="flex items-center gap-2 text-xs font-mono">
                  <ShieldAlert className="w-4 h-4 text-cyan-400" />
                  <span className="text-white font-bold">{rule.id}</span>
                  <span className={sevColor(rule.severity)}>{rule.severity}</span>
                  <span className="text-slate-400">{rule.mitreTactic}</span>
                </div>
                <div className="text-sm font-semibold text-white">{rule.name}</div>
                <p className="text-xs text-slate-400">{rule.description}</p>
                <div className="text-[11px] font-mono text-slate-500">
                  Required Sources: {rule.requiredSources.join(" + ")} · Window: {rule.windowMinutes}m
                </div>
              </div>
              <button
                type="button"
                onClick={() => onToggleRule(rule.id)}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold border transition-colors ${
                  rule.enabled
                    ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/25"
                    : "bg-white/5 text-slate-400 border-white/10 hover:text-white"
                }`}
              >
                {rule.enabled ? "Rule Enabled" : "Rule Paused"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export { Sliders };
