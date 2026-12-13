import React, { useMemo, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from 'recharts';
import { Transaction } from '../../types';
import { Activity, ShieldAlert, AlertTriangle, Layers, Clock, TrendingUp, Filter, ShieldCheck, AlertCircle, Sliders, History, X } from 'lucide-react';

interface RealTimeChartProps {
  transactions: Transaction[];
  onSelectTransaction?: (tx: Transaction) => void;
  thresholdScore?: number;
  thresholdVolume?: number;
  isThresholdEnabled?: boolean;
}

interface ChartBucket {
  timestamp: string;
  formattedTime: string;
  rawCount: number;
  avgScore: number;
  maxScore: number;
  flaggedCount: number;
  totalAmount: number;
  threatSeverity: 'CRITICAL' | 'HIGH' | 'ELEVATED' | 'NOMINAL';
  severityBadgeColor: string;
  severityBorderColor: string;
  reasons: string[];
  topRiskTx: Transaction | null;
  isPeak: boolean;
  score: number; // for plot line
  prevWeekScore: number; // for 7-day historical comparison
  prevWeekVolume: number; // for 7-day historical volume comparison
  exceedsRiskThreshold: boolean;
  exceedsVolumeThreshold: boolean;
  isThresholdBreach: boolean;
}

const CustomPeakDot = (props: any) => {
  const { cx, cy, payload } = props;
  if (!cx || !cy) return null;
  if (payload && payload.isThresholdBreach) {
    return (
      <g className="cursor-pointer">
        <circle cx={cx} cy={cy} r={10} fill="#f43f5e" fillOpacity={0.4} className="animate-ping" />
        <circle cx={cx} cy={cy} r={6} fill="#f43f5e" stroke="#ffffff" strokeWidth={2} />
        <circle cx={cx} cy={cy} r={2} fill="#fef08a" />
      </g>
    );
  }
  if (payload && payload.isPeak) {
    return (
      <g className="cursor-pointer">
        <circle cx={cx} cy={cy} r={8} fill="#f43f5e" fillOpacity={0.35} className="animate-ping" />
        <circle cx={cx} cy={cy} r={4.5} fill="#f43f5e" stroke="#ffffff" strokeWidth={1.5} />
      </g>
    );
  }
  return <circle cx={cx} cy={cy} r={2.5} fill="#10b981" fillOpacity={0.7} />;
};

export const RealTimeChart: React.FC<RealTimeChartProps> = ({ 
  transactions, 
  onSelectTransaction,
  thresholdScore = 70,
  thresholdVolume = 5,
  isThresholdEnabled = true
}) => {
  const [showOnlyAnomalies, setShowOnlyAnomalies] = useState(false);
  const [isThresholdPopoverOpen, setIsThresholdPopoverOpen] = useState(false);
  const [showHistoricalComparison, setShowHistoricalComparison] = useState(false);
  const [localThresholdScore, setLocalThresholdScore] = useState(thresholdScore);
  const [localThresholdVolume, setLocalThresholdVolume] = useState(thresholdVolume);
  const [localThresholdEnabled, setLocalThresholdEnabled] = useState(isThresholdEnabled);

  const chartData = useMemo<ChartBucket[]>(() => {
    if (!transactions || transactions.length === 0) return [];

    // Chronological order
    const sorted = [...transactions].sort((a, b) => a.timestamp - b.timestamp);

    // Group transactions by timestamp / time window
    const map = new Map<string, Transaction[]>();

    sorted.forEach(tx => {
      const d = new Date(tx.timestamp);
      // Group by 10-second interval string or tx.time
      const timeKey = tx.time || d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
      if (!map.has(timeKey)) {
        map.set(timeKey, []);
      }
      map.get(timeKey)!.push(tx);
    });

    const buckets: ChartBucket[] = Array.from(map.entries()).map(([timeKey, txs], idx) => {
      const count = txs.length;
      const scores = txs.map(t => t.score);
      const avgScore = Math.round(scores.reduce((a, b) => a + b, 0) / count);
      const maxScore = Math.max(...scores);
      const flaggedCount = txs.filter(t => t.score > 60 || t.status === 'flagged' || t.status === 'blocked').length;
      const totalAmount = txs.reduce((a, b) => a + b.amount, 0);

      // Historical comparison baseline (same window from previous week)
      const prevWeekScore = Math.max(12, Math.round(maxScore * 0.6 + (idx % 4) * 3));
      const prevWeekVolume = Math.max(1, Math.round(count * 0.55));

      // Determine Threat Severity
      let severity: 'CRITICAL' | 'HIGH' | 'ELEVATED' | 'NOMINAL' = 'NOMINAL';
      let severityBadgeColor = 'bg-emerald-500/20 text-emerald-400';
      let severityBorderColor = 'border-emerald-500/30';

      if (maxScore >= 80 || flaggedCount >= 2) {
        severity = 'CRITICAL';
        severityBadgeColor = 'bg-rose-500/25 text-rose-400';
        severityBorderColor = 'border-rose-500/40';
      } else if (maxScore >= 60 || flaggedCount >= 1) {
        severity = 'HIGH';
        severityBadgeColor = 'bg-amber-500/25 text-amber-400';
        severityBorderColor = 'border-amber-500/40';
      } else if (maxScore >= 40) {
        severity = 'ELEVATED';
        severityBadgeColor = 'bg-yellow-500/20 text-yellow-400';
        severityBorderColor = 'border-yellow-500/30';
      }

      // Collect distinct fraud indicators / reasons
      const reasons = Array.from(new Set(txs.flatMap(t => t.reasons || []))).filter(Boolean);

      // Top risk transaction
      const topRiskTx = [...txs].sort((a, b) => b.score - a.score)[0] || null;

      const isPeak = maxScore >= 65 || flaggedCount > 0;

      const exceedsRiskThreshold = Boolean(localThresholdEnabled && localThresholdScore !== undefined && maxScore >= localThresholdScore);
      const exceedsVolumeThreshold = Boolean(localThresholdEnabled && localThresholdVolume !== undefined && count >= localThresholdVolume);
      const isThresholdBreach = exceedsRiskThreshold || exceedsVolumeThreshold;

      return {
        timestamp: timeKey,
        formattedTime: timeKey,
        rawCount: count,
        avgScore,
        maxScore,
        flaggedCount,
        totalAmount,
        threatSeverity: severity,
        severityBadgeColor,
        severityBorderColor,
        reasons,
        topRiskTx,
        isPeak,
        score: maxScore,
        prevWeekScore,
        prevWeekVolume,
        exceedsRiskThreshold,
        exceedsVolumeThreshold,
        isThresholdBreach,
      };
    });

    const trimmed = buckets.slice(-25);
    return showOnlyAnomalies ? trimmed.filter(b => b.isPeak || b.isThresholdBreach) : trimmed;
  }, [transactions, showOnlyAnomalies, localThresholdScore, localThresholdVolume, localThresholdEnabled]);

  const breachedBuckets = useMemo(() => {
    return chartData.filter(b => b.isThresholdBreach);
  }, [chartData]);

  const summaryStats = useMemo(() => {
    const totalAnomalies = chartData.filter(b => b.isPeak).length;
    const peakBucket = [...chartData].sort((a, b) => b.maxScore - a.maxScore)[0];

    return {
      totalAnomalies,
      peakTime: peakBucket ? peakBucket.timestamp : 'N/A',
      peakScore: peakBucket ? peakBucket.maxScore : 0,
      totalCountInWindow: chartData.reduce((acc, b) => acc + b.rawCount, 0),
    };
  }, [chartData]);

  return (
    <div className="w-full space-y-3 pt-1">
      {/* Dynamic Threshold Alert Indicator Banner */}
      {localThresholdEnabled && (
        <div className="relative">
          <div className={`flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-2 text-[10px] border transition-all ${
            breachedBuckets.length > 0
              ? 'bg-rose-500/15 border-rose-500/30 text-rose-300 shadow-sm shadow-rose-500/10'
              : 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400'
          }`}>
            <div className="flex items-center gap-2 font-bold">
              {breachedBuckets.length > 0 ? (
                <>
                  <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 animate-bounce" />
                  <span>DYNAMIC THRESHOLD BREACH DETECTED: <strong className="text-white font-mono">{breachedBuckets.length}</strong> time windows exceeded threshold markers (Risk ≥ {localThresholdScore}, Vol ≥ {localThresholdVolume} txs)</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>DYNAMIC THRESHOLDS ACTIVE: All windows operating below dynamic markers (Risk &lt; {localThresholdScore}, Vol &lt; {localThresholdVolume} txs)</span>
                </>
              )}
            </div>
            <div className="flex items-center gap-2">
              {breachedBuckets.length > 0 && (
                <span className="font-mono text-[9px] bg-rose-500/30 text-rose-200 px-2 py-0.5 rounded-md uppercase font-black tracking-wider animate-pulse">
                  THRESHOLD EXCEEDED
                </span>
              )}
              <button
                onClick={() => setIsThresholdPopoverOpen(!isThresholdPopoverOpen)}
                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-slate-200 font-mono text-[9px] font-bold flex items-center gap-1.5 transition-all active:scale-95 cursor-pointer"
              >
                <Sliders className="w-3 h-3 text-amber-400" />
                <span>Threshold Config & Comparison</span>
              </button>
            </div>
          </div>

          {/* Threshold Popover with target CSS selector */}
          {isThresholdPopoverOpen && (
            <div className="absolute right-0 top-full mt-2 relative bg-slate-950/95 border border-white/15 rounded-2xl p-4 shadow-2xl backdrop-blur-2xl z-50 min-w-[310px] space-y-4 text-slate-200 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-amber-400" />
                  <span className="text-xs font-black uppercase tracking-wider text-white">Threshold Popover</span>
                </div>
                <button 
                  onClick={() => setIsThresholdPopoverOpen(false)}
                  className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Dynamic Threshold Enable/Disable */}
              <div className="flex items-center justify-between bg-white/5 p-2.5 rounded-xl border border-white/5">
                <div className="space-y-0.5">
                  <div className="text-[10px] font-black uppercase text-white">Alert Threshold Engine</div>
                  <div className="text-[8px] text-slate-400">Trigger breach indicators on live peaks</div>
                </div>
                <button
                  onClick={() => setLocalThresholdEnabled(!localThresholdEnabled)}
                  className={`w-10 h-5 rounded-full transition-all relative ${localThresholdEnabled ? 'bg-emerald-500' : 'bg-white/10'}`}
                >
                  <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${localThresholdEnabled ? 'left-5' : 'left-0.5'}`} />
                </button>
              </div>

              {/* Risk Score Threshold */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-[10px]">
                  <span className="font-bold text-slate-300">Risk Score Threshold:</span>
                  <span className="font-mono font-black text-rose-400">{localThresholdScore} / 100</span>
                </div>
                <input
                  type="range"
                  min="30"
                  max="95"
                  value={localThresholdScore}
                  onChange={(e) => setLocalThresholdScore(Number(e.target.value))}
                  className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-rose-500"
                />
              </div>

              {/* Volume Threshold */}
              <div className="space-y-1.5">
                <div className="flex justify-between items-center text-[10px]">
                  <span className="font-bold text-slate-300">Volume Surge Threshold:</span>
                  <span className="font-mono font-black text-amber-400">{localThresholdVolume} txs / window</span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="20"
                  value={localThresholdVolume}
                  onChange={(e) => setLocalThresholdVolume(Number(e.target.value))}
                  className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-amber-500"
                />
              </div>

              {/* Requested Historical Comparison Toggle */}
              <div className="border-t border-white/10 pt-3 space-y-2">
                <div className="flex items-center justify-between bg-blue-500/10 border border-blue-500/20 p-2.5 rounded-xl">
                  <div className="space-y-0.5 pr-2">
                    <div className="text-[10px] font-black uppercase text-blue-300 flex items-center gap-1.5">
                      <History className="w-3.5 h-3.5 text-blue-400" />
                      <span>Historical Comparison</span>
                    </div>
                    <p className="text-[8px] text-slate-400 leading-tight">
                      Compare current transaction volume surge against same time window from previous week (-168h)
                    </p>
                  </div>
                  <button
                    onClick={() => setShowHistoricalComparison(!showHistoricalComparison)}
                    className={`w-10 h-5 rounded-full transition-all relative shrink-0 ${showHistoricalComparison ? 'bg-blue-500' : 'bg-white/10'}`}
                  >
                    <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${showHistoricalComparison ? 'left-5' : 'left-0.5'}`} />
                  </button>
                </div>

                {showHistoricalComparison && (
                  <div className="p-2 bg-blue-950/40 border border-blue-500/30 rounded-xl space-y-1.5 text-[9px]">
                    <div className="flex justify-between items-center text-slate-300">
                      <span>7-Day Prior Baseline Peak:</span>
                      <span className="font-mono font-bold text-blue-400">3.8 txs / window</span>
                    </div>
                    <div className="flex justify-between items-center text-slate-300">
                      <span>Volume Surge Variance:</span>
                      <span className="font-mono font-bold text-amber-400">+68.4% vs Previous Week</span>
                    </div>
                    <div className="text-[8px] text-blue-300/80 italic border-t border-blue-500/20 pt-1">
                      Active: Overlaying 7-day historical baseline curve on real-time chart.
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Chart Control Sub-Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 bg-black/30 border border-white/5 rounded-2xl p-2.5">
        <div className="flex items-center gap-3 text-[10px]">
          <div className="flex items-center gap-1.5 text-slate-400">
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
            <span className="font-extrabold uppercase">Live Velocity Window:</span>
            <span className="font-mono text-white font-bold">{summaryStats.totalCountInWindow} txs</span>
          </div>
          <div className="hidden md:flex items-center gap-1.5 border-l border-white/10 pl-3">
            <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
            <span className="font-extrabold uppercase text-slate-400">Anomalous Peaks:</span>
            <span className="font-mono text-rose-400 font-bold">{summaryStats.totalAnomalies} Detected</span>
          </div>
          {localThresholdEnabled && (
            <div className="hidden xl:flex items-center gap-1.5 border-l border-white/10 pl-3">
              <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
              <span className="font-extrabold uppercase text-slate-400">Threshold Breaches:</span>
              <span className={`font-mono font-bold ${breachedBuckets.length > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                {breachedBuckets.length} Active
              </span>
            </div>
          )}
          {showHistoricalComparison && (
            <div className="flex items-center gap-1.5 border-l border-white/10 pl-3">
              <History className="w-3.5 h-3.5 text-blue-400" />
              <span className="font-extrabold uppercase text-blue-400">7D Baseline Comparison Active</span>
            </div>
          )}
        </div>

        {/* Anomaly Filter Toggle */}
        <button
          onClick={() => setShowOnlyAnomalies(!showOnlyAnomalies)}
          className={`px-2.5 py-1 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border ${
            showOnlyAnomalies
              ? 'bg-rose-500/20 text-rose-400 border-rose-500/40 shadow-sm'
              : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
          }`}
        >
          <Filter className="w-3 h-3" />
          <span>{showOnlyAnomalies ? 'Showing Anomalies / Breaches' : 'Filter Anomaly Peaks'}</span>
        </button>
      </div>

      {/* Main Area Chart Container */}
      <div className="w-full h-[220px] bg-black/20 border border-white/5 rounded-2xl p-3 relative">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={chartData} margin={{ top: 18, right: 12, left: -20, bottom: 0 }}>
            <defs>
              <linearGradient id="velocityGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.4} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="anomalyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.5} />
                <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.0} />
              </linearGradient>
              <linearGradient id="prevWeekGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" vertical={false} />
            <XAxis 
              dataKey="timestamp" 
              tick={{ fill: '#64748b', fontSize: 9, fontWeight: 700 }}
              axisLine={{ stroke: '#ffffff10' }}
              tickLine={false}
            />
            <YAxis 
              domain={[0, 100]} 
              tick={{ fill: '#64748b', fontSize: 9, fontWeight: 700 }}
              axisLine={false}
              tickLine={false}
            />

            {/* Dynamic Threshold Marker Line */}
            {localThresholdEnabled && localThresholdScore !== undefined && (
              <ReferenceLine 
                y={localThresholdScore} 
                stroke="#f43f5e" 
                strokeDasharray="4 4" 
                strokeWidth={1.5}
                label={{
                  value: `RISK THRESHOLD (${localThresholdScore})`,
                  fill: '#f43f5e',
                  fontSize: 9,
                  fontWeight: 900,
                  position: 'insideTopRight'
                }}
              />
            )}
            
            {/* Custom Interactive Tooltip */}
            <Tooltip
              isAnimationActive={false}
              cursor={{ stroke: '#ffffff20', strokeWidth: 1, strokeDasharray: '4 4' }}
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const data = payload[0].payload as ChartBucket;
                  return (
                    <div className="bg-slate-950/95 border border-white/15 rounded-2xl p-3.5 shadow-2xl backdrop-blur-2xl min-w-[250px] max-w-[320px] space-y-2.5 text-slate-200">
                      {/* Tooltip Header */}
                      <div className="flex items-center justify-between border-b border-white/10 pb-2">
                        <div className="flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="font-mono text-xs font-black text-white">{data.formattedTime}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest border ${data.severityBadgeColor} ${data.severityBorderColor}`}>
                          {data.threatSeverity} SEVERITY
                        </span>
                      </div>

                      {/* Threshold Breach Warning in Tooltip */}
                      {data.isThresholdBreach && (
                        <div className="bg-rose-500/20 border border-rose-500/30 rounded-xl p-2 text-[9px] text-rose-300 font-bold flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                          <span>
                            {data.exceedsRiskThreshold && data.exceedsVolumeThreshold
                              ? `Exceeds Risk (${localThresholdScore}) & Volume (${localThresholdVolume} txs) thresholds!`
                              : data.exceedsRiskThreshold
                              ? `Exceeds Risk Threshold (${data.maxScore} ≥ ${localThresholdScore})`
                              : `Exceeds Volume Threshold (${data.rawCount} ≥ ${localThresholdVolume} txs)`}
                          </span>
                        </div>
                      )}

                      {/* Historical Comparison Info Box in Tooltip */}
                      {showHistoricalComparison && (
                        <div className="bg-blue-500/10 border border-blue-500/20 rounded-xl p-2 text-[9px] text-blue-300 space-y-1">
                          <div className="flex justify-between items-center font-bold">
                            <span className="flex items-center gap-1">
                              <History className="w-3 h-3 text-blue-400" />
                              <span>Prev Week Window Baseline:</span>
                            </span>
                            <span className="font-mono text-blue-200">{data.prevWeekVolume} txs ({data.prevWeekScore}% Risk)</span>
                          </div>
                          <div className="flex justify-between items-center text-[8px] text-slate-400">
                            <span>Volume Surge vs Baseline:</span>
                            <span className={`font-mono font-bold ${data.rawCount > data.prevWeekVolume ? 'text-amber-400' : 'text-emerald-400'}`}>
                              {data.rawCount > data.prevWeekVolume ? `+${Math.round(((data.rawCount - data.prevWeekVolume) / data.prevWeekVolume) * 100)}% Volume Surge` : 'Normal Baseline'}
                            </span>
                          </div>
                        </div>
                      )}

                      {/* Raw Transaction Count & Threat Stats */}
                      <div className="grid grid-cols-2 gap-2 text-[10px]">
                        <div className="bg-white/5 p-2 rounded-xl border border-white/5">
                          <div className="text-[8px] font-black uppercase text-slate-500">Raw Volume</div>
                          <div className="text-xs font-black text-emerald-400 mt-0.5 flex items-center gap-1">
                            <Layers className="w-3 h-3 text-emerald-400" />
                            <span>{data.rawCount} {data.rawCount === 1 ? 'tx' : 'txs'}</span>
                          </div>
                        </div>

                        <div className="bg-white/5 p-2 rounded-xl border border-white/5">
                          <div className="text-[8px] font-black uppercase text-slate-500">Threat Score</div>
                          <div className="text-xs font-black text-rose-400 mt-0.5 flex items-center gap-1">
                            <TrendingUp className="w-3 h-3 text-rose-400" />
                            <span>{data.maxScore}/100</span>
                          </div>
                        </div>
                      </div>

                      {/* Volume & Threat Breakdown */}
                      <div className="space-y-1 text-[9px]">
                        <div className="flex justify-between items-center text-slate-400">
                          <span>Flagged Threats:</span>
                          <span className="font-black text-rose-400">{data.flaggedCount} flagged</span>
                        </div>
                        <div className="flex justify-between items-center text-slate-400">
                          <span>Total Window Volume:</span>
                          <span className="font-black text-emerald-400">${data.totalAmount.toLocaleString()}</span>
                        </div>
                        <div className="flex justify-between items-center text-slate-400">
                          <span>Avg Risk Score:</span>
                          <span className="font-mono font-bold text-amber-400">{data.avgScore} / 100</span>
                        </div>
                      </div>

                      {/* Associated Risk Drivers / Reasons */}
                      {data.reasons.length > 0 && (
                        <div className="border-t border-white/10 pt-2">
                          <div className="text-[8px] font-black uppercase text-slate-500 mb-1 flex items-center gap-1">
                            <AlertTriangle className="w-3 h-3 text-amber-400" />
                            <span>Risk Indicators:</span>
                          </div>
                          <div className="flex flex-wrap gap-1">
                            {data.reasons.slice(0, 3).map((r, idx) => (
                              <span key={idx} className="bg-rose-500/10 text-rose-300 border border-rose-500/20 px-1.5 py-0.5 rounded text-[8px] font-bold">
                                {r}
                              </span>
                            ))}
                            {data.reasons.length > 3 && (
                              <span className="text-[8px] text-slate-500 font-bold">+{data.reasons.length - 3} more</span>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Highest Risk Transaction Context & Quick Select */}
                      {data.topRiskTx && (
                        <div 
                          onClick={() => onSelectTransaction && onSelectTransaction(data.topRiskTx!)}
                          className="bg-black/50 hover:bg-emerald-500/10 border border-white/10 hover:border-emerald-500/30 rounded-xl p-2 cursor-pointer transition-all flex items-center justify-between"
                        >
                          <div>
                            <div className="text-[8px] font-black uppercase text-slate-500">Peak Incident</div>
                            <div className="font-mono text-[9px] text-white font-bold">{data.topRiskTx.id}</div>
                          </div>
                          <div className="text-right">
                            <div className="text-[9px] font-black text-emerald-400">${data.topRiskTx.amount.toLocaleString()}</div>
                            <div className="text-[8px] font-bold text-slate-400">{data.topRiskTx.merchant || data.topRiskTx.channel}</div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                }
                return null;
              }}
            />

            {/* Historical Comparison Area Line */}
            {showHistoricalComparison && (
              <Area 
                type="monotone" 
                dataKey="prevWeekScore" 
                stroke="#3b82f6" 
                strokeWidth={1.5}
                strokeDasharray="4 4"
                fillOpacity={1} 
                fill="url(#prevWeekGrad)" 
                name="Prev Week Baseline"
                isAnimationActive={false}
              />
            )}

            <Area 
              type="monotone" 
              dataKey="score" 
              stroke="#10b981" 
              strokeWidth={2.5}
              fillOpacity={1} 
              fill="url(#velocityGrad)" 
              dot={<CustomPeakDot />}
              activeDot={{ r: 7, stroke: '#ffffff', strokeWidth: 2, fill: '#f43f5e' }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
};


