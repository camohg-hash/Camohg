import React, { useMemo } from 'react';
import { 
  User, 
  Globe, 
  Lock, 
  Target, 
  Activity, 
  TrendingUp, 
  ShieldAlert,
  ShieldCheck,
  Eye,
  EyeOff, 
  CircleCheckBig as CheckCircle2, 
  Clock, 
  MapPin, 
  ArrowRight 
} from 'lucide-react';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  Legend
} from 'recharts';
import { Analyst, DashboardStats, Transaction, TransactionStatus } from '../../types';
import { decryptTxField, getScoreSeverity, getTypeIconCorrected as getTypeIcon, getSeverityStyle } from '../lib/utils';
import { MetricCard } from './Common';
import { AnomalyHeatmap } from './AnomalyHeatmap';
import { DriftNotificationFeed } from './DriftNotificationFeed';

interface AnalystDashboardPageProps {
  currentAnalyst: Analyst;
  analysts?: Analyst[];
  stats: DashboardStats;
  transactions: Transaction[];
  onAnalyze: (tx: Transaction) => void;
  hideClosed: boolean;
  onToggleHideClosed: () => void;
  onNavigateToView?: (view: string) => void;
  onAddLog?: (msg: string) => void;
  onAddSecurityLog?: (event: string, severity: 'INFO' | 'WARNING' | 'CRITICAL', details: string) => void;
}

export const AnalystDashboardPage: React.FC<AnalystDashboardPageProps> = ({ 
  currentAnalyst, 
  analysts,
  stats, 
  transactions, 
  onAnalyze, 
  hideClosed, 
  onToggleHideClosed,
  onNavigateToView,
  onAddLog,
  onAddSecurityLog
}) => {
  const [startTime] = React.useState(() => Math.floor(Date.now() / 3600000) * 3600000);
  const [selectedHour, setSelectedHour] = React.useState<number | null>(null);
  const [selectedCategory, setSelectedCategory] = React.useState<string | null>(null);

  const formatHour = (h: number) => {
    if (h === 0) return '12 AM';
    if (h === 12) return '12 PM';
    return h > 12 ? `${h - 12} PM` : `${h} AM`;
  };

  const pendingCases = useMemo(() => {
    const filtered = transactions.filter(t => {
      const isClosed = t.annotation === 'False Positive' || t.annotation === 'Confirmed Fraud';
      const matchesClosed = !hideClosed || !isClosed;
      
      if (selectedHour !== null) {
        const hour = new Date(t.timestamp).getHours();
        if (hour !== selectedHour) return false;
        
        if (selectedCategory) {
          if (selectedCategory === 'skimming' && !(t.isSkimmingRisk || (t.reasons && t.reasons.some(r => r.toLowerCase().includes('skimming'))))) return false;
          if (selectedCategory === 'afterhours' && !(t.isAfterHours || hour < 5 || hour > 22)) return false;
          if (selectedCategory === 'network' && !(t.isNetworkAlerted || (t.reasons && t.reasons.some(r => r.toLowerCase().includes('network'))))) return false;
          if (selectedCategory === 'pin' && !(t.isPinCompromised || (t.reasons && t.reasons.some(r => r.toLowerCase().includes('pin') || r.toLowerCase().includes('auth'))))) return false;
          if (selectedCategory === 'highscore' && t.score < 70) return false;
        }
        
        return matchesClosed;
      }
      
      const isPending = t.status === TransactionStatus.FLAGGED;
      return isPending && matchesClosed;
    });

    return selectedHour !== null ? filtered.slice(0, 50) : filtered.slice(0, 8);
  }, [transactions, hideClosed, selectedHour, selectedCategory]);

  const canInvestigate = currentAnalyst.role !== 'auditor';

  const fraudRateData = useMemo(() => {
    const hours = Array.from({ length: 12 }, (_, i) => {
      const time = new Date(startTime - (11 - i) * 3600000);
      return {
        time: time.getHours() + ':00',
        timestamp: time.getTime(),
        total: 0,
        blocked: 0
      };
    });

    transactions.forEach(tx => {
      const hourData = hours.find(h => tx.timestamp >= h.timestamp && tx.timestamp < h.timestamp + 3600000);
      if (hourData) {
        hourData.total++;
        if (tx.status === TransactionStatus.BLOCKED) {
          hourData.blocked++;
        }
      }
    });

    return hours.map(h => ({
      time: h.time,
      rate: h.total > 0 ? (h.blocked / h.total) * 100 : 0
    }));
  }, [transactions, startTime]);

  const regionalData = useMemo(() => {
    const regions = new Map<string, number>();
    transactions.forEach(tx => {
      const decryptedLocation = decryptTxField(tx, 'location');
      const region = decryptedLocation.split(', ')[1] || 'Unknown';
      regions.set(region, (regions.get(region) || 0) + 1);
    });
    return Array.from(regions.entries()).map(([region, volume]) => ({ region, volume })).sort((a, b) => b.volume - a.volume).slice(0, 5);
  }, [transactions]);

  const alertDistributionData = useMemo(() => {
    const counts = {
      Approved: transactions.filter(t => t.status === TransactionStatus.APPROVED).length,
      Flagged: transactions.filter(t => t.status === TransactionStatus.FLAGGED).length,
      Blocked: transactions.filter(t => t.status === TransactionStatus.BLOCKED).length,
    };
    return [
      { name: 'Approved', value: counts.Approved, color: '#10b981' },
      { name: 'Flagged', value: counts.Flagged, color: '#f59e0b' },
      { name: 'Blocked', value: counts.Blocked, color: '#ef4444' },
    ];
  }, [transactions]);
  
  return (
    <main className="max-w-[1600px] mx-auto p-6 space-y-8 animate-in fade-in duration-500">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tight">Analyst Dashboard</h2>
          <p className="text-xs text-slate-500 uppercase font-bold tracking-widest mt-1">Operational Oversight & Case Management</p>
        </div>
        <button 
          onClick={onToggleHideClosed}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-xl border transition-all text-[10px] font-black uppercase tracking-widest active:scale-95 ${hideClosed ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'}`}
        >
          {hideClosed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {hideClosed ? 'Active Only' : 'All Activities'}
        </button>
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-4">
          <div className="bg-white/5 border border-white/10 rounded-3xl p-8 relative overflow-hidden group h-full">
            <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/5 blur-3xl rounded-full"></div>
            <div className="flex flex-col items-center text-center relative z-10">
              <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 p-0.5 mb-6 shadow-2xl shadow-emerald-500/20">
                <div className="w-full h-full bg-[#0a0a0c] rounded-[calc(1.5rem-2px)] flex items-center justify-center">
                  <User className="w-12 h-12 text-emerald-500" />
                </div>
              </div>
              <h2 className="text-2xl font-black text-white mb-1 uppercase tracking-tight">{currentAnalyst.name}</h2>
              <p className="text-[10px] uppercase tracking-widest text-emerald-400 font-black mb-8 px-4 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">{currentAnalyst.role.toUpperCase()} // UNIT {currentAnalyst.id.split('-')[1]}</p>
              
              <div className="grid grid-cols-2 gap-6 w-full pt-8 border-t border-white/5">
                <div className="text-left">
                  <div className="text-[9px] uppercase font-bold text-slate-500 mb-1.5 flex items-center gap-1.5"><Globe className="w-3 h-3" /> Station</div>
                  <div className="text-sm font-bold text-white tracking-tight">{currentAnalyst.location?.city || 'Remote'}</div>
                </div>
                <div className="text-right">
                  <div className="text-[9px] uppercase font-bold text-slate-500 mb-1.5 flex items-center gap-1.5 justify-end"><Lock className="w-3 h-3" /> Security</div>
                  <div className="text-sm font-bold text-emerald-500 tracking-tight">Clearance {currentAnalyst.clearance}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-8">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 h-full">
            <MetricCard label="Resolved Today" value={Math.floor(stats.total * 0.4)} color="emerald" icon={CheckCircle2} />
            <MetricCard label="Avg Precision" value={`${stats.accuracy.toFixed(1)}%`} color="blue" icon={Target} />
            <MetricCard label="System Load" value="Normal" color="purple" icon={Activity} />
          </div>
        </div>

        <div className="col-span-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          <section className="bg-white/5 border border-white/10 rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center gap-2 mb-6">
              <TrendingUp className="w-4 h-4 text-emerald-500" />
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">Fraud Rate Velocity</h3>
            </div>
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={fraudRateData}>
                  <defs>
                    <linearGradient id="colorRate" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                  <XAxis dataKey="time" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #ffffff10', borderRadius: '12px', fontSize: '10px' }}
                    itemStyle={{ color: '#10b981' }}
                  />
                  <Area type="monotone" dataKey="rate" stroke="#10b981" fillOpacity={1} fill="url(#colorRate)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="bg-white/5 border border-white/10 rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center gap-2 mb-6">
              <Globe className="w-4 h-4 text-blue-400" />
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">Regional Volume</h3>
            </div>
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regionalData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" horizontal={false} />
                  <XAxis type="number" hide />
                  <YAxis dataKey="region" type="category" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} width={60} />
                  <Tooltip 
                    cursor={{ fill: '#ffffff05' }}
                    contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #ffffff10', borderRadius: '12px', fontSize: '10px' }}
                  />
                  <Bar dataKey="volume" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={12} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="bg-white/5 border border-white/10 rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center gap-2 mb-6">
              <ShieldAlert className="w-4 h-4 text-rose-500" />
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">Alert Distribution</h3>
            </div>
            <div className="h-[200px] w-full flex items-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={alertDistributionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {alertDistributionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #ffffff10', borderRadius: '12px', fontSize: '10px' }}
                  />
                  <Legend verticalAlign="bottom" align="center" iconType="circle" wrapperStyle={{ fontSize: '10px', paddingTop: '20px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>

        <AnomalyHeatmap 
          transactions={transactions} 
          onSelectTransaction={onAnalyze} 
          selectedHour={selectedHour}
          selectedCategory={selectedCategory}
          onSelectCell={(category, hour) => {
            setSelectedCategory(category);
            setSelectedHour(hour);
          }}
        />

        <div className="col-span-12">
          <DriftNotificationFeed
            transactions={transactions}
            currentAnalyst={currentAnalyst}
            analysts={analysts}
            onNavigateToPatternDrift={() => onNavigateToView && onNavigateToView('PATTERN_DRIFT')}
            onSelectTransaction={onAnalyze}
            onAddLog={onAddLog}
            onAddSecurityLog={onAddSecurityLog}
          />
        </div>

        <div className="col-span-12" id="transaction-ledger-container">
          <section className="bg-white/5 border border-white/10 rounded-3xl overflow-hidden shadow-2xl">
            <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.01] flex-wrap gap-4">
              <div className="flex-grow">
                <h3 className="text-lg font-black uppercase tracking-widest text-white mb-1">
                  {selectedHour !== null 
                    ? `Transaction Ledger // ${formatHour(selectedHour)} - ${formatHour((selectedHour + 1) % 24)}` 
                    : 'Assigned Case Queue'}
                </h3>
                <p className="text-xs text-slate-500 uppercase font-bold tracking-tight">
                  {selectedHour !== null 
                    ? `Displaying anomalies detected during the ${formatHour(selectedHour)} hour window` 
                    : 'Priority anomalies flagged for backend verification'}
                </p>
              </div>
              
              <div className="flex items-center gap-4">
                {selectedHour !== null && (
                  <button 
                    onClick={() => {
                      setSelectedHour(null);
                      setSelectedCategory(null);
                    }}
                    className="px-4 py-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs font-black text-rose-400 hover:bg-rose-500/25 hover:border-rose-500/40 transition-all active:scale-95 shadow-lg shadow-rose-500/5 cursor-pointer"
                  >
                    Clear Filter
                  </button>
                )}
                <div className="px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs font-black text-emerald-400 flex items-center gap-2 shadow-lg shadow-emerald-500/5">
                  <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                  {pendingCases.length} {selectedHour !== null ? 'MATCHING ITEMS' : 'ACTIVE CASES'}
                </div>
              </div>
            </div>
            
            <div className="divide-y divide-white/5 bg-black/20">
              {pendingCases.length > 0 ? pendingCases.map(tx => {
                const severity = getScoreSeverity(tx.score);
                const isCritical = tx.status === TransactionStatus.BLOCKED || severity === 'Critical';
                const isHigh = severity === 'High';
                
                return (
                  <div 
                    key={tx.id} 
                    className={`p-8 flex items-center justify-between transition-all group border-l-4 ${
                      isCritical 
                        ? 'border-rose-600 bg-rose-600/[0.03] hover:bg-rose-600/[0.05]' 
                        : isHigh 
                          ? 'border-rose-500/40 bg-rose-500/[0.01] hover:bg-rose-500/[0.03]' 
                          : 'border-transparent hover:border-emerald-500 hover:bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-center gap-8">
                      <div className={`p-4 rounded-2xl ${getSeverityStyle(getScoreSeverity(tx.score)).bg} border border-white/5 group-hover:rotate-12 transition-transform shadow-xl`}>
                        {React.createElement(getTypeIcon(tx), { className: `w-6 h-6 ${getSeverityStyle(getScoreSeverity(tx.score)).color}` })}
                      </div>
                      <div>
                        <div className="flex items-center gap-3 mb-2">
                          <span className="text-base font-black text-white tracking-tight">{tx.merchant}</span>
                          <span className="px-2 py-0.5 text-[10px] font-mono text-slate-500 border border-white/5 rounded-md bg-black/40">#{tx.id}</span>
                          {isCritical && <ShieldAlert className="w-4 h-4 text-rose-600 animate-pulse" />}
                        </div>
                        <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                          <span className="text-xs font-bold text-emerald-400 bg-emerald-400/10 px-3 py-1 rounded-full border border-emerald-400/20">
                            {tx.activityType === 'transaction' ? `$${tx.amount.toLocaleString()}` : 'AUTH EVENT'}
                          </span>
                          <span className="text-[10px] text-amber-400/90 font-mono flex items-center gap-1.5 uppercase font-bold" title="Transaction Timestamp">
                            <Clock className="w-3.5 h-3.5 text-amber-400" /> {tx.time ? `${tx.date || ''} ${tx.time}` : new Date(tx.timestamp).toLocaleString()}
                          </span>
                          <span className="text-[10px] text-emerald-400/90 font-mono flex items-center gap-1.5 uppercase font-bold" title="Transaction IP Address">
                            <Globe className="w-3.5 h-3.5 text-emerald-400" /> {decryptTxField(tx, 'ipAddress')}
                          </span>
                          <span className="text-[10px] text-slate-300 uppercase font-bold flex items-center gap-1.5" title="Transaction Geographic Location">
                            <MapPin className="w-3.5 h-3.5 text-blue-400" /> {decryptTxField(tx, 'location')}
                          </span>
                        </div>
                      </div>
                    </div>
                    {canInvestigate && (
                      <button 
                        onClick={() => onAnalyze(tx)}
                        className="flex items-center gap-3 px-8 py-3 rounded-2xl bg-white/5 hover:bg-emerald-500 hover:text-black transition-all text-xs font-black uppercase tracking-widest border border-white/10 active:scale-95 shadow-xl group-hover:shadow-emerald-500/20"
                      >
                        Investigate <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </button>
                    )}
                  </div>
                );
              }) : (
                <div className="p-24 flex flex-col items-center justify-center text-slate-600 gap-4">
                   <ShieldCheck className="w-16 h-16 opacity-5" />
                   <p className="text-sm uppercase font-black tracking-widest text-slate-700">No cases in high-priority queue</p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
};
