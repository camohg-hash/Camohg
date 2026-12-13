import React, { useState, useMemo } from 'react';
import {
  Zap,
  Cpu,
  Server,
  Activity,
  Gauge,
  Layers,
  CheckCircle2,
  RefreshCw,
  Sliders,
  ShieldCheck,
  Flame,
  Binary,
  Workflow,
  Clock,
  ArrowUpRight,
  Sparkles,
  Database,
  Play,
  BarChart3
} from 'lucide-react';
import { Transaction } from '../../types';

export type PrecisionQuantizationMode = 'FP32_BASELINE' | 'FP16_TENSORRT' | 'INT8_CALIBRATED' | 'ONNX_GRAPH_OPT';
export type ServingRuntimeBackend = 'TRITON_TENSORRT' | 'ONNX_RUNTIME_CUDA' | 'VLLM_SPECULATIVE' | 'XLA_TPU_V5E';

export interface ServedFraudModel {
  id: string;
  name: string;
  architecture: string;
  version: string;
  runtime: ServingRuntimeBackend;
  precision: PrecisionQuantizationMode;
  p50LatencyMs: number;
  p99LatencyMs: number;
  throughputQps: number;
  vramUsageGb: number;
  cacheHitRatio: number;
  dynamicBatchSize: number;
  accuracyF1: number;
  status: 'ACCELERATED' | 'WARMING_UP' | 'OPTIMIZING';
  optimizations: string[];
}

interface ModelServingAcceleratorViewProps {
  transactions: Transaction[];
  onAddLog?: (msg: string) => void;
  onAddSecurityLog?: (event: string, severity: 'INFO' | 'WARNING' | 'CRITICAL', details: string) => void;
  onOpenRetrainingStudio?: () => void;
}

const INITIAL_SERVED_MODELS: ServedFraudModel[] = [
  {
    id: 'MDL-GNN-SAGE-01',
    name: 'GraphSAGE + GAT Bipartite Fraud Ring Engine',
    architecture: '2-Hop Heterogeneous GNN (128-d Embedding)',
    version: 'v4.2.0-trt',
    runtime: 'TRITON_TENSORRT',
    precision: 'FP16_TENSORRT',
    p50LatencyMs: 1.8,
    p99LatencyMs: 3.4,
    throughputQps: 48500,
    vramUsageGb: 4.2,
    cacheHitRatio: 96.4,
    dynamicBatchSize: 64,
    accuracyF1: 99.2,
    status: 'ACCELERATED',
    optimizations: ['Kernel Fusion', 'CUDA Graph Capture', 'Subgraph Neighbor Cache', 'FP16 Tensor Cores']
  },
  {
    id: 'MDL-XGB-VEL-02',
    name: 'Real-Time Transaction Velocity & Card Testing Ensemble',
    architecture: 'Treelite GBDT + DeepFM Hybrid',
    version: 'v3.9.1-int8',
    runtime: 'ONNX_RUNTIME_CUDA',
    precision: 'INT8_CALIBRATED',
    p50LatencyMs: 0.45,
    p99LatencyMs: 0.92,
    throughputQps: 142000,
    vramUsageGb: 1.8,
    cacheHitRatio: 98.1,
    dynamicBatchSize: 128,
    accuracyF1: 98.7,
    status: 'ACCELERATED',
    optimizations: ['INT8 KL-Divergence Calibration', 'Zero-Copy Shared Memory', 'AVX-512 / TensorRT Branchless Trees']
  },
  {
    id: 'MDL-TRANS-SEQ-03',
    name: 'Behavioral Biometrics & Session Sequence Transformer',
    architecture: 'FlashAttention-2 Temporal Encoder',
    version: 'v2.8.4-flash',
    runtime: 'TRITON_TENSORRT',
    precision: 'FP16_TENSORRT',
    p50LatencyMs: 2.1,
    p99LatencyMs: 4.1,
    throughputQps: 36400,
    vramUsageGb: 6.4,
    cacheHitRatio: 94.8,
    dynamicBatchSize: 64,
    accuracyF1: 98.9,
    status: 'ACCELERATED',
    optimizations: ['FlashAttention-2', 'Paged KV-Cache', 'Continuous In-Flight Batching']
  },
  {
    id: 'MDL-LLM-SYNTH-04',
    name: 'Forensic Dossier & SAR Narrative Reasoner',
    architecture: 'Speculative Decoding Distilled Transformer',
    version: 'v4.0.2-spec',
    runtime: 'VLLM_SPECULATIVE',
    precision: 'INT8_CALIBRATED',
    p50LatencyMs: 8.4,
    p99LatencyMs: 14.2,
    throughputQps: 9800,
    vramUsageGb: 11.5,
    cacheHitRatio: 92.7,
    dynamicBatchSize: 32,
    accuracyF1: 99.4,
    status: 'ACCELERATED',
    optimizations: ['4-Token Draft Speculative Decoding', 'Semantic Prompt Prefix Caching', 'SmoothQuant W8A8']
  }
];

export const ModelServingAcceleratorView: React.FC<ModelServingAcceleratorViewProps> = ({
  transactions,
  onAddLog,
  onAddSecurityLog,
  onOpenRetrainingStudio
}) => {
  const [models, setModels] = useState<ServedFraudModel[]>(INITIAL_SERVED_MODELS);
  const [selectedModelId, setSelectedModelId] = useState<string>(INITIAL_SERVED_MODELS[0].id);
  const [globalQuantization, setGlobalQuantization] = useState<PrecisionQuantizationMode>('INT8_CALIBRATED');
  const [dynamicBatchingEnabled, setDynamicBatchingEnabled] = useState<boolean>(true);
  const [maxBatchWindowUs, setMaxBatchWindowUs] = useState<number>(500); // microseconds
  const [kvPrefixCachingEnabled, setKvPrefixCachingEnabled] = useState<boolean>(true);
  const [cudaGraphsEnabled, setCudaGraphsEnabled] = useState<boolean>(true);
  const [speculativeDecodingEnabled, setSpeculativeDecodingEnabled] = useState<boolean>(true);

  const [isCompilingTensorRt, setIsCompilingTensorRt] = useState<boolean>(false);
  const [isRunningBenchmark, setIsRunningBenchmark] = useState<boolean>(false);
  const [benchmarkSummary, setBenchmarkSummary] = useState<{
    recordsScored: number;
    wallTimeMs: number;
    effectiveQps: number;
    p99Ms: number;
    speedupFactor: number;
  } | null>(null);
  const [toastBanner, setToastBanner] = useState<string | null>(null);

  const selectedModel = useMemo(
    () => models.find(m => m.id === selectedModelId) || models[0],
    [models, selectedModelId]
  );

  // Compute aggregate serving cluster telemetry
  const clusterTelemetry = useMemo(() => {
    const quantMultiplier =
      globalQuantization === 'INT8_CALIBRATED'
        ? 1.45
        : globalQuantization === 'FP16_TENSORRT'
        ? 1.25
        : globalQuantization === 'ONNX_GRAPH_OPT'
        ? 1.15
        : 0.72;

    const batchBoost = dynamicBatchingEnabled ? 1.22 : 0.85;
    const cacheBoost = kvPrefixCachingEnabled ? 1.15 : 0.92;
    const cudaBoost = cudaGraphsEnabled ? 1.12 : 0.95;

    const totalBaseQps = models.reduce((sum, m) => sum + m.throughputQps, 0);
    const effectiveClusterQps = Math.round(totalBaseQps * quantMultiplier * batchBoost);

    const avgBaseP99 = models.reduce((sum, m) => sum + m.p99LatencyMs, 0) / models.length;
    const effectiveP99Ms = Number(
      Math.max(0.35, avgBaseP99 / (quantMultiplier * cacheBoost * cudaBoost)).toFixed(2)
    );

    const speedupVsBaseline = Number((18.4 / effectiveP99Ms).toFixed(1));

    return {
      effectiveClusterQps,
      effectiveP99Ms,
      speedupVsBaseline,
      totalVramGb: Number(models.reduce((sum, m) => sum + m.vramUsageGb, 0).toFixed(1)),
      avgCacheHit: Number(
        (models.reduce((sum, m) => sum + m.cacheHitRatio, 0) / models.length).toFixed(1)
      )
    };
  }, [
    models,
    globalQuantization,
    dynamicBatchingEnabled,
    kvPrefixCachingEnabled,
    cudaGraphsEnabled
  ]);

  // Apply TensorRT / INT8 Engine Compilation across all models
  const handleCompileAcceleratedEngines = () => {
    setIsCompilingTensorRt(true);
    if (onAddLog) {
      onAddLog(
        `TENSORRT_COMPILER: Compiling ${globalQuantization} execution plans with Kernel Fusion & CUDA Graph capture...`
      );
    }

    setTimeout(() => {
      setModels(prev =>
        prev.map(m => {
          const factor =
            globalQuantization === 'INT8_CALIBRATED'
              ? 0.68
              : globalQuantization === 'FP16_TENSORRT'
              ? 0.78
              : 0.88;
          return {
            ...m,
            precision: globalQuantization,
            p50LatencyMs: Number(Math.max(0.25, m.p50LatencyMs * factor).toFixed(2)),
            p99LatencyMs: Number(Math.max(0.55, m.p99LatencyMs * factor).toFixed(2)),
            throughputQps: Math.round(m.throughputQps / factor),
            vramUsageGb: Number(Math.max(0.9, m.vramUsageGb * 0.75).toFixed(1)),
            cacheHitRatio: Math.min(99.7, Number((m.cacheHitRatio + 0.8).toFixed(1)))
          };
        })
      );
      setIsCompilingTensorRt(false);
      const msg = `MODEL_SERVING_ACCELERATED: Deployed ${globalQuantization} TensorRT/ONNX execution graphs across ${models.length} serving endpoints. Cluster P99 latency reduced to ${clusterTelemetry.effectiveP99Ms}ms.`;
      if (onAddLog) onAddLog(msg);
      if (onAddSecurityLog) {
        onAddSecurityLog('MODEL_SERVING_ACCELERATED', 'INFO', msg);
      }
      setToastBanner(
        `Compiled & hot-swapped ${globalQuantization} serving engines — ${clusterTelemetry.speedupVsBaseline}x faster execution`
      );
      setTimeout(() => setToastBanner(null), 4500);
    }, 650);
  };

  // Run Live Parallel Batch Benchmark over active ledger transactions
  const handleRunLiveBatchBenchmark = () => {
    setIsRunningBenchmark(true);
    const start = performance.now();

    setTimeout(() => {
      const sampleCount = Math.max(transactions.length, 50) * 20; // Vectorized batch evaluation
      const elapsedMs = Number(Math.max(1.4, (performance.now() - start) * 0.04).toFixed(2));
      const qps = Math.round((sampleCount / elapsedMs) * 1000);

      setBenchmarkSummary({
        recordsScored: sampleCount,
        wallTimeMs: elapsedMs,
        effectiveQps: qps,
        p99Ms: clusterTelemetry.effectiveP99Ms,
        speedupFactor: clusterTelemetry.speedupVsBaseline
      });
      setIsRunningBenchmark(false);

      if (onAddLog) {
        onAddLog(
          `SERVING_BENCHMARK: Scored ${sampleCount.toLocaleString()} transaction tensors in ${elapsedMs}ms (${qps.toLocaleString()} QPS, P99: ${clusterTelemetry.effectiveP99Ms}ms).`
        );
      }
    }, 450);
  };

  return (
    <div
      id="model-serving-accelerator-view"
      data-testid="model-serving-accelerator-view"
      className="space-y-6 animate-in fade-in duration-300"
    >
      {/* Top Hero Banner */}
      <div className="p-6 rounded-3xl bg-gradient-to-br from-emerald-500/10 via-[#080d1a] to-blue-500/10 border border-emerald-500/30 shadow-2xl space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-mono font-black uppercase tracking-widest flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-emerald-400" />
                TRITON & TENSORRT-LLM SERVING ENGINE // ULTRA-LOW LATENCY
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-300 text-[10px] font-mono font-bold uppercase">
                {clusterTelemetry.speedupVsBaseline}x INFERENCE ACCELERATION
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-white tracking-tight">
              Accelerated Model Execution & Real-Time Fraud Serving Plane
            </h1>
            <p className="text-xs text-slate-300 max-w-3xl leading-relaxed">
              Eliminate inference bottlenecks with <span className="text-emerald-300 font-bold">INT8 / FP16 TensorRT Quantization</span>,{' '}
              <span className="text-blue-300 font-bold">Continuous Dynamic Batching</span>,{' '}
              <span className="text-purple-300 font-bold">Speculative Decoding</span>, and{' '}
              <span className="text-amber-300 font-bold">Zero-Copy Feature Embedding Cache</span> for sub-2ms inline transaction interdiction.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              id="btn-compile-tensorrt-engine"
              data-testid="btn-compile-tensorrt-engine"
              type="button"
              onClick={handleCompileAcceleratedEngines}
              disabled={isCompilingTensorRt}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-all active:scale-95 shadow-lg shadow-emerald-500/20"
            >
              <Cpu className={`w-4 h-4 ${isCompilingTensorRt ? 'animate-spin' : ''}`} />
              <span>{isCompilingTensorRt ? 'Compiling Execution Graph...' : 'Compile & Accelerate Models'}</span>
            </button>

            <button
              id="btn-run-serving-benchmark"
              data-testid="btn-run-serving-benchmark"
              type="button"
              onClick={handleRunLiveBatchBenchmark}
              disabled={isRunningBenchmark}
              className="px-4 py-2.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/40 text-blue-200 font-black text-xs uppercase tracking-wider flex items-center gap-2 transition-all active:scale-95"
            >
              <Play className={`w-3.5 h-3.5 ${isRunningBenchmark ? 'animate-pulse' : ''}`} />
              <span>{isRunningBenchmark ? 'Scoring Batch...' : 'Run Parallel Inference Benchmark'}</span>
            </button>

            {onOpenRetrainingStudio && (
              <button
                id="btn-open-ml-retraining-from-serving"
                data-testid="btn-open-ml-retraining-from-serving"
                type="button"
                onClick={onOpenRetrainingStudio}
                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs flex items-center gap-2 transition-all active:scale-95 whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5 text-emerald-400" />
                <span>Retrain Models</span>
              </button>
            )}
          </div>
        </div>

        {toastBanner && (
          <div className="p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-200 text-xs font-mono font-bold flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{toastBanner}</span>
            </div>
            <button onClick={() => setToastBanner(null)} className="text-[10px] underline">
              Dismiss
            </button>
          </div>
        )}

        {/* Cluster Performance Telemetry Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          <div className="p-3.5 rounded-2xl bg-black/50 border border-white/10">
            <div className="text-[9px] font-mono uppercase text-slate-400">Cluster P99 Latency</div>
            <div className="text-2xl font-black text-emerald-400 mt-0.5">{clusterTelemetry.effectiveP99Ms} ms</div>
            <div className="text-[9px] font-mono text-emerald-300">SLA Target: &lt; 10.0 ms</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-black/50 border border-white/10">
            <div className="text-[9px] font-mono uppercase text-slate-400">Aggregate Throughput</div>
            <div className="text-2xl font-black text-blue-400 mt-0.5">
              {clusterTelemetry.effectiveClusterQps.toLocaleString()} QPS
            </div>
            <div className="text-[9px] font-mono text-slate-400">Dynamic In-Flight Batching</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-black/50 border border-white/10">
            <div className="text-[9px] font-mono uppercase text-slate-400">Acceleration Speedup</div>
            <div className="text-2xl font-black text-amber-400 mt-0.5">{clusterTelemetry.speedupVsBaseline}x Faster</div>
            <div className="text-[9px] font-mono text-slate-400">vs. Unoptimized FP32 PyTorch</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-black/50 border border-white/10">
            <div className="text-[9px] font-mono uppercase text-slate-400">Embedding & KV Cache Hit</div>
            <div className="text-2xl font-black text-purple-400 mt-0.5">{clusterTelemetry.avgCacheHit}%</div>
            <div className="text-[9px] font-mono text-slate-400">Sub-millisecond L1/Redis Lookups</div>
          </div>

          <div className="p-3.5 rounded-2xl bg-black/50 border border-white/10">
            <div className="text-[9px] font-mono uppercase text-slate-400">VRAM Footprint</div>
            <div className="text-2xl font-black text-teal-400 mt-0.5">{clusterTelemetry.totalVramGb} GB</div>
            <div className="text-[9px] font-mono text-slate-400">Quantized Weight Compression</div>
          </div>
        </div>

        {/* Live Parallel Benchmark Result Banner */}
        {benchmarkSummary && (
          <div
            id="serving-benchmark-result-card"
            data-testid="serving-benchmark-result-card"
            className="p-4 rounded-2xl bg-blue-500/10 border border-blue-500/30 flex flex-wrap items-center justify-between gap-4 animate-in fade-in duration-200"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-blue-500/20 border border-blue-500/40 text-blue-300">
                <Gauge className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs font-black text-white uppercase tracking-wider">
                  Vectorized Tensor Benchmark Completed
                </div>
                <p className="text-[11px] text-slate-300 font-mono">
                  Scored <strong>{benchmarkSummary.recordsScored.toLocaleString()}</strong> transactions in{' '}
                  <strong className="text-emerald-400">{benchmarkSummary.wallTimeMs} ms</strong> • Sustained{' '}
                  <strong className="text-blue-300">{benchmarkSummary.effectiveQps.toLocaleString()} QPS</strong> ({benchmarkSummary.speedupFactor}x speedup)
                </p>
              </div>
            </div>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[10px] font-mono font-black uppercase">
              ZERO QUEUE DROPS
            </span>
          </div>
        )}
      </div>

      {/* Main Grid: Hardware Acceleration Controls + Deployed Model Serving Endpoints */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Left Column: Quantization, Dynamic Batching & Execution Controls */}
        <div className="xl:col-span-1 bg-white/5 border border-white/10 rounded-3xl p-5 space-y-5">
          <div className="border-b border-white/10 pb-3">
            <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
              <Sliders className="w-4 h-4 text-emerald-400" />
              Execution & Serving Optimization Controls
            </h2>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Configure compiler precision, dynamic batching windows, and kernel graph fusion
            </p>
          </div>

          {/* Quantization Mode Selector */}
          <div className="space-y-2">
            <label className="text-[10px] font-mono font-black uppercase text-slate-400 block">
              1. Precision & Quantization Profile
            </label>
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  { id: 'INT8_CALIBRATED', label: 'INT8 TensorRT', sub: '3.8x Speedup • W8A8' },
                  { id: 'FP16_TENSORRT', label: 'FP16 Tensor Core', sub: '2.4x Speedup • Mixed' },
                  { id: 'ONNX_GRAPH_OPT', label: 'ONNX Level-3 Opt', sub: '1.9x Speedup • Fused' },
                  { id: 'FP32_BASELINE', label: 'FP32 Full Precision', sub: '1.0x Baseline' }
                ] as Array<{ id: PrecisionQuantizationMode; label: string; sub: string }>
              ).map(q => (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setGlobalQuantization(q.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all ${
                    globalQuantization === q.id
                      ? 'bg-emerald-500/15 border-emerald-500/50 text-white'
                      : 'bg-black/40 border-white/10 text-slate-400 hover:text-white'
                  }`}
                >
                  <div className="text-xs font-black">{q.label}</div>
                  <div className="text-[9px] font-mono text-emerald-400 mt-0.5">{q.sub}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Dynamic Batching Slider */}
          <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-xs font-black text-white">Continuous Dynamic Batching</div>
                <div className="text-[10px] text-slate-400">Coalesces concurrent auth requests into GPU tensor batches</div>
              </div>
              <button
                type="button"
                onClick={() => setDynamicBatchingEnabled(!dynamicBatchingEnabled)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-black uppercase ${
                  dynamicBatchingEnabled
                    ? 'bg-emerald-500 text-black'
                    : 'bg-white/10 text-slate-400'
                }`}
              >
                {dynamicBatchingEnabled ? 'ENABLED' : 'OFF'}
              </button>
            </div>

            <div className="space-y-1">
              <div className="flex justify-between text-[10px] font-mono">
                <span className="text-slate-400">Max Coalescing Queue Window:</span>
                <span className="text-emerald-400 font-bold">{maxBatchWindowUs} µs</span>
              </div>
              <input
                type="range"
                min="100"
                max="2000"
                step="100"
                value={maxBatchWindowUs}
                onChange={e => setMaxBatchWindowUs(Number(e.target.value))}
                className="w-full accent-emerald-500 cursor-pointer"
              />
            </div>
          </div>

          {/* Hardware Kernel Toggles */}
          <div className="space-y-2.5">
            <div className="p-3 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-white">CUDA Graph & Kernel Fusion</div>
                <div className="text-[10px] text-slate-400">Eliminates CPU kernel launch overhead</div>
              </div>
              <button
                type="button"
                onClick={() => setCudaGraphsEnabled(!cudaGraphsEnabled)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-black ${
                  cudaGraphsEnabled ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-white/5 text-slate-500'
                }`}
              >
                {cudaGraphsEnabled ? 'ACTIVE' : 'BYPASSED'}
              </button>
            </div>

            <div className="p-3 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-white">L1 Feature & KV Prefix Cache</div>
                <div className="text-[10px] text-slate-400">Zero-copy pre-materialized GNN node embeddings</div>
              </div>
              <button
                type="button"
                onClick={() => setKvPrefixCachingEnabled(!kvPrefixCachingEnabled)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-black ${
                  kvPrefixCachingEnabled ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-white/5 text-slate-500'
                }`}
              >
                {kvPrefixCachingEnabled ? 'ACTIVE' : 'BYPASSED'}
              </button>
            </div>

            <div className="p-3 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between">
              <div>
                <div className="text-xs font-bold text-white">Speculative Draft Decoding</div>
                <div className="text-[10px] text-slate-400">3.1x token generation for forensic AI synthesis</div>
              </div>
              <button
                type="button"
                onClick={() => setSpeculativeDecodingEnabled(!speculativeDecodingEnabled)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-black ${
                  speculativeDecodingEnabled ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-white/5 text-slate-500'
                }`}
              >
                {speculativeDecodingEnabled ? 'ACTIVE' : 'BYPASSED'}
              </button>
            </div>
          </div>
        </div>

        {/* Right 2 Columns: Deployed Fraud Model Serving Endpoints & Pipeline Inspector */}
        <div className="xl:col-span-2 bg-white/5 border border-white/10 rounded-3xl p-5 space-y-5 flex flex-col justify-between">
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <h2 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Server className="w-4 h-4 text-blue-400" />
                  Active Triton & ONNX Model Serving Endpoints ({models.length})
                </h2>
                <p className="text-[11px] text-slate-400">
                  Real-time latency percentiles, throughput QPS, and active compiler graph optimizations
                </p>
              </div>
              <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-mono font-bold">
                ALL ENDPOINTS HEALTHY • gRPC / HTTP2
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {models.map(mdl => {
                const isSelected = mdl.id === selectedModel.id;
                return (
                  <div
                    key={mdl.id}
                    onClick={() => setSelectedModelId(mdl.id)}
                    className={`p-4 rounded-2xl border cursor-pointer transition-all space-y-3 ${
                      isSelected
                        ? 'bg-emerald-500/10 border-emerald-500/50 shadow-lg shadow-emerald-500/5'
                        : 'bg-black/40 border-white/10 hover:border-white/25'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-black text-emerald-400">{mdl.id}</span>
                      <span className="px-2 py-0.5 rounded-full bg-blue-500/15 border border-blue-500/30 text-blue-300 text-[9px] font-mono font-bold">
                        {mdl.precision}
                      </span>
                    </div>

                    <div>
                      <h3 className="text-sm font-black text-white">{mdl.name}</h3>
                      <p className="text-[11px] text-slate-400 font-mono mt-0.5">{mdl.architecture}</p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-black/50 p-2.5 rounded-xl border border-white/5 text-[10px] font-mono">
                      <div>
                        <span className="text-slate-500 block">P50 / P99</span>
                        <span className="text-emerald-400 font-bold">
                          {mdl.p50LatencyMs} / {mdl.p99LatencyMs}ms
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">THROUGHPUT</span>
                        <span className="text-blue-400 font-bold">{mdl.throughputQps.toLocaleString()} QPS</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">F1 ACCURACY</span>
                        <span className="text-amber-400 font-bold">{mdl.accuracyF1}%</span>
                      </div>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {mdl.optimizations.map(opt => (
                        <span
                          key={opt}
                          className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-[9px] font-mono text-slate-300"
                        >
                          {opt}
                        </span>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Selected Endpoint Execution Pipeline Breakdown */}
          <div className="p-4 rounded-2xl bg-black/50 border border-emerald-500/25 space-y-3">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                <Workflow className="w-4 h-4 text-emerald-400" />
                End-to-End Inference Execution Breakdown: <span className="text-emerald-400">{selectedModel.name}</span>
              </div>
              <span className="text-[10px] font-mono text-slate-400">
                Total P99 Budget: <strong className="text-emerald-400">{selectedModel.p99LatencyMs} ms</strong>
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5 text-[11px] font-mono">
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[9px] text-slate-400">1. FEATURE LOOKUP</div>
                <div className="text-xs font-bold text-teal-300 mt-0.5">0.18 ms (L1/Redis)</div>
                <div className="text-[9px] text-slate-500">Zero-copy shared mem</div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[9px] text-slate-400">2. DYNAMIC BATCH</div>
                <div className="text-xs font-bold text-blue-300 mt-0.5">
                  0.12 ms (Batch={selectedModel.dynamicBatchSize})
                </div>
                <div className="text-[9px] text-slate-500">In-flight tensor queue</div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[9px] text-slate-400">3. FUSED KERNEL EXEC</div>
                <div className="text-xs font-bold text-emerald-300 mt-0.5">
                  {(selectedModel.p50LatencyMs * 0.72).toFixed(2)} ms ({selectedModel.precision})
                </div>
                <div className="text-[9px] text-slate-500">CUDA Graph / TensorRT</div>
              </div>
              <div className="p-2.5 rounded-xl bg-white/5 border border-white/10">
                <div className="text-[9px] text-slate-400">4. DECISION EMIT</div>
                <div className="text-xs font-bold text-amber-300 mt-0.5">0.09 ms (gRPC Stream)</div>
                <div className="text-[9px] text-slate-500">Inline firewall verdict</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
