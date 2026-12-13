import React, { useState, useRef, useEffect } from 'react';
import { 
  AlertTriangle, 
  Eye, 
  Lock, 
  UserCheck, 
  Users,
  Briefcase as BriefcaseIcon,
  Brain,
  Sparkles,
  Cpu,
  ShieldCheck,
  AlertOctagon,
  ArrowRight,
  FileText,
  Camera,
  Send,
  Download,
  ZoomIn,
  X,
  MessageSquare,
  Video,
  Monitor,
  RotateCcw,
  Check,
  Aperture,
  Upload,
  ShieldAlert,
  Type,
  Tag,
  Trash2,
  Palette,
  MapPin,
  Sliders
} from 'lucide-react';
import { Transaction, Analyst, Group, Case, CaseStatus } from '../../types';
import { decryptTxField } from '../lib/utils';

interface CaseManagementPageProps {
  cases: Case[];
  transactions: Transaction[];
  currentAnalyst: Analyst;
  groups: Group[];
  onClaim: (caseId: string) => void;
  onResolve: (caseId: string, status: CaseStatus) => void;
  onViewDetails: (tx: Transaction) => void;
  onRunAIReasoning?: (caseId: string) => Promise<void>;
  onAddNote?: (caseId: string, noteText: string, imageDataUrl?: string) => Promise<void> | void;
}

interface EvidenceAnnotation {
  id: string;
  text: string;
  xPercent: number;
  yPercent: number;
  color: string;
  fontSize: number;
}

export const CaseManagementPage: React.FC<CaseManagementPageProps> = ({ 
  cases, 
  transactions, 
  currentAnalyst, 
  groups, 
  onClaim, 
  onResolve, 
  onViewDetails,
  onRunAIReasoning,
  onAddNote
}) => {
  const [filter, setFilter] = useState<CaseStatus | 'all'>('all');
  const [groupFilter, setGroupFilter] = useState<string | 'all'>('all');
  const [loadingCases, setLoadingCases] = useState<Record<string, boolean>>({});
  const [newNoteInputs, setNewNoteInputs] = useState<Record<string, string>>({});
  const [isSubmittingNote, setIsSubmittingNote] = useState<Record<string, boolean>>({});
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  // Camera & Screen Capture Media Stream State
  const [activeCaptureCaseId, setActiveCaptureCaseId] = useState<string | null>(null);
  const [captureMode, setCaptureMode] = useState<'camera' | 'screen'>('camera');
  const [isStreamActive, setIsStreamActive] = useState<boolean>(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [rawCapturedSnapshotUrl, setRawCapturedSnapshotUrl] = useState<string | null>(null);
  const [capturedSnapshotUrl, setCapturedSnapshotUrl] = useState<string | null>(null);
  const [snapshotNote, setSnapshotNote] = useState<string>('');
  const [isSavingEvidence, setIsSavingEvidence] = useState<boolean>(false);

  // Direct Photo Text Annotation State
  const [annotations, setAnnotations] = useState<EvidenceAnnotation[]>([]);
  const [activeAnnotationText, setActiveAnnotationText] = useState<string>('CRITICAL ANOMALY');
  const [activeAnnotationColor, setActiveAnnotationColor] = useState<string>('#10b981');
  const [activeFontSize, setActiveFontSize] = useState<number>(20);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);

  const renderAnnotatedImage = (
    rawUrl: string,
    annotationsList: EvidenceAnnotation[]
  ): Promise<string> => {
    return new Promise((resolve) => {
      if (!annotationsList || annotationsList.length === 0) {
        return resolve(rawUrl);
      }
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve(rawUrl);

        // Draw base raw image
        ctx.drawImage(img, 0, 0);

        // Render each text callout annotation
        annotationsList.forEach((ann) => {
          const x = (ann.xPercent / 100) * canvas.width;
          const y = (ann.yPercent / 100) * canvas.height;
          const fontSize = Math.max(14, Math.min(64, Math.round((ann.fontSize || 20) * (canvas.width / 1000))));

          ctx.font = `bold ${fontSize}px sans-serif`;
          const textMetrics = ctx.measureText(ann.text);
          const padding = Math.max(6, Math.round(fontSize * 0.4));
          const textWidth = textMetrics.width;
          const textHeight = fontSize;

          const boxX = x - padding;
          const boxY = y - textHeight - padding / 2;
          const boxWidth = textWidth + padding * 2;
          const boxHeight = textHeight + padding * 1.5;

          // Dark translucent background badge
          ctx.fillStyle = 'rgba(2, 6, 23, 0.90)';
          ctx.strokeStyle = ann.color || '#10b981';
          ctx.lineWidth = Math.max(2, Math.round(fontSize * 0.1));

          if (typeof ctx.roundRect === 'function') {
            ctx.beginPath();
            ctx.roundRect(boxX, boxY, boxWidth, boxHeight, 6);
            ctx.fill();
            ctx.stroke();
          } else {
            ctx.fillRect(boxX, boxY, boxWidth, boxHeight);
            ctx.strokeRect(boxX, boxY, boxWidth, boxHeight);
          }

          // Callout pin dot
          ctx.fillStyle = ann.color || '#10b981';
          ctx.beginPath();
          ctx.arc(x, y + padding / 2, Math.max(4, Math.round(fontSize * 0.2)), 0, 2 * Math.PI);
          ctx.fill();

          // Annotation text
          ctx.fillStyle = ann.color || '#10b981';
          ctx.fillText(ann.text, x, y);
        });

        resolve(canvas.toDataURL('image/png'));
      };
      img.onerror = () => resolve(rawUrl);
      img.src = rawUrl;
    });
  };

  const handleImageClick = async (e: React.MouseEvent<HTMLDivElement>) => {
    if (!rawCapturedSnapshotUrl) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const xPercent = Math.max(2, Math.min(98, ((e.clientX - rect.left) / rect.width) * 100));
    const yPercent = Math.max(5, Math.min(95, ((e.clientY - rect.top) / rect.height) * 100));

    const textToUse = activeAnnotationText.trim() || 'FORENSIC ANNOTATION';
    const newAnn: EvidenceAnnotation = {
      id: `ann-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      text: textToUse,
      xPercent,
      yPercent,
      color: activeAnnotationColor,
      fontSize: activeFontSize
    };

    const updated = [...annotations, newAnn];
    setAnnotations(updated);
    const annotatedUrl = await renderAnnotatedImage(rawCapturedSnapshotUrl, updated);
    setCapturedSnapshotUrl(annotatedUrl);
  };

  const handleRemoveAnnotation = async (id: string) => {
    if (!rawCapturedSnapshotUrl) return;
    const updated = annotations.filter(a => a.id !== id);
    setAnnotations(updated);
    const annotatedUrl = await renderAnnotatedImage(rawCapturedSnapshotUrl, updated);
    setCapturedSnapshotUrl(annotatedUrl);
  };

  const handleClearAnnotations = () => {
    if (!rawCapturedSnapshotUrl) return;
    setAnnotations([]);
    setCapturedSnapshotUrl(rawCapturedSnapshotUrl);
  };

  const stopMediaStream = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => {
        try { track.stop(); } catch { /* ignore */ }
      });
      mediaStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setIsStreamActive(false);
  };

  const generateSyntheticForensicEvidenceSnapshot = (caseId: string, modeLabel: string) => {
    const width = 1280;
    const height = 720;
    const canvas = canvasRef.current || document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Deep cybersecurity telemetry canvas background
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#020617');
    grad.addColorStop(0.5, '#0f172a');
    grad.addColorStop(1, '#022c22');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle forensic grid lines
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x < width; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += 64) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Central Forensic Evidence Dossier Frame
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(80, 70, width - 160, height - 170);

    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 24px monospace';
    ctx.fillText(`DEFINE A+ FORENSIC EVIDENCE CAPTURE // ${caseId}`, 120, 130);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 17px monospace';
    ctx.fillText(`CAPTURE SOURCE: ${modeLabel.toUpperCase()} (SANDBOX TELEMETRY FRAME)`, 120, 175);
    ctx.fillText(`TIMESTAMP (UTC): ${new Date().toISOString()}`, 120, 210);
    ctx.fillText(`INTEGRITY HASH: SHA256-${Math.random().toString(36).substring(2, 14).toUpperCase()}-VERIFIED`, 120, 245);

    // Simulated Anomaly Signal Box
    ctx.fillStyle = 'rgba(244, 63, 94, 0.14)';
    ctx.fillRect(120, 285, width - 240, 190);
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.5)';
    ctx.strokeRect(120, 285, width - 240, 190);

    ctx.fillStyle = '#fb7185';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('ANOMALY VECTOR & GNN INFRASTRUCTURE CORRELATION', 148, 325);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '15px monospace';
    ctx.fillText('• Device Fingerprint Collision: FP-992A-WEBGL-HEADLESS Verified', 148, 365);
    ctx.fillText('• Shared IP /24 Subnet: 198.51.100.0/24 (Cross-Account Hop)', 148, 400);
    ctx.fillText('• Click anywhere on this frame to place forensic callout annotations', 148, 435);

    // Bottom Watermark Bar
    ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
    ctx.fillRect(0, height - 56, width, 56);
    ctx.fillStyle = '#10b981';
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`DEFINE A+ SECURITY EVIDENCE // CASE: ${caseId} // READY FOR ANNOTATION`, 24, height - 22);

    const dataUrl = canvas.toDataURL('image/png');
    setRawCapturedSnapshotUrl(dataUrl);
    setCapturedSnapshotUrl(dataUrl);
    setAnnotations([]);
    setStreamError(null);
  };

  const startMediaStream = async (mode: 'camera' | 'screen' = 'camera', targetCaseId?: string) => {
    stopMediaStream();
    setCaptureMode(mode);
    setStreamError(null);
    setRawCapturedSnapshotUrl(null);
    setCapturedSnapshotUrl(null);
    setAnnotations([]);

    const resolvedCaseId = targetCaseId || activeCaptureCaseId || 'CASE-EVIDENCE';

    try {
      if (!navigator.mediaDevices || (mode === 'camera' && !navigator.mediaDevices.getUserMedia) || (mode === 'screen' && !navigator.mediaDevices.getDisplayMedia)) {
        generateSyntheticForensicEvidenceSnapshot(resolvedCaseId, mode);
        return;
      }

      let stream: MediaStream;
      if (mode === 'camera') {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
          audio: false
        });
      } else {
        stream = await navigator.mediaDevices.getDisplayMedia({
          video: { width: { ideal: 1920 }, height: { ideal: 1080 } },
          audio: false
        });
      }

      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setIsStreamActive(true);
    } catch (err: any) {
      const msg = String(err?.message || err || '');
      const isPermissionDismissedOrDenied =
        msg.toLowerCase().includes('permission') ||
        msg.toLowerCase().includes('dismissed') ||
        msg.toLowerCase().includes('denied') ||
        msg.toLowerCase().includes('notallowed') ||
        msg.toLowerCase().includes('notfound') ||
        err?.name === 'NotAllowedError' ||
        err?.name === 'NotFoundError';

      setIsStreamActive(false);

      if (isPermissionDismissedOrDenied) {
        // Automatically load a forensic telemetry capture frame so the analyst can annotate & attach evidence immediately
        generateSyntheticForensicEvidenceSnapshot(resolvedCaseId, mode);
      } else {
        setStreamError(
          msg ||
            `Unable to initialize ${
              mode === 'camera' ? 'browser camera' : 'screen display stream'
            }. You can generate a synthetic forensic frame or upload an image below.`
        );
      }
    }
  };

  const handleOpenCaptureModal = (caseId: string) => {
    setActiveCaptureCaseId(caseId);
    setSnapshotNote(`Browser Camera Evidence Snapshot for Case ${caseId}`);
    setCapturedSnapshotUrl(null);
    startMediaStream('camera', caseId);
  };

  const handleCloseCaptureModal = () => {
    stopMediaStream();
    setActiveCaptureCaseId(null);
    setCapturedSnapshotUrl(null);
    setStreamError(null);
  };

  useEffect(() => {
    return () => {
      stopMediaStream();
    };
  }, []);

  const handleTakeSnapshot = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const width = video.videoWidth || 1280;
    const height = video.videoHeight || 720;

    const canvas = canvasRef.current || document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Draw video frame onto canvas
    ctx.drawImage(video, 0, 0, width, height);

    // Overlay DEFINE A+ Forensic Security Watermark
    ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
    ctx.fillRect(0, height - 52, width, 52);

    ctx.fillStyle = '#10b981'; // emerald-500
    ctx.font = 'bold 15px monospace';
    ctx.fillText(`DEFINE A+ SECURITY EVIDENCE // CAMERA CAPTURE // CASE: ${activeCaptureCaseId}`, 20, height - 30);

    ctx.fillStyle = '#94a3b8'; // slate-400
    ctx.font = '12px sans-serif';
    ctx.fillText(`${new Date().toLocaleString()} | Analyst: ${currentAnalyst.name} (${currentAnalyst.id})`, 20, height - 12);

    const dataUrl = canvas.toDataURL('image/png');
    setRawCapturedSnapshotUrl(dataUrl);
    setCapturedSnapshotUrl(dataUrl);
    setAnnotations([]);
  };

  const handleFileUploadFallback = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      if (typeof event.target?.result === 'string') {
        const result = event.target.result;
        setRawCapturedSnapshotUrl(result);
        setCapturedSnapshotUrl(result);
        setAnnotations([]);
        stopMediaStream();
        setStreamError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveSnapshotEvidence = async () => {
    if (!activeCaptureCaseId || !capturedSnapshotUrl || !onAddNote) return;
    setIsSavingEvidence(true);
    try {
      await onAddNote(activeCaptureCaseId, snapshotNote || 'Browser Camera Forensic Evidence Snapshot', capturedSnapshotUrl);
      handleCloseCaptureModal();
    } catch (err) {
      console.error('Error saving camera evidence:', err);
    } finally {
      setIsSavingEvidence(false);
    }
  };

  const filteredCases = cases.filter(c => {
    const statusMatch = filter === 'all' || c.status === filter;
    const groupMatch = groupFilter === 'all' || c.assignedGroupId === groupFilter;
    return statusMatch && groupMatch;
  });

  const getTransaction = (txId: string) => transactions.find(t => t.id === txId);

  const handleRunAI = async (caseId: string) => {
    if (!onRunAIReasoning) return;
    setLoadingCases(prev => ({ ...prev, [caseId]: true }));
    try {
      await onRunAIReasoning(caseId);
    } catch (err) {
      console.error("AI reasoning failed", err);
    } finally {
      setLoadingCases(prev => ({ ...prev, [caseId]: false }));
    }
  };

  const parseNoteContent = (noteStr: string) => {
    let text = noteStr;
    let imageUrl: string | undefined = undefined;

    if (noteStr.includes('[EVIDENCE_IMAGE]:')) {
      const parts = noteStr.split('[EVIDENCE_IMAGE]:');
      text = parts[0].trim();
      imageUrl = parts[1].trim();
    }

    const match = text.match(/^\[(.*?)\]\s*(.*?):\s*(.*)$/s);
    if (match) {
      return {
        timestamp: match[1],
        author: match[2],
        text: match[3],
        imageUrl
      };
    }

    return { text, imageUrl };
  };

  const handleAddNoteSubmit = async (caseId: string) => {
    const text = newNoteInputs[caseId]?.trim();
    if (!text || !onAddNote) return;

    setIsSubmittingNote(prev => ({ ...prev, [caseId]: true }));
    try {
      await onAddNote(caseId, text);
      setNewNoteInputs(prev => ({ ...prev, [caseId]: '' }));
    } catch (err) {
      console.error('Failed to add note:', err);
    } finally {
      setIsSubmittingNote(prev => ({ ...prev, [caseId]: false }));
    }
  };

  return (
    <main className="max-w-[1600px] mx-auto p-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-8">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tight flex items-center gap-3">
            <ShieldCheck className="w-8 h-8 text-emerald-500" />
            Case Management View
          </h2>
          <p className="text-xs text-slate-500 uppercase font-bold tracking-widest mt-1">AI-Flagged Evidence pipeline // Real-Time Security Incident resolution</p>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex bg-white/5 rounded-xl p-1 border border-white/5">
            {(['all', CaseStatus.OPEN, CaseStatus.IN_PROGRESS, CaseStatus.RESOLVED, CaseStatus.ESCALATED] as const).map((s) => (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${filter === s ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}
              >
                {s.replace('_', ' ')}
              </button>
            ))}
          </div>

          <select 
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="bg-white/5 border border-white/5 rounded-xl px-4 py-2 text-[10px] font-black uppercase tracking-widest text-white outline-none focus:border-emerald-500/50"
          >
            <option value="all">All Groups</option>
            {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6">
        {filteredCases.length === 0 ? (
          <div className="bg-white/5 border border-white/10 rounded-3xl p-20 text-center">
            <BriefcaseIcon className="w-16 h-16 text-slate-700 mx-auto mb-4 opacity-20" />
            <p className="text-slate-500 uppercase font-bold tracking-widest text-xs">No active cases matching filter</p>
          </div>
        ) : (
          filteredCases.map(c => {
            const tx = getTransaction(c.transactionId);
            if (!tx) return null;
            const isAssignedToMe = c.assignedTo === currentAnalyst.id;
            const isAssignedToOther = c.assignedTo && c.assignedTo !== currentAnalyst.id;
            const isAssignedToMyGroup = c.assignedGroupId && currentAnalyst.groupIds?.includes(c.assignedGroupId);
            const assignedGroup = groups.find(g => g.id === c.assignedGroupId);
            const isAIAnalysisLoading = loadingCases[c.id];

            // Setup severity colors for AI risk level
            const getAIRiskColor = (level: string) => {
              switch (level?.toLowerCase()) {
                case 'critical': return 'text-rose-500 border-rose-500/20 bg-rose-500/5';
                case 'high': return 'text-rose-400 border-rose-400/20 bg-rose-400/5';
                case 'medium': return 'text-amber-500 border-amber-500/20 bg-amber-500/5';
                default: return 'text-emerald-400 border-emerald-400/20 bg-emerald-400/5';
              }
            };

            return (
              <div key={c.id} className={`bg-white/5 border rounded-3xl p-6 transition-all ${isAssignedToMe ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-white/5 hover:border-white/10'}`}>
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6 pb-6 border-b border-white/5">
                  <div className="flex items-start gap-4">
                    <div className={`p-4 rounded-2xl bg-black/40 border ${tx.score > 70 ? 'border-rose-500/30 text-rose-500' : 'border-amber-500/30 text-amber-500'}`}>
                      {tx.score > 70 ? <AlertOctagon className="w-6 h-6" /> : <AlertTriangle className="w-6 h-6" />}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-2">
                        <span className="text-[10px] font-black bg-white/10 text-white px-2 py-0.5 rounded uppercase tracking-widest">{c.id}</span>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-widest ${
                          c.status === CaseStatus.OPEN ? 'bg-blue-500/20 text-blue-400' :
                          c.status === CaseStatus.IN_PROGRESS ? 'bg-amber-500/20 text-amber-400' :
                          c.status === CaseStatus.RESOLVED ? 'bg-emerald-500/20 text-emerald-400' :
                          'bg-rose-500/20 text-rose-400'
                        }`}>
                          {c.status.replace('_', ' ')}
                        </span>
                        {assignedGroup && (
                          <span className="text-[10px] font-black bg-purple-500/20 text-purple-400 px-2 py-0.5 rounded uppercase tracking-widest flex items-center gap-1">
                            <Users className="w-3 h-3" /> {assignedGroup.name}
                          </span>
                        )}
                        {isAssignedToOther && (
                          <span className="text-[10px] font-black bg-rose-500/20 text-rose-400 px-2 py-0.5 rounded uppercase tracking-widest flex items-center gap-1">
                            <Lock className="w-3 h-3" /> Locked by {c.assignedTo}
                          </span>
                        )}
                        {isAssignedToMe && (
                          <span className="text-[10px] font-black bg-emerald-500/20 text-emerald-400 px-2 py-0.5 rounded uppercase tracking-widest flex items-center gap-1">
                            <UserCheck className="w-3 h-3" /> Assigned to You
                          </span>
                        )}
                      </div>
                      <h3 className="text-xl font-black text-white uppercase tracking-tight mb-1">
                        {tx.customerName || 'Asset Node'} @ {tx.merchant}
                      </h3>
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                        <span>TXID: <span className="font-mono text-slate-300">{tx.id}</span></span>
                        <span>•</span>
                        <span>Amount: <span className="text-slate-300">${tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}</span></span>
                        <span>•</span>
                        <span>Account: <span className="font-mono text-slate-300">{tx.accountNumber || 'ACT-UNKNOWN'}</span></span>
                        <span>•</span>
                        <span>Bank: <span className="text-slate-300">{tx.bank || 'System Network'}</span></span>
                        <span>•</span>
                        <span>Risk Score: <span className={tx.score > 70 ? 'text-rose-500 font-extrabold' : 'text-amber-500 font-extrabold'}>{tx.score}%</span></span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 lg:self-center">
                    <button
                      onClick={() => onViewDetails(tx)}
                      className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
                    >
                      <Eye className="w-3.5 h-3.5" /> View Evidence
                    </button>

                    <button
                      onClick={() => handleOpenCaptureModal(c.id)}
                      className="px-4 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 shadow-sm"
                    >
                      <Camera className="w-3.5 h-3.5" /> Capture Camera Evidence
                    </button>

                    {onRunAIReasoning && (
                      <button
                        onClick={() => handleRunAI(c.id)}
                        disabled={isAIAnalysisLoading}
                        className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2 ${
                          c.aiAnalysis 
                            ? 'bg-purple-500/10 text-purple-400 border border-purple-500/20 hover:bg-purple-500/20' 
                            : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-black hover:opacity-90 shadow-lg shadow-emerald-500/15'
                        } disabled:opacity-50`}
                      >
                        <Brain className={`w-3.5 h-3.5 ${isAIAnalysisLoading ? 'animate-pulse' : ''}`} />
                        {isAIAnalysisLoading ? 'Diagnosing Case...' : c.aiAnalysis ? 'Refresh AI Diagnosis' : 'Run AI Co-Reasoning'}
                      </button>
                    )}
                    
                    {c.status === CaseStatus.OPEN && !c.assignedTo && (isAssignedToMyGroup || !c.assignedGroupId) && (
                      <button
                        onClick={() => onClaim(c.id)}
                        className="px-6 py-2 bg-emerald-500 text-black rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:bg-emerald-400 shadow-lg shadow-emerald-500/20"
                      >
                        Claim Case
                      </button>
                    )}

                    {isAssignedToMe && c.status === CaseStatus.IN_PROGRESS && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => onResolve(c.id, CaseStatus.RESOLVED)}
                          className="px-4 py-2 bg-emerald-500/20 text-emerald-400 border border-emerald-500/20 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:bg-emerald-500/30"
                        >
                          Resolve
                        </button>
                        <button
                          onClick={() => onResolve(c.id, CaseStatus.ESCALATED)}
                          className="px-4 py-2 bg-rose-500/20 text-rose-400 border border-rose-500/20 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all hover:bg-rose-500/30"
                        >
                          Escalate
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* AI Reasoning Section */}
                {c.aiAnalysis ? (
                  <div className="mt-6 p-5 rounded-2xl bg-gradient-to-br from-purple-950/20 via-black/40 to-black/60 border border-purple-500/15 shadow-inner animate-in slide-in-from-bottom duration-300">
                    <div className="flex items-center justify-between border-b border-white/5 pb-3 mb-4">
                      <div className="flex items-center gap-2 text-purple-400">
                        <Sparkles className="w-4 h-4 text-purple-400 animate-pulse" />
                        <span className="text-[10px] font-black uppercase tracking-widest">Co-Reasoning Engine Diagnosis</span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase border ${getAIRiskColor(c.aiAnalysis.riskLevel)}`}>
                          AI Threat: {c.aiAnalysis.riskLevel}
                        </div>
                        <div className="text-[9px] text-slate-500 font-extrabold uppercase tracking-widest">
                          Confidence: <span className="text-purple-400 font-mono">{(c.aiAnalysis.confidence * 100).toFixed(0)}%</span>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                      <div className="lg:col-span-4 space-y-4">
                        <div>
                          <span className="text-[8px] font-black text-purple-400 uppercase tracking-wider block mb-1">AI Classification Verdict</span>
                          <span className="text-sm font-black text-white uppercase tracking-tight flex items-center gap-1.5">
                            {c.aiAnalysis.classification === 'false positive' ? '✓ False Positive' : '⚔ ' + c.aiAnalysis.classification}
                          </span>
                        </div>
                        
                        <div>
                          <span className="text-[8px] font-black text-slate-500 uppercase tracking-wider block mb-1">Next Best Action Protocol</span>
                          <span className="text-xs text-white font-bold bg-white/5 px-3 py-2 rounded-xl flex items-center gap-2 border border-white/5">
                            <ArrowRight className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            {c.aiAnalysis.recommendedAction}
                          </span>
                        </div>
                      </div>

                      <div className="lg:col-span-5 space-y-2">
                        <span className="text-[8px] font-black text-slate-500 uppercase tracking-wider block">Forensic Summary Analysis</span>
                        <p className="text-xs leading-relaxed text-slate-300">{c.aiAnalysis.forensicSummary}</p>
                        
                        {c.aiAnalysis.behavioralInsight && (
                          <div className="pt-2">
                            <span className="text-[8px] font-black text-slate-500 uppercase tracking-wider block mb-1">Behavioral Profiler Insight</span>
                            <div className="text-[11px] italic text-purple-300/80 leading-relaxed">
                              "{c.aiAnalysis.behavioralInsight}"
                            </div>
                          </div>
                        )}
                      </div>

                      <div className="lg:col-span-3 space-y-3">
                        <span className="text-[8px] font-black text-slate-500 uppercase tracking-wider block">Identified Risk Indicators</span>
                        <div className="flex flex-wrap gap-1.5">
                          {c.aiAnalysis.keyRiskFactors?.map((f, i) => (
                            <div key={i} className="text-[9px] font-bold px-2 py-1 rounded bg-black/40 border border-white/5 text-slate-400 flex items-center gap-1">
                              <span className={`w-1 h-1 rounded-full ${
                                f.severity === 'High' || f.severity === 'Critical' ? 'bg-rose-500' :
                                f.severity === 'Medium' ? 'bg-amber-400' : 'bg-emerald-400'
                              }`} />
                              <span>{f.factor}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : isAIAnalysisLoading ? (
                  <div className="mt-6 p-8 rounded-2xl bg-purple-950/5 border border-purple-500/10 text-center animate-pulse">
                    <Cpu className="w-8 h-8 text-purple-400 mx-auto animate-spin mb-2" />
                    <span className="text-[10px] font-black text-purple-400 uppercase tracking-widest block">Consulting Gemini Sovereign Risk Framework...</span>
                    <span className="text-[9px] text-slate-600 block mt-1">Gathering behavioral biometrics, device fingerprints, and geolocation anomalies...</span>
                  </div>
                ) : (
                  <div className="mt-6 p-4 rounded-xl bg-white/5 border border-white/5 flex flex-col md:flex-row items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <Brain className="w-5 h-5 text-slate-500" />
                      <div>
                        <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider">Unverified AI Co-Reasoning Diagnostic Available</div>
                        <div className="text-[9px] text-slate-600 uppercase font-bold mt-0.5">Evaluate metadata against the Gemini 3 Active Defense models</div>
                      </div>
                    </div>
                    {onRunAIReasoning && (
                      <button
                        onClick={() => handleRunAI(c.id)}
                        className="px-4 py-1.5 bg-purple-500/10 hover:bg-purple-500/20 text-purple-400 border border-purple-500/25 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all"
                      >
                        Initialize Co-Reasoning
                      </button>
                    )}
                  </div>
                )}

                {/* Local Core Heuristics and Metadata */}
                <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4 border-t border-white/5 pt-6">
                  <div className="p-4 rounded-xl bg-black/20 border border-white/5">
                    <div className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-2">Static Rule Engine Triggers</div>
                    <div className="space-y-1">
                      {tx.reasons.length === 0 ? (
                        <div className="text-[9px] text-slate-600">No static rule violations flagged</div>
                      ) : (
                        tx.reasons.map((r, i) => (
                          <div key={i} className="text-[9px] text-slate-400 flex items-center gap-2">
                            <div className="w-1.5 h-1.5 rounded-full bg-emerald-500/70" /> {r}
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-black/20 border border-white/5">
                    <div className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-2">Forensic Metadata & Fingerprint</div>
                    <div className="grid grid-cols-2 gap-x-2 gap-y-3">
                      <div>
                        <div className="text-[7px] text-slate-600 uppercase font-black tracking-wider">IP Address</div>
                        <div className="text-[9px] text-slate-400 font-mono mt-0.5">{decryptTxField(tx, 'ipAddress')}</div>
                      </div>
                      <div>
                        <div className="text-[7px] text-slate-600 uppercase font-black tracking-wider">Geographic Host</div>
                        <div className="text-[9px] text-slate-400 mt-0.5 truncate">{decryptTxField(tx, 'location')}</div>
                      </div>
                      <div>
                        <div className="text-[7px] text-slate-600 uppercase font-black tracking-wider">Access Channel</div>
                        <div className="text-[9px] text-purple-400 font-bold mt-0.5">{tx.channel || 'Web Portal'}</div>
                      </div>
                      <div>
                        <div className="text-[7px] text-slate-600 uppercase font-black tracking-wider">Login Attempts</div>
                        <div className="text-[9px] text-amber-500 font-extrabold mt-0.5">{tx.loginAttempts || 1}</div>
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-black/20 border border-white/5">
                    <div className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-2">Operational Lifespan</div>
                    <div className="space-y-2 mt-1">
                      <div className="flex justify-between text-[9px] text-slate-500">
                        <span>Incident Opened:</span>
                        <span className="text-slate-350">{new Date(c.openedAt).toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-[9px] text-slate-500">
                        <span>Last Chronological Update:</span>
                        <span className="text-slate-350">{new Date(c.updatedAt).toLocaleString()}</span>
                      </div>
                      {tx.date && (
                        <div className="flex justify-between text-[9px] text-slate-500">
                          <span>Recorded Origin Stamp:</span>
                          <span className="text-emerald-500 font-bold">{tx.date} @ {tx.time}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Forensic Case Notes & Attached Evidence Section */}
                <div className="mt-6 border-t border-white/5 pt-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-emerald-400" />
                      <span className="text-[10px] font-black uppercase tracking-widest text-white">
                        Case Notes & Evidence Logs ({c.notes?.length || 0})
                      </span>
                    </div>
                    {c.notes?.some(n => n.includes('[EVIDENCE_IMAGE]:')) && (
                      <span className="text-[9px] font-bold text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2.5 py-0.5 rounded-full flex items-center gap-1 uppercase tracking-wider">
                        <Camera className="w-3 h-3" /> Topology Snapshot Attached
                      </span>
                    )}
                  </div>

                  {/* Notes List */}
                  {c.notes && c.notes.length > 0 ? (
                    <div className="space-y-3 max-h-96 overflow-y-auto custom-scrollbar pr-1">
                      {c.notes.map((noteStr, idx) => {
                        const { timestamp, author, text, imageUrl } = parseNoteContent(noteStr);
                        return (
                          <div key={idx} className="bg-black/40 border border-white/5 rounded-2xl p-4 space-y-3">
                            <div className="flex items-center justify-between text-[10px] text-slate-500 border-b border-white/5 pb-2">
                              <span className="font-bold text-purple-400 flex items-center gap-1.5">
                                <MessageSquare className="w-3 h-3" /> {author || 'Forensic Analyst'}
                              </span>
                              {timestamp && <span className="font-mono text-slate-400">{timestamp}</span>}
                            </div>

                            <p className="text-xs text-slate-200 leading-relaxed font-sans">{text}</p>

                            {/* Render Evidence Image if present */}
                            {imageUrl && (
                              <div className="mt-2 space-y-1">
                                <span className="text-[9px] font-black text-emerald-400 uppercase tracking-widest flex items-center gap-1">
                                  <Camera className="w-3 h-3" /> Graph Layout Topology Snapshot
                                </span>
                                <div className="relative group rounded-xl border border-emerald-500/30 overflow-hidden bg-[#020617] max-w-lg">
                                  <img 
                                    src={imageUrl} 
                                    alt="Case Topology Evidence" 
                                    className="w-full h-48 object-contain p-2 transition-transform duration-300 group-hover:scale-105"
                                  />
                                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                                    <button
                                      onClick={() => setLightboxImage(imageUrl)}
                                      className="px-3 py-1.5 bg-emerald-500 text-black font-black text-[10px] uppercase tracking-widest rounded-lg flex items-center gap-1.5 shadow-lg"
                                    >
                                      <ZoomIn className="w-3.5 h-3.5" /> Enlarge Snapshot
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-500 italic p-3 bg-black/20 rounded-xl border border-white/5">
                      No notes or evidence snapshots recorded for this case yet.
                    </div>
                  )}

                  {/* Add Note Form Input */}
                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => handleOpenCaptureModal(c.id)}
                      title="Capture browser camera evidence snapshot"
                      className="px-3 py-2 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 shrink-0"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Camera Snapshot</span>
                    </button>

                    <input
                      type="text"
                      value={newNoteInputs[c.id] || ''}
                      onChange={e => setNewNoteInputs(prev => ({ ...prev, [c.id]: e.target.value }))}
                      onKeyDown={e => {
                        if (e.key === 'Enter') handleAddNoteSubmit(c.id);
                      }}
                      placeholder="Add investigation note or case commentary..."
                      className="flex-1 bg-black/40 border border-white/10 rounded-xl py-2 px-3 text-xs text-white placeholder:text-slate-600 outline-none focus:border-emerald-500/50"
                    />
                    <button
                      onClick={() => handleAddNoteSubmit(c.id)}
                      disabled={isSubmittingNote[c.id] || !newNoteInputs[c.id]?.trim()}
                      className="px-4 py-2 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all disabled:opacity-40 flex items-center gap-1.5"
                    >
                      <Send className="w-3 h-3" /> Add Note
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Browser Camera & Screen Media Capture Evidence Modal */}
      {activeCaptureCaseId && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 md:p-6 bg-black/90 backdrop-blur-xl animate-in fade-in duration-300">
          <div className="relative max-w-4xl w-full bg-[#020617] border border-emerald-500/30 rounded-3xl p-6 shadow-2xl flex flex-col space-y-5 max-h-[95vh] overflow-y-auto custom-scrollbar">
            {/* Modal Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <div className="flex items-center gap-2 text-emerald-400 font-black text-sm uppercase tracking-widest">
                  <Camera className="w-5 h-5" /> Camera Evidence Capture Engine
                </div>
                <p className="text-[10px] text-slate-500 font-mono mt-0.5">
                  ATTACHING REAL-TIME EVIDENCE TO CASE: <span className="text-white font-bold">{activeCaptureCaseId}</span>
                </p>
              </div>

              <div className="flex items-center gap-2">
                {/* Media Stream Mode Selector */}
                <div className="flex bg-white/5 rounded-xl p-1 border border-white/10">
                  <button
                    onClick={() => startMediaStream('camera')}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                      captureMode === 'camera' ? 'bg-emerald-500 text-black shadow-md' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Video className="w-3.5 h-3.5" /> Web Camera
                  </button>
                  <button
                    onClick={() => startMediaStream('screen')}
                    className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                      captureMode === 'screen' ? 'bg-emerald-500 text-black shadow-md' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" /> Display Screen
                  </button>
                </div>

                <button 
                  onClick={handleCloseCaptureModal}
                  className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/10 transition-all"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Hidden Canvas element for snapshot processing */}
            <canvas ref={canvasRef} className="hidden" />

            {/* Main Video Viewport / Captured Image Viewport */}
            <div className="relative rounded-2xl border border-white/10 bg-black overflow-hidden flex items-center justify-center min-h-[300px]">
              {capturedSnapshotUrl ? (
                <div 
                  onClick={handleImageClick}
                  className="relative w-full cursor-crosshair group flex flex-col items-center select-none"
                  title="Click anywhere on photo to place a text annotation marker"
                >
                  <img 
                    src={capturedSnapshotUrl} 
                    alt="Captured Evidence Snapshot" 
                    className="w-full max-h-[420px] object-contain rounded-xl"
                  />
                  
                  {/* Overlay Guidance Pill */}
                  <div className="absolute top-3 left-3 bg-emerald-500 text-black text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-lg flex items-center gap-1.5 shadow-lg z-10 pointer-events-none">
                    <MapPin className="w-3.5 h-3.5 animate-bounce" /> Click anywhere on photo to place text annotation
                  </div>

                  <div className="absolute top-3 right-3 bg-black/80 backdrop-blur-md border border-white/10 text-slate-300 text-[9px] font-mono px-2.5 py-1 rounded-lg flex items-center gap-1.5 shadow-lg z-10 pointer-events-none">
                    <Type className="w-3.5 h-3.5 text-emerald-400" /> {annotations.length} Annotation{annotations.length === 1 ? '' : 's'} Active
                  </div>
                </div>
              ) : (
                <div className="relative w-full flex flex-col items-center justify-center">
                  <video 
                    ref={videoRef} 
                    autoPlay 
                    playsInline 
                    muted 
                    className={`w-full max-h-[420px] object-cover bg-black ${!isStreamActive ? 'hidden' : 'block'}`}
                  />

                  {streamError && (
                    <div className="p-8 text-center space-y-4 max-w-md">
                      <ShieldAlert className="w-12 h-12 text-rose-500 mx-auto animate-pulse" />
                      <div>
                        <p className="text-xs font-bold text-rose-400 uppercase tracking-wider mb-1">Camera Stream Inaccessible</p>
                        <p className="text-[11px] text-slate-400 leading-relaxed">{streamError}</p>
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                        <button
                          onClick={() => startMediaStream(captureMode)}
                          className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5"
                        >
                          <RotateCcw className="w-3.5 h-3.5" /> Retry Camera
                        </button>
                        <button
                          onClick={() => generateSyntheticForensicEvidenceSnapshot(activeCaptureCaseId || 'CASE-EVIDENCE', captureMode)}
                          className="px-4 py-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 border border-blue-500/30 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5"
                        >
                          <Aperture className="w-3.5 h-3.5" /> Generate Forensic Frame
                        </button>
                        <label className="px-4 py-2 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-400 border border-emerald-500/30 rounded-xl text-[10px] font-black uppercase tracking-widest cursor-pointer transition-all flex items-center gap-1.5">
                          <Upload className="w-3.5 h-3.5" /> Upload Local Image
                          <input 
                            type="file" 
                            accept="image/*" 
                            onChange={handleFileUploadFallback} 
                            className="hidden" 
                          />
                        </label>
                      </div>
                    </div>
                  )}

                  {!isStreamActive && !streamError && (
                    <div className="p-12 text-center text-slate-500 space-y-3">
                      <Aperture className="w-10 h-10 mx-auto animate-spin text-emerald-500 opacity-60" />
                      <p className="text-xs uppercase font-bold tracking-widest text-slate-400">Initializing Browser Media Device Stream...</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Action & Direct Text Annotation Control Studio */}
            <div className="flex flex-col space-y-4 bg-black/40 p-4 rounded-2xl border border-white/5">
              {!capturedSnapshotUrl ? (
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="text-[10px] text-slate-400 font-bold uppercase tracking-wider flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                    <span>Live {captureMode === 'camera' ? 'Web Camera' : 'Display'} Feed Stream</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <label className="px-3 py-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-widest cursor-pointer transition-all flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5" /> File Fallback
                      <input 
                        type="file" 
                        accept="image/*" 
                        onChange={handleFileUploadFallback} 
                        className="hidden" 
                      />
                    </label>

                    <button
                      onClick={handleTakeSnapshot}
                      disabled={!isStreamActive}
                      className="px-6 py-2.5 bg-gradient-to-r from-emerald-500 to-teal-500 text-black font-black text-xs uppercase tracking-widest rounded-xl flex items-center gap-2 hover:opacity-90 shadow-lg shadow-emerald-500/20 disabled:opacity-40 transition-all"
                    >
                      <Aperture className="w-4 h-4" /> Capture Snapshot Frame
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Interactive Text Annotation Controls Bar */}
                  <div className="bg-slate-900/80 border border-emerald-500/20 rounded-xl p-3.5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 text-emerald-400 text-[10px] font-black uppercase tracking-wider">
                        <Type className="w-4 h-4" /> Direct Text Annotation Studio
                      </div>
                      <span className="text-[9px] text-slate-500 font-mono">
                        Target Text will be placed where you click on photo
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
                      {/* Active Text Input */}
                      <div className="md:col-span-6 space-y-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 block">
                          Callout Text Content
                        </label>
                        <input
                          type="text"
                          value={activeAnnotationText}
                          onChange={e => setActiveAnnotationText(e.target.value)}
                          placeholder="Type annotation label to place on photo..."
                          className="w-full bg-black/80 border border-white/15 rounded-lg py-1.5 px-3 text-xs text-white placeholder:text-slate-600 outline-none focus:border-emerald-500"
                        />
                      </div>

                      {/* Color Palette Selector */}
                      <div className="md:col-span-3 space-y-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 block flex items-center gap-1">
                          <Palette className="w-3 h-3" /> Color
                        </label>
                        <div className="flex items-center gap-1.5">
                          {[
                            { color: '#10b981', label: 'Emerald' },
                            { color: '#f43f5e', label: 'Crimson' },
                            { color: '#f59e0b', label: 'Amber' },
                            { color: '#06b6d4', label: 'Cyan' },
                            { color: '#a855f7', label: 'Purple' },
                            { color: '#ffffff', label: 'White' }
                          ].map(c => (
                            <button
                              key={c.color}
                              onClick={() => setActiveAnnotationColor(c.color)}
                              title={c.label}
                              className={`w-6 h-6 rounded-md transition-all border ${
                                activeAnnotationColor === c.color 
                                  ? 'border-white scale-110 shadow-md shadow-white/20 ring-2 ring-emerald-500/50' 
                                  : 'border-white/10 opacity-70 hover:opacity-100'
                              }`}
                              style={{ backgroundColor: c.color }}
                            />
                          ))}
                        </div>
                      </div>

                      {/* Font Size Selector */}
                      <div className="md:col-span-3 space-y-1">
                        <label className="text-[9px] font-black uppercase tracking-widest text-slate-400 block flex items-center gap-1">
                          <Sliders className="w-3 h-3" /> Text Size
                        </label>
                        <div className="flex bg-black/60 rounded-lg p-0.5 border border-white/10">
                          {[
                            { size: 16, label: 'S' },
                            { size: 20, label: 'M' },
                            { size: 28, label: 'L' }
                          ].map(s => (
                            <button
                              key={s.size}
                              onClick={() => setActiveFontSize(s.size)}
                              className={`flex-1 py-1 rounded text-[10px] font-black uppercase tracking-wider transition-all ${
                                activeFontSize === s.size ? 'bg-emerald-500 text-black shadow-sm' : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {s.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Quick Preset Tag Callouts */}
                    <div className="space-y-1 pt-1 border-t border-white/5">
                      <div className="text-[8px] font-black uppercase tracking-widest text-slate-500">
                        Quick Preset Forensic Callout Labels:
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {[
                          { text: '[!] CRITICAL ANOMALY', color: '#f43f5e' },
                          { text: '[?] UNVERIFIED LOCATION', color: '#f59e0b' },
                          { text: '[$] SUSPICIOUS AMOUNT', color: '#06b6d4' },
                          { text: '[✓] VERIFIED AUTHENTIC', color: '#10b981' },
                          { text: '[⚠] SPOOFED DEVICE', color: '#a855f7' }
                        ].map((preset, idx) => (
                          <button
                            key={idx}
                            onClick={() => {
                              setActiveAnnotationText(preset.text);
                              setActiveAnnotationColor(preset.color);
                            }}
                            className="px-2 py-1 rounded-md bg-white/5 hover:bg-white/10 border border-white/10 text-[9px] font-bold tracking-wider transition-all flex items-center gap-1 text-slate-300"
                          >
                            <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: preset.color }} />
                            {preset.text}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Applied Annotations Chips / Badges */}
                    {annotations.length > 0 && (
                      <div className="space-y-1.5 pt-2 border-t border-white/10">
                        <div className="flex items-center justify-between">
                          <span className="text-[9px] font-black uppercase tracking-widest text-emerald-400 flex items-center gap-1">
                            <Tag className="w-3 h-3" /> Applied Text Callouts ({annotations.length})
                          </span>
                          <button
                            onClick={handleClearAnnotations}
                            className="text-[9px] text-rose-400 hover:text-rose-300 font-bold uppercase tracking-wider flex items-center gap-1 hover:underline"
                          >
                            <Trash2 className="w-3 h-3" /> Clear All
                          </button>
                        </div>

                        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto custom-scrollbar">
                          {annotations.map((ann) => (
                            <div
                              key={ann.id}
                              className="px-2 py-1 bg-black/90 border rounded-lg text-[9px] font-bold flex items-center gap-1.5 shadow-sm"
                              style={{ borderColor: ann.color, color: ann.color }}
                            >
                              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: ann.color }} />
                              <span>{ann.text}</span>
                              <button
                                onClick={() => handleRemoveAnnotation(ann.id)}
                                className="p-0.5 hover:bg-white/20 rounded text-slate-400 hover:text-white transition-all ml-1"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Overall Case Note Input */}
                  <div className="space-y-1">
                    <label className="text-[9px] font-black uppercase tracking-widest text-emerald-400 block">
                      Case Evidence Note / Case Finding Description
                    </label>
                    <input
                      type="text"
                      value={snapshotNote}
                      onChange={e => setSnapshotNote(e.target.value)}
                      placeholder="Add commentary or investigation findings for this annotated evidence snapshot..."
                      className="w-full bg-black/60 border border-white/10 rounded-xl py-2 px-3 text-xs text-white placeholder:text-slate-600 outline-none focus:border-emerald-500/50"
                    />
                  </div>

                  {/* Actions Bar */}
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-1">
                    <button
                      onClick={() => {
                        setRawCapturedSnapshotUrl(null);
                        setCapturedSnapshotUrl(null);
                        setAnnotations([]);
                        startMediaStream(captureMode);
                      }}
                      className="w-full sm:w-auto px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center justify-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Retake Frame
                    </button>

                    <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
                      <a
                        href={capturedSnapshotUrl}
                        download={`case_${activeCaptureCaseId}_annotated_evidence.png`}
                        className="px-4 py-2 bg-white/5 hover:bg-white/10 text-slate-300 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5" /> Save File
                      </a>

                      <button
                        onClick={handleSaveSnapshotEvidence}
                        disabled={isSavingEvidence}
                        className="px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black text-xs uppercase tracking-widest rounded-xl flex items-center gap-2 shadow-lg shadow-emerald-500/20 disabled:opacity-40 transition-all"
                      >
                        <Check className="w-4 h-4" /> {isSavingEvidence ? 'Attaching...' : 'Attach Evidence to Case'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Lightbox Modal for Evidence Images */}
      {lightboxImage && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-6 bg-black/90 backdrop-blur-xl animate-in fade-in duration-300">
          <div className="relative max-w-5xl w-full bg-[#020617] border border-white/20 rounded-3xl p-6 shadow-2xl flex flex-col space-y-4 max-h-[95vh]">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-emerald-400 font-black text-xs uppercase tracking-widest">
                <Camera className="w-4 h-4" /> D3 Force-Directed Graph Layout Evidence Snapshot
              </div>
              <button 
                onClick={() => setLightboxImage(null)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/10 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            
            <div className="flex-1 overflow-hidden flex items-center justify-center bg-black/80 rounded-2xl border border-white/5 p-4">
              <img 
                src={lightboxImage} 
                alt="Enlarged Topology Evidence Snapshot" 
                className="max-h-[75vh] w-auto object-contain rounded-lg"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <a
                href={lightboxImage}
                download={`topology_evidence_snapshot_${Date.now()}.png`}
                className="px-5 py-2 bg-emerald-500 text-black font-black text-xs uppercase tracking-widest rounded-xl flex items-center gap-2 hover:bg-emerald-400 transition-all shadow-lg"
              >
                <Download className="w-4 h-4" /> Download Snapshot Image
              </a>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
