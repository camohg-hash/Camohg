
import React, { useState } from 'react';
import { 
  Users, 
  AlertTriangle, 
  TrendingUp, 
  TrendingDown, 
  Activity, 
  MapPin, 
  Smartphone, 
  Clock, 
  ShieldAlert,
  Fingerprint,
  Zap,
  ChevronRight,
  Search
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { UserBehaviorProfile, BehavioralAnomaly, UebaStats } from '../../types';

interface UebaDashboardProps {
  profiles: UserBehaviorProfile[];
  anomalies: BehavioralAnomaly[];
  stats: UebaStats;
}

export const UebaDashboard: React.FC<UebaDashboardProps> = ({ profiles, anomalies, stats }) => {
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'profile' | 'investigate'>('profile');
  const [searchTerm, setSearchTerm] = useState('');

  const selectedProfile = profiles.find(p => p.userId === selectedProfileId);

  const filteredProfiles = profiles.filter(p => 
    p.userId.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleSelectProfile = (id: string) => {
    setSelectedProfileId(id);
    setActiveTab('profile');
  };

  return (
    <div className="space-y-6">
      {/* Top Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-5 rounded-2xl"
        >
          <div className="flex items-center gap-4">
            <div className="p-3 bg-blue-500/10 rounded-xl">
              <Users className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <p className="text-slate-500 text-xs font-medium uppercase tracking-wider">Monitored Entities</p>
              <p className="text-2xl font-bold text-white">{stats.activeUsers}</p>
            </div>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-5 rounded-2xl"
        >
          <div className="flex items-center gap-4">
            <div className="p-3 bg-amber-500/10 rounded-xl">
              <AlertTriangle className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <p className="text-slate-500 text-xs font-medium uppercase tracking-wider">High Risk Entities</p>
              <p className="text-2xl font-bold text-white">{stats.flaggedEntities}</p>
            </div>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-5 rounded-2xl"
        >
          <div className="flex items-center gap-4">
            <div className="p-3 bg-rose-500/10 rounded-xl">
              <Zap className="w-6 h-6 text-rose-400" />
            </div>
            <div>
              <p className="text-slate-500 text-xs font-medium uppercase tracking-wider">Total Anomalies (24h)</p>
              <p className="text-2xl font-bold text-white">{anomalies.length}</p>
            </div>
          </div>
        </motion.div>

        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 p-5 rounded-2xl"
        >
          <div className="flex items-center gap-4">
            <div className="p-3 bg-purple-500/10 rounded-xl">
              <Activity className="w-6 h-6 text-purple-400" />
            </div>
            <div>
              <p className="text-slate-500 text-xs font-medium uppercase tracking-wider">Avg Baseline Health</p>
              <p className="text-2xl font-bold text-white">---</p>
            </div>
          </div>
        </motion.div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Entity List */}
        <div className="lg:col-span-1 space-y-4">
          <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-2xl overflow-hidden flex flex-col h-[700px]">
            <div className="p-4 border-b border-slate-800 bg-slate-900/80">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                <input 
                  type="text" 
                  placeholder="Search entities..." 
                  className="w-full bg-slate-800/50 border border-slate-700 rounded-xl py-2 pl-10 pr-4 text-sm text-white focus:outline-none focus:ring-2 focus:ring-blue-500/50 transition-all font-mono"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>
            
            <div className="flex-1 overflow-y-auto p-2 space-y-2 custom-scrollbar">
              {filteredProfiles.map((profile) => (
                <button
                  key={profile.userId}
                  onClick={() => handleSelectProfile(profile.userId)}
                  className={`w-full text-left p-4 rounded-xl border transition-all group ${
                    selectedProfileId === profile.userId 
                      ? 'bg-blue-500/10 border-blue-500/30 ring-1 ring-blue-500/20' 
                      : 'bg-slate-800/30 border-slate-700/50 hover:bg-slate-800/50 hover:border-slate-600'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${profile.riskScore > 70 ? 'bg-rose-500/20 text-rose-400' : profile.riskScore > 40 ? 'bg-amber-500/20 text-amber-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                        <Fingerprint className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-white font-mono">{profile.userId}</h4>
                        <p className="text-[10px] text-slate-500 uppercase tracking-wider">
                          Active {new Date(profile.lastActivity).toLocaleTimeString()}
                        </p>
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`text-sm font-bold ${profile.riskScore > 70 ? 'text-rose-500' : profile.riskScore > 40 ? 'text-amber-500' : 'text-emerald-500'}`}>
                        {profile.riskScore}%
                      </div>
                      <div className="flex items-center justify-end gap-1">
                        {profile.riskTrend === 'up' ? <TrendingUp className="w-3 h-3 text-rose-500" /> : <TrendingDown className="w-3 h-3 text-emerald-500" />}
                        <span className="text-[10px] text-slate-500 uppercase font-bold tracking-tighter">Score</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 mt-3 pt-3 border-t border-slate-800/50">
                    <div className="flex items-center gap-1.5 grayscale opacity-50 group-hover:grayscale-0 group-hover:opacity-100 transition-all">
                      <MapPin className="w-3 h-3 text-slate-400" />
                      <span className="text-[10px] text-slate-500 font-medium">{profile.commonLocations.length} Locations</span>
                    </div>
                    <div className="flex items-center gap-1.5 grayscale opacity-50 group-hover:grayscale-0 group-hover:opacity-100 transition-all">
                      <Smartphone className="w-3 h-3 text-slate-400" />
                      <span className="text-[10px] text-slate-500 font-medium">{profile.commonDevices.length} Devices</span>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Details & Anomalies */}
        <div className="lg:col-span-2 space-y-6">
          <AnimatePresence mode="wait">
            {selectedProfile ? (
              <motion.div
                key={selectedProfile.userId}
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="space-y-6"
              >
                {/* Tab Navigation */}
                <div className="flex items-center gap-1 p-1 bg-slate-900/80 border border-slate-800 rounded-xl w-fit">
                  <button
                    onClick={() => setActiveTab('profile')}
                    className={`px-4 py-1.5 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${
                      activeTab === 'profile' 
                        ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/20' 
                        : 'text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    Behavioral Profile
                  </button>
                  <button
                    onClick={() => setActiveTab('investigate')}
                    className={`px-4 py-1.5 rounded-lg text-xs font-black uppercase tracking-widest transition-all ${
                      activeTab === 'investigate' 
                        ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20' 
                        : 'text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    Investigate
                  </button>
                </div>

                {activeTab === 'profile' ? (
                  <>
                    {/* Profile Header Card */}
                    <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-2xl p-6 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-8 opacity-5">
                    <Fingerprint className="w-32 h-32 text-white" />
                  </div>
                  
                  <div className="relative z-10">
                    <div className="flex items-start justify-between mb-8">
                      <div>
                        <div className="flex items-center gap-3 mb-2">
                          <h2 className="text-2xl font-bold text-white font-mono">{selectedProfile.userId}</h2>
                          <div className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${selectedProfile.riskScore > 70 ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
                            {selectedProfile.riskScore > 70 ? 'High Risk' : 'Healthy Baseline'}
                          </div>
                        </div>
                        <p className="text-slate-400 text-sm">Behavioral Identity Profile & Analytics</p>
                      </div>
                      <div className="text-right">
                        <div className="text-[10px] text-slate-500 font-bold uppercase tracking-[0.2em] mb-1">Entity Rating</div>
                        <div className="flex items-center gap-2 justify-end">
                          <div className={`text-4xl font-black ${selectedProfile.riskScore > 70 ? 'text-rose-500' : 'text-emerald-500'}`}>
                            {100 - selectedProfile.riskScore}
                          </div>
                          <div className="text-left leading-tight">
                            <span className="text-slate-400 text-xs block">Safety</span>
                            <span className="text-slate-400 text-xs block">Index</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-6">
                      <div className="bg-slate-800/30 p-4 rounded-xl border border-slate-700/50">
                        <div className="flex justify-between items-center mb-3">
                          <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Typing Speed</div>
                          <Activity className="w-3.5 h-3.5 text-blue-400" />
                        </div>
                        <div className="text-xl font-bold text-white">{selectedProfile.baselineTypingSpeed} CPM</div>
                        <div className="text-[10px] text-emerald-500 font-medium mt-1">±4% typical variance</div>
                      </div>
                      <div className="bg-slate-800/30 p-4 rounded-xl border border-slate-700/50">
                        <div className="flex justify-between items-center mb-3">
                          <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Mouse Jitter</div>
                          <Activity className="w-3.5 h-3.5 text-purple-400" />
                        </div>
                        <div className="text-xl font-bold text-white">{(selectedProfile.baselineMouseJitter * 100).toFixed(1)}%</div>
                        <div className="text-[10px] text-slate-500 font-medium mt-1">Normalized baseline</div>
                      </div>
                      <div className="bg-slate-800/30 p-4 rounded-xl border border-slate-700/50">
                        <div className="flex justify-between items-center mb-3">
                          <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Normal Hours</div>
                          <Clock className="w-3.5 h-3.5 text-amber-400" />
                        </div>
                        <div className="text-xl font-bold text-white">{selectedProfile.normalHours.length}h window</div>
                        <div className="text-[10px] text-slate-500 font-medium mt-1">{selectedProfile.normalHours[0]}:00 - {selectedProfile.normalHours[selectedProfile.normalHours.length-1]}:00</div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Behavioral Anomalies Timeline */}
                <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-2xl p-6">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                      <ShieldAlert className="w-5 h-5 text-rose-500" />
                      <h3 className="text-lg font-bold text-white">Identity Drift & Anomalies</h3>
                    </div>
                    <span className="px-2.5 py-1 bg-slate-800 rounded-full text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Recent Events
                    </span>
                  </div>

                  <div className="space-y-4">
                    {anomalies.filter(a => a.userId === selectedProfile.userId).map((anomaly, idx) => (
                      <div key={anomaly.id} className="relative pl-8 pb-4 last:pb-0">
                        {idx !== anomalies.length - 1 && (
                          <div className="absolute left-[11px] top-6 bottom-0 w-[2px] bg-slate-800" />
                        )}
                        <div className={`absolute left-0 top-1 p-1.5 rounded-full ring-4 ring-slate-900 z-10 ${
                          anomaly.severity === 'Critical' ? 'bg-rose-500 text-white' : 
                          anomaly.severity === 'High' ? 'bg-orange-500 text-white' : 
                          'bg-amber-500 text-white'
                        }`}>
                          <Zap className="w-3 h-3" />
                        </div>
                        
                        <div className="bg-slate-800/40 border border-slate-700/50 rounded-xl p-4 hover:border-slate-600 transition-colors">
                          <div className="flex justify-between items-start mb-2">
                            <div>
                              <h4 className="text-sm font-bold text-white">{anomaly.type}</h4>
                              <p className="text-xs text-slate-400 mt-1">{anomaly.description}</p>
                            </div>
                            <span className="text-[10px] text-slate-500 font-mono">
                              {new Date(anomaly.timestamp).toLocaleTimeString()}
                            </span>
                          </div>
                          
                          {anomaly.evidence && (
                            <div className="mt-3 p-3 bg-slate-900/50 rounded-lg border border-slate-800/50">
                              <pre className="text-[10px] text-blue-400 font-mono overflow-x-auto">
                                {JSON.stringify(anomaly.evidence, null, 2)}
                              </pre>
                            </div>
                          )}
                          
                          <div className="flex items-center gap-4 mt-3">
                            <button 
                              onClick={() => setActiveTab('investigate')}
                              className="text-[10px] font-bold text-white bg-blue-600 hover:bg-blue-500 px-3 py-1.5 rounded-lg transition-colors flex items-center gap-2"
                            >
                              Investigate <ChevronRight className="w-3 h-3" />
                            </button>
                            <button className="text-[10px] font-bold text-slate-400 hover:text-white transition-colors">
                              Mark as Legitimate
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                    {anomalies.filter(a => a.userId === selectedProfile.userId).length === 0 && (
                      <div className="text-center py-12 bg-slate-800/20 rounded-2xl border border-dashed border-slate-700">
                        <Activity className="w-8 h-8 text-slate-700 mx-auto mb-3 opacity-20" />
                        <p className="text-slate-500 text-sm">No behavioral anomalies detected for this entity.</p>
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : (
                  <motion.div
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="space-y-6"
                  >
                    <div className="bg-slate-900/50 backdrop-blur-xl border border-rose-500/30 rounded-2xl p-8 relative overflow-hidden">
                      <div className="absolute top-0 right-0 p-8 opacity-5">
                        <Search className="w-32 h-32 text-rose-500" />
                      </div>
                      
                      <div className="relative z-10">
                        <div className="flex items-center gap-3 mb-6">
                          <div className="p-3 bg-rose-500/10 rounded-xl">
                            <ShieldAlert className="w-6 h-6 text-rose-400" />
                          </div>
                          <div>
                            <h3 className="text-xl font-bold text-white uppercase tracking-tight">Active Investigation: {selectedProfile.userId}</h3>
                            <p className="text-slate-500 text-xs">Behavioral Forensics & Deep Packet Analysis Sandbox</p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
                          <div className="bg-slate-950/50 border border-slate-800 rounded-xl p-6">
                            <h4 className="text-xs font-black text-rose-500 uppercase tracking-widest mb-4">Neural Drift Analysis</h4>
                            <div className="space-y-4">
                              <div className="flex justify-between items-center text-[10px]">
                                <span className="text-slate-500 uppercase">Input Latency Delta</span>
                                <span className="text-slate-400 font-mono">--ms</span>
                              </div>
                              <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                                <motion.div 
                                  initial={{ width: 0 }}
                                  animate={{ width: '0%' }}
                                  className="h-full bg-slate-500"
                                />
                              </div>
                              
                              <div className="flex justify-between items-center text-[10px]">
                                <span className="text-slate-500 uppercase">Geometric Mouse Deviation</span>
                                <span className="text-slate-400 font-mono">--σ</span>
                              </div>
                              <div className="w-full bg-slate-900 h-1.5 rounded-full overflow-hidden">
                                <motion.div 
                                  initial={{ width: 0 }}
                                  animate={{ width: '0%' }}
                                  className="h-full bg-slate-500"
                                />
                              </div>
                            </div>
                          </div>

                          <div className="bg-slate-950/50 border border-slate-800 rounded-xl p-6">
                            <h4 className="text-xs font-black text-blue-500 uppercase tracking-widest mb-4">Contextual Intelligence</h4>
                            <div className="space-y-3">
                              <div className="p-3 bg-slate-900/50 rounded-lg border border-slate-800/50 flex items-center justify-center">
                                <span className="text-[10px] text-slate-600 font-medium italic uppercase tracking-widest leading-tight">No live telemetry detected ...</span>
                              </div>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-4">
                          <button className="flex-1 bg-rose-600 hover:bg-rose-500 text-white font-black uppercase tracking-widest text-[10px] py-3 rounded-xl transition-all shadow-lg shadow-rose-600/20">
                            Suspend Account & Reset Credentials
                          </button>
                          <button className="flex-1 bg-slate-800 hover:bg-slate-700 text-white font-black uppercase tracking-widest text-[10px] py-3 rounded-xl transition-all border border-slate-700">
                            Elevate to L3 Oversight
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="bg-slate-900/50 border border-slate-800 rounded-2xl p-6">
                      <div className="flex items-center gap-3 mb-6">
                        <Activity className="w-5 h-5 text-emerald-500" />
                        <h3 className="text-lg font-bold text-white">Full Behavioral Log</h3>
                      </div>
                      <div className="bg-slate-950 rounded-xl border border-slate-800 p-4 font-mono text-[10px] text-slate-400 space-y-2">
                        <p className="animate-pulse px-2 bg-emerald-500/10 text-emerald-500 inline-block rounded">_LISTENING FOR NEW TELEMETRY...</p>
                      </div>
                    </div>
                  </motion.div>
                )}
              </motion.div>
            ) : (
              <div className="bg-slate-900/50 backdrop-blur-xl border border-slate-800 rounded-2xl p-12 text-center h-[700px] flex flex-col items-center justify-center">
                <div className="w-20 h-20 bg-slate-800 rounded-full flex items-center justify-center mb-6 relative">
                  <Fingerprint className="w-10 h-10 text-slate-600" />
                  <div className="absolute inset-0 rounded-full border-2 border-dashed border-slate-700 animate-[spin_10s_linear_infinite]" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2">No Entity Selected</h3>
                <p className="text-slate-500 max-w-sm mb-8">
                  Select a user or device from the entity list to view behavioral baselines, risk trends, and identity anomalies.
                </p>
                <div className="grid grid-cols-2 gap-4 w-full max-w-md">
                   <div className="p-4 bg-slate-800/30 rounded-xl border border-slate-700/50 text-left">
                      <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-2">Top Threat Vector</div>
                      <div className="text-white font-bold">---</div>
                   </div>
                   <div className="p-4 bg-slate-800/30 rounded-xl border border-slate-700/50 text-left">
                      <div className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-2">Detection Engine</div>
                      <div className="text-white font-bold">LSTM Behavioral</div>
                   </div>
                </div>
              </div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
};
