import React from 'react';
import { 
  Shield, 
  Send,
  Lock,
  Eye,
  History
} from 'lucide-react';
import { DlpEvent } from '../../types';

interface DlpMonitorDashboardProps {
  events: DlpEvent[];
  onSimulate: (type: DlpEvent['type'], content: string, destination: string) => void;
  onOpenDesigner: () => void;
}

export const DlpMonitorDashboard: React.FC<DlpMonitorDashboardProps> = ({ 
  events, 
  onSimulate,
  onOpenDesigner
}) => {
  return (
    <main className="max-w-[1600px] mx-auto p-6 animate-in fade-in duration-500 space-y-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tight flex items-center gap-3">
            <Shield className="w-8 h-8 text-emerald-500" /> Data Loss Prevention
          </h2>
          <p className="text-xs text-slate-500 uppercase font-bold tracking-widest mt-1">Exfiltration Monitoring & Automated Redaction</p>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={() => onSimulate('SSN', 'My SSN is 123-45-6789', 'External API')}
            className="px-4 py-2 bg-rose-500/10 hover:bg-rose-500/20 text-rose-500 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all border border-rose-500/20"
          >
            Simulate Leak
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <section className="lg:col-span-2 space-y-6">
          <div className="bg-white/5 border border-white/10 rounded-3xl overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-white/5 bg-white/5 flex items-center justify-between">
              <h3 className="text-[10px] font-black text-white uppercase tracking-widest flex items-center gap-2">
                <History className="w-4 h-4 text-emerald-500" /> DLP Audit Stream
              </h3>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Real-Time Inspection active</span>
              </div>
            </div>
            <div className="max-h-[600px] overflow-y-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-white/5 bg-white/5">
                    <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Type</th>
                    <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Destination</th>
                    <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Action</th>
                    <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Confidence</th>
                  </tr>
                </thead>
                <tbody>
                  {events.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="p-20 text-center text-slate-600 uppercase font-black italic">No interception events captured</td>
                    </tr>
                  ) : (
                    events.map((ev) => (
                      <tr key={ev.id} className="border-b border-white/5 hover:bg-white/5 transition-colors group">
                        <td className="p-4">
                           <div className="flex items-center gap-3">
                              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-500"><Lock className="w-3.5 h-3.5" /></div>
                              <span className="text-sm font-bold text-white uppercase tracking-tight">{ev.type}</span>
                           </div>
                        </td>
                        <td className="p-4">
                          <span className="text-[10px] text-slate-400 font-mono">{ev.destination}</span>
                        </td>
                        <td className="p-4">
                          <span className="px-2 py-1 rounded-full bg-emerald-500 text-black text-[8px] font-black uppercase tracking-widest">Redacted</span>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center gap-2">
                             <div className="flex-1 h-1 bg-white/10 rounded-full overflow-hidden">
                                <div className="h-full bg-emerald-500" style={{ width: `${ev.confidence * 100}%` }} />
                             </div>
                             <span className="text-[9px] font-bold text-emerald-500 italic">{(ev.confidence * 100).toFixed(0)}%</span>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <aside className="space-y-6">
          <div className="bg-white/5 border border-white/10 rounded-3xl p-8 shadow-2xl">
            <h3 className="text-xs font-black text-white uppercase tracking-widest mb-6 flex items-center gap-2">
              <Eye className="w-4 h-4 text-blue-400" /> Active Inspection Engines
            </h3>
            <div className="space-y-4">
               {[
                 { name: 'PII_REDACTOR', status: 'Enforcing', score: 99.8 },
                 { name: 'SECRET_SCANNER', status: 'Enforcing', score: 99.4 },
                 { name: 'CUSTOM_REGEX', status: 'Monitoring', score: 100 },
               ].map(engine => (
                 <div key={engine.name} className="p-4 rounded-2xl bg-black/20 border border-white/5">
                    <div className="flex items-center justify-between mb-2">
                       <span className="text-[10px] font-black text-white uppercase tracking-widest">{engine.name}</span>
                       <span className={`text-[8px] font-black px-2 py-0.5 rounded ${engine.status === 'Enforcing' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-blue-500/10 text-blue-500'}`}>{engine.status}</span>
                    </div>
                    <div className="text-[9px] text-slate-500 font-bold italic text-right">Confidence: {engine.score}%</div>
                 </div>
               ))}
            </div>
          </div>

          <div className="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-3xl p-8 text-white shadow-2xl relative overflow-hidden group hover:scale-[1.02] transition-transform">
             <div className="relative z-10">
                <Shield className="w-10 h-10 mb-4 opacity-50" />
                <h4 className="text-xl font-black uppercase tracking-tight italic mb-2">Policy Designer</h4>
                <p className="text-[10px] font-medium uppercase tracking-widest leading-relaxed">Construct sophisticated exfiltration guardrails using A+ regex clusters.</p>
                <button 
                  onClick={onOpenDesigner}
                  className="mt-6 flex items-center gap-2 text-[10px] font-black uppercase tracking-widest group-hover:gap-3 transition-all"
                >
                  Configure <Send className="w-3.5 h-3.5" />
                </button>
             </div>
             <div className="absolute top-0 right-0 w-48 h-48 bg-white/10 blur-3xl rounded-full translate-x-1/2 -translate-y-1/2 group-hover:scale-150 transition-transform duration-700"></div>
          </div>
        </aside>
      </div>
    </main>
  );
};
