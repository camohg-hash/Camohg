import React from 'react';
import { ShieldCheck, Scale, ClipboardCheck, UserX, FileText, Share2, FileWarning, XCircle, CheckCircle2 } from 'lucide-react';
import { ComplianceStatus, DataSubjectRequest } from '../../types';

export const ComplianceDashboard = ({ 
  complianceData, 
  dsrRequests, 
  onProcessDSR 
}: { 
  complianceData: ComplianceStatus[], 
  dsrRequests: DataSubjectRequest[],
  onProcessDSR: (id: string, status: DataSubjectRequest['status']) => void
}) => {
  return (
    <main className="max-w-[1600px] mx-auto p-6 animate-in fade-in duration-500 space-y-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tight mb-2">Legal & Regulatory Compliance</h2>
          <p className="text-xs text-slate-500 uppercase font-bold tracking-widest">Framework Adherence & Data Subject Rights Protocol</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-500" />
            <div>
              <div className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">Overall Status</div>
              <div className="text-xs font-bold text-white">COMPLIANT</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Framework Status */}
        <section className="bg-white/5 border border-white/5 rounded-3xl p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-8">
            <Scale className="w-6 h-6 text-blue-400" />
            <h3 className="text-lg font-black text-white uppercase tracking-tight">Framework Adherence</h3>
          </div>
          <div className="space-y-6">
            {complianceData.map((framework) => (
              <div key={framework.id} className="p-6 rounded-2xl bg-black/40 border border-white/5 hover:border-white/10 transition-all group">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-center">
                      <ClipboardCheck className="w-6 h-6 text-emerald-500" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-white uppercase tracking-widest">{framework.framework}</h4>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">Last Audit: {new Date(framework.lastAudit).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-[10px] font-black uppercase px-3 py-1 rounded-full ${framework.status === 'Compliant' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'}`}>
                      {framework.status}
                    </div>
                    <div className="text-xs font-mono text-slate-400 mt-1">{framework.score}% Score</div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
                  {framework.controls.map((control) => (
                    <div key={control.id} className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{control.id}</span>
                        <span className="text-[10px] font-bold text-slate-300">{control.name}</span>
                      </div>
                      <div className={`w-2 h-2 rounded-full ${control.status === 'Pass' ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]'}`} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Data Subject Requests (GDPR) */}
        <section className="bg-white/5 border border-white/5 rounded-3xl p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-8">
            <UserX className="w-6 h-6 text-purple-400" />
            <h3 className="text-lg font-black text-white uppercase tracking-tight">Data Subject Requests (DSR)</h3>
          </div>
          <div className="space-y-4">
            {dsrRequests.map((request) => (
              <div key={request.id} className="p-5 rounded-2xl bg-black/40 border border-white/5 flex items-center justify-between group">
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-xl ${request.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'}`}>
                    {request.type === 'Deletion' ? <UserX className="w-5 h-5" /> : request.type === 'Access' ? <FileText className="w-5 h-5" /> : <Share2 className="w-5 h-5" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">{request.type} Request</span>
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{request.id}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">User: {request.userId} • Requested: {new Date(request.requestedAt).toLocaleDateString()}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {request.status === 'Pending' ? (
                    <>
                      <button 
                        onClick={() => onProcessDSR(request.id, 'Completed')}
                        className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black text-[10px] font-black uppercase tracking-widest rounded-lg transition-all active:scale-95"
                      >
                        Execute
                      </button>
                      <button 
                        onClick={() => onProcessDSR(request.id, 'Rejected')}
                        className="px-4 py-2 bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-500 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all border border-transparent hover:border-rose-500/30"
                      >
                        Reject
                      </button>
                    </>
                  ) : (
                    <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 border border-white/5">
                      {request.status === 'Completed' ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <XCircle className="w-3.5 h-3.5 text-rose-500" />}
                      <span className={`text-[10px] font-black uppercase tracking-widest ${request.status === 'Completed' ? 'text-emerald-500' : 'text-rose-500'}`}>{request.status}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-12 p-6 rounded-2xl bg-blue-500/5 border border-blue-500/20">
            <div className="flex items-center gap-3 mb-4">
              <FileWarning className="w-5 h-5 text-blue-400" />
              <h4 className="text-xs font-black text-white uppercase tracking-widest">Compliance Advisory</h4>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              All Data Subject Requests must be processed within 30 days under GDPR Article 12. 
              Execution of "Deletion" requests triggers an automated purge of all forensic logs associated with the User ID across all unified connectors.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
};
