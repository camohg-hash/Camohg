import React from 'react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell, Legend
} from 'recharts';
import { 
  TrendingUp, 
  BarChart3, 
  PieChart as PieChartIcon, 
  Download,
  Eye,
  EyeOff
} from 'lucide-react';
import { Transaction, DashboardStats, TransactionStatus } from '../../types';

interface ReportingPageProps {
  transactions: Transaction[];
  stats: DashboardStats;
  hideClosed: boolean;
  onToggleHideClosed: () => void;
}

export const ReportingPage: React.FC<ReportingPageProps> = ({ 
  transactions, 
  stats, 
  hideClosed, 
  onToggleHideClosed 
}) => {
  // Logic from App.tsx
  const data = React.useMemo(() => {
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
    <main className="max-w-[1600px] mx-auto p-8 space-y-12 animate-in fade-in duration-700">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tight">Executive Intelligence</h2>
          <p className="text-xs text-slate-500 uppercase font-bold tracking-[0.3em] mt-1">Aggregated Forensic Reporting & Audit Trail</p>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={onToggleHideClosed}
            className={`flex items-center gap-2 px-6 py-3 rounded-2xl border transition-all text-xs font-black uppercase tracking-widest active:scale-95 ${hideClosed ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'}`}
          >
            {hideClosed ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            {hideClosed ? 'Active Protocols Only' : 'Unified Audit Stream'}
          </button>
          <button className="flex items-center gap-2 px-6 py-3 rounded-2xl bg-blue-500 hover:bg-blue-400 text-black text-xs font-black uppercase tracking-widest transition-all active:scale-95 shadow-xl shadow-blue-500/10">
            <Download className="w-4 h-4" /> Export Audit Bundle
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <section className="bg-white/5 border border-white/10 rounded-[2.5rem] p-8 shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/5 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2"></div>
          <div className="flex items-center gap-4 mb-8">
            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500">
              <TrendingUp className="w-6 h-6" />
            </div>
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">Total volume</h3>
          </div>
          <div className="text-5xl font-black text-white tabular-nums tracking-tighter mb-2 italic">
            {stats.total.toLocaleString()}
          </div>
          <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Total analyzed activities</p>
        </section>

        <section className="bg-white/5 border border-white/10 rounded-[2.5rem] p-8 shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-amber-500/5 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2"></div>
          <div className="flex items-center gap-4 mb-8">
            <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/20 text-amber-500">
              <PieChartIcon className="w-6 h-6" />
            </div>
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">Flagged Events</h3>
          </div>
          <div className="text-5xl font-black text-amber-500 tabular-nums tracking-tighter mb-2 italic">
            {stats.flagged.toLocaleString()}
          </div>
          <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Requiring human oversight</p>
        </section>

        <section className="bg-white/5 border border-white/10 rounded-[2.5rem] p-8 shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-rose-500/5 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2"></div>
          <div className="flex items-center gap-4 mb-8">
            <div className="p-3 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500">
              <BarChart3 className="w-6 h-6" />
            </div>
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">Auto-Blocked</h3>
          </div>
          <div className="text-5xl font-black text-rose-500 tabular-nums tracking-tighter mb-2 italic">
            {stats.blocked.toLocaleString()}
          </div>
          <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest">Threats neutralized by A+</p>
        </section>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        <div className="bg-white/5 border border-white/10 rounded-[2.5rem] p-10 shadow-2xl">
          <h3 className="text-xl font-black uppercase tracking-tight text-white mb-10 flex items-center gap-3">
            <div className="w-2 h-6 bg-emerald-500 rounded-full" />
            Platform Efficacy Distribution
          </h3>
          <div className="h-[400px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  cx="50%"
                  cy="50%"
                  innerRadius={100}
                  outerRadius={140}
                  paddingAngle={8}
                  dataKey="value"
                  stroke="none"
                >
                  {data.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0a0a0c', border: '1px solid #ffffff10', borderRadius: '1.5rem', padding: '1.5rem', fontSize: '12px' }}
                  itemStyle={{ fontWeight: '900', textTransform: 'uppercase' }}
                />
                <Legend 
                  verticalAlign="middle" 
                  align="right" 
                  layout="vertical"
                  iconType="circle"
                  wrapperStyle={{ paddingLeft: '40px', fontSize: '10px', color: '#64748b', fontWeight: '900', textTransform: 'uppercase', letterSpacing: '0.1em' }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-[2.5rem] p-10 shadow-2xl">
          <h3 className="text-xl font-black uppercase tracking-tight text-white mb-10 flex items-center gap-3">
            <div className="w-2 h-6 bg-blue-500 rounded-full" />
            Temporal Threat Correlation
          </h3>
          <div className="h-[400px]">
             <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#ffffff05" />
                  <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                  <Tooltip 
                    cursor={{ fill: '#ffffff05' }}
                    contentStyle={{ backgroundColor: '#0a0a0c', border: '1px solid #ffffff10', borderRadius: '1.5rem', padding: '1rem', fontSize: '12px' }}
                  />
                  <Bar dataKey="value" radius={[12, 12, 0, 0]} barSize={80}>
                     {data.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} fillOpacity={0.8} />
                    ))}
                  </Bar>
                </BarChart>
             </ResponsiveContainer>
          </div>
        </div>
      </div>

      <section className="bg-white/5 border border-white/10 rounded-[2.5rem] overflow-hidden shadow-2xl">
        <div className="p-10 border-b border-white/5 flex items-center justify-between bg-white/[0.01]">
          <div>
            <h3 className="text-xl font-black uppercase text-white tracking-tight italic">Forensic Summary Log</h3>
            <p className="text-[10px] text-slate-500 uppercase font-bold tracking-widest mt-1">High-Confidence system alerts & auto-actions</p>
          </div>
          <div className="text-[10px] font-black uppercase text-emerald-500 px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
            System uptime: 100.00%
          </div>
        </div>
        <div className="divide-y divide-white/5">
           {transactions.slice(0, 10).map(tx => (
             <div key={tx.id} className="p-6 flex items-center justify-between hover:bg-white/[0.02] transition-all">
                <div className="flex items-center gap-6">
                   <div className={`w-2 h-10 rounded-full ${tx.status === TransactionStatus.APPROVED ? 'bg-emerald-500' : tx.status === TransactionStatus.FLAGGED ? 'bg-amber-500' : 'bg-rose-500'}`} />
                   <div>
                      <div className="text-sm font-black text-white uppercase tracking-tight">{tx.merchant}</div>
                      <div className="text-[10px] text-slate-500 uppercase font-bold tracking-widest mt-0.5">{tx.id} • {tx.type} • {tx.userId}</div>
                   </div>
                </div>
                <div className="text-right">
                   <div className="text-sm font-black text-white">${tx.amount.toLocaleString()}</div>
                   <div className="text-[10px] text-slate-500 uppercase font-black tracking-widest mt-0.5">{new Date(tx.timestamp).toLocaleString()}</div>
                </div>
             </div>
           ))}
        </div>
      </section>
    </main>
  );
};
