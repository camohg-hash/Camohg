import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Papa from 'papaparse';
import { 
  X, 
  Shield, 
  Settings, 
  Users,
  BrainCircuit,
  Upload,
  Clock,
  Save,
  Trash2,
  Plus,
  Edit,
  FileText,
  Check,
  Tag,
  Terminal,
  ShieldAlert,
  AlertTriangle,
  RefreshCcw,
  UserPlus,
  Download,
  KeyRound,
  Sparkles
} from 'lucide-react';
import { 
  Connector,
  Role,
  Analyst
} from '../../types';
import { QuickFlagAiSuggestionResult } from '../../services/geminiService';
import { collection, onSnapshot, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { db, auth } from '../lib/firebase';

export const ConnectorConfigModal = ({ connector, onSave, onClose }: { connector: Connector, onSave: (c: Connector) => void, onClose: () => void }) => {
  const [localConfig, setLocalConfig] = useState(connector);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="w-full max-w-lg bg-[#0f0f12] border border-white/10 rounded-[2.5rem] p-8 shadow-2xl animate-in zoom-in-95 duration-300">
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center gap-3">
             <div className="p-2 rounded-xl bg-white/5 border border-white/10 shadow-inner">
                <Settings className={`w-5 h-5 ${connector.color}`} />
             </div>
             <h3 className="text-xl font-black text-white uppercase tracking-tight italic">Configure {connector.name}</h3>
          </div>
          <button onClick={onClose} className="p-2 text-slate-500 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <div className="space-y-6">
           <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Endpoint URL</label>
                <input 
                  type="text" 
                  value={localConfig.config.endpoint}
                  onChange={e => setLocalConfig({...localConfig, config: {...localConfig.config, endpoint: e.target.value}})}
                  className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-blue-500/50"
                  placeholder="https://api..."
                />
              </div>
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Sync Interval (s)</label>
                <input 
                  type="number" 
                  value={localConfig.config.syncInterval}
                  onChange={e => setLocalConfig({...localConfig, config: {...localConfig.config, syncInterval: parseInt(e.target.value)}})}
                  className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-blue-500/50"
                />
              </div>
           </div>
           
           <div className="space-y-2">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">API Authentication Token</label>
              <input 
                type="password" 
                value={localConfig.config.apiKey}
                onChange={e => setLocalConfig({...localConfig, config: {...localConfig.config, apiKey: e.target.value}})}
                className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-blue-500/50"
                placeholder="sk-••••••••••••••••"
              />
           </div>
        </div>

        <button 
          onClick={() => { onSave(localConfig); onClose(); }} 
          className="w-full mt-8 py-4 bg-emerald-500 text-black rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-400 transition-all flex items-center justify-center gap-2"
        >
          <Save className="w-4 h-4" /> Save Configuration
        </button>
      </div>
    </div>
  );
};

export const UserManagementModal = ({ onClose }: { onClose: () => void }) => {
  const [activeTab, setActiveTab] = useState<'directory' | 'provision'>('directory');
  const [analysts, setAnalysts] = useState<Analyst[]>(() => {
    try {
      const saved = localStorage.getItem('provisioned_analysts_registry');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      /* ignore read error */
    }
    return [];
  });
  const [isLoading, setIsLoading] = useState(true);

  // Form State for Provisioning
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>(Role.ANALYST);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Real-time sync with firestore if authenticated, otherwise use local operators
  useEffect(() => {
    setIsLoading(true);
    if (!auth.currentUser) {
      setIsLoading(false);
      return;
    }
    const unsub = onSnapshot(collection(db, 'analysts'), (snapshot) => {
      const list = snapshot.docs.map(doc => doc.data() as Analyst);
      if (list.length > 0) {
        setAnalysts(list);
      }
      setIsLoading(false);
    }, (err) => {
      console.warn("Notice: Failed to fetch operators from Firestore:", err);
      setIsLoading(false);
    });
    return () => unsub();
  }, []);

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const newId = `AN-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
      const clearanceVal = role === Role.ADMIN ? 5 : role === Role.SENIOR_ANALYST ? 4 : role === Role.AUDITOR ? 3 : 2;
      
      const newAnalyst: Analyst = {
        id: newId,
        name,
        role,
        roleLabel: role === Role.SENIOR_ANALYST ? 'Senior Analyst' : role === Role.ADMIN ? 'Chief Security Officer' : role === Role.AUDITOR ? 'Compliance Auditor' : 'Forensic Analyst',
        clearance: clearanceVal,
        avatarColor: role === Role.ADMIN ? 'from-rose-500 to-red-600' : role === Role.SENIOR_ANALYST ? 'from-emerald-500 to-teal-700' : role === Role.AUDITOR ? 'from-amber-500 to-orange-600' : 'from-blue-500 to-indigo-600',
        location: { city: 'Neo-Tokyo Hub', coords: { lat: 35.6762, lng: 139.6503 } },
        groupIds: ['GRP-ALPHA']
      };

      if (auth.currentUser) {
        await setDoc(doc(db, 'analysts', newId), newAnalyst);
      }
      setAnalysts(prev => {
        const updated = [newAnalyst, ...prev];
        try {
          localStorage.setItem('provisioned_analysts_registry', JSON.stringify(updated));
        } catch {
          /* ignore storage error */
        }
        return updated;
      });
      
      setSuccessMsg(`Operator ${name} (${newId}) has been successfully provisioned.`);
      setName('');
      setEmail('');
      setPassword('');
      setRole(Role.ANALYST);
      
      // Auto switch back or flash success
      setTimeout(() => {
        setActiveTab('directory');
        setSuccessMsg(null);
      }, 2000);
    } catch (err: any) {
      setErrorMsg(err.message || 'Failed to authorize and provision agent.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      if (auth.currentUser) {
        await deleteDoc(doc(db, 'analysts', id));
      }
      setAnalysts(prev => {
        const updated = prev.filter(a => a.id !== id);
        try {
          localStorage.setItem('provisioned_analysts_registry', JSON.stringify(updated));
        } catch {
          /* ignore storage error */
        }
        return updated;
      });
    } catch (err: any) {
      setErrorMsg('Failed to remove analyst: ' + err.message);
    }
  };

  const defaultSecurityOfficers = [
    { id: 'AN-ADMIN', name: 'Camohg 1', role: Role.ADMIN, roleLabel: 'Chief Security Officer', clearance: 5, avatarColor: 'from-rose-500 to-red-600' },
    { id: 'AN-AUDIT', name: 'Camohg 2', role: Role.AUDITOR, roleLabel: 'Compliance Auditor', clearance: 3, avatarColor: 'from-amber-500 to-orange-600' },
    { id: 'AN-SR-ANALYST', name: 'Camohg 3', role: Role.SENIOR_ANALYST, roleLabel: 'Senior Analyst', clearance: 4, avatarColor: 'from-emerald-500 to-teal-700' },
    { id: 'AN-ANALYST', name: 'Agent Vance', role: Role.ANALYST, roleLabel: 'Forensic Analyst', clearance: 2, avatarColor: 'from-blue-500 to-indigo-600' },
  ];

  const displayedAnalysts = analysts.length > 0 ? analysts : defaultSecurityOfficers as any[];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="w-full max-w-4xl bg-[#0f0f12] border border-white/10 rounded-[2.5rem] p-8 shadow-2xl animate-in zoom-in-95 duration-300 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
             <Users className="w-5 h-5 text-blue-400" />
             <h3 className="text-xl font-black text-white uppercase tracking-tight italic">Analyst Directory</h3>
          </div>
          <button onClick={onClose} className="p-2 text-slate-500 hover:text-white transition-colors">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Headers */}
        <div className="flex border-b border-white/5 mb-6">
          <button 
            onClick={() => setActiveTab('directory')}
            className={`px-6 py-3 text-xs font-black uppercase tracking-widest border-b-2 transition-all ${
              activeTab === 'directory' 
                ? 'border-emerald-500 text-emerald-400 font-extrabold' 
                : 'border-transparent text-slate-500 hover:text-white'
            }`}
          >
            Active Directory
          </button>
          <button 
            onClick={() => setActiveTab('provision')}
            className={`px-6 py-3 text-xs font-black uppercase tracking-widest border-b-2 transition-all ${
              activeTab === 'provision' 
                ? 'border-emerald-500 text-emerald-400 font-extrabold' 
                : 'border-transparent text-slate-500 hover:text-white'
            }`}
          >
            Provision New Identity
          </button>
        </div>

        {/* Tab Content */}
        {activeTab === 'directory' ? (
          <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
            {isLoading ? (
              <div className="flex flex-col items-center justify-center py-20 gap-4">
                <RefreshCcw className="w-8 h-8 text-emerald-500 animate-spin" />
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">Retrieving Operator Signatures...</span>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {displayedAnalysts.map(analyst => (
                  <div key={analyst.id} className="p-5 rounded-3xl bg-white/[0.02] border border-white/5 hover:border-white/10 flex items-center justify-between group transition-all duration-300 hover:bg-white/[0.04]">
                     <div className="flex items-center gap-4">
                        <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${analyst.avatarColor || 'from-blue-500 to-indigo-600'} p-0.5 shadow-md`}>
                           <div className="w-full h-full bg-[#0a0a0c] rounded-[calc(1rem-2px)] flex items-center justify-center text-xs font-black text-white/90">
                              {(analyst.name || 'AN').substring(0, 2).toUpperCase()}
                           </div>
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <h4 className="text-sm font-black text-white uppercase tracking-tight">{analyst.name}</h4>
                            <span className="text-[8px] px-1.5 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-slate-400">{analyst.id}</span>
                          </div>
                          <p className="text-[8px] text-slate-500 uppercase tracking-widest font-black italic mt-1">
                            {analyst.roleLabel || (analyst.role === Role.SENIOR_ANALYST ? 'Senior Analyst' : analyst.role)} // Level {analyst.clearance} Clearance
                          </p>
                        </div>
                     </div>
                     <button 
                       onClick={() => handleDelete(analyst.id)}
                       className="p-2 text-slate-600 hover:text-rose-500 transition-colors opacity-0 group-hover:opacity-100"
                       title="De-authorize Identity"
                     >
                       <Trash2 className="w-4 h-4" />
                     </button>
                  </div>
                ))}
              </div>
            )}
            
            <button 
              onClick={() => setActiveTab('provision')}
              className="w-full mt-6 py-4 border border-dashed border-white/10 text-slate-400 hover:text-white rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-white/[0.02] hover:border-emerald-500/30 transition-all flex items-center justify-center gap-2"
            >
              <Plus className="w-4 h-4 text-emerald-500" /> Need another operator? Provision New Identity
            </button>
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
            <form onSubmit={handleProvision} className="space-y-6 max-w-xl mx-auto py-4">
              <div className="text-center mb-6">
                <div className="w-16 h-16 rounded-3xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center mx-auto mb-3 shadow-inner">
                  <UserPlus className="w-6 h-6 text-emerald-500" />
                </div>
                <h4 className="text-md font-black text-white uppercase tracking-tight">Provision Security Signature</h4>
                <p className="text-[9px] text-slate-400 uppercase tracking-wider font-bold">Deploy and authorize a new cryptographic identity signature</p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Agent Full Name</label>
                  <input 
                    required
                    type="text" 
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/50"
                    placeholder="e.g. Inspector Vance"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Secure Email Address</label>
                  <input 
                    required
                    type="email" 
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/50"
                    placeholder="agent@define.ai"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Access Credentials (Password)</label>
                  <input 
                    required
                    type="password" 
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/50"
                    placeholder="••••••••••••"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Assigned Unit Role</label>
                  <select 
                    value={role}
                    onChange={e => setRole(e.target.value as Role)}
                    className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/50 appearance-none font-bold"
                  >
                    <option value={Role.SENIOR_ANALYST}>Senior Analyst (Level 4 - Settings Access)</option>
                    <option value={Role.ANALYST}>Forensic Analyst (Level 2)</option>
                    <option value={Role.AUDITOR}>Compliance Auditor (Level 3)</option>
                    <option value={Role.ADMIN}>System Administrator (Level 5)</option>
                  </select>
                </div>
              </div>

              {successMsg && (
                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs text-center font-bold animate-in fade-in">
                  {successMsg}
                </div>
              )}

              {errorMsg && (
                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-xs text-center font-bold animate-in fade-in">
                  {errorMsg}
                </div>
              )}

              <div className="flex gap-4 pt-4">
                <button 
                  type="button" 
                  onClick={() => setActiveTab('directory')}
                  className="w-1/3 py-4 border border-white/5 bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={isSubmitting}
                  className="w-2/3 py-4 bg-emerald-500 text-black rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-400 hover:shadow-lg hover:shadow-emerald-500/20 active:scale-95 transition-all flex items-center justify-center gap-2 font-extrabold"
                >
                  {isSubmitting ? (
                    <RefreshCcw className="w-4 h-4 animate-spin" />
                  ) : (
                    <UserPlus className="w-4 h-4" />
                  )}
                  Authorize & Provision Signature
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};

export const GroupManagementModal = ({ onClose }: { onClose: () => void }) => (
  <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
     <div className="w-full max-w-lg bg-[#0f0f12] border border-white/10 rounded-[2.5rem] p-8 shadow-2xl animate-in zoom-in-95 duration-300">
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center gap-3">
             <Shield className="w-5 h-5 text-purple-400" />
             <h3 className="text-xl font-black text-white uppercase tracking-tight italic">Security Groups</h3>
          </div>
          <button onClick={onClose} className="p-2 text-slate-500 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
        </div>
        <div className="space-y-4">
          {['Alpha-Unit', 'Forensics-Team', 'Compliance-Auditors'].map(group => (
            <div key={group} className="p-6 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-between">
               <div>
                  <h4 className="text-sm font-black text-white uppercase tracking-tight">{group}</h4>
                  <p className="text-[9px] text-slate-500 uppercase font-black tracking-widest mt-1">12 Members // 4 Active Cases</p>
               </div>
               <button className="px-4 py-2 rounded-xl bg-white/5 text-[8px] font-black uppercase tracking-widest text-slate-400 hover:text-white transition-all">Manage</button>
            </div>
          ))}
        </div>
     </div>
  </div>
);

export const CSVUploadModal = ({ onUpload, onClose }: { onUpload: (data: any[], filename: string) => void, onClose: () => void }) => {
  const [isParsing, setIsParsing] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setFileName(file.name);
    setIsParsing(true);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        onUpload(results.data, file.name);
        setIsParsing(false);
      },
      error: (err) => {
        console.error('CSV Parsing Error:', err);
        setIsParsing(false);
      }
    });
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
       <div className="w-full max-w-xl bg-[#0f0f12] border border-white/10 rounded-[2.5rem] p-12 shadow-2xl animate-in zoom-in-95 duration-300">
          <div className="flex flex-col items-center text-center">
             <div className="w-20 h-20 rounded-3xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center mb-6">
                <Upload className="w-10 h-10 text-blue-500" />
             </div>
             <h3 className="text-2xl font-black text-white uppercase tracking-tight mb-2 italic">Ingest Forensic Artifacts</h3>
             <p className="text-[10px] text-slate-500 uppercase font-black tracking-widest mb-12">Batch process historical transaction data for deep analysis</p>
             
             <input 
               type="file" 
               accept=".csv" 
               ref={fileInputRef} 
               onChange={handleFileUpload} 
               className="hidden" 
             />

             <div 
               onClick={() => fileInputRef.current?.click()}
               className="w-full p-12 rounded-[2.5rem] border-2 border-dashed border-white/10 bg-white/5 hover:border-blue-500/50 hover:bg-blue-500/5 transition-all cursor-pointer group mb-8 flex flex-col items-center justify-center gap-4"
             >
                {isParsing ? (
                  <RefreshCcw className="w-6 h-6 text-blue-500 animate-spin" />
                ) : (
                  <Upload className="w-6 h-6 text-slate-500 group-hover:text-blue-500 transition-colors" />
                )}
                <p className="text-xs font-bold text-slate-400 group-hover:text-blue-200 transition-colors uppercase tracking-widest leading-tight text-center">
                  {fileName ? `File Selected: ${fileName}` : 'CLICK OR DROP CSV TO INITIATE STREAM'}
                </p>
                <div className="text-[8px] font-black text-slate-600 uppercase tracking-widest">Supports ID, UserID, Activity, Amount, Merchant, Score, Status</div>
             </div>
             
             <div className="grid grid-cols-2 gap-4 w-full">
                <button onClick={onClose} className="py-4 rounded-2xl bg-white/5 text-[10px] font-black uppercase text-slate-500 tracking-widest hover:text-white transition-all italic">Dismiss</button>
                <button 
                  disabled={!fileName || isParsing}
                  onClick={() => {/* Parsing happened on selection, but this confirms intent */}}
                  className="py-4 rounded-2xl bg-blue-500 text-black text-[10px] font-black uppercase tracking-widest hover:bg-blue-400 transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50"
                >
                  Analyze & Commit
                </button>
             </div>
          </div>
       </div>
    </div>
  );
};

export const DataRetentionModal = ({ currentDays, onSave, onClose }: { currentDays: number, onSave: (d: number) => void, onClose: () => void }) => {
  const [days, setDays] = useState(currentDays);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
       <div className="w-full max-w-lg bg-[#0f0f12] border border-white/10 rounded-[2.5rem] p-8 shadow-2xl animate-in zoom-in-95 duration-300">
          <div className="flex justify-between items-center mb-8">
            <div className="flex items-center gap-3">
               <Clock className="w-5 h-5 text-amber-400" />
               <h3 className="text-xl font-black text-white uppercase tracking-tight italic">Retention Policy</h3>
            </div>
            <button onClick={onClose} className="p-2 text-slate-500 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
          </div>
          <div className="space-y-8">
             <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <div className="flex justify-between items-center mb-4">
                   <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">History Limit</span>
                   <span className="text-2xl font-black text-amber-500 tabular-nums">{days} Days</span>
                </div>
                <input 
                  type="range" 
                  min="30" 
                  max="730" 
                  value={days}
                  onChange={e => setDays(parseInt(e.target.value))}
                  className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-amber-500"
                />
             </div>
             <p className="text-[9px] text-slate-500 uppercase font-black tracking-widest leading-relaxed text-center px-8 italic">
                Regulatory standards require minimum 90-day retention for transaction artifacts in the FORENSIC_DOMAIN.
             </p>
             <button 
              onClick={() => { onSave(days); onClose(); }} 
              className="w-full py-4 bg-amber-500 text-black rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-amber-400 transition-all flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" /> Apply Policy
            </button>
          </div>
       </div>
    </div>
  );
};

export const AIParametersModal = ({ currentSensitivity, currentAuto, onSave, onClose }: { currentSensitivity: number, currentAuto: boolean, onSave: (s: number, a: boolean) => void, onClose: () => void }) => {
  const [sensitivity, setSensitivity] = useState(currentSensitivity);
  const [auto, setAuto] = useState(currentAuto);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
       <div className="w-full max-w-lg bg-[#0f0f12] border border-white/10 rounded-[2.5rem] p-8 shadow-2xl animate-in zoom-in-95 duration-300">
          <div className="flex justify-between items-center mb-8">
            <div className="flex items-center gap-3">
               <BrainCircuit className="w-5 h-5 text-emerald-400" />
               <h3 className="text-xl font-black text-white uppercase tracking-tight italic">Inference Engine</h3>
            </div>
            <button onClick={onClose} className="p-2 text-slate-500 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
          </div>
          <div className="space-y-8">
             <div className="p-6 rounded-2xl bg-white/5 border border-white/5 space-y-4">
                <div className="flex justify-between items-center">
                   <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Model Sensitivity</span>
                   <span className="text-xl font-black text-emerald-500 tabular-nums">{sensitivity}%</span>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="100" 
                  value={sensitivity}
                  onChange={e => setSensitivity(parseInt(e.target.value))}
                  className="w-full h-1 bg-white/10 rounded-full appearance-none cursor-pointer accent-emerald-500"
                />
             </div>

             <div className="p-6 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-between">
                <div>
                  <h4 className="text-[10px] font-black text-white uppercase tracking-widest">Auto-Interdiction</h4>
                  <p className="text-[8px] text-slate-500 uppercase font-black tracking-widest mt-1 italic">Automatically block critical threats</p>
                </div>
                <button 
                  onClick={() => setAuto(!auto)}
                  className={`w-12 h-6 rounded-full transition-all relative ${auto ? 'bg-emerald-500' : 'bg-white/10'}`}
                >
                  <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${auto ? 'left-7' : 'left-1'}`} />
                </button>
             </div>

             <button 
              onClick={() => { onSave(sensitivity, auto); onClose(); }} 
              className="w-full py-4 bg-emerald-500 text-black rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-emerald-400 transition-all flex items-center justify-center gap-2"
            >
              <Save className="w-4 h-4" /> Commit Parameters
            </button>
          </div>
       </div>
    </div>
  );
};

export interface QuickFlagFirestoreCommitState {
  txId: string;
  phase:
    | 'IDLE'
    | 'VERIFYING_AUTH'
    | 'PERSISTING_FIRESTORE'
    | 'COMMITTED_FIRESTORE'
    | 'QUEUED_PENDING_AUTH'
    | 'FIRESTORE_ERROR';
  isAuthVerified: boolean;
  authUid: string | null;
  authEmail: string | null;
  operatorName: string;
  firestorePath: string;
  committedAt: string | null;
  justificationNote?: string;
  internalNote?: string;
  systemAlertTag?: string;
  errorMessage?: string;
}

export const QUICK_FLAG_JUSTIFICATION_PRESETS = [
  'Velocity & device fingerprint mismatch across high-risk IP subnet',
  'Confirmed account takeover (ATO) with unauthorized wire/ATM egress',
  'Synthetic identity / GNN mule ring correlation verified',
  'Cardholder confirmed unauthorized transaction during forensic review'
];

export const ForensicAnnotationPanel = ({
  initialNotes,
  onSave,
  onOpenSaveAllPanel,
  onQuickFlag,
  currentAnnotation,
  onViewTimeline,
  transactionId,
  onAutoSave,
  quickFlagCommitState,
  onAuthenticateAndSyncQuickFlag,
  onExportSignedAuditLog,
  onGenerateAiJustification,
  transactionEvidence
}: {
  initialNotes: string;
  onSave: (notes: string) => void;
  onOpenSaveAllPanel?: () => void;
  onQuickFlag?: (justificationNote: string, internalNote?: string) => void;
  currentAnnotation?: string;
  onViewTimeline?: () => void;
  transactionId?: string;
  onAutoSave?: (notes: string) => void;
  quickFlagCommitState?: QuickFlagFirestoreCommitState;
  onAuthenticateAndSyncQuickFlag?: () => void;
  onExportSignedAuditLog?: () => void;
  onGenerateAiJustification?: (forceRefresh?: boolean) => Promise<QuickFlagAiSuggestionResult>;
  transactionEvidence?: {
    id: string;
    merchant: string;
    amount: number;
    score: number;
    ipAddress?: string;
    device?: string;
    reasons?: string[];
  };
}) => {
  const dossierStorageKey = transactionId ? `forensic_dossier_autosave_${transactionId}` : 'forensic_dossier_autosave_default';

  const [notes, setNotes] = useState(() => {
    if (initialNotes && initialNotes.trim()) return initialNotes;
    try {
      const savedDraft = localStorage.getItem(dossierStorageKey);
      if (savedDraft) {
        const parsed = JSON.parse(savedDraft);
        if (parsed?.notes) return String(parsed.notes);
      }
    } catch {
      // ignore storage read errors
    }
    return initialNotes;
  });

  const [isEditing, setIsEditing] = useState(true);
  const [savedNotice, setSavedNotice] = useState(false);
  const [autoSavedNotice, setAutoSavedNotice] = useState(false);
  const [lastSavedTime, setLastSavedTime] = useState<string | null>(null);
  const [quickFlagNotice, setQuickFlagNotice] = useState(false);
  const [showQuickFlagPrompt, setShowQuickFlagPrompt] = useState(false);
  const [quickFlagJustification, setQuickFlagJustification] = useState('');
  const [quickFlagInternalNote, setQuickFlagInternalNote] = useState('');
  const [quickFlagError, setQuickFlagError] = useState<string | null>(null);
  const [lastCommittedJustification, setLastCommittedJustification] = useState<string>('');
  const [lastCommittedInternalNote, setLastCommittedInternalNote] = useState<string>('');
  const [isGeneratingAiSuggestion, setIsGeneratingAiSuggestion] = useState(false);
  const [aiSuggestionMeta, setAiSuggestionMeta] = useState<QuickFlagAiSuggestionResult | null>(null);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(true);
  const [secondsUntilAutoSave, setSecondsUntilAutoSave] = useState(30);
  const [autoSaveCount, setAutoSaveCount] = useState(0);
  const [lastPersistedNotes, setLastPersistedNotes] = useState(initialNotes);

  const notesRef = useRef(notes);
  const lastPersistedNotesRef = useRef(initialNotes);
  const onSaveRef = useRef(onSave);
  const onAutoSaveRef = useRef(onAutoSave);

  useEffect(() => {
    notesRef.current = notes;
  }, [notes]);

  useEffect(() => {
    onSaveRef.current = onSave;
    onAutoSaveRef.current = onAutoSave;
  }, [onSave, onAutoSave]);

  useEffect(() => {
    if (initialNotes && initialNotes.trim()) {
      setNotes(initialNotes);
      notesRef.current = initialNotes;
      lastPersistedNotesRef.current = initialNotes;
      setLastPersistedNotes(initialNotes);
    } else {
      try {
        const savedDraft = localStorage.getItem(dossierStorageKey);
        if (savedDraft) {
          const parsed = JSON.parse(savedDraft);
          if (parsed?.notes) {
            const restored = String(parsed.notes);
            setNotes(restored);
            notesRef.current = restored;
            lastPersistedNotesRef.current = restored;
            setLastPersistedNotes(restored);
            if (parsed.savedAt) setLastSavedTime(String(parsed.savedAt));
            return;
          }
        }
      } catch {
        // ignore
      }
      setNotes(initialNotes);
      notesRef.current = initialNotes;
      lastPersistedNotesRef.current = initialNotes;
      setLastPersistedNotes(initialNotes);
    }
    setSecondsUntilAutoSave(30);
  }, [initialNotes, dossierStorageKey]);

  // 30-Second Auto-Save Interval Mechanism
  useEffect(() => {
    if (!autoSaveEnabled) return;

    const tickInterval = setInterval(() => {
      setSecondsUntilAutoSave(prev => {
        if (prev <= 1) {
          const currentText = notesRef.current;
          const nowLabel = new Date().toLocaleTimeString([], {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit'
          });

          // Persist to localStorage dossier checkpoint every 30s
          try {
            localStorage.setItem(
              dossierStorageKey,
              JSON.stringify({
                transactionId: transactionId || 'ACTIVE_DOSSIER',
                notes: currentText,
                savedAt: nowLabel,
                timestamp: Date.now()
              })
            );
          } catch {
            // ignore storage quota errors
          }

          // If notes have content and changed since last persisted state, commit to forensic dossier state
          if (currentText.trim() && currentText !== lastPersistedNotesRef.current) {
            lastPersistedNotesRef.current = currentText;
            setLastPersistedNotes(currentText);
            if (onAutoSaveRef.current) {
              onAutoSaveRef.current(currentText);
            } else {
              onSaveRef.current(currentText);
            }
          }

          setLastSavedTime(nowLabel);
          setAutoSaveCount(c => c + 1);
          setAutoSavedNotice(true);
          setTimeout(() => setAutoSavedNotice(false), 4000);
          return 30;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(tickInterval);
  }, [autoSaveEnabled, dossierStorageKey, transactionId]);

  const handleCommitSave = () => {
    const finalNote =
      notes.trim() ||
      `[${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}] Forensic inspection note logged — artifact verified.`;
    if (!notes.trim()) {
      setNotes(finalNote);
      notesRef.current = finalNote;
    }
    const nowLabel = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    lastPersistedNotesRef.current = finalNote;
    setLastPersistedNotes(finalNote);
    try {
      localStorage.setItem(
        dossierStorageKey,
        JSON.stringify({
          transactionId: transactionId || 'ACTIVE_DOSSIER',
          notes: finalNote,
          savedAt: nowLabel,
          timestamp: Date.now()
        })
      );
    } catch {
      // ignore storage quota errors
    }
    onSave(finalNote);
    setSavedNotice(true);
    setLastSavedTime(nowLabel);
    setSecondsUntilAutoSave(30);
    setTimeout(() => setSavedNotice(false), 3500);
  };

  useEffect(() => {
    if (!showQuickFlagPrompt) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowQuickFlagPrompt(false);
        setQuickFlagError(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showQuickFlagPrompt]);

  const handleTriggerQuickFlag = () => {
    setQuickFlagError(null);
    setAiSuggestionMeta(null);
    setShowQuickFlagPrompt(true);
  };

  const handleGenerateAiJustificationSuggestion = async () => {
    setIsGeneratingAiSuggestion(true);
    setQuickFlagError(null);
    try {
      if (!onGenerateAiJustification) {
        setQuickFlagError('AI Suggestion service is not connected for this transaction.');
        return;
      }
      const res = await onGenerateAiJustification(Boolean(aiSuggestionMeta));
      setQuickFlagJustification(res.suggestion);
      setAiSuggestionMeta(res);
    } catch (err) {
      setQuickFlagError(
        err instanceof Error
          ? err.message
          : 'Unable to generate AI suggestion right now. Please enter justification manually or select a preset.'
      );
    } finally {
      setIsGeneratingAiSuggestion(false);
    }
  };

  const handleConfirmQuickFlagJustification = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = quickFlagJustification.trim();
    if (!trimmed) {
      setQuickFlagError('Mandatory justification note is required before classifying as Confirmed Fraud.');
      return;
    }
    const trimmedInternal = quickFlagInternalNote.trim();
    setQuickFlagError(null);
    setLastCommittedJustification(trimmed);
    setLastCommittedInternalNote(trimmedInternal);
    setShowQuickFlagPrompt(false);
    setQuickFlagJustification('');

    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    const tagWithJustification = `SYS_ALERT_CONFIRMED_FRAUD // JUSTIFICATION: ${trimmed}`;
    const internalContextSuffix = trimmedInternal ? ` // INTERNAL NOTE: "${trimmedInternal}"` : '';
    const localNoteEntry = `[${stamp}] [QUICK FLAG // CONFIRMED FRAUD] [${tagWithJustification}]${internalContextSuffix} Mandatory analyst justification recorded.`;
    setNotes(prev => (prev.trim() ? `${prev.trim()}\n${localNoteEntry}` : localNoteEntry));

    if (onQuickFlag) {
      onQuickFlag(trimmed, trimmedInternal || undefined);
    }
    setQuickFlagNotice(true);
    setTimeout(() => setQuickFlagNotice(false), 6000);
  };

  const appendQuickTag = (tag: string) => {
    const stamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const entry = `[${stamp}] ${tag}`;
    setNotes(prev => (prev.trim() ? `${prev.trim()}\n${entry}` : entry));
    setIsEditing(true);
  };

  const hasUnsavedChanges = notes.trim() !== lastPersistedNotes.trim();

  return (
    <div
      className="p-5 rounded-2xl bg-gradient-to-br from-emerald-500/[0.07] via-white/[0.04] to-blue-500/[0.05] border border-emerald-500/30 shadow-2xl space-y-3.5"
      id="forensic-investigation-notes-panel"
      data-testid="forensic-investigation-notes-panel"
    >
      <div className="flex justify-between items-center gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-400">
            <FileText className="w-3.5 h-3.5" />
          </div>
          <div>
            <h3 className="text-[10px] font-black uppercase text-white tracking-widest flex items-center gap-2 flex-wrap">
              <span>Investigation Notes Panel</span>
              <span className="px-1.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 text-[8px] font-mono font-black uppercase tracking-wider flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                ACTIVE
              </span>
            </h3>
            <p className="text-[9px] text-slate-400">
              Live forensic observations, IOC annotations & case evidence notes
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {onQuickFlag && (
            <div className="flex items-center gap-2 flex-wrap">
              <div className="flex flex-col min-w-[210px] sm:min-w-[240px]">
                <div className="flex items-center justify-between gap-1.5 mb-0.5">
                  <label
                    htmlFor="textarea-quick-flag-internal-note"
                    className="text-[8px] font-black uppercase tracking-widest text-slate-300"
                  >
                    Internal Note
                  </label>
                  <span className="text-[7px] font-mono uppercase text-slate-400">Optional Context</span>
                </div>
                <textarea
                  id="textarea-quick-flag-internal-note"
                  data-testid="textarea-quick-flag-internal-note"
                  rows={1}
                  value={quickFlagInternalNote}
                  onChange={e => setQuickFlagInternalNote(e.target.value)}
                  placeholder="Optional internal note for Quick Flag context..."
                  className="w-full bg-black/60 border border-rose-500/30 focus:border-rose-400 rounded-xl px-2.5 py-1 text-[10px] text-white placeholder:text-slate-500 outline-none font-medium resize-y"
                />
              </div>

              <button
                id="btn-quick-flag-confirmed-fraud"
                data-testid="btn-quick-flag-confirmed-fraud"
                type="button"
                onClick={handleTriggerQuickFlag}
                disabled={
                  quickFlagCommitState?.phase === 'VERIFYING_AUTH' ||
                  quickFlagCommitState?.phase === 'PERSISTING_FIRESTORE'
                }
                className={`px-3 py-1.5 rounded-xl font-black uppercase text-[9px] tracking-widest flex items-center gap-1.5 transition-all active:scale-95 shadow-lg disabled:opacity-70 ${
                  currentAnnotation === 'Confirmed Fraud'
                    ? 'bg-rose-500 text-white border border-rose-400 shadow-rose-500/30'
                    : 'bg-rose-500/20 hover:bg-rose-500 text-rose-300 hover:text-white border border-rose-500/40 shadow-rose-500/15'
                }`}
                title="Verify authentication state, classify transaction as Confirmed Fraud, inject system alert tag into Timeline, and permanently record status in Firestore"
              >
                {quickFlagCommitState?.phase === 'VERIFYING_AUTH' ||
                quickFlagCommitState?.phase === 'PERSISTING_FIRESTORE' ? (
                  <RefreshCcw className="w-3 h-3 animate-spin" />
                ) : (
                  <AlertTriangle className="w-3 h-3" />
                )}
                <span>
                  {quickFlagCommitState?.phase === 'VERIFYING_AUTH'
                    ? 'Verifying Auth...'
                    : quickFlagCommitState?.phase === 'PERSISTING_FIRESTORE'
                      ? 'Writing to Firestore...'
                      : currentAnnotation === 'Confirmed Fraud'
                        ? 'Quick Flagged: Confirmed Fraud'
                        : 'Quick Flag'}
                </span>
              </button>
            </div>
          )}
          {onExportSignedAuditLog && (
            <button
              id="btn-annotation-panel-export-signed-audit-log"
              data-testid="btn-annotation-panel-export-signed-audit-log"
              type="button"
              onClick={onExportSignedAuditLog}
              className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-amber-300 font-black uppercase text-[9px] tracking-widest flex items-center gap-1.5 transition-all active:scale-95 shadow-lg shadow-amber-500/10"
              title="Export all forensic timeline events and notes for this transaction as a cryptographically signed audit log"
            >
              <KeyRound className="w-3 h-3 text-amber-400" />
              <span>Export Signed Audit Log</span>
            </button>
          )}
          {(savedNotice || autoSavedNotice) && (
            <span
              id="notes-autosave-toast-badge"
              data-testid="notes-autosave-toast-badge"
              className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-[8px] font-mono font-bold text-emerald-300 flex items-center gap-1"
            >
              <Check className="w-2.5 h-2.5" />
              {autoSavedNotice ? `Auto-Saved ${lastSavedTime}` : `Saved ${lastSavedTime}`}
            </span>
          )}
          <button
            type="button"
            onClick={() => setIsEditing(!isEditing)}
            className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-[9px] font-black text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1 uppercase tracking-widest active:scale-95"
          >
            <Edit className="w-2.5 h-2.5" /> {isEditing ? 'Preview' : 'Edit Mode'}
          </button>
        </div>
      </div>

      {/* 30-Second Dossier Auto-Save Status Bar */}
      <div
        id="notes-dossier-autosave-bar"
        data-testid="notes-dossier-autosave-bar"
        className="px-3 py-2 rounded-xl bg-black/50 border border-emerald-500/25 flex items-center justify-between gap-2 flex-wrap text-[9px] font-mono"
      >
        <div className="flex items-center gap-2 flex-wrap">
          <Clock className={`w-3.5 h-3.5 ${autoSaveEnabled ? 'text-emerald-400 animate-pulse' : 'text-slate-500'}`} />
          <span className="font-bold text-slate-200 uppercase">
            30s Dossier Auto-Save:
          </span>
          <span
            className={`px-1.5 py-0.5 rounded font-black uppercase ${
              autoSaveEnabled
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                : 'bg-white/5 text-slate-400 border border-white/10'
            }`}
          >
            {autoSaveEnabled ? `Next Sync in ${secondsUntilAutoSave}s` : 'PAUSED'}
          </span>
          {hasUnsavedChanges ? (
            <span className="text-amber-300 font-bold">• Unsaved edits buffered</span>
          ) : lastSavedTime ? (
            <span className="text-emerald-300/90">• Last synced {lastSavedTime} ({autoSaveCount} checkpoints)</span>
          ) : (
            <span className="text-slate-400">• Dossier protection active</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            id="btn-toggle-notes-autosave"
            data-testid="btn-toggle-notes-autosave"
            type="button"
            onClick={() => {
              setAutoSaveEnabled(prev => !prev);
              setSecondsUntilAutoSave(30);
            }}
            className={`px-2 py-0.5 rounded-md border text-[8px] font-black uppercase tracking-wider transition-all ${
              autoSaveEnabled
                ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            {autoSaveEnabled ? 'Auto-Save: ON (30s)' : 'Auto-Save: OFF'}
          </button>
        </div>
      </div>

      {/* Mandatory Quick Flag Justification Prompt Modal */}
      {showQuickFlagPrompt && typeof document !== 'undefined' && createPortal(
        <div
          id="quick-flag-justification-modal-backdrop"
          data-testid="quick-flag-justification-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-flag-modal-title"
          onClick={e => {
            if (e.target === e.currentTarget) {
              setShowQuickFlagPrompt(false);
              setQuickFlagError(null);
            }
          }}
          className="fixed inset-0 z-[140] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-150"
        >
          <form
            id="quick-flag-justification-prompt"
            data-testid="quick-flag-justification-prompt"
            onSubmit={handleConfirmQuickFlagJustification}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto custom-scrollbar p-5 rounded-2xl bg-[#110a0e] border border-rose-500/50 shadow-2xl shadow-black/80 space-y-4 animate-in zoom-in-95 duration-200"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3.5">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-rose-500/20 border border-rose-500/40 text-rose-300 shrink-0 mt-0.5">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3
                      id="quick-flag-modal-title"
                      className="text-sm font-bold text-white tracking-tight"
                    >
                      Confirmed Fraud Justification Prompt
                    </h3>
                    <span className="px-2 py-0.5 rounded bg-rose-500/25 border border-rose-400/40 text-[10px] font-mono font-semibold text-rose-200">
                      Mandatory
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">
                    Provide a concise forensic justification or use <span className="text-violet-300 font-semibold">AI Suggestion</span> to analyze current transaction evidence. The note will be appended to the system alert tag and committed to Firestore.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Close justification modal"
                onClick={() => {
                  setShowQuickFlagPrompt(false);
                  setQuickFlagError(null);
                }}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                title="Close modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {transactionEvidence && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 p-3 rounded-xl bg-white/[0.03] border border-white/10 text-xs">
                <div>
                  <div className="text-[10px] text-slate-400">Transaction</div>
                  <div className="font-mono text-white font-semibold truncate">{transactionEvidence.id}</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Exposure</div>
                  <div className="font-mono tabular-nums text-white font-semibold">
                    ${transactionEvidence.amount.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Risk Score</div>
                  <div className="font-mono tabular-nums text-rose-400 font-semibold">{transactionEvidence.score}%</div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-400">Merchant</div>
                  <div className="text-slate-200 font-medium truncate">{transactionEvidence.merchant}</div>
                </div>
              </div>
            )}

            {/* Live System Alert Tag Preview with Appended Justification */}
            <div
              id="quick-flag-alert-tag-preview"
              data-testid="quick-flag-alert-tag-preview"
              className="px-3 py-2 rounded-xl bg-black/60 border border-rose-500/30 text-[11px] font-mono flex items-start gap-2"
            >
              <Tag className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
              <div className="break-all">
                <span className="text-slate-400 mr-1.5">Alert Tag:</span>
                <span className="text-rose-300 font-semibold">
                  SYS_ALERT_CONFIRMED_FRAUD // JUSTIFICATION: {quickFlagJustification.trim() || '<awaiting mandatory justification...>'}
                </span>
              </div>
            </div>

            {/* AI Suggestion Action Bar & Presets */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-3 flex-wrap p-3 rounded-xl bg-violet-500/10 border border-violet-500/30">
                <div className="text-xs">
                  <div className="font-semibold text-white flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-violet-300" />
                    AI Forensic Evidence Synthesis
                  </div>
                  <p className="text-[11px] text-slate-300 mt-0.5">
                    Analyzes risk score, device/IP telemetry, triggered rules, and timeline events into an audit-ready summary.
                  </p>
                </div>
                <button
                  id="btn-ai-suggest-quick-flag-justification"
                  data-testid="btn-ai-suggest-quick-flag-justification"
                  type="button"
                  onClick={handleGenerateAiJustificationSuggestion}
                  disabled={isGeneratingAiSuggestion}
                  className="px-3.5 py-2 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-60 border border-violet-400/50 text-white font-semibold text-xs flex items-center gap-2 transition-colors shadow-lg shadow-violet-600/25 shrink-0"
                  title="Analyze current transaction evidence with AI to generate a pre-written, professional fraud investigation summary"
                >
                  {isGeneratingAiSuggestion ? (
                    <RefreshCcw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {isGeneratingAiSuggestion
                      ? 'Analyzing Evidence...'
                      : aiSuggestionMeta
                        ? 'Regenerate AI Suggestion'
                        : 'AI Suggestion'}
                  </span>
                </button>
              </div>

              {aiSuggestionMeta && (
                <div
                  id="quick-flag-ai-evidence-signals"
                  data-testid="quick-flag-ai-evidence-signals"
                  className="p-3 rounded-xl bg-black/50 border border-violet-500/30 space-y-2 animate-in fade-in duration-200"
                >
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="text-[11px] font-semibold text-violet-300 flex items-center gap-1.5">
                      <BrainCircuit className="w-3.5 h-3.5 text-violet-400" />
                      Evidence Signals Analyzed
                    </span>
                    <span className="px-2 py-0.5 rounded bg-violet-500/20 border border-violet-400/30 text-[10px] font-mono text-violet-200">
                      Gemini Forensic Engine
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {aiSuggestionMeta.evidenceSignals.map((sig, i) => (
                      <span
                        key={i}
                        className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/10 text-[11px] font-mono text-slate-200"
                      >
                        {sig}
                      </span>
                    ))}
                  </div>
                  {aiSuggestionMeta.recommendedAction && (
                    <div className="text-[11px] text-emerald-300 pt-1 border-t border-white/5">
                      <span className="font-semibold text-slate-300 mr-1">Recommended Follow-up:</span>
                      {aiSuggestionMeta.recommendedAction}
                    </div>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5">
                {QUICK_FLAG_JUSTIFICATION_PRESETS.map((preset, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setQuickFlagJustification(preset);
                      setQuickFlagError(null);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/30 text-[11px] text-slate-300 hover:text-rose-100 transition-colors text-left"
                  >
                    + {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="input-quick-flag-justification"
                className="text-xs font-semibold text-rose-200 block"
              >
                Mandatory Justification Summary
              </label>
              <textarea
                id="input-quick-flag-justification"
                data-testid="input-quick-flag-justification"
                rows={3}
                autoFocus
                value={quickFlagJustification}
                onChange={e => {
                  setQuickFlagJustification(e.target.value);
                  if (quickFlagError && e.target.value.trim()) setQuickFlagError(null);
                }}
                placeholder="Enter mandatory justification note or click 'AI Suggestion' above to generate a professional fraud investigation summary..."
                className="w-full bg-black/70 border border-rose-500/40 focus:border-rose-400 rounded-xl px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 outline-none leading-relaxed custom-scrollbar"
              />
              {quickFlagError && (
                <div
                  id="quick-flag-justification-error"
                  data-testid="quick-flag-justification-error"
                  className="p-2.5 rounded-lg bg-rose-500/15 border border-rose-500/40 text-xs text-rose-200 flex items-start gap-2"
                >
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                  <span>{quickFlagError}</span>
                </div>
              )}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="textarea-modal-quick-flag-internal-note"
                  className="text-xs font-semibold text-slate-200"
                >
                  Internal Note (Optional)
                </label>
                <span className="text-[11px] text-slate-400">
                  Additional analyst context beyond mandatory justification
                </span>
              </div>
              <textarea
                id="textarea-modal-quick-flag-internal-note"
                data-testid="textarea-modal-quick-flag-internal-note"
                rows={2}
                value={quickFlagInternalNote}
                onChange={e => setQuickFlagInternalNote(e.target.value)}
                placeholder="Optional internal note: record secondary IOCs, escalation handoff notes, or internal review context..."
                className="w-full bg-black/60 border border-white/15 focus:border-emerald-400/60 rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-500 outline-none leading-relaxed custom-scrollbar"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/10">
              <button
                id="btn-cancel-quick-flag-justification"
                data-testid="btn-cancel-quick-flag-justification"
                type="button"
                onClick={() => {
                  setShowQuickFlagPrompt(false);
                  setQuickFlagError(null);
                }}
                className="px-4 py-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-300 transition-colors"
              >
                Cancel
              </button>
              <button
                id="btn-confirm-quick-flag-justification"
                data-testid="btn-confirm-quick-flag-justification"
                type="submit"
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors shadow-lg shadow-rose-600/25"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Confirm & Append to Alert Tag</span>
              </button>
            </div>
          </form>
        </div>,
        document.body
      )}

      {/* System Alert Confirmation Banner + Auth & Firestore Permanent Record Audit when Quick Flag is triggered or active */}
      {(quickFlagNotice || currentAnnotation === 'Confirmed Fraud' || Boolean(quickFlagCommitState)) && (
        <div
          id="quick-flag-timeline-alert-banner"
          data-testid="quick-flag-timeline-alert-banner"
          className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 space-y-2.5 animate-in fade-in duration-200"
        >
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-rose-500/25 border border-rose-500/40 text-rose-300">
                <AlertTriangle className="w-3.5 h-3.5" />
              </div>
              <div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-[9px] font-black uppercase tracking-widest text-rose-300">
                    Classification: Confirmed Fraud
                  </span>
                  <span
                    id="quick-flag-committed-system-tag"
                    data-testid="quick-flag-committed-system-tag"
                    className="px-1.5 py-0.5 rounded bg-rose-500/30 border border-rose-400/40 text-[8px] font-mono font-black text-white"
                  >
                    {quickFlagCommitState?.systemAlertTag ||
                      (lastCommittedJustification
                        ? `SYS_ALERT_CONFIRMED_FRAUD // JUSTIFICATION: ${lastCommittedJustification}`
                        : 'SYS_ALERT_CONFIRMED_FRAUD')}
                  </span>
                </div>
                <p className="text-[9px] text-rose-200/80">
                  System-generated alert tag with analyst justification committed to transaction forensic timeline.
                </p>
                {(quickFlagCommitState?.internalNote || lastCommittedInternalNote) && (
                  <p
                    id="quick-flag-committed-internal-note"
                    data-testid="quick-flag-committed-internal-note"
                    className="text-[9px] font-mono text-emerald-300 mt-1"
                  >
                    Internal Note: &ldquo;{quickFlagCommitState?.internalNote || lastCommittedInternalNote}&rdquo;
                  </p>
                )}
              </div>
            </div>
            {onViewTimeline && (
              <button
                type="button"
                onClick={onViewTimeline}
                className="px-2.5 py-1 rounded-lg bg-rose-500/25 hover:bg-rose-500/40 border border-rose-400/40 text-[8px] font-black uppercase tracking-widest text-white transition-all active:scale-95"
              >
                View Timeline Tag →
              </button>
            )}
          </div>

          {/* Auth Verification & Asynchronous Firestore Persistence Audit Strip */}
          <div
            id="quick-flag-firestore-commit-status"
            data-testid="quick-flag-firestore-commit-status"
            className="px-2.5 py-2 rounded-lg bg-black/50 border border-white/10 flex items-center justify-between gap-2 flex-wrap text-[8px] font-mono"
          >
            <div className="flex items-center gap-2 flex-wrap">
              <Shield
                className={`w-3 h-3 ${
                  quickFlagCommitState?.isAuthVerified || Boolean(auth.currentUser)
                    ? 'text-emerald-400'
                    : 'text-amber-400'
                }`}
              />
              <span
                className={`px-1.5 py-0.5 rounded font-black uppercase ${
                  quickFlagCommitState?.isAuthVerified || Boolean(auth.currentUser)
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                    : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                }`}
              >
                {quickFlagCommitState?.isAuthVerified || Boolean(auth.currentUser)
                  ? `AUTH VERIFIED (${quickFlagCommitState?.authEmail || auth.currentUser?.email || auth.currentUser?.uid || 'Firebase Token'})`
                  : 'AUTH CHECK: LOCAL SESSION (UNAUTHENTICATED)'}
              </span>

              <span className="text-slate-400">→</span>

              {quickFlagCommitState?.phase === 'VERIFYING_AUTH' ||
              quickFlagCommitState?.phase === 'PERSISTING_FIRESTORE' ? (
                <span className="text-blue-300 font-bold flex items-center gap-1">
                  <RefreshCcw className="w-2.5 h-2.5 animate-spin" />
                  ASYNC FIRESTORE UPDATE IN PROGRESS ({quickFlagCommitState.firestorePath})
                </span>
              ) : quickFlagCommitState?.phase === 'COMMITTED_FIRESTORE' ? (
                <span className="text-emerald-300 font-bold flex items-center gap-1">
                  <Check className="w-2.5 h-2.5" />
                  PERMANENTLY RECORDED IN FIRESTORE: {quickFlagCommitState.firestorePath}
                  {quickFlagCommitState.committedAt ? ` @ ${quickFlagCommitState.committedAt}` : ''}
                </span>
              ) : quickFlagCommitState?.phase === 'FIRESTORE_ERROR' ? (
                <span className="text-rose-300 font-bold">
                  FIRESTORE WRITE FAILED: {quickFlagCommitState.errorMessage || 'Permission denied'}
                </span>
              ) : auth.currentUser ? (
                <span className="text-emerald-300 font-bold">
                  FIRESTORE READY: transactions/{transactionId || 'active'}
                </span>
              ) : (
                <span className="text-amber-300 font-bold">
                  QUEUED IN DOSSIER BUFFER • SIGN IN TO COMMIT TO FIRESTORE
                </span>
              )}
            </div>

            {(!auth.currentUser || quickFlagCommitState?.phase === 'QUEUED_PENDING_AUTH') &&
              onAuthenticateAndSyncQuickFlag && (
                <button
                  id="btn-quick-flag-verify-auth-sync"
                  data-testid="btn-quick-flag-verify-auth-sync"
                  type="button"
                  onClick={onAuthenticateAndSyncQuickFlag}
                  className="px-2 py-1 rounded bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 font-black uppercase tracking-wider transition-all active:scale-95"
                >
                  Authenticate & Commit to DB
                </button>
              )}
          </div>
        </div>
      )}

      {/* Quick Forensic Tag Insertion Bar */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => appendQuickTag('CONFIRMED FRAUD: High-risk behavioral & velocity anomaly verified.')}
          className="px-2 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 text-rose-300 text-[8px] font-black uppercase tracking-wider transition-all active:scale-95"
        >
          + Fraud IOC
        </button>
        <button
          type="button"
          onClick={() => appendQuickTag('ESCALATED: Forwarded to Tier-2 SOC & AML Compliance for SAR review.')}
          className="px-2 py-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-300 text-[8px] font-black uppercase tracking-wider transition-all active:scale-95"
        >
          + Escalate KYC
        </button>
        <button
          type="button"
          onClick={() => appendQuickTag('FALSE POSITIVE: Verified legitimate customer travel / authorized device.')}
          className="px-2 py-1 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-300 text-[8px] font-black uppercase tracking-wider transition-all active:scale-95"
        >
          + False Positive
        </button>
        <button
          type="button"
          onClick={() => appendQuickTag('DEVICE/IP MISMATCH: ASN hop & session jitter exceed baseline threshold.')}
          className="px-2 py-1 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/25 text-blue-300 text-[8px] font-black uppercase tracking-wider transition-all active:scale-95"
        >
          + IP/Device Note
        </button>
      </div>

      {isEditing ? (
        <div className="space-y-2.5">
          <textarea
            id="textarea-forensic-annotation-notes"
            data-testid="textarea-forensic-annotation-notes"
            value={notes}
            onChange={e => setNotes(e.target.value)}
            className="w-full bg-black/60 border border-emerald-500/30 rounded-xl p-3.5 text-xs text-white outline-none focus:border-emerald-400 min-h-[100px] font-medium tracking-tight leading-relaxed placeholder:text-slate-500 custom-scrollbar"
            placeholder="Enter forensic investigation notes, behavioral findings, or case annotations..."
          />
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setNotes('')}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-rose-500/15 border border-white/10 hover:border-rose-500/30 text-[9px] font-black text-slate-400 hover:text-rose-400 uppercase tracking-widest transition-all active:scale-95"
              >
                Clear
              </button>
              {onOpenSaveAllPanel && (
                <button
                  type="button"
                  onClick={onOpenSaveAllPanel}
                  className="px-2.5 py-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-[9px] font-black text-blue-300 uppercase tracking-widest transition-all active:scale-95"
                >
                  Open Save Vault
                </button>
              )}
            </div>
            <button
              id="btn-commit-forensic-annotation-notes"
              data-testid="btn-commit-forensic-annotation-notes"
              type="button"
              onClick={handleCommitSave}
              className="px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black uppercase text-[9px] tracking-widest flex items-center gap-1.5 transition-all active:scale-95 shadow-lg shadow-emerald-500/20"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{savedNotice ? 'Saved Investigation Notes!' : 'Save Investigation Notes'}</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-black/50 border border-white/10 flex items-center justify-between gap-3">
          <p className="text-xs text-slate-200 leading-relaxed font-medium whitespace-pre-wrap break-words">
            {notes || initialNotes || 'No investigation notes recorded yet. Click Edit Mode or a quick tag above to add notes.'}
          </p>
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 text-[9px] font-black uppercase tracking-widest shrink-0 transition-all"
          >
            Edit Note
          </button>
        </div>
      )}
    </div>
  );
};

export const PolicyDesignerModal = ({ onClose }: { onClose: () => void }) => {
  const [policies] = useState([
    { id: 'POL-01', name: 'PII_REDACTOR', pattern: '\\d{3}-\\d{2}-\\d{4}', action: 'REDACT', status: 'ACTIVE' },
    { id: 'POL-02', name: 'CREDIT_CARD', pattern: '\\d{4}-\\d{4}-\\d{4}-\\d{4}', action: 'REDACT', status: 'ACTIVE' },
    { id: 'POL-03', name: 'SECRET_SCANNER', pattern: 'sk-[a-zA-Z0-9]{32,}', action: 'REDACT', status: 'ACTIVE' }
  ]);

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="w-full max-w-3xl bg-[#0f0f12] border border-white/10 rounded-[2.5rem] p-8 shadow-2xl animate-in zoom-in-95 duration-300">
        <div className="flex justify-between items-center mb-8">
          <div className="flex items-center gap-3">
             <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 shadow-inner">
                <Shield className="w-5 h-5 text-emerald-500" />
             </div>
             <h3 className="text-xl font-black text-white uppercase tracking-tight italic">Policy Designer (v2.4)</h3>
          </div>
          <button onClick={onClose} className="p-2 text-slate-500 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <div className="space-y-4 max-h-[400px] overflow-y-auto pr-2 custom-scrollbar">
          {policies.map(policy => (
            <div key={policy.id} className="p-6 rounded-2xl bg-white/5 border border-white/5 group hover:border-emerald-500/30 transition-all">
               <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-3">
                     <span className="text-[10px] font-black text-white uppercase tracking-widest">{policy.name}</span>
                     <span className="text-[8px] font-bold text-slate-500 font-mono tracking-tighter opacity-40 italic">{policy.id}</span>
                  </div>
                  <div className="flex items-center gap-2">
                     <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500 text-[8px] font-black uppercase tracking-widest italic">{policy.status}</span>
                     <button className="p-1.5 text-slate-500 hover:text-white transition-colors"><Edit className="w-3.5 h-3.5" /></button>
                  </div>
               </div>
               <div className="flex items-center gap-4">
                  <div className="flex-1 px-4 py-2 bg-black/40 border border-white/5 rounded-lg text-[10px] font-mono text-emerald-400">
                     {policy.pattern}
                  </div>
                  <div className="px-3 py-2 bg-rose-500/10 border border-rose-500/20 rounded-lg text-[9px] font-black text-rose-500 uppercase tracking-widest italic">
                     {policy.action}
                  </div>
               </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-8">
           <button className="py-4 rounded-2xl border border-white/10 text-white text-[10px] font-black uppercase tracking-widest hover:bg-white/5 transition-all flex items-center justify-center gap-2 italic">
              <Plus className="w-4 h-4" /> New Pattern Cluster
           </button>
           <button className="py-4 rounded-2xl bg-emerald-500 text-black text-[10px] font-black uppercase tracking-widest hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20 group">
              Compile & Hot-Reload Policy <Check className="w-4 h-4 inline ml-1 translate-y-[-1px]" />
           </button>
        </div>
      </div>
    </div>
  );
};

export const ProposeTagModal = ({ onPropose, onClose }: { onPropose: (tag: string, justification: string) => void, onClose: () => void }) => {
  const [activeTab, setActiveTab] = useState<'DRAFT' | 'CONSENSUS'>('DRAFT');
  const [tag, setTag] = useState('');
  const [justification, setJustification] = useState('');

  const consensusItems = [
    { id: 'T-01', tag: 'HIGH_VELOCITY_EGRESS', votes: 8, threshold: 10, status: 'VOTING' },
    { id: 'T-02', tag: 'LATERAL_MS_OFFICE', votes: 12, threshold: 10, status: 'APPROVED' },
    { id: 'T-03', tag: 'NATIVE_BINARY_SPOOF', votes: 3, threshold: 10, status: 'REJECTED' }
  ];

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300">
      <div className="w-full max-w-lg bg-[#0f0f12] border border-white/10 rounded-[2.5rem] p-8 shadow-2xl animate-in zoom-in-95 duration-300">
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center gap-3">
             <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20 shadow-inner">
                <Tag className="w-5 h-5 text-blue-500" />
             </div>
             <h3 className="text-xl font-black text-white uppercase tracking-tight italic">Forensic Tag Nexus</h3>
          </div>
          <button onClick={onClose} className="p-2 text-slate-500 hover:text-white transition-colors"><X className="w-5 h-5" /></button>
        </div>

        <div className="flex gap-6 mb-8 border-b border-white/5">
          <button 
            onClick={() => setActiveTab('DRAFT')}
            className={`pb-4 text-[10px] font-black uppercase tracking-widest transition-all relative ${activeTab === 'DRAFT' ? 'text-blue-500' : 'text-slate-500 hover:text-slate-300'}`}
          >
            Draft Proposal
            {activeTab === 'DRAFT' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 animate-in slide-in-from-left-full duration-300" />}
          </button>
          <button 
            onClick={() => setActiveTab('CONSENSUS')}
            className={`pb-4 text-[10px] font-black uppercase tracking-widest transition-all relative ${activeTab === 'CONSENSUS' ? 'text-blue-500' : 'text-slate-500 hover:text-slate-300'}`}
          >
            Consensus Status
            {activeTab === 'CONSENSUS' && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-500 animate-in slide-in-from-left-full duration-300" />}
          </button>
        </div>

        {activeTab === 'DRAFT' ? (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
             <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Proposed Name</label>
                <input 
                  type="text" 
                  value={tag}
                  onChange={e => setTag(e.target.value)}
                  className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-blue-500/50"
                  placeholder="e.g. STRUCTURING_TYPE_B"
                />
             </div>
             
             <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Justification Artifacts</label>
                <textarea 
                  value={justification}
                  onChange={e => setJustification(e.target.value)}
                  className="w-full bg-black/40 border border-white/5 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-blue-500/50 min-h-[120px]"
                  placeholder="Describe why this tag is necessary for current investigation..."
                />
             </div>

             <button 
              onClick={() => { onPropose(tag, justification); onClose(); }} 
              disabled={!tag || !justification}
              className="w-full mt-4 py-4 bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed text-black rounded-2xl text-[10px] font-black uppercase tracking-widest hover:bg-blue-400 transition-all flex items-center justify-center gap-2 italic shadow-lg shadow-blue-500/20"
            >
              <Save className="w-4 h-4" /> Submit to Consensus
            </button>
          </div>
        ) : (
          <div className="space-y-4 max-h-[350px] overflow-y-auto pr-2 custom-scrollbar animate-in fade-in slide-in-from-bottom-2 duration-300">
             {consensusItems.map(p => (
               <div key={p.id} className="p-5 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-between group hover:border-blue-500/30 transition-all">
                  <div>
                     <div className="text-[11px] font-black text-white uppercase tracking-widest mb-1 italic">{p.tag}</div>
                     <div className="flex items-center gap-2">
                        <span className="text-[8px] font-bold text-slate-500 font-mono tracking-tighter opacity-50 uppercase">PROPOSAL_UID: {p.id}</span>
                        <span className="text-[8px] font-bold text-blue-500/50 uppercase tracking-widest font-black italic">Agreement: {p.votes}/{p.threshold}</span>
                     </div>
                  </div>
                  <div className={`text-[8px] font-black uppercase px-2 py-0.5 rounded border italic ${
                    p.status === 'APPROVED' ? 'text-emerald-500 border-emerald-500/20 bg-emerald-500/10' :
                    p.status === 'REJECTED' ? 'text-rose-500 border-rose-500/20 bg-rose-500/10' :
                    'text-amber-500 border-amber-500/20 bg-amber-500/10'
                  }`}>
                     {p.status}
                  </div>
               </div>
             ))}
             
             <div className="p-4 rounded-xl border border-dashed border-white/10 text-center opacity-40">
                <p className="text-[9px] font-black text-slate-500 uppercase tracking-widest">Awaiting community validation for {consensusItems.length} active nodes</p>
             </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const SandboxShellModal = ({ onClose }: { onClose: () => void }) => {
  const [commands, setCommands] = useState<{ cmd: string, output: string }[]>([
    { cmd: 'sysctl cortex.sandbox.init', output: '隔离状态: 硬核锁定 [ENFORCED]\n加载核心模块... [OK]\n建立虚拟IO堆栈... [OK]' }
  ]);
  const [input, setInput] = useState('');
  const sessionId = 'SEC-X1-9982';

  const handleCommand = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input) return;

    let output = '';
    const cmd = input.trim().toLowerCase();

    if (cmd === 'help') {
      output = 'Available Commands:\n- ls /mnt/quarantine\n- sysinfo\n- ps\n- clear\n- detach';
    } else if (cmd === 'ls /mnt/quarantine') {
      output = 'total 2\n-r-------- 1 root root  1.2M May 12 19:14 malware_samples_v2.bin\n-r-------- 1 root root  245K May 12 19:20 heuristic_artifact_04.tmp';
    } else if (cmd === 'sysinfo') {
      output = 'Kernel: Cortex-Hardened v4.2.1-isolated\nArch: x86_64_sandbox\nMemory: 512MB [VIRTUAL]\nProcess Isolation: Heavyweight';
    } else if (cmd === 'clear') {
      setCommands([]);
      setInput('');
      return;
    } else if (cmd === 'ps') {
      output = 'PID TTY          TIME CMD\n  1 pts/0    00:00:00 bash\n 42 pts/0    00:00:01 cortex-monitor\n 89 pts/0    00:00:00 ps';
    } else {
      output = `sh: command not found: ${cmd}`;
    }

    setCommands(prev => [...prev, { cmd: input, output }]);
    setInput('');
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="w-full max-w-4xl h-[600px] bg-black border border-emerald-500/30 rounded-[2rem] shadow-[0_0_50px_rgba(16,185,129,0.1)] flex flex-col overflow-hidden animate-in zoom-in-95 duration-300">
        <div className="p-6 border-b border-white/5 bg-emerald-500/5 flex justify-between items-center">
          <div className="flex items-center gap-3">
             <Terminal className="w-5 h-5 text-emerald-500" />
             <h3 className="text-sm font-black text-white uppercase tracking-widest italic">Cortex Sandbox Isolated Shell <span className="text-emerald-500/40 ml-2 text-[10px]">[SECURE_ZONE]</span></h3>
          </div>
          <button onClick={onClose} className="p-2 text-slate-500 hover:text-white transition-colors group">
             <X className="w-5 h-5 group-hover:rotate-90 transition-transform" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 font-mono text-xs custom-scrollbar bg-black/80">
          <div className="mb-4 text-emerald-500 opacity-60">
            Welcome to Cortex Isolated Environment v4.2.1 (sandbox-X1)<br />
            Type 'help' for available diagnostic commands.
          </div>
          
          {commands.map((c, i) => (
            <div key={i} className="mb-4 animate-in fade-in slide-in-from-left-2 duration-300">
               <div className="flex items-center gap-2 mb-1">
                  <span className="text-emerald-500/50">cortex@sandbox:~$</span>
                  <span className="text-white font-bold">{c.cmd}</span>
               </div>
               <pre className="text-slate-400 whitespace-pre-wrap leading-relaxed border-l border-white/10 pl-4 py-1 ml-2">{c.output}</pre>
            </div>
          ))}
          <form onSubmit={handleCommand} className="flex items-center gap-2">
             <span className="text-emerald-500/50">cortex@sandbox:~$</span>
             <input 
               autoFocus
               type="text" 
               value={input}
               onChange={e => setInput(e.target.value)}
               className="bg-transparent border-none outline-none text-emerald-400 flex-1 caret-emerald-500"
               spellCheck="false"
             />
          </form>
        </div>

        <div className="p-4 border-t border-white/5 bg-black/40 flex justify-between items-center">
           <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 text-[9px] font-black uppercase text-emerald-500 italic">
                 <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                 IO_INTERCEPT: ACTIVE
              </div>
              <div className="flex items-center gap-2 text-[9px] font-black uppercase text-rose-500 italic">
                 <ShieldAlert className="w-3 h-3" />
                 EGRESS_LOCKDOWN: ON
              </div>
           </div>
           <div className="text-[9px] font-mono text-slate-600">SESSION: {sessionId}</div>
        </div>
      </div>
    </div>
  );
};
