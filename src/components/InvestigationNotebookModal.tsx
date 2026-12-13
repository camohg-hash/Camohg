import React, { useState } from 'react';
import { 
  FileText, 
  X, 
  Clock, 
  Database, 
  History, 
  CheckCircle2, 
  RefreshCcw, 
  ShieldAlert, 
  Tag, 
  User,
  FolderGit2
} from 'lucide-react';
import { Case, Analyst } from '../../types';

interface InvestigationNotebookModalProps {
  isOpen: boolean;
  onClose: () => void;
  notes: string;
  onChangeNotes: (val: string) => void;
  onSaveDraft: () => void;
  onCommitToCase: (caseId: string) => void;
  cases: Case[];
  currentAnalyst: Analyst;
  notesStatus: 'idle' | 'saving' | 'saved' | 'committed';
}

export const InvestigationNotebookModal: React.FC<InvestigationNotebookModalProps> = ({
  isOpen,
  onClose,
  notes,
  onChangeNotes,
  onSaveDraft,
  onCommitToCase,
  cases,
  currentAnalyst,
  notesStatus
}) => {
  const [selectedCaseId, setSelectedCaseId] = useState<string>(cases[0]?.id || 'CASE-ALPHA-001');

  if (!isOpen) return null;

  const currentCase = cases.find(c => c.id === selectedCaseId);

  const insertSnippet = (snippet: string) => {
    onChangeNotes(notes ? `${notes}\n${snippet}` : snippet);
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl animate-in fade-in duration-200">
      <div className="bg-[#0e0e12] border border-white/10 rounded-3xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col shadow-2xl shadow-emerald-500/5">
        
        {/* Modal Header */}
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between shrink-0 bg-white/[0.02]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-black text-white uppercase tracking-tight">Forensic Investigation Notebook</h3>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-black uppercase tracking-wider">
                  Active Console
                </span>
              </div>
              <p className="text-xs text-slate-400">Live operational notes, forensic annotations & case dossier committal</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all active:scale-95"
            title="Close Notebook (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto custom-scrollbar flex-1 space-y-6">
          
          {/* Top Metadata Bar: Case Target & Analyst Profile */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-white/5 border border-white/5 space-y-2">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                <FolderGit2 className="w-3.5 h-3.5 text-emerald-400" />
                Target Case Dossier
              </label>
              <select
                value={selectedCaseId}
                onChange={e => setSelectedCaseId(e.target.value)}
                className="w-full bg-black/40 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-emerald-500/50 font-mono"
              >
                {cases.map(c => (
                  <option key={c.id} value={c.id} className="bg-[#151518] text-white">
                    {c.id} - TXN: {c.transactionId} ({c.status.toUpperCase()})
                  </option>
                ))}
                {!cases.length && (
                  <option value="CASE-ALPHA-001" className="bg-[#151518] text-white">CASE-ALPHA-001 (Default)</option>
                )}
              </select>
            </div>

            <div className="p-4 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5 mb-1">
                  <User className="w-3.5 h-3.5 text-blue-400" />
                  Recording Analyst
                </span>
                <div className="text-xs font-bold text-white">{currentAnalyst.name}</div>
                <div className="text-[9px] font-mono text-emerald-400 uppercase tracking-wider">{currentAnalyst.roleLabel || currentAnalyst.role} // Clearance {currentAnalyst.clearance}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] font-mono text-slate-400">Word Count: {notes.trim() ? notes.trim().split(/\s+/).length : 0}</div>
                <div className="text-[10px] font-mono text-slate-500">Chars: {notes.length}</div>
              </div>
            </div>
          </div>

          {/* Quick Forensic Action Snippets */}
          <div>
            <div className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-amber-400" />
              Quick Forensic Tags & Indicators
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => insertSnippet(`[${new Date().toLocaleTimeString()}] `)}
                className="px-2.5 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-[10px] font-mono font-bold border border-white/5 flex items-center gap-1.5 transition-colors"
              >
                <Clock className="w-3 h-3 text-amber-400" /> + Timestamp
              </button>
              <button
                type="button"
                onClick={() => insertSnippet(`[IOC: Unusual Velocity / Rapid Burst Pattern]`)}
                className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 text-[10px] font-mono font-bold border border-rose-500/20 flex items-center gap-1.5 transition-colors"
              >
                <ShieldAlert className="w-3 h-3 text-rose-400" /> + Velocity IOC
              </button>
              <button
                type="button"
                onClick={() => insertSnippet(`[IOC: Geolocational & ASN Hop Discrepancy]`)}
                className="px-2.5 py-1.5 rounded-lg bg-blue-500/10 hover:bg-blue-500/20 text-blue-400 text-[10px] font-mono font-bold border border-blue-500/20 flex items-center gap-1.5 transition-colors"
              >
                <ShieldAlert className="w-3 h-3 text-blue-400" /> + IP / ASN IOC
              </button>
              <button
                type="button"
                onClick={() => insertSnippet(`[ACTION REQUIRED: Escalate for KYC Tier-2 Verification]`)}
                className="px-2.5 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 text-[10px] font-mono font-bold border border-amber-500/20 flex items-center gap-1.5 transition-colors"
              >
                + KYC Action
              </button>
              <button
                type="button"
                onClick={() => insertSnippet(`[VERDICT: High-Confidence Fraud Ring Pattern]`)}
                className="px-2.5 py-1.5 rounded-lg bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 text-[10px] font-mono font-bold border border-purple-500/20 flex items-center gap-1.5 transition-colors"
              >
                + Fraud Verdict
              </button>
            </div>
          </div>

          {/* Large Notes Editor */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                Investigation Findings & Case Analysis
              </label>
              {notesStatus === 'saved' && (
                <span className="text-[10px] font-mono font-bold text-blue-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Draft saved to local cache
                </span>
              )}
              {notesStatus === 'committed' && (
                <span className="text-[10px] font-mono font-bold text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" /> Committed to case dossier
                </span>
              )}
            </div>
            <textarea
              id="textarea-investigation-notes-full"
              value={notes}
              onChange={e => onChangeNotes(e.target.value)}
              placeholder="Record forensic details, behavioral observations, witness statements, device fingerprint discrepancies, or linked transactions..."
              rows={8}
              className="w-full bg-black/40 border border-white/10 rounded-2xl p-4 text-xs font-mono text-slate-200 outline-none focus:border-emerald-500/50 leading-relaxed placeholder:text-slate-600 custom-scrollbar"
            />
          </div>

          {/* Case Note Committal History for selected case */}
          {currentCase && currentCase.notes && currentCase.notes.length > 0 && (
            <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5 space-y-3">
              <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5">
                <History className="w-3.5 h-3.5 text-blue-400" />
                Existing Notes in {selectedCaseId} ({currentCase.notes.length})
              </h4>
              <div className="space-y-2 max-h-40 overflow-y-auto custom-scrollbar">
                {currentCase.notes.map((n, i) => (
                  <div key={i} className="p-2.5 rounded-xl bg-black/30 border border-white/5 text-[11px] font-mono text-slate-300">
                    {n}
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 border-t border-white/10 flex items-center justify-between shrink-0 bg-white/[0.02]">
          <button
            type="button"
            onClick={() => {
              onChangeNotes('');
              if (currentAnalyst) {
                localStorage.removeItem(`analyst_notes_${currentAnalyst.id}`);
              }
            }}
            className="px-4 py-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-rose-400 text-xs font-bold transition-all"
          >
            Clear Draft
          </button>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onSaveDraft}
              disabled={notesStatus === 'saving' || !notes.trim()}
              className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 disabled:opacity-50"
            >
              <History className="w-3.5 h-3.5 text-blue-400" />
              <span>Save Draft</span>
            </button>
            <button
              type="button"
              onClick={() => onCommitToCase(selectedCaseId)}
              disabled={notesStatus === 'saving' || !notes.trim()}
              className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-black uppercase tracking-wider transition-all flex items-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-95 disabled:opacity-50"
            >
              {notesStatus === 'saving' ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Database className="w-3.5 h-3.5" />}
              <span>Commit to Case</span>
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};
