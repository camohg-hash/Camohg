import React from 'react';
import { motion } from 'motion/react';
import { FundFlow } from '../../types';
import { ArrowRight, AlertTriangle, Landmark, TrendingUp, User } from 'lucide-react';

interface AmlRouteVisualizerProps {
  routes: FundFlow[];
}

export const AmlRouteVisualizer: React.FC<AmlRouteVisualizerProps> = ({ routes }) => {
  if (!routes || routes.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-slate-500 border border-dashed border-slate-800 rounded-xl bg-slate-950/20">
        <TrendingUp className="w-8 h-8 mb-2 opacity-20" />
        <span className="text-[10px] font-black uppercase tracking-widest">No Flow Data Available</span>
      </div>
    );
  }

  // Group nodes and edges
  const nodes = new Set<string>();
  routes.forEach(r => {
    nodes.add(r.source);
    nodes.add(r.target);
  });

  // Route visualization logic below

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between mb-2">
        <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest flex items-center gap-2">
          <Landmark className="w-3 h-3 text-amber-500" />
          Neural Flow Tracing
        </h4>
        <div className="flex gap-4">
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]" />
            <span className="text-[8px] font-black text-slate-500 uppercase tracking-tighter">High Risk</span>
          </div>
          <div className="flex items-center gap-1.5">
            <div className="w-1.5 h-1.5 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]" />
            <span className="text-[8px] font-black text-slate-500 uppercase tracking-tighter">Verified</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3">
        {routes.map((route, i) => (
          <motion.div
            key={route.id}
            initial={{ opacity: 0, x: -10 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.1 }}
            className={`group relative flex items-center gap-4 p-4 rounded-xl border transition-all ${
              route.riskScore > 80 
                ? 'bg-rose-500/5 border-rose-500/20 hover:border-rose-500/40' 
                : 'bg-slate-900/50 border-slate-800 hover:border-slate-700'
            }`}
          >
            {/* Intensity Bar */}
            <div 
              className={`absolute left-0 top-1/2 -translate-y-1/2 w-1 h-2/3 rounded-r-full transition-all ${
                route.riskScore > 80 ? 'bg-rose-500' : route.riskScore > 50 ? 'bg-amber-500' : 'bg-emerald-500'
              }`} 
            />

            <div className="flex-1 flex items-center justify-between min-w-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  route.riskScore > 80 ? 'bg-rose-500/10 text-rose-500' : 'bg-slate-800 text-slate-400'
                }`}>
                  <User className="w-4 h-4" />
                </div>
                <div className="truncate">
                  <div className="text-[10px] font-black text-white uppercase truncate">{route.source}</div>
                  <div className="text-[8px] font-mono text-slate-500 uppercase">Origin Node</div>
                </div>
              </div>

              <div className="flex flex-col items-center px-4 shrink-0">
                <div className="flex items-center gap-1 mb-1">
                  <div className="h-[1px] w-8 bg-gradient-to-r from-transparent via-slate-700 to-transparent" />
                  <ArrowRight className={`w-4 h-4 ${route.riskScore > 80 ? 'text-rose-500' : 'text-slate-600'}`} />
                  <div className="h-[1px] w-8 bg-gradient-to-r from-transparent via-slate-700 to-transparent" />
                </div>
                <div className={`text-[9px] font-black italic tracking-tighter ${
                  route.riskScore > 80 ? 'text-rose-400' : 'text-slate-400'
                }`}>
                  ${route.amount.toLocaleString()}
                </div>
              </div>

              <div className="flex items-center gap-3 text-right min-w-0">
                <div className="truncate">
                  <div className="text-[10px] font-black text-white uppercase truncate">{route.target}</div>
                  <div className="text-[8px] font-mono text-slate-500 uppercase">Target Node</div>
                </div>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                  route.riskScore > 90 ? 'bg-rose-600/20 text-rose-500 border border-rose-500/30 animate-pulse' : 'bg-slate-800 text-slate-400'
                }`}>
                  {route.riskScore > 90 ? <AlertTriangle className="w-4 h-4" /> : <Landmark className="w-4 h-4" />}
                </div>
              </div>
            </div>

            {/* Risk Badge */}
            <div className={`hidden sm:flex flex-col items-end shrink-0 pl-4 border-l border-white/5`}>
              <div className="text-[8px] font-black text-slate-500 uppercase mb-0.5">Risk Score</div>
              <div className={`text-sm font-black italic ${
                route.riskScore > 80 ? 'text-rose-500' : route.riskScore > 50 ? 'text-amber-500' : 'text-emerald-500'
              }`}>
                {route.riskScore}%
              </div>
            </div>
          </motion.div>
        ))}
      </div>

      <div className="bg-slate-950/40 rounded-xl p-4 border border-slate-800/50">
        <div className="flex items-center justify-between mb-4">
          <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Route Analysis Summary</span>
          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full ${
            routes.some(r => r.riskScore > 90) ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20' : 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
          }`}>
            {routes.some(r => r.riskScore > 90) ? 'SUSPICIOUS_LAYERING_DETECTED' : 'STANDARD_FLOW'}
          </span>
        </div>
        <p className="text-[10px] text-slate-400 leading-relaxed font-medium">
          Forensic analysis detects funds moving through <span className="text-white font-bold">{routes.length} nodes</span> with an average risk coefficient of 
          <span className="text-amber-500 font-bold ml-1">
            {(routes.reduce((acc, r) => acc + r.riskScore, 0) / routes.length).toFixed(1)}%
          </span>. 
          {routes.some(r => r.riskScore > 90) && " Significant evidence of potential layering and integration detected. High correlation with known smurfing patterns."}
        </p>
      </div>
    </div>
  );
};
