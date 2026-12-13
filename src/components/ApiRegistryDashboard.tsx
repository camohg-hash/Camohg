import React, { useState } from 'react';
import { Globe, Lock, ShieldAlert, AlertTriangle } from 'lucide-react';
import { ApiEndpoint } from '../../types';

export const ApiRegistryDashboard = ({ endpoints }: { endpoints: ApiEndpoint[] }) => {
  const [filter, setFilter] = useState<'All' | 'Active' | 'Deprecated' | 'Zombie' | 'Shadow'>('All');

  const filtered = endpoints.filter(ep => filter === 'All' || ep.status === filter);

  const stats = {
    total: endpoints.length,
    zombie: endpoints.filter(e => e.status === 'Zombie').length,
    shadow: endpoints.filter(e => e.status === 'Shadow').length,
    deprecated: endpoints.filter(e => e.status === 'Deprecated').length
  };

  return (
    <main className="max-w-[1600px] mx-auto p-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tight flex items-center gap-3">
            <Globe className="w-8 h-8 text-blue-500" /> Unified API Registry
          </h2>
          <p className="text-xs text-slate-500 uppercase font-bold tracking-widest mt-1">Attack Surface Management & Inventory</p>
        </div>
        <div className="flex gap-2">
          {['All', 'Active', 'Deprecated', 'Zombie', 'Shadow'].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f as any)}
              className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
                filter === f ? 'bg-blue-600 text-white' : 'bg-white/5 text-slate-400 hover:bg-white/10'
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
        <div className="p-6 rounded-3xl bg-white/5 border border-white/10">
          <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Total Endpoints</p>
          <p className="text-3xl font-black text-white">{stats.total}</p>
        </div>
        <div className="p-6 rounded-3xl bg-rose-500/10 border border-rose-500/20">
          <p className="text-[10px] font-black text-rose-400 uppercase tracking-widest mb-1">Zombie APIs</p>
          <p className="text-3xl font-black text-rose-500">{stats.zombie}</p>
        </div>
        <div className="p-6 rounded-3xl bg-amber-500/10 border border-amber-500/20">
          <p className="text-[10px] font-black text-amber-400 uppercase tracking-widest mb-1">Shadow APIs</p>
          <p className="text-3xl font-black text-amber-500">{stats.shadow}</p>
        </div>
        <div className="p-6 rounded-3xl bg-slate-500/10 border border-white/10">
          <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Deprecated</p>
          <p className="text-3xl font-black text-slate-300">{stats.deprecated}</p>
        </div>
      </div>

      <div className="bg-white/5 border border-white/10 rounded-3xl overflow-hidden">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-white/10 bg-white/5">
              <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Endpoint</th>
              <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Method</th>
              <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Status</th>
              <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Last Seen</th>
              <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest">Owner</th>
              <th className="p-4 text-[10px] font-black text-slate-500 uppercase tracking-widest text-right">Security</th>
            </tr>
          </thead>
          <tbody>
            {filtered.map((ep) => (
              <tr key={ep.id} className="border-b border-white/5 hover:bg-white/5 transition-colors group">
                <td className="p-4">
                  <div className="flex flex-col">
                    <span className="text-sm font-bold text-white font-mono">{ep.path}</span>
                    <span className="text-[10px] text-slate-500 mt-1">{ep.description}</span>
                  </div>
                </td>
                <td className="p-4">
                  <span className={`px-2 py-1 rounded text-[9px] font-black uppercase ${
                    ep.method === 'GET' ? 'bg-blue-500/20 text-blue-400' :
                    ep.method === 'POST' ? 'bg-emerald-500/20 text-emerald-400' :
                    'bg-slate-500/20 text-slate-400'
                  }`}>
                    {ep.method}
                  </span>
                </td>
                <td className="p-4">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${
                      ep.status === 'Active' ? 'bg-emerald-500 animate-pulse' :
                      ep.status === 'Deprecated' ? 'bg-slate-500' :
                      ep.status === 'Zombie' ? 'bg-rose-500' :
                      'bg-amber-500'
                    }`} />
                    <span className="text-[10px] font-bold text-white uppercase tracking-widest">{ep.status}</span>
                  </div>
                </td>
                <td className="p-4">
                  <span className="text-[10px] text-slate-400 font-mono">
                    {new Date(ep.lastAccessed).toLocaleString()}
                  </span>
                </td>
                <td className="p-4">
                  <span className="text-[10px] text-slate-400 uppercase font-bold">{ep.owner}</span>
                </td>
                <td className="p-4 text-right">
                  <div className="flex items-center justify-end gap-2">
                    {ep.isAuthenticated ? (
                      <Lock className="w-3 h-3 text-emerald-500" title="Authenticated" />
                    ) : (
                      <ShieldAlert className="w-3 h-3 text-rose-500" title="Unauthenticated" />
                    )}
                    {ep.status === 'Shadow' && (
                      <AlertTriangle className="w-3 h-3 text-amber-500" title="Shadow API Detected" />
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </main>
  );
};
