import React, { useState } from 'react';
import { 
  Target, 
  ExternalLink, 
  ShieldAlert, 
  Search, 
  Clock, 
  Link as LinkIcon,
  Tag,
  BookOpen,
  ArrowRight,
  Filter,
  Activity,
  Globe,
  Zap,
  Trash2,
  Lock,
  Shield
} from 'lucide-react';
import { ThreatActor } from '../../types';
import { motion, AnimatePresence } from 'framer-motion';

interface ThreatIntelViewProps {
  actors: ThreatActor[];
  onRemoveActor: (id: string) => void;
  onBlockActor: (id: string) => void;
  onHardenActor: (id: string) => void;
  onBlockAll: () => void;
  onOpenThreatHunting?: () => void;
}

export const ThreatIntelView: React.FC<ThreatIntelViewProps> = ({ actors, onRemoveActor, onBlockActor, onHardenActor, onBlockAll, onOpenThreatHunting }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedActorId, setSelectedActorId] = useState<string | null>(actors[0]?.id || null);
  const [isScanning, setIsScanning] = useState(false);

  const filteredActors = actors.filter(actor => 
    actor.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    actor.aliases.some(a => a.toLowerCase().includes(searchTerm.toLowerCase())) ||
    actor.targetedIndustries.some(i => i.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  const handleBlockAll = () => {
    setIsScanning(true);
    setTimeout(() => {
      onBlockAll();
      setIsScanning(false);
    }, 2000);
  };

  const selectedActor = actors.find(a => a.id === selectedActorId);

  const getSeverityColor = (severity: string) => {
    switch (severity) {
      case 'Critical': return 'text-rose-500 bg-rose-500/10 border-rose-500/20';
      case 'High': return 'text-orange-500 bg-orange-500/10 border-orange-500/20';
      case 'Medium': return 'text-amber-500 bg-amber-500/10 border-amber-500/20';
      default: return 'text-slate-500 bg-slate-500/10 border-slate-500/20';
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#020617] text-slate-300 font-sans p-6 overflow-hidden">
      {/* Header */}
      <div className="mb-8 flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2 bg-rose-500/10 rounded-lg">
              <Target className="w-6 h-6 text-rose-500" />
            </div>
            <h1 className="text-2xl font-black text-white uppercase tracking-tight italic">Threat Intent Repo</h1>
          </div>
          <p className="text-sm text-slate-500 uppercase tracking-widest font-black italic">Active Adversary Intelligence & TTP Mapping</p>
        </div>

        <div className="flex items-center gap-3">
          {onOpenThreatHunting && (
            <button
              onClick={onOpenThreatHunting}
              className="flex items-center gap-2 px-4 py-2 border border-indigo-500/40 bg-indigo-500/15 text-indigo-300 hover:bg-indigo-500/25 hover:text-white transition-all font-bold text-xs tracking-wide rounded-lg"
            >
              <Target className="w-3.5 h-3.5" />
              Threat Hunting & Containment
            </button>
          )}
          <button 
            onClick={handleBlockAll}
            disabled={isScanning || actors.length === 0}
            className={`flex items-center gap-2 px-4 py-2 border transition-all font-black text-[10px] uppercase tracking-widest italic ${
              isScanning 
              ? 'bg-rose-500/20 border-rose-500 text-rose-500' 
              : 'bg-rose-500 text-white border-rose-500 hover:bg-rose-600'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {isScanning ? (
              <>
                <div className="w-3 h-3 border-2 border-rose-500 border-t-transparent rounded-full animate-spin" />
                Neutralizing Threats...
              </>
            ) : (
              <>
                <ShieldAlert className="w-3 h-3" />
                Scan & Auto-Block All
              </>
            )}
          </button>
          <div className="relative group">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500 group-focus-within:text-rose-500 transition-colors" />
            <input 
              type="text" 
              placeholder="FILTER ACTORS..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="pl-10 pr-4 py-2 bg-slate-900 border border-slate-800 rounded-none focus:outline-none focus:border-rose-500 text-xs font-black tracking-widest uppercase transition-all w-64 italic"
            />
          </div>
          <button className="p-2 border border-slate-800 hover:border-rose-500 hover:text-rose-500 transition-all">
            <Filter className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 flex gap-6 overflow-hidden min-h-0">
        {/* Sidebar List */}
        <div className="w-80 flex flex-col gap-2 overflow-y-auto pr-2 custom-scrollbar">
          {filteredActors.map(actor => (
            <div
              key={actor.id}
              onClick={() => setSelectedActorId(actor.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  setSelectedActorId(actor.id);
                }
              }}
              role="button"
              tabIndex={0}
              className={`text-left p-4 border transition-all relative group cursor-pointer focus:outline-none focus:ring-1 focus:ring-rose-500 ${
                selectedActorId === actor.id 
                ? 'bg-slate-900 border-rose-500' 
                : 'bg-transparent border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="flex justify-between items-start mb-2">
                <span className={`text-[10px] font-black uppercase tracking-tighter px-2 py-0.5 border ${getSeverityColor(actor.severity)}`}>
                  {actor.severity}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-mono text-slate-500">{actor.id}</span>
                  {actor.isBlocked && <Lock className="w-3 h-3 text-rose-500" />}
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      onRemoveActor(actor.id);
                      if (selectedActorId === actor.id) {
                        setSelectedActorId(null);
                      }
                    }}
                    className="p-1 text-slate-600 hover:text-rose-500 transition-colors"
                    title="Remove Actor"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
              <h3 className={`text-sm font-black uppercase tracking-tight mb-1 transition-colors ${selectedActorId === actor.id ? 'text-white' : 'text-slate-400 group-hover:text-slate-200'}`}>
                {actor.name}
              </h3>
              <div className="flex flex-wrap gap-1">
                {actor.aliases.slice(0, 2).map(alias => (
                  <span key={alias} className="text-[9px] text-slate-600 uppercase font-black tracking-widest italic">{alias}</span>
                ))}
              </div>
              
              {selectedActorId === actor.id && (
                <div className="absolute right-0 top-0 bottom-0 w-1 bg-rose-500" />
              )}
            </div>
          ))}
        </div>

        {/* Detail Panel */}
        <div className="flex-1 bg-slate-900/50 border border-slate-800 flex flex-col overflow-hidden relative">
          <AnimatePresence mode="wait">
            {selectedActor ? (
              <motion.div 
                key={selectedActor.id}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="flex flex-col h-full"
              >
                {/* Profile Header */}
                <div className="p-8 border-b border-slate-800 bg-gradient-to-r from-slate-900 via-transparent to-transparent">
                  <div className="flex items-center gap-2 text-[10px] font-black text-rose-500 uppercase tracking-widest mb-2 italic">
                    <ShieldAlert className="w-3 h-3" />
                    {selectedActor.isBlocked ? 'THREAT NEUTRALIZED - IPS BLOCK ACTIVE' : 'Threat Profile Active'}
                  </div>
                  <h2 className="text-4xl font-black text-white uppercase tracking-tighter mb-4 italic leading-none">{selectedActor.name}</h2>
                  
                  <div className="flex flex-wrap gap-4 mt-6">
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] text-slate-500 uppercase font-black">Motivation</span>
                      <span className="text-xs font-black text-slate-300 uppercase italic flex items-center gap-2">
                        <Zap className="w-3 h-3 text-amber-500" />
                        {selectedActor.motivation}
                      </span>
                    </div>
                    <div className="w-px h-8 bg-slate-800 self-center" />
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] text-slate-500 uppercase font-black">Origin</span>
                      <span className="text-xs font-black text-slate-300 uppercase italic flex items-center gap-2">
                        <Globe className="w-3 h-3 text-blue-500" />
                        {selectedActor.origin || 'Unknown'}
                      </span>
                    </div>
                    <div className="w-px h-8 bg-slate-800 self-center" />
                    <div className="flex flex-col gap-1">
                      <span className="text-[10px] text-slate-500 uppercase font-black">Last Activity</span>
                      <span className="text-xs font-black text-slate-300 uppercase italic flex items-center gap-2">
                        <Clock className="w-3 h-3 text-slate-500" />
                        {new Date(selectedActor.lastActivity).toLocaleDateString()}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Profile Body */}
                <div className="flex-1 p-8 overflow-y-auto custom-scrollbar">
                  <div className="grid grid-cols-2 gap-12">
                    <div className="space-y-8">
                      {/* Description */}
                      <section>
                        <h4 className="flex items-center gap-2 text-xs font-black text-white uppercase tracking-widest mb-4 italic">
                          <BookOpen className="w-4 h-4 text-rose-500" />
                          Actor Summary
                        </h4>
                        <p className="text-sm text-slate-400 leading-relaxed font-mono">
                          {selectedActor.description}
                        </p>
                      </section>

                      {/* Aliases */}
                      <section>
                        <h4 className="flex items-center gap-2 text-xs font-black text-white uppercase tracking-widest mb-4 italic">
                          <Tag className="w-4 h-4 text-rose-500" />
                          Associated Aliases
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {selectedActor.aliases.map(alias => (
                            <span key={alias} className="px-3 py-1 bg-slate-800 border border-slate-700 text-[10px] font-black text-slate-300 uppercase tracking-widest italic">
                              {alias}
                            </span>
                          ))}
                        </div>
                      </section>

                      {/* Targeted Industries */}
                      <section>
                        <h4 className="flex items-center gap-2 text-xs font-black text-white uppercase tracking-widest mb-4 italic">
                          <Activity className="w-4 h-4 text-rose-500" />
                          Target Sectors
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {selectedActor.targetedIndustries.map(industry => (
                            <span key={industry} className="px-3 py-1 bg-rose-500/5 border border-rose-500/20 text-[10px] font-black text-rose-400 uppercase tracking-widest italic flex items-center gap-2">
                               <div className="w-1 h-1 bg-rose-500 rounded-full" />
                               {industry}
                            </span>
                          ))}
                        </div>
                      </section>
                    </div>

                    <div className="space-y-8">
                      {/* TTPs */}
                      <section>
                        <h4 className="flex items-center gap-2 text-xs font-black text-white uppercase tracking-widest mb-4 italic">
                          <Zap className="w-4 h-4 text-rose-500" />
                          Active TTPs (MITRE mapping)
                        </h4>
                        <div className="space-y-6">
                           <div>
                              <p className="text-[10px] text-slate-500 uppercase font-black mb-2 tracking-widest">Tactics</p>
                              <div className="flex flex-wrap gap-2">
                                {selectedActor.ttps.tactics.map(tactic => (
                                  <span key={tactic} className="px-2 py-1 bg-slate-900 border border-slate-800 text-[10px] font-mono text-white">
                                    {tactic}
                                  </span>
                                ))}
                              </div>
                           </div>
                           <div>
                              <p className="text-[10px] text-slate-500 uppercase font-black mb-2 tracking-widest">Techniques</p>
                              <div className="flex flex-col gap-2">
                                {selectedActor.ttps.techniques.map(tech => (
                                  <div key={tech} className="p-3 bg-slate-900/80 border border-slate-800 text-xs font-mono text-slate-400 flex items-center gap-3">
                                    <div className="p-1 bg-slate-800 rounded">
                                      <ArrowRight className="w-3 h-3 text-rose-500" />
                                    </div>
                                    {tech}
                                  </div>
                                ))}
                              </div>
                           </div>
                        </div>
                      </section>

                      {/* External Intel Links */}
                      <section>
                        <h4 className="flex items-center gap-2 text-xs font-black text-white uppercase tracking-widest mb-4 italic">
                          <LinkIcon className="w-4 h-4 text-rose-500" />
                          Intelligence Sources
                        </h4>
                        <div className="grid grid-cols-1 gap-2">
                          {selectedActor.intelLinks.map(link => (
                            <a 
                              key={link.label}
                              href={link.url}
                              target="_blank"
                              rel="noreferrer"
                              className="p-3 bg-slate-900/80 border border-slate-800 hover:border-rose-500 transition-all flex items-center justify-between group"
                            >
                              <span className="text-xs font-black text-slate-400 uppercase tracking-widest italic group-hover:text-white transition-colors">{link.label}</span>
                              <ExternalLink className="w-3 h-3 text-slate-600 group-hover:text-rose-500" />
                            </a>
                          ))}
                        </div>
                      </section>
                    </div>
                  </div>
                </div>

                {/* Footer Status */}
                <div className="p-4 border-t border-slate-800 bg-slate-950 flex justify-between items-center">
                   <div className="flex items-center gap-6">
                      <div className="flex items-center gap-2">
                         <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                         <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em] italic">Live Intelligence Feed Synchronized</span>
                      </div>
                      {selectedActor.isBlocked && (
                        <div className="flex items-center gap-2 text-rose-500 text-[10px] font-black uppercase tracking-widest italic">
                          <Shield className="w-3 h-3" />
                          Permanent IPS Block Active
                        </div>
                      )}
                   </div>
                   <div className="flex items-center gap-4">
                     {!selectedActor.isBlocked && (
                       <button 
                         onClick={() => onBlockActor(selectedActor.id)}
                         className="px-4 py-1.5 bg-rose-500 text-white border border-rose-500 text-[10px] font-black uppercase tracking-widest italic hover:bg-rose-600 transition-colors"
                       >
                         Permanently Block Actor
                       </button>
                     )}
                     {(selectedActor.id === 'TA-042' || selectedActor.id === 'TA-019') && (
                       <button 
                         onClick={() => onHardenActor(selectedActor.id)}
                         className="px-4 py-1.5 bg-blue-600 text-white border border-blue-500 text-[10px] font-black uppercase tracking-widest italic hover:bg-blue-700 transition-colors"
                         title="Execute Advanced Hardening Protocol"
                       >
                         Harden Platform
                       </button>
                     )}
                     <button className="text-[10px] font-black text-rose-500 uppercase tracking-widest hover:underline italic">Download Full Dossier (PDF)</button>
                   </div>
                </div>
              </motion.div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center text-slate-600 italic">
                <Target className="w-16 h-16 mb-4 opacity-10" />
                <p className="text-xs uppercase tracking-widest font-black">Select an actor to view intelligence</p>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
