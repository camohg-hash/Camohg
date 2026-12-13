import React, { useState, useMemo, useEffect } from 'react';
import { 
  Share2, 
  Mail, 
  Users, 
  ShieldCheck, 
  Copy, 
  Check, 
  X, 
  CheckCircle2, 
  Layers, 
  Send, 
  KeyRound, 
  FileText, 
  ChevronDown, 
  Terminal,
  Clock
} from 'lucide-react';
import { Transaction, AIAnalysisResult, Analyst } from '../../types';

export type ShareDestinationMode = 'EMAIL' | 'PLATFORM';

export interface FieldItem {
  id: string;
  label: string;
  category: 'core' | 'identity' | 'cyber' | 'risk' | 'biometrics' | 'ai';
  description: string;
}

export const ALL_EVIDENCE_FIELDS: FieldItem[] = [
  // Core
  { id: 'id', label: 'Transaction ID', category: 'core', description: 'Unique telemetry tracking identifier' },
  { id: 'timestamp', label: 'Temporal Origin', category: 'core', description: 'Precise timestamp, UTC date & access time' },
  { id: 'amount', label: 'Amount (USD)', category: 'core', description: 'Financial volume and settlement amount' },
  { id: 'merchant', label: 'Merchant / Entity', category: 'core', description: 'Counterparty vendor and entity classification' },
  { id: 'transactionType', label: 'Activity Type', category: 'core', description: 'Financial wire, card auth, ACH, or login' },
  { id: 'channel', label: 'Access Channel', category: 'core', description: 'Web portal, mobile app, ATM, or POS terminal' },

  // Identity
  { id: 'accountNumber', label: 'Account Number', category: 'identity', description: 'Originating bank account reference' },
  { id: 'customerName', label: 'Customer Name', category: 'identity', description: 'Account holder identity' },
  { id: 'userId', label: 'Cardholder User ID', category: 'identity', description: 'Platform identity and profile reference' },
  { id: 'bank', label: 'Origin Bank', category: 'identity', description: 'Depository institution or issuing entity' },
  { id: 'card', label: 'Card Metadata', category: 'identity', description: 'Card brand and tokenized tail' },

  // Cyber & Network
  { id: 'ipAddress', label: 'IP Address', category: 'cyber', description: 'Origin network IPv4/IPv6 address' },
  { id: 'location', label: 'Access Location', category: 'cyber', description: 'Geo-coordinates, city and country code' },
  { id: 'device', label: 'Device Fingerprint', category: 'cyber', description: 'Hardware identifier and browser canvas' },
  { id: 'os', label: 'Operating System', category: 'cyber', description: 'Host platform environment' },
  { id: 'atmData', label: 'ATM Hardware Telemetry', category: 'cyber', description: 'Shimming sensors, timing, and PIN retries' },

  // Risk & Disposition
  { id: 'score', label: 'Risk Score', category: 'risk', description: 'Composite AI threat index (0-100%)' },
  { id: 'status', label: 'Disposition Status', category: 'risk', description: 'Approved, Flagged, or Interdicted/Blocked' },
  { id: 'fraudType', label: 'Threat Typology', category: 'risk', description: 'Identity theft, card harvesting, velocity, etc.' },
  { id: 'reasons', label: 'Risk Drivers', category: 'risk', description: 'Rule matches and statistical anomalies' },
  { id: 'annotation', label: 'Analyst Classification', category: 'risk', description: 'Human forensic determination' },
  { id: 'loginAttempts', label: 'Login Retries', category: 'risk', description: 'Pre-auth authentication attempts' },

  // Biometrics
  { id: 'biometrics', label: 'Behavioral Biometrics', category: 'biometrics', description: 'Typing velocity, mouse jitter, and session duration' },

  // AI Forensics
  { id: 'aiForensics', label: 'AI Forensic Dossier', category: 'ai', description: 'Gemini synthesis, confidence, and recommended mitigations' }
];

export interface EvidenceShareModalProps {
  isOpen: boolean;
  onClose: () => void;
  transaction: Transaction | null;
  analysis: AIAnalysisResult | null;
  currentAnalyst: Analyst | null;
  onShareComplete: (shareData: {
    mode: ShareDestinationMode;
    destination: string;
    classification: string;
    isFullDossier: boolean;
    fieldCount: number;
    maskPii: boolean;
    cmekEncrypted: boolean;
    receiptId: string;
    autoClosed?: boolean;
  }) => void;
  initialAutoClose?: boolean;
}

export const EvidenceShareModal: React.FC<EvidenceShareModalProps> = ({
  isOpen,
  onClose,
  transaction,
  analysis,
  currentAnalyst,
  initialAutoClose = true,
  onShareComplete
}) => {
  // Share Mode
  const [shareMode, setShareMode] = useState<ShareDestinationMode>('EMAIL');
  
  // Scope: Full Dossier vs Selected Fields
  const [isFullDossier, setIsFullDossier] = useState<boolean>(true);
  const [selectedFieldIds, setSelectedFieldIds] = useState<Set<string>>(
    () => new Set(ALL_EVIDENCE_FIELDS.map(f => f.id))
  );

  // Email parameters
  const [recipientEmail, setRecipientEmail] = useState<string>('soc-investigations@enterprise.bank');
  const [ccEmail, setCcEmail] = useState<string>('fraud-audit@enterprise.bank');
  const [emailSubject, setEmailSubject] = useState<string>('');
  const [classification, setClassification] = useState<string>('TLP:AMBER - RESTRICTED FORENSIC INTELLIGENCE');
  const [analystNotes, setAnalystNotes] = useState<string>('Forwarding high-velocity anomaly evidence for secondary review and interdiction containment.');
  const [expiration, setExpiration] = useState<string>('72_HOURS');

  // Internal Platform parameters
  const [targetChannel, setTargetChannel] = useState<string>('#soc-tier2-war-room');
  const [urgencyLevel, setUrgencyLevel] = useState<'ROUTINE' | 'ELEVATED' | 'CRITICAL_P1'>('CRITICAL_P1');
  const [caseTicketId, setCaseTicketId] = useState<string>('');

  // Safeguards & Automation
  const [maskPii, setMaskPii] = useState<boolean>(true);
  const [cmekEncrypted, setCmekEncrypted] = useState<boolean>(true);
  const [autoCloseAfterSuccess, setAutoCloseAfterSuccess] = useState<boolean>(initialAutoClose);

  // UI States
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);
  const [copiedPayload, setCopiedPayload] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isComplete, setIsComplete] = useState<boolean>(false);
  const [receiptRecord, setReceiptRecord] = useState<{
    receiptId: string;
    timestamp: string;
    destination: string;
    digest: string;
  } | null>(null);

  // Auto-close modal timer when sharing successfully completes
  useEffect(() => {
    let timer: NodeJS.Timeout | null = null;
    if (isComplete && autoCloseAfterSuccess) {
      timer = setTimeout(() => {
        onClose();
      }, 800);
    }
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [isComplete, autoCloseAfterSuccess, onClose]);

  // Initialize defaults when transaction changes
  useEffect(() => {
    if (transaction) {
      setEmailSubject(`[FORENSIC EVIDENCE] - ${transaction.id} - ${transaction.merchant} (${transaction.score}% Threat Score)`);
      setCaseTicketId(`CASE-${transaction.id.replace('TXN-', '')}`);
      setUrgencyLevel(transaction.score >= 80 ? 'CRITICAL_P1' : transaction.score >= 50 ? 'ELEVATED' : 'ROUTINE');
    }
  }, [transaction]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Field selection toggles
  const toggleField = (id: string) => {
    setSelectedFieldIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const selectAllFields = () => {
    setSelectedFieldIds(new Set(ALL_EVIDENCE_FIELDS.map(f => f.id)));
  };

  const clearAllFields = () => {
    // Keep at least ID
    setSelectedFieldIds(new Set(['id']));
  };

  // Generate payload for preview and export
  const generatedPayload = useMemo(() => {
    if (!transaction) return {};

    const payload: Record<string, any> = {
      evidenceMetadata: {
        dossierVersion: '2.4-SEC',
        classificationMarking: classification,
        dispatchTimestamp: new Date().toISOString(),
        dispatchedByAnalyst: currentAnalyst?.name || 'SYS-ANALYST',
        analystRole: currentAnalyst?.role || 'analyst',
        cmekEncryptionStatus: cmekEncrypted ? 'ENFORCED_AES256_GCM' : 'DISABLED',
        linkExpirationWindow: expiration,
        piiRedactionEnforced: maskPii
      }
    };

    const effectiveFields = isFullDossier 
      ? new Set(ALL_EVIDENCE_FIELDS.map(f => f.id))
      : selectedFieldIds;

    const txDetails: Record<string, any> = {};

    if (effectiveFields.has('id')) txDetails.id = transaction.id;
    if (effectiveFields.has('timestamp')) {
      txDetails.timestamp = transaction.timestamp;
      txDetails.date = transaction.date || new Date(transaction.timestamp).toISOString().split('T')[0];
      txDetails.time = transaction.time || new Date(transaction.timestamp).toLocaleTimeString();
    }
    if (effectiveFields.has('amount')) txDetails.amount = transaction.amount;
    if (effectiveFields.has('merchant')) {
      txDetails.merchant = transaction.merchant;
      txDetails.merchantType = transaction.merchantType;
    }
    if (effectiveFields.has('transactionType')) {
      txDetails.type = transaction.type;
      txDetails.transactionType = transaction.transactionType;
      txDetails.activityType = transaction.activityType;
    }
    if (effectiveFields.has('channel')) txDetails.channel = transaction.channel || 'Web Portal';

    // Identity
    if (effectiveFields.has('customerName')) txDetails.customerName = maskPii ? 'A. W*****t' : (transaction.customerName || 'Alexander Wright');
    if (effectiveFields.has('accountNumber')) {
      const rawAcc = transaction.accountNumber || 'ACT-3918204918';
      txDetails.accountNumber = maskPii ? `ACT-******${rawAcc.slice(-4)}` : rawAcc;
    }
    if (effectiveFields.has('userId')) txDetails.userId = maskPii ? `usr_***${transaction.userId.slice(-3)}` : transaction.userId;
    if (effectiveFields.has('bank')) txDetails.bank = transaction.bank || 'Chase Bank';
    if (effectiveFields.has('card')) {
      const rawCard = transaction.card || '•••• 4242';
      txDetails.card = maskPii ? '•••• ****' : rawCard;
    }

    // Cyber
    if (effectiveFields.has('ipAddress')) txDetails.ipAddress = maskPii ? `${transaction.ipAddress.split('.')[0]}.*.*.${transaction.ipAddress.split('.')[3] || '1'}` : transaction.ipAddress;
    if (effectiveFields.has('location')) txDetails.location = transaction.location;
    if (effectiveFields.has('device')) txDetails.device = transaction.device;
    if (effectiveFields.has('os')) txDetails.os = transaction.os;
    if (effectiveFields.has('atmData') && transaction.atmData) txDetails.atmData = transaction.atmData;

    // Risk
    if (effectiveFields.has('score')) txDetails.score = transaction.score;
    if (effectiveFields.has('status')) txDetails.status = transaction.status;
    if (effectiveFields.has('fraudType')) txDetails.fraudType = transaction.fraudType;
    if (effectiveFields.has('reasons')) txDetails.reasons = transaction.reasons;
    if (effectiveFields.has('annotation')) {
      txDetails.annotation = transaction.annotation;
      txDetails.annotationNotes = transaction.annotationNotes;
    }
    if (effectiveFields.has('loginAttempts')) txDetails.loginAttempts = transaction.loginAttempts || 1;

    // Biometrics
    if (effectiveFields.has('biometrics') && transaction.biometrics) {
      txDetails.biometrics = transaction.biometrics;
    }

    // AI Forensics
    if (effectiveFields.has('aiForensics')) {
      txDetails.aiAnalysis = analysis || {
        classification: transaction.score >= 80 ? 'CRITICAL_THREAT' : transaction.score >= 50 ? 'ELEVATED_RISK' : 'BENIGN',
        confidence: 0.94,
        forensicSummary: `Automated forensic scan for ${transaction.id} identified statistical deviation in transaction velocity and geographic origin.`,
        recommendedAction: transaction.score >= 80 ? 'INTERDICT_ACCOUNT_AND_HOLD' : 'REQUIRE_SECONDARY_VERIFICATION'
      };
    }

    payload.transactionRecord = txDetails;
    if (analystNotes.trim()) {
      payload.analystCommentary = analystNotes;
    }

    return payload;
  }, [transaction, analysis, currentAnalyst, isFullDossier, selectedFieldIds, classification, cmekEncrypted, expiration, maskPii, analystNotes]);

  // Copy payload helper
  const handleCopyPayload = () => {
    const jsonStr = JSON.stringify(generatedPayload, null, 2);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(jsonStr)
        .then(() => {
          setCopiedPayload(true);
          setTimeout(() => setCopiedPayload(false), 2000);
        })
        .catch(() => {
          fallbackCopyText(jsonStr);
        });
    } else {
      fallbackCopyText(jsonStr);
    }
  };

  const fallbackCopyText = (text: string) => {
    try {
      const el = document.createElement('textarea');
      el.value = text;
      el.style.position = 'fixed';
      el.style.opacity = '0';
      document.body.appendChild(el);
      el.select();
      document.execCommand('copy');
      document.body.removeChild(el);
      setCopiedPayload(true);
      setTimeout(() => setCopiedPayload(false), 2000);
    } catch (e) {
      console.error('Fallback copy failed', e);
    }
  };

  // Submit sharing dispatch
  const handleExecuteShare = async () => {
    setIsSubmitting(true);

    try {
      // Simulate cryptographic token receipt and dispatch
      await new Promise(r => setTimeout(r, 700));

      const receiptId = `SHARE-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 8999 + 1000)}`;
      const destination = shareMode === 'EMAIL' ? recipientEmail : targetChannel;
      const digest = `SHA256:${Math.random().toString(16).substring(2, 10)}${Math.random().toString(16).substring(2, 10)}`;

      setReceiptRecord({
        receiptId,
        timestamp: new Date().toLocaleTimeString(),
        destination,
        digest
      });

      setIsComplete(true);

      onShareComplete({
        mode: shareMode,
        destination,
        classification,
        isFullDossier,
        fieldCount: isFullDossier ? ALL_EVIDENCE_FIELDS.length : selectedFieldIds.size,
        maskPii,
        cmekEncrypted,
        receiptId,
        autoClosed: autoCloseAfterSuccess
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen || !transaction) return null;

  return (
    <div 
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto bg-black/80 backdrop-blur-md animate-in fade-in duration-200"
      id="evidence-share-modal-container"
      role="dialog"
      aria-modal="true"
    >
      <div 
        className="relative w-full max-w-4xl bg-[#0a0f1d] border border-white/10 rounded-[2.5rem] p-6 sm:p-8 shadow-2xl overflow-hidden my-auto animate-in zoom-in-95 duration-200 text-left"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Ambient background glows */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-blue-500/10 rounded-full blur-[100px] pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-emerald-500/10 rounded-full blur-[100px] pointer-events-none" />

        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-5 mb-6 relative z-10">
          <div className="flex items-center gap-3">
            <div className="p-3 bg-blue-500/15 border border-blue-500/30 rounded-2xl text-blue-400">
              <Share2 className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center flex-wrap gap-2">
                <h2 className="text-lg font-black uppercase text-white tracking-tight">
                  Share Evidence & Forensic Dossier
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-blue-500/20 text-blue-300 font-mono text-[9px] font-black uppercase tracking-wider border border-blue-500/30">
                  {transaction.id}
                </span>
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border ${
                  transaction.score >= 80 
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/30' 
                    : transaction.score >= 50
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                    : 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                }`}>
                  Threat Score {transaction.score}%
                </span>
              </div>
              <p className="text-[10px] text-slate-400 uppercase font-bold tracking-wider mt-0.5">
                Dispatch selective transaction parameters or full dossier via encrypted channels
              </p>
            </div>
          </div>
          <button 
            id="btn-close-share-modal"
            data-testid="btn-close-share-modal"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-400 hover:text-white transition-all active:scale-95"
            aria-label="Close modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {isComplete && receiptRecord ? (
          /* Success Screen */
          <div className="space-y-6 py-6 text-center relative z-10 animate-in zoom-in-95 duration-300">
            <div className="w-20 h-20 mx-auto rounded-3xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400 shadow-xl shadow-emerald-500/20">
              <CheckCircle2 className="w-10 h-10" />
            </div>
            <div className="space-y-2">
              <h3 className="text-xl font-black uppercase text-white tracking-tight">
                Evidence Dossier Dispatched Successfully
              </h3>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Secure transmission established. Forensic package has been encrypted with CMEK and forwarded to {receiptRecord.destination}.
              </p>
            </div>

            {/* Auto-close indicator banner */}
            {autoCloseAfterSuccess && (
              <div 
                id="auto-close-success-indicator"
                data-testid="auto-close-success-indicator"
                className="flex items-center justify-center gap-2 text-xs font-mono text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 py-2 px-4 rounded-xl max-w-sm mx-auto animate-pulse shadow-lg shadow-emerald-500/10"
              >
                <Clock className="w-4 h-4 text-emerald-400 animate-spin" />
                <span className="font-bold">Auto-close active: window closing...</span>
              </div>
            )}

            {/* Receipt Card */}
            <div className="max-w-md mx-auto p-4 rounded-2xl bg-black/50 border border-white/10 text-left space-y-2 font-mono text-[11px]">
              <div className="flex justify-between items-center text-slate-400 border-b border-white/5 pb-1.5">
                <span>Receipt Reference:</span>
                <span className="text-emerald-400 font-bold">{receiptRecord.receiptId}</span>
              </div>
              <div className="flex justify-between items-center text-slate-400 border-b border-white/5 pb-1.5">
                <span>Target Channel:</span>
                <span className="text-white font-bold">{receiptRecord.destination}</span>
              </div>
              <div className="flex justify-between items-center text-slate-400 border-b border-white/5 pb-1.5">
                <span>Scope:</span>
                <span className="text-blue-400 font-bold">{isFullDossier ? 'Full Dossier (100%)' : `${selectedFieldIds.size} Selective Fields`}</span>
              </div>
              <div className="flex justify-between items-center text-slate-400 border-b border-white/5 pb-1.5">
                <span>PII Redaction:</span>
                <span className={maskPii ? 'text-emerald-400' : 'text-amber-400'}>{maskPii ? 'ENFORCED (Masked)' : 'RAW UNMASKED'}</span>
              </div>
              <div className="flex justify-between items-center text-slate-400">
                <span>Cryptographic Digest:</span>
                <span className="text-slate-300 text-[10px] truncate max-w-[200px]">{receiptRecord.digest}</span>
              </div>
            </div>

            <div className="flex justify-center gap-3 pt-4">
              <button
                onClick={handleCopyPayload}
                className="px-5 py-2.5 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
              >
                {copiedPayload ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedPayload ? 'Copied Payload!' : 'Copy Share Payload'}</span>
              </button>
              <button
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-[10px] font-black uppercase tracking-widest transition-all font-mono"
              >
                Done / Close
              </button>
            </div>
          </div>
        ) : (
          /* Configuration & Dispatch Form */
          <div className="space-y-6 relative z-10 max-h-[72vh] overflow-y-auto pr-1 custom-scrollbar">
            {/* 1. Scope Selection: Full Dossier vs Selective Fields */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-blue-400" /> 1. Select Dossier Scope
                </label>
                <span className="text-[9px] font-mono text-slate-500">
                  {isFullDossier ? 'Full Dossier (22 parameters)' : `${selectedFieldIds.size} of ${ALL_EVIDENCE_FIELDS.length} fields selected`}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <button
                  type="button"
                  id="btn-scope-full-dossier"
                  data-testid="btn-scope-full-dossier"
                  onClick={() => setIsFullDossier(true)}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    isFullDossier
                      ? 'bg-blue-500/15 border-blue-500/40 text-white shadow-lg shadow-blue-500/10'
                      : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <FileText className={`w-4 h-4 ${isFullDossier ? 'text-blue-400' : 'text-slate-500'}`} />
                      <span className="text-xs font-black uppercase tracking-wider text-white">Full Forensic Evidence Dossier</span>
                    </div>
                    {isFullDossier && <Check className="w-4 h-4 text-blue-400" />}
                  </div>
                  <p className="text-[10px] text-slate-400 leading-relaxed">
                    Includes all 15 operational features, network & ATM hardware telemetry, behavioral biometrics, and AI narrative.
                  </p>
                </button>

                <button
                  type="button"
                  id="btn-scope-selective-fields"
                  data-testid="btn-scope-selective-fields"
                  onClick={() => setIsFullDossier(false)}
                  className={`p-4 rounded-2xl border text-left transition-all ${
                    !isFullDossier
                      ? 'bg-emerald-500/15 border-emerald-500/40 text-white shadow-lg shadow-emerald-500/10'
                      : 'bg-white/5 border-white/10 text-slate-400 hover:bg-white/[0.08]'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1">
                    <div className="flex items-center gap-2">
                      <Terminal className={`w-4 h-4 ${!isFullDossier ? 'text-emerald-400' : 'text-slate-500'}`} />
                      <span className="text-xs font-black uppercase tracking-wider text-white">Custom Selective Fields</span>
                    </div>
                    {!isFullDossier && <Check className="w-4 h-4 text-emerald-400" />}
                  </div>
                  <p className="text-[10px] text-slate-400 leading-relaxed">
                    Fine-tune specific parameters to share only need-to-know fields with third parties or audit bodies.
                  </p>
                </button>
              </div>

              {/* Custom field selector checkboxes (shown when not Full Dossier) */}
              {!isFullDossier && (
                <div className="p-4 rounded-2xl bg-black/40 border border-white/10 space-y-4 animate-in fade-in duration-200">
                  <div className="flex items-center justify-between border-b border-white/5 pb-2.5">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-300">
                      Configure Field Checkboxes
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={selectAllFields}
                        className="text-[9px] font-black uppercase text-blue-400 hover:text-blue-300 px-2 py-0.5 rounded bg-blue-500/10 border border-blue-500/20"
                      >
                        Select All
                      </button>
                      <button
                        type="button"
                        onClick={clearAllFields}
                        className="text-[9px] font-black uppercase text-slate-400 hover:text-slate-300 px-2 py-0.5 rounded bg-white/5 border border-white/10"
                      >
                        Reset Minimal
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {ALL_EVIDENCE_FIELDS.map(f => {
                      const isSelected = selectedFieldIds.has(f.id);
                      return (
                        <label
                          key={f.id}
                          className={`flex items-start gap-2.5 p-2.5 rounded-xl border cursor-pointer transition-all ${
                            isSelected 
                              ? 'bg-white/10 border-blue-500/30 text-white' 
                              : 'bg-white/[0.02] border-white/5 text-slate-400 hover:bg-white/5'
                          }`}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleField(f.id)}
                            className="mt-0.5 rounded border-white/20 text-blue-500 focus:ring-0 bg-black/40 cursor-pointer"
                          />
                          <div className="min-w-0">
                            <div className="text-[11px] font-bold text-white leading-tight truncate">
                              {f.label}
                            </div>
                            <div className="text-[9px] text-slate-500 leading-tight truncate mt-0.5">
                              {f.description}
                            </div>
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* 2. Destination Channel: Email vs Platform */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-[10px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1.5">
                  <Share2 className="w-3.5 h-3.5 text-purple-400" /> 2. Sharing Channel & Recipient
                </label>
                <div className="flex items-center gap-1 bg-white/5 p-1 rounded-xl border border-white/10">
                  <button
                    type="button"
                    onClick={() => setShareMode('EMAIL')}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${
                      shareMode === 'EMAIL' 
                        ? 'bg-blue-500 text-black shadow-md' 
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Mail className="w-3 h-3" />
                    <span>Secure Email</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShareMode('PLATFORM')}
                    className={`flex items-center gap-1.5 px-3 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${
                      shareMode === 'PLATFORM' 
                        ? 'bg-purple-500 text-white shadow-md' 
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Users className="w-3 h-3" />
                    <span>Platform Internal</span>
                  </button>
                </div>
              </div>

              {shareMode === 'EMAIL' ? (
                /* Secure Email Inputs */
                <div className="p-5 rounded-2xl bg-black/40 border border-white/10 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                        Primary Recipient Email
                      </label>
                      <input
                        type="email"
                        id="input-share-recipient-email"
                        data-testid="input-share-recipient-email"
                        value={recipientEmail}
                        onChange={(e) => setRecipientEmail(e.target.value)}
                        placeholder="analyst@enterprise.bank"
                        className="w-full bg-black/60 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-blue-500/50 font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                        Incident CC / SOC Archive
                      </label>
                      <input
                        type="email"
                        value={ccEmail}
                        onChange={(e) => setCcEmail(e.target.value)}
                        placeholder="archive@enterprise.bank"
                        className="w-full bg-black/60 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-blue-500/50 font-mono"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                      Subject Line
                    </label>
                    <input
                      type="text"
                      value={emailSubject}
                      onChange={(e) => setEmailSubject(e.target.value)}
                      className="w-full bg-black/60 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-blue-500/50"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                        Classification Marking
                      </label>
                      <select
                        value={classification}
                        onChange={(e) => setClassification(e.target.value)}
                        className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-blue-500/50 cursor-pointer font-bold"
                      >
                        <option value="TLP:RED - STRICT NEED-TO-KNOW">TLP:RED - Strict Need-to-Know</option>
                        <option value="TLP:AMBER - RESTRICTED FORENSIC INTELLIGENCE">TLP:AMBER - Restricted Forensic Intelligence</option>
                        <option value="TLP:GREEN - COMMUNITY DEFENSE SHARE">TLP:GREEN - Community Defense Share</option>
                        <option value="CONFIDENTIAL - LEGAL & AUDIT PRIVILEGED">CONFIDENTIAL - Legal & Audit Privileged</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                        Secure Token Expiration
                      </label>
                      <select
                        value={expiration}
                        onChange={(e) => setExpiration(e.target.value)}
                        className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-blue-500/50 cursor-pointer font-bold"
                      >
                        <option value="24_HOURS">24 Hours (Volatile Emergency)</option>
                        <option value="72_HOURS">72 Hours (Standard Review)</option>
                        <option value="7_DAYS">7 Days (Cross-Agency Audit)</option>
                        <option value="SINGLE_USE">Single-Use (Burn after Open)</option>
                      </select>
                    </div>
                  </div>
                </div>
              ) : (
                /* Platform Internal Inputs */
                <div className="p-5 rounded-2xl bg-black/40 border border-white/10 space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                        Target Team / SOC Channel
                      </label>
                      <select
                        value={targetChannel}
                        onChange={(e) => setTargetChannel(e.target.value)}
                        className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-purple-500/50 cursor-pointer font-bold"
                      >
                        <option value="#soc-tier2-war-room">#soc-tier2-war-room (Escalation Command)</option>
                        <option value="#fraud-investigations-unit">#fraud-investigations-unit (Financial Crimes)</option>
                        <option value="#aml-fincen-compliance">#aml-fincen-compliance (Regulatory SAR)</option>
                        <option value="#incident-response-bridge">#incident-response-bridge (Threat Mitigation)</option>
                        <option value="@senior-forensic-analyst">@senior-forensic-analyst (Direct Peer Review)</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                        Alert Priority Level
                      </label>
                      <select
                        value={urgencyLevel}
                        onChange={(e) => setUrgencyLevel(e.target.value as any)}
                        className="w-full bg-black/60 border border-white/10 rounded-xl px-3 py-2 text-xs text-white outline-none focus:border-purple-500/50 cursor-pointer font-bold"
                      >
                        <option value="CRITICAL_P1">CRITICAL (P1 - Immediate Interdiction)</option>
                        <option value="ELEVATED">ELEVATED (P2 - Secondary Investigation)</option>
                        <option value="ROUTINE">ROUTINE (P3 - Standard Audit Queue)</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                      Internal Case Reference
                    </label>
                    <input
                      type="text"
                      value={caseTicketId}
                      onChange={(e) => setCaseTicketId(e.target.value)}
                      placeholder="CASE-XXXX"
                      className="w-full bg-black/60 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-purple-500/50 font-mono"
                    />
                  </div>
                </div>
              )}

              {/* Handover Notes */}
              <div>
                <label className="block text-[9px] font-black uppercase tracking-widest text-slate-400 mb-1">
                  Analyst Handover Commentary & Investigation Instructions
                </label>
                <textarea
                  value={analystNotes}
                  onChange={(e) => setAnalystNotes(e.target.value)}
                  rows={2}
                  className="w-full bg-black/40 border border-white/10 rounded-xl p-3 text-xs text-slate-200 outline-none focus:border-blue-500/50 leading-relaxed resize-none"
                  placeholder="Provide context, required actions, or specific focus areas for recipient..."
                />
              </div>
            </div>

            {/* 3. Safeguards & Encryption */}
            <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 grid grid-cols-1 md:grid-cols-3 gap-4">
              <label className="flex items-start gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  id="chk-mask-pii"
                  data-testid="chk-mask-pii"
                  checked={maskPii}
                  onChange={(e) => setMaskPii(e.target.checked)}
                  className="mt-0.5 rounded border-white/20 text-emerald-500 focus:ring-0 bg-black/40 cursor-pointer"
                />
                <div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Mask Sensitive PII
                  </div>
                  <div className="text-[9px] text-slate-400">
                    Conceals account numbers & user names
                  </div>
                </div>
              </label>

              <label className="flex items-start gap-3 cursor-pointer select-none">
                <input
                  type="checkbox"
                  id="chk-cmek-encrypt"
                  data-testid="chk-cmek-encrypt"
                  checked={cmekEncrypted}
                  onChange={(e) => setCmekEncrypted(e.target.checked)}
                  className="mt-0.5 rounded border-white/20 text-blue-500 focus:ring-0 bg-black/40 cursor-pointer"
                />
                <div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-blue-400" /> CMEK Encryption
                  </div>
                  <div className="text-[9px] text-slate-400">
                    Envelope signing via HSM keys
                  </div>
                </div>
              </label>

              {/* Auto-close after success toggle */}
              <label 
                htmlFor="toggle-auto-close-success"
                className="flex items-start gap-3 cursor-pointer select-none"
              >
                <div className="relative inline-flex items-center cursor-pointer mt-0.5">
                  <input
                    type="checkbox"
                    id="toggle-auto-close-success"
                    data-testid="toggle-auto-close-success"
                    role="switch"
                    aria-checked={autoCloseAfterSuccess}
                    aria-label="Auto-close after success"
                    checked={autoCloseAfterSuccess}
                    onChange={(e) => setAutoCloseAfterSuccess(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-8 h-4.5 bg-white/20 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-3.5 peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3.5 after:w-3.5 after:transition-all peer-checked:bg-emerald-500"></div>
                </div>
                <div>
                  <div className="text-[10px] font-black uppercase tracking-wider text-white flex items-center gap-1.5">
                    <Clock className="w-3.5 h-3.5 text-emerald-400" /> Auto-close after success
                  </div>
                  <div className="text-[9px] text-slate-400">
                    Automatically closes window when evidence is shared
                  </div>
                </div>
              </label>
            </div>

            {/* 4. Live Payload Inspector Accordion */}
            <div className="border border-white/10 rounded-2xl overflow-hidden bg-black/50">
              <div 
                className="px-4 py-3 bg-white/[0.02] flex items-center justify-between cursor-pointer hover:bg-white/5 transition-colors"
                onClick={() => setIsPreviewOpen(!isPreviewOpen)}
              >
                <div className="flex items-center gap-2">
                  <Terminal className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-300">
                    Live Evidence Payload Preview ({isFullDossier ? 'Full' : `${selectedFieldIds.size} Fields`})
                  </span>
                </div>
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleCopyPayload();
                    }}
                    className="flex items-center gap-1 text-[9px] font-black uppercase tracking-wider text-slate-400 hover:text-white bg-white/5 hover:bg-white/10 px-2.5 py-1 rounded-lg border border-white/10 transition-colors"
                  >
                    {copiedPayload ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedPayload ? 'Copied' : 'Copy JSON'}</span>
                  </button>
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isPreviewOpen ? 'rotate-180' : ''}`} />
                </div>
              </div>

              {isPreviewOpen && (
                <div className="p-4 border-t border-white/10 max-h-56 overflow-y-auto font-mono text-[10px] text-slate-300 custom-scrollbar bg-black/80">
                  <pre className="whitespace-pre-wrap break-words">{JSON.stringify(generatedPayload, null, 2)}</pre>
                </div>
              )}
            </div>

            {/* Actions Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-4 border-t border-white/10">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-5 py-2.5 rounded-xl border border-white/10 text-slate-400 hover:text-white text-[10px] font-black uppercase tracking-widest hover:bg-white/5 transition-all"
                >
                  Cancel
                </button>

                <label 
                  htmlFor="toggle-auto-close-footer"
                  className="flex items-center gap-2 cursor-pointer select-none px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 hover:border-white/20 transition-all text-slate-300 hover:text-white"
                  title="Auto-close after success toggle"
                >
                  <input
                    type="checkbox"
                    id="toggle-auto-close-footer"
                    data-testid="toggle-auto-close-footer"
                    checked={autoCloseAfterSuccess}
                    onChange={(e) => setAutoCloseAfterSuccess(e.target.checked)}
                    className="rounded border-white/20 text-emerald-500 focus:ring-0 bg-black/40 cursor-pointer w-3.5 h-3.5"
                  />
                  <span className="text-[9px] font-black uppercase tracking-widest">
                    Auto-close after success
                  </span>
                </label>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  id="btn-copy-evidence-payload"
                  data-testid="btn-copy-evidence-payload"
                  onClick={handleCopyPayload}
                  className="hidden sm:flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white text-[10px] font-black uppercase tracking-widest transition-all"
                >
                  {copiedPayload ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedPayload ? 'Copied Payload!' : 'Copy Payload'}</span>
                </button>

                <button
                  type="button"
                  id="btn-submit-share-evidence"
                  data-testid="btn-submit-share-evidence"
                  onClick={handleExecuteShare}
                  disabled={isSubmitting || (shareMode === 'EMAIL' && !recipientEmail.trim())}
                  className={`flex items-center gap-2 px-6 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${
                    shareMode === 'EMAIL'
                      ? 'bg-blue-500 hover:bg-blue-400 text-black shadow-blue-500/20'
                      : 'bg-purple-600 hover:bg-purple-500 text-white shadow-purple-600/20'
                  }`}
                >
                  <Send className={`w-3.5 h-3.5 ${isSubmitting ? 'animate-bounce' : ''}`} />
                  <span>
                    {isSubmitting 
                      ? 'Dispatching Dossier...' 
                      : shareMode === 'EMAIL' 
                      ? 'Send Secure Email Share' 
                      : 'Dispatch to Team Channel'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
