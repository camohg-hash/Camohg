import React, { useState } from 'react';
import {
  X,
  Shield,
  ShieldCheck,
  UserPlus,
  Users,
  UserCheck,
  KeyRound,
  CheckCircle2,
  Trash2,
  RefreshCcw,
  Search,
  Lock,
  Sparkles,
  Building2,
  Layers,
  ShieldAlert
} from 'lucide-react';
import {
  Analyst,
  IAMPolicy,
  Role,
  ADMIN_SPACE_ALLOWLIST,
  isAuthorizedForAdminSpace
} from '../../types';
import { auth } from '../lib/firebase';

export type AdminModalTab = 'PROVISION_AGENT' | 'ANALYSTS' | 'IAM_ACCESS';

interface AdminControlModalProps {
  isOpen: boolean;
  initialTab?: AdminModalTab;
  onClose: () => void;
  provisionedAgents: Analyst[];
  currentAnalyst: Analyst | null;
  onProvisionAgent: (userData: {
    name: string;
    email: string;
    password?: string;
    role: Role;
    city?: string;
    groupId?: string;
    autoSwitch?: boolean;
  }) => Promise<Analyst>;
  onActivateAgent: (agent: Analyst) => void;
  onRevokeAgent: (agentId: string) => void;
  iamPolicies: IAMPolicy[];
  onUpdateIamPolicy: (role: string, member: string, action: 'add' | 'remove') => void;
}

export const AdminControlModal: React.FC<AdminControlModalProps> = ({
  isOpen,
  initialTab = 'PROVISION_AGENT',
  onClose,
  provisionedAgents,
  currentAnalyst,
  onProvisionAgent,
  onActivateAgent,
  onRevokeAgent,
  iamPolicies,
  onUpdateIamPolicy
}) => {
  const [activeTab, setActiveTab] = useState<AdminModalTab>(initialTab);

  // Provision New Agent form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState(
    () => `SEC-KEY-${Math.random().toString(36).substring(2, 8).toUpperCase()}`
  );
  const [role, setRole] = useState<Role>(Role.SENIOR_ANALYST);
  const [city, setCity] = useState('San Francisco SOC');
  const [groupId, setGroupId] = useState('GRP-ALPHA');
  const [autoSwitch, setAutoSwitch] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [provisionError, setProvisionError] = useState<string | null>(null);
  const [provisionedReceipt, setProvisionedReceipt] = useState<Analyst | null>(null);

  // Analysts directory filter state
  const [analystSearch, setAnalystSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<string>('ALL');

  // IAM Access state
  const [selectedIamRole, setSelectedIamRole] = useState<string>(
    iamPolicies[0]?.role || 'roles/forensic.admin'
  );
  const [newIamMember, setNewIamMember] = useState('');
  const [iamGrantNotice, setIamGrantNotice] = useState<string | null>(null);

  if (!isOpen) return null;

  const isAdminSpaceAllowed = isAuthorizedForAdminSpace(currentAnalyst);
  const camohgOperators = provisionedAgents.filter(agent =>
    isAuthorizedForAdminSpace(agent)
  );

  const applyPreset = (
    presetName: string,
    presetEmail: string,
    presetRole: Role,
    presetCity: string,
    presetGroup: string
  ) => {
    setName(presetName);
    setEmail(presetEmail);
    setRole(presetRole);
    setCity(presetCity);
    setGroupId(presetGroup);
    setPassword(`APLUS-${Math.random().toString(36).substring(2, 10).toUpperCase()}`);
    setProvisionError(null);
  };

  const handleProvisionSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    setProvisionError(null);
    setProvisionedReceipt(null);
    try {
      const finalName = name.trim() || `Agent-${Math.floor(100 + Math.random() * 900)}`;
      const finalEmail =
        email.trim() || `${finalName.toLowerCase().replace(/\s+/g, '.')}@define.ai`;
      const createdAgent = await onProvisionAgent({
        name: finalName,
        email: finalEmail,
        password,
        role,
        city,
        groupId,
        autoSwitch
      });
      setProvisionedReceipt(createdAgent);
      setName('');
      setEmail('');
      setPassword(`SEC-KEY-${Math.random().toString(36).substring(2, 8).toUpperCase()}`);
    } catch (err: unknown) {
      setProvisionError(
        err instanceof Error ? err.message : 'Failed to provision agent identity.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredAnalysts = provisionedAgents.filter(agent => {
    const matchesSearch =
      !analystSearch.trim() ||
      agent.name.toLowerCase().includes(analystSearch.toLowerCase()) ||
      agent.id.toLowerCase().includes(analystSearch.toLowerCase()) ||
      (agent.roleLabel || '').toLowerCase().includes(analystSearch.toLowerCase()) ||
      (agent.location?.city || '').toLowerCase().includes(analystSearch.toLowerCase());
    const matchesRole = roleFilter === 'ALL' || agent.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const totalIamBindings = iamPolicies.reduce((acc, p) => acc + p.members.length, 0);

  const handleGrantIamAccess = (e: React.FormEvent) => {
    e.preventDefault();
    const formattedMember = newIamMember.trim();
    if (!formattedMember || !selectedIamRole) return;
    const normalizedMember = formattedMember.includes(':')
      ? formattedMember
      : `user:${formattedMember}`;
    onUpdateIamPolicy(selectedIamRole, normalizedMember, 'add');
    setNewIamMember('');
    setIamGrantNotice(`Granted ${selectedIamRole} to ${normalizedMember}`);
    setTimeout(() => setIamGrantNotice(null), 3500);
  };

  return (
    <div
      id="admin-control-modal"
      data-testid="admin-control-modal"
      className="fixed inset-0 z-[110] flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-300"
    >
      <div className="w-full max-w-5xl bg-[#0d0d11] border border-emerald-500/30 rounded-[2.5rem] shadow-2xl shadow-emerald-500/10 flex flex-col max-h-[92vh] overflow-hidden animate-in zoom-in-95 duration-300">
        {/* Top Modal Header */}
        <div className="p-6 sm:p-8 pb-5 border-b border-white/10 bg-gradient-to-r from-emerald-500/[0.08] via-purple-500/[0.05] to-blue-500/[0.08]">
          <div className="flex items-start justify-between gap-4">
            <div className="flex items-center gap-3.5">
              <div className="p-3 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 shadow-inner">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <div className="flex items-center gap-2.5 flex-wrap">
                  <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight italic">
                    Admin Command & Identity Console
                  </h2>
                  <span
                    className={`px-2.5 py-0.5 rounded-full border text-[9px] font-mono font-black uppercase tracking-wider flex items-center gap-1.5 ${
                      isAdminSpaceAllowed
                        ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                        : 'bg-rose-500/20 border-rose-500/40 text-rose-300'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isAdminSpaceAllowed ? 'bg-emerald-400 animate-pulse' : 'bg-rose-400'
                      }`}
                    />
                    {isAdminSpaceAllowed
                      ? `AUTHORIZED: ${currentAnalyst?.name}`
                      : 'ACCESS RESTRICTED'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[9px] font-mono font-black uppercase">
                    ALLOWLIST: {ADMIN_SPACE_ALLOWLIST.join(' • ')} ONLY
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-slate-300 text-[9px] font-mono font-bold uppercase">
                    {auth.currentUser
                      ? `DB Sync: ${auth.currentUser.email || auth.currentUser.uid}`
                      : `Operator: ${currentAnalyst?.name || 'Guest'}`}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">
                  Restricted Admin Space (Camohg 1, Camohg 2, Camohg 3 Only) — Provisioning New Agent, Analysts Directory & IAM Access
                </p>
              </div>
            </div>

            <button
              id="btn-close-admin-modal"
              data-testid="btn-close-admin-modal"
              type="button"
              onClick={onClose}
              className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white transition-all"
              title="Close Admin Console"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Primary Navigation Tabs inside Admin Modal */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mt-6">
            <button
              id="admin-modal-tab-provision"
              data-testid="admin-modal-tab-provision"
              type="button"
              disabled={!isAdminSpaceAllowed}
              onClick={() => isAdminSpaceAllowed && setActiveTab('PROVISION_AGENT')}
              className={`p-3.5 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 disabled:opacity-40 disabled:cursor-not-allowed ${
                activeTab === 'PROVISION_AGENT' && isAdminSpaceAllowed
                  ? 'bg-emerald-500/15 border-emerald-500/50 text-white shadow-lg shadow-emerald-500/10'
                  : 'bg-black/40 border-white/10 text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`p-2 rounded-xl border ${
                    activeTab === 'PROVISION_AGENT' && isAdminSpaceAllowed
                      ? 'bg-emerald-500 text-black border-emerald-400'
                      : 'bg-white/5 text-emerald-400 border-white/10'
                  }`}
                >
                  <UserPlus className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-black uppercase tracking-wider">
                    Provision New Agent
                  </div>
                  <div className="text-[9px] text-slate-400 font-mono">
                    Deploy cryptographic identity
                  </div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[8px] font-mono font-black uppercase">
                {isAdminSpaceAllowed ? 'ACTIVE' : 'LOCKED'}
              </span>
            </button>

            <button
              id="admin-modal-tab-analysts"
              data-testid="admin-modal-tab-analysts"
              type="button"
              disabled={!isAdminSpaceAllowed}
              onClick={() => isAdminSpaceAllowed && setActiveTab('ANALYSTS')}
              className={`p-3.5 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 disabled:opacity-40 disabled:cursor-not-allowed ${
                activeTab === 'ANALYSTS' && isAdminSpaceAllowed
                  ? 'bg-blue-500/15 border-blue-500/50 text-white shadow-lg shadow-blue-500/10'
                  : 'bg-black/40 border-white/10 text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`p-2 rounded-xl border ${
                    activeTab === 'ANALYSTS' && isAdminSpaceAllowed
                      ? 'bg-blue-500 text-white border-blue-400'
                      : 'bg-white/5 text-blue-400 border-white/10'
                  }`}
                >
                  <Users className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-black uppercase tracking-wider">
                    Analysts Directory
                  </div>
                  <div className="text-[9px] text-slate-400 font-mono">
                    Manage clearance & sessions
                  </div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-blue-500/20 border border-blue-500/30 text-blue-300 text-[9px] font-mono font-black">
                {provisionedAgents.length}
              </span>
            </button>

            <button
              id="admin-modal-tab-iam"
              data-testid="admin-modal-tab-iam"
              type="button"
              disabled={!isAdminSpaceAllowed}
              onClick={() => isAdminSpaceAllowed && setActiveTab('IAM_ACCESS')}
              className={`p-3.5 rounded-2xl border text-left transition-all flex items-center justify-between gap-3 disabled:opacity-40 disabled:cursor-not-allowed ${
                activeTab === 'IAM_ACCESS' && isAdminSpaceAllowed
                  ? 'bg-purple-500/15 border-purple-500/50 text-white shadow-lg shadow-purple-500/10'
                  : 'bg-black/40 border-white/10 text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-3">
                <div
                  className={`p-2 rounded-xl border ${
                    activeTab === 'IAM_ACCESS' && isAdminSpaceAllowed
                      ? 'bg-purple-500 text-white border-purple-400'
                      : 'bg-white/5 text-purple-400 border-white/10'
                  }`}
                >
                  <UserCheck className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-xs font-black uppercase tracking-wider">
                    IAM Access Control
                  </div>
                  <div className="text-[9px] text-slate-400 font-mono">
                    Role bindings & permissions
                  </div>
                </div>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-purple-500/20 border border-purple-500/30 text-purple-300 text-[9px] font-mono font-black">
                {totalIamBindings}
              </span>
            </button>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-6 sm:p-8 overflow-y-auto custom-scrollbar flex-1 space-y-6">
          {!isAdminSpaceAllowed ? (
            <div
              id="admin-space-restricted-gate"
              data-testid="admin-space-restricted-gate"
              className="p-8 rounded-3xl bg-rose-500/10 border border-rose-500/30 text-center space-y-5 my-4"
            >
              <div className="w-16 h-16 rounded-2xl bg-rose-500/20 border border-rose-500/40 flex items-center justify-center mx-auto text-rose-400">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <div className="space-y-2 max-w-xl mx-auto">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-mono font-black uppercase tracking-widest">
                  Zero-Trust Identity Policy Enforcement
                </div>
                <h3 className="text-xl font-black text-white uppercase tracking-tight">
                  Admin Space Restricted to Camohg 1, Camohg 2 & Camohg 3
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Current active session (<span className="font-mono font-bold text-rose-300">{currentAnalyst?.name || 'Unknown Operator'}</span>) is not on the Admin Space principal allowlist. Only <span className="font-bold text-emerald-300">Camohg 1</span>, <span className="font-bold text-emerald-300">Camohg 2</span>, and <span className="font-bold text-emerald-300">Camohg 3</span> are authorized to access Provisioning New Agent, Analysts Directory, and IAM Access Control.
                </p>
              </div>

              {camohgOperators.length > 0 && (
                <div className="pt-4 border-t border-white/10 max-w-lg mx-auto space-y-3">
                  <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                    Switch Active Session to an Authorized Admin Space Principal:
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {camohgOperators.map(op => (
                      <button
                        key={op.id}
                        type="button"
                        onClick={() => onActivateAgent(op)}
                        className="p-3 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-left transition-all active:scale-95"
                      >
                        <div className="text-xs font-black text-white uppercase">{op.name}</div>
                        <div className="text-[9px] font-mono text-emerald-300 mt-0.5">
                          {op.roleLabel || op.role} (LVL {op.clearance})
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
          {/* TAB 1: PROVISION NEW AGENT */}
          {activeTab === 'PROVISION_AGENT' && (
            <div
              id="admin-tab-panel-provision-agent"
              data-testid="admin-tab-panel-provision-agent"
              className="space-y-6 animate-in fade-in duration-200"
            >
              {/* Quick Preset Templates */}
              <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5" />
                    Quick Identity Templates (One-Click Auto-Fill)
                  </span>
                  <span className="text-[9px] font-mono text-slate-400">
                    Populates clearance tier, operational hub & group binding
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      applyPreset(
                        'Agent Elena Rostova',
                        'rostova.soc@define.ai',
                        Role.SENIOR_ANALYST,
                        'San Francisco SOC',
                        'GRP-BETA'
                      )
                    }
                    className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 text-[9px] font-black uppercase tracking-wider transition-all active:scale-95"
                  >
                    + Senior Analyst (Lvl 4)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyPreset(
                        'Commander Marcus Vance',
                        'vance.admin@define.ai',
                        Role.ADMIN,
                        'Global Command Hub',
                        'GRP-OMEGA'
                      )
                    }
                    className="px-3 py-1.5 rounded-xl bg-purple-500/10 hover:bg-purple-500/20 border border-purple-500/30 text-purple-300 text-[9px] font-black uppercase tracking-wider transition-all active:scale-95"
                  >
                    + SOC Administrator (Lvl 5)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyPreset(
                        'Inspector Aria Chen',
                        'chen.audit@define.ai',
                        Role.AUDITOR,
                        'London Cyber Hub',
                        'GRP-GAMMA'
                      )
                    }
                    className="px-3 py-1.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 text-amber-300 text-[9px] font-black uppercase tracking-wider transition-all active:scale-95"
                  >
                    + Compliance Auditor (Lvl 3)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      applyPreset(
                        'Agent Devon Brooks',
                        'brooks.ops@define.ai',
                        Role.ANALYST,
                        'Neo-Tokyo Node',
                        'GRP-ALPHA'
                      )
                    }
                    className="px-3 py-1.5 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-300 text-[9px] font-black uppercase tracking-wider transition-all active:scale-95"
                  >
                    + Forensic Analyst (Lvl 2)
                  </button>
                </div>
              </div>

              {provisionedReceipt && (
                <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex items-center justify-between gap-3 flex-wrap animate-in fade-in duration-300">
                  <div className="flex items-center gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                    <div>
                      <div className="text-xs font-black text-white uppercase tracking-wider">
                        Agent Provisioned: {provisionedReceipt.name} ({provisionedReceipt.id})
                      </div>
                      <div className="text-[10px] font-mono text-emerald-300">
                        {provisionedReceipt.roleLabel} // Clearance Level {provisionedReceipt.clearance} //{' '}
                        {provisionedReceipt.location?.city}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('ANALYSTS')}
                      className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-[9px] font-black uppercase tracking-widest transition-all"
                    >
                      View in Analysts Directory
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onActivateAgent(provisionedReceipt);
                      }}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-[9px] font-black uppercase tracking-widest transition-all active:scale-95"
                    >
                      Switch to Agent Session
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleProvisionSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      Full Identity Name
                    </label>
                    <input
                      id="input-provision-agent-name"
                      data-testid="input-provision-agent-name"
                      required
                      type="text"
                      value={name}
                      onChange={e => setName(e.target.value)}
                      className="w-full bg-black/50 border border-white/10 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/60"
                      placeholder="e.g. Agent Elena Rostova"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      Secure Email Address
                    </label>
                    <input
                      id="input-provision-agent-email"
                      data-testid="input-provision-agent-email"
                      required
                      type="email"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      className="w-full bg-black/50 border border-white/10 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/60"
                      placeholder="agent@define.ai"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                        Cryptographic Access Key
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setPassword(
                            `SEC-KEY-${Math.random().toString(36).substring(2, 10).toUpperCase()}`
                          )
                        }
                        className="text-[9px] font-bold text-emerald-400 hover:text-emerald-300 uppercase"
                      >
                        Rotate Key
                      </button>
                    </div>
                    <input
                      id="input-provision-agent-password"
                      data-testid="input-provision-agent-password"
                      required
                      type="text"
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      className="w-full bg-black/50 border border-white/10 rounded-xl py-3 px-4 text-xs font-mono text-emerald-300 outline-none focus:border-emerald-500/60"
                    />
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1">
                      Assigned Role & Clearance Tier
                    </label>
                    <select
                      id="select-provision-agent-role"
                      data-testid="select-provision-agent-role"
                      value={role}
                      onChange={e => setRole(e.target.value as Role)}
                      className="w-full bg-black/50 border border-white/10 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/60 font-bold"
                    >
                      <option value={Role.SENIOR_ANALYST}>
                        Senior Analyst (Level 4 - Full Forensics & Settings)
                      </option>
                      <option value={Role.ADMIN}>
                        SOC Administrator (Level 5 - Global Command & IAM)
                      </option>
                      <option value={Role.AUDITOR}>
                        Compliance Auditor (Level 3 - AML & Audit Ledger)
                      </option>
                      <option value={Role.ANALYST}>
                        Forensic Analyst (Level 2 - Triage & Investigation)
                      </option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 flex items-center gap-1">
                      <Building2 className="w-3 h-3 text-slate-400" /> Operational SOC Hub
                    </label>
                    <select
                      value={city}
                      onChange={e => setCity(e.target.value)}
                      className="w-full bg-black/50 border border-white/10 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/60 font-bold"
                    >
                      <option value="San Francisco SOC">San Francisco SOC</option>
                      <option value="London Cyber Hub">London Cyber Hub</option>
                      <option value="Neo-Tokyo Node">Neo-Tokyo Node</option>
                      <option value="Zurich Financial Vault">Zurich Financial Vault</option>
                      <option value="Global Command Hub">Global Command Hub</option>
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-1 flex items-center gap-1">
                      <Layers className="w-3 h-3 text-slate-400" /> Security Unit / Group Binding
                    </label>
                    <select
                      value={groupId}
                      onChange={e => setGroupId(e.target.value)}
                      className="w-full bg-black/50 border border-white/10 rounded-xl py-3 px-4 text-xs text-white outline-none focus:border-emerald-500/60 font-bold"
                    >
                      <option value="GRP-ALPHA">GRP-ALPHA // Core Forensics</option>
                      <option value="GRP-BETA">GRP-BETA // Threat Intelligence</option>
                      <option value="GRP-GAMMA">GRP-GAMMA // AML & Compliance</option>
                      <option value="GRP-OMEGA">GRP-OMEGA // Zero-Trust Command</option>
                    </select>
                  </div>
                </div>

                <label className="flex items-center gap-2.5 p-3.5 rounded-xl bg-white/5 border border-white/10 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoSwitch}
                    onChange={e => setAutoSwitch(e.target.checked)}
                    className="rounded border-white/20 bg-black text-emerald-500 focus:ring-0 w-4 h-4"
                  />
                  <span className="text-xs font-bold text-slate-300">
                    Immediately activate & switch active operator session to this newly provisioned agent
                  </span>
                </label>

                {provisionError && (
                  <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-bold text-center">
                    {provisionError}
                  </div>
                )}

                <button
                  id="btn-submit-provision-new-agent"
                  data-testid="btn-submit-provision-new-agent"
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 text-black rounded-2xl text-xs font-black uppercase tracking-widest transition-all flex items-center justify-center gap-2 shadow-xl shadow-emerald-500/20 active:scale-95 disabled:opacity-50"
                >
                  {isSubmitting ? (
                    <RefreshCcw className="w-4 h-4 animate-spin" />
                  ) : (
                    <UserPlus className="w-4 h-4" />
                  )}
                  <span>Authorize & Provision New Agent</span>
                </button>
              </form>
            </div>
          )}

          {/* TAB 2: ANALYSTS DIRECTORY */}
          {activeTab === 'ANALYSTS' && (
            <div
              id="admin-tab-panel-analysts"
              data-testid="admin-tab-panel-analysts"
              className="space-y-5 animate-in fade-in duration-200"
            >
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white/[0.03] p-4 rounded-2xl border border-white/10">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={analystSearch}
                    onChange={e => setAnalystSearch(e.target.value)}
                    placeholder="Filter analysts by name, ID, role, or SOC location..."
                    className="w-full bg-black/50 border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-xs text-white outline-none focus:border-blue-500/50"
                  />
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    value={roleFilter}
                    onChange={e => setRoleFilter(e.target.value)}
                    className="bg-black/50 border border-white/10 rounded-xl px-3 py-2.5 text-xs font-bold text-white outline-none focus:border-blue-500/50"
                  >
                    <option value="ALL">All Clearance Roles ({provisionedAgents.length})</option>
                    <option value={Role.ADMIN}>SOC Administrators (LVL 5)</option>
                    <option value={Role.SENIOR_ANALYST}>Senior Analysts (LVL 4)</option>
                    <option value={Role.AUDITOR}>Compliance Auditors (LVL 3)</option>
                    <option value={Role.ANALYST}>Forensic Analysts (LVL 2)</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => setActiveTab('PROVISION_AGENT')}
                    className="px-3.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-[10px] font-black uppercase tracking-widest flex items-center gap-1.5 transition-all active:scale-95"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>+ New Agent</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                {filteredAnalysts.map(agent => {
                  const isCurrent =
                    agent.id === currentAnalyst?.id || agent.name === currentAnalyst?.name;
                  const isCamohgAllowlisted = isAuthorizedForAdminSpace(agent);
                  return (
                    <div
                      key={agent.id}
                      className={`p-4 rounded-2xl border transition-all flex items-center justify-between gap-3 ${
                        isCurrent
                          ? 'bg-emerald-500/10 border-emerald-500/40 shadow-lg shadow-emerald-500/5'
                          : 'bg-white/[0.03] border-white/10 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${
                            agent.avatarColor || 'from-blue-500 to-indigo-600'
                          } p-0.5 shrink-0`}
                        >
                          <div className="w-full h-full bg-[#0a0a0c] rounded-[calc(1rem-2px)] flex items-center justify-center text-xs font-black text-white">
                            {(agent.name || 'AN').substring(0, 2).toUpperCase()}
                          </div>
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-black text-white truncate">
                              {agent.name}
                            </span>
                            <span className="px-1.5 py-0.5 rounded bg-white/5 border border-white/10 text-[8px] font-mono text-slate-400">
                              {agent.id}
                            </span>
                            {isCamohgAllowlisted && (
                              <span className="px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[8px] font-mono font-black uppercase">
                                Admin Space Allowlist
                              </span>
                            )}
                            {isCurrent && (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[8px] font-mono font-black uppercase">
                                Active Session
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] font-mono text-emerald-400 mt-0.5">
                            {agent.roleLabel || agent.role} • Clearance Level {agent.clearance}
                          </div>
                          <div className="text-[9px] text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                            <span>{agent.location?.city || 'Global SOC Hub'}</span>
                            {agent.groupIds && agent.groupIds.length > 0 && (
                              <>
                                <span>•</span>
                                <span className="font-mono text-blue-300">
                                  {agent.groupIds.join(', ')}
                                </span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {!isCurrent && (
                          <button
                            type="button"
                            onClick={() => onActivateAgent(agent)}
                            className="px-2.5 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/30 border border-emerald-500/30 text-emerald-300 text-[9px] font-black uppercase tracking-wider transition-all active:scale-95"
                          >
                            Switch Session
                          </button>
                        )}
                        {provisionedAgents.length > 1 && !isCamohgAllowlisted && (
                          <button
                            type="button"
                            onClick={() => onRevokeAgent(agent.id)}
                            className="p-2 rounded-xl bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-400 transition-all"
                            title="Revoke Analyst Credentials"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: IAM ACCESS CONTROL */}
          {activeTab === 'IAM_ACCESS' && (
            <div
              id="admin-tab-panel-iam-access"
              data-testid="admin-tab-panel-iam-access"
              className="space-y-6 animate-in fade-in duration-200"
            >
              <div className="p-5 rounded-2xl bg-gradient-to-r from-purple-500/10 via-white/[0.03] to-blue-500/10 border border-purple-500/30 flex items-center justify-between gap-4 flex-wrap">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-300">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs font-black uppercase tracking-widest text-white">
                      Zero-Trust IAM Role Bindings & Principal Access Matrix
                    </h3>
                    <p className="text-[10px] text-slate-300 mt-0.5">
                      Bind or revoke granular role-based access control (RBAC) policies across provisioned analysts and service principals.
                    </p>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-300 text-[9px] font-mono font-black uppercase">
                  {iamPolicies.length} IAM Roles • {totalIamBindings} Active Principals
                </span>
              </div>

              {/* Grant New IAM Binding Form */}
              <form
                onSubmit={handleGrantIamAccess}
                className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-4"
              >
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-purple-300 flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5" />
                    Grant IAM Role Binding
                  </h4>
                  {iamGrantNotice && (
                    <span className="px-2.5 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-[9px] font-mono font-bold">
                      {iamGrantNotice}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
                  <div className="md:col-span-5">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                      Target IAM Policy Role
                    </label>
                    <select
                      id="select-admin-iam-role"
                      data-testid="select-admin-iam-role"
                      value={selectedIamRole}
                      onChange={e => setSelectedIamRole(e.target.value)}
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs font-bold text-white outline-none focus:border-purple-500/60"
                    >
                      {iamPolicies.map(p => (
                        <option key={p.role} value={p.role}>
                          {p.role} ({p.members.length} members)
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-5">
                    <label className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-1">
                      Principal Identity (user:email or Analyst)
                    </label>
                    <input
                      id="input-admin-iam-member"
                      data-testid="input-admin-iam-member"
                      type="text"
                      value={newIamMember}
                      onChange={e => setNewIamMember(e.target.value)}
                      placeholder="user:analyst@define.ai"
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white outline-none focus:border-purple-500/60"
                    />
                  </div>

                  <div className="md:col-span-2 flex items-end">
                    <button
                      id="btn-admin-grant-iam"
                      data-testid="btn-admin-grant-iam"
                      type="submit"
                      className="w-full py-2.5 px-4 rounded-xl bg-purple-500 hover:bg-purple-400 text-white font-black uppercase text-[10px] tracking-widest transition-all active:scale-95 shadow-lg shadow-purple-500/20"
                    >
                      Grant Access
                    </button>
                  </div>
                </div>

                {/* Quick Pick from Provisioned Analysts */}
                <div className="pt-2 border-t border-white/5 flex items-center gap-2 flex-wrap">
                  <span className="text-[8px] font-black uppercase tracking-widest text-slate-500">
                    Quick-Bind Provisioned Analyst:
                  </span>
                  {provisionedAgents.slice(0, 6).map(agent => {
                    const principalId = `user:${agent.id.toLowerCase()}@define.ai`;
                    return (
                      <button
                        key={agent.id}
                        type="button"
                        onClick={() => setNewIamMember(principalId)}
                        className="px-2 py-1 rounded-lg bg-white/5 hover:bg-purple-500/20 border border-white/10 hover:border-purple-500/30 text-[9px] font-mono text-slate-300 hover:text-purple-200 transition-all"
                      >
                        + {agent.name}
                      </button>
                    );
                  })}
                </div>
              </form>

              {/* IAM Policy Cards */}
              <div className="grid grid-cols-1 gap-4">
                {iamPolicies.map(policy => (
                  <div
                    key={policy.role}
                    className="p-5 rounded-2xl bg-white/[0.03] border border-white/10 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2.5">
                        <Shield className="w-4 h-4 text-purple-400" />
                        <span className="text-xs font-black text-purple-300 font-mono uppercase tracking-wider">
                          {policy.role}
                        </span>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-purple-500/15 border border-purple-500/30 text-[9px] font-mono font-bold text-purple-300">
                        {policy.members.length}{' '}
                        {policy.members.length === 1 ? 'Principal' : 'Principals'}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {policy.members.length === 0 ? (
                        <span className="text-[10px] text-slate-500 italic">
                          No principals bound to this role.
                        </span>
                      ) : (
                        policy.members.map(member => (
                          <div
                            key={member}
                            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-black/50 border border-white/10 group hover:border-rose-500/40 transition-all"
                          >
                            <span className="text-[10px] font-mono text-slate-200">{member}</span>
                            <button
                              type="button"
                              onClick={() => onUpdateIamPolicy(policy.role, member, 'remove')}
                              className="text-slate-500 hover:text-rose-400 transition-colors"
                              title={`Revoke ${member} from ${policy.role}`}
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
          </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 sm:px-8 py-4 border-t border-white/10 bg-black/60 flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-2 text-[9px] font-mono text-slate-400">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            <span>
              ACTIVE OPERATOR: {currentAnalyst?.name || 'System Admin'} (CLEARANCE LVL{' '}
              {currentAnalyst?.clearance || 5})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-[10px] font-black uppercase tracking-widest transition-all"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
