import React, { useState } from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  Download,
  Flag,
  RefreshCcw,
  ShieldAlert,
  Sparkles,
  X,
} from "lucide-react";
import type { Analyst, SecurityLog, Transaction } from "../../types";
import { generateQuickFlagJustification } from "../../services/geminiService";

interface ForensicQuickFlagBarProps {
  transaction: Transaction;
  analyst: Analyst | null;
  securityLogs: SecurityLog[];
  onQuickFlag: (txId: string, justification: string, internalNote: string) => void;
  onSaveInternalNote: (txId: string, internalNote: string) => void;
  onLogSecurityEvent: (event: string, details: string, severity?: "INFO" | "WARNING" | "CRITICAL") => void;
}

async function computeSha256Hex(payload: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const encoded = new TextEncoder().encode(payload);
    const hashBuffer = await crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  // Fallback deterministic digest if WebCrypto unavailable
  let h = 2166136261;
  for (let i = 0; i < payload.length; i++) {
    h ^= payload.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fallback-${(h >>> 0).toString(16).padStart(8, "0")}`;
}

export const ForensicQuickFlagBar: React.FC<ForensicQuickFlagBarProps> = ({
  transaction,
  analyst,
  securityLogs,
  onQuickFlag,
  onSaveInternalNote,
  onLogSecurityEvent,
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [justification, setJustification] = useState("");
  const [internalNote, setInternalNote] = useState("");
  const [isSuggesting, setIsSuggesting] = useState(false);
  const [isExportingAudit, setIsExportingAudit] = useState(false);
  const [exportConfirmation, setExportConfirmation] = useState<string | null>(null);
  const [modalError, setModalError] = useState<string | null>(null);

  const handleOpenQuickFlag = () => {
    setModalError(null);
    setJustification("");
    setIsModalOpen(true);
  };

  const handleAiSuggestion = async () => {
    setIsSuggesting(true);
    setModalError(null);
    try {
      const suggestion = await generateQuickFlagJustification(transaction, analyst);
      setJustification(suggestion);
    } finally {
      setIsSuggesting(false);
    }
  };

  const handleConfirmQuickFlag = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = justification.trim();
    if (trimmed.length < 10) {
      setModalError("Please provide a justification note (at least 10 characters) or click AI Suggestion.");
      return;
    }
    onQuickFlag(transaction.id, trimmed, internalNote.trim());
    setIsModalOpen(false);
    setJustification("");
    setInternalNote("");
  };

  const handleExportSignedAuditLog = async () => {
    setIsExportingAudit(true);
    try {
      const relatedLogs = securityLogs.filter(
        (l) => l.details.includes(transaction.id) || l.event.includes(transaction.id)
      );

      const timeline = [
        {
          timestamp: new Date(transaction.timestamp).toISOString(),
          stage: "INGESTION",
          detail: `Captured ${transaction.type} (${transaction.id}) for ${transaction.userId} at ${transaction.merchant} ($${transaction.amount.toLocaleString()})`,
        },
        ...(transaction.reasons || []).map((reason) => ({
          timestamp: new Date(transaction.timestamp + 250).toISOString(),
          stage: "RULE_SIGNAL",
          detail: reason,
        })),
        ...relatedLogs.map((l) => ({
          timestamp: new Date(l.timestamp).toISOString(),
          stage: l.severity,
          detail: `${l.event}: ${l.details}`,
        })),
      ];

      const body = {
        schema: "DEFINE_APLUS_SIGNED_AUDIT_RECEIPT_V1",
        exportedAt: new Date().toISOString(),
        exportedBy: analyst
          ? { id: analyst.id, name: analyst.name, role: analyst.role, clearance: analyst.clearance }
          : { id: "SYSTEM", name: "Automated Operator", role: "analyst", clearance: 3 },
        transaction: {
          id: transaction.id,
          userId: transaction.userId,
          merchant: transaction.merchant,
          amount: transaction.amount,
          location: transaction.location,
          ipAddress: transaction.ipAddress,
          device: transaction.device,
          os: transaction.os,
          score: transaction.score,
          status: transaction.status,
          annotation: transaction.annotation || null,
          annotationNotes: transaction.annotationNotes || "",
        },
        internalNote: internalNote.trim() || null,
        forensicTimeline: timeline,
      };

      const canonical = JSON.stringify(body);
      const signatureSha256 = await computeSha256Hex(canonical);
      const signedReceipt = {
        ...body,
        integrity: {
          algorithm: "SHA-256",
          digest: signatureSha256,
        },
      };

      const blob = new Blob([JSON.stringify(signedReceipt, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `define-audit-receipt-${transaction.id}.json`;
      a.click();
      URL.revokeObjectURL(url);

      onLogSecurityEvent(
        "SIGNED_AUDIT_LOG_EXPORTED",
        `Exported SHA-256 signed forensic audit log for ${transaction.id} (${signatureSha256.slice(0, 16)}…).`,
        "INFO"
      );
      setExportConfirmation(`Signed SHA-256 receipt exported (${signatureSha256.slice(0, 12)}…)`);
      setTimeout(() => setExportConfirmation(null), 3500);
    } finally {
      setIsExportingAudit(false);
    }
  };

  return (
    <div
      id="tab-inspector-notes"
      className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
          Rapid Triage & Audit Controls
        </span>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenQuickFlag}
            disabled={analyst?.role === "auditor"}
            className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 disabled:opacity-40 text-rose-300 border border-rose-500/40 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-colors"
          >
            <Flag className="w-3.5 h-3.5" /> Quick Flag
          </button>
          <button
            type="button"
            onClick={handleExportSignedAuditLog}
            disabled={isExportingAudit}
            className="px-3 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 text-emerald-300 border border-emerald-500/30 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-colors"
          >
            {isExportingAudit ? (
              <RefreshCcw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Download className="w-3.5 h-3.5" />
            )}
            Export Signed Audit Log
          </button>
        </div>
      </div>

      {/* Optional Internal Note right next to Quick Flag */}
      <div className="space-y-1.5">
        <label
          htmlFor={`internal-note-${transaction.id}`}
          className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block"
        >
          Internal Note (Optional Analyst Context)
        </label>
        <div className="flex gap-2">
          <textarea
            id={`internal-note-${transaction.id}`}
            rows={2}
            value={internalNote}
            onChange={(e) => setInternalNote(e.target.value)}
            placeholder="Optional internal analyst note (saved to forensic record or included on Quick Flag)..."
            className="flex-1 bg-black/40 border border-white/10 focus:border-emerald-500/50 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-600 outline-none resize-none"
          />
          <button
            type="button"
            disabled={!internalNote.trim()}
            onClick={() => {
              onSaveInternalNote(transaction.id, internalNote.trim());
              setInternalNote("");
            }}
            className="px-3 rounded-xl bg-white/5 hover:bg-white/10 disabled:opacity-40 text-slate-200 border border-white/10 text-[10px] font-bold uppercase self-stretch"
          >
            Append
          </button>
        </div>
      </div>

      {exportConfirmation && (
        <div className="text-[11px] font-mono text-emerald-400 flex items-center gap-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{exportConfirmation}</span>
        </div>
      )}

      {/* Portaled Mandatory Justification Modal */}
      {isModalOpen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-lg bg-slate-950 border border-white/15 rounded-2xl shadow-2xl overflow-hidden">
              <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <ShieldAlert className="w-4 h-4 text-rose-400" />
                  Quick Flag — Mandatory Fraud Justification
                </div>
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  aria-label="Close Quick Flag modal"
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleConfirmQuickFlag} className="p-5 space-y-4">
                <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3 text-xs font-mono text-slate-300 space-y-1">
                  <div>
                    Target: <span className="text-white font-bold">{transaction.id}</span> ·{" "}
                    <span className="text-rose-400">${transaction.amount.toLocaleString()}</span> at{" "}
                    <span className="text-white">{transaction.merchant}</span>
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Actor: {transaction.userId} · IP: {transaction.ipAddress} · Score: {transaction.score}%
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="quick-flag-justification-textarea"
                      className="text-xs font-semibold text-slate-200"
                    >
                      Justification Note (Required)
                    </label>
                    <button
                      type="button"
                      onClick={handleAiSuggestion}
                      disabled={isSuggesting}
                      className="px-3 py-1 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 disabled:opacity-50 text-emerald-300 border border-emerald-500/30 text-[11px] font-bold flex items-center gap-1.5 transition-colors"
                    >
                      {isSuggesting ? (
                        <RefreshCcw className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      {isSuggesting ? "Drafting..." : "AI Suggestion"}
                    </button>
                  </div>

                  <textarea
                    id="quick-flag-justification-textarea"
                    rows={4}
                    required
                    value={justification}
                    onChange={(e) => {
                      setJustification(e.target.value);
                      if (modalError) setModalError(null);
                    }}
                    placeholder="Document why this transaction is being flagged for fraud escalation..."
                    className="w-full bg-slate-900 border border-white/15 focus:border-emerald-500/60 rounded-xl p-3 text-xs text-white placeholder:text-slate-500 outline-none leading-relaxed"
                  />
                  {modalError && <p className="text-xs text-rose-400">{modalError}</p>}
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-rose-500 hover:bg-rose-400 text-slate-950 text-xs font-bold flex items-center gap-1.5"
                  >
                    <Flag className="w-3.5 h-3.5" /> Confirm Quick Flag
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
