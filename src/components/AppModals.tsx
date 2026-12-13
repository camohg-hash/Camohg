import React, { useState, useRef, useEffect } from 'react';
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
  RefreshCcw,
  UserPlus
} from 'lucide-react';
import { 
  Connector,
  Role,
  Analyst
} from '../../types';
import { collection, onSnapshot, doc, setDoc, deleteDoc } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';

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
  const [analysts, setAnalysts] = useState<Analyst[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Form State for Provisioning
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<Role>(Role.ANALYST);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Real-time sync with firestore
  useEffect(() => {
    if (!auth.currentUser) {
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    const unsub = onSnapshot(collection(db, 'analysts'), (snapshot) => {
      const list = snapshot.docs.map(doc => doc.data() as Analyst);
      setAnalysts(list);
      setIsLoading(false);
    }, (err) => {
      console.error("Failed to fetch operators:", err);
      setIsLoading(false);
    });
    return () => unsub();
  }, []);

  const handleProvision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser) {
      setErrorMsg('Authentication required to provision operators.');
      return;
    }
    setIsSubmitting(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      const newId = `AN-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
      const clearanceVal = role === Role.ADMIN ? 4 : role === Role.AUDITOR ? 3 : 2;
      
      const newAnalyst: Analyst = {
        id: newId,
        name,
        role,
        clearance: clearanceVal,
        avatarColor: role === Role.ADMIN ? 'from-rose-500 to-red-600' : role === Role.AUDITOR ? 'from-amber-500 to-orange-600' : 'from-blue-500 to-indigo-600',
        location: { city: 'Neo-Tokyo Hub', coords: { lat: 35.6762, lng: 139.6503 } },
        groupIds: []
      };

      await setDoc(doc(db, 'analysts', newId), newAnalyst);
      
      setSuccessMsg(`Operator ${name} has been successfully provisioned.`);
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
    if (!auth.currentUser) return;
    if (confirm(`Are you sure you want to de-authorize and remove operator ${id}?`)) {
      try {
        await deleteDoc(doc(db, 'analysts', id));
      } catch (err: any) {
        setErrorMsg('Failed to remove analyst: ' + err.message);
      }
    }
  };

  const defaultSecurityOfficers = [
    { id: 'AN-ADMIN', name: 'Camohg 1', role: Role.ADMIN, clearance: 4, avatarColor: 'from-rose-500 to-red-600' },
    { id: 'AN-AUDIT', name: 'Camohg 2', role: Role.AUDITOR, clearance: 3, avatarColor: 'from-amber-500 to-orange-600' },
    { id: 'AN-ANALYST1', name: 'Camohg 3', role: Role.ANALYST, clearance: 2, avatarColor: 'from-blue-500 to-indigo-600' },
    { id: 'AN-ANALYST2', name: 'Camohg 3', role: Role.ANALYST, clearance: 2, avatarColor: 'from-emerald-500 to-teal-600' },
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
                            {analyst.role} // Level {analyst.clearance} Clearance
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
                    <option value={Role.ANALYST}>Forensic Analyst (Level 2)</option>
                    <option value={Role.AUDITOR}>Compliance Auditor (Level 3)</option>
                    <option value={Role.ADMIN}>System Administrator (Level 4)</option>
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

export const ForensicAnnotationPanel = ({ initialNotes, onSave }: { initialNotes: string, onSave: (notes: string) => void }) => {
  const [notes, setNotes] = useState(initialNotes);
  const [isEditing, setIsEditing] = useState(false);

  return (
    <div className="p-5 rounded-2xl bg-white/5 border border-white/10 shadow-2xl">
      <div className="flex justify-between items-center mb-4">
        <h3 className="text-[10px] font-black uppercase text-slate-500 tracking-widest flex items-center gap-2">
           <FileText className="w-3.5 h-3.5" /> Investigation Notes
        </h3>
        {!isEditing ? (
          <button onClick={() => setIsEditing(true)} className="text-[10px] font-bold text-blue-400 hover:text-blue-300 transition-colors flex items-center gap-1 uppercase tracking-widest active:scale-95">
            <Edit className="w-3 h-3" /> Edit Mode
          </button>
        ) : (
          <div className="flex items-center gap-4">
             <button onClick={() => { onSave(notes); setIsEditing(false); }} className="text-[10px] font-black text-emerald-500 uppercase tracking-widest active:scale-95">Commit</button>
             <button onClick={() => { setNotes(initialNotes); setIsEditing(false); }} className="text-[10px] font-black text-slate-500 uppercase tracking-widest active:scale-95">Discard</button>
          </div>
        ) }
      </div>
      {isEditing ? (
        <textarea 
          value={notes}
          onChange={e => setNotes(e.target.value)}
          className="w-full bg-black/40 border border-white/10 rounded-xl p-4 text-xs text-slate-300 outline-none focus:border-blue-500/50 min-h-[120px] font-bold tracking-tight leading-relaxed placeholder:text-slate-800"
          placeholder="ENTER SYSTEM ARTIFACT ANALYSIS..."
        />
      ) : (
        <div className="p-4 rounded-xl bg-black/40 border border-white/5">
           <p className="text-[10px] text-slate-400 leading-relaxed font-bold uppercase tracking-widest italic opacity-60">
             {initialNotes || 'NO SYSTEM ARTIFACT ANALYSIS RECORDED FOR THIS PAYLOAD.'}
           </p>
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
