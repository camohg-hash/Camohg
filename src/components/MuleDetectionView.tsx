import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Ban,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  FileWarning,
  Filter,
  GitBranch,
  Layers,
  Radar,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Snowflake,
  Users,
  X,
  Zap,
} from "lucide-react";
import type {
  MuleAccountProfile,
  MuleAccountStatus,
  MuleRingCluster,
  MuleTypology,
} from "../../types";
import {
  DEFAULT_MULE_THRESHOLDS,
  matchesMuleThresholds,
  type MuleDetectionThresholds,
} from "../lib/muleDetectionEngine";

interface MuleDetectionViewProps {
  accounts: MuleAccountProfile[];
  rings: MuleRingCluster[];
  thresholds: MuleDetectionThresholds;
  onChangeThresholds: (next: MuleDetectionThresholds) => void;
  onUpdateAccountStatus: (id: string, status: MuleAccountStatus) => void;
  onInterdictRing: (ring: MuleRingCluster) => void;
  onEscalateMuleCase: (account: MuleAccountProfile) => void;
  onDraftSarFromMule: (account: MuleAccountProfile) => void;
  onPivotToSiem: (query: string) => void;
  onInspectTransaction: (txId: string) => void;
  onSimulateMuleBurst: () => void;
}

const TYPOLOGIES: (MuleTypology | "ALL")[] = [
  "ALL",
  "Synthetic Mule Account",
  "Crypto Off-Ramp Mule",
  "Fan-In Collector",
  "Rapid Pass-Through",
  "Smurfing Funnel",
];

const STATUSES: (MuleAccountStatus | "ALL")[] = [
  "ALL",
  "Active",
  "Frozen",
  "SAR Escalated",
  "Cleared",
];

const statusTextClass = (status: MuleAccountStatus) => {
  switch (status) {
    case "Active":
      return "text-rose-400 font-bold";
    case "Frozen":
      return "text-cyan-400 font-bold";
    case "SAR Escalated":
      return "text-amber-400 font-bold";
    default:
      return "text-emerald-400 font-semibold";
  }
};

const scoreTextClass = (score: number) => {
  if (score >= 90) return "text-rose-400 font-bold";
  if (score >= 80) return "text-orange-400 font-bold";
  if (score >= 65) return "text-amber-400 font-semibold";
  return "text-emerald-400";
};

interface GraphNode {
  id: string;
  label: string;
  role: "Victim / Feeder" | "Mule Layer" | "Cash-Out / VASP";
  x: number;
  y: number;
  accountProfile?: MuleAccountProfile;
}

export const MuleDetectionView: React.FC<MuleDetectionViewProps> = ({
  accounts,
  rings,
  thresholds,
  onChangeThresholds,
  onUpdateAccountStatus,
  onInterdictRing,
  onEscalateMuleCase,
  onDraftSarFromMule,
  onPivotToSiem,
  onInspectTransaction,
  onSimulateMuleBurst,
}) => {
  const [selectedRingId, setSelectedRingId] = useState<string>(rings[0]?.id || "");
  const [selectedAccountId, setSelectedAccountId] = useState<string>(accounts[0]?.id || "");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [typologyFilter, setTypologyFilter] = useState<MuleTypology | "ALL">("ALL");
  const [statusFilter, setStatusFilter] = useState<MuleAccountStatus | "ALL">("ALL");
  const [showThresholdOnly, setShowThresholdOnly] = useState<boolean>(false);

  const selectedRing = useMemo(
    () => rings.find((r) => r.id === selectedRingId) || rings[0] || null,
    [rings, selectedRingId]
  );

  const accountByUserId = useMemo(() => {
    const map = new Map<string, MuleAccountProfile>();
    for (const acc of accounts) {
      map.set(acc.accountId, acc);
    }
    return map;
  }, [accounts]);

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (typologyFilter !== "ALL" && acc.typology !== typologyFilter) return false;
      if (statusFilter !== "ALL" && acc.status !== statusFilter) return false;
      if (showThresholdOnly && !matchesMuleThresholds(acc, thresholds)) return false;
      if (q) {
        const hay = `${acc.accountId} ${acc.holderAlias} ${acc.ringId} ${acc.typology} ${acc.sharedDeviceHash} ${acc.ipAddress} ${acc.location} ${acc.status}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [accounts, searchQuery, typologyFilter, statusFilter, showThresholdOnly, thresholds]);

  const selectedAccount = useMemo(() => {
    const found = accounts.find((a) => a.id === selectedAccountId);
    if (found) return found;
    return filteredAccounts[0] || accounts[0] || null;
  }, [accounts, filteredAccounts, selectedAccountId]);

  const kpis = useMemo(() => {
    const activeSuspected = accounts.filter((a) => a.status === "Active").length;
    const activeRings = rings.filter((r) => r.status === "Active").length;
    const totalExposure = accounts.reduce((sum, a) => sum + a.inboundVolume, 0);
    const avgDwell =
      accounts.length > 0
        ? Math.round(
            accounts.reduce((sum, a) => sum + a.avgDwellMinutes, 0) / accounts.length
          )
        : 0;
    const containedCount = accounts.filter(
      (a) => a.status === "Frozen" || a.status === "SAR Escalated"
    ).length;
    const thresholdMatches = accounts.filter((a) =>
      matchesMuleThresholds(a, thresholds)
    ).length;
    return {
      activeSuspected,
      activeRings,
      totalExposure,
      avgDwell,
      containedCount,
      thresholdMatches,
    };
  }, [accounts, rings, thresholds]);

  // Build deterministic 3-tier SVG money-flow graph that gracefully scales for 1..N mule nodes
  const ringGraph = useMemo(() => {
    if (!selectedRing) {
      return {
        nodes: [] as GraphNode[],
        nodeMap: new Map<string, GraphNode>(),
        height: 250,
      };
    }

    const feeders: string[] = [];
    const mules: string[] = [];
    const cashouts: string[] = [];

    const addUnique = (arr: string[], val: string) => {
      if (!arr.includes(val)) arr.push(val);
    };

    for (const edge of selectedRing.edges) {
      if (edge.fromRole === "Victim / Feeder") addUnique(feeders, edge.from);
      else if (edge.fromRole === "Mule Layer") addUnique(mules, edge.from);
      else addUnique(cashouts, edge.from);

      if (edge.toRole === "Victim / Feeder") addUnique(feeders, edge.to);
      else if (edge.toRole === "Mule Layer") addUnique(mules, edge.to);
      else addUnique(cashouts, edge.to);
    }

    const maxStack = Math.max(feeders.length, mules.length, cashouts.length, 1);
    const height = Math.max(250, 88 + maxStack * 74);

    const layoutColumn = (
      items: string[],
      role: GraphNode["role"],
      xBase: number,
      staggerX: number
    ): GraphNode[] => {
      const count = items.length;
      const topPad = 68;
      const bottomPad = 48;
      const usable = Math.max(60, height - topPad - bottomPad);
      return items.map((label, idx) => {
        const y =
          count === 1
            ? Math.round(height / 2 + 8)
            : Math.round(topPad + (idx * usable) / (count - 1));
        const x =
          role === "Mule Layer" && count === 2
            ? xBase + idx * staggerX
            : xBase + (role === "Mule Layer" && count > 2 ? (idx % 2) * 56 - 28 : 0);
        return {
          id: label,
          label,
          role,
          x,
          y,
          accountProfile: accountByUserId.get(label),
        };
      });
    };

    const nodes: GraphNode[] = [
      ...layoutColumn(feeders, "Victim / Feeder", 110, 0),
      ...layoutColumn(mules, "Mule Layer", mules.length === 2 ? 310 : 380, 140),
      ...layoutColumn(cashouts, "Cash-Out / VASP", 650, 0),
    ];

    const nodeMap = new Map<string, GraphNode>();
    for (const n of nodes) nodeMap.set(n.id, n);
    return { nodes, nodeMap, height };
  }, [selectedRing, accountByUserId]);

  const handleSelectRing = (ring: MuleRingCluster) => {
    setSelectedRingId(ring.id);
    const firstMember = accounts.find((a) => ring.memberAccountIds.includes(a.accountId));
    if (firstMember) {
      setSelectedAccountId(firstMember.id);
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

  const handleExportCsv = () => {
    const headers = [
      "MuleID",
      "AccountID",
      "RingID",
      "Typology",
      "Score",
      "PassThroughPct",
      "AvgDwellMinutes",
      "FanInSenders",
      "FanOutRecipients",
      "InboundVolume",
      "OutboundVolume",
      "AccountAgeDays",
      "SharedDeviceHash",
      "IPAddress",
      "Location",
      "Status",
    ];
    const esc = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = filteredAccounts.map((a) =>
      [
        a.id,
        a.accountId,
        a.ringId,
        a.typology,
        a.muleScore,
        a.passThroughRatioPct,
        a.avgDwellMinutes,
        a.fanInSenders,
        a.fanOutRecipients,
        a.inboundVolume,
        a.outboundVolume,
        a.accountAgeDays,
        a.sharedDeviceHash,
        a.ipAddress,
        a.location,
        a.status,
      ]
        .map(esc)
        .join(",")
    );
    downloadFile(`define-mule-intel-${Date.now()}.csv`, [headers.join(","), ...rows].join("\n"), "text/csv");
  };

  const handleExportJson = () => {
    downloadFile(
      `define-mule-intel-${Date.now()}.json`,
      JSON.stringify({ exportedAt: new Date().toISOString(), thresholds, rings, accounts: filteredAccounts }, null, 2),
      "application/json"
    );
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
        <div>
          <h2 className="text-xl font-bold text-white flex items-center gap-2.5">
            <GitBranch className="w-5 h-5 text-fuchsia-400" />
            Money Mule Detection & Ring Interdiction
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Real-time pass-through velocity scoring, dwell-time compression analysis, fan-in/fan-out topology mapping, and coordinated ring containment.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSimulateMuleBurst}
            className="px-3.5 py-2 rounded-lg bg-fuchsia-500 hover:bg-fuchsia-400 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Zap className="w-3.5 h-3.5" /> Simulate Mule Ring Burst
          </button>
          <button
            type="button"
            onClick={() => onPivotToSiem("source:MULE")}
            className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-semibold border border-white/10 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Radar className="w-3.5 h-3.5 text-fuchsia-400" /> View Mule SIEM Stream
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-semibold border border-white/10 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" /> CSV
          </button>
          <button
            type="button"
            onClick={handleExportJson}
            className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-semibold border border-white/10 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" /> JSON
          </button>
        </div>
      </div>

      {/* 5-Card KPI Command Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-rose-400" /> Active Suspected Mules
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-rose-400 mt-1.5">
            {kpis.activeSuspected}
          </div>
          <div className="text-[11px] text-slate-500 font-mono mt-0.5 tabular-nums">
            {kpis.thresholdMatches} match current policy
          </div>
        </div>

        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-fuchsia-400" /> Active Mule Rings
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-white mt-1.5">
            {kpis.activeRings}
            <span className="text-xs text-slate-500 font-normal"> / {rings.length}</span>
          </div>
          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
            Shared device & IP clusters
          </div>
        </div>

        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-400" /> Pass-Through Exposure
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-amber-300 mt-1.5">
            ${kpis.totalExposure.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
            Aggregated inbound mule flow
          </div>
        </div>

        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-cyan-400" /> Avg Fund Dwell Time
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-cyan-300 mt-1.5">
            {kpis.avgDwell}m
          </div>
          <div className="text-[11px] text-slate-500 font-mono mt-0.5 tabular-nums">
            Threshold: ≤ {thresholds.maxDwellMinutes}m
          </div>
        </div>

        <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Frozen / SAR Escalated
          </div>
          <div className="text-2xl font-bold font-mono tabular-nums text-emerald-400 mt-1.5">
            {kpis.containedCount}
          </div>
          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
            Interdicted conduits
          </div>
        </div>
      </div>

      {/* Ring Selector + Interactive SVG Money-Flow Graph */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left: Mule Ring Clusters List */}
        <div className="xl:col-span-4 bg-slate-900/70 border border-white/10 rounded-xl p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <span className="text-xs font-bold text-white flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-fuchsia-400" />
              Detected Mule Ring Clusters
            </span>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              {rings.length} rings
            </span>
          </div>

          <div className="space-y-2.5">
            {rings.map((ring) => {
              const isSelected = selectedRing?.id === ring.id;
              return (
                <button
                  key={ring.id}
                  type="button"
                  onClick={() => handleSelectRing(ring)}
                  className={`w-full text-left rounded-lg p-3 border transition-colors ${
                    isSelected
                      ? "bg-fuchsia-500/15 border-fuchsia-500/50"
                      : "bg-slate-950/60 border-white/10 hover:border-white/25"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className="text-fuchsia-300 font-bold">{ring.id}</span>
                    <span
                      className={
                        ring.status === "Interdicted"
                          ? "text-emerald-400 font-bold"
                          : ring.severity === "CRITICAL"
                          ? "text-rose-400 font-bold"
                          : "text-amber-400 font-semibold"
                      }
                    >
                      {ring.status === "Interdicted" ? "Interdicted" : ring.severity}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-white mt-1">{ring.name}</div>
                  <div className="text-[11px] text-slate-400 mt-1 font-mono truncate">
                    {ring.sharedInfrastructure}
                  </div>
                  <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-white/5 text-[11px] font-mono tabular-nums">
                    <div>
                      <span className="text-slate-500 block text-[10px]">Flow</span>
                      <span className="text-amber-300 font-semibold">
                        ${ring.totalFlowVolume.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">Pass-Thru</span>
                      <span className="text-rose-300 font-semibold">{ring.avgPassThroughPct}%</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[10px]">Dwell</span>
                      <span className="text-cyan-300 font-semibold">{ring.avgDwellMinutes}m</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Interactive SVG Money-Flow Topology Graph */}
        <div className="xl:col-span-8 bg-slate-900/70 border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-4">
          {selectedRing ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
                <div>
                  <div className="text-[11px] font-mono text-fuchsia-300 flex flex-wrap items-center gap-2">
                    <span>{selectedRing.id}</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span>Controller IP: {selectedRing.controllerIp}</span>
                    <span className="text-slate-600" aria-hidden="true">·</span>
                    <span>{selectedRing.memberAccountIds.length} linked mule accounts</span>
                  </div>
                  <h3 className="text-sm font-bold text-white mt-0.5">{selectedRing.name}</h3>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onPivotToSiem(`ip:${selectedRing.controllerIp}`)}
                    className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-semibold border border-white/10 whitespace-nowrap shrink-0"
                  >
                    Pivot Controller IP
                  </button>
                  <button
                    type="button"
                    onClick={() => onInterdictRing(selectedRing)}
                    disabled={selectedRing.status === "Interdicted"}
                    className="px-3.5 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 disabled:bg-emerald-500/20 disabled:text-emerald-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
                  >
                    {selectedRing.status === "Interdicted" ? (
                      <>
                        <ShieldCheck className="w-3.5 h-3.5" /> Ring Interdicted
                      </>
                    ) : (
                      <>
                        <Ban className="w-3.5 h-3.5" /> Interdict Entire Ring
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* SVG 3-Stage Money Flow Topology */}
              <div className="bg-slate-950/80 border border-white/5 rounded-lg p-3 overflow-x-auto">
                <svg
                  viewBox={`0 0 760 ${ringGraph.height}`}
                  className="w-full min-w-[640px] max-h-[340px]"
                  role="img"
                  aria-label={`Money flow graph for ${selectedRing.name}`}
                >
                  <defs>
                    <marker
                      id="mule-flow-arrow"
                      markerWidth="8"
                      markerHeight="8"
                      refX="7"
                      refY="4"
                      orient="auto"
                    >
                      <path d="M0,1 L7,4 L0,7 Z" fill="#e879f9" />
                    </marker>
                  </defs>

                  {/* Stage Column Headers */}
                  <text x="110" y="20" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                    Victim / Feeder Layer
                  </text>
                  <text x="380" y="20" textAnchor="middle" fill="#e879f9" fontSize="10" fontFamily="monospace">
                    Mule Relay Layer (Click node to inspect)
                  </text>
                  <text x="650" y="20" textAnchor="middle" fill="#fb7185" fontSize="10" fontFamily="monospace">
                    Cash-Out / VASP Exit
                  </text>

                  {/* Flow Edges */}
                  {selectedRing.edges.map((edge) => {
                    const src = ringGraph.nodeMap.get(edge.from);
                    const dst = ringGraph.nodeMap.get(edge.to);
                    if (!src || !dst) return null;

                    const x1 = src.x + 76;
                    const y1 = src.y;
                    const x2 = dst.x - 78;
                    const y2 = dst.y;
                    const midX = (x1 + x2) / 2;
                    const midY = (y1 + y2) / 2;

                    return (
                      <g key={edge.id}>
                        <path
                          d={`M ${x1} ${y1} C ${midX} ${y1}, ${midX} ${y2}, ${x2} ${y2}`}
                          fill="none"
                          stroke="#c026d3"
                          strokeOpacity="0.65"
                          strokeWidth="2.2"
                          markerEnd="url(#mule-flow-arrow)"
                        />
                        <rect
                          x={midX - 48}
                          y={midY - 15}
                          width="96"
                          height="28"
                          rx="6"
                          fill="#0f172a"
                          stroke="rgba(232,121,249,0.35)"
                        />
                        <text
                          x={midX}
                          y={midY - 2}
                          textAnchor="middle"
                          fill="#fde047"
                          fontSize="10"
                          fontFamily="monospace"
                          fontWeight="700"
                        >
                          ${edge.amount.toLocaleString()}
                        </text>
                        <text
                          x={midX}
                          y={midY + 9}
                          textAnchor="middle"
                          fill="#94a3b8"
                          fontSize="8.5"
                          fontFamily="monospace"
                        >
                          {edge.dwellMinutes}m · {edge.channel}
                        </text>
                      </g>
                    );
                  })}

                  {/* Nodes */}
                  {ringGraph.nodes.map((node) => {
                    const isMule = node.role === "Mule Layer";
                    const isSelectedNode =
                      node.accountProfile && selectedAccount?.id === node.accountProfile.id;
                    const strokeColor = isSelectedNode
                      ? "#34d399"
                      : isMule
                      ? "#e879f9"
                      : node.role === "Cash-Out / VASP"
                      ? "#fb7185"
                      : "#38bdf8";

                    return (
                      <g
                        key={node.id}
                        className={node.accountProfile ? "cursor-pointer" : ""}
                        onClick={() => {
                          if (node.accountProfile) {
                            setSelectedAccountId(node.accountProfile.id);
                          }
                        }}
                      >
                        <rect
                          x={node.x - 76}
                          y={node.y - 25}
                          width="152"
                          height="50"
                          rx="10"
                          fill="#0f172a"
                          stroke={strokeColor}
                          strokeWidth={isSelectedNode ? "2.5" : "1.4"}
                        />
                        <text
                          x={node.x}
                          y={node.y - 4}
                          textAnchor="middle"
                          fill="#ffffff"
                          fontSize="10.5"
                          fontFamily="monospace"
                          fontWeight="700"
                        >
                          {node.label.length > 20 ? `${node.label.slice(0, 19)}…` : node.label}
                        </text>
                        <text
                          x={node.x}
                          y={node.y + 11}
                          textAnchor="middle"
                          fill={
                            node.accountProfile?.status === "Frozen"
                              ? "#22d3ee"
                              : isMule
                              ? "#f0abfc"
                              : "#94a3b8"
                          }
                          fontSize="9"
                          fontFamily="monospace"
                        >
                          {node.accountProfile
                            ? `Score ${node.accountProfile.muleScore} · ${node.accountProfile.status}`
                            : node.role}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              </div>

              {/* Hop Summary Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] font-mono text-slate-400">
                <div className="flex flex-wrap items-center gap-2">
                  {selectedRing.edges.slice(0, 5).map((edge, idx) => (
                    <span key={edge.id} className="inline-flex items-center gap-1.5 text-slate-300">
                      {idx > 0 && <ArrowRight className="w-3 h-3 text-fuchsia-400" />}
                      <span>
                        {edge.channel}: <strong className="text-amber-300">${edge.amount.toLocaleString()}</strong> ({edge.dwellMinutes}m)
                      </span>
                    </span>
                  ))}
                </div>
                <span className="text-slate-500">Shared Infra: {selectedRing.sharedInfrastructure}</span>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-xs text-slate-500">No mule rings detected.</div>
          )}
        </div>
      </div>

      {/* Live Detection Threshold Policy Tuner */}
      <div className="bg-slate-900/70 border border-white/10 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-2.5">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-fuchsia-400" />
            <span className="text-xs font-bold text-white">
              Mule Detection Policy Thresholds
            </span>
            <span className="text-[11px] font-mono text-slate-400 tabular-nums">
              · {kpis.thresholdMatches} of {accounts.length} accounts triggered
            </span>
          </div>
          <div className="flex items-center gap-3">
            <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={showThresholdOnly}
                onChange={(e) => setShowThresholdOnly(e.target.checked)}
                className="accent-fuchsia-500 rounded"
              />
              Show policy-triggered only
            </label>
            <button
              type="button"
              onClick={() => onChangeThresholds(DEFAULT_MULE_THRESHOLDS)}
              className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold border border-white/10 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              <RotateCcw className="w-3 h-3" /> Reset Defaults
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-slate-400">Min Pass-Through Ratio</span>
              <span className="text-fuchsia-300 font-bold tabular-nums">{thresholds.minPassThroughPct}%</span>
            </div>
            <input
              type="range"
              min={50}
              max={98}
              value={thresholds.minPassThroughPct}
              onChange={(e) =>
                onChangeThresholds({ ...thresholds, minPassThroughPct: Number(e.target.value) })
              }
              aria-label="Minimum pass-through ratio percentage"
              className="w-full accent-fuchsia-500 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-slate-400">Max Fund Dwell Time</span>
              <span className="text-cyan-300 font-bold tabular-nums">{thresholds.maxDwellMinutes}m</span>
            </div>
            <input
              type="range"
              min={5}
              max={120}
              value={thresholds.maxDwellMinutes}
              onChange={(e) =>
                onChangeThresholds({ ...thresholds, maxDwellMinutes: Number(e.target.value) })
              }
              aria-label="Maximum fund dwell time in minutes"
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-slate-400">New Account Age Window</span>
              <span className="text-amber-300 font-bold tabular-nums">{thresholds.maxNewAccountAgeDays}d</span>
            </div>
            <input
              type="range"
              min={7}
              max={365}
              value={thresholds.maxNewAccountAgeDays}
              onChange={(e) =>
                onChangeThresholds({ ...thresholds, maxNewAccountAgeDays: Number(e.target.value) })
              }
              aria-label="Maximum new account age in days"
              className="w-full accent-amber-400 cursor-pointer"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono">
              <span className="text-slate-400">Min Fan-In Senders</span>
              <span className="text-emerald-300 font-bold tabular-nums">{thresholds.minFanInSenders}</span>
            </div>
            <input
              type="range"
              min={2}
              max={15}
              value={thresholds.minFanInSenders}
              onChange={(e) =>
                onChangeThresholds({ ...thresholds, minFanInSenders: Number(e.target.value) })
              }
              aria-label="Minimum fan-in senders"
              className="w-full accent-emerald-400 cursor-pointer"
            />
          </div>
        </div>
      </div>

      {/* Suspected Mule Accounts Table + Selected Mule Forensic Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        <div className="xl:col-span-8 bg-slate-900/70 border border-white/10 rounded-xl overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-white/10 flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs font-bold text-white">
              Suspected Mule Accounts ({filteredAccounts.length})
            </span>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search account, ring, IP, device..."
                  aria-label="Search suspected mule accounts"
                  className="bg-slate-950 border border-white/10 focus:border-fuchsia-500/50 rounded-lg pl-8 pr-7 py-1 text-xs text-white placeholder:text-slate-500 outline-none w-52"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear mule account search"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <Filter className="w-3.5 h-3.5 text-slate-500" />
              <select
                value={typologyFilter}
                onChange={(e) => setTypologyFilter(e.target.value as MuleTypology | "ALL")}
                aria-label="Filter by mule typology"
                className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-slate-200 outline-none"
              >
                {TYPOLOGIES.map((t) => (
                  <option key={t} value={t}>
                    {t === "ALL" ? "All Typologies" : t}
                  </option>
                ))}
              </select>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as MuleAccountStatus | "ALL")}
                aria-label="Filter by mule status"
                className="bg-slate-950 border border-white/10 rounded-lg px-2.5 py-1 text-xs text-slate-200 outline-none"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s === "ALL" ? "All Statuses" : s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full min-w-[780px] text-left border-collapse">
              <thead className="bg-slate-950 border-b border-white/10 text-[11px] font-semibold text-slate-400">
                <tr>
                  <th className="py-2.5 px-3">Account</th>
                  <th className="py-2.5 px-3">Typology & Ring</th>
                  <th className="py-2.5 px-3 text-right">Pass-Thru</th>
                  <th className="py-2.5 px-3 text-right">Dwell</th>
                  <th className="py-2.5 px-3 text-right">Fan-In/Out</th>
                  <th className="py-2.5 px-3 text-right">Age</th>
                  <th className="py-2.5 px-3 text-right">Score</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs">
                {filteredAccounts.map((acc) => {
                  const isSelected = selectedAccount?.id === acc.id;
                  const triggered = matchesMuleThresholds(acc, thresholds);
                  return (
                    <tr
                      key={acc.id}
                      onClick={() => setSelectedAccountId(acc.id)}
                      className={`cursor-pointer transition-colors ${
                        isSelected ? "bg-fuchsia-500/15" : "hover:bg-white/[0.03]"
                      }`}
                    >
                      <td className="py-2.5 px-3">
                        <div className="font-mono font-bold text-white flex items-center gap-1.5">
                          <span>{acc.accountId}</span>
                          {triggered && (
                            <span className="text-[10px] text-fuchsia-300 font-semibold">
                              · Policy
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-400 truncate max-w-[190px]">
                          {acc.holderAlias}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="text-slate-200 font-medium">{acc.typology}</div>
                        <div className="text-[11px] font-mono text-fuchsia-300">{acc.ringId}</div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-300 font-semibold">
                        {acc.passThroughRatioPct}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-cyan-300">
                        {acc.avgDwellMinutes}m
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-200">
                        {acc.fanInSenders} → {acc.fanOutRecipients}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-400">
                        {acc.accountAgeDays}d
                      </td>
                      <td className={`py-2.5 px-3 text-right font-mono tabular-nums ${scoreTextClass(acc.muleScore)}`}>
                        {acc.muleScore}
                      </td>
                      <td className={`py-2.5 px-3 font-mono text-[11px] whitespace-nowrap ${statusTextClass(acc.status)}`}>
                        {acc.status}
                      </td>
                      <td
                        className="py-2.5 px-3 text-right whitespace-nowrap"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateAccountStatus(
                                acc.id,
                                acc.status === "Frozen" ? "Active" : "Frozen"
                              )
                            }
                            className="px-2 py-1 rounded bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 text-[11px] font-semibold border border-cyan-500/30 whitespace-nowrap"
                          >
                            {acc.status === "Frozen" ? "Unfreeze" : "Freeze"}
                          </button>
                          <button
                            type="button"
                            onClick={() => onDraftSarFromMule(acc)}
                            className="px-2 py-1 rounded bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-[11px] font-semibold border border-amber-500/30 whitespace-nowrap"
                          >
                            SAR
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
                {filteredAccounts.length === 0 && (
                  <tr>
                    <td colSpan={9} className="py-12 text-center text-xs font-mono text-slate-500">
                      No mule accounts match the active filters.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: Selected Account Mule Signal & Forensic Inspector */}
        <div className="xl:col-span-4 bg-slate-900/70 border border-white/10 rounded-xl p-4 flex flex-col justify-between gap-4">
          {selectedAccount ? (
            <>
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <div className="text-[11px] font-mono text-fuchsia-300">
                      {selectedAccount.id} · {selectedAccount.ringId}
                    </div>
                    <h3 className="text-base font-bold text-white font-mono mt-0.5">
                      {selectedAccount.accountId}
                    </h3>
                    <div className="text-xs text-slate-400">{selectedAccount.holderAlias}</div>
                  </div>
                  <div className="text-right font-mono">
                    <div className="text-[11px] text-slate-500">Mule Score</div>
                    <div className={`text-xl tabular-nums ${scoreTextClass(selectedAccount.muleScore)}`}>
                      {selectedAccount.muleScore}
                    </div>
                  </div>
                </div>

                {/* Telemetry Metadata */}
                <div className="grid grid-cols-2 gap-3 bg-slate-950/70 border border-white/5 rounded-lg p-3 text-[11px] font-mono">
                  <div>
                    <span className="text-slate-500 block">Inbound Volume</span>
                    <span className="text-white font-semibold tabular-nums">
                      ${selectedAccount.inboundVolume.toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Outbound Sweep</span>
                    <span className="text-rose-300 font-semibold tabular-nums">
                      ${selectedAccount.outboundVolume.toLocaleString()}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Shared Device Hash</span>
                    <span className="text-fuchsia-300">{selectedAccount.sharedDeviceHash}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Source IP / Geo</span>
                    <span className="text-cyan-300">{selectedAccount.ipAddress}</span>
                    <span className="text-slate-500 block text-[10px]">{selectedAccount.location}</span>
                  </div>
                </div>

                {/* Behavioral Mule Signals */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-200 flex items-center gap-1.5">
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                    Detected Mule Behavioral Signals
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {selectedAccount.signals.map((sig, i) => (
                      <li
                        key={i}
                        className="bg-slate-950/60 border border-white/5 rounded-lg px-3 py-2 leading-relaxed"
                      >
                        {sig}
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Linked Ledger Transactions */}
                <div className="space-y-2">
                  <div className="text-xs font-bold text-slate-200">
                    Correlated Ledger Activity ({selectedAccount.linkedTransactionIds.length})
                  </div>
                  {selectedAccount.linkedTransactionIds.length > 0 ? (
                    <div className="flex flex-wrap gap-1.5">
                      {selectedAccount.linkedTransactionIds.slice(0, 6).map((txId) => (
                        <button
                          key={txId}
                          type="button"
                          onClick={() => onInspectTransaction(txId)}
                          className="px-2.5 py-1 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-[11px] font-mono border border-emerald-500/30 inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3 h-3" /> {txId}
                        </button>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[11px] text-slate-500 font-mono">
                      No direct ledger entries in current buffer. Click &ldquo;Simulate Mule Ring Burst&rdquo; or pivot to SIEM.
                    </div>
                  )}
                </div>
              </div>

              {/* Response Actions */}
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAccountStatus(
                        selectedAccount.id,
                        selectedAccount.status === "Frozen" ? "Active" : "Frozen"
                      )
                    }
                    className="px-3 py-2 rounded-lg bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 text-xs font-bold border border-cyan-500/30 flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Snowflake className="w-3.5 h-3.5" />
                    {selectedAccount.status === "Frozen" ? "Unfreeze Acct" : "Freeze Account"}
                  </button>
                  <button
                    type="button"
                    onClick={() => onDraftSarFromMule(selectedAccount)}
                    className="px-3 py-2 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 text-xs font-bold border border-amber-500/30 flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <FileWarning className="w-3.5 h-3.5" /> Draft FinCEN SAR
                  </button>
                  <button
                    type="button"
                    onClick={() => onEscalateMuleCase(selectedAccount)}
                    className="px-3 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 text-xs font-bold border border-rose-500/30 flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" /> Escalate to Case
                  </button>
                  <button
                    type="button"
                    onClick={() => onPivotToSiem(`actor:${selectedAccount.accountId}`)}
                    className="px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-semibold border border-white/10 flex items-center justify-center gap-1.5 whitespace-nowrap"
                  >
                    <Radar className="w-3.5 h-3.5 text-fuchsia-400" /> Pivot to SIEM
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateAccountStatus(
                      selectedAccount.id,
                      selectedAccount.status === "Cleared" ? "Active" : "Cleared"
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs font-semibold border border-emerald-500/25 flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  {selectedAccount.status === "Cleared" ? "Reopen as Active Mule" : "Mark Cleared (False Positive)"}
                </button>
              </div>
            </>
          ) : (
            <div className="py-12 text-center text-xs text-slate-500">
              Select a suspected mule account to inspect signals.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
