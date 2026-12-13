import React from 'react';
import { Radar, UserCheck, KeyRound, Lock, Wifi, ShieldAlert, X, LogOut } from 'lucide-react';
import { VPCServicePerimeter, IAMPolicy, CMEKConfig, SecurityLog } from '../../types';
import { isSecureConnection, getTLSVersion } from '../lib/security';

export const MetricCard = ({ label, value, color, icon: Icon }: { label: string, value: string | number, color: string, icon: any }) => {
  const getColorStyle = (c: string) => {
    switch (c) {
      case 'emerald': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20 shadow-emerald-500/5';
      case 'blue': return 'text-blue-400 bg-blue-500/10 border-blue-500/20 shadow-blue-500/5';
      case 'purple': return 'text-purple-400 bg-purple-500/10 border-purple-500/20 shadow-purple-500/5';
      default: return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20 shadow-emerald-500/5';
    }
  };
  
  const colorStyle = getColorStyle(color);
  const textColor = colorStyle.split(' ')[0];

  return (
    <div className={`p-8 rounded-[2rem] bg-white/5 border border-white/10 flex flex-col justify-between relative overflow-hidden group hover:bg-white/[0.08] transition-all cursor-default shadow-2xl ${colorStyle}`}>
      <div className="flex items-center justify-between mb-8">
        <span className="text-xs font-black text-slate-500 uppercase tracking-[0.2em]">{label}</span>
        <Icon className={`w-5 h-5 opacity-40 group-hover:opacity-100 transition-opacity ${textColor}`} />
      </div>
      <span className={`text-4xl font-black tabular-nums tracking-tighter ${textColor}`}>{value}</span>
      <div className={`absolute bottom-0 right-0 w-32 h-32 opacity-10 group-hover:opacity-20 transition-opacity blur-3xl rounded-full translate-x-1/2 translate-y-1/2 ${color === 'emerald' ? 'bg-emerald-500' : color === 'blue' ? 'bg-blue-500' : 'bg-purple-500'}`}></div>
    </div>
  );
};

export const StatCard = ({ icon: Icon, label, value, color }: { icon: any, label: string, value: string | number, color: string }) => (
  <div className="bg-white/5 border border-white/10 rounded-[1.5rem] p-6 group hover:bg-white/[0.08] transition-all cursor-default shadow-xl">
    <div className="flex items-center gap-4 mb-3">
      <div className={`p-3 rounded-2xl bg-black/40 border border-white/5 ${color} group-hover:scale-110 transition-transform shadow-lg shadow-black/20`}><Icon className="w-5 h-5" /></div>
      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">{label}</span>
    </div>
    <div className="text-3xl font-black text-white tabular-nums tracking-tighter">{value}</div>
  </div>
);

export const VPCManager: React.FC<{ perimeter: VPCServicePerimeter; onUpdate: (status: VPCServicePerimeter['status']) => void }> = ({ perimeter, onUpdate }) => {
  return (
    <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
      <div className="flex items-center justify-between mb-6">
        <h4 className="text-xs font-black text-white uppercase flex items-center gap-2">
          <Radar className="w-3.5 h-3.5 text-blue-400" /> VPC Service Controls
        </h4>
        <div className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase ${
          perimeter.status === 'Enforced' ? 'bg-emerald-500/10 text-emerald-500' :
          perimeter.status === 'Dry Run' ? 'bg-amber-500/10 text-amber-500' :
          'bg-rose-500/10 text-rose-500'
        }`}>
          {perimeter.status}
        </div>
      </div>
      
      <div className="space-y-4">
        <div>
          <div className="text-[8px] text-slate-500 uppercase font-black mb-1">Perimeter Name</div>
          <div className="text-[10px] text-white font-bold">{perimeter.name}</div>
        </div>

        <div>
          <div className="text-[8px] text-slate-500 uppercase font-black mb-1">Restricted Services</div>
          <div className="flex flex-wrap gap-1 mt-1">
            {perimeter.restrictedServices.map(service => (
              <span key={service} className="px-2 py-0.5 bg-blue-500/10 text-blue-400 text-[8px] font-black rounded-md border border-blue-500/20">
                {service}
              </span>
            ))}
          </div>
        </div>

        <div>
          <div className="text-[8px] text-slate-500 uppercase font-black mb-1">Access Levels</div>
          <div className="text-[9px] text-slate-300 font-mono break-all">{perimeter.accessLevels[0]}</div>
        </div>

        <div className="pt-4 border-t border-white/5 flex items-center justify-between">
          <div className="text-[8px] text-slate-500 uppercase font-black">
            Last Updated: {new Date(perimeter.lastUpdated).toLocaleDateString()}
          </div>
          <div className="flex gap-2">
            <button 
              onClick={() => onUpdate('Dry Run')}
              className={`px-3 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all ${perimeter.status === 'Dry Run' ? 'bg-amber-500 text-black' : 'bg-white/5 text-slate-400 hover:bg-white/10'}`}
            >
              Dry Run
            </button>
            <button 
              onClick={() => onUpdate('Enforced')}
              className={`px-3 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all ${perimeter.status === 'Enforced' ? 'bg-emerald-500 text-black' : 'bg-white/5 text-slate-400 hover:bg-white/10'}`}
            >
              Enforce
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const IAMManager: React.FC<{ policies: IAMPolicy[]; onUpdate: (role: string, member: string, action: 'add' | 'remove') => void }> = ({ policies, onUpdate }) => {
  const [newMember, setNewMember] = React.useState('');
  const [selectedRole, setSelectedRole] = React.useState(policies[0]?.role || '');

  return (
    <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
      <h4 className="text-xs font-black text-white uppercase mb-6 flex items-center gap-2">
        <UserCheck className="w-3.5 h-3.5 text-purple-400" /> IAM Access Control
      </h4>
      
      <div className="space-y-6">
        {policies.map(policy => (
          <div key={policy.role} className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-black text-purple-400 uppercase tracking-widest">{policy.role}</span>
              <span className="text-[8px] text-slate-500 font-bold">{policy.members.length} Members</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {policy.members.map(member => (
                <div key={member} className="flex items-center gap-2 px-2 py-1 bg-white/5 border border-white/5 rounded-lg group">
                  <span className="text-[9px] text-slate-300 font-mono">{member}</span>
                  <button 
                    onClick={() => onUpdate(policy.role, member, 'remove')}
                    className="opacity-0 group-hover:opacity-100 text-rose-500 hover:text-rose-400 transition-all"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}

        <div className="pt-4 border-t border-white/5 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <select 
              value={selectedRole}
              onChange={e => setSelectedRole(e.target.value)}
              className="bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-[10px] text-white outline-none focus:border-purple-500/50"
            >
              {policies.map(p => <option key={p.role} value={p.role}>{p.role}</option>)}
            </select>
            <input 
              type="text"
              placeholder="user:email@example.com"
              value={newMember}
              onChange={e => setNewMember(e.target.value)}
              className="bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-[10px] text-white outline-none focus:border-purple-500/50 placeholder:text-slate-700"
            />
          </div>
          <button 
            onClick={() => {
              if (newMember) {
                onUpdate(selectedRole, newMember, 'add');
                setNewMember('');
              }
            }}
            className="w-full py-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-500 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all"
          >
            Grant Access
          </button>
        </div>
      </div>
    </div>
  );
};

export const CMEKManager: React.FC<{ config: CMEKConfig; onRotate: () => void }> = ({ config, onRotate }) => {
  return (
    <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
      <div className="flex items-center justify-between mb-6">
        <h4 className="text-xs font-black text-white uppercase flex items-center gap-2">
          <KeyRound className="w-3.5 h-3.5 text-emerald-400" /> Customer-Managed Encryption Keys (CMEK)
        </h4>
        <div className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase ${
          config.status === 'Active' ? 'bg-emerald-500/10 text-emerald-500' :
          config.status === 'Rotating' ? 'bg-blue-500/10 text-blue-500 animate-pulse' :
          'bg-rose-500/10 text-rose-500'
        }`}>
          {config.status}
        </div>
      </div>
      
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-[8px] text-slate-500 uppercase font-black mb-1">Provider</div>
            <div className="text-[10px] text-white font-bold">{config.keyProvider}</div>
          </div>
          <div>
            <div className="text-[8px] text-slate-500 uppercase font-black mb-1">Algorithm</div>
            <div className="text-[10px] text-white font-bold">{config.encryptionAlgorithm}</div>
          </div>
        </div>
        
        <div>
          <div className="text-[8px] text-slate-500 uppercase font-black mb-1">Key URI</div>
          <div className="text-[9px] text-slate-300 font-mono break-all bg-black/20 p-2 rounded-lg border border-white/5">{config.keyUri}</div>
        </div>

        <div>
          <div className="text-[8px] text-slate-500 uppercase font-black mb-1">Service Account</div>
          <div className="text-[9px] text-slate-300 font-mono break-all">{config.serviceAccount}</div>
        </div>

        <div className="pt-4 border-t border-white/5 flex items-center justify-between">
          <div>
            <div className="text-[8px] text-slate-500 uppercase font-black mb-1">Last Rotation</div>
            <div className="text-[10px] text-white font-bold">{new Date(config.lastRotation).toLocaleDateString()}</div>
          </div>
          <button 
            onClick={onRotate}
            disabled={config.status === 'Rotating'}
            className="px-4 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all disabled:opacity-50"
          >
            {config.status === 'Rotating' ? 'Rotating...' : 'Rotate Key'}
          </button>
        </div>
      </div>
    </div>
  );
};

export const SecurityStatus: React.FC = () => {
  const secure = isSecureConnection();
  const tls = getTLSVersion();

  return (
    <div className="flex items-center gap-3 px-4 py-2 rounded-2xl bg-white/5 border border-white/10 shadow-inner">
      <div className="flex items-center gap-2">
        <div className={`w-2 h-2 rounded-full ${secure ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.4)]' : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.4)]'}`} />
        <div className="flex flex-col">
          <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest leading-none mb-0.5">Connection</span>
          <span className={`text-[9px] font-bold uppercase tracking-tighter ${secure ? 'text-emerald-400' : 'text-rose-400'}`}>
            {secure ? 'HTTPS Secure' : 'Insecure HTTP'}
          </span>
        </div>
      </div>
      <div className="w-px h-6 bg-white/10" />
      <div className="flex items-center gap-2">
        <Lock className="w-3 h-3 text-blue-400" />
        <div className="flex flex-col">
          <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest leading-none mb-0.5">Encryption</span>
          <span className="text-[9px] font-bold text-blue-400 uppercase tracking-tighter">{tls} Active</span>
        </div>
      </div>
      <div className="w-px h-6 bg-white/10" />
      <div className="flex items-center gap-2">
        <Wifi className="w-3 h-3 text-purple-400" />
        <div className="flex flex-col">
          <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest leading-none mb-0.5">Protocol</span>
          <span className="text-[9px] font-bold text-purple-400 uppercase tracking-tighter">TLS 1.2+ Enforced</span>
        </div>
      </div>
    </div>
  );
};

export const SecurityLogViewer: React.FC<{ logs: SecurityLog[] }> = ({ logs }) => {
  return (
    <div className="bg-black/40 border border-white/5 rounded-2xl overflow-hidden">
      <div className="p-4 border-b border-white/5 bg-white/5 flex items-center justify-between">
        <h3 className="text-[10px] font-black text-white uppercase tracking-widest flex items-center gap-2">
          <ShieldAlert className="w-3.5 h-3.5 text-rose-500" /> Security Event Audit Log
        </h3>
        <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Real-Time Monitoring Active</span>
      </div>
      <div className="max-h-[400px] overflow-y-auto font-mono text-[9px]">
        {logs.length === 0 ? (
          <div className="p-8 text-center text-slate-600 uppercase font-black italic">No security events recorded</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/5 bg-white/5">
                <th className="p-3 text-slate-500 uppercase font-black">Timestamp</th>
                <th className="p-3 text-slate-500 uppercase font-black">Event</th>
                <th className="p-3 text-slate-500 uppercase font-black">Severity</th>
                <th className="p-3 text-slate-500 uppercase font-black">Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                  <td className="p-3 text-slate-400">{new Date(log.timestamp).toLocaleTimeString()}</td>
                  <td className="p-3 font-bold text-white uppercase">{log.event}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full font-black uppercase ${
                      log.severity === 'CRITICAL' ? 'bg-rose-500/20 text-rose-500' :
                      log.severity === 'WARNING' ? 'bg-amber-500/20 text-amber-500' :
                      'bg-emerald-500/20 text-emerald-500'
                    }`}>
                      {log.severity}
                    </span>
                  </td>
                  <td className="p-3 text-slate-500 italic">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export const LogoutConfirmModal = ({ onConfirm, onCancel }: { onConfirm: () => void; onCancel: () => void }) => {
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="w-full max-w-md bg-[#0f0f12] border border-white/10 rounded-[2.5rem] p-8 shadow-2xl animate-in zoom-in-95 duration-300 relative overflow-hidden">
        <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-rose-500 to-transparent opacity-50" />
        
        <div className="flex flex-col items-center text-center">
          <div className="w-20 h-20 rounded-3xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mb-6 shadow-lg shadow-rose-500/10">
            <ShieldAlert className="w-10 h-10 text-rose-500 animate-pulse" />
          </div>
          
          <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-3">Terminate Session?</h2>
          <p className="text-xs text-slate-500 font-bold uppercase tracking-widest leading-relaxed mb-8">
            You are about to disconnect from the secure forensic interface. All active investigation drafts will be cleared.
          </p>
          
          <div className="grid grid-cols-2 gap-4 w-full">
            <button 
              onClick={onCancel}
              className="flex items-center justify-center gap-2 px-6 py-4 rounded-2xl bg-white/5 border border-white/10 text-slate-400 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 hover:text-white transition-all active:scale-95"
            >
              <X className="w-4 h-4" /> Abort
            </button>
            <button 
              onClick={onConfirm}
              className="flex items-center justify-center gap-2 px-6 py-4 rounded-2xl bg-rose-500 text-white text-[10px] font-black uppercase tracking-widest hover:bg-rose-600 transition-all active:scale-95 shadow-lg shadow-rose-500/20"
            >
              <LogOut className="w-4 h-4" /> Disconnect Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const PolicyCard = ({ icon: Icon, label, status, description }: { icon: any, label: string, status: string, description: string }) => (
  <div className="p-4 rounded-2xl bg-black/40 border border-white/5 hover:border-rose-500/20 transition-all group">
    <div className="flex items-center justify-between mb-2">
      <div className="flex items-center gap-3">
        <div className="p-2 rounded-xl bg-white/5 border border-white/5 group-hover:scale-110 transition-transform">
          <Icon className="w-4 h-4 text-rose-500" />
        </div>
        <span className="text-[10px] font-black text-white uppercase tracking-widest">{label}</span>
      </div>
      <span className="text-[8px] font-black uppercase px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-500 border border-emerald-500/20">{status}</span>
    </div>
    <p className="text-[9px] text-slate-500 font-medium leading-relaxed">{description}</p>
  </div>
);
