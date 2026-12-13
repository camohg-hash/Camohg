import React, { useMemo, useState } from 'react';
import { 
  ShieldAlert, 
  Clock, 
  Flame, 
  Terminal, 
  Zap,
  Cpu,
  Layers,
  Fingerprint
} from 'lucide-react';
import { Transaction } from '../../types';

interface AnomalyHeatmapProps {
  transactions: Transaction[];
  onSelectTransaction?: (tx: Transaction) => void;
  selectedHour?: number | null;
  selectedCategory?: string | null;
  onSelectCell?: (category: string | null, hour: number | null) => void;
  hideCardWrapper?: boolean;
}

interface HeatmapCell {
  category: string;
  hour: number;
  count: number;
  avgScore: number;
  txs: Transaction[];
}

const CATEGORIES = [
  { id: 'skimming', label: 'Skimming Suspicions', icon: Fingerprint, color: 'text-amber-400', desc: 'Identified by card skimming risk flags' },
  { id: 'afterhours', label: 'After-Hours Alerts', icon: Clock, color: 'text-indigo-400', desc: 'Transactions occurring in high-risk local time windows' },
  { id: 'network', label: 'Network Deviations', icon: Cpu, color: 'text-blue-400', desc: 'Alerts raised by network level defense systems' },
  { id: 'pin', label: 'Authentication Failures', icon: Layers, color: 'text-purple-400', desc: 'Possible PIN compromise or auth anomalies' },
  { id: 'highscore', label: 'Critical Score Spikes', icon: Flame, color: 'text-rose-500', desc: 'Composite anomaly score exceeding 70' }
];

export const AnomalyHeatmap: React.FC<AnomalyHeatmapProps> = ({ 
  transactions, 
  onSelectTransaction,
  selectedHour,
  selectedCategory,
  onSelectCell,
  hideCardWrapper = false
}) => {
  const [localSelectedHour, setLocalSelectedHour] = useState<number | null>(null);
  const [localSelectedCategory, setLocalSelectedCategory] = useState<string | null>(null);
  const [hoveredCell, setHoveredCell] = useState<HeatmapCell | null>(null);

  const activeHour = selectedHour !== undefined ? selectedHour : localSelectedHour;
  const activeCategory = selectedCategory !== undefined ? selectedCategory : localSelectedCategory;

  // Compute 24-hour heatmap data
  const heatmapData = useMemo(() => {
    // Initialize 5 rows x 24 columns grid
    const grid: Record<string, Record<number, HeatmapCell>> = {};
    
    CATEGORIES.forEach(cat => {
      grid[cat.id] = {};
      for (let h = 0; h < 24; h++) {
        grid[cat.id][h] = {
          category: cat.id,
          hour: h,
          count: 0,
          avgScore: 0,
          txs: []
        };
      }
    });

    // Populate grid
    transactions.forEach(tx => {
      // Get transaction hour in local time
      const hour = new Date(tx.timestamp).getHours();
      if (hour < 0 || hour > 23) return;

      // Check conditions for each anomaly category
      if (tx.isSkimmingRisk || (tx.reasons && tx.reasons.some(r => r.toLowerCase().includes('skimming')))) {
        const cell = grid['skimming'][hour];
        cell.count++;
        cell.txs.push(tx);
        cell.avgScore += tx.score;
      }

      if (tx.isAfterHours || hour < 5 || hour > 22) {
        const cell = grid['afterhours'][hour];
        cell.count++;
        cell.txs.push(tx);
        cell.avgScore += tx.score;
      }

      if (tx.isNetworkAlerted || (tx.reasons && tx.reasons.some(r => r.toLowerCase().includes('network')))) {
        const cell = grid['network'][hour];
        cell.count++;
        cell.txs.push(tx);
        cell.avgScore += tx.score;
      }

      if (tx.isPinCompromised || (tx.reasons && tx.reasons.some(r => r.toLowerCase().includes('pin') || r.toLowerCase().includes('auth')))) {
        const cell = grid['pin'][hour];
        cell.count++;
        cell.txs.push(tx);
        cell.avgScore += tx.score;
      }

      if (tx.score >= 70) {
        const cell = grid['highscore'][hour];
        cell.count++;
        cell.txs.push(tx);
        cell.avgScore += tx.score;
      }
    });

    // Calculate averages
    CATEGORIES.forEach(cat => {
      for (let h = 0; h < 24; h++) {
        const cell = grid[cat.id][h];
        if (cell.count > 0) {
          cell.avgScore = Math.round(cell.avgScore / cell.count);
        }
      }
    });

    return grid;
  }, [transactions]);

  // Compute selectedCell based on activeCategory and activeHour
  const selectedCell = useMemo(() => {
    if (activeCategory !== null && activeHour !== null) {
      return heatmapData[activeCategory]?.[activeHour] || null;
    }
    return null;
  }, [heatmapData, activeCategory, activeHour]);

  const handleCellClick = (category: string | null, hour: number | null) => {
    if (onSelectCell) {
      onSelectCell(category, hour);
    } else {
      setLocalSelectedCategory(category);
      setLocalSelectedHour(hour);
    }
  };

  // Identify peak threat hour (the hour with the most anomalies across all categories)
  const peakThreatData = useMemo(() => {
    const hourCounts = Array.from({ length: 24 }, (_, h) => ({ hour: h, count: 0, scoreSum: 0, countWithScore: 0 }));
    
    CATEGORIES.forEach(cat => {
      for (let h = 0; h < 24; h++) {
        const cell = heatmapData[cat.id][h];
        hourCounts[h].count += cell.count;
        if (cell.count > 0) {
          hourCounts[h].scoreSum += cell.avgScore * cell.count;
          hourCounts[h].countWithScore += cell.count;
        }
      }
    });

    let peakHour = 0;
    let maxCount = 0;
    hourCounts.forEach(hc => {
      if (hc.count > maxCount) {
        maxCount = hc.count;
        peakHour = hc.hour;
      }
    });

    const avgScore = hourCounts[peakHour].countWithScore > 0 
      ? Math.round(hourCounts[peakHour].scoreSum / hourCounts[peakHour].countWithScore)
      : 0;

    return {
      hour: peakHour,
      count: maxCount,
      avgScore
    };
  }, [heatmapData]);

  // Total high intensity hotspots (cells with 5+ alerts)
  const hotspotsCount = useMemo(() => {
    let count = 0;
    CATEGORIES.forEach(cat => {
      for (let h = 0; h < 24; h++) {
        if (heatmapData[cat.id][h].count >= 3) {
          count++;
        }
      }
    });
    return count;
  }, [heatmapData]);

  // Helper to determine background class for cell density
  const getCellClass = (count: number) => {
    if (count === 0) return 'bg-white/[0.02] border-white/[0.03] text-transparent';
    if (count <= 2) return 'bg-rose-500/10 border-rose-500/20 text-rose-400/80 hover:bg-rose-500/25';
    if (count <= 5) return 'bg-rose-500/35 border-rose-500/40 text-rose-300 hover:bg-rose-500/50 shadow-[0_0_8px_rgba(239,68,68,0.1)]';
    if (count <= 8) return 'bg-rose-500/65 border-rose-500/70 text-white hover:bg-rose-500/80 shadow-[0_0_12px_rgba(239,68,68,0.2)]';
    return 'bg-rose-500 border-rose-400 text-black font-black hover:bg-rose-400 animate-pulse shadow-[0_0_16px_rgba(239,68,68,0.4)]';
  };

  const formatHour = (h: number) => {
    if (h === 0) return '12 AM';
    if (h === 12) return '12 PM';
    return h > 12 ? `${h - 12} PM` : `${h} AM`;
  };

  return (
    <section className={hideCardWrapper ? "relative overflow-hidden w-full pt-1" : "col-span-12 bg-white/5 border border-white/10 rounded-3xl p-6 md:p-8 shadow-2xl relative overflow-hidden"}>
      <div className="absolute top-0 right-0 w-64 h-64 bg-rose-500/5 blur-3xl rounded-full"></div>
      
      {/* Header */}
      {!hideCardWrapper && (
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <ShieldAlert className="w-5 h-5 text-rose-500" />
              <h3 className="text-sm font-black uppercase tracking-widest text-white">Forensic 24-Hour Anomaly Heatmap</h3>
            </div>
            <p className="text-xs text-slate-500 uppercase font-bold tracking-tight">Time-of-Day density distribution of high-threat indicators</p>
          </div>

          {/* Top Summary Widgets */}
          <div className="flex gap-4">
            <div className="px-4 py-2 bg-white/5 border border-white/5 rounded-2xl flex items-center gap-3">
              <Clock className="w-4 h-4 text-rose-400" />
              <div>
                <div className="text-[8px] font-black uppercase text-slate-500">Peak Threat Window</div>
                <div className="text-xs font-black text-white">{formatHour(peakThreatData.hour)} - {formatHour((peakThreatData.hour + 1) % 24)}</div>
              </div>
            </div>
            <div className="px-4 py-2 bg-white/5 border border-white/5 rounded-2xl flex items-center gap-3">
              <Flame className="w-4 h-4 text-amber-500" />
              <div>
                <div className="text-[8px] font-black uppercase text-slate-500">Hotspot Cells (3+ alerts)</div>
                <div className="text-xs font-black text-white">{hotspotsCount} detected</div>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-12 gap-8">
        {/* Heatmap Grid Wrapper */}
        <div className="col-span-12 xl:col-span-9 space-y-4">
          <div className="overflow-x-auto pb-4 custom-scrollbar">
            <div className="min-w-[800px] space-y-2 select-none">
              
              {/* Heatmap Rows */}
              {CATEGORIES.map(cat => {
                const Icon = cat.icon;
                return (
                  <div key={cat.id} className="flex items-center h-10 group/row">
                    {/* Row Label */}
                    <div className="w-48 pr-4 flex items-center gap-2.5 shrink-0">
                      <div className={`p-1.5 rounded-lg bg-white/5 border border-white/5 group-hover/row:border-white/10 transition-colors`}>
                        <Icon className={`w-3.5 h-3.5 ${cat.color}`} />
                      </div>
                      <div className="truncate">
                        <div className="text-[10px] font-black text-white uppercase tracking-wider truncate">{cat.label}</div>
                        <div className="text-[8px] text-slate-500 font-bold uppercase truncate">{cat.desc}</div>
                      </div>
                    </div>

                    {/* 24 Cells */}
                    <div className="flex-grow grid grid-cols-24 gap-1.5">
                      {Array.from({ length: 24 }).map((_, h) => {
                        const cell = heatmapData[cat.id][h];
                        const isSelected = activeCategory === cat.id && activeHour === h;
                        
                        return (
                          <div
                            key={h}
                            onMouseEnter={() => setHoveredCell(cell)}
                            onMouseLeave={() => setHoveredCell(null)}
                            onClick={() => handleCellClick(isSelected ? null : cat.id, isSelected ? null : h)}
                            className={`aspect-square rounded-md border transition-all duration-200 cursor-pointer flex items-center justify-center text-[8px] ${getCellClass(cell.count)} ${
                              isSelected 
                                ? 'ring-2 ring-white scale-110 z-10' 
                                : 'hover:scale-105 hover:z-10'
                            }`}
                          >
                            {cell.count > 0 && cell.count}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}

              {/* Hour Labels (X-Axis) */}
              <div className="flex items-center pt-2">
                <div className="w-48 shrink-0" />
                <div className="flex-grow grid grid-cols-24 gap-1.5 text-center">
                  {Array.from({ length: 24 }).map((_, h) => (
                    <div key={h} className="text-[8px] text-slate-500 font-black uppercase tracking-tighter">
                      {h === 0 ? '12a' : h === 12 ? '12p' : h % 6 === 0 ? `${h % 12}${h >= 12 ? 'p' : 'a'}` : h.toString()}
                    </div>
                  ))}
                </div>
              </div>

            </div>
          </div>

          {/* Interactive Legend and Tip */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-4 text-[9px] font-black uppercase text-slate-500">
              <span>Intensity Legend:</span>
              <div className="flex items-center gap-2">
                <div className="flex gap-1">
                  <div className="w-3.5 h-3.5 rounded bg-white/[0.02] border border-white/[0.03]" title="0 Alerts" />
                  <div className="w-3.5 h-3.5 rounded bg-rose-500/10 border border-rose-500/20" title="1-2 Alerts" />
                  <div className="w-3.5 h-3.5 rounded bg-rose-500/35 border border-rose-500/40" title="3-5 Alerts" />
                  <div className="w-3.5 h-3.5 rounded bg-rose-500/65 border border-rose-500/70" title="6-8 Alerts" />
                  <div className="w-3.5 h-3.5 rounded bg-rose-500 border border-rose-400 animate-pulse" title="9+ Alerts" />
                </div>
                <span>Low Risk &rarr; Critical Threat</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-[9px] font-bold text-slate-500 uppercase">
              <Zap className="w-3 h-3 text-amber-500" />
              <span>Tip: Click any colored cell to drill down and inspect specific alerts.</span>
            </div>
          </div>
        </div>

        {/* Inspector Panel */}
        <div className="col-span-12 xl:col-span-3">
          <div className="bg-black/40 border border-white/5 rounded-2xl p-5 h-full min-h-[220px] flex flex-col justify-between">
            <div>
              {/* If hovering or selected, show cell inspector */}
              {selectedCell || hoveredCell ? (
                (() => {
                  const activeCell = selectedCell || hoveredCell!;
                  const isHover = !selectedCell;
                  const catConfig = CATEGORIES.find(c => c.id === activeCell.category)!;
                  
                  return (
                    <div className="space-y-4 animate-in fade-in duration-200">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <catConfig.icon className={`w-4 h-4 ${catConfig.color}`} />
                          <span className="text-[10px] font-black text-white uppercase tracking-wider">{catConfig.label}</span>
                        </div>
                        {isHover && <span className="text-[8px] font-extrabold text-slate-500 uppercase px-1.5 py-0.5 border border-white/5 bg-white/5 rounded">Hovering</span>}
                      </div>

                      <div className="space-y-2.5">
                        <div className="flex justify-between items-baseline border-b border-white/5 pb-2">
                          <span className="text-[9px] font-black text-slate-500 uppercase">Target Window</span>
                          <span className="text-xs font-extrabold text-white">{formatHour(activeCell.hour)} - {formatHour((activeCell.hour + 1) % 24)}</span>
                        </div>

                        <div className="flex justify-between items-baseline border-b border-white/5 pb-2">
                          <span className="text-[9px] font-black text-slate-500 uppercase">Detected Count</span>
                          <span className={`text-sm font-black ${activeCell.count > 0 ? 'text-rose-400' : 'text-slate-400'}`}>{activeCell.count} alerts</span>
                        </div>

                        <div className="flex justify-between items-baseline">
                          <span className="text-[9px] font-black text-slate-500 uppercase">Avg Anomaly Score</span>
                          <span className={`text-xs font-black ${activeCell.avgScore >= 70 ? 'text-rose-500' : activeCell.avgScore >= 35 ? 'text-amber-500' : 'text-emerald-400'}`}>{activeCell.avgScore > 0 ? `${activeCell.avgScore}/100` : 'N/A'}</span>
                        </div>
                      </div>

                      {/* Display transactions list if there are any */}
                      {activeCell.txs.length > 0 && (
                        <div className="space-y-2 pt-2">
                          <div className="text-[9px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between">
                            <span>Diagnostic Evidences</span>
                            <span>({activeCell.txs.length})</span>
                          </div>
                          <div className="max-h-[120px] overflow-y-auto space-y-1.5 pr-1 custom-scrollbar">
                            {activeCell.txs.slice(0, 5).map(tx => (
                              <div 
                                key={tx.id} 
                                onClick={() => onSelectTransaction && onSelectTransaction(tx)}
                                className="flex items-center justify-between p-2 bg-white/5 hover:bg-emerald-500/10 border border-white/5 hover:border-emerald-500/20 rounded-lg cursor-pointer transition-all group"
                              >
                                <div className="truncate pr-2">
                                  <div className="text-[9px] font-black text-white group-hover:text-emerald-400 truncate">{tx.merchant}</div>
                                  <div className="text-[8px] font-mono text-slate-500 group-hover:text-emerald-500/70">{tx.id}</div>
                                </div>
                                <span className="text-[9px] font-black text-rose-400 shrink-0">Sc {tx.score}</span>
                              </div>
                            ))}
                            {activeCell.txs.length > 5 && (
                              <p className="text-[8px] text-slate-500 uppercase font-black text-center pt-1">+ {activeCell.txs.length - 5} more items</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })()
              ) : (
                <div className="text-center py-8 text-slate-600">
                  <Terminal className="w-10 h-10 mx-auto mb-3 opacity-20" />
                  <p className="text-[9px] uppercase font-black tracking-widest text-slate-500">Forensic Inspector</p>
                  <p className="text-[8px] text-slate-600 uppercase font-bold mt-1 max-w-[180px] mx-auto">Hover or click any heatmap cell to display target telemetry logs.</p>
                </div>
              )}
            </div>

            {/* Micro-Telemetry stats */}
            {(selectedCell || hoveredCell) && (
              <div className="border-t border-white/5 pt-4 mt-4 flex items-center justify-between text-[8px] font-black text-slate-500 uppercase tracking-widest">
                <span>SEC_OPS // HEAT_MAP_V2</span>
                <span className="text-emerald-500 animate-pulse">ACTIVE</span>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
