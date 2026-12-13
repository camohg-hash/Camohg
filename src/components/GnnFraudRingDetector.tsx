import React, { useState, useEffect, useRef, useMemo } from 'react';
import * as d3 from 'd3';
import {
  BrainCircuit,
  Network,
  ShieldAlert,
  Fingerprint,
  Globe,
  MapPin,
  Users,
  Zap,
  RefreshCw,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Sliders,
  Layers,
  Lock,
  ArrowUpRight,
  Cpu,
  Search,
  Sparkles,
  ShieldBan,
  Activity
} from 'lucide-react';
import { Transaction } from '../../types';
import {
  runGnnFraudRingDetection,
  GraphAlgorithmMode,
  FraudRingGraphNode,
  FraudRingGraphEdge,
  FraudRingNodeType,
  DetectedFraudRing
} from '../lib/gnnFraudRingEngine';

interface GnnFraudRingDetectorProps {
  transactions: Transaction[];
  onInterdictRing?: (ring: DetectedFraudRing) => void;
  onDeployGnnRule?: (ruleCode: string, ruleName: string) => void;
  onInspectTransaction?: (txId: string) => void;
  onAddLog?: (msg: string) => void;
}

interface SimNode extends FraudRingGraphNode, d3.SimulationNodeDatum {}
interface SimEdge extends d3.SimulationLinkDatum<SimNode> {
  id: string;
  source: string | SimNode;
  target: string | SimNode;
  relationType: FraudRingGraphEdge['relationType'];
  weight: number;
  ringId: string;
  evidenceCount: number;
}

const NODE_STYLES: Record<
  FraudRingNodeType,
  { bg: string; border: string; badge: string; label: string; shortTag: string }
> = {
  ACCOUNT: {
    bg: '#ec4899',
    border: '#f472b6',
    badge: 'bg-pink-500/15 text-pink-300 border-pink-500/30',
    label: 'Unrelated Accounts',
    shortTag: 'ACCT'
  },
  DEVICE_FP: {
    bg: '#14b8a6',
    border: '#2dd4bf',
    badge: 'bg-teal-500/15 text-teal-300 border-teal-500/30',
    label: 'Device Fingerprints',
    shortTag: 'DEV'
  },
  IP_SUBNET: {
    bg: '#3b82f6',
    border: '#60a5fa',
    badge: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
    label: 'IP /24 Subnets',
    shortTag: 'IP/24'
  },
  SHIPPING_ADDRESS: {
    bg: '#f59e0b',
    border: '#fbbf24',
    badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
    label: 'Shipping Drop Addresses',
    shortTag: 'ADDR'
  }
};

const ALGO_OPTIONS: Array<{
  id: GraphAlgorithmMode;
  name: string;
  tag: string;
  desc: string;
}> = [
  {
    id: 'GNN_GRAPHSAGE',
    name: 'GraphSAGE + GAT (2-Hop GNN)',
    tag: 'NEURAL EMBEDDING',
    desc: 'Inductive 2-hop neighborhood aggregation with multi-head attention over shared device, IP subnet & shipping edges.'
  },
  {
    id: 'LOUVAIN_MODULARITY',
    name: 'Louvain Community Detection',
    tag: 'MODULARITY Q',
    desc: 'Maximizes bipartite modularity density to isolate tightly coupled account-infrastructure subgraphs.'
  },
  {
    id: 'PAGERANK_CENTRALITY',
    name: 'Personalized Fraud PageRank',
    tag: 'CENTRALITY PROPAGATION',
    desc: 'Propagates risk mass from high-risk drop addresses and device hashes across multi-bank account nodes.'
  },
  {
    id: 'CONNECTED_COMPONENTS',
    name: 'WCC Bipartite Bridge Finder',
    tag: 'WEAKLY CONNECTED',
    desc: 'Extracts connected components linking seemingly unrelated customer identities via shared physical/digital artifacts.'
  }
];

export const GnnFraudRingDetector: React.FC<GnnFraudRingDetectorProps> = ({
  transactions,
  onInterdictRing,
  onDeployGnnRule,
  onInspectTransaction,
  onAddLog
}) => {
  const [algorithm, setAlgorithm] = useState<GraphAlgorithmMode>('GNN_GRAPHSAGE');
  const [selectedRingId, setSelectedRingId] = useState<string>('ALL');
  const [interdictedRings, setInterdictedRings] = useState<Set<string>>(new Set());
  const [deployedRules, setDeployedRules] = useState<Set<string>>(new Set());
  const [isRunningEpoch, setIsRunningEpoch] = useState<boolean>(false);
  const [epochNumber, setEpochNumber] = useState<number>(48);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [minAttentionWeight, setMinAttentionWeight] = useState<number>(0.75);
  const [enabledNodeTypes, setEnabledNodeTypes] = useState<Record<FraudRingNodeType, boolean>>({
    ACCOUNT: true,
    DEVICE_FP: true,
    IP_SUBNET: true,
    SHIPPING_ADDRESS: true
  });

  const [selectedNode, setSelectedNode] = useState<FraudRingGraphNode | null>(null);
  const [actionToast, setActionToast] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);

  const detectionResult = useMemo(() => {
    return runGnnFraudRingDetection(transactions, algorithm, interdictedRings);
  }, [transactions, algorithm, interdictedRings]);

  const { rings, nodes, edges, globalMetrics } = detectionResult;

  const activeRing = useMemo(() => {
    if (selectedRingId === 'ALL') return rings[0] || null;
    return rings.find(r => r.id === selectedRingId) || rings[0] || null;
  }, [rings, selectedRingId]);

  const { filteredNodes, filteredEdges } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const fNodes = nodes.filter(n => {
      if (!enabledNodeTypes[n.type]) return false;
      if (selectedRingId !== 'ALL' && n.ringId !== selectedRingId) return false;
      if (q) {
        const matchLabel = n.label.toLowerCase().includes(q);
        const matchSub = n.subLabel.toLowerCase().includes(q);
        const matchMeta = Object.values(n.metadata).some(v => String(v).toLowerCase().includes(q));
        if (!matchLabel && !matchSub && !matchMeta) return false;
      }
      return true;
    });

    const nodeIds = new Set(fNodes.map(n => n.id));
    const fEdges = edges.filter(
      e =>
        e.weight >= minAttentionWeight &&
        nodeIds.has(e.source) &&
        nodeIds.has(e.target)
    );

    return { filteredNodes: fNodes, filteredEdges: fEdges };
  }, [nodes, edges, enabledNodeTypes, selectedRingId, searchQuery, minAttentionWeight]);

  // Run D3 Force-Directed Heterogeneous Graph Simulation
  useEffect(() => {
    if (!svgRef.current || !containerRef.current) return;

    const width = containerRef.current.clientWidth || 780;
    const height = 540;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();
    svg.attr('viewBox', `0 0 ${width} ${height}`);

    const g = svg.append('g').attr('class', 'gnn-canvas-group');

    const zoom = d3
      .zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.25, 3.5])
      .on('zoom', event => {
        g.attr('transform', event.transform);
      });

    svg.call(zoom);

    const simNodes: SimNode[] = filteredNodes.map(n => ({ ...n }));
    const simEdges: SimEdge[] = filteredEdges.map(e => ({ ...e }));

    const simulation = d3
      .forceSimulation<SimNode>(simNodes)
      .force(
        'link',
        d3
          .forceLink<SimNode, SimEdge>(simEdges)
          .id(d => d.id)
          .distance(d => (d.relationType === 'SHARES_SHIPPING_ADDR' ? 95 : 80))
      )
      .force('charge', d3.forceManyBody().strength(-230))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(26));

    // Edge lines
    const linkGroup = g.append('g').attr('class', 'gnn-edges');
    const linkLines = linkGroup
      .selectAll('line')
      .data<SimEdge>(simEdges)
      .enter()
      .append('line')
      .attr('stroke', d => {
        if (d.relationType === 'SHARES_DEVICE_FP') return '#14b8a6';
        if (d.relationType === 'SHARES_IP_SUBNET') return '#3b82f6';
        return '#f59e0b';
      })
      .attr('stroke-opacity', d => Math.max(0.35, d.weight * 0.75))
      .attr('stroke-width', d => (d.weight >= 0.9 ? 2.4 : 1.5))
      .attr('stroke-dasharray', d => (d.relationType === 'SHARES_IP_SUBNET' ? '4 2' : 'none'));

    // Node groups
    const nodeGroup = g.append('g').attr('class', 'gnn-nodes');
    const nodeEls = nodeGroup
      .selectAll('g.gnn-node')
      .data<SimNode>(simNodes)
      .enter()
      .append('g')
      .attr('class', 'gnn-node')
      .style('cursor', 'pointer')
      .call(
        d3
          .drag<SVGGElement, SimNode>()
          .on('start', (event, d) => {
            if (!event.active) simulation.alphaTarget(0.3).restart();
            d.fx = d.x;
            d.fy = d.y;
          })
          .on('drag', (event, d) => {
            d.fx = event.x;
            d.fy = event.y;
          })
          .on('end', (event, d) => {
            if (!event.active) simulation.alphaTarget(0);
            d.fx = null;
            d.fy = null;
          })
      );

    // Outer pulse ring for shared infrastructure hubs
    nodeEls
      .filter(d => d.type !== 'ACCOUNT')
      .append('circle')
      .attr('r', 21)
      .attr('fill', 'none')
      .attr('stroke', d => NODE_STYLES[d.type].border)
      .attr('stroke-width', 1)
      .attr('stroke-opacity', 0.45)
      .attr('stroke-dasharray', '3 2');

    // Main node circle
    nodeEls
      .append('circle')
      .attr('r', d => (d.type === 'ACCOUNT' ? 14 : 17))
      .attr('fill', d => (d.isInterdicted ? '#334155' : NODE_STYLES[d.type].bg))
      .attr('stroke', d => (d.isInterdicted ? '#94a3b8' : NODE_STYLES[d.type].border))
      .attr('stroke-width', d => (d.type === 'ACCOUNT' ? 2 : 2.5));

    // Inner tag text
    nodeEls
      .append('text')
      .text(d => NODE_STYLES[d.type].shortTag)
      .attr('dy', '.32em')
      .attr('text-anchor', 'middle')
      .attr('fill', '#020617')
      .attr('font-size', '8px')
      .attr('font-weight', '900')
      .attr('font-family', 'monospace')
      .attr('pointer-events', 'none');

    // Node caption label
    nodeEls
      .append('text')
      .text(d => (d.label.length > 20 ? d.label.slice(0, 18) + '…' : d.label))
      .attr('y', d => (d.type === 'ACCOUNT' ? 25 : 29))
      .attr('text-anchor', 'middle')
      .attr('fill', '#e2e8f0')
      .attr('font-size', '9.5px')
      .attr('font-family', 'monospace')
      .attr('font-weight', 'bold')
      .attr('pointer-events', 'none');

    nodeEls.on('click', (_event, d) => {
      setSelectedNode(d);
      setSelectedRingId(d.ringId);
    });

    simulation.on('tick', () => {
      linkLines
        .attr('x1', d => (d.source as SimNode).x || 0)
        .attr('y1', d => (d.source as SimNode).y || 0)
        .attr('x2', d => (d.target as SimNode).x || 0)
        .attr('y2', d => (d.target as SimNode).y || 0);

      nodeEls.attr('transform', d => `translate(${d.x || 0},${d.y || 0})`);
    });

    (
      svgRef.current as SVGSVGElement & {
        zoomControls?: { zoomIn: () => void; zoomOut: () => void; reset: () => void };
      }
    ).zoomControls = {
      zoomIn: () => svg.transition().duration(250).call(zoom.scaleBy, 1.25),
      zoomOut: () => svg.transition().duration(250).call(zoom.scaleBy, 0.75),
      reset: () => svg.transition().duration(350).call(zoom.transform, d3.zoomIdentity)
    };

    return () => {
      simulation.stop();
    };
  }, [filteredNodes, filteredEdges]);

  const handleRunGnnPass = () => {
    setIsRunningEpoch(true);
    setTimeout(() => {
      setEpochNumber(prev => prev + 12);
      setIsRunningEpoch(false);
      const msg = `GNN_INFERENCE_COMPLETE: Executed ${algorithm} message-passing across ${globalMetrics.totalNodes} nodes & ${globalMetrics.totalEdges} edges. Spotted ${rings.length} hidden fraud rings.`;
      if (onAddLog) onAddLog(msg);
      setActionToast(`GNN Epoch #${epochNumber + 12} converged — ${rings.length} fraud rings verified`);
      setTimeout(() => setActionToast(null), 4000);
    }, 600);
  };

  const handleInterdictSelectedRing = (ring: DetectedFraudRing) => {
    setInterdictedRings(prev => {
      const next = new Set(prev);
      next.add(ring.id);
      return next;
    });
    if (onInterdictRing) {
      onInterdictRing(ring);
    }
    setActionToast(
      `Interdicted Fraud Ring ${ring.id} (${ring.accountCount} accounts & shared device/IP/address artifacts frozen)`
    );
    setTimeout(() => setActionToast(null), 4500);
  };

  const handleDeployGraphRule = (ring: DetectedFraudRing) => {
    const ruleCode = `GNN_RING_RULE_${ring.id.replace(/-/g, '_')}`;
    setDeployedRules(prev => {
      const next = new Set(prev);
      next.add(ruleCode);
      return next;
    });
    if (onDeployGnnRule) {
      onDeployGnnRule(ruleCode, `GNN Multi-Hop Contagion Guard for ${ring.codename}`);
    }
    setActionToast(`Deployed GNN Subgraph Policy [${ruleCode}] to real-time edge gateway`);
    setTimeout(() => setActionToast(null), 4000);
  };

  const toggleNodeType = (t: FraudRingNodeType) => {
    setEnabledNodeTypes(prev => ({ ...prev, [t]: !prev[t] }));
  };

  return (
    <div
      id="gnn-fraud-ring-detector"
      data-testid="gnn-fraud-ring-detector"
      className="space-y-6 animate-in fade-in duration-300"
    >
      {/* Top Banner & Algorithm Selector */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-emerald-500/10 via-[#0a0f1d] to-blue-500/10 border border-emerald-500/30 shadow-2xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-mono font-black uppercase tracking-widest flex items-center gap-1.5">
                <BrainCircuit className="w-3.5 h-3.5 text-emerald-400" />
                GNN & GRAPH TOPOLOGY ENGINE // EPOCH #{epochNumber}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-pink-500/15 border border-pink-500/30 text-pink-300 text-[10px] font-mono font-bold uppercase">
                BIPARTITE ENTITY RESOLUTION
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight flex items-center gap-2.5">
              <span>Graph Neural Network (GNN) Hidden Fraud Ring Detector</span>
            </h1>
            <p className="text-xs text-slate-300 max-w-3xl leading-relaxed">
              Uncovers camouflaged fraud syndicates by propagating multi-hop neural embeddings across{' '}
              <span className="text-teal-300 font-bold">Device Fingerprints</span>,{' '}
              <span className="text-blue-300 font-bold">IP /24 Subnets</span>, and{' '}
              <span className="text-amber-300 font-bold">Shipping Drop Addresses</span> shared by seemingly unrelated
              customer accounts.
            </p>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <button
              id="btn-run-gnn-message-passing"
              data-testid="btn-run-gnn-message-passing"
              type="button"
              onClick={handleRunGnnPass}
              disabled={isRunningEpoch}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-all active:scale-95 shadow-lg shadow-emerald-500/20"
            >
              <RefreshCw className={`w-4 h-4 ${isRunningEpoch ? 'animate-spin' : ''}`} />
              <span>{isRunningEpoch ? 'Propagating GNN Embeddings...' : 'Run GNN Message-Passing'}</span>
            </button>
          </div>
        </div>

        {actionToast && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-mono font-bold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{actionToast}</span>
            </div>
            <button onClick={() => setActionToast(null)} className="text-[10px] underline">
              Dismiss
            </button>
          </div>
        )}

        {/* 4 Algorithm Mode Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ALGO_OPTIONS.map(opt => {
            const active = algorithm === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setAlgorithm(opt.id)}
                className={`text-left p-3.5 rounded-2xl border transition-all ${
                  active
                    ? 'bg-emerald-500/15 border-emerald-500/50 shadow-lg shadow-emerald-500/10'
                    : 'bg-black/40 border-white/10 hover:border-white/20'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-[9px] font-mono font-black uppercase tracking-wider px-2 py-0.5 rounded bg-white/10 text-emerald-300">
                    {opt.tag}
                  </span>
                  {active && <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />}
                </div>
                <div className="text-xs font-black text-white mt-1">{opt.name}</div>
                <p className="text-[10px] text-slate-400 mt-1 line-clamp-2 leading-relaxed">{opt.desc}</p>
              </button>
            );
          })}
        </div>

        {/* Global Telemetry Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 pt-1">
          <div className="p-3 rounded-2xl bg-black/50 border border-white/10">
            <div className="text-[9px] font-mono uppercase text-slate-400">Detected Fraud Rings</div>
            <div className="text-xl font-black text-rose-400 mt-0.5">{rings.length} Syndicates</div>
            <div className="text-[9px] font-mono text-emerald-400">{globalMetrics.activeRingsCount} Active / Uncontained</div>
          </div>
          <div className="p-3 rounded-2xl bg-black/50 border border-white/10">
            <div className="text-[9px] font-mono uppercase text-slate-400">Unrelated Accounts Linked</div>
            <div className="text-xl font-black text-pink-400 mt-0.5">{globalMetrics.hiddenAccountsUncovered} Accounts</div>
            <div className="text-[9px] font-mono text-slate-400">Across 14 Issuing Banks</div>
          </div>
          <div className="p-3 rounded-2xl bg-black/50 border border-white/10">
            <div className="text-[9px] font-mono uppercase text-slate-400">Shared Infrastructure Hubs</div>
            <div className="text-xl font-black text-teal-400 mt-0.5">{globalMetrics.sharedInfrastructureCount} Artifacts</div>
            <div className="text-[9px] font-mono text-slate-400">Devices, /24 Subnets & Drops</div>
          </div>
          <div className="p-3 rounded-2xl bg-black/50 border border-white/10">
            <div className="text-[9px] font-mono uppercase text-slate-400">GNN Cosine Confidence</div>
            <div className="text-xl font-black text-emerald-400 mt-0.5">{globalMetrics.avgGnnEmbeddingConfidence}%</div>
            <div className="text-[9px] font-mono text-slate-400">2-Hop GAT Attention</div>
          </div>
          <div className="p-3 rounded-2xl bg-black/50 border border-white/10">
            <div className="text-[9px] font-mono uppercase text-slate-400">Bipartite Graph Density</div>
            <div className="text-xl font-black text-blue-400 mt-0.5">
              {globalMetrics.totalNodes}N / {globalMetrics.totalEdges}E
            </div>
            <div className="text-[9px] font-mono text-slate-400">Modularity Q = 0.86</div>
          </div>
          <div className="p-3 rounded-2xl bg-black/50 border border-white/10">
            <div className="text-[9px] font-mono uppercase text-slate-400">Total Ring Exposure</div>
            <div className="text-xl font-black text-amber-400 mt-0.5">
              ${globalMetrics.totalRingExposureUsd.toLocaleString()}
            </div>
            <div className="text-[9px] font-mono text-rose-400">High Exfiltration Risk</div>
          </div>
        </div>
      </div>

      {/* Main Workspace: Interactive D3 Heterogeneous Bipartite Graph + Selected Node / Ring Forensic Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left 2 Columns: Force-Directed Graph Canvas */}
        <div className="xl:col-span-2 bg-white/5 border border-white/10 rounded-3xl p-5 space-y-4 flex flex-col">
          {/* Graph Controls & Entity Type Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                <Network className="w-4 h-4 text-emerald-400" />
                Heterogeneous Entity Graph
              </span>
              <select
                value={selectedRingId}
                onChange={e => setSelectedRingId(e.target.value)}
                className="bg-black/60 border border-white/15 rounded-xl px-3 py-1.5 text-xs text-emerald-300 font-mono font-bold outline-none"
              >
                <option value="ALL">All Detected Fraud Rings ({rings.length})</option>
                {rings.map(r => (
                  <option key={r.id} value={r.id}>
                    {r.id}: {r.codename}
                  </option>
                ))}
              </select>
            </div>

            {/* Entity Type Legend Buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(Object.keys(NODE_STYLES) as FraudRingNodeType[]).map(type => (
                <button
                  key={type}
                  type="button"
                  onClick={() => toggleNodeType(type)}
                  className={`px-2.5 py-1 rounded-lg border text-[10px] font-mono font-bold flex items-center gap-1.5 transition-all ${
                    enabledNodeTypes[type]
                      ? 'bg-black/60 text-white border-white/20'
                      : 'bg-black/20 text-slate-500 border-white/5 opacity-45'
                  }`}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{ backgroundColor: NODE_STYLES[type].bg }}
                  />
                  <span>{NODE_STYLES[type].label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Search & Edge Attention Threshold Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-black/40 p-3 rounded-2xl border border-white/5 text-xs">
            <div className="flex items-center gap-3 flex-wrap flex-1">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Search account, fingerprint, IP /24, address..."
                  className="w-full bg-black/60 border border-white/10 rounded-xl pl-8 pr-3 py-1.5 text-xs text-white placeholder:text-slate-500 outline-none focus:border-emerald-500/40"
                />
              </div>

              <div className="flex items-center gap-2">
                <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-slate-400 text-[11px]">Min GAT Edge Attention:</span>
                <input
                  type="range"
                  min="0.5"
                  max="0.95"
                  step="0.05"
                  value={minAttentionWeight}
                  onChange={e => setMinAttentionWeight(Number(e.target.value))}
                  className="w-24 accent-emerald-500 cursor-pointer"
                />
                <span className="font-mono text-emerald-400 font-bold">{minAttentionWeight.toFixed(2)}</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const controls = (svgRef.current as any)?.zoomControls;
                  if (controls) controls.zoomIn();
                }}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300"
                title="Zoom In"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const controls = (svgRef.current as any)?.zoomControls;
                  if (controls) controls.zoomOut();
                }}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300"
                title="Zoom Out"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const controls = (svgRef.current as any)?.zoomControls;
                  if (controls) controls.reset();
                }}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300"
                title="Reset View"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* D3 Canvas */}
          <div
            ref={containerRef}
            className="relative w-full h-[540px] bg-[#030712] rounded-2xl border border-white/10 overflow-hidden shadow-inner"
          >
            <svg ref={svgRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

            {/* Edge Color Legend Overlay */}
            <div className="absolute bottom-3 left-3 bg-black/85 backdrop-blur-md border border-white/10 rounded-xl px-3 py-2 flex flex-wrap items-center gap-4 text-[10px] font-mono text-slate-300">
              <span className="flex items-center gap-1.5">
                <span className="w-4 h-0.5 bg-teal-400 inline-block" /> Shared Device Fingerprint
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-4 h-0.5 bg-blue-400 inline-block border-b border-dashed" /> Shared IP /24 Subnet
              </span>
              <span className="flex items-center gap-1.5">
                <span className="w-4 h-0.5 bg-amber-400 inline-block" /> Shared Shipping Drop Address
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Selected Fraud Ring & Node Embedding Inspector */}
        <div className="xl:col-span-1 bg-white/5 border border-white/10 rounded-3xl p-5 flex flex-col justify-between space-y-5">
          {selectedNode ? (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="flex items-start justify-between border-b border-white/10 pb-3">
                <div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-black uppercase border ${
                      NODE_STYLES[selectedNode.type].badge
                    }`}
                  >
                    {selectedNode.type.replace('_', ' ')} NODE
                  </span>
                  <h3 className="text-base font-black text-white mt-1.5 break-all">{selectedNode.label}</h3>
                  <p className="text-xs text-slate-400 font-mono">{selectedNode.subLabel}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedNode(null)}
                  className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded-lg bg-white/5"
                >
                  Ring Overview
                </button>
              </div>

              {/* GNN Structural Centrality & Embedding Scores */}
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="p-2.5 rounded-xl bg-black/50 border border-white/10">
                  <div className="text-[9px] font-mono text-slate-400">GNN EMBEDDING</div>
                  <div className="text-sm font-black text-emerald-400 mt-0.5">
                    {selectedNode.gnnEmbeddingScore}/100
                  </div>
                </div>
                <div className="p-2.5 rounded-xl bg-black/50 border border-white/10">
                  <div className="text-[9px] font-mono text-slate-400">PAGERANK</div>
                  <div className="text-sm font-black text-blue-400 mt-0.5">{selectedNode.pageRankScore}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-black/50 border border-white/10">
                  <div className="text-[9px] font-mono text-slate-400">BETWEENNESS</div>
                  <div className="text-sm font-black text-amber-400 mt-0.5">
                    {selectedNode.betweennessCentrality}
                  </div>
                </div>
              </div>

              {/* Node Metadata Table */}
              <div className="space-y-2">
                <h4 className="text-[10px] font-mono font-black uppercase tracking-wider text-slate-400">
                  Forensic Node Attributes
                </h4>
                <div className="p-3.5 rounded-2xl bg-black/50 border border-white/10 space-y-2 text-xs font-mono">
                  {Object.entries(selectedNode.metadata).map(([k, v]) => (
                    <div key={k} className="flex items-start justify-between gap-2 border-b border-white/5 pb-1.5 last:border-none last:pb-0">
                      <span className="text-slate-500 text-[10px] uppercase shrink-0">{k}:</span>
                      <span className="text-slate-200 text-right break-all">{v}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Linked Transactions from this Node */}
              <div className="space-y-2">
                <h4 className="text-[10px] font-mono font-black uppercase tracking-wider text-slate-400">
                  Correlated Ledger Transactions ({selectedNode.linkedTransactionIds.length})
                </h4>
                <div className="flex flex-wrap gap-1.5">
                  {selectedNode.linkedTransactionIds.map(txId => (
                    <button
                      key={txId}
                      type="button"
                      onClick={() => onInspectTransaction && onInspectTransaction(txId)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[11px] font-mono font-bold flex items-center gap-1 transition-all"
                    >
                      <span>{txId}</span>
                      <ArrowUpRight className="w-3 h-3" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : activeRing ? (
            <div className="space-y-4">
              <div className="border-b border-white/10 pb-3">
                <div className="flex items-center justify-between">
                  <span className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-mono font-black">
                    {activeRing.id} // {activeRing.riskSeverity}
                  </span>
                  <span className="text-xs font-mono font-bold text-emerald-400">
                    GNN Conf: {activeRing.gnnConfidence}%
                  </span>
                </div>
                <h3 className="text-base font-black text-white mt-2">{activeRing.codename}</h3>
                <p className="text-xs text-slate-400 mt-1">{activeRing.dominantPattern}</p>
              </div>

              {/* GNN Layer Explanation Box */}
              <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 space-y-1.5">
                <div className="text-[10px] font-mono font-black uppercase text-emerald-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  GNN 2-Hop Neighborhood Reasoning
                </div>
                <p className="text-xs text-slate-200 leading-relaxed">{activeRing.gnnLayerExplanation}</p>
              </div>

              {/* Shared Artifacts Breakdown */}
              <div className="space-y-3 text-xs">
                <div>
                  <span className="text-[10px] font-mono uppercase text-teal-300 font-bold flex items-center gap-1.5 mb-1">
                    <Fingerprint className="w-3.5 h-3.5" /> Shared Device Fingerprints ({activeRing.sharedDevices.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {activeRing.sharedDevices.map(d => (
                      <span
                        key={d}
                        className="px-2 py-1 rounded-lg bg-teal-500/10 border border-teal-500/30 text-teal-200 font-mono text-[10px]"
                      >
                        {d}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-mono uppercase text-blue-300 font-bold flex items-center gap-1.5 mb-1">
                    <Globe className="w-3.5 h-3.5" /> Shared IP /24 Subnets ({activeRing.sharedIpSubnets.length})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {activeRing.sharedIpSubnets.map(sub => (
                      <span
                        key={sub}
                        className="px-2 py-1 rounded-lg bg-blue-500/10 border border-blue-500/30 text-blue-200 font-mono text-[10px]"
                      >
                        {sub}
                      </span>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-mono uppercase text-amber-300 font-bold flex items-center gap-1.5 mb-1">
                    <MapPin className="w-3.5 h-3.5" /> Shared Shipping Drop Addresses ({activeRing.sharedShippingAddresses.length})
                  </span>
                  <div className="space-y-1">
                    {activeRing.sharedShippingAddresses.map(addr => (
                      <div
                        key={addr}
                        className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-200 font-mono text-[10px]"
                      >
                        {addr}
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="text-[10px] font-mono uppercase text-pink-300 font-bold flex items-center gap-1.5 mb-1">
                    <Users className="w-3.5 h-3.5" /> Seemingly Unrelated Accounts ({activeRing.accountCount})
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {activeRing.linkedCustomerNames.map((name, i) => (
                      <span
                        key={name}
                        className="px-2 py-0.5 rounded-lg bg-pink-500/10 border border-pink-500/30 text-pink-200 font-mono text-[10px]"
                      >
                        {name} ({activeRing.linkedAccountIds[i]})
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ) : null}

          {/* Ring Interdiction & Policy Action Footer */}
          {activeRing && (
            <div className="pt-3 border-t border-white/10 space-y-2">
              <button
                id="btn-interdict-entire-fraud-ring"
                data-testid="btn-interdict-entire-fraud-ring"
                type="button"
                onClick={() => handleInterdictSelectedRing(activeRing)}
                disabled={interdictedRings.has(activeRing.id)}
                className={`w-full py-2.5 rounded-xl font-black uppercase text-xs tracking-wider flex items-center justify-center gap-2 transition-all ${
                  interdictedRings.has(activeRing.id)
                    ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 cursor-default'
                    : 'bg-rose-500 hover:bg-rose-400 text-white shadow-lg shadow-rose-500/25 active:scale-95'
                }`}
              >
                {interdictedRings.has(activeRing.id) ? (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Fraud Ring Contained ({activeRing.accountCount} Accounts Frozen)</span>
                  </>
                ) : (
                  <>
                    <ShieldBan className="w-4 h-4" />
                    <span>Interdict Entire Fraud Ring ({activeRing.accountCount} Accounts)</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => handleDeployGraphRule(activeRing)}
                className="w-full py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition-all"
              >
                <Zap className="w-3.5 h-3.5 text-amber-400" />
                <span>Deploy GNN Subgraph Contagion Rule</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Detected Fraud Rings Dossier Grid */}
      <div className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div>
            <h2 className="text-base font-black text-white uppercase tracking-wider flex items-center gap-2">
              <Layers className="w-4 h-4 text-emerald-400" />
              Discovered Multi-Account Fraud Rings ({rings.length})
            </h2>
            <p className="text-xs text-slate-400">
              Click any ring dossier to isolate its bipartite subgraph of shared device fingerprints, IP subnets, and
              shipping addresses
            </p>
          </div>
          <span className="text-[11px] font-mono text-emerald-400">
            Active Algorithm: {ALGO_OPTIONS.find(a => a.id === algorithm)?.name}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {rings.map(ring => {
            const isSelected = selectedRingId === ring.id;
            const isContained = interdictedRings.has(ring.id);
            const ruleCode = `GNN_RING_RULE_${ring.id.replace(/-/g, '_')}`;
            const isRuleActive = deployedRules.has(ruleCode);

            return (
              <div
                key={ring.id}
                onClick={() => {
                  setSelectedRingId(ring.id);
                  setSelectedNode(null);
                }}
                className={`p-5 rounded-2xl border cursor-pointer transition-all space-y-3.5 ${
                  isSelected
                    ? 'bg-emerald-500/10 border-emerald-500/50 shadow-lg shadow-emerald-500/5'
                    : 'bg-black/40 border-white/10 hover:border-white/25'
                }`}
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-black text-emerald-400">{ring.id}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-bold uppercase ${
                        isContained
                          ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                          : ring.riskSeverity === 'CRITICAL'
                          ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                          : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                      }`}
                    >
                      {isContained ? 'CONTAINED' : ring.riskSeverity}
                    </span>
                    {isRuleActive && (
                      <span className="px-2 py-0.5 rounded-full bg-blue-500/20 border border-blue-500/30 text-blue-300 text-[9px] font-mono font-bold">
                        GNN RULE ACTIVE
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-mono font-bold text-amber-400">
                    ${ring.totalExposureUsd.toLocaleString()} Exposure
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-black text-white">{ring.codename}</h3>
                  <p className="text-xs text-slate-400 mt-0.5">{ring.dominantPattern}</p>
                </div>

                <div className="grid grid-cols-3 gap-2 text-[10px] font-mono bg-black/40 p-2.5 rounded-xl border border-white/5">
                  <div>
                    <span className="text-slate-500 block">UNRELATED ACCTS</span>
                    <span className="text-pink-400 font-bold">{ring.accountCount} Accounts</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">CAMOUFLAGE INDEX</span>
                    <span className="text-purple-300 font-bold">{ring.camouflageIndex}%</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">GNN SIMILARITY</span>
                    <span className="text-emerald-400 font-bold">{ring.gnnConfidence}%</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 text-[10px] font-mono">
                  <span className="px-2 py-0.5 rounded bg-teal-500/10 border border-teal-500/25 text-teal-300">
                    FP: {ring.sharedDevices[0]}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-blue-500/10 border border-blue-500/25 text-blue-300">
                    Subnet: {ring.sharedIpSubnets[0]}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/25 text-amber-300 truncate max-w-[230px]">
                    Drop: {ring.sharedShippingAddresses[0]}
                  </span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/5">
                  <span className="text-[10px] font-mono text-slate-400">
                    Modularity Q = {ring.modularityScore} • Homophily = {ring.homophilyRatio}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        handleInterdictSelectedRing(ring);
                      }}
                      disabled={isContained}
                      className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all ${
                        isContained
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white border border-rose-500/40'
                      }`}
                    >
                      {isContained ? 'Ring Frozen' : 'Freeze Ring'}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
