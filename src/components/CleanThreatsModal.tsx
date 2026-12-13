import React, { useState, useMemo } from 'react';
import { 
  Trash2, 
  ShieldAlert, 
  Filter, 
  CheckCircle2, 
  X, 
  FileText, 
  RefreshCcw, 
  Lock, 
  Archive, 
  Database, 
  Activity,
  DollarSign
} from 'lucide-react';
import { Transaction, Case, TransactionStatus, Analyst } from '../../types';

export type PurgeScope = 'ALL' | 'FLAGGED_ONLY' | 'BLOCKED_ONLY' | 'HIGH_SEVERITY' | 'SIMULATED_ONLY';
export type PurgeActionMode = 'HARD_PURGE' | 'QUARANTINE_ARCHIVE';

interface CleanThreatsModalProps {
  isOpen: boolean;
  onClose: () => void;
  transactions: Transaction[];
  cases: Case[];
  isCleaning: boolean;
  currentAnalyst: Analyst | null;
  onExecuteSanitization: (options: {
    scope: PurgeScope;
    actionMode: PurgeActionMode;
    auditReason: string;
    generateAuditLog: boolean;
  }) => Promise<void>;
}

export const CleanThreatsModal: React.FC<CleanThreatsModalProps> = ({
  isOpen,
  onClose,
  transactions,
  cases,
  isCleaning,
  currentAnalyst,
  onExecuteSanitization
}) => {
  const [scope, setScope] = useState<PurgeScope>('ALL');
  const [actionMode, setActionMode] = useState<PurgeActionMode>('HARD_PURGE');
  const [auditReason, setAuditReason] = useState<string>('Sandbox Threat Queue Sanitization & Incident Memory Purge');
  const [generateAuditLog, setGenerateAuditLog] = useState<boolean>(true);
  const [isDone, setIsDone] = useState<boolean>(false);
  const [purgedStats, setPurgedStats] = useState<{ txCount: number; caseCount: number; amount: number } | null>(null);

  // Compute all potential threats
  const allThreats = useMemo(() => {
    return transactions.filter(tx => 
      tx.status === TransactionStatus.FLAGGED || 
      tx.status === TransactionStatus.BLOCKED || 
      tx.score >= 50
    );
  }, [transactions]);

  // Compute filtered targets based on selected scope
  const targetThreats = useMemo(() => {
    switch (scope) {
      case 'FLAGGED_ONLY':
        return allThreats.filter(tx => tx.status === TransactionStatus.FLAGGED);
      case 'BLOCKED_ONLY':
        return allThreats.filter(tx => tx.status === TransactionStatus.BLOCKED);
      case 'HIGH_SEVERITY':
        return allThreats.filter(tx => tx.score >= 80);
      case 'SIMULATED_ONLY':
        return allThreats.filter(tx => 
          tx.reasons.some(r => r.toLowerCase().includes('simulated') || r.toLowerCase().includes('injected') || r.toLowerCase().includes('mock')) ||
          tx.score >= 50
        );
      case 'ALL':
      default:
        return allThreats;
    }
  }, [allThreats, scope]);

  const targetTxIds = useMemo(() => new Set(targetThreats.map(t => t.id)), [targetThreats]);

  const targetCases = useMemo(() => {
    return cases.filter(c => 
      targetTxIds.has(c.transactionId) || 
      c.notes.some(n => n.includes('Simulated Bulk Injection') || n.includes('Threat'))
    );
  }, [cases, targetTxIds]);

  const totalExposure = useMemo(() => {
    return targetThreats.reduce((acc, tx) => acc + (tx.amount || 0), 0);
  }, [targetThreats]);

  const criticalCount = useMemo(() => targetThreats.filter(t => t.score >= 85).length, [targetThreats]);
  const blockedCount = useMemo(() => targetThreats.filter(t => t.status === TransactionStatus.BLOCKED).length, [targetThreats]);

  if (!isOpen) return null;

  const handleExecute = async () => {
    const stats = {
      txCount: targetThreats.length,
      caseCount: targetCases.length,
      amount: totalExposure
    };
    await onExecuteSanitization({
      scope,
      actionMode,
      auditReason,
      generateAuditLog
    });
    setPurgedStats(stats);
    setIsDone(true);
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl animate-in fade-in duration-200">
      <div className="relative w-full max-w-3xl bg-[#0a0d14] border border-amber-500/30 rounded-3xl p-6 sm:p-8 shadow-2xl shadow-amber-500/10 text-slate-200 overflow-hidden max-h-[90vh] flex flex-col">
        
        {/* Glow ambient background decoration */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-amber-500/10 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-rose-500/10 rounded-full blur-[100px] pointer-events-none" />

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-5 mb-6 relative z-10">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-amber-500/15 border border-amber-500/30 rounded-2xl text-amber-400">
              <Trash2 className="w-6 h-6 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-black uppercase text-white tracking-tight">Threat Queue Sanitization & Purge Engine</h2>
                <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 font-mono text-[9px] font-black uppercase tracking-wider border border-amber-500/30">
                  SEC_OPS // CLEAN_MIXED
                </span>
              </div>
              <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider mt-0.5">
                Isolate, filter, and sanitize active suspicious streams and associated forensic cases
              </p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white transition-all active:scale-95"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isDone ? (
          /* Completion State */
          <div className="space-y-6 py-6 text-center relative z-10 animate-in zoom-in-95 duration-300">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-xl shadow-emerald-500/20">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-black uppercase text-white tracking-tight">Sanitization Protocol Complete</h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Successfully sanitized threat queues. Forensic ledgers updated with cryptographic audit trail.
              </p>
            </div>

            {purgedStats && (
              <div className="grid grid-cols-3 gap-3 max-w-lg mx-auto bg-white/5 border border-white/10 p-4 rounded-2xl">
                <div className="text-center">
                  <div className="text-[9px] font-black uppercase text-slate-400">Threats Cleared</div>
                  <div className="text-lg font-mono font-black text-emerald-400">{purgedStats.txCount}</div>
                </div>
                <div className="text-center border-x border-white/10 px-2">
                  <div className="text-[9px] font-black uppercase text-slate-400">Cases Processed</div>
                  <div className="text-lg font-mono font-black text-amber-400">{purgedStats.caseCount}</div>
                </div>
                <div className="text-center">
                  <div className="text-[9px] font-black uppercase text-slate-400">Exposure Neutralized</div>
                  <div className="text-lg font-mono font-black text-cyan-400">${purgedStats.amount.toLocaleString()}</div>
                </div>
              </div>
            )}

            <button
              onClick={onClose}
              className="px-8 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-black uppercase text-xs tracking-widest transition-all shadow-xl shadow-emerald-500/20 active:scale-95"
            >
              Return to Control Panel
            </button>
          </div>
        ) : (
          /* Main Configuration Content */
          <div className="space-y-6 overflow-y-auto custom-scrollbar pr-1 relative z-10 flex-grow">
            
            {/* Live Queue Overview Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div className="bg-white/5 border border-white/10 p-3.5 rounded-2xl">
                <div className="flex justify-between items-center text-slate-400 text-[9px] font-black uppercase tracking-wider mb-1">
                  <span>Detected Threat Txs</span>
                  <Activity className="w-3.5 h-3.5 text-amber-400" />
                </div>
                <div className="text-xl font-mono font-black text-white">{targetThreats.length} <span className="text-[10px] text-slate-500 font-sans">/ {allThreats.length} total</span></div>
              </div>

              <div className="bg-white/5 border border-white/10 p-3.5 rounded-2xl">
                <div className="flex justify-between items-center text-slate-400 text-[9px] font-black uppercase tracking-wider mb-1">
                  <span>Targeted Cases</span>
                  <FileText className="w-3.5 h-3.5 text-rose-400" />
                </div>
                <div className="text-xl font-mono font-black text-rose-400">{targetCases.length}</div>
              </div>

              <div className="bg-white/5 border border-white/10 p-3.5 rounded-2xl">
                <div className="flex justify-between items-center text-slate-400 text-[9px] font-black uppercase tracking-wider mb-1">
                  <span>Exposure Amount</span>
                  <DollarSign className="w-3.5 h-3.5 text-cyan-400" />
                </div>
                <div className="text-xl font-mono font-black text-cyan-400">${totalExposure.toLocaleString()}</div>
              </div>

              <div className="bg-white/5 border border-white/10 p-3.5 rounded-2xl">
                <div className="flex justify-between items-center text-slate-400 text-[9px] font-black uppercase tracking-wider mb-1">
                  <span>Critical (Risk ≥85)</span>
                  <ShieldAlert className="w-3.5 h-3.5 text-rose-500" />
                </div>
                <div className="text-xl font-mono font-black text-rose-500">{criticalCount}</div>
              </div>
            </div>

            {/* Scope Selection */}
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase text-slate-300 tracking-widest flex items-center gap-1.5">
                <Filter className="w-3.5 h-3.5 text-amber-400" />
                <span>Select Target Purge Scope</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {[
                  {
                    id: 'ALL',
                    label: 'All Active Threats',
                    desc: 'Clean all flagged, blocked, or score ≥50 transactions & cases',
                    badge: `${allThreats.length} txs`
                  },
                  {
                    id: 'FLAGGED_ONLY',
                    label: 'Flagged Queue Only',
                    desc: 'Purge transactions in FLAGGED review state',
                    badge: `${allThreats.filter(t => t.status === TransactionStatus.FLAGGED).length} txs`
                  },
                  {
                    id: 'BLOCKED_ONLY',
                    label: 'Blocked Interdictions Only',
                    desc: 'Purge transactions in BLOCKED interdiction state',
                    badge: `${blockedCount} txs`
                  },
                  {
                    id: 'HIGH_SEVERITY',
                    label: 'High Severity Only (≥80)',
                    desc: 'Purge high-risk severe threat anomalies',
                    badge: `${allThreats.filter(t => t.score >= 80).length} txs`
                  },
                  {
                    id: 'SIMULATED_ONLY',
                    label: 'Injected / Simulated Txs',
                    desc: 'Filter and clean mock streaming injected data',
                    badge: 'Mock Stream'
                  }
                ].map(item => (
                  <button
                    key={item.id}
                    onClick={() => setScope(item.id as PurgeScope)}
                    className={`p-3 rounded-xl border text-left transition-all relative ${
                      scope === item.id 
                        ? 'bg-amber-500/15 border-amber-500/50 text-white shadow-lg shadow-amber-500/10' 
                        : 'bg-white/5 border-white/5 text-slate-400 hover:border-white/20'
                    }`}
                  >
                    <div className="flex justify-between items-center mb-1">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">{item.label}</span>
                      <span className="text-[8px] font-mono font-bold bg-white/10 px-1.5 py-0.5 rounded text-slate-300">{item.badge}</span>
                    </div>
                    <p className="text-[8px] text-slate-400 leading-tight">{item.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Action Mode Selection */}
            <div className="space-y-2">
              <label className="text-[10px] font-black uppercase text-slate-300 tracking-widest flex items-center gap-1.5">
                <Database className="w-3.5 h-3.5 text-cyan-400" />
                <span>Sanitization Action Strategy</span>
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  onClick={() => setActionMode('HARD_PURGE')}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    actionMode === 'HARD_PURGE'
                      ? 'bg-rose-500/15 border-rose-500/50 text-rose-200 shadow-lg shadow-rose-500/10'
                      : 'bg-white/5 border-white/5 text-slate-400 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Trash2 className="w-4 h-4 text-rose-400 shrink-0" />
                    <span className="text-xs font-black uppercase tracking-wider text-rose-300">Hard Purge (Permanent Delete)</span>
                  </div>
                  <p className="text-[9px] text-slate-400">
                    Completely removes matched threat records and linked open cases from Firestore memory to reset sandbox state.
                  </p>
                </button>

                <button
                  onClick={() => setActionMode('QUARANTINE_ARCHIVE')}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    actionMode === 'QUARANTINE_ARCHIVE'
                      ? 'bg-blue-500/15 border-blue-500/50 text-blue-200 shadow-lg shadow-blue-500/10'
                      : 'bg-white/5 border-white/5 text-slate-400 hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1">
                    <Archive className="w-4 h-4 text-blue-400 shrink-0" />
                    <span className="text-xs font-black uppercase tracking-wider text-blue-300">Quarantine Vault (Archive & Soft-Purge)</span>
                  </div>
                  <p className="text-[9px] text-slate-400">
                    Marks records as 'Confirmed Fraud / Quarantined' and locks them in the compliance evidence vault without deleting logs.
                  </p>
                </button>
              </div>
            </div>

            {/* Target Preview Table (First 4 Txs) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-400">
                <span className="flex items-center gap-1.5">
                  <Activity className="w-3.5 h-3.5 text-amber-400" />
                  <span>Target Threats Sample Preview ({targetThreats.length} total)</span>
                </span>
                <span className="text-[9px] text-slate-500 font-mono">Showing top {Math.min(targetThreats.length, 4)} matches</span>
              </div>

              <div className="bg-black/40 border border-white/10 rounded-2xl overflow-hidden divide-y divide-white/5">
                {targetThreats.length === 0 ? (
                  <div className="p-6 text-center text-slate-500 text-xs font-mono">
                    No active threat transactions match the selected scope filter.
                  </div>
                ) : (
                  targetThreats.slice(0, 4).map(tx => (
                    <div key={tx.id} className="p-3 flex items-center justify-between gap-3 text-[10px]">
                      <div className="flex items-center gap-3">
                        <div className={`p-1.5 rounded-lg font-mono font-bold ${
                          tx.status === TransactionStatus.BLOCKED ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-400'
                        }`}>
                          {tx.id}
                        </div>
                        <div>
                          <div className="font-bold text-white">{tx.merchant} — ${tx.amount.toLocaleString()}</div>
                          <div className="text-[8px] text-slate-400 font-mono">Customer: {tx.customerName || tx.userId} | IP: {tx.ipAddress || '198.51.100.42'}</div>
                        </div>
                      </div>

                      <div className="flex items-center gap-3">
                        <div className="text-right">
                          <span className="font-mono font-black text-rose-400">Score {tx.score}</span>
                          <div className="text-[8px] text-slate-500 uppercase font-bold">{tx.status}</div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Audit Trail Configuration */}
            <div className="bg-white/5 border border-white/10 p-4 rounded-2xl space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black uppercase text-slate-300 tracking-wider flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Generate SHA-256 Audit Trail Entry</span>
                </label>
                <input
                  type="checkbox"
                  checked={generateAuditLog}
                  onChange={(e) => setGenerateAuditLog(e.target.checked)}
                  className="w-4 h-4 rounded accent-emerald-500 cursor-pointer"
                />
              </div>

              {generateAuditLog && (
                <div className="space-y-1">
                  <span className="text-[9px] font-bold text-slate-400 uppercase">Audit Justification Note:</span>
                  <input
                    type="text"
                    value={auditReason}
                    onChange={(e) => setAuditReason(e.target.value)}
                    className="w-full bg-slate-950 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder-slate-600 focus:outline-none focus:border-amber-500/50 font-mono"
                    placeholder="Enter audit justification note..."
                  />
                </div>
              )}
            </div>

          </div>
        )}

        {/* Modal Footer Controls */}
        {!isDone && (
          <div className="border-t border-white/10 pt-5 mt-4 flex items-center justify-between relative z-10 shrink-0">
            <div className="text-[9px] text-slate-500 uppercase font-bold font-mono">
              Operator: {currentAnalyst?.name || 'System SecOps'}
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={onClose}
                disabled={isCleaning}
                className="px-4 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 font-black uppercase text-[10px] tracking-wider transition-all"
              >
                Cancel
              </button>

              <button
                onClick={handleExecute}
                disabled={isCleaning || targetThreats.length === 0}
                className={`px-6 py-2.5 rounded-xl font-black uppercase text-[10px] tracking-widest transition-all flex items-center gap-2 shadow-xl ${
                  actionMode === 'HARD_PURGE'
                    ? 'bg-rose-500 hover:bg-rose-400 text-white shadow-rose-500/20'
                    : 'bg-blue-500 hover:bg-blue-400 text-black shadow-blue-500/20'
                } disabled:opacity-40 disabled:cursor-not-allowed active:scale-95`}
              >
                {isCleaning ? (
                  <>
                    <RefreshCcw className="w-3.5 h-3.5 animate-spin" />
                    <span>Executing Sanitization...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{actionMode === 'HARD_PURGE' ? `Purge ${targetThreats.length} Mixed Threats` : `Quarantine ${targetThreats.length} Threats`}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};
