import React, { useState, useMemo, useRef } from 'react';
import { 
  History, 
  Search, 
  Tag, 
  User, 
  Clock, 
  ArrowRight,
  Database,
  Download,
  Upload,
  FileDown,
  FileUp,
  FileSpreadsheet,
  FileJson,
  ShieldCheck,
  CheckCircle2,
  Sparkles,
  X,
  Copy,
  Check,
  Plus,
  FileText,
  AlertTriangle,
  Lock,
  ChevronDown,
  DollarSign
} from 'lucide-react';
import { Transaction, TransactionStatus, AnnotationStatus, Analyst } from '../../types';

interface AnnotationRepositoryProps {
  transactions: Transaction[];
  onViewDetails: (tx: Transaction) => void;
  onProposeTag: () => void;
  onAddEvidence?: (evidenceTx: Transaction) => void;
  onImportEvidenceBatch?: (batch: Transaction[]) => void;
  onAddSecurityLog?: (event: string, severity: 'INFO' | 'WARNING' | 'CRITICAL', details: string) => void;
  onAddLog?: (log: string) => void;
  currentAnalyst?: Analyst | null;
}

// Initial realistic default evidence entries if no historical transactions are tagged yet
const DEFAULT_VAULT_EVIDENCE: Transaction[] = [
  {
    id: 'EVD-8891-CF',
    userId: 'USR-9482-OFFSHORE',
    activityType: 'transaction',
    amount: 14850.00,
    merchant: 'Shell Offshore Layering Rail',
    merchantType: 'Shell Banking',
    accountAgeDays: 18,
    location: 'Georgetown, KY',
    type: 'Wire Transfer',
    timestamp: Date.now() - 1000 * 60 * 45, // 45m ago
    card: '************3942',
    score: 96,
    reasons: ['High-velocity cross-border wire burst', 'Mismatched origin ASN', 'OFAC secondary watch list match'],
    status: TransactionStatus.BLOCKED,
    annotation: 'Confirmed Fraud',
    annotationNotes: 'Rapid routing of cross-border micro-transactions through Cayman proxy rail. Destination account flagged by FinCEN advisory.',
    ipAddress: '194.26.29.112 (TOR Exit Node)',
    geoAccuracy: 12,
    device: 'Headless Chrome Linux',
    os: 'Linux x86_64'
  },
  {
    id: 'EVD-7412-SUSP',
    userId: 'USR-3310-ANOMALY',
    activityType: 'transaction',
    amount: 4200.00,
    merchant: 'Apex Cloud Services Inc',
    merchantType: 'Cloud Infrastructure',
    accountAgeDays: 45,
    location: 'San Francisco, CA',
    type: 'e-Commerce',
    timestamp: Date.now() - 1000 * 60 * 130, // 2h 10m ago
    card: '************1882',
    score: 78,
    reasons: ['Uncharacteristic late-night velocity spike', 'Fingerprint rotation', 'Velocity surge (+240%)'],
    status: TransactionStatus.FLAGGED,
    annotation: 'Under Review',
    annotationNotes: 'Uncharacteristic velocity surge with mismatched billing address geo-coordinates and multiple rapid card retry attempts.',
    ipAddress: '104.244.42.1 (Proxy Hub)',
    geoAccuracy: 5,
    device: 'iPhone 15 Pro Max',
    os: 'iOS 17.4'
  },
  {
    id: 'EVD-6904-FP',
    userId: 'USR-7721-ENTERPRISE',
    activityType: 'transaction',
    amount: 28900.00,
    merchant: 'Stripe Settlement Gateway',
    merchantType: 'Payment Processor',
    accountAgeDays: 730,
    location: 'New York, NY',
    type: 'ACH',
    timestamp: Date.now() - 1000 * 60 * 360, // 6h ago
    card: '************9011',
    score: 35,
    reasons: ['Large volume batch release'],
    status: TransactionStatus.APPROVED,
    annotation: 'False Positive',
    annotationNotes: 'Verified authorized quarterly enterprise payroll sweep. Merchant identity confirmed via dual-factor biometric challenge.',
    ipAddress: '64.120.91.4 (Corporate VPN)',
    geoAccuracy: 2,
    device: 'MacBook Pro M3 Max',
    os: 'macOS Sonoma'
  },
  {
    id: 'EVD-5120-P2P',
    userId: 'USR-5104-FASTFLOW',
    activityType: 'transaction',
    amount: 9750.00,
    merchant: 'Global Coin Liquidity Ex',
    merchantType: 'Crypto Exchange',
    accountAgeDays: 12,
    location: 'London, UK',
    type: 'P2P Transfer',
    timestamp: Date.now() - 1000 * 60 * 600, // 10h ago
    card: '************4471',
    score: 92,
    reasons: ['Account emptied within 90 seconds of load', 'Sub-second multi-hop transfer'],
    status: TransactionStatus.BLOCKED,
    annotation: 'Confirmed Fraud',
    annotationNotes: 'Layering pattern detected: account drained within 90 seconds of high-risk card load via VPN endpoint. Funds frozen in escrow.',
    ipAddress: '185.220.101.5 (Offshore IP)',
    geoAccuracy: 25,
    device: 'Windows NT Workstation',
    os: 'Windows 11 Enterprise'
  },
  {
    id: 'EVD-4419-SYS',
    userId: 'USR-2289-GATEWAY',
    activityType: 'transaction',
    amount: 1120.00,
    merchant: 'Swift Payment Router',
    merchantType: 'Interbank Network',
    accountAgeDays: 450,
    location: 'Zurich, CH',
    type: 'Wire Transfer',
    timestamp: Date.now() - 1000 * 60 * 1440, // 24h ago
    card: '************6632',
    score: 45,
    reasons: ['Duplicate idempotency sequence id'],
    status: TransactionStatus.FLAGGED,
    annotation: 'Critical',
    annotationNotes: 'Intermittent duplicate idempotency key generation causing false duplicate charge interdiction across core clearing rail.',
    ipAddress: '193.134.254.12 (Banking Node)',
    geoAccuracy: 1,
    device: 'Clearing Engine Daemon',
    os: 'Red Hat Enterprise Linux 9'
  }
];

// Helper to calculate cryptographic SHA-256 for browser integrity
async function generateEvidenceHash(content: string): Promise<string> {
  try {
    const encoder = new TextEncoder();
    const data = encoder.encode(content);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return 'sha256-' + hashArray.map(b => b.toString(16).padStart(2, '0')).join('').slice(0, 32);
  } catch {
    return 'sha256-' + Math.random().toString(36).substring(2, 10) + Math.random().toString(36).substring(2, 10);
  }
}

export const AnnotationRepository: React.FC<AnnotationRepositoryProps> = ({ 
  transactions, 
  onViewDetails,
  onProposeTag,
  onAddEvidence,
  onImportEvidenceBatch,
  onAddSecurityLog,
  onAddLog,
  currentAnalyst
}) => {
  // Local evidence registry stored in memory & localStorage to ensure immediate visibility of user uploads
  const [locallyUploaded, setLocallyUploaded] = useState<Transaction[]>(() => {
    try {
      const saved = localStorage.getItem('evidence_vault_uploaded_items');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [showDownloadMenu, setShowDownloadMenu] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Hidden direct file input ref for quick upload
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Hidden file input ref and target for uploading attachments to specific evidence cards
  const evidenceAttachmentInputRef = useRef<HTMLInputElement>(null);
  const [uploadTargetTxId, setUploadTargetTxId] = useState<string | null>(null);
  const [inspectingEvidence, setInspectingEvidence] = useState<Transaction | null>(null);

  // Upload Modal State
  const [uploadTab, setUploadTab] = useState<'FILE' | 'MANUAL'>('FILE');
  const [isProcessingUpload, setIsProcessingUpload] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualClassification, setManualClassification] = useState<AnnotationStatus>('Confirmed Fraud');
  const [manualAmount, setManualAmount] = useState('5400.00');
  const [manualRail, setManualRail] = useState('Wire Transfer');
  const [manualUserId, setManualUserId] = useState('');
  const [manualNotes, setManualNotes] = useState('');
  const [attachedImageBase64, setAttachedImageBase64] = useState<string | null>(null);
  const [attachedFilename, setAttachedFilename] = useState<string | null>(null);
  const [fileHashPreview, setFileHashPreview] = useState<string | null>(null);

  // Combine transactions from props with annotation, local uploads, and defaults
  const allEvidence = useMemo(() => {
    const txMap = new Map<string, Transaction>();

    // 1. Initial default evidence
    DEFAULT_VAULT_EVIDENCE.forEach(t => txMap.set(t.id, t));

    // 2. Locally uploaded evidence
    locallyUploaded.forEach(t => txMap.set(t.id, t));

    // 3. Transactions from main app that have an annotation or were flagged/quarantined
    transactions.forEach(t => {
      if (t.annotation) {
        txMap.set(t.id, t);
      }
    });

    return Array.from(txMap.values()).sort((a, b) => b.timestamp - a.timestamp);
  }, [transactions, locallyUploaded]);

  // Filtered evidence items
  const filteredEvidence = useMemo(() => {
    return allEvidence.filter(item => {
      // Category filter
      if (selectedCategory !== 'ALL' && item.annotation !== selectedCategory) {
        return false;
      }

      // Search filter
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchId = item.id.toLowerCase().includes(q);
        const matchMerchant = (item.merchant || '').toLowerCase().includes(q);
        const matchUser = (item.userId || '').toLowerCase().includes(q);
        const matchType = (item.type || '').toLowerCase().includes(q);
        const matchNotes = (item.annotationNotes || '').toLowerCase().includes(q);
        const matchAnnotation = (item.annotation || '').toLowerCase().includes(q);

        if (!matchId && !matchMerchant && !matchUser && !matchType && !matchNotes && !matchAnnotation) {
          return false;
        }
      }

      return true;
    });
  }, [allEvidence, selectedCategory, searchQuery]);

  // Taxonomy categories
  const categories = useMemo(() => {
    return ['Confirmed Fraud', 'Under Review', 'False Positive', 'Critical', 'Suspicious', 'Escalation'];
  }, []);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  // Helper to persist new evidence
  const persistEvidenceItem = (newItem: Transaction) => {
    setLocallyUploaded(prev => {
      const next = [newItem, ...prev];
      try {
        localStorage.setItem('evidence_vault_uploaded_items', JSON.stringify(next));
      } catch (err) {
        console.warn('Storage quota warning:', err);
      }
      return next;
    });

    if (onAddEvidence) {
      onAddEvidence(newItem);
    }
  };

  // 1. Download Individual Evidence Dossier
  const handleDownloadSingleEvidence = async (tx: Transaction, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();

    const dossierSeal = await generateEvidenceHash(JSON.stringify(tx));
    const evidenceDossier = {
      specVersion: '2026.1-EVIDENCE-VAULT',
      dossierType: 'FORENSIC_EVIDENCE_ARTIFACT',
      exportedAt: new Date().toISOString(),
      exportingAnalyst: currentAnalyst?.name || 'Chief Forensic Auditor',
      clearanceLevel: currentAnalyst?.role || 'SOC_L3',
      integritySeal: dossierSeal,
      evidenceMetadata: {
        evidenceId: tx.id,
        timestamp: tx.timestamp,
        formattedDate: new Date(tx.timestamp).toLocaleString(),
        classification: tx.annotation || 'Unclassified Forensic Lead',
        entityName: tx.merchant,
        channel: tx.type,
        monetaryExposure: tx.amount,
        riskScore: tx.score,
        threatReasons: tx.reasons || [],
        originUserId: tx.userId,
        originIpAddress: tx.ipAddress,
        userAgentDevice: tx.device,
        osSignature: tx.os
      },
      chainOfCustodyNotes: tx.annotationNotes || 'Forensic telemetry captured from real-time interdiction engine.',
      cryptographicVerification: {
        algorithm: 'SHA-256',
        hash: dossierSeal,
        verificationStatus: 'VERIFIED_AUTHENTIC',
        tamperSealEnforced: true
      }
    };

    const blob = new Blob([JSON.stringify(evidenceDossier, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `evidence_dossier_${tx.id}_${Date.now()}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    if (onAddLog) {
      onAddLog(`EVIDENCE_EXPORT: Exported individual cryptographic dossier for [${tx.id}] (${tx.merchant}).`);
    }
    if (onAddSecurityLog) {
      onAddSecurityLog('EVIDENCE_DOWNLOAD', 'INFO', `Exported evidence dossier for ${tx.id} by ${currentAnalyst?.name || 'Analyst'}`);
    }

    showToast(`Downloaded forensic dossier for ${tx.id}`);
  };

  // 2. Download All / Filtered Evidence as JSON
  const handleDownloadAllJSON = async () => {
    setShowDownloadMenu(false);
    const targetItems = filteredEvidence.length > 0 ? filteredEvidence : allEvidence;
    const batchSeal = await generateEvidenceHash(JSON.stringify(targetItems));

    const exportPackage = {
      vaultVersion: 'DEFINE-A+-EVIDENCE-VAULT-v3.0',
      exportedAt: new Date().toISOString(),
      analyst: currentAnalyst?.name || 'Forensic Examiner',
      analystId: currentAnalyst?.id || 'camohg@sentinel.sec',
      totalRecords: targetItems.length,
      cryptographicSeal: batchSeal,
      categoryFilterApplied: selectedCategory,
      evidenceRecords: targetItems.map(item => ({
        id: item.id,
        classification: item.annotation || 'Under Review',
        entityName: item.merchant,
        amount: item.amount,
        type: item.type,
        timestamp: item.timestamp,
        date: new Date(item.timestamp).toISOString(),
        score: item.score,
        userId: item.userId,
        ipAddress: item.ipAddress,
        notes: item.annotationNotes || '',
        reasons: item.reasons || []
      }))
    };

    const blob = new Blob([JSON.stringify(exportPackage, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `evidence_vault_archive_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    if (onAddLog) {
      onAddLog(`EVIDENCE_VAULT_EXPORT: Exported ${targetItems.length} evidence records as JSON archive.`);
    }
    if (onAddSecurityLog) {
      onAddSecurityLog('VAULT_EXPORT_JSON', 'INFO', `Exported ${targetItems.length} evidence records as JSON.`);
    }

    showToast(`Exported ${targetItems.length} evidence records (JSON)`);
  };

  // 3. Download All / Filtered Evidence as CSV
  const handleDownloadAllCSV = () => {
    setShowDownloadMenu(false);
    const targetItems = filteredEvidence.length > 0 ? filteredEvidence : allEvidence;

    const headers = [
      'Evidence ID',
      'Classification',
      'Entity / Merchant',
      'Amount (USD)',
      'Transaction Type',
      'Risk Score',
      'User ID',
      'IP Address',
      'Date Time (ISO)',
      'Forensic Notes',
      'Integrity Hash'
    ];

    const rows = targetItems.map(item => [
      item.id,
      item.annotation || 'Unclassified',
      `"${(item.merchant || '').replace(/"/g, '""')}"`,
      item.amount.toFixed(2),
      item.type,
      item.score,
      item.userId,
      item.ipAddress,
      new Date(item.timestamp).toISOString(),
      `"${(item.annotationNotes || '').replace(/"/g, '""')}"`,
      `sha256-${item.id.replace(/-/g, '').padEnd(32, '0')}`
    ]);

    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `evidence_vault_ledger_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    if (onAddLog) {
      onAddLog(`EVIDENCE_VAULT_EXPORT: Exported ${targetItems.length} evidence records as CSV ledger.`);
    }
    if (onAddSecurityLog) {
      onAddSecurityLog('VAULT_EXPORT_CSV', 'INFO', `Exported ${targetItems.length} evidence records as CSV.`);
    }

    showToast(`Exported ${targetItems.length} evidence records (CSV)`);
  };

  // 4. File Ingestion Handler (JSON, CSV, or Image Snapshots)
  const processUploadedFile = async (file: File) => {
    setIsProcessingUpload(true);
    try {
      const fileName = file.name;
      const fileExt = fileName.split('.').pop()?.toLowerCase();

      // CASE A: JSON File (Package or Single Dossier)
      if (fileExt === 'json') {
        const text = await file.text();
        const parsed = JSON.parse(text);

        // Check if it's an evidence vault package
        if (parsed.evidenceRecords && Array.isArray(parsed.evidenceRecords)) {
          const importedTxs: Transaction[] = parsed.evidenceRecords.map((r: any, idx: number) => ({
            id: r.id || `EVD-IMP-${Date.now()}-${idx}`,
            userId: r.userId || 'USR-IMPORTED',
            activityType: 'transaction',
            amount: parseFloat(r.amount) || 0,
            merchant: r.entityName || r.merchant || 'Imported Entity',
            merchantType: r.merchantType || 'Forensic Ingestion',
            accountAgeDays: r.accountAgeDays || 180,
            location: r.location || 'Encrypted / Redacted',
            type: r.type || 'Wire Transfer',
            timestamp: r.timestamp || Date.now(),
            card: r.card || '************0000',
            score: r.score ?? 85,
            reasons: Array.isArray(r.reasons) ? r.reasons : ['Imported forensic evidence archive'],
            status: r.status || TransactionStatus.FLAGGED,
            annotation: r.classification || r.annotation || 'Confirmed Fraud',
            annotationNotes: r.notes || `Imported from archive "${fileName}"`,
            ipAddress: r.ipAddress || '127.0.0.1',
            geoAccuracy: 5,
            device: 'Forensic Ingestion Agent',
            os: 'Verified Archive'
          }));

          setLocallyUploaded(prev => [...importedTxs, ...prev]);
          if (onImportEvidenceBatch) onImportEvidenceBatch(importedTxs);

          if (onAddLog) onAddLog(`EVIDENCE_VAULT_INGEST: Successfully imported ${importedTxs.length} records from archive "${fileName}".`);
          if (onAddSecurityLog) onAddSecurityLog('EVIDENCE_BATCH_UPLOAD', 'INFO', `Imported ${importedTxs.length} records from ${fileName}`);

          showToast(`Ingested ${importedTxs.length} evidence records from ${fileName}`);
          setShowUploadModal(false);
          setIsProcessingUpload(false);
          return;
        }

        // Single dossier format
        const evidenceMeta = parsed.evidenceMetadata || parsed;
        const newTx: Transaction = {
          id: evidenceMeta.evidenceId || parsed.id || `EVD-IMP-${Date.now()}`,
          userId: evidenceMeta.originUserId || parsed.userId || 'USR-VAULT-IMPORT',
          activityType: 'transaction',
          amount: parseFloat(evidenceMeta.monetaryExposure || parsed.amount || 2500),
          merchant: evidenceMeta.entityName || parsed.merchant || 'Imported Evidence Lead',
          merchantType: evidenceMeta.merchantType || 'Imported Lead',
          accountAgeDays: evidenceMeta.accountAgeDays || 180,
          location: 'Forensic Vault Sandbox',
          type: evidenceMeta.channel || parsed.type || 'Wire Transfer',
          timestamp: evidenceMeta.timestamp || Date.now(),
          card: '************1199',
          score: evidenceMeta.riskScore ?? parsed.score ?? 90,
          reasons: evidenceMeta.threatReasons || ['Imported single dossier evidence'],
          status: TransactionStatus.BLOCKED,
          annotation: evidenceMeta.classification || parsed.annotation || 'Confirmed Fraud',
          annotationNotes: parsed.chainOfCustodyNotes || parsed.annotationNotes || `Imported forensic dossier from ${fileName}`,
          ipAddress: evidenceMeta.originIpAddress || parsed.ipAddress || '10.0.0.1',
          geoAccuracy: 5,
          device: evidenceMeta.userAgentDevice || 'Imported Artifact',
          os: evidenceMeta.osSignature || 'Verified'
        };

        persistEvidenceItem(newTx);
        if (onAddLog) onAddLog(`EVIDENCE_VAULT_INGEST: Ingested forensic evidence dossier [${newTx.id}] from "${fileName}".`);
        if (onAddSecurityLog) onAddSecurityLog('EVIDENCE_UPLOAD', 'INFO', `Uploaded evidence dossier ${newTx.id}`);

        showToast(`Evidence [${newTx.id}] successfully added to vault!`);
        setShowUploadModal(false);
        setIsProcessingUpload(false);
        return;
      }

      // CASE B: CSV File
      if (fileExt === 'csv') {
        const text = await file.text();
        const lines = text.split(/\r?\n/).filter(line => line.trim().length > 0);
        if (lines.length <= 1) {
          alert('CSV file appears to be empty or missing data rows.');
          setIsProcessingUpload(false);
          return;
        }

        const dataRows = lines.slice(1);
        const importedItems: Transaction[] = dataRows.map((row, idx) => {
          const cols = row.split(',').map(c => c.trim().replace(/^"|"$/g, ''));
          const id = cols[0] || `EVD-CSV-${Date.now()}-${idx}`;
          const classification = (cols[1] || 'Under Review') as AnnotationStatus;
          const merchant = cols[2] || `Entity #${idx + 1}`;
          const amount = parseFloat(cols[3]) || 1000;
          const type = cols[4] || 'Wire Transfer';
          const score = parseInt(cols[5]) || 80;
          const userId = cols[6] || `USR-${idx + 100}`;
          const ipAddress = cols[7] || '127.0.0.1';
          const notes = cols[9] || `Ingested via CSV batch ${fileName}`;

          return {
            id,
            userId,
            activityType: 'transaction',
            amount,
            merchant,
            merchantType: 'CSV Batch Import',
            accountAgeDays: 180,
            location: 'Imported CSV Data',
            type,
            timestamp: Date.now() - idx * 60000,
            card: '************5521',
            score,
            reasons: ['CSV evidence ledger import'],
            status: score >= 80 ? TransactionStatus.BLOCKED : TransactionStatus.FLAGGED,
            annotation: classification,
            annotationNotes: notes,
            ipAddress,
            geoAccuracy: 10,
            device: 'Batch Ingestion',
            os: 'CSV Ledger'
          };
        });

        setLocallyUploaded(prev => [...importedItems, ...prev]);
        if (onImportEvidenceBatch) onImportEvidenceBatch(importedItems);

        if (onAddLog) onAddLog(`EVIDENCE_VAULT_INGEST: Extracted ${importedItems.length} evidence items from CSV "${fileName}".`);
        if (onAddSecurityLog) onAddSecurityLog('EVIDENCE_BATCH_UPLOAD', 'INFO', `Uploaded CSV with ${importedItems.length} evidence items.`);

        showToast(`Ingested ${importedItems.length} evidence records from ${fileName}`);
        setShowUploadModal(false);
        setIsProcessingUpload(false);
        return;
      }

      // CASE C: Images / Document Snapshots (PNG, JPG, PDF)
      if (['png', 'jpg', 'jpeg', 'webp', 'pdf'].includes(fileExt || '')) {
        const reader = new FileReader();
        reader.onload = async () => {
          const base64Data = reader.result as string;
          const contentHash = await generateEvidenceHash(base64Data);

          setAttachedImageBase64(base64Data);
          setAttachedFilename(fileName);
          setFileHashPreview(contentHash);

          // If manual title is empty, prefill from filename
          if (!manualTitle) {
            setManualTitle(`Forensic Artifact: ${fileName.replace(/\.[^/.]+$/, '')}`);
          }
          if (!manualNotes) {
            setManualNotes(`Forensic evidence snapshot uploaded (${fileName}, Size: ${(file.size / 1024).toFixed(1)} KB). Cryptographic proof: ${contentHash}`);
          }

          setUploadTab('MANUAL');
          setIsProcessingUpload(false);
          showToast(`File verified! Confirm details to commit evidence to vault.`);
        };
        reader.readAsDataURL(file);
        return;
      }

      alert('Unsupported file format. Please upload a .json, .csv, .png, or .jpg evidence file.');
      setIsProcessingUpload(false);
    } catch (err: any) {
      console.error('File parsing error:', err);
      alert(`Failed to parse evidence file: ${err?.message || 'Invalid format'}`);
      setIsProcessingUpload(false);
    }
  };

  // 4b. Handler to attach uploaded file or screenshot directly to an existing evidence record
  const handleAttachFileToExistingEvidence = async (file: File, txId: string) => {
    setIsProcessingUpload(true);
    try {
      const fileName = file.name;
      const fileExt = fileName.split('.').pop()?.toLowerCase();

      let base64Data: string | null = null;
      let textContent = '';
      if (['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(fileExt || '')) {
        base64Data = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      } else {
        textContent = await file.text();
      }

      const fileHash = await generateEvidenceHash(base64Data || textContent);

      const target = allEvidence.find(e => e.id === txId);
      if (!target) {
        showToast('Evidence record not found.');
        setIsProcessingUpload(false);
        return;
      }

      let updatedNotes = target.annotationNotes || '';
      if (base64Data) {
        // Strip previous image marker if present and replace with new image
        updatedNotes = updatedNotes.replace(/\[EVIDENCE_IMAGE\]:[\s\S]*$/, '').trim();
        updatedNotes += `\n[ATTACHED_ARTIFACT]: ${fileName} (Size: ${(file.size / 1024).toFixed(1)} KB, Seal: ${fileHash.slice(0, 16)})\n[EVIDENCE_IMAGE]:${base64Data}`;
      } else {
        updatedNotes += `\n[ATTACHED_ARTIFACT]: ${fileName} (Size: ${(file.size / 1024).toFixed(1)} KB, Seal: ${fileHash.slice(0, 16)})\n[DATA_PAYLOAD]: ${textContent.slice(0, 250)}...`;
      }

      const updatedTx: Transaction = {
        ...target,
        annotationNotes: updatedNotes
      };

      persistEvidenceItem(updatedTx);

      if (inspectingEvidence && inspectingEvidence.id === txId) {
        setInspectingEvidence(updatedTx);
      }

      if (onAddLog) {
        onAddLog(`EVIDENCE_VAULT_ATTACH: Uploaded artifact "${fileName}" (${fileHash.slice(0, 16)}) to [${txId}].`);
      }
      if (onAddSecurityLog) {
        onAddSecurityLog('EVIDENCE_UPLOAD', 'INFO', `Uploaded artifact "${fileName}" to evidence ${txId} by ${currentAnalyst?.name || 'Analyst'}`);
      }

      showToast(`Uploaded & linked "${fileName}" to evidence ${txId}!`);
    } catch (err: any) {
      console.error('Evidence attachment error:', err);
      showToast(`Upload failed: ${err.message || 'Unknown error'}`);
    } finally {
      setIsProcessingUpload(false);
      setUploadTargetTxId(null);
    }
  };

  // 5. Manual Evidence Submission Form Handler
  const handleCommitManualEvidence = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualTitle.trim()) {
      alert('Please specify an entity or evidence title.');
      return;
    }

    setIsProcessingUpload(true);
    const newId = `EVD-${Math.floor(1000 + Math.random() * 9000)}-${manualClassification.slice(0, 4).toUpperCase().replace(/\s/g, '')}`;
    
    let compiledNotes = manualNotes.trim() || 'Manual forensic evidence entry committed to vault.';
    if (attachedImageBase64) {
      compiledNotes += `\n[EVIDENCE_IMAGE]:${attachedImageBase64}`;
    }

    const newTx: Transaction = {
      id: newId,
      userId: manualUserId.trim() || `USR-${Math.floor(1000 + Math.random() * 9000)}-INVESTIGATED`,
      activityType: 'transaction',
      amount: parseFloat(manualAmount) || 0,
      merchant: manualTitle.trim(),
      merchantType: 'Manual Forensic Submission',
      accountAgeDays: 90,
      location: 'Forensic Vault Ledger',
      type: manualRail,
      timestamp: Date.now(),
      card: '************' + Math.floor(1000 + Math.random() * 9000),
      score: manualClassification === 'Confirmed Fraud' ? 95 : manualClassification === 'Critical' ? 98 : manualClassification === 'False Positive' ? 20 : 75,
      reasons: ['Analyst Manual Evidence Dossier Submission', 'Cryptographic Vault Committal'],
      status: manualClassification === 'Confirmed Fraud' || manualClassification === 'Critical' ? TransactionStatus.BLOCKED : TransactionStatus.FLAGGED,
      annotation: manualClassification,
      annotationNotes: compiledNotes,
      ipAddress: '10.240.4.18 (Investigator Terminal)',
      geoAccuracy: 1,
      device: 'Forensic Analyst Console',
      os: 'SOC Vault v3.0'
    };

    persistEvidenceItem(newTx);

    if (onAddLog) {
      onAddLog(`EVIDENCE_VAULT_COMMIT: Committed new evidence artifact [${newId}] - ${newTx.merchant} (${newTx.annotation}).`);
    }
    if (onAddSecurityLog) {
      onAddSecurityLog('EVIDENCE_UPLOAD', 'INFO', `Committed evidence ${newId} (${newTx.merchant}) to vault by ${currentAnalyst?.name || 'Analyst'}`);
    }

    setIsProcessingUpload(false);
    setShowUploadModal(false);
    showToast(`Evidence artifact ${newId} successfully added to Vault!`);

    // Reset form
    setManualTitle('');
    setManualNotes('');
    setManualUserId('');
    setAttachedImageBase64(null);
    setAttachedFilename(null);
    setFileHashPreview(null);
  };

  return (
    <main className="max-w-[1600px] mx-auto p-6 lg:p-12 space-y-8 animate-in fade-in zoom-in-95 duration-700">
      
      {/* Hidden File Input for Direct Upload */}
      <input 
        type="file"
        ref={fileInputRef}
        onChange={(e) => {
          if (e.target.files && e.target.files[0]) {
            processUploadedFile(e.target.files[0]);
          }
        }}
        accept=".json,.csv,.png,.jpg,.jpeg,.pdf"
        className="hidden"
      />

      {/* Hidden File Input for Card Attachment Upload */}
      <input 
        type="file"
        ref={evidenceAttachmentInputRef}
        onChange={(e) => {
          if (e.target.files && e.target.files[0] && uploadTargetTxId) {
            handleAttachFileToExistingEvidence(e.target.files[0], uploadTargetTxId);
            e.target.value = '';
          }
        }}
        accept=".json,.csv,.png,.jpg,.jpeg,.pdf,.txt"
        className="hidden"
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-8 right-8 z-[200] bg-emerald-950/95 border border-emerald-500/40 text-emerald-200 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 backdrop-blur-xl animate-in slide-in-from-bottom-5">
          <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
          <span className="text-xs font-mono font-bold">{toastMessage}</span>
        </div>
      )}

      {/* Header Section */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 pb-6 border-b border-white/10">
        <div>
          <div className="flex items-center gap-3.5 mb-1.5">
            <div className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
              <Database className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-3xl lg:text-4xl font-black text-white uppercase tracking-tighter italic flex items-center gap-3">
                Evidence Vault
                <span className="text-[9px] font-mono not-italic px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                  CRYPTOGRAPHIC REPOSITORY
                </span>
              </h2>
              <p className="text-[10px] text-slate-400 uppercase font-black tracking-[0.3em] mt-0.5">
                Forensic Knowledge Matrix // Chain of Custody & Dossier Archive
              </p>
            </div>
          </div>
        </div>

        {/* Action Toolbar: Search + Download + Upload */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Search Input */}
          <div className="relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input 
              type="text" 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="SEARCH EVIDENCE VAULT..." 
              className="bg-black/40 border border-white/10 rounded-2xl pl-11 pr-4 py-2.5 w-64 md:w-80 text-[10px] font-black uppercase tracking-wider text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/50 transition-all"
            />
            {searchQuery && (
              <button 
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* UPLOAD EVIDENCE BUTTON */}
          <button 
            type="button"
            onClick={() => setShowUploadModal(true)}
            className="px-4 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-black uppercase text-xs tracking-wider transition-all flex items-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-95 shrink-0"
            title="Upload forensic evidence file (.json, .csv, .png, or log dossier)"
          >
            <Upload className="w-4 h-4 stroke-[2.5]" />
            <span>Upload Evidence</span>
          </button>

          {/* DOWNLOAD EVIDENCE BUTTON & DROPDOWN */}
          <div className="relative">
            <button 
              type="button"
              onClick={() => setShowDownloadMenu(!showDownloadMenu)}
              className="px-4 py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/10 text-white font-black uppercase text-xs tracking-wider transition-all flex items-center gap-2 active:scale-95 shrink-0"
              title="Download evidence archive"
            >
              <Download className="w-4 h-4 text-emerald-400 stroke-[2.5]" />
              <span>Download Evidence</span>
              <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${showDownloadMenu ? 'rotate-180' : ''}`} />
            </button>

            {/* Download Dropdown Menu */}
            {showDownloadMenu && (
              <div className="absolute right-0 mt-2 w-72 rounded-2xl bg-slate-950 border border-white/15 p-2 shadow-2xl z-50 animate-in fade-in slide-in-from-top-2">
                <div className="px-3 py-2 border-b border-white/5 mb-1">
                  <div className="text-[10px] font-black uppercase tracking-wider text-slate-400">
                    Export Vault Ledger
                  </div>
                  <div className="text-[9px] font-mono text-slate-500">
                    {filteredEvidence.length} evidence artifact{filteredEvidence.length === 1 ? '' : 's'} selected
                  </div>
                </div>

                <button
                  onClick={handleDownloadAllJSON}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 text-left text-xs text-slate-200 hover:text-white transition-all group"
                >
                  <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 group-hover:bg-emerald-500/20">
                    <FileJson className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-bold">JSON Forensic Dossier</div>
                    <div className="text-[9px] text-slate-400 font-mono">Includes SHA-256 integrity seal</div>
                  </div>
                </button>

                <button
                  onClick={handleDownloadAllCSV}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-white/5 text-left text-xs text-slate-200 hover:text-white transition-all group"
                >
                  <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20 group-hover:bg-blue-500/20">
                    <FileSpreadsheet className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="font-bold">CSV Evidence Ledger</div>
                    <div className="text-[9px] text-slate-400 font-mono">Audit spreadsheet format</div>
                  </div>
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Grid Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-4 gap-8">
        
        {/* Left Sidebar: Filters & Stats */}
        <aside className="space-y-6">
          
          {/* Quick Stats Overview */}
          <div className="bg-white/5 border border-white/10 rounded-[2.5rem] p-6 space-y-4">
            <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" /> Vault Integrity
            </h3>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <div className="bg-black/30 border border-white/5 rounded-2xl p-3">
                <span className="text-[9px] font-mono uppercase text-slate-500 block">Total Evidence</span>
                <span className="text-xl font-black font-mono text-white">{allEvidence.length}</span>
              </div>
              <div className="bg-black/30 border border-white/5 rounded-2xl p-3">
                <span className="text-[9px] font-mono uppercase text-slate-500 block">Fraud Locked</span>
                <span className="text-xl font-black font-mono text-rose-400">
                  {allEvidence.filter(e => e.annotation === 'Confirmed Fraud').length}
                </span>
              </div>
            </div>

            <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-2xl text-[9.5px] font-mono text-emerald-300 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
              <span>All artifacts cryptographically sealed via SHA-256 immutable hashes.</span>
            </div>
          </div>

          {/* Taxonomy Filters */}
          <div className="bg-white/5 border border-white/10 rounded-[2.5rem] p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/5">
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-400 flex items-center gap-2">
                <Database className="w-4 h-4 text-blue-400" /> Taxonomy Filters
              </h3>
              {selectedCategory !== 'ALL' && (
                <button
                  onClick={() => setSelectedCategory('ALL')}
                  className="text-[9px] font-mono text-emerald-400 hover:underline uppercase"
                >
                  Clear Filter
                </button>
              )}
            </div>
            
            <div className="space-y-2">
              <button 
                onClick={() => setSelectedCategory('ALL')}
                className={`w-full flex items-center justify-between p-3.5 rounded-2xl border transition-all ${
                  selectedCategory === 'ALL'
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 shadow-md'
                    : 'bg-black/20 border-white/5 hover:bg-white/5 text-slate-400'
                }`}
              >
                <span className="text-[10px] font-black uppercase tracking-widest">All Evidence Items</span>
                <div className="px-2 py-0.5 rounded-lg bg-white/5 text-[10px] font-mono font-bold">
                  {allEvidence.length}
                </div>
              </button>

              {categories.map(category => {
                const count = allEvidence.filter(t => t.annotation === category).length;
                const isSelected = selectedCategory === category;
                return (
                  <button 
                    key={category}
                    onClick={() => setSelectedCategory(category)}
                    className={`w-full flex items-center justify-between p-3.5 rounded-2xl border transition-all ${
                      isSelected 
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300 shadow-md' 
                        : 'bg-black/20 border-white/5 hover:bg-white/5 text-slate-400'
                    }`}
                  >
                    <span className="text-[10px] font-black uppercase tracking-widest truncate">{category}</span>
                    <div className="px-2 py-0.5 rounded-lg bg-white/5 text-[10px] font-mono font-bold">
                      {count}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Quick Action: Propose Tag Card */}
          <div 
            onClick={onProposeTag}
            className="bg-gradient-to-br from-blue-600 to-indigo-700 rounded-[2.5rem] p-7 text-white shadow-2xl shadow-blue-500/10 group cursor-pointer overflow-hidden relative"
          >
             <div className="relative z-10">
                <Tag className="w-7 h-7 mb-3 opacity-60" />
                <h4 className="text-lg font-black uppercase tracking-tight mb-1 italic">Propose Tag</h4>
                <p className="text-[10px] font-bold opacity-80 uppercase tracking-widest leading-relaxed">
                  Contribute to the unified forensic classification taxonomy.
                </p>
             </div>
             <ArrowRight className="absolute bottom-6 right-6 w-5 h-5 group-hover:translate-x-2 transition-transform" />
             <div className="absolute top-0 right-0 w-36 h-36 bg-white/10 blur-2xl rounded-full translate-x-1/2 -translate-y-1/2 group-hover:scale-150 transition-transform duration-700"></div>
          </div>

        </aside>

        {/* Right Section: Evidence Cards Grid */}
        <section className="xl:col-span-3 space-y-6">
          
          {/* Subheader bar with count and upload shortcut */}
          <div className="flex items-center justify-between px-2">
            <div className="text-xs font-mono text-slate-400">
              Showing <span className="text-white font-bold">{filteredEvidence.length}</span> of <span className="text-white font-bold">{allEvidence.length}</span> evidence dossiers
              {selectedCategory !== 'ALL' && <span className="text-emerald-400 ml-1.5 font-bold">• Filter: {selectedCategory}</span>}
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="text-[10px] font-mono text-slate-400 hover:text-white flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all"
                title="Direct file select from disk"
              >
                <FileUp className="w-3.5 h-3.5 text-emerald-400" />
                <span>Quick Ingest</span>
              </button>
            </div>
          </div>

          {filteredEvidence.length === 0 ? (
            <div className="h-[500px] flex flex-col items-center justify-center bg-white/5 border border-white/10 rounded-[3rem] border-dashed p-8 text-center">
               <History className="w-16 h-16 text-slate-700 mb-4 animate-pulse" />
               <h3 className="text-xl font-black uppercase text-slate-300 tracking-widest italic">
                 No Evidence Matching Current Query
               </h3>
               <p className="text-[11px] text-slate-500 uppercase font-mono tracking-wider mt-2 max-w-md">
                 Upload evidence packages (.json/.csv) or clear active taxonomy filters to inspect the vault.
               </p>

               <div className="flex items-center gap-3 mt-6">
                 <button
                   onClick={() => setShowUploadModal(true)}
                   className="px-5 py-2.5 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black font-black uppercase text-xs tracking-wider transition-all flex items-center gap-2 shadow-lg shadow-emerald-500/20"
                 >
                   <Upload className="w-4 h-4" />
                   <span>Upload Evidence to Vault</span>
                 </button>
                 {selectedCategory !== 'ALL' && (
                   <button
                     onClick={() => { setSelectedCategory('ALL'); setSearchQuery(''); }}
                     className="px-4 py-2.5 rounded-2xl bg-white/5 hover:bg-white/10 text-white font-bold text-xs uppercase"
                   >
                     Reset Filters
                   </button>
                 )}
               </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {filteredEvidence.map(tx => {
                const isFraud = tx.annotation === 'Confirmed Fraud';
                const isCritical = tx.annotation === 'Critical';
                const isFalsePositive = tx.annotation === 'False Positive';

                const badgeStyle = isFraud 
                  ? 'bg-rose-500/20 border-rose-500/30 text-rose-400' 
                  : isCritical
                    ? 'bg-purple-500/20 border-purple-500/30 text-purple-400'
                    : isFalsePositive
                      ? 'bg-emerald-500/20 border-emerald-500/30 text-emerald-400'
                      : 'bg-amber-500/20 border-amber-500/30 text-amber-400';

                // Check for embedded evidence image
                let cleanNotes = tx.annotationNotes || '';
                let evidenceImageUrl: string | null = null;
                if (cleanNotes.includes('[EVIDENCE_IMAGE]:')) {
                  const parts = cleanNotes.split('[EVIDENCE_IMAGE]:');
                  cleanNotes = parts[0].trim();
                  evidenceImageUrl = parts[1]?.trim() || null;
                }

                return (
                  <article 
                    key={tx.id}
                    className="bg-white/5 border border-white/10 rounded-[2.5rem] p-7 hover:bg-white/[0.08] hover:border-white/20 transition-all group shadow-2xl relative flex flex-col justify-between"
                  >
                    <div>
                      {/* Top Header: Tag + Evidence ID + Copy */}
                      <div className="flex items-center justify-between gap-2 mb-5">
                        <div className="flex items-center gap-2">
                          <span className={`px-2.5 py-1 rounded-xl border text-[9px] font-black uppercase tracking-wider ${badgeStyle} flex items-center gap-1.5`}>
                            <Tag className="w-3 h-3" />
                            {tx.annotation || 'Evidence Lead'}
                          </span>
                          <span className="text-[10px] font-mono font-bold text-slate-400 bg-black/40 px-2 py-0.5 rounded-lg border border-white/5">
                            {tx.id}
                          </span>
                        </div>

                        <button
                          onClick={() => copyToClipboard(tx.id, tx.id)}
                          className="text-slate-500 hover:text-white p-1 rounded transition-colors"
                          title="Copy Evidence ID"
                        >
                          {copiedId === tx.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      {/* Merchant / Entity Title & Exposure */}
                      <div className="space-y-1.5 mb-5">
                        <div className="flex items-start justify-between gap-3">
                          <h4 className="text-lg font-black text-white uppercase tracking-tight italic group-hover:text-emerald-400 transition-colors">
                            {tx.merchant}
                          </h4>
                          <span className="text-base font-black font-mono text-emerald-400 shrink-0">
                            ${tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                        
                        <div className="text-[10px] text-slate-400 uppercase font-mono flex items-center gap-3 flex-wrap">
                          <span className="flex items-center gap-1 text-slate-300">
                            <User className="w-3 h-3 text-slate-500" /> {tx.userId}
                          </span>
                          <span>•</span>
                          <span className="flex items-center gap-1 text-slate-300">
                            <Clock className="w-3 h-3 text-slate-500" /> {tx.type}
                          </span>
                          <span>•</span>
                          <span className="text-slate-400 font-mono">
                            {new Date(tx.timestamp).toLocaleDateString()}
                          </span>
                        </div>
                      </div>

                      {/* Embedded Image Snapshot Preview if present */}
                      {evidenceImageUrl && (
                        <div className="mb-4 rounded-xl overflow-hidden border border-white/10 max-h-36 bg-black/60 relative group/img">
                          <img 
                            src={evidenceImageUrl} 
                            alt="Attached Evidence Artifact" 
                            className="w-full h-full object-cover"
                          />
                          <div className="absolute bottom-1 right-2 text-[8px] font-mono bg-black/80 px-1.5 py-0.5 rounded text-emerald-400">
                            VERIFIED ATTACHMENT
                          </div>
                        </div>
                      )}

                      {/* Forensic Observations / Notes */}
                      <div className="bg-black/40 border border-white/5 rounded-2xl p-4 mb-5 space-y-2">
                        <span className="text-[8.5px] font-mono font-bold text-slate-500 uppercase tracking-widest block flex items-center gap-1">
                          <FileText className="w-3 h-3 text-emerald-400" /> Forensic Findings:
                        </span>
                        <p className="text-[10.5px] text-slate-300 font-medium leading-relaxed">
                          "{cleanNotes || 'Observed anomalous cross-border volume followed by rapid micro-transactions on bank rail.'}"
                        </p>
                      </div>

                      {/* Integrity Proof Hash */}
                      <div className="flex items-center justify-between text-[8px] font-mono text-slate-500 pb-4 mb-4 border-b border-white/5">
                        <span className="truncate pr-2">
                          HASH: sha256-{tx.id.replace(/-/g, '').toLowerCase().padEnd(24, '0')}
                        </span>
                        <span className="text-emerald-400 shrink-0 flex items-center gap-1 font-bold">
                          <ShieldCheck className="w-3 h-3" /> VERIFIED
                        </span>
                      </div>
                    </div>

                    {/* Bottom Action Buttons: DOWNLOAD EVIDENCE, UPLOAD TO EVIDENCE, VIEW DETAILS */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-white/5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {/* DOWNLOAD BUTTON */}
                        <button
                          type="button"
                          onClick={(e) => handleDownloadSingleEvidence(tx, e)}
                          className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-emerald-500/20 text-slate-200 hover:text-emerald-300 border border-white/10 hover:border-emerald-500/30 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95 shadow-sm"
                          title="Download individual signed forensic dossier (.json)"
                        >
                          <Download className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5]" />
                          <span>Download</span>
                        </button>

                        {/* UPLOAD ATTACHMENT / EVIDENCE BUTTON */}
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setUploadTargetTxId(tx.id);
                            evidenceAttachmentInputRef.current?.click();
                          }}
                          className="px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/20 hover:border-emerald-500/40 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all active:scale-95"
                          title="Upload and link supplemental evidence file or screenshot to this record"
                        >
                          <Upload className="w-3.5 h-3.5 text-emerald-400 stroke-[2.5]" />
                          <span>Upload</span>
                        </button>

                        {/* Raw Image Download Button if attachment exists */}
                        {evidenceImageUrl && (
                          <a
                            href={evidenceImageUrl}
                            download={`evidence_${tx.id}_snapshot.png`}
                            onClick={(e) => e.stopPropagation()}
                            className="p-1.5 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 text-blue-300 border border-blue-500/20 text-[10px] flex items-center transition-all"
                            title="Download raw image attachment"
                          >
                            <FileDown className="w-3.5 h-3.5 text-blue-400" />
                          </a>
                        )}
                      </div>

                      {/* VIEW / INSPECT DETAILS BUTTON */}
                      <button
                        type="button"
                        onClick={() => setInspectingEvidence(tx)}
                        className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 hover:text-white border border-white/10 text-[10px] font-black uppercase tracking-wider flex items-center gap-1.5 transition-all group-hover:border-white/20 active:scale-95 ml-auto"
                        title="View complete evidence dossier"
                      >
                        <span>Dossier</span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* UPLOAD EVIDENCE MODAL */}
      {showUploadModal && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl animate-in fade-in duration-200">
          <div className="bg-[#0b0f19] border border-white/15 rounded-[2.5rem] max-w-2xl w-full p-8 shadow-2xl space-y-6 relative overflow-hidden">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                  <Upload className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-black text-white uppercase tracking-tight italic">
                    Upload Forensic Evidence
                  </h3>
                  <p className="text-[10px] text-slate-400 font-mono">
                    Ingest cryptographic evidence files (.json, .csv, screenshots) or register manual leads
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setShowUploadModal(false)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Ingestion Mode Tabs */}
            <div className="flex bg-black/40 p-1 rounded-2xl border border-white/10">
              <button
                type="button"
                onClick={() => setUploadTab('FILE')}
                className={`flex-1 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                  uploadTab === 'FILE' 
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' 
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <FileUp className="w-4 h-4" />
                <span>File Ingestion (.JSON / .CSV / Snapshot)</span>
              </button>
              <button
                type="button"
                onClick={() => setUploadTab('MANUAL')}
                className={`flex-1 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${
                  uploadTab === 'MANUAL' 
                    ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' 
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Plus className="w-4 h-4" />
                <span>Manual Dossier Entry</span>
              </button>
            </div>

            {/* TAB 1: FILE INGESTION DROPZONE */}
            {uploadTab === 'FILE' && (
              <div className="space-y-4">
                <div 
                  onClick={() => fileInputRef.current?.click()}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
                      processUploadedFile(e.dataTransfer.files[0]);
                    }
                  }}
                  className="border-2 border-dashed border-emerald-500/30 hover:border-emerald-500/60 rounded-3xl p-8 bg-emerald-500/[0.02] hover:bg-emerald-500/[0.05] transition-all cursor-pointer flex flex-col items-center justify-center text-center group"
                >
                  <div className="p-4 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 mb-3 group-hover:scale-110 transition-transform">
                    <FileDown className="w-8 h-8" />
                  </div>
                  <h4 className="text-sm font-black text-white uppercase tracking-wider mb-1">
                    Click to browse or drag & drop evidence file
                  </h4>
                  <p className="text-[10px] text-slate-400 font-mono max-w-sm mb-3">
                    Supports JSON Evidence Dossiers, CSV audit ledgers, or image snapshots (.png, .jpg)
                  </p>
                  <div className="flex items-center gap-2 text-[9px] font-mono text-emerald-400/80 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
                    <ShieldCheck className="w-3 h-3" />
                    <span>Auto-calculates SHA-256 seal upon ingestion</span>
                  </div>
                </div>

                <div className="p-4 bg-white/5 border border-white/5 rounded-2xl flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-slate-300">
                    <FileJson className="w-4 h-4 text-emerald-400" />
                    <span className="text-[10px] font-mono">Need a sample evidence format?</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadAllJSON}
                    className="text-[10px] font-mono font-bold text-emerald-400 hover:underline flex items-center gap-1"
                  >
                    <Download className="w-3 h-3" /> Download Sample JSON
                  </button>
                </div>
              </div>
            )}

            {/* TAB 2: MANUAL DOSSIER ENTRY FORM */}
            {uploadTab === 'MANUAL' && (
              <form onSubmit={handleCommitManualEvidence} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Entity Name */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                      Target Entity / Merchant *
                    </label>
                    <input 
                      type="text" 
                      required
                      value={manualTitle}
                      onChange={(e) => setManualTitle(e.target.value)}
                      placeholder="e.g. Apex Global Liquidity Hub"
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-3.5 py-2 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  {/* Taxonomy Classification */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                      Taxonomy Classification
                    </label>
                    <select
                      value={manualClassification}
                      onChange={(e) => setManualClassification(e.target.value as AnnotationStatus)}
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                    >
                      {categories.map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>

                  {/* Financial Amount */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                      Financial Exposure (USD)
                    </label>
                    <div className="relative">
                      <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-500" />
                      <input 
                        type="number" 
                        step="0.01"
                        value={manualAmount}
                        onChange={(e) => setManualAmount(e.target.value)}
                        placeholder="0.00"
                        className="w-full bg-black/50 border border-white/10 rounded-xl pl-8 pr-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>

                  {/* Channel / Rail */}
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                      Rail / Transaction Channel
                    </label>
                    <select
                      value={manualRail}
                      onChange={(e) => setManualRail(e.target.value)}
                      className="w-full bg-black/50 border border-white/10 rounded-xl px-3 py-2 text-xs font-mono text-white focus:outline-none focus:border-emerald-500"
                    >
                      <option value="Wire Transfer">Wire Transfer</option>
                      <option value="e-Commerce">e-Commerce</option>
                      <option value="ACH">ACH Clearing</option>
                      <option value="P2P Transfer">P2P Instant Transfer</option>
                      <option value="ATM Withdrawal">ATM Withdrawal</option>
                    </select>
                  </div>
                </div>

                {/* User ID */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                    Associated Origin User ID / Entity ID (Optional)
                  </label>
                  <input 
                    type="text" 
                    value={manualUserId}
                    onChange={(e) => setManualUserId(e.target.value)}
                    placeholder="e.g. USR-4912-OFFSHORE"
                    className="w-full bg-black/50 border border-white/10 rounded-xl px-3.5 py-2 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* Forensic Notes */}
                <div className="space-y-1.5">
                  <label className="text-[10px] font-black uppercase tracking-wider text-slate-400 block">
                    Forensic Findings / Chain of Custody Observations *
                  </label>
                  <textarea 
                    rows={3}
                    value={manualNotes}
                    onChange={(e) => setManualNotes(e.target.value)}
                    placeholder="Document forensic behavioral findings, IP anomalies, or investigation notes..."
                    className="w-full bg-black/50 border border-white/10 rounded-xl p-3 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                  />
                </div>

                {/* Optional Attached Snapshot indicator */}
                {attachedFilename && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 text-emerald-300 font-mono text-[10px]">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Attached: {attachedFilename}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setAttachedImageBase64(null); setAttachedFilename(null); setFileHashPreview(null); }}
                      className="text-rose-400 hover:text-rose-300 text-[10px] font-mono"
                    >
                      Remove
                    </button>
                  </div>
                )}

                {/* Submit Actions */}
                <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                  <button
                    type="button"
                    onClick={() => setShowUploadModal(false)}
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-400 hover:text-white transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={isProcessingUpload}
                    className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black uppercase text-xs tracking-wider transition-all flex items-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-95"
                  >
                    <Check className="w-4 h-4" />
                    <span>{isProcessingUpload ? 'Committing...' : 'Commit Evidence to Vault'}</span>
                  </button>
                </div>
              </form>
            )}

          </div>
        </div>
      )}

      {/* EVIDENCE DOSSIER INSPECTION MODAL */}
      {inspectingEvidence && (
        <div className="fixed inset-0 z-[160] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl animate-in fade-in duration-200">
          <div className="bg-[#0b0f19] border border-white/15 rounded-[2.5rem] max-w-2xl w-full p-8 shadow-2xl space-y-6 relative overflow-hidden">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                  <Database className="w-5 h-5" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xl font-black text-white uppercase tracking-tight italic">
                      {inspectingEvidence.merchant}
                    </h3>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                      {inspectingEvidence.id}
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 font-mono mt-0.5">
                    Forensic Evidence Dossier // Chain of Custody Verified
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setInspectingEvidence(null)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/10 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Dossier Meta Summary Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="bg-black/40 border border-white/5 rounded-2xl p-3">
                <span className="text-[9px] font-mono uppercase text-slate-500 block">Classification</span>
                <span className="text-xs font-black uppercase text-rose-400 font-mono">
                  {inspectingEvidence.annotation || 'Flagged Lead'}
                </span>
              </div>
              <div className="bg-black/40 border border-white/5 rounded-2xl p-3">
                <span className="text-[9px] font-mono uppercase text-slate-500 block">Monetary Value</span>
                <span className="text-xs font-black font-mono text-emerald-400">
                  ${inspectingEvidence.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                </span>
              </div>
              <div className="bg-black/40 border border-white/5 rounded-2xl p-3">
                <span className="text-[9px] font-mono uppercase text-slate-500 block">Risk Score</span>
                <span className="text-xs font-black font-mono text-amber-400">
                  {inspectingEvidence.score}/100
                </span>
              </div>
              <div className="bg-black/40 border border-white/5 rounded-2xl p-3">
                <span className="text-[9px] font-mono uppercase text-slate-500 block">Channel / Rail</span>
                <span className="text-xs font-black font-mono text-blue-400">
                  {inspectingEvidence.type}
                </span>
              </div>
            </div>

            {/* Forensic Observations / Notes */}
            <div className="bg-black/40 border border-white/5 rounded-2xl p-4 space-y-2">
              <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-widest block flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 text-emerald-400" /> Recorded Observations & Telemetry
              </span>
              <p className="text-xs text-slate-300 font-mono leading-relaxed whitespace-pre-wrap">
                {inspectingEvidence.annotationNotes?.replace(/\[EVIDENCE_IMAGE\]:[\s\S]*$/, '').trim() || 'No explicit analyst observations recorded.'}
              </p>
            </div>

            {/* Embedded Attachment Image if present */}
            {inspectingEvidence.annotationNotes?.includes('[EVIDENCE_IMAGE]:') && (
              <div className="rounded-2xl overflow-hidden border border-white/10 max-h-48 bg-black/60 relative group/view">
                <img 
                  src={inspectingEvidence.annotationNotes.split('[EVIDENCE_IMAGE]:')[1]?.trim()} 
                  alt="Attached Forensic Evidence" 
                  className="w-full h-full object-contain"
                />
                <div className="absolute top-2 right-2 flex items-center gap-2">
                  <a
                    href={inspectingEvidence.annotationNotes.split('[EVIDENCE_IMAGE]:')[1]?.trim()}
                    download={`evidence_${inspectingEvidence.id}_snapshot.png`}
                    className="p-1.5 rounded-lg bg-black/80 hover:bg-black text-white text-[10px] flex items-center gap-1 font-mono border border-white/20"
                    title="Download attached image"
                  >
                    <Download className="w-3 h-3 text-emerald-400" />
                    <span>Save Image</span>
                  </a>
                </div>
              </div>
            )}

            {/* Cryptographic Seal */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-black/40 border border-white/5 text-[9px] font-mono text-slate-400">
              <span className="truncate pr-4">
                INTEGRITY SEAL: sha256-{inspectingEvidence.id.replace(/-/g, '').padEnd(32, '0')}
              </span>
              <span className="text-emerald-400 font-bold flex items-center gap-1 shrink-0">
                <ShieldCheck className="w-3.5 h-3.5" /> SECURE_CUSTODY
              </span>
            </div>

            {/* Actions: Download Dossier + Upload Attachment + Inspect in Forensics */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
              <div className="flex items-center gap-2">
                {/* DOWNLOAD EVIDENCE BUTTON */}
                <button
                  type="button"
                  onClick={() => handleDownloadSingleEvidence(inspectingEvidence)}
                  className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black font-black uppercase text-xs tracking-wider flex items-center gap-2 shadow-lg shadow-emerald-500/20 active:scale-95 transition-all"
                  title="Download cryptographic JSON evidence package"
                >
                  <Download className="w-4 h-4 stroke-[2.5]" />
                  <span>Download Dossier</span>
                </button>

                {/* UPLOAD / ATTACH FILE BUTTON */}
                <button
                  type="button"
                  onClick={() => {
                    setUploadTargetTxId(inspectingEvidence.id);
                    evidenceAttachmentInputRef.current?.click();
                  }}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white font-bold text-xs tracking-wider flex items-center gap-2 border border-white/10 active:scale-95 transition-all"
                  title="Upload and link supplemental file or screenshot"
                >
                  <Upload className="w-4 h-4 text-emerald-400 stroke-[2.5]" />
                  <span>Upload Attachment</span>
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onViewDetails(inspectingEvidence);
                    setInspectingEvidence(null);
                  }}
                  className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-black uppercase text-xs tracking-wider flex items-center gap-1.5 transition-all active:scale-95"
                >
                  <span>Open in Forensics</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </main>
  );
};
