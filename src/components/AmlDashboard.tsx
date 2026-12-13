import React, { useState } from 'react';
import { 
  ShieldCheck, 
  FileWarning, 
  Users, 
  Search, 
  Scale, 
  Globe, 
  AlertTriangle,
  ExternalLink,
  Filter,
  CheckCircle2,
  Clock,
  History,
  FileText,
  UserCheck,
  TrendingUp
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AmlCase, AmlStats } from '../../types';

import { AmlRouteVisualizer } from './AmlRouteVisualizer';

interface AmlDashboardProps {
  cases: AmlCase[];
  stats: AmlStats;
  onUpdateCase: (caseId: string, status: AmlCase['status']) => void;
  onFileSar: (caseId: string) => void;
}

export const AmlDashboard: React.FC<AmlDashboardProps> = ({ cases, stats, onUpdateCase, onFileSar }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);

  const filteredCases = cases.filter(c => 
    c.userName.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.userId.toLowerCase().includes(searchTerm.toLowerCase()) ||
    c.id.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const selectedCase = cases.find(c => c.id === selectedCaseId);

  const getRiskColor = (risk: AmlCase['riskLevel']) => {
    switch (risk) {
      case 'Critical': return 'text-rose-500 border-rose-500/30 bg-rose-500/10';
      case 'High': return 'text-orange-500 border-orange-500/30 bg-orange-500/10';
      case 'Medium': return 'text-amber-500 border-amber-500/30 bg-amber-500/10';
      default: return 'text-emerald-500 border-emerald-500/30 bg-emerald-500/10';
    }
  };

  const getStatusIcon = (status: AmlCase['status']) => {
    switch (status) {
      case 'SAR Filed': return <FileText className="w-4 h-4 text-rose-500" />;
      case 'Cleared': return <CheckCircle2 className="w-4 h-4 text-emerald-500" />;
      case 'Flagged': return <FileWarning className="w-4 h-4 text-orange-500" />;
      case 'Under Investigation': return <Clock className="w-4 h-4 text-blue-500" />;
      default: return <History className="w-4 h-4 text-slate-500" />;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* AML Header Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {[
          { label: 'Active Investigations', value: stats.activeInvestigations, icon: Scale, color: 'text-blue-500' },
          { label: 'SARs Filed (MTD)', value: stats.sarFiledCount, icon: FileWarning, color: 'text-rose-500' },
          { label: 'Flagged Volume', value: `$${(stats.flaggedVolume / 1000000).toFixed(1)}M`, icon: Globe, color: 'text-amber-500' },
          { label: 'Money Laundering Risk', value: `${(stats.totalLaunderingRisk * 100).toFixed(1)}%`, icon: AlertTriangle, color: 'text-orange-500' }
        ].map((stat, i) => (
          <div key={i} className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-4 rounded-2xl">
            <div className="flex justify-between items-start mb-2">
              <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">{stat.label}</span>
              <stat.icon className={`w-4 h-4 ${stat.color}`} />
            </div>
            <div className="text-2xl font-black text-white italic">{stat.value}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Case List */}
        <div className="col-span-12 lg:col-span-4 space-y-4">
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-blue-500 transition-colors" />
            <input 
              type="text" 
              placeholder="SEARCH ENTITIES / CASES..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full bg-slate-950 border border-slate-800 rounded-xl py-2.5 pl-10 pr-4 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-blue-500/50 transition-all font-mono"
            />
          </div>

          <div className="bg-slate-900/50 border border-slate-800 rounded-2xl overflow-hidden">
            <div className="p-4 border-b border-slate-800 bg-slate-900/80 flex justify-between items-center">
              <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Compliance Queue</h3>
              <Filter className="w-3 h-3 text-slate-500 hover:text-white cursor-pointer transition-colors" />
            </div>
            <div className="max-h-[600px] overflow-y-auto custom-scrollbar">
              {filteredCases.map(amlCase => (
                <button
                  key={amlCase.id}
                  onClick={() => setSelectedCaseId(amlCase.id)}
                  className={`w-full p-4 border-b border-slate-800/50 text-left transition-all hover:bg-slate-800/50 ${selectedCaseId === amlCase.id ? 'bg-blue-500/5 border-l-2 border-l-blue-500' : ''}`}
                >
                  <div className="flex justify-between items-start mb-1">
                    <span className="text-xs font-bold text-white tracking-tight">{amlCase.userName}</span>
                    <span className={`text-[8px] font-black uppercase px-1.5 py-0.5 border rounded ${getRiskColor(amlCase.riskLevel)}`}>
                      {amlCase.riskLevel}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 text-[9px] text-slate-500 font-mono">
                    <span className="uppercase">{amlCase.id}</span>
                    <span>•</span>
                    <span>${amlCase.totalVolume.toLocaleString()}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Case Details */}
        <div className="col-span-12 lg:col-span-8">
          <AnimatePresence mode="wait">
            {selectedCase ? (
              <motion.div
                key={selectedCase.id}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="bg-slate-900/50 border border-slate-800 rounded-2xl overflow-hidden h-full flex flex-col"
              >
                <div className="p-6 border-b border-slate-800 bg-gradient-to-r from-slate-900 to-transparent">
                  <div className="flex flex-wrap justify-between items-start gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 uppercase tracking-tighter text-[10px] font-black text-blue-500 italic mb-1">
                        <Scale className="w-3 h-3" />
                        Regulatory Oversight Portal
                      </div>
                      <h2 className="text-2xl font-black text-white italic tracking-tighter uppercase">{selectedCase.userName}</h2>
                      <div className="flex items-center gap-3 text-[10px] text-slate-500 font-mono font-bold">
                        <span>ENTITY_ID: {selectedCase.userId}</span>
                        <span>•</span>
                        <span>CASE_REF: {selectedCase.id}</span>
                      </div>
                    </div>
                    <div className="flex gap-2">
                      <button 
                        onClick={() => onFileSar(selectedCase.id)}
                        disabled={selectedCase.status === 'SAR Filed'}
                        className="px-4 py-2 bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-[10px] font-black uppercase tracking-widest rounded-lg flex items-center gap-2 transition-all shadow-lg shadow-rose-900/20 active:scale-95"
                      >
                        <FileText className="w-3 h-3" />
                        {selectedCase.status === 'SAR Filed' ? 'SAR FILED' : 'FILE SAR REPORT'}
                      </button>
                      <button className="p-2 border border-slate-700 hover:border-slate-500 rounded-lg text-slate-400 hover:text-white transition-all">
                        <ExternalLink className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="p-6 grid grid-cols-1 md:grid-cols-3 gap-6 flex-grow">
                  {/* Risk Profile */}
                  <div className="space-y-6 md:col-span-1">
                    <div className="bg-slate-950/50 rounded-xl p-4 border border-slate-800/50">
                      <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4">Risk Architecture</h4>
                      <div className="space-y-4">
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-slate-400">PEP Status</span>
                          {selectedCase.pepStatus ? (
                            <span className="text-rose-500 font-black uppercase italic">Politically Exposed</span>
                          ) : (
                            <span className="text-emerald-500 font-black uppercase italic">Clear</span>
                          )}
                        </div>
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-slate-400">Sanction Match</span>
                          {selectedCase.sanctionMatch ? (
                            <span className="text-rose-500 font-black uppercase italic animate-pulse">MATCH DETECTED</span>
                          ) : (
                            <span className="text-emerald-500 font-black uppercase italic">Negative</span>
                          )}
                        </div>
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-slate-400">KYC Verification</span>
                          <span className="text-blue-500 font-black uppercase italic flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" /> Level 3
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="bg-slate-950/50 rounded-xl p-4 border border-slate-800/50">
                      <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4">Operational Status</h4>
                      <div className="space-y-3">
                        <select 
                          value={selectedCase.status}
                          onChange={(e) => onUpdateCase(selectedCase.id, e.target.value as AmlCase['status'])}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg py-2 px-3 text-[10px] font-black uppercase tracking-widest text-slate-200 outline-none focus:border-blue-500 transition-colors"
                        >
                          <option value="Pending">Pending Review</option>
                          <option value="Flagged">Flagged</option>
                          <option value="Under Investigation">Under Investigation</option>
                          <option value="SAR Filed" disabled>SAR Filed</option>
                          <option value="Cleared">Cleared / No Issue</option>
                        </select>
                        <div className="flex items-center gap-2 p-2 bg-slate-900/50 rounded-lg">
                          {getStatusIcon(selectedCase.status)}
                          <span className="text-[10px] font-black text-slate-300 uppercase tracking-widest">{selectedCase.status}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Indicators & Analysis */}
                    <div className="md:col-span-2 space-y-6">
                      {/* Fund Routes Visualization */}
                      <AmlRouteVisualizer routes={selectedCase.flowRoutes || []} />

                      <div>
                        <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <Users className="w-3 h-3 text-blue-500" />
                        FinCEN Intelligence Indicators
                      </h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {selectedCase.indicators.map((indicator, i) => (
                          <div key={i} className="bg-slate-900/80 border border-slate-800 p-3 rounded-xl flex items-center gap-3">
                            <AlertTriangle className="w-4 h-4 text-amber-500 flex-shrink-0" />
                            <span className="text-xs text-slate-300 font-medium leading-tight">{indicator}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="bg-slate-950/50 rounded-xl p-5 border border-slate-800/50">
                      <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-4 flex items-center gap-2">
                        <TrendingUp className="w-3 h-3 text-emerald-500" />
                        Transactional Fingerprint
                      </h4>
                      <div className="grid grid-cols-2 gap-8">
                        <div>
                          <div className="text-[10px] text-slate-500 uppercase mb-1">Concentration Volume</div>
                          <div className="text-xl font-black text-white italic tracking-tighter">${selectedCase.totalVolume.toLocaleString()}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500 uppercase mb-1">Layering Frequency</div>
                          <div className="text-xl font-black text-white italic tracking-tighter">{selectedCase.transactionCount} Events</div>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                        <History className="w-3 h-3 text-slate-500" />
                        Analyst Action Log
                      </h4>
                      <div className="space-y-2 max-h-[150px] overflow-y-auto custom-scrollbar">
                        {selectedCase.notes.map((note, i) => (
                          <div key={i} className="text-[10px] p-2 bg-slate-950/30 border-l-2 border-slate-700 text-slate-400 font-mono">
                            {note}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="p-4 border-t border-slate-800 bg-slate-950/50 flex justify-between items-center">
                  <div className="flex items-center gap-2">
                    <UserCheck className="w-3.5 h-3.5 text-blue-500" />
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Assigned: {selectedCase.assignedAnalyst || 'Unassigned Queue'}</span>
                  </div>
                  <span className="text-[10px] font-mono text-slate-600">LAST_AUTO_SCAN: {new Date(selectedCase.updatedAt).toLocaleTimeString()}</span>
                </div>
              </motion.div>
            ) : (
              <div className="h-full bg-slate-900/30 border border-dashed border-slate-800 rounded-2xl flex flex-col items-center justify-center text-slate-600 p-12 text-center">
                <Scale className="w-16 h-16 mb-4 opacity-20" />
                <h3 className="text-xl font-black uppercase tracking-tighter italic mb-2">Select Compliance Target</h3>
                <p className="text-sm max-w-xs font-medium">Select a case from the AML Queue to initiate deep forensics and regulatory reporting.</p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
