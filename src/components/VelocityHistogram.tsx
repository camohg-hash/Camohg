import React, { useState, useMemo } from 'react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { Transaction } from '../../types';
import { DollarSign, ShieldAlert, BarChart3, Layers } from 'lucide-react';

interface VelocityHistogramProps {
  transactions: Transaction[];
  onSelectTransaction?: (tx: Transaction) => void;
}

type DistributionMetric = 'amount' | 'riskScore';

interface BinData {
  binLabel: string;
  subLabel: string;
  totalCount: number;
  validCount: number;
  flaggedCount: number;
  totalVolume: number;
  avgScore: number;
  txs: Transaction[];
}

export const VelocityHistogram: React.FC<VelocityHistogramProps> = ({
  transactions,
}) => {
  const [distributionMode, setDistributionMode] = useState<DistributionMetric>('amount');
  const [selectedBinLabel, setSelectedBinLabel] = useState<string | null>(null);

  const binDataList = useMemo<BinData[]>(() => {
    if (!transactions || transactions.length === 0) return [];

    if (distributionMode === 'amount') {
      const bins: { label: string; subLabel: string; min: number; max: number }[] = [
        { label: '$0 - $100', subLabel: 'Micro Transactions', min: 0, max: 100 },
        { label: '$100 - $500', subLabel: 'Standard Retail', min: 100, max: 500 },
        { label: '$500 - $1k', subLabel: 'Mid-Value Transfers', min: 500, max: 1000 },
        { label: '$1k - $5k', subLabel: 'High-Value Commercial', min: 1000, max: 5000 },
        { label: '$5k - $10k', subLabel: 'Sub-Threshold Wires', min: 5000, max: 10000 },
        { label: '$10k+', subLabel: 'Large CTR Wire Threshold', min: 10000, max: Infinity },
      ];

      return bins.map(bin => {
        const matchingTxs = transactions.filter(tx => tx.amount >= bin.min && (bin.max === Infinity ? true : tx.amount < bin.max));
        const flaggedTxs = matchingTxs.filter(tx => tx.score > 60 || tx.status === 'Flagged' || tx.status === 'Blocked');
        const validTxs = matchingTxs.filter(tx => !flaggedTxs.includes(tx));
        const totalVolume = matchingTxs.reduce((sum, tx) => sum + tx.amount, 0);
        const avgScore = matchingTxs.length > 0 
          ? Math.round(matchingTxs.reduce((sum, tx) => sum + tx.score, 0) / matchingTxs.length) 
          : 0;

        return {
          binLabel: bin.label,
          subLabel: bin.subLabel,
          totalCount: matchingTxs.length,
          validCount: validTxs.length,
          flaggedCount: flaggedTxs.length,
          totalVolume,
          avgScore,
          txs: matchingTxs,
        };
      });
    } else {
      // Risk Score Bins
      const bins: { label: string; subLabel: string; min: number; max: number }[] = [
        { label: '0 - 20', subLabel: 'Nominal Risk', min: 0, max: 20 },
        { label: '21 - 40', subLabel: 'Low Threat', min: 21, max: 40 },
        { label: '41 - 60', subLabel: 'Elevated Risk', min: 41, max: 60 },
        { label: '61 - 80', subLabel: 'High Alert', min: 61, max: 80 },
        { label: '81 - 100', subLabel: 'Critical Threat', min: 81, max: 100 },
      ];

      return bins.map(bin => {
        const matchingTxs = transactions.filter(tx => tx.score >= bin.min && tx.score <= bin.max);
        const flaggedTxs = matchingTxs.filter(tx => tx.score > 60 || tx.status === 'Flagged' || tx.status === 'Blocked');
        const validTxs = matchingTxs.filter(tx => !flaggedTxs.includes(tx));
        const totalVolume = matchingTxs.reduce((sum, tx) => sum + tx.amount, 0);
        const avgScore = matchingTxs.length > 0 
          ? Math.round(matchingTxs.reduce((sum, tx) => sum + tx.score, 0) / matchingTxs.length) 
          : 0;

        return {
          binLabel: bin.label,
          subLabel: bin.subLabel,
          totalCount: matchingTxs.length,
          validCount: validTxs.length,
          flaggedCount: flaggedTxs.length,
          totalVolume,
          avgScore,
          txs: matchingTxs,
        };
      });
    }
  }, [transactions, distributionMode]);

  const statsSummary = useMemo(() => {
    const totalTxs = transactions.length;
    const totalDollarVol = transactions.reduce((acc, tx) => acc + tx.amount, 0);
    
    let peakBin = binDataList[0];
    let highestRiskBin = binDataList[0];

    binDataList.forEach(b => {
      if (b.totalCount > (peakBin?.totalCount || 0)) peakBin = b;
      if (b.flaggedCount > (highestRiskBin?.flaggedCount || 0)) highestRiskBin = b;
    });

    return {
      totalTxs,
      totalDollarVol,
      peakBinLabel: peakBin ? `${peakBin.binLabel} (${peakBin.totalCount} txs)` : 'N/A',
      highestRiskBinLabel: highestRiskBin && highestRiskBin.flaggedCount > 0 
        ? `${highestRiskBin.binLabel} (${highestRiskBin.flaggedCount} threats)` 
        : 'None',
    };
  }, [transactions, binDataList]);

  return (
    <div className="w-full space-y-4 pt-2">
      {/* Histogram Options Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/5 border border-white/5 rounded-2xl p-3">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
            <BarChart3 className="w-4 h-4" />
          </div>
          <div>
            <div className="text-[10px] font-black uppercase text-slate-400">Volume Distribution Histogram</div>
            <div className="text-[9px] font-bold text-slate-500 uppercase">
              Grouping {transactions.length} activity items into distribution bins
            </div>
          </div>
        </div>

        {/* Distribution Toggle Buttons */}
        <div className="flex items-center gap-2">
          <span className="text-[9px] font-black uppercase tracking-wider text-slate-500 hidden md:inline">Group By:</span>
          <div className="flex bg-black/40 border border-white/10 rounded-xl p-1 gap-1">
            <button
              onClick={() => {
                setDistributionMode('amount');
                setSelectedBinLabel(null);
              }}
              className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                distributionMode === 'amount'
                  ? 'bg-emerald-500 text-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <DollarSign className="w-3 h-3" />
              <span>Dollar Tier</span>
            </button>
            <button
              onClick={() => {
                setDistributionMode('riskScore');
                setSelectedBinLabel(null);
              }}
              className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                distributionMode === 'riskScore'
                  ? 'bg-emerald-500 text-black shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ShieldAlert className="w-3 h-3" />
              <span>Risk Tier</span>
            </button>
          </div>
        </div>
      </div>

      {/* Summary Chips */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        <div className="p-3 bg-white/[0.03] border border-white/5 rounded-xl">
          <div className="text-[8px] font-black uppercase text-slate-500 tracking-wider">Total Volume</div>
          <div className="text-xs font-black text-white mt-0.5">${statsSummary.totalDollarVol.toLocaleString()}</div>
        </div>
        <div className="p-3 bg-white/[0.03] border border-white/5 rounded-xl">
          <div className="text-[8px] font-black uppercase text-slate-500 tracking-wider">Total Count</div>
          <div className="text-xs font-black text-emerald-400 mt-0.5">{statsSummary.totalTxs} Transactions</div>
        </div>
        <div className="p-3 bg-white/[0.03] border border-white/5 rounded-xl">
          <div className="text-[8px] font-black uppercase text-slate-500 tracking-wider">Peak Concentration</div>
          <div className="text-xs font-black text-blue-400 mt-0.5 truncate" title={statsSummary.peakBinLabel}>{statsSummary.peakBinLabel}</div>
        </div>
        <div className="p-3 bg-white/[0.03] border border-white/5 rounded-xl">
          <div className="text-[8px] font-black uppercase text-slate-500 tracking-wider">Threat Hotspot Tier</div>
          <div className="text-xs font-black text-rose-400 mt-0.5 truncate" title={statsSummary.highestRiskBinLabel}>{statsSummary.highestRiskBinLabel}</div>
        </div>
      </div>

      {/* Histogram Bar Chart */}
      <div className="w-full h-[220px] bg-black/20 border border-white/5 rounded-2xl p-3">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={binDataList}
            margin={{ top: 10, right: 10, left: -20, bottom: 0 }}
            onClick={(state) => {
              if (state && state.activeLabel) {
                setSelectedBinLabel(state.activeLabel === selectedBinLabel ? null : state.activeLabel);
              }
            }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#ffffff08" vertical={false} />
            <XAxis 
              dataKey="binLabel" 
              tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }}
              axisLine={{ stroke: '#ffffff10' }}
              tickLine={false}
            />
            <YAxis 
              tick={{ fill: '#64748b', fontSize: 9, fontWeight: 700 }}
              axisLine={false}
              tickLine={false}
              allowDecimals={false}
            />
            <Tooltip
              content={({ active, payload }) => {
                if (active && payload && payload.length) {
                  const data = payload[0].payload as BinData;
                  const pctOfTotal = statsSummary.totalTxs > 0 
                    ? ((data.totalCount / statsSummary.totalTxs) * 100).toFixed(1)
                    : '0';

                  return (
                    <div className="bg-slate-900 border border-white/10 rounded-xl p-3 shadow-2xl backdrop-blur-md space-y-1.5 min-w-[180px]">
                      <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-1">
                        <span className="text-[10px] font-black text-white uppercase">{data.binLabel}</span>
                        <span className="text-[8px] font-mono text-emerald-400">{data.subLabel}</span>
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1 text-[9px]">
                        <span className="text-slate-400 font-bold uppercase">Transactions:</span>
                        <span className="font-black text-white text-right">{data.totalCount} ({pctOfTotal}%)</span>
                        <span className="text-slate-400 font-bold uppercase">Dollar Volume:</span>
                        <span className="font-black text-emerald-400 text-right">${data.totalVolume.toLocaleString()}</span>
                        <span className="text-slate-400 font-bold uppercase">Flagged Threats:</span>
                        <span className="font-black text-rose-400 text-right">{data.flaggedCount}</span>
                        <span className="text-slate-400 font-bold uppercase">Avg Risk Score:</span>
                        <span className="font-black text-amber-400 text-right">{data.avgScore}/100</span>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Bar dataKey="validCount" name="Valid Volume" stackId="a" radius={[0, 0, 0, 0]}>
              {binDataList.map((entry) => (
                <Cell 
                  key={`valid-${entry.binLabel}`} 
                  fill={selectedBinLabel === entry.binLabel ? '#10b981' : '#10b981cc'} 
                  className="cursor-pointer hover:opacity-100 transition-opacity"
                />
              ))}
            </Bar>
            <Bar dataKey="flaggedCount" name="Flagged Volume" stackId="a" radius={[4, 4, 0, 0]}>
              {binDataList.map((entry) => (
                <Cell 
                  key={`flagged-${entry.binLabel}`} 
                  fill={selectedBinLabel === entry.binLabel ? '#f43f5e' : '#f43f5ecc'} 
                  className="cursor-pointer hover:opacity-100 transition-opacity"
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Selected Bin Breakdown Drawer */}
      {selectedBinLabel && (
        <div className="bg-white/5 border border-white/10 rounded-2xl p-3 flex flex-col gap-2 animate-fadeIn">
          <div className="flex items-center justify-between border-b border-white/5 pb-2">
            <div className="flex items-center gap-2">
              <Layers className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[10px] font-black uppercase tracking-wider text-white">
                Tier Breakdown: <span className="text-emerald-400">{selectedBinLabel}</span>
              </span>
            </div>
            <button
              onClick={() => setSelectedBinLabel(null)}
              className="text-[9px] font-bold text-slate-400 hover:text-white uppercase px-2 py-0.5 rounded bg-white/5"
            >
              Close
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[9px] text-slate-300">
            {binDataList
              .find(b => b.binLabel === selectedBinLabel)
              ?.txs.slice(0, 6)
              .map(tx => (
                <div key={tx.id} className="p-2 bg-black/40 border border-white/5 rounded-xl flex items-center justify-between">
                  <div>
                    <div className="font-mono text-white font-bold">{tx.id}</div>
                    <div className="text-[8px] text-slate-500 uppercase">{tx.merchant || tx.channel}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-black text-emerald-400">${tx.amount.toLocaleString()}</div>
                    <div className={`text-[8px] font-bold ${tx.score > 60 ? 'text-rose-400' : 'text-slate-400'}`}>
                      Score {tx.score}
                    </div>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
