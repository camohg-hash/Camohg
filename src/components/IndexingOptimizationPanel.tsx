import React, { useMemo, useState } from "react";
import { Cpu, Database, Download, Gauge, Layers, Play, Zap } from "lucide-react";
import {
  generateFirestoreCompositeIndexesJson,
  runScaleBenchmark,
  type ScaleBenchmarkResult,
  type SiemSearchIndex,
} from "../lib/indexingPipelineEngine";

interface IndexingOptimizationPanelProps {
  siemIndex: SiemSearchIndex;
  ledgerIndexBuildMs: number;
}

export const IndexingOptimizationPanel: React.FC<IndexingOptimizationPanelProps> = ({
  siemIndex,
  ledgerIndexBuildMs,
}) => {
  const [selectedScale, setSelectedScale] = useState<2500 | 10000 | 25000>(10000);
  const [benchmark, setBenchmark] = useState<ScaleBenchmarkResult>(() => runScaleBenchmark(2500));
  const [showIndexesJson, setShowIndexesJson] = useState(false);

  const bloomStats = useMemo(() => siemIndex.bloom.getStats(), [siemIndex]);
  const compositeJson = useMemo(() => generateFirestoreCompositeIndexesJson(), []);

  const handleRunBenchmark = (size: 2500 | 10000 | 25000) => {
    setSelectedScale(size);
    const result = runScaleBenchmark(size);
    setBenchmark(result);
  };

  const handleDownloadIndexes = () => {
    const blob = new Blob([compositeJson], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "firestore.indexes.json";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 bg-slate-900/70 border border-white/10 rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
        <div>
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Gauge className="w-4 h-4 text-emerald-400" />
            Indexing & Pipeline Optimization Engine
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Inverted token/trigram postings, dual-hash Bloom pre-filtering, binary-searched numeric risk index, 8-shard partitioning, and LRU query caching.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowIndexesJson((s) => !s)}
            className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-200 text-xs font-semibold border border-white/10"
          >
            {showIndexesJson ? "Hide Composite Indexes" : "Inspect Firestore Indexes"}
          </button>
          <button
            type="button"
            onClick={handleDownloadIndexes}
            className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold border border-emerald-500/30 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" /> Export firestore.indexes.json
          </button>
        </div>
      </div>

      {/* Live Index Telemetry */}
      <div className="grid grid-cols-2 lg:grid-cols-6 gap-3">
        <div className="bg-slate-950/70 border border-white/5 rounded-lg p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Indexed Tokens</div>
          <div className="text-lg font-bold font-mono tabular-nums text-white mt-1">
            {siemIndex.tokenPostings.size.toLocaleString()}
          </div>
        </div>
        <div className="bg-slate-950/70 border border-white/5 rounded-lg p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Trigram Postings</div>
          <div className="text-lg font-bold font-mono tabular-nums text-cyan-400 mt-1">
            {siemIndex.trigramPostings.size.toLocaleString()}
          </div>
        </div>
        <div className="bg-slate-950/70 border border-white/5 rounded-lg p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Bloom Saturation</div>
          <div className="text-lg font-bold font-mono tabular-nums text-emerald-400 mt-1">
            {(bloomStats.fillRatio * 100).toFixed(1)}%
          </div>
        </div>
        <div className="bg-slate-950/70 border border-white/5 rounded-lg p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">LRU Cache Hit Rate</div>
          <div className="text-lg font-bold font-mono tabular-nums text-amber-400 mt-1">
            {siemIndex.cache.hitRate}%
          </div>
        </div>
        <div className="bg-slate-950/70 border border-white/5 rounded-lg p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">Hash Shards / Dedup</div>
          <div className="text-lg font-bold font-mono tabular-nums text-white mt-1">
            {siemIndex.partitions.size} / {siemIndex.dedupDropped}
          </div>
        </div>
        <div className="bg-slate-950/70 border border-white/5 rounded-lg p-3">
          <div className="text-[10px] uppercase tracking-wider text-slate-400">SIEM / Ledger Build</div>
          <div className="text-lg font-bold font-mono tabular-nums text-emerald-300 mt-1">
            {siemIndex.buildTimeMs}ms / {ledgerIndexBuildMs}ms
          </div>
        </div>
      </div>

      {/* Live Scale Benchmark */}
      <div className="bg-slate-950/70 border border-white/10 rounded-xl p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs font-bold text-white uppercase tracking-wider">
            <Zap className="w-4 h-4 text-amber-400" />
            Live Scale Benchmark (Linear Scan vs Inverted Index vs LRU Cache)
          </div>
          <div className="flex items-center gap-2">
            {([2500, 10000, 25000] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => handleRunBenchmark(sz)}
                className={`px-3 py-1 rounded-lg text-xs font-mono font-semibold transition-colors flex items-center gap-1 ${
                  selectedScale === sz
                    ? "bg-emerald-500 text-slate-950"
                    : "bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10"
                }`}
              >
                <Play className="w-3 h-3" /> {(sz / 1000).toFixed(sz === 2500 ? 1 : 0)}k Events
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
          <div className="bg-slate-900 border border-white/5 rounded-lg p-3">
            <div className="text-slate-400 text-[11px]">Linear Scan</div>
            <div className="text-base font-bold font-mono tabular-nums text-rose-400 mt-0.5">
              {benchmark.linearScanMs} ms
            </div>
          </div>
          <div className="bg-slate-900 border border-white/5 rounded-lg p-3">
            <div className="text-slate-400 text-[11px]">Indexed Cold Query</div>
            <div className="text-base font-bold font-mono tabular-nums text-emerald-400 mt-0.5">
              {benchmark.indexedQueryMs} ms
            </div>
          </div>
          <div className="bg-slate-900 border border-white/5 rounded-lg p-3">
            <div className="text-slate-400 text-[11px]">LRU Warm Cache</div>
            <div className="text-base font-bold font-mono tabular-nums text-cyan-400 mt-0.5">
              {benchmark.cachedQueryMs} ms
            </div>
          </div>
          <div className="bg-slate-900 border border-white/5 rounded-lg p-3">
            <div className="text-slate-400 text-[11px]">Speedup Factor</div>
            <div className="text-base font-bold font-mono tabular-nums text-amber-400 mt-0.5">
              {benchmark.speedupFactor}x faster
            </div>
          </div>
          <div className="bg-slate-900 border border-white/5 rounded-lg p-3">
            <div className="text-slate-400 text-[11px]">Corpus Pruned</div>
            <div className="text-base font-bold font-mono tabular-nums text-white mt-0.5">
              {benchmark.pruningRatio}% ({benchmark.matchedCount} hits)
            </div>
          </div>
        </div>
      </div>

      {showIndexesJson && (
        <div className="bg-slate-950 border border-white/10 rounded-xl p-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-mono text-emerald-400 flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5" /> firestore.indexes.json (Active Composite Indexes)
            </span>
            <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
              <Layers className="w-3 h-3" /> 4 composite specs
            </span>
          </div>
          <pre className="text-[11px] font-mono text-slate-300 overflow-x-auto max-h-60">
            {compositeJson}
          </pre>
        </div>
      )}
    </div>
  );
};

export { Cpu };
