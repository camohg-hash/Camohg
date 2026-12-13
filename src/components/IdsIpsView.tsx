import React from 'react';
import { 
  RefreshCcw, 
  Radar, 
  Activity, 
  ShieldX, 
  CheckCircle2,
  Trash2
} from 'lucide-react';
import { IntrusionEvent, IdsRule } from '../../types';

interface IdsIpsViewProps {
  events: IntrusionEvent[];
  rules: IdsRule[];
  onSimulate: () => void;
  isSimulating: boolean;
  onRemoveAll: () => void;
}

export const IdsIpsView: React.FC<IdsIpsViewProps> = ({ events, rules, onSimulate, isSimulating, onRemoveAll }) => {
  return (
    <main className="flex-grow p-8 overflow-y-auto custom-scrollbar animate-in fade-in duration-700">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex items-center justify-between">
          <div>
            <h1 className="text-4xl font-black text-white tracking-tighter mb-2">INTRUSION <span className="text-emerald-500">DETECTION</span></h1>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">Real-time network behavior analysis and automated threat prevention</p>
          </div>
          <button 
            onClick={onSimulate}
            disabled={isSimulating}
            className={`px-8 py-3 rounded-2xl font-black uppercase text-xs tracking-widest transition-all flex items-center gap-3 ${
              isSimulating ? 'bg-emerald-500/20 text-emerald-400 cursor-not-allowed' : 'bg-emerald-500 text-black hover:bg-emerald-400 shadow-[0_0_20px_rgba(16,185,129,0.3)]'
            }`}
          >
            {isSimulating ? <RefreshCcw className="w-4 h-4 animate-spin" /> : <Radar className="w-4 h-4" />}
            {isSimulating ? 'Analyzing Traffic...' : 'Run Traffic Simulation'}
          </button>
        </header>

        <div className="grid grid-cols-12 gap-6">
          <div className="col-span-12 lg:col-span-8 space-y-6">
            <section className="bg-white/5 border border-white/10 rounded-3xl p-6">
              <div className="flex items-center justify-between mb-6">
                 <div className="flex items-center gap-2">
                   <Activity className="w-4 h-4 text-emerald-500" />
                   <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">Intrusion Events</h3>
                 </div>
                 <div className="flex items-center gap-3">
                    <button 
                      onClick={onRemoveAll}
                      disabled={events.length === 0}
                      className="flex items-center gap-1.5 text-[10px] font-black uppercase text-slate-500 hover:text-rose-500 transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      <Trash2 className="w-3 h-3" />
                      Clear Logic Trace
                    </button>
                    <span className="flex items-center gap-1.5 text-[10px] font-black uppercase text-emerald-500">
                      <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse"></div>
                      Packet Inspection Active
                    </span>
                 </div>
              </div>
              <div className="space-y-3">
                {events.length > 0 ? (
                  events.map((event) => (
                    <div key={event.id} className="flex items-center justify-between p-4 rounded-2xl bg-black/40 border border-white/5 hover:border-white/10 transition-all group">
                      <div className="flex items-center gap-4">
                        <div className={`p-2 rounded-xl ${
                          event.status === 'Blocked' ? 'bg-rose-500/20 text-rose-500' :
                          event.status === 'Mitigated' ? 'bg-amber-500/20 text-amber-500' :
                          'bg-emerald-500/20 text-emerald-500'
                        }`}>
                          {event.status === 'Blocked' ? <ShieldX className="w-4 h-4" /> : <Radar className="w-4 h-4" />}
                        </div>
                        <div>
                          <div className="text-xs font-bold text-white tracking-tight">{event.type}</div>
                          <div className="text-[10px] text-slate-500 font-medium italic">Source: {event.sourceIp} → Target: {event.targetResource}</div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={`text-[10px] font-black uppercase tracking-widest mb-1 ${
                          event.status === 'Blocked' ? 'text-rose-500' :
                          event.status === 'Mitigated' ? 'text-amber-500' :
                          'text-emerald-500'
                        }`}>{event.status}</div>
                        <div className="text-[8px] font-bold text-slate-600 uppercase tracking-widest">{new Date(event.timestamp).toLocaleTimeString()}</div>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="text-center py-20 text-slate-600 border-2 border-dashed border-white/5 rounded-3xl">
                    <CheckCircle2 className="w-12 h-12 mx-auto mb-4 opacity-10" />
                    <p className="text-xs font-bold uppercase tracking-widest">No suspicious network patterns detected</p>
                  </div>
                )}
              </div>
            </section>
          </div>

          <div className="col-span-12 lg:col-span-4 space-y-6">
            <section className="bg-white/5 border border-white/10 rounded-3xl p-6">
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-6">Prevention Rules</h3>
              <div className="space-y-4">
                {rules.map((rule) => (
                  <div key={rule.id} className="p-4 rounded-2xl bg-black/40 border border-white/5">
                    <div className="flex items-center justify-between mb-2">
                       <span className="text-xs font-black text-white">{rule.name}</span>
                       <div className={`w-8 h-4 rounded-full p-0.5 transition-colors ${rule.isEnabled ? 'bg-emerald-500/20' : 'bg-slate-700'}`}>
                          <div className={`w-3 h-3 rounded-full shadow-sm transition-transform ${rule.isEnabled ? 'translate-x-4 bg-emerald-500' : 'bg-slate-500'}`}></div>
                       </div>
                    </div>
                    <p className="text-[10px] text-slate-500 font-medium leading-relaxed mb-3">{rule.description}</p>
                    <div className="flex items-center justify-between pt-3 border-t border-white/5">
                       <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Action: {rule.action}</span>
                       {rule.threshold && <span className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">Threshold: {rule.threshold}</span>}
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="bg-white/5 border border-white/10 rounded-3xl p-6">
               <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 mb-6">Traffic Analysis</h3>
               <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-white/5 border border-white/5 text-center">
                     <div className="text-2xl font-black text-white">42.8 GB</div>
                     <div className="text-[8px] font-bold text-slate-600 uppercase">Total Inspected (24h)</div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                     <div className="p-4 rounded-2xl bg-white/5 border border-white/5 text-center">
                        <div className="text-lg font-black text-rose-500">214</div>
                        <div className="text-[8px] font-bold text-slate-600 uppercase">Blocks</div>
                     </div>
                     <div className="p-4 rounded-2xl bg-white/5 border border-white/5 text-center">
                        <div className="text-lg font-black text-emerald-500">0.03%</div>
                        <div className="text-[8px] font-bold text-slate-600 uppercase">False Positives</div>
                     </div>
                  </div>
               </div>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
};
