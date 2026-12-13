import React, { useState, useMemo } from 'react';
import { 
  Database, 
  ShieldCheck, 
  Zap, 
  Activity, 
  Lock, 
  AlertTriangle, 
  RefreshCw, 
  Play, 
  Layers, 
  Cpu, 
  Clock, 
  CheckCircle2, 
  XCircle, 
  ArrowRight, 
  Sliders, 
  Filter, 
  Terminal, 
  Search, 
  Send,
  Eye,
  FileCheck,
  Flame,
  Binary,
  Radio,
  Server,
  Sparkles,
  Workflow
} from 'lucide-react';
import { 
  FeatureViewDefinition, 
  DataPipelineSecurityPolicy, 
  PipelineProtectionEvent, 
  PipelineHealthStats,
  Transaction,
  Analyst
} from '../../types';
import { 
  INITIAL_FEATURE_VIEWS, 
  INITIAL_PIPELINE_POLICIES, 
  INITIAL_PIPELINE_EVENTS, 
  INITIAL_PIPELINE_STATS,
  extractFeaturesForTransaction
} from '../lib/featureStore';
import { ModelServingAcceleratorView } from './ModelServingAcceleratorView';
import { IndexingOptimizationPanel } from './IndexingOptimizationPanel';

interface DataPipelineProtectionViewProps {
  transactions: Transaction[];
  currentAnalyst?: Analyst;
  onAddLog: (msg: string) => void;
  onAddSecurityLog?: (event: string, severity: 'INFO' | 'WARNING' | 'CRITICAL', details: string) => void;
}

export const DataPipelineProtectionView: React.FC<DataPipelineProtectionViewProps> = ({
  transactions,
  currentAnalyst,
  onAddLog,
  onAddSecurityLog
}) => {
  const [featureViews, setFeatureViews] = useState<FeatureViewDefinition[]>(INITIAL_FEATURE_VIEWS);
  const [policies, setPolicies] = useState<DataPipelineSecurityPolicy[]>(INITIAL_PIPELINE_POLICIES);
  const [events, setEvents] = useState<PipelineProtectionEvent[]>(INITIAL_PIPELINE_EVENTS);
  const [stats, setStats] = useState<PipelineHealthStats>(INITIAL_PIPELINE_STATS);

  const [activeTab, setActiveTab] = useState<'serving' | 'indexing' | 'registry' | 'lineage' | 'policies' | 'simulator' | 'inspector' | 'events'>('serving');
  const [platformFilter, setPlatformFilter] = useState<'ALL' | 'Feast' | 'Tecton'>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedViewId, setSelectedViewId] = useState<string>(INITIAL_FEATURE_VIEWS[0].id);
  const [isMaterializing, setIsMaterializing] = useState(false);
  const [isApplyingTecton, setIsApplyingTecton] = useState(false);
  const [isSimulatingAttack, setIsSimulatingAttack] = useState(false);
  const [simulationLog, setSimulationLog] = useState<string[]>([]);
  const [selectedTxForFeatureInspect, setSelectedTxForFeatureInspect] = useState<Transaction | null>(transactions[0] || null);

  // Filtered Feature Views
  const filteredFeatureViews = useMemo(() => {
    return featureViews.filter(fv => {
      const matchPlatform = platformFilter === 'ALL' || fv.platform === platformFilter;
      const matchSearch = fv.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        fv.entity.toLowerCase().includes(searchQuery.toLowerCase()) ||
        fv.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchPlatform && matchSearch;
    });
  }, [featureViews, platformFilter, searchQuery]);

  const selectedFeatureView = useMemo(() => {
    return featureViews.find(fv => fv.id === selectedViewId) || featureViews[0];
  }, [featureViews, selectedViewId]);

  // Toggle Quarantine on Feature View
  const handleToggleQuarantine = (viewId: string) => {
    setFeatureViews(prev => prev.map(fv => {
      if (fv.id === viewId) {
        const nextQuarantine = !fv.isQuarantined;
        const nextStatus = nextQuarantine ? 'Quarantined' : 'Fresh';
        
        onAddLog(`PIPELINE: ${fv.name} quarantine state updated to ${nextQuarantine ? 'QUARANTINED' : 'ACTIVE'}.`);
        if (onAddSecurityLog) {
          onAddSecurityLog(
            nextQuarantine ? 'FEATURE_VIEW_QUARANTINED' : 'FEATURE_VIEW_RESTORED',
            nextQuarantine ? 'WARNING' : 'INFO',
            `Feature View ${fv.name} (${fv.platform}) quarantined by ${currentAnalyst?.name || 'SYSTEM'}.`
          );
        }

        // Add event
        const newEvt: PipelineProtectionEvent = {
          id: `evt-${Date.now()}`,
          timestamp: Date.now(),
          pipelineTool: fv.platform,
          eventType: nextQuarantine ? 'STREAM_QUARANTINED' : 'MATERIALIZATION_COMPLETED',
          severity: nextQuarantine ? 'WARNING' : 'INFO',
          targetFeatureView: fv.name,
          details: nextQuarantine ? 'Feature stream quarantined by analyst.' : 'Quarantine lifted; stream re-synced.',
          mitigation: nextQuarantine ? 'Switched real-time inference fallback to safe static defaults.' : 'Resumed live stream ingestion.'
        };
        setEvents(e => [newEvt, ...e]);

        return {
          ...fv,
          isQuarantined: nextQuarantine,
          freshnessStatus: nextStatus
        };
      }
      return fv;
    }));

    setStats(prev => ({
      ...prev,
      quarantinedFeatures: featureViews.filter(f => f.id === viewId ? !f.isQuarantined : f.isQuarantined).length
    }));
  };

  // Toggle Policy
  const handleTogglePolicy = (policyId: string) => {
    setPolicies(prev => prev.map(p => {
      if (p.id === policyId) {
        const next = !p.enabled;
        onAddLog(`POLICY: Pipeline protection policy "${p.name}" set to ${next ? 'ENABLED' : 'DISABLED'}.`);
        return { ...p, enabled: next };
      }
      return p;
    }));
  };

  // Trigger Feast Materialization
  const handleRunFeastMaterialization = async () => {
    setIsMaterializing(true);
    onAddLog('FEAST: Initiating incremental materialization from Lakehouse to Redis Online Store...');
    
    await new Promise(r => setTimeout(r, 1800));
    
    const now = Date.now();
    setFeatureViews(prev => prev.map(fv => {
      if (fv.platform === 'Feast') {
        return {
          ...fv,
          lastMaterialized: now,
          freshnessStatus: fv.isQuarantined ? 'Quarantined' : 'Fresh',
          currentLagSeconds: +(Math.random() * 0.15 + 0.05).toFixed(2)
        };
      }
      return fv;
    }));

    const newEvt: PipelineProtectionEvent = {
      id: `evt-mat-${now}`,
      timestamp: now,
      pipelineTool: 'Feast',
      eventType: 'MATERIALIZATION_COMPLETED',
      severity: 'INFO',
      targetFeatureView: 'Feast Online Store (Redis Cluster)',
      details: `Materialized 42,800 active entities across all Feast views. Zero schema errors.`,
      mitigation: 'Online store latency verified at 1.4ms P99.'
    };
    setEvents(e => [newEvt, ...e]);

    setIsMaterializing(false);
    onAddLog('FEAST: Incremental materialization completed successfully in 1.8s.');
  };

  // Trigger Tecton Apply / Transformation Pipeline Sync
  const handleRunTectonApply = async () => {
    setIsApplyingTecton(true);
    onAddLog('TECTON: Applying declared feature definitions & sliding window transformation topology...');

    await new Promise(r => setTimeout(r, 2000));

    const now = Date.now();
    setFeatureViews(prev => prev.map(fv => {
      if (fv.platform === 'Tecton') {
        return {
          ...fv,
          lastMaterialized: now,
          freshnessStatus: fv.isQuarantined ? 'Quarantined' : 'Fresh',
          currentLagSeconds: +(Math.random() * 0.08 + 0.02).toFixed(2)
        };
      }
      return fv;
    }));

    const newEvt: PipelineProtectionEvent = {
      id: `evt-tec-${now}`,
      timestamp: now,
      pipelineTool: 'Tecton',
      eventType: 'MATERIALIZATION_COMPLETED',
      severity: 'INFO',
      targetFeatureView: 'Tecton Stream Engine (Kafka/Spark)',
      details: `Compiled 18 streaming sliding windows. Freshness SLA validated (< 500ms).`,
      mitigation: 'Online Bigtable & Redis streaming sinks synchronized.'
    };
    setEvents(e => [newEvt, ...e]);

    setIsApplyingTecton(false);
    onAddLog('TECTON: Feature pipeline deployment active. Stream lag: 0.04s.');
  };

  // Run Pipeline Attack Simulation
  const handleSimulateAttack = async (attackType: 'POISONING' | 'TIME_TRAVEL' | 'SLA_LAG' | 'SCHEMA_MUTATION') => {
    setIsSimulatingAttack(true);
    setSimulationLog([]);

    const addSimLog = (msg: string) => {
      setSimulationLog(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);
    };

    if (attackType === 'POISONING') {
      addSimLog('⚔️ ATTACK INITIATED: Injecting 2,500 synthetic out-of-distribution velocity vectors into Kafka stream...');
      await new Promise(r => setTimeout(r, 600));
      addSimLog('🔍 TECTON INGESTION GUARD: Evaluating feature assertion "tx_count_30m < 500"...');
      await new Promise(r => setTimeout(r, 600));
      addSimLog('🛑 INTERCEPTED: 6-sigma anomaly detected (+12.8 sigma above user baseline).');
      await new Promise(r => setTimeout(r, 500));
      addSimLog('🛡️ FEAST ANTI-POISONING POLICY: Dropped 2,500 malicious packets. Online Redis Store protected.');
      
      const newEvt: PipelineProtectionEvent = {
        id: `evt-atk-${Date.now()}`,
        timestamp: Date.now(),
        pipelineTool: 'Tecton',
        eventType: 'POISONING_BLOCKED',
        severity: 'CRITICAL',
        targetFeatureView: 'user_transaction_velocity_aggregations',
        details: 'Adversarial Data Poisoning Attack intercepted: Blocked 2,500 synthetic velocity spikes.',
        mitigation: 'Partition quarantined, anomalous records rerouted to quarantine dead-letter sink.'
      };
      setEvents(e => [newEvt, ...e]);
      setStats(s => ({ ...s, preventedPoisoningCount: s.preventedPoisoningCount + 1 }));
      if (onAddSecurityLog) {
        onAddSecurityLog('DATA_POISONING_INTERCEPTED', 'CRITICAL', 'Feast/Tecton blocked adversarial data poisoning attack on stream.');
      }
    } else if (attackType === 'TIME_TRAVEL') {
      addSimLog('⚔️ ATTACK INITIATED: Attempting Time-Travel Data Leakage (Injecting post-transaction chargeback labels)...');
      await new Promise(r => setTimeout(r, 600));
      addSimLog('🔍 TECTON POINT-IN-TIME BARRIER: Fencing dataset by invariant event timestamp (as-of timestamp)...');
      await new Promise(r => setTimeout(r, 600));
      addSimLog('🛑 INTERCEPTED: 42 records detected with timestamp post-dating feature extraction event.');
      await new Promise(r => setTimeout(r, 500));
      addSimLog('🛡️ ZERO-LEAKAGE ENFORCED: Future features pruned. Training and inference datasets strictly separated.');

      const newEvt: PipelineProtectionEvent = {
        id: `evt-leak-${Date.now()}`,
        timestamp: Date.now(),
        pipelineTool: 'Feast',
        eventType: 'POINT_IN_TIME_LEAK_PREVENTED',
        severity: 'WARNING',
        targetFeatureView: 'card_pan_security_profile',
        details: 'Point-In-Time Correctness Barrier blocked 42 future label leakage attempts in feature join.',
        mitigation: 'Historical time-travel barrier verified 100% leak-free.'
      };
      setEvents(e => [newEvt, ...e]);
      setStats(s => ({ ...s, dataLeakageChecksPassed: s.dataLeakageChecksPassed + 42 }));
    } else if (attackType === 'SLA_LAG') {
      addSimLog('⚔️ ATTACK INITIATED: Simulating Kafka stream consumer group stall & latency spike...');
      await new Promise(r => setTimeout(r, 600));
      addSimLog('⚠️ TECTON SLA MONITOR: Ingestion lag exceeded threshold (Current: 3.42s > SLA: 2.00s)...');
      await new Promise(r => setTimeout(r, 600));
      addSimLog('⚡ CIRCUIT BREAKER: Tripped TECTON_MAX_LAG_CIRCUIT_BREAKER policy.');
      await new Promise(r => setTimeout(r, 500));
      addSimLog('🛡️ MITIGATION: Switched ML inference model to fallback cached deterministic defaults.');

      const newEvt: PipelineProtectionEvent = {
        id: `evt-lag-${Date.now()}`,
        timestamp: Date.now(),
        pipelineTool: 'Tecton',
        eventType: 'SLA_LAG_SPIKE',
        severity: 'WARNING',
        targetFeatureView: 'device_behavioral_fingerprint_stream',
        details: 'Stream consumer lag spike (3.42s). Ingestion circuit breaker engaged.',
        mitigation: 'Activated fallback cached features to maintain sub-5ms SLA.'
      };
      setEvents(e => [newEvt, ...e]);
    } else if (attackType === 'SCHEMA_MUTATION') {
      addSimLog('⚔️ ATTACK INITIATED: Injecting untyped string payload into numeric vector feature view...');
      await new Promise(r => setTimeout(r, 600));
      addSimLog('🔍 FEAST SCHEMA GUARD: Validating schema contract against Feast Feature Registry...');
      await new Promise(r => setTimeout(r, 600));
      addSimLog('🛑 REJECTED: Schema mismatch: Type STRING provided for FLOAT field "canvas_hash_entropy".');
      await new Promise(r => setTimeout(r, 500));
      addSimLog('🛡️ FEAST REGISTRY PROTECTED: Corrupted payload sent to DLQ. Production Redis cache unaffected.');

      const newEvt: PipelineProtectionEvent = {
        id: `evt-sch-${Date.now()}`,
        timestamp: Date.now(),
        pipelineTool: 'Feast',
        eventType: 'SCHEMA_VIOLATION_INTERCEPTED',
        severity: 'WARNING',
        targetFeatureView: 'device_behavioral_fingerprint_stream',
        details: 'Schema mutation injection blocked: Type mismatch on float field.',
        mitigation: 'Enforced Feast schema registry contract. Dead-letter queue dispatched.'
      };
      setEvents(e => [newEvt, ...e]);
    }

    setIsSimulatingAttack(false);
  };

  // Extracted features for the currently selected transaction
  const extractedFeatures = useMemo(() => {
    if (!selectedTxForFeatureInspect) return null;
    return extractFeaturesForTransaction(selectedTxForFeatureInspect, featureViews);
  }, [selectedTxForFeatureInspect, featureViews]);

  return (
    <div className="max-w-[1600px] mx-auto p-6 space-y-6 animate-in fade-in duration-500">
      {/* Top Header */}
      <header className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-gradient-to-r from-emerald-950/40 via-black/60 to-blue-950/40 border border-white/10 rounded-3xl p-6 shadow-2xl backdrop-blur-xl relative overflow-hidden">
        <div className="flex items-center gap-4">
          <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 shadow-inner">
            <Workflow className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-black text-white tracking-tight uppercase italic">
                DATA PIPELINE & FEATURE STORE <span className="text-emerald-400">PROTECTION</span>
              </h1>
              <div className="flex items-center gap-1.5">
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[9px] font-black uppercase tracking-wider flex items-center gap-1">
                  <Database className="w-3 h-3" /> Feast {stats.feastVersion}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-blue-500/10 border border-blue-500/30 text-blue-400 text-[9px] font-black uppercase tracking-wider flex items-center gap-1">
                  <Zap className="w-3 h-3" /> Tecton {stats.tectonVersion}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-300 text-[9px] font-black uppercase tracking-wider flex items-center gap-1">
                  <Lock className="w-3 h-3" /> AES-256 CMEK
                </span>
              </div>
            </div>
            <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-1">
              End-to-End Data Pipeline Integrity • Anti-Poisoning • Zero Data Leakage • Real-Time Feature Serving
            </p>
          </div>
        </div>

        {/* Global Action Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={handleRunFeastMaterialization}
            disabled={isMaterializing}
            className="px-4 py-2.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 hover:text-emerald-300 rounded-2xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-2 disabled:opacity-50 active:scale-95 shadow-sm"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isMaterializing ? 'animate-spin' : ''}`} />
            {isMaterializing ? 'Materializing Feast...' : 'Feast Materialize'}
          </button>

          <button
            onClick={handleRunTectonApply}
            disabled={isApplyingTecton}
            className="px-4 py-2.5 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-400 hover:text-blue-300 rounded-2xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-2 disabled:opacity-50 active:scale-95 shadow-sm"
          >
            <Play className={`w-3.5 h-3.5 ${isApplyingTecton ? 'animate-spin' : ''}`} />
            {isApplyingTecton ? 'Applying Tecton...' : 'Tecton Apply'}
          </button>

          <button
            onClick={() => setActiveTab('simulator')}
            className="px-4 py-2.5 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/30 text-rose-400 hover:text-rose-300 rounded-2xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-2 active:scale-95 shadow-sm"
          >
            <Flame className="w-3.5 h-3.5" />
            Attack Simulator
          </button>
        </div>
      </header>

      {/* Top 4 Performance & Defense Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Online Store Latency */}
        <div className="p-5 rounded-3xl bg-white/5 border border-white/10 hover:border-emerald-500/30 transition-all group">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Online Store P99 Latency</span>
            <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-400">
              <Zap className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-white tracking-tight flex items-baseline gap-1">
            {stats.onlineStoreP99LatencyMs} <span className="text-xs text-emerald-400 font-bold uppercase">ms</span>
          </div>
          <div className="mt-2 text-[10px] font-bold text-slate-400 flex items-center justify-between border-t border-white/5 pt-2">
            <span>Redis Cluster Cache</span>
            <span className="text-emerald-400">AES-256 CMEK</span>
          </div>
        </div>

        {/* Metric 2: Stream Throughput */}
        <div className="p-5 rounded-3xl bg-white/5 border border-white/10 hover:border-blue-500/30 transition-all group">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Pipeline Throughput</span>
            <div className="p-2 rounded-xl bg-blue-500/10 text-blue-400">
              <Activity className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-white tracking-tight flex items-baseline gap-1">
            {(stats.totalThroughputPerSec / 1000).toFixed(1)}k <span className="text-xs text-blue-400 font-bold uppercase">feats/sec</span>
          </div>
          <div className="mt-2 text-[10px] font-bold text-slate-400 flex items-center justify-between border-t border-white/5 pt-2">
            <span>5 Active Streams</span>
            <span className="text-blue-400">18 Transformations</span>
          </div>
        </div>

        {/* Metric 3: Data Poisoning Interdictions */}
        <div className="p-5 rounded-3xl bg-white/5 border border-white/10 hover:border-rose-500/30 transition-all group">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Poisoning Attacks Intercepted</span>
            <div className="p-2 rounded-xl bg-rose-500/10 text-rose-400">
              <ShieldCheck className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-rose-400 tracking-tight flex items-baseline gap-1">
            {stats.preventedPoisoningCount} <span className="text-xs text-slate-400 font-bold uppercase">Blocked</span>
          </div>
          <div className="mt-2 text-[10px] font-bold text-slate-400 flex items-center justify-between border-t border-white/5 pt-2">
            <span>6-Sigma Ingestion Filter</span>
            <span className="text-rose-400">100% Intercepted</span>
          </div>
        </div>

        {/* Metric 4: Point-In-Time Leakage Protection */}
        <div className="p-5 rounded-3xl bg-white/5 border border-white/10 hover:border-purple-500/30 transition-all group">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">Zero-Leakage Point-In-Time Joins</span>
            <div className="p-2 rounded-xl bg-purple-500/10 text-purple-400">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-3xl font-black text-purple-400 tracking-tight flex items-baseline gap-1">
            {stats.dataLeakageChecksPassed.toLocaleString()} <span className="text-xs text-emerald-400 font-bold uppercase">Pass</span>
          </div>
          <div className="mt-2 text-[10px] font-bold text-slate-400 flex items-center justify-between border-t border-white/5 pt-2">
            <span>Timestamp Barrier</span>
            <span className="text-purple-400">0 Leaks Detected</span>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex items-center gap-2 bg-black/40 p-1.5 rounded-2xl border border-white/5 overflow-x-auto custom-scrollbar">
        <button
          id="tab-pipeline-model-serving"
          data-testid="tab-pipeline-model-serving"
          onClick={() => setActiveTab('serving')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'serving' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-emerald-400 hover:text-white'
          }`}
        >
          <Zap className="w-4 h-4" /> Model Execution & Serving
        </button>

        <button
          id="tab-pipeline-indexing-opt"
          data-testid="tab-pipeline-indexing-opt"
          onClick={() => setActiveTab('indexing')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'indexing' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-300 hover:text-white'
          }`}
        >
          <Layers className="w-4 h-4" /> Indexing & Optimization
        </button>

        <button
          onClick={() => setActiveTab('registry')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'registry' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Database className="w-4 h-4" /> Feature Registry ({featureViews.length})
        </button>

        <button
          onClick={() => setActiveTab('lineage')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'lineage' ? 'bg-blue-600 text-white shadow-lg shadow-blue-500/20' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Workflow className="w-4 h-4" /> Pipeline Lineage & Flow
        </button>

        <button
          onClick={() => setActiveTab('policies')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'policies' ? 'bg-purple-600 text-white shadow-lg shadow-purple-500/20' : 'text-slate-400 hover:text-white'
          }`}
        >
          <ShieldCheck className="w-4 h-4" /> Security Policies ({policies.length})
        </button>

        <button
          onClick={() => setActiveTab('inspector')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'inspector' ? 'bg-amber-600 text-white shadow-lg shadow-amber-500/20' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Search className="w-4 h-4" /> Feature Vector Inspector
        </button>

        <button
          onClick={() => setActiveTab('simulator')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'simulator' ? 'bg-rose-600 text-white shadow-lg shadow-rose-500/20' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Flame className="w-4 h-4" /> Attack Simulator
        </button>

        <button
          onClick={() => setActiveTab('events')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'events' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Terminal className="w-4 h-4" /> Pipeline Audit Logs ({events.length})
        </button>
      </div>

      {/* TAB 1: FEATURE REGISTRY & VIEWS */}
      {activeTab === 'registry' && (
        <div className="grid grid-cols-12 gap-6">
          {/* Left Column: Feature View List */}
          <div className="col-span-12 lg:col-span-5 space-y-4">
            {/* Filter Bar */}
            <div className="flex items-center justify-between gap-3 bg-white/5 p-3 rounded-2xl border border-white/10">
              <div className="relative flex-grow">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Filter feature views..."
                  className="w-full bg-black/40 border border-white/5 rounded-xl py-1.5 pl-8 pr-3 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500/50"
                />
              </div>
              <div className="flex bg-black/40 p-1 rounded-xl border border-white/5">
                <button
                  onClick={() => setPlatformFilter('ALL')}
                  className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase ${platformFilter === 'ALL' ? 'bg-white/10 text-white' : 'text-slate-500'}`}
                >
                  All
                </button>
                <button
                  onClick={() => setPlatformFilter('Feast')}
                  className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase ${platformFilter === 'Feast' ? 'bg-emerald-500/20 text-emerald-400' : 'text-slate-500'}`}
                >
                  Feast
                </button>
                <button
                  onClick={() => setPlatformFilter('Tecton')}
                  className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase ${platformFilter === 'Tecton' ? 'bg-blue-500/20 text-blue-400' : 'text-slate-500'}`}
                >
                  Tecton
                </button>
              </div>
            </div>

            {/* Feature View Cards */}
            <div className="space-y-3">
              {filteredFeatureViews.map(fv => {
                const isSelected = fv.id === selectedFeatureView.id;
                return (
                  <div
                    key={fv.id}
                    onClick={() => setSelectedViewId(fv.id)}
                    className={`p-4 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-emerald-500/10 border-emerald-500/40 shadow-lg'
                        : 'bg-white/5 border-white/5 hover:border-white/20 hover:bg-white/[0.07]'
                    } ${fv.isQuarantined ? 'border-rose-500/50 bg-rose-500/5' : ''}`}
                  >
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${
                          fv.platform === 'Feast' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                        }`}>
                          {fv.platform}
                        </span>
                        <span className="text-xs font-black text-white font-mono">{fv.name}</span>
                      </div>
                      {fv.isQuarantined ? (
                        <span className="px-2 py-0.5 rounded bg-rose-500/20 text-rose-400 border border-rose-500/30 text-[8px] font-black uppercase animate-pulse">
                          Quarantined
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[8px] font-black uppercase">
                          {fv.freshnessStatus}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-[9px] text-slate-400 mt-2">
                      <div>
                        <span className="text-slate-600 uppercase font-black block">Entity</span>
                        <span className="font-mono text-slate-300">{fv.entity}</span>
                      </div>
                      <div>
                        <span className="text-slate-600 uppercase font-black block">Stream Lag</span>
                        <span className="font-mono text-emerald-400">{fv.currentLagSeconds}s</span>
                      </div>
                      <div>
                        <span className="text-slate-600 uppercase font-black block">Throughput</span>
                        <span className="font-mono text-blue-400">{fv.throughputPerSec}/s</span>
                      </div>
                    </div>

                    <div className="mt-3 pt-2 border-t border-white/5 flex items-center justify-between text-[8px] text-slate-500 font-mono">
                      <span>{fv.features.length} Features Defined</span>
                      <span>Source: {fv.sourceType}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right Column: Selected Feature View Deep Dive */}
          <div className="col-span-12 lg:col-span-7 space-y-4">
            <div className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-6">
              {/* Feature View Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <div className="flex items-center gap-3">
                    <h3 className="text-xl font-black text-white font-mono">{selectedFeatureView.name}</h3>
                    <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase ${
                      selectedFeatureView.platform === 'Feast' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                    }`}>
                      {selectedFeatureView.platform} Feature View
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">
                    Category: {selectedFeatureView.category} • Entity Primary Key: <span className="font-mono text-emerald-400">{selectedFeatureView.entity}</span>
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleToggleQuarantine(selectedFeatureView.id)}
                    className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all border flex items-center gap-1.5 ${
                      selectedFeatureView.isQuarantined
                        ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/40 hover:bg-emerald-500/30'
                        : 'bg-rose-500/20 text-rose-400 border-rose-500/40 hover:bg-rose-500/30'
                    }`}
                  >
                    {selectedFeatureView.isQuarantined ? <CheckCircle2 className="w-3 h-3" /> : <XCircle className="w-3 h-3" />}
                    {selectedFeatureView.isQuarantined ? 'Lift Quarantine' : 'Quarantine Stream'}
                  </button>
                </div>
              </div>

              {/* Infrastructure and Store Attributes */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 bg-black/40 rounded-2xl border border-white/5">
                  <span className="text-[8px] font-black uppercase text-slate-500 block">Online Store</span>
                  <span className="text-[10px] font-bold text-emerald-400 font-mono">{selectedFeatureView.onlineStore}</span>
                </div>
                <div className="p-3 bg-black/40 rounded-2xl border border-white/5">
                  <span className="text-[8px] font-black uppercase text-slate-500 block">Offline Store</span>
                  <span className="text-[10px] font-bold text-blue-400 font-mono">{selectedFeatureView.offlineStore}</span>
                </div>
                <div className="p-3 bg-black/40 rounded-2xl border border-white/5">
                  <span className="text-[8px] font-black uppercase text-slate-500 block">Stream Ingestion</span>
                  <span className="text-[10px] font-bold text-white font-mono truncate block">{selectedFeatureView.streamSource}</span>
                </div>
                <div className="p-3 bg-black/40 rounded-2xl border border-white/5">
                  <span className="text-[8px] font-black uppercase text-slate-500 block">PIT Correctness</span>
                  <span className="text-[10px] font-bold text-purple-400 font-mono">Zero-Leakage Guard</span>
                </div>
              </div>

              {/* Feature Columns Table */}
              <div className="space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center justify-between">
                  <span>Declared Features ({selectedFeatureView.features.length})</span>
                  <span className="text-[9px] font-mono text-slate-500">FIPS 140-2 Encrypted At-Rest</span>
                </h4>

                <div className="bg-black/40 rounded-2xl border border-white/5 overflow-hidden">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-white/10 bg-white/5 text-[9px] font-black uppercase text-slate-400">
                        <th className="p-3">Feature Name</th>
                        <th className="p-3">Type</th>
                        <th className="p-3">Freshness SLA</th>
                        <th className="p-3">Sample Live Value</th>
                        <th className="p-3">Encryption</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 font-mono text-[10px]">
                      {selectedFeatureView.features.map(f => (
                        <tr key={f.name} className="hover:bg-white/5 transition-colors">
                          <td className="p-3">
                            <div className="text-white font-bold">{f.name}</div>
                            <div className="text-[8px] font-sans text-slate-500">{f.description}</div>
                          </td>
                          <td className="p-3">
                            <span className="px-2 py-0.5 rounded bg-white/5 text-amber-300 text-[8px] font-black">
                              {f.type}
                            </span>
                          </td>
                          <td className="p-3 text-slate-300">
                            {f.freshnessSlaMinutes === 0 ? 'Real-Time' : `< ${f.freshnessSlaMinutes}m`}
                          </td>
                          <td className="p-3 text-emerald-400 font-bold">
                            {String(f.sampleValue || 'N/A')}
                          </td>
                          <td className="p-3">
                            {f.encrypted ? (
                              <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[8px] font-black flex items-center gap-1 w-fit">
                                <Lock className="w-2.5 h-2.5" /> AES-256
                              </span>
                            ) : (
                              <span className="text-slate-600 text-[8px]">Standard</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Data Quality & Validation Rules (Great Expectations) */}
              <div className="space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                  <FileCheck className="w-4 h-4 text-emerald-400" /> Pipeline Assertions & Validation Rules
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {selectedFeatureView.validationRules.map(r => (
                    <div key={r.ruleId} className="p-3 bg-black/40 rounded-xl border border-white/5 flex items-center justify-between">
                      <div>
                        <div className="text-[10px] font-bold text-white font-mono">{r.name}</div>
                        <div className="text-[8px] text-slate-500 font-sans">{r.details}</div>
                      </div>
                      <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[8px] font-black uppercase flex items-center gap-1">
                        <CheckCircle2 className="w-2.5 h-2.5" /> {r.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PIPELINE LINEAGE & ARCHITECTURE FLOW */}
      {activeTab === 'lineage' && (
        <div className="space-y-6">
          <div className="bg-white/5 border border-white/10 rounded-3xl p-8 space-y-8">
            <div>
              <h3 className="text-lg font-black text-white uppercase tracking-tight flex items-center gap-2">
                <Workflow className="w-5 h-5 text-emerald-400" /> Unified Feast & Tecton Data Pipeline Topology
              </h3>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-1">
                Real-time cryptographic pipeline flow from raw telemetry to low-latency online inference
              </p>
            </div>

            {/* Pipeline Visual Flow Nodes */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-4 relative">
              {/* Stage 1: Ingestion Sources */}
              <div className="p-5 rounded-2xl bg-black/50 border border-white/10 space-y-3 relative group hover:border-emerald-500/40 transition-all">
                <div className="flex items-center justify-between text-[9px] font-black uppercase text-slate-500">
                  <span>Stage 1</span>
                  <Radio className="w-3.5 h-3.5 text-blue-400 animate-pulse" />
                </div>
                <div className="text-sm font-black text-white uppercase">Raw Telemetry Ingress</div>
                <div className="text-[10px] text-slate-400 space-y-1 font-mono">
                  <div>• Kafka Streams (v2)</div>
                  <div>• Pub/Sub Event Topics</div>
                  <div>• Delta Lake / Parquet</div>
                </div>
                <div className="pt-2 border-t border-white/5 text-[8px] text-blue-400 font-black uppercase">
                  34.2k events/sec
                </div>
              </div>

              {/* Stage 2: Security & Schema Guard */}
              <div className="p-5 rounded-2xl bg-black/50 border border-emerald-500/30 space-y-3 relative group hover:border-emerald-500/60 transition-all shadow-lg shadow-emerald-500/5">
                <div className="flex items-center justify-between text-[9px] font-black uppercase text-slate-500">
                  <span>Stage 2</span>
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                </div>
                <div className="text-sm font-black text-white uppercase">Security Ingestion Guard</div>
                <div className="text-[10px] text-slate-400 space-y-1 font-mono">
                  <div>• 6-Sigma Anti-Poisoning</div>
                  <div>• Schema Type Contract</div>
                  <div>• HMAC Signature Check</div>
                </div>
                <div className="pt-2 border-t border-white/5 text-[8px] text-emerald-400 font-black uppercase">
                  14 Poisonings Blocked
                </div>
              </div>

              {/* Stage 3: Tecton Transformations */}
              <div className="p-5 rounded-2xl bg-black/50 border border-blue-500/30 space-y-3 relative group hover:border-blue-500/60 transition-all shadow-lg shadow-blue-500/5">
                <div className="flex items-center justify-between text-[9px] font-black uppercase text-slate-500">
                  <span>Stage 3</span>
                  <Zap className="w-3.5 h-3.5 text-blue-400" />
                </div>
                <div className="text-sm font-black text-white uppercase">Tecton Stream Engine</div>
                <div className="text-[10px] text-slate-400 space-y-1 font-mono">
                  <div>• Sliding Window Velocity</div>
                  <div>• Geo-Speed Calculation</div>
                  <div>• Great Expectations SLA</div>
                </div>
                <div className="pt-2 border-t border-white/5 text-[8px] text-blue-400 font-black uppercase">
                  Lag: 0.12s (&lt; 500ms SLA)
                </div>
              </div>

              {/* Stage 4: Feast Dual Feature Store */}
              <div className="p-5 rounded-2xl bg-black/50 border border-purple-500/30 space-y-3 relative group hover:border-purple-500/60 transition-all shadow-lg shadow-purple-500/5">
                <div className="flex items-center justify-between text-[9px] font-black uppercase text-slate-500">
                  <span>Stage 4</span>
                  <Database className="w-3.5 h-3.5 text-purple-400" />
                </div>
                <div className="text-sm font-black text-white uppercase">Feast Dual Store</div>
                <div className="text-[10px] text-slate-400 space-y-1 font-mono">
                  <div>• Online: Redis (AES-256)</div>
                  <div>• Offline: Parquet/Snowflake</div>
                  <div>• PIT Time-Travel Fencing</div>
                </div>
                <div className="pt-2 border-t border-white/5 text-[8px] text-purple-400 font-black uppercase">
                  P99 Latency: 1.85ms
                </div>
              </div>

              {/* Stage 5: Live Model Inference */}
              <div className="p-5 rounded-2xl bg-black/50 border border-amber-500/30 space-y-3 relative group hover:border-amber-500/60 transition-all shadow-lg shadow-amber-500/5">
                <div className="flex items-center justify-between text-[9px] font-black uppercase text-slate-500">
                  <span>Stage 5</span>
                  <Cpu className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <div className="text-sm font-black text-white uppercase">AI & Fraud Inference</div>
                <div className="text-[10px] text-slate-400 space-y-1 font-mono">
                  <div>• Gemini Flash Reasoning</div>
                  <div>• Real-Time Threat Scorer</div>
                  <div>• n8n Automated Interdict</div>
                </div>
                <div className="pt-2 border-t border-white/5 text-[8px] text-amber-400 font-black uppercase">
                  Real-Time Decisioning
                </div>
              </div>
            </div>

            {/* Lineage Details Section */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
              <div className="p-5 bg-black/40 rounded-2xl border border-white/5 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4" /> Point-In-Time Correctness Guarantee
                </h4>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Both training datasets and real-time production inference are synchronized using strict event-time join predicates (<span className="font-mono text-white">as_of_timestamp</span>). This completely prevents data leakage where future labels or subsequent transactions corrupt model training.
                </p>
              </div>

              <div className="p-5 bg-black/40 rounded-2xl border border-white/5 space-y-3">
                <h4 className="text-xs font-black uppercase tracking-wider text-blue-400 flex items-center gap-2">
                  <Lock className="w-4 h-4" /> Hardware Security & CMEK Encryption
                </h4>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Feature values cached in Redis Cluster and Bigtable are encrypted at rest using Customer-Managed Encryption Keys (<span className="font-mono text-white">AES-256</span>) through Google Cloud KMS. PII attributes such as card PAN hashes and customer identifiers are shielded.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PIPELINE SECURITY POLICIES */}
      {activeTab === 'policies' && (
        <div className="space-y-4">
          <div className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-6">
            <div>
              <h3 className="text-lg font-black text-white uppercase tracking-tight flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-purple-400" /> Active Data Pipeline Protection Policies
              </h3>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-1">
                Guardrails preventing data poisoning, schema drifts, pipeline latency SLA breaches, and data leakage
              </p>
            </div>

            <div className="space-y-3">
              {policies.map(p => (
                <div
                  key={p.id}
                  className="p-4 rounded-2xl bg-black/40 border border-white/5 hover:border-white/10 transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1 max-w-2xl">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-black text-white">{p.name}</span>
                      <span className="px-2 py-0.5 rounded bg-white/5 text-purple-300 font-mono text-[8px] font-black">
                        {p.ruleCode}
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400">{p.description}</p>
                    <div className="flex items-center gap-3 text-[9px] text-slate-500 font-mono pt-1">
                      <span>Category: <strong className="text-slate-300">{p.category}</strong></span>
                      <span>•</span>
                      <span>Enforcement: <strong className="text-emerald-400">{p.action}</strong></span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 shrink-0">
                    <div className="text-right">
                      <div className="text-xs font-black text-white font-mono">{p.triggerCount}</div>
                      <div className="text-[8px] text-slate-500 uppercase font-black">Triggers</div>
                    </div>

                    <button
                      onClick={() => handleTogglePolicy(p.id)}
                      className={`w-12 h-6 rounded-full p-1 transition-colors relative ${
                        p.enabled ? 'bg-emerald-500' : 'bg-slate-800'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full bg-white transition-transform ${
                          p.enabled ? 'translate-x-6' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ATTACK SIMULATOR */}
      {activeTab === 'simulator' && (
        <div className="grid grid-cols-12 gap-6">
          {/* Simulator Controls */}
          <div className="col-span-12 lg:col-span-5 space-y-4">
            <div className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-4">
              <div>
                <h3 className="text-sm font-black text-white uppercase tracking-tight flex items-center gap-2">
                  <Flame className="w-4 h-4 text-rose-400" /> Pipeline Attack Simulator
                </h3>
                <p className="text-[10px] text-slate-400 font-bold uppercase mt-1">
                  Test Feast & Tecton defense guardrails in real time
                </p>
              </div>

              <div className="space-y-3">
                <button
                  onClick={() => handleSimulateAttack('POISONING')}
                  disabled={isSimulatingAttack}
                  className="w-full p-3.5 bg-black/40 hover:bg-rose-500/10 border border-white/5 hover:border-rose-500/30 rounded-2xl text-left transition-all group disabled:opacity-50"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-black text-white group-hover:text-rose-400 transition-colors">
                      1. Adversarial Data Poisoning Attack
                    </span>
                    <Flame className="w-3.5 h-3.5 text-rose-400" />
                  </div>
                  <p className="text-[9px] text-slate-400 leading-relaxed">
                    Injects 2,500 synthetic velocity spikes into Kafka stream to test the 6-sigma Feast assertion filter.
                  </p>
                </button>

                <button
                  onClick={() => handleSimulateAttack('TIME_TRAVEL')}
                  disabled={isSimulatingAttack}
                  className="w-full p-3.5 bg-black/40 hover:bg-purple-500/10 border border-white/5 hover:border-purple-500/30 rounded-2xl text-left transition-all group disabled:opacity-50"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-black text-white group-hover:text-purple-400 transition-colors">
                      2. Time-Travel Label Leakage Attack
                    </span>
                    <Clock className="w-3.5 h-3.5 text-purple-400" />
                  </div>
                  <p className="text-[9px] text-slate-400 leading-relaxed">
                    Attempts to leak future chargeback events into historical training vectors to test Tecton PIT fencing.
                  </p>
                </button>

                <button
                  onClick={() => handleSimulateAttack('SLA_LAG')}
                  disabled={isSimulatingAttack}
                  className="w-full p-3.5 bg-black/40 hover:bg-amber-500/10 border border-white/5 hover:border-amber-500/30 rounded-2xl text-left transition-all group disabled:opacity-50"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-black text-white group-hover:text-amber-400 transition-colors">
                      3. Stream Consumer Lag & SLA Breach
                    </span>
                    <Activity className="w-3.5 h-3.5 text-amber-400" />
                  </div>
                  <p className="text-[9px] text-slate-400 leading-relaxed">
                    Injects partition delay (3.42s) to verify Tecton SLA circuit breaker and fallback default mechanism.
                  </p>
                </button>

                <button
                  onClick={() => handleSimulateAttack('SCHEMA_MUTATION')}
                  disabled={isSimulatingAttack}
                  className="w-full p-3.5 bg-black/40 hover:bg-blue-500/10 border border-white/5 hover:border-blue-500/30 rounded-2xl text-left transition-all group disabled:opacity-50"
                >
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-black text-white group-hover:text-blue-400 transition-colors">
                      4. Schema Type Mutation Injection
                    </span>
                    <Binary className="w-3.5 h-3.5 text-blue-400" />
                  </div>
                  <p className="text-[9px] text-slate-400 leading-relaxed">
                    Sends corrupted string payload into float feature field to test strict Feast schema enforcement.
                  </p>
                </button>
              </div>
            </div>
          </div>

          {/* Simulator Execution Terminal */}
          <div className="col-span-12 lg:col-span-7 space-y-4">
            <div className="bg-black/60 border border-white/10 rounded-3xl p-6 font-mono space-y-4 h-[420px] flex flex-col">
              <div className="flex items-center justify-between border-b border-white/10 pb-3 text-xs text-slate-400">
                <div className="flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-emerald-400" />
                  <span>Pipeline Defense Execution Console</span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] text-emerald-400">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" /> Live Guard Active
                </div>
              </div>

              <div className="flex-grow overflow-y-auto custom-scrollbar space-y-2 text-[11px] text-slate-300">
                {simulationLog.length === 0 ? (
                  <div className="text-slate-600 text-center py-24">
                    &gt; Select an attack scenario on the left to test pipeline interdiction defenses...
                  </div>
                ) : (
                  simulationLog.map((log, i) => (
                    <div key={i} className="animate-in fade-in slide-in-from-left-1 duration-200">
                      {log}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: FEATURE VECTOR INSPECTOR */}
      {activeTab === 'inspector' && (
        <div className="grid grid-cols-12 gap-6">
          {/* Left: Transaction Selector */}
          <div className="col-span-12 lg:col-span-5 space-y-4">
            <div className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-4">
              <h3 className="text-sm font-black text-white uppercase tracking-tight flex items-center gap-2">
                <Search className="w-4 h-4 text-emerald-400" /> Select Target for Feature Vector Extraction
              </h3>
              
              <div className="space-y-2 max-h-[360px] overflow-y-auto custom-scrollbar">
                {transactions.slice(0, 10).map(tx => (
                  <div
                    key={tx.id}
                    onClick={() => setSelectedTxForFeatureInspect(tx)}
                    className={`p-3 rounded-xl border transition-all cursor-pointer ${
                      selectedTxForFeatureInspect?.id === tx.id
                        ? 'bg-emerald-500/10 border-emerald-500/40'
                        : 'bg-black/40 border-white/5 hover:border-white/20'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold text-white">
                      <span>{tx.merchant}</span>
                      <span className="font-mono text-emerald-400">${tx.amount}</span>
                    </div>
                    <div className="text-[9px] text-slate-400 font-mono flex items-center justify-between mt-1">
                      <span>ID: {tx.id}</span>
                      <span>User: {tx.userId}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Extracted Live Feature Vector */}
          <div className="col-span-12 lg:col-span-7 space-y-4">
            {extractedFeatures && (
              <div className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-4">
                <div className="flex items-center justify-between border-b border-white/10 pb-3">
                  <div>
                    <h3 className="text-sm font-black text-white uppercase tracking-tight">
                      Online Feature Vector (Point-in-Time Correct)
                    </h3>
                    <div className="text-[9px] text-slate-400 font-mono mt-0.5">
                      Entity: <strong className="text-white">{extractedFeatures.entity}</strong> • Source: {extractedFeatures.source}
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[9px] font-black uppercase">
                    P99 Latency: {extractedFeatures.latencyMs}ms
                  </span>
                </div>

                <div className="bg-black/50 rounded-2xl border border-white/5 p-4 font-mono text-xs space-y-2">
                  <div className="text-[9px] text-slate-500 uppercase font-black border-b border-white/5 pb-1">
                    Redis Cluster / Bigtable Cached Attributes:
                  </div>
                  {Object.entries(extractedFeatures.features).map(([k, v]) => (
                    <div key={k} className="flex items-center justify-between py-1 border-b border-white/5 text-[10px]">
                      <span className="text-slate-300 font-bold">{k}</span>
                      <span className="text-emerald-400 font-bold">{String(v)}</span>
                    </div>
                  ))}
                </div>

                <div className="flex items-center justify-between text-[9px] text-slate-400 border-t border-white/5 pt-2">
                  <span className="flex items-center gap-1 text-emerald-400">
                    <CheckCircle2 className="w-3 h-3" /> FIPS 140-2 CMEK Key Validated
                  </span>
                  <span className="flex items-center gap-1 text-purple-400">
                    <Clock className="w-3 h-3" /> Zero-Leakage Timestamp Barrier Verified
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: AUDIT LOGS */}
      {activeTab === 'events' && (
        <div className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-white/10 pb-4">
            <div>
              <h3 className="text-lg font-black text-white uppercase tracking-tight flex items-center gap-2">
                <Terminal className="w-5 h-5 text-emerald-400" /> Pipeline & Feature Store Security Audit Trail
              </h3>
              <p className="text-xs text-slate-400 font-bold uppercase tracking-wider mt-1">
                Immutable event stream of Feast materializations, Tecton transformations, and blocked pipeline attacks
              </p>
            </div>
            <span className="text-[10px] font-black uppercase text-slate-500 font-mono">
              {events.length} Recorded Events
            </span>
          </div>

          <div className="space-y-3">
            {events.map(evt => (
              <div
                key={evt.id}
                className="p-4 rounded-2xl bg-black/40 border border-white/5 hover:border-white/10 transition-all flex items-start justify-between gap-4"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[8px] font-black uppercase ${
                      evt.severity === 'CRITICAL' ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                      evt.severity === 'WARNING' ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                      'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    }`}>
                      {evt.severity}
                    </span>
                    <span className="text-xs font-black text-white font-mono">{evt.eventType}</span>
                    <span className="text-[9px] text-slate-500 font-mono">({evt.pipelineTool})</span>
                  </div>
                  <div className="text-[11px] text-slate-300 font-sans">{evt.details}</div>
                  <div className="text-[9px] text-emerald-400 font-mono">
                    Mitigation: {evt.mitigation}
                  </div>
                </div>

                <div className="text-right text-[9px] font-mono text-slate-500 shrink-0">
                  <div>{new Date(evt.timestamp).toLocaleTimeString()}</div>
                  <div className="text-slate-600">{new Date(evt.timestamp).toLocaleDateString()}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 0: ACCELERATED MODEL EXECUTION & SERVING */}
      {activeTab === 'serving' && (
        <ModelServingAcceleratorView
          transactions={transactions}
          onAddLog={onAddLog}
          onAddSecurityLog={onAddSecurityLog}
        />
      )}

      {/* TAB: INDEXING & PIPELINE OPTIMIZATION */}
      {activeTab === 'indexing' && (
        <IndexingOptimizationPanel
          transactions={transactions}
          onAddLog={onAddLog}
          onAddSecurityLog={onAddSecurityLog}
        />
      )}
    </div>
  );
};
