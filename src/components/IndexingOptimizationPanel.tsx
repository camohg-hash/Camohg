import React, { useState, useMemo } from 'react';
import {
  Database,
  Play,
  RotateCcw,
  Download,
  Copy,
  Check,
  SlidersHorizontal,
  Layers,
  HardDrive
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend
} from 'recharts';
import { Transaction } from '../../types';
import {
  PipelineOptimizationConfig,
  DEFAULT_PIPELINE_OPTIMIZATION_CONFIG,
  buildLedgerIndex,
  runIndexingScaleBenchmark,
  PipelineBenchmarkReport,
  RECOMMENDED_FIRESTORE_INDEXES,
  serializeFirestoreIndexesJson
} from '../lib/indexingPipelineEngine';

interface IndexingOptimizationPanelProps {
  transactions: Transaction[];
  onAddLog?: (msg: string) => void;
  onAddSecurityLog?: (event: string, severity: 'INFO' | 'WARNING' | 'CRITICAL', details: string) => void;
}

const SCALE_OPTIONS = [2500, 10000, 25000] as const;
const BATCH_OPTIONS = [100, 250, 500, 1000] as const;
const PARTITION_OPTIONS = [4, 8, 16] as const;

function downloadJsonFile(content: string, filename: string) {
  const blob = new Blob([content], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export const IndexingOptimizationPanel: React.FC<IndexingOptimizationPanelProps> = ({
  transactions,
  onAddLog,
  onAddSecurityLog
}) => {
  const [config, setConfig] = useState<PipelineOptimizationConfig>(DEFAULT_PIPELINE_OPTIMIZATION_CONFIG);
  const [benchmarkScale, setBenchmarkScale] = useState<number>(10000);
  const [rebuildNonce, setRebuildNonce] = useState<number>(0);
  const [copiedIndexesJson, setCopiedIndexesJson] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [benchmarkReport, setBenchmarkReport] = useState<PipelineBenchmarkReport>(() =>
    runIndexingScaleBenchmark(10000, DEFAULT_PIPELINE_OPTIMIZATION_CONFIG)
  );

  // Live index built directly over current platform transactions
  const liveLedgerIndex = useMemo(() => {
    void rebuildNonce;
    return buildLedgerIndex(transactions);
  }, [transactions, rebuildNonce]);

  const bloomStats = useMemo(() => liveLedgerIndex.bloom.getStats(), [liveLedgerIndex]);

  const handleToggleOption = (key: keyof PipelineOptimizationConfig) => {
    setConfig(prev => {
      const next = { ...prev, [key]: !prev[key] } as PipelineOptimizationConfig;
      const report = runIndexingScaleBenchmark(benchmarkScale, next);
      setBenchmarkReport(report);
      onAddLog?.(`PIPELINE_OPT: Toggled ${String(key)} -> ${String(next[key])}; re-measured speedup ${report.overallSpeedupFactor}x`);
      return next;
    });
  };

  const handleRunBenchmark = (scaleOverride?: number) => {
    const targetScale = scaleOverride ?? benchmarkScale;
    if (scaleOverride !== undefined) {
      setBenchmarkScale(scaleOverride);
    }
    const report = runIndexingScaleBenchmark(targetScale, config);
    setBenchmarkReport(report);
    setStatusMessage(
      `Benchmark completed on ${report.corpusSize.toLocaleString()} events in ${report.indexBuildTimeMs} ms build time (${report.overallSpeedupFactor}x average query speedup).`
    );
    onAddLog?.(
      `INDEX_BENCHMARK: ${report.corpusSize.toLocaleString()} events indexed in ${report.indexBuildTimeMs}ms (${report.throughputEventsPerSec.toLocaleString()} ev/s) — avg query ${report.avgIndexedMs}ms vs ${report.avgLinearMs}ms linear scan (${report.overallSpeedupFactor}x faster)`
    );
  };

  const handleRebuildLiveIndexes = () => {
    setRebuildNonce(n => n + 1);
    setStatusMessage(`Rebuilt live Unified Activity Ledger inverted, trigram, Bloom, and B-Tree score indexes across ${transactions.length.toLocaleString()} records.`);
    onAddLog?.(`INDEX_REBUILD: Compacted and rebuilt live ledger & SIEM posting lists (${transactions.length} records).`);
    onAddSecurityLog?.(
      'PIPELINE_INDEX_REBUILT',
      'INFO',
      `Manual index compaction & rebuild completed across ${transactions.length} active ledger records.`
    );
  };

  const handleFlushCache = () => {
    liveLedgerIndex.queryCache.clear();
    setStatusMessage('Flushed bounded LRU query cache; next lookup will re-populate from inverted posting lists.');
    onAddLog?.('PIPELINE_CACHE: Flushed LRU query result cache.');
  };

  const handleCopyFirestoreIndexes = async () => {
    const json = serializeFirestoreIndexesJson();
    try {
      await navigator.clipboard.writeText(json);
      setCopiedIndexesJson(true);
      setStatusMessage('Copied firestore.indexes.json composite index blueprint to clipboard.');
      window.setTimeout(() => setCopiedIndexesJson(false), 2000);
    } catch {
      setStatusMessage('Clipboard unavailable; use Download firestore.indexes.json instead.');
    }
  };

  const handleDownloadFirestoreIndexes = () => {
    downloadJsonFile(serializeFirestoreIndexesJson(), 'firestore.indexes.json');
    setStatusMessage('Downloaded firestore.indexes.json with 6 production composite index definitions.');
    onAddLog?.('FIRESTORE_INDEX_EXPORT: Exported firestore.indexes.json composite index blueprint.');
  };

  const chartData = useMemo(
    () =>
      benchmarkReport.queries.map(q => ({
        name: q.id,
        label: q.label,
        'Linear Scan (ms)': q.linearScanMs,
        'Indexed Pipeline (ms)': q.indexedMs,
        'LRU Cache (ms)': q.cachedMs
      })),
    [benchmarkReport]
  );

  const activeIndexRegistry = useMemo(
    () => [
      {
        name: 'ledger_trigram_inverted',
        structure: 'Trigram Posting Map',
        target: 'Unified Activity Ledger',
        cardinality: liveLedgerIndex.trigramPostings.size,
        complexity: 'O(k + K)',
        memoryKb: liveLedgerIndex.estimatedMemoryKb,
        active: config.invertedIndexEnabled
      },
      {
        name: 'ledger_token_facets',
        structure: 'Hash Facet Bitmaps',
        target: 'Status · Type · Classification',
        cardinality:
          liveLedgerIndex.byStatus.size +
          liveLedgerIndex.byType.size +
          liveLedgerIndex.byAnnotation.size +
          liveLedgerIndex.tokenPostings.size,
        complexity: 'O(1)',
        memoryKb: Number((liveLedgerIndex.estimatedMemoryKb * 0.35).toFixed(1)),
        active: config.invertedIndexEnabled
      },
      {
        name: 'ledger_score_btree',
        structure: 'Sorted Range Index',
        target: 'Risk Score & Timestamp Ranges',
        cardinality: liveLedgerIndex.scoreRange.size,
        complexity: 'O(log N + K)',
        memoryKb: Number(((liveLedgerIndex.scoreRange.size * 16) / 1024).toFixed(2)),
        active: config.btreeRangeEnabled
      },
      {
        name: 'entity_bloom_filter',
        structure: 'Dual-Hash Bitset (Uint32)',
        target: 'IP · Actor · Trigram Rejection',
        cardinality: bloomStats.insertedCount,
        complexity: 'O(4) hashes',
        memoryKb: bloomStats.memoryKb,
        active: config.bloomFilterEnabled
      },
      {
        name: 'query_result_lru',
        structure: `Bounded LRU Map (${config.lruMaxEntries})`,
        target: 'Ledger & SIEM Hot Queries',
        cardinality: liveLedgerIndex.queryCache.size,
        complexity: 'O(1)',
        memoryKb: Number(((liveLedgerIndex.queryCache.size * 1.4) + 0.8).toFixed(1)),
        active: config.lruCacheEnabled
      }
    ],
    [liveLedgerIndex, bloomStats, config]
  );

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight">
            Indexing & Pipeline Optimization
          </h2>
          <p className="text-sm text-slate-400 mt-1">
            Inverted trigram indexes, Bloom pre-filters, sorted range trees, LRU query caching, and Firestore composite indexes powering the Unified Activity Ledger and SIEM.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0 flex-wrap">
          <button
            id="btn-rebuild-live-indexes"
            onClick={handleRebuildLiveIndexes}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Rebuild Indexes
          </button>
          <button
            id="btn-flush-lru-cache"
            onClick={handleFlushCache}
            className="px-3.5 py-2 rounded-lg text-xs font-semibold text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <HardDrive className="w-3.5 h-3.5" />
            Flush Cache
          </button>
          <button
            id="btn-run-scale-benchmark"
            onClick={() => handleRunBenchmark()}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-950 bg-emerald-400 hover:bg-emerald-300 transition-colors flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            Run Scale Benchmark
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="flex items-center justify-between gap-4 px-4 py-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-xs text-emerald-200">
          <span>{statusMessage}</span>
          <button
            onClick={() => setStatusMessage(null)}
            className="text-emerald-300 hover:text-white text-xs font-medium whitespace-nowrap shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl bg-slate-900/60 border border-white/10">
          <div className="text-xs text-slate-400 font-medium">Query Acceleration</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-emerald-400 font-mono tabular-nums">
              {benchmarkReport.overallSpeedupFactor}x
            </span>
            <span className="text-xs text-slate-400 font-mono tabular-nums">
              {benchmarkReport.avgIndexedMs} ms vs {benchmarkReport.avgLinearMs} ms
            </span>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            Measured across {benchmarkReport.corpusSize.toLocaleString()} indexed events
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-white/10">
          <div className="text-xs text-slate-400 font-medium">Ingestion Throughput</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white font-mono tabular-nums">
              {benchmarkReport.throughputEventsPerSec.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400">events/sec</span>
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            Build {benchmarkReport.indexBuildTimeMs} ms · Batch {config.microBatchSize}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-white/10">
          <div className="text-xs text-slate-400 font-medium">Bloom & Partition Balance</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white font-mono tabular-nums">
              {benchmarkReport.bloomFpRatePct}%
            </span>
            <span className="text-xs text-slate-400">est. FP rate</span>
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            {config.partitionCount} shards · {benchmarkReport.partitionSkewPct}% max skew
          </div>
        </div>

        <div className="p-4 rounded-xl bg-slate-900/60 border border-white/10">
          <div className="text-xs text-slate-400 font-medium">Memory & Deduplication</div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="text-2xl font-bold text-white font-mono tabular-nums">
              {benchmarkReport.estimatedMemoryKb.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400">KB index footprint</span>
          </div>
          <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
            {benchmarkReport.dedupReducedCount.toLocaleString()} duplicates compacted · Live {liveLedgerIndex.docs.length} docs
          </div>
        </div>
      </div>

      {/* Main Split: Pipeline Controls + Comparative Latency Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left: Optimization Pipeline Controls */}
        <div className="lg:col-span-5 p-5 rounded-xl bg-slate-900/60 border border-white/10 flex flex-col justify-between space-y-5">
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <SlidersHorizontal className="w-4 h-4 text-emerald-400" />
                <span>Pipeline Optimization Controls</span>
              </div>
              <span className="text-xs text-slate-400 font-mono">Live Query Plan</span>
            </div>

            <div className="divide-y divide-white/5 mt-2">
              {[
                {
                  key: 'invertedIndexEnabled' as const,
                  title: 'Inverted Trigram & Facet Index',
                  desc: 'O(1) posting list lookup for tokens, IPs, actors, and status filters.'
                },
                {
                  key: 'bloomFilterEnabled' as const,
                  title: 'Dual-Hash Bloom Pre-Filter',
                  desc: 'Rejects absent IOCs and non-matching tokens in O(4) before scanning.'
                },
                {
                  key: 'btreeRangeEnabled' as const,
                  title: 'Sorted Numeric Range Index',
                  desc: 'Binary-search O(log N + K) pruning for risk>= and score predicates.'
                },
                {
                  key: 'lruCacheEnabled' as const,
                  title: 'Bounded LRU Query Cache',
                  desc: 'Sub-0.05ms memoization for repeated SOC queries and filter pivots.'
                },
                {
                  key: 'dedupEnabled' as const,
                  title: 'Signature Deduplication Gate',
                  desc: 'Compacts identical telemetry bursts during micro-batch ingestion.'
                }
              ].map(item => {
                const enabled = Boolean(config[item.key]);
                return (
                  <div key={item.key} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-100">{item.title}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{item.desc}</div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={enabled}
                      onClick={() => handleToggleOption(item.key)}
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
                        enabled ? 'bg-emerald-500' : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                          enabled ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Batch & Partition Selectors */}
          <div className="grid grid-cols-2 gap-4 pt-3 border-t border-white/10">
            <div>
              <div className="text-xs font-medium text-slate-400 mb-2">Micro-Batch Size</div>
              <div className="flex items-center gap-1 p-1 bg-slate-950/80 rounded-lg border border-white/10">
                {BATCH_OPTIONS.map(size => (
                  <button
                    key={size}
                    onClick={() => {
                      const next = { ...config, microBatchSize: size };
                      setConfig(next);
                      setBenchmarkReport(runIndexingScaleBenchmark(benchmarkScale, next));
                    }}
                    className={`flex-1 py-1.5 text-xs font-mono tabular-nums rounded-md transition-colors ${
                      config.microBatchSize === size
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {size}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="text-xs font-medium text-slate-400 mb-2">Hash Partitions</div>
              <div className="flex items-center gap-1 p-1 bg-slate-950/80 rounded-lg border border-white/10">
                {PARTITION_OPTIONS.map(parts => (
                  <button
                    key={parts}
                    onClick={() => {
                      const next = { ...config, partitionCount: parts };
                      setConfig(next);
                      setBenchmarkReport(runIndexingScaleBenchmark(benchmarkScale, next));
                    }}
                    className={`flex-1 py-1.5 text-xs font-mono tabular-nums rounded-md transition-colors ${
                      config.partitionCount === parts
                        ? 'bg-emerald-500 text-slate-950 font-semibold'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {parts}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Right: Scale Benchmark Latency Chart + Query Breakdown */}
        <div className="lg:col-span-7 p-5 rounded-xl bg-slate-900/60 border border-white/10 flex flex-col justify-between space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
            <div>
              <h3 className="text-sm font-semibold text-white">
                Linear Scan vs. Indexed Pipeline Latency
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Real in-browser timing (averaged over 5 runs per query pattern)
              </p>
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-950/80 rounded-lg border border-white/10 shrink-0">
              {SCALE_OPTIONS.map(scale => (
                <button
                  key={scale}
                  onClick={() => handleRunBenchmark(scale)}
                  className={`px-2.5 py-1 text-xs font-mono tabular-nums rounded-md transition-colors whitespace-nowrap ${
                    benchmarkScale === scale
                      ? 'bg-emerald-500 text-slate-950 font-semibold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {(scale / 1000).toFixed(scale % 1000 === 0 ? 0 : 1)}k rows
                </button>
              ))}
            </div>
          </div>

          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" vertical={false} />
                <XAxis
                  dataKey="name"
                  stroke="#94a3b8"
                  tick={{ fill: '#94a3b8', fontSize: 12 }}
                  axisLine={{ stroke: 'rgba(255,255,255,0.1)' }}
                  tickLine={false}
                />
                <YAxis
                  stroke="#94a3b8"
                  tick={{ fill: '#94a3b8', fontSize: 11 }}
                  axisLine={false}
                  tickLine={false}
                  unit="ms"
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    borderColor: 'rgba(255,255,255,0.12)',
                    borderRadius: '8px',
                    fontSize: '12px',
                    color: '#f8fafc'
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px', color: '#cbd5e1' }} />
                <Bar dataKey="Linear Scan (ms)" fill="#f43f5e" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Indexed Pipeline (ms)" fill="#10b981" radius={[4, 4, 0, 0]} />
                <Bar dataKey="LRU Cache (ms)" fill="#38bdf8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Benchmark Table */}
          <div className="overflow-x-auto border-t border-white/10 pt-3">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="text-xs text-slate-400 border-b border-white/10">
                  <th className="py-2 pr-3 font-medium">Probe</th>
                  <th className="py-2 px-3 font-medium">Plan</th>
                  <th className="py-2 px-3 font-medium text-right">Docs Scanned</th>
                  <th className="py-2 px-3 font-medium text-right">Linear</th>
                  <th className="py-2 px-3 font-medium text-right">Indexed</th>
                  <th className="py-2 pl-3 font-medium text-right">Speedup</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 text-xs">
                {benchmarkReport.queries.map(row => (
                  <tr key={row.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-slate-100">
                        {row.id} · {row.label}
                      </div>
                      <div className="font-mono text-[11px] text-slate-500 mt-0.5">
                        {row.queryString} ({row.matchCount} hits)
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-300 whitespace-nowrap">
                      {row.strategy}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-slate-300 whitespace-nowrap">
                      {row.docsScannedIndexed.toLocaleString()} / {row.docsScannedLinear.toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-rose-400 whitespace-nowrap">
                      {row.linearScanMs.toFixed(2)} ms
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-right text-emerald-400 whitespace-nowrap">
                      {row.indexedMs.toFixed(2)} ms
                    </td>
                    <td className="py-2.5 pl-3 font-mono tabular-nums text-right font-semibold text-white whitespace-nowrap">
                      {row.speedupFactor}x
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Active Runtime Index Registry */}
      <div className="p-5 rounded-xl bg-slate-900/60 border border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Layers className="w-4 h-4 text-emerald-400" />
            <span>Active In-Memory Index Structures</span>
          </div>
          <div className="text-xs text-slate-400 font-mono tabular-nums">
            Live Ledger Corpus: {liveLedgerIndex.docs.length.toLocaleString()} records · Build: {liveLedgerIndex.buildTimeMs} ms · Cache Hit Rate: {liveLedgerIndex.queryCache.getHitRatePct()}%
          </div>
        </div>

        <div className="overflow-x-auto mt-2">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-xs text-slate-400 border-b border-white/10">
                <th className="py-2.5 pr-4 font-medium">Index Identifier</th>
                <th className="py-2.5 px-4 font-medium">Data Structure</th>
                <th className="py-2.5 px-4 font-medium">Indexed Domain</th>
                <th className="py-2.5 px-4 font-medium text-right">Keys / Entries</th>
                <th className="py-2.5 px-4 font-medium text-right">Lookup Cost</th>
                <th className="py-2.5 px-4 font-medium text-right">Memory</th>
                <th className="py-2.5 pl-4 font-medium text-right">State</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {activeIndexRegistry.map(idx => (
                <tr key={idx.name} className="hover:bg-white/[0.02]">
                  <td className="py-3 pr-4 font-mono text-slate-100 font-medium whitespace-nowrap">
                    {idx.name}
                  </td>
                  <td className="py-3 px-4 text-slate-300 whitespace-nowrap">{idx.structure}</td>
                  <td className="py-3 px-4 text-slate-400">{idx.target}</td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-200 whitespace-nowrap">
                    {idx.cardinality.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 font-mono text-right text-sky-300 whitespace-nowrap">
                    {idx.complexity}
                  </td>
                  <td className="py-3 px-4 font-mono tabular-nums text-right text-slate-300 whitespace-nowrap">
                    {idx.memoryKb} KB
                  </td>
                  <td className="py-3 pl-4 text-right whitespace-nowrap">
                    <span className={idx.active ? 'text-emerald-400 font-medium' : 'text-slate-500'}>
                      {idx.active ? 'Active' : 'Bypassed'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Firestore Composite Index Blueprint */}
      <div className="p-5 rounded-xl bg-slate-900/60 border border-white/10">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div>
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <Database className="w-4 h-4 text-emerald-400" />
              <span>Cloud Firestore Composite Indexes</span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Production index schema synced in <span className="font-mono text-slate-300">firestore.indexes.json</span> for server-side query scalability.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleCopyFirestoreIndexes}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              {copiedIndexesJson ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedIndexesJson ? 'Copied' : 'Copy JSON'}
            </button>
            <button
              onClick={handleDownloadFirestoreIndexes}
              className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10 transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download firestore.indexes.json
            </button>
          </div>
        </div>

        <div className="overflow-x-auto mt-2">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-xs text-slate-400 border-b border-white/10">
                <th className="py-2.5 pr-4 font-medium">Collection</th>
                <th className="py-2.5 px-4 font-medium">Composite Key Order</th>
                <th className="py-2.5 px-4 font-medium">Workload Accelerated</th>
                <th className="py-2.5 pl-4 font-medium">Bottleneck Eliminated</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs">
              {RECOMMENDED_FIRESTORE_INDEXES.map((spec, idx) => (
                <tr key={`${spec.collectionGroup}-${idx}`} className="hover:bg-white/[0.02]">
                  <td className="py-3 pr-4 font-mono font-medium text-emerald-300 whitespace-nowrap">
                    {spec.collectionGroup}
                  </td>
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-200 whitespace-nowrap">
                    {spec.fields.map(f => `${f.fieldPath} (${f.order === 'ASCENDING' ? 'ASC' : 'DESC'})`).join(' · ')}
                  </td>
                  <td className="py-3 px-4 text-slate-300">{spec.purpose}</td>
                  <td className="py-3 pl-4 text-slate-400">{spec.eliminates}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
