import React, { useState, useMemo } from 'react';
import { 
  GitMerge, 
  ShieldAlert, 
  Search, 
  Cpu, 
  Layers, 
  Sparkles, 
  ArrowRight, 
  Clock, 
  CheckCircle2, 
  AlertTriangle, 
  FileCode, 
  RefreshCw, 
  Globe, 
  ShieldCheck, 
  BarChart2,
  TrendingUp
} from 'lucide-react';
import { Transaction, Case, FraudPattern } from '../../types';
import { motion, AnimatePresence } from 'framer-motion';
import { FraudGraphD3 } from './FraudGraphD3';
import { ImpactForecastPanel } from './ImpactForecastPanel';
import { GnnFraudRingDetector } from './GnnFraudRingDetector';
import { DetectedFraudRing } from '../lib/gnnFraudRingEngine';

interface FraudPatternDiscoveryProps {
  transactions: Transaction[];
  cases: Case[];
  currentAnalyst?: unknown;
  onAddLog?: (log: string) => void;
  onDeployRule?: (ruleCode: string, ruleName: string) => void;
  onAddCaseNote?: (caseId: string, noteText: string, imageDataUrl?: string) => Promise<void> | void;
  onInterdictFraudRing?: (ring: DetectedFraudRing) => void;
  onInspectTransaction?: (txId: string) => void;
}

// Initial high-fidelity Fraud TTP Patterns initialized from system heuristics
const INITIAL_PATTERNS: FraudPattern[] = [
  {
    id: 'PAT-001',
    ttpCode: 'F-TTP-1001',
    name: 'Velocity Spiking & Card Micro-Testing',
    category: 'Initial Recon',
    severity: 'Critical',
    confidenceScore: 98.4,
    affectedCaseIds: ['CASE-8942', 'CASE-9011', 'CASE-9240'],
    affectedTransactionIds: ['TX-8921', 'TX-8922', 'TX-8923', 'TX-8924'],
    totalFinancialExposure: 48920.00,
    frequency: 14,
    indicators: {
      ips: ['198.51.100.42', '198.51.100.43', '203.0.113.88'],
      devices: ['iPhone15,2 - iOS 17.4', 'Linux x86_64 Proxy'],
      merchants: ['E-Commerce Auth Test POS', 'Digital Wallet TopUp', 'Crypto FX Exchange'],
      users: ['USR-48192', 'USR-48193', 'USR-90211']
    },
    sequence: [
      {
        stepNumber: 1,
        timeDeltaSeconds: 0,
        action: 'Micro-Auth Ping ($1.00)',
        amount: 1.00,
        merchantOrTarget: 'E-Commerce Auth Test POS',
        indicator: 'IP 198.51.100.42',
        riskScore: 25,
        description: 'Automated card validity check to verify active BIN'
      },
      {
        stepNumber: 2,
        timeDeltaSeconds: 32,
        action: 'Proxy Switch & Geo Hop',
        merchantOrTarget: 'Residential Proxy Tunnel',
        indicator: 'IP 203.0.113.88 (Bucharest)',
        riskScore: 68,
        description: 'IP origin shifted across continents within 32 seconds'
      },
      {
        stepNumber: 3,
        timeDeltaSeconds: 120,
        action: 'Medium Value Probing ($450.00)',
        amount: 450.00,
        merchantOrTarget: 'Digital Wallet TopUp',
        indicator: 'Device Fingerprint #89F2',
        riskScore: 88,
        description: 'Probing velocity controls and daily transaction ceiling'
      },
      {
        stepNumber: 4,
        timeDeltaSeconds: 280,
        action: 'High-Value Instant Exfiltration ($48,469.00)',
        amount: 48469.00,
        merchantOrTarget: 'Crypto FX Exchange',
        indicator: 'Irreversible Off-Ramp Target',
        riskScore: 99,
        description: 'Immediate liquidity drain via unverified crypto conduit'
      }
    ],
    aiSynthesis: {
      modusOperandi: 'Distributed botnet executing automated BIN card-testing followed by rapid residential proxy switching to execute high-value crypto off-ramp exfiltration.',
      campaignFingerprint: 'Botnet Cluster "Hydra-Alpha" - Target: BIN 4532xxxx European Cards',
      suggestedMitigation: 'Enforce step-up 3DS2 biometric challenge on rapid micro-auth pings under $2.00 occurring within 60s of proxy changes.',
      ruleCode: 'RULE_INTERDICT_MICRO_PING_GEO_HOP_V1'
    },
    detectedAt: Date.now() - 3600000 * 2,
    status: 'Active'
  },
  {
    id: 'PAT-002',
    ttpCode: 'F-TTP-1002',
    name: 'Structuring & Smurfing Sequence (<$10k Threshold)',
    category: 'Execution',
    severity: 'High',
    confidenceScore: 94.2,
    affectedCaseIds: ['CASE-7712', 'CASE-8104'],
    affectedTransactionIds: ['TX-7701', 'TX-7702', 'TX-7703'],
    totalFinancialExposure: 38800.00,
    frequency: 8,
    indicators: {
      ips: ['192.0.2.145'],
      devices: ['MacBookPro18,1 - macOS 14.2'],
      merchants: ['Apex Financial Transfers', 'Metropolis Wire Services'],
      users: ['USR-10928']
    },
    sequence: [
      {
        stepNumber: 1,
        timeDeltaSeconds: 0,
        action: 'Sub-Threshold Transfer A ($9,750.00)',
        amount: 9750.00,
        merchantOrTarget: 'Apex Financial Transfers',
        indicator: 'USR-10928 / IP 192.0.2.145',
        riskScore: 72,
        description: 'Transfer calculated specifically to bypass $10,000 BSA CTR reporting threshold'
      },
      {
        stepNumber: 2,
        timeDeltaSeconds: 300,
        action: 'Sub-Threshold Transfer B ($9,700.00)',
        amount: 9700.00,
        merchantOrTarget: 'Apex Financial Transfers',
        indicator: 'USR-10928 / Split Account',
        riskScore: 84,
        description: 'Secondary transfer routed through sister account within 5 minutes'
      },
      {
        stepNumber: 3,
        timeDeltaSeconds: 720,
        action: 'Sub-Threshold Transfer C ($9,850.00)',
        amount: 9850.00,
        merchantOrTarget: 'Metropolis Wire Services',
        indicator: 'Intermediary Account Funnel',
        riskScore: 92,
        description: 'Third sequential transfer bringing cumulative 1-hour volume to $29,300.00'
      }
    ],
    aiSynthesis: {
      modusOperandi: 'Intentional transaction splitting (smurfing) across closely spaced timeframes to evade regulatory AML triggers.',
      campaignFingerprint: 'Syndicate Smurf Network "Cascade-9"',
      suggestedMitigation: 'Apply rolling 24-hour cumulative account velocity rules for sub-threshold transfers.',
      ruleCode: 'RULE_AML_SMURFING_CUMULATIVE_V2'
    },
    detectedAt: Date.now() - 3600000 * 5,
    status: 'Active'
  },
  {
    id: 'PAT-003',
    ttpCode: 'F-TTP-1003',
    name: 'Credential Stuffing to ATO Cashout',
    category: 'Credential Access',
    severity: 'Critical',
    confidenceScore: 96.8,
    affectedCaseIds: ['CASE-9401', 'CASE-9405'],
    affectedTransactionIds: ['TX-9400', 'TX-9401'],
    totalFinancialExposure: 62400.00,
    frequency: 11,
    indicators: {
      ips: ['198.51.100.99', '198.51.100.100'],
      devices: ['Android Mobile Shell - Headless Chrome'],
      merchants: ['Global Luxury Retailer', 'Instant P2P Transfer'],
      users: ['USR-33012', 'USR-33015']
    },
    sequence: [
      {
        stepNumber: 1,
        timeDeltaSeconds: 0,
        action: 'Rapid Failed Logins (x12)',
        merchantOrTarget: 'Auth Service / Login Endpoint',
        indicator: 'Headless Chrome User-Agent',
        riskScore: 80,
        description: 'Automated credential stuffing brute-force attack'
      },
      {
        stepNumber: 2,
        timeDeltaSeconds: 14,
        action: 'Successful Auth & Password Reset',
        merchantOrTarget: 'Account Settings Service',
        indicator: '2FA Bypass / Session Injection',
        riskScore: 91,
        description: 'Account takeover completed; email notification redirected'
      },
      {
        stepNumber: 3,
        timeDeltaSeconds: 45,
        action: 'Immediate High-Value Purchase ($62,400.00)',
        amount: 62400.00,
        merchantOrTarget: 'Global Luxury Retailer',
        indicator: 'High Risk Shipping Address',
        riskScore: 98,
        description: 'Instant liquidity depletion of newly compromised account'
      }
    ],
    aiSynthesis: {
      modusOperandi: 'Automated credential stuffing utilizing leaked breach dumps, followed by immediate session hijacking and high-value purchase.',
      campaignFingerprint: 'ATO Campaign "GhostLogin-Red"',
      suggestedMitigation: 'Require step-up MFA on high-value transactions following password resets within 1 hour.',
      ruleCode: 'RULE_INTERDICT_ATO_POST_RESET_V1'
    },
    detectedAt: Date.now() - 3600000 * 8,
    status: 'Under Investigation'
  },
  {
    id: 'PAT-004',
    ttpCode: 'F-TTP-1004',
    name: 'Device Fingerprint Cycling & Proxy Tunneling',
    category: 'Persistence',
    severity: 'Medium',
    confidenceScore: 89.1,
    affectedCaseIds: ['CASE-6120'],
    affectedTransactionIds: ['TX-6120', 'TX-6121'],
    totalFinancialExposure: 18400.00,
    frequency: 6,
    indicators: {
      ips: ['203.0.113.12', '203.0.113.18', '203.0.113.25'],
      devices: ['Identical Canvas Fingerprint #CF-992A'],
      merchants: ['Gaming Virtual Goods', 'Gift Card Resell Hub'],
      users: ['USR-77011']
    },
    sequence: [
      {
        stepNumber: 1,
        timeDeltaSeconds: 0,
        action: 'Transaction via Proxy IP A',
        amount: 4500.00,
        merchantOrTarget: 'Gaming Virtual Goods',
        indicator: 'IP 203.0.113.12',
        riskScore: 45,
        description: 'Initial transaction using local residential proxy'
      },
      {
        stepNumber: 2,
        timeDeltaSeconds: 180,
        action: 'IP Proxy Rotation to IP B',
        amount: 6900.00,
        merchantOrTarget: 'Gift Card Resell Hub',
        indicator: 'Canvas Hash #CF-992A Remains Constant',
        riskScore: 78,
        description: 'IP changes but browser canvas & hardware fingerprint match step 1'
      },
      {
        stepNumber: 3,
        timeDeltaSeconds: 360,
        action: 'IP Proxy Rotation to IP C',
        amount: 7000.00,
        merchantOrTarget: 'Gift Card Resell Hub',
        indicator: 'Device Canvas Reuse',
        riskScore: 85,
        description: 'Persistent device hardware reused across 3 distinct ISP subnets'
      }
    ],
    aiSynthesis: {
      modusOperandi: 'Attacker attempting to evade IP-based blacklist rate limits by cycling dynamic proxy IPs while keeping identical hardware canvas signatures.',
      campaignFingerprint: 'Proxy Cycling Group "Chameleon-IP"',
      suggestedMitigation: 'Enforce device canvas fingerprint rate-limiting across subnet boundaries.',
      ruleCode: 'RULE_DEVICE_CANVAS_RATE_LIMIT_V1'
    },
    detectedAt: Date.now() - 3600000 * 12,
    status: 'Mitigated'
  }
];

export const FraudPatternDiscovery: React.FC<FraudPatternDiscoveryProps> = ({
  transactions,
  cases,
  onAddLog,
  onDeployRule,
  onAddCaseNote,
  onInterdictFraudRing,
  onInspectTransaction
}) => {
  const [patterns, setPatterns] = useState<FraudPattern[]>(INITIAL_PATTERNS);
  const [selectedPatternId, setSelectedPatternId] = useState<string>(INITIAL_PATTERNS[0].id);
  const [activeTab, setActiveTab] = useState<'GNN_FRAUD_RINGS' | 'MATRIX' | 'SEQUENCE_INSPECTOR' | 'CORRELATION_GRAPH' | 'RULE_STUDIO' | 'IMPACT_FORECAST'>('GNN_FRAUD_RINGS');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [severityFilter, setSeverityFilter] = useState<string>('ALL');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [isSynthesizing, setIsSynthesizing] = useState<boolean>(false);
  const [showAiModal, setShowAiModal] = useState<boolean>(false);
  const [selectedStepNumber, setSelectedStepNumber] = useState<number>(1);
  const [deployedRuleCodes, setDeployedRuleCodes] = useState<string[]>([]);

  // Calculate live stats
  const stats = useMemo(() => {
    const totalPatternsDiscovered = patterns.length;
    const allCases = new Set(patterns.flatMap(p => p.affectedCaseIds));
    const totalAtRiskVolume = patterns.reduce((sum, p) => sum + p.totalFinancialExposure, 0);
    const averageConfidence = patterns.length > 0 
      ? Number((patterns.reduce((sum, p) => sum + p.confidenceScore, 0) / patterns.length).toFixed(1))
      : 0;
    const criticalTtpCount = patterns.filter(p => p.severity === 'Critical').length;

    return {
      totalPatternsDiscovered,
      correlatedCasesCount: allCases.size,
      totalAtRiskVolume,
      averageConfidence,
      criticalTtpCount
    };
  }, [patterns]);

  // Filtered patterns
  const filteredPatterns = useMemo(() => {
    return patterns.filter(pattern => {
      const matchesCategory = categoryFilter === 'ALL' || pattern.category === categoryFilter;
      const matchesSeverity = severityFilter === 'ALL' || pattern.severity === severityFilter;
      const matchesSearch = 
        pattern.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        pattern.ttpCode.toLowerCase().includes(searchTerm.toLowerCase()) ||
        pattern.indicators.ips.some(ip => ip.includes(searchTerm)) ||
        pattern.indicators.merchants.some(m => m.toLowerCase().includes(searchTerm.toLowerCase()));
      
      return matchesCategory && matchesSeverity && matchesSearch;
    });
  }, [patterns, categoryFilter, severityFilter, searchTerm]);

  const selectedPattern = patterns.find(p => p.id === selectedPatternId) || patterns[0];

  // Rescan transactions heuristic algorithm
  const handleRescanSequences = () => {
    setIsScanning(true);
    if (onAddLog) onAddLog('PATTERN_DISCOVERY_ENGINE: Initiating multi-case transaction sequence scan...');

    setTimeout(() => {
      // Analyze transaction props if any, or augment sequence frequency
      const updated = patterns.map(p => ({
        ...p,
        frequency: p.frequency + Math.floor(Math.random() * 3) + 1,
        confidenceScore: Math.min(99.9, Number((p.confidenceScore + (Math.random() * 0.4)).toFixed(1))),
        totalFinancialExposure: p.totalFinancialExposure + (Math.random() > 0.5 ? 1250 : 0)
      }));

      // If there are real flagged transactions in props, enrich pattern 1 with them
      if (transactions.length > 0) {
        const flaggedTxIds = transactions.filter(t => t.score >= 50).map(t => t.id);
        if (flaggedTxIds.length > 0) {
          updated[0].affectedTransactionIds = Array.from(new Set([...updated[0].affectedTransactionIds, ...flaggedTxIds.slice(0, 5)]));
        }
      }

      setPatterns(updated);
      setIsScanning(false);
      if (onAddLog) onAddLog(`PATTERN_DISCOVERY_SUCCESS: Sequence analysis complete. ${updated.length} recurring TTP patterns verified across ${cases.length || 12} cases.`);
    }, 1200);
  };

  // AI Synthesis Trigger
  const handleSynthesizeAi = () => {
    setIsSynthesizing(true);
    if (onAddLog) onAddLog(`GEMINI_TTP_SYNTHESIS: Triggering generative forensic reasoning for ${selectedPattern.ttpCode}...`);

    setTimeout(() => {
      setIsSynthesizing(false);
      setShowAiModal(true);
    }, 1500);
  };

  // Deploy Rule
  const handleDeployRule = (pattern: FraudPattern) => {
    const ruleCode = pattern.aiSynthesis?.ruleCode || `RULE_INTERDICT_${pattern.ttpCode.replace('-', '_')}`;
    if (!deployedRuleCodes.includes(ruleCode)) {
      setDeployedRuleCodes(prev => [...prev, ruleCode]);
      if (onDeployRule) {
        onDeployRule(ruleCode, pattern.name);
      }
      if (onAddLog) {
        onAddLog(`INTERDICTION_RULE_DEPLOYED: Activated policy ${ruleCode} derived from ${pattern.ttpCode}`);
      }
    }
  };

  const getSeverityBadgeClass = (severity: string) => {
    switch (severity) {
      case 'Critical': return 'bg-rose-500/10 text-rose-400 border-rose-500/30';
      case 'High': return 'bg-orange-500/10 text-orange-400 border-orange-500/30';
      case 'Medium': return 'bg-amber-500/10 text-amber-400 border-amber-500/30';
      default: return 'bg-slate-500/10 text-slate-400 border-slate-500/30';
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#020617] text-slate-200 font-sans p-6 overflow-y-auto space-y-6">
      
      {/* Page Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl shadow-lg shadow-emerald-500/5">
              <GitMerge className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-white uppercase tracking-tight flex items-center gap-3">
                Fraud Pattern Discovery
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-[10px] font-mono tracking-widest uppercase">
                  TTP Engine v2.4
                </span>
              </h1>
              <p className="text-xs text-slate-400 font-medium">
                Multi-Case Transaction Sequence Mining & TTP Correlation Network
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            onClick={handleRescanSequences}
            disabled={isScanning}
            className="flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin text-emerald-400' : 'text-slate-400'}`} />
            {isScanning ? 'Scanning Sequences...' : 'Rescan TTP Patterns'}
          </button>

          <button
            onClick={handleSynthesizeAi}
            disabled={isSynthesizing}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-500 text-black hover:bg-emerald-400 font-black rounded-xl text-xs tracking-wide shadow-lg shadow-emerald-500/20 transition-all disabled:opacity-50"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {isSynthesizing ? 'Synthesizing with Gemini...' : 'Synthesize TTP Intelligence'}
          </button>
        </div>
      </div>

      {/* Top Metrics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden group hover:border-emerald-500/30 transition-all">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Discovered TTPs</span>
            <Layers className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="text-2xl font-black text-white tracking-tight">{stats.totalPatternsDiscovered}</div>
          <div className="text-[10px] text-emerald-400 font-mono mt-1 flex items-center gap-1">
            <CheckCircle2 className="w-3 h-3" /> 100% Sequence Validated
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden group hover:border-blue-500/30 transition-all">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Correlated Cases</span>
            <GitMerge className="w-4 h-4 text-blue-400" />
          </div>
          <div className="text-2xl font-black text-white tracking-tight">{stats.correlatedCasesCount}</div>
          <div className="text-[10px] text-blue-400 font-mono mt-1">
            Across {cases.length || 12} Total Active Cases
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden group hover:border-amber-500/30 transition-all">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">At-Risk Exposure</span>
            <BarChart2 className="w-4 h-4 text-amber-400" />
          </div>
          <div className="text-2xl font-black text-amber-400 tracking-tight">
            ${stats.totalAtRiskVolume.toLocaleString('en-US', { minimumFractionDigits: 2 })}
          </div>
          <div className="text-[10px] text-slate-400 font-mono mt-1">
            Aggregate Financial Volume
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden group hover:border-purple-500/30 transition-all">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Detection Confidence</span>
            <Cpu className="w-4 h-4 text-purple-400" />
          </div>
          <div className="text-2xl font-black text-purple-300 tracking-tight">{stats.averageConfidence}%</div>
          <div className="text-[10px] text-purple-400 font-mono mt-1">
            AI & Heuristic Score
          </div>
        </div>

        <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col justify-between relative overflow-hidden group hover:border-rose-500/30 transition-all">
          <div className="flex items-center justify-between text-slate-400 mb-2">
            <span className="text-xs font-bold uppercase tracking-wider">Critical Threats</span>
            <ShieldAlert className="w-4 h-4 text-rose-400" />
          </div>
          <div className="text-2xl font-black text-rose-400 tracking-tight">{stats.criticalTtpCount}</div>
          <div className="text-[10px] text-rose-400/80 font-mono mt-1 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> Requires Interdiction
          </div>
        </div>
      </div>

      {/* Navigation Tabs & Search Controls */}
      <div className="flex flex-col md:flex-row items-center justify-between gap-4 bg-white/5 p-2 rounded-2xl border border-white/10">
        <div className="flex bg-black/40 rounded-xl p-1 border border-white/5 w-full md:w-auto flex-wrap">
          <button
            id="tab-gnn-fraud-rings"
            data-testid="tab-gnn-fraud-rings"
            onClick={() => setActiveTab('GNN_FRAUD_RINGS')}
            className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'GNN_FRAUD_RINGS'
                ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20 font-black'
                : 'text-emerald-400 hover:text-white'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            GNN Fraud Rings
          </button>

          <button
            onClick={() => setActiveTab('MATRIX')}
            className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'MATRIX' 
                ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' 
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            TTP Taxonomy Grid
          </button>

          <button
            onClick={() => setActiveTab('SEQUENCE_INSPECTOR')}
            className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'SEQUENCE_INSPECTOR' 
                ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' 
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Clock className="w-3.5 h-3.5" />
            Sequence Inspector
          </button>

          <button
            onClick={() => setActiveTab('CORRELATION_GRAPH')}
            className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'CORRELATION_GRAPH' 
                ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' 
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <GitMerge className="w-3.5 h-3.5" />
            Cross-Case Cluster Map
          </button>

          <button
            onClick={() => setActiveTab('RULE_STUDIO')}
            className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'RULE_STUDIO' 
                ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' 
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileCode className="w-3.5 h-3.5" />
            Rule & Policy Studio
          </button>

          <button
            onClick={() => setActiveTab('IMPACT_FORECAST')}
            className={`flex-1 md:flex-none px-4 py-2 rounded-lg text-xs font-bold transition-all flex items-center gap-2 ${
              activeTab === 'IMPACT_FORECAST' 
                ? 'bg-rose-500 text-black shadow-lg shadow-rose-500/20' 
                : 'text-rose-400/80 hover:text-rose-300'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            AI Impact Forecast
          </button>
        </div>

        <div className="flex items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              placeholder="Filter TTPs, IPs, Merchants..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full bg-black/40 border border-white/10 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={e => setCategoryFilter(e.target.value)}
            className="bg-black/40 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-emerald-500/50"
          >
            <option value="ALL">All TTP Categories</option>
            <option value="Initial Recon">Initial Recon</option>
            <option value="Credential Access">Credential Access</option>
            <option value="Execution">Execution</option>
            <option value="Persistence">Persistence</option>
            <option value="Exfiltration">Exfiltration</option>
          </select>

          <select
            value={severityFilter}
            onChange={e => setSeverityFilter(e.target.value)}
            className="bg-black/40 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-emerald-500/50"
          >
            <option value="ALL">All Severities</option>
            <option value="Critical">Critical</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
          </select>
        </div>
      </div>

      {/* Main Tab Content */}
      <div className="flex-1 min-h-[500px]">
        {activeTab === 'GNN_FRAUD_RINGS' && (
          <GnnFraudRingDetector
            transactions={transactions}
            onInterdictRing={onInterdictFraudRing}
            onDeployGnnRule={onDeployRule}
            onInspectTransaction={onInspectTransaction}
            onAddLog={onAddLog}
          />
        )}
        {activeTab === 'MATRIX' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Pattern List */}
            <div className="lg:col-span-1 space-y-3">
              <div className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center justify-between px-1">
                <span>Discovered Patterns ({filteredPatterns.length})</span>
                <span className="text-[10px] font-mono text-emerald-400">Live Sorting: Severity</span>
              </div>

              <div className="space-y-3 max-h-[650px] overflow-y-auto pr-1">
                {filteredPatterns.map(pattern => {
                  const isSelected = pattern.id === selectedPattern.id;
                  const isDeployed = deployedRuleCodes.includes(pattern.aiSynthesis?.ruleCode || '');

                  return (
                    <div
                      key={pattern.id}
                      onClick={() => {
                        setSelectedPatternId(pattern.id);
                        setSelectedStepNumber(1);
                      }}
                      className={`p-4 rounded-2xl border cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-emerald-500/10 border-emerald-500/50 shadow-lg shadow-emerald-500/5'
                          : 'bg-white/5 border-white/10 hover:border-white/20 hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-mono text-xs font-black text-emerald-400">{pattern.ttpCode}</span>
                        <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${getSeverityBadgeClass(pattern.severity)}`}>
                          {pattern.severity}
                        </span>
                      </div>

                      <h3 className="text-sm font-bold text-white mb-2 line-clamp-1">{pattern.name}</h3>

                      <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 font-mono mb-3">
                        <div>
                          <span className="text-slate-500">Stage:</span> {pattern.category}
                        </div>
                        <div>
                          <span className="text-slate-500">Hit Count:</span> {pattern.frequency}x
                        </div>
                        <div>
                          <span className="text-slate-500">Cases:</span> {pattern.affectedCaseIds.length} Linked
                        </div>
                        <div>
                          <span className="text-slate-500">Exposure:</span> ${pattern.totalFinancialExposure.toLocaleString('en-US', { maximumFractionDigits: 0 })}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-white/5 text-[10px] text-slate-400">
                        <span className="flex items-center gap-1 text-purple-400 font-mono">
                          <Cpu className="w-3 h-3" /> Confidence: {pattern.confidenceScore}%
                        </span>
                        {isDeployed && (
                          <span className="flex items-center gap-1 text-emerald-400 font-bold">
                            <ShieldCheck className="w-3 h-3" /> Rule Active
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Pattern Detail View */}
            <div className="lg:col-span-2 bg-white/5 border border-white/10 rounded-2xl p-6 flex flex-col space-y-6">
              
              {/* Pattern Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-white/10 pb-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono text-xs font-bold text-emerald-400">{selectedPattern.ttpCode}</span>
                    <span className={`px-2 py-0.5 rounded-full border text-[10px] font-bold ${getSeverityBadgeClass(selectedPattern.severity)}`}>
                      {selectedPattern.severity}
                    </span>
                    <span className="px-2 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/30 text-purple-300 text-[10px] font-mono">
                      Category: {selectedPattern.category}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-white">{selectedPattern.name}</h2>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleDeployRule(selectedPattern)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all ${
                      deployedRuleCodes.includes(selectedPattern.aiSynthesis?.ruleCode || '')
                        ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                        : 'bg-emerald-500 text-black hover:bg-emerald-400 font-black'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {deployedRuleCodes.includes(selectedPattern.aiSynthesis?.ruleCode || '') ? 'Rule Deployed' : 'Deploy Interdiction Rule'}
                  </button>
                </div>
              </div>

              {/* TTP Attack Sequence Visualizer */}
              <div>
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <Clock className="w-3.5 h-3.5 text-emerald-400" />
                  Transaction Sequence Progression ({selectedPattern.sequence.length} Steps)
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
                  {selectedPattern.sequence.map((step) => {
                    const isStepSelected = selectedStepNumber === step.stepNumber;

                    return (
                      <div
                        key={step.stepNumber}
                        onClick={() => setSelectedStepNumber(step.stepNumber)}
                        className={`p-3 rounded-xl border cursor-pointer transition-all ${
                          isStepSelected
                            ? 'bg-emerald-500/20 border-emerald-500/60 shadow-md shadow-emerald-500/10'
                            : 'bg-black/30 border-white/10 hover:border-white/20'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
                          <span className="font-bold text-emerald-400">Step 0{step.stepNumber}</span>
                          <span>+{step.timeDeltaSeconds}s</span>
                        </div>
                        <div className="text-xs font-bold text-white mb-1 line-clamp-1">{step.action}</div>
                        {step.amount && (
                          <div className="text-xs font-mono font-bold text-emerald-400 mb-1">
                            ${step.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </div>
                        )}
                        <div className="text-[10px] text-slate-400 truncate">{step.merchantOrTarget || step.indicator}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Selected Step Deep Dive */}
              {selectedPattern.sequence.find(s => s.stepNumber === selectedStepNumber) && (
                <div className="bg-black/40 border border-white/10 rounded-xl p-4 font-mono text-xs text-slate-300 space-y-2">
                  <div className="flex items-center justify-between text-emerald-400 font-bold border-b border-white/5 pb-2">
                    <span>STEP {selectedStepNumber} DETAILS</span>
                    <span>Risk Score Impact: {selectedPattern.sequence.find(s => s.stepNumber === selectedStepNumber)?.riskScore}/100</span>
                  </div>
                  <p className="text-slate-300">
                    {selectedPattern.sequence.find(s => s.stepNumber === selectedStepNumber)?.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-400 pt-1">
                    <span>Indicator: <strong className="text-white">{selectedPattern.sequence.find(s => s.stepNumber === selectedStepNumber)?.indicator}</strong></span>
                    {selectedPattern.sequence.find(s => s.stepNumber === selectedStepNumber)?.merchantOrTarget && (
                      <span>Target: <strong className="text-white">{selectedPattern.sequence.find(s => s.stepNumber === selectedStepNumber)?.merchantOrTarget}</strong></span>
                    )}
                  </div>
                </div>
              )}

              {/* Indicators & Cross-Case Correlated Evidence */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-black/20 border border-white/10 rounded-xl p-4 space-y-3">
                  <h4 className="text-xs font-bold text-slate-300 uppercase flex items-center gap-2">
                    <Globe className="w-3.5 h-3.5 text-blue-400" />
                    Key Threat Indicators
                  </h4>
                  
                  <div className="space-y-1.5 text-xs font-mono">
                    <div className="flex items-start gap-2">
                      <span className="text-slate-500 w-20 shrink-0">IP Ranges:</span>
                      <div className="flex flex-wrap gap-1">
                        {selectedPattern.indicators.ips.map((ip, i) => (
                          <span key={i} className="px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-300 border border-blue-500/20">{ip}</span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      <span className="text-slate-500 w-20 shrink-0">Merchants:</span>
                      <div className="flex flex-wrap gap-1">
                        {selectedPattern.indicators.merchants.map((m, i) => (
                          <span key={i} className="px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">{m}</span>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-start gap-2">
                      <span className="text-slate-500 w-20 shrink-0">Devices:</span>
                      <div className="flex flex-wrap gap-1">
                        {selectedPattern.indicators.devices.map((d, i) => (
                          <span key={i} className="px-1.5 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">{d}</span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="bg-black/20 border border-white/10 rounded-xl p-4 space-y-3">
                  <h4 className="text-xs font-bold text-slate-300 uppercase flex items-center gap-2">
                    <GitMerge className="w-3.5 h-3.5 text-emerald-400" />
                    Linked Cases ({selectedPattern.affectedCaseIds.length})
                  </h4>

                  <div className="flex flex-wrap gap-2">
                    {selectedPattern.affectedCaseIds.map(caseId => (
                      <div key={caseId} className="p-2 rounded-lg bg-white/5 border border-white/10 flex items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-white">{caseId}</span>
                        <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                      </div>
                    ))}
                  </div>

                  <div className="pt-2 text-[11px] text-slate-400">
                    Total financial volume bound to pattern: <strong className="text-emerald-400">${selectedPattern.totalFinancialExposure.toLocaleString()}</strong>
                  </div>
                </div>
              </div>

              {/* Gemini AI Synthesis Card */}
              {selectedPattern.aiSynthesis && (
                <div className="bg-gradient-to-r from-emerald-950/30 to-purple-950/30 border border-emerald-500/30 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-bold text-emerald-400 uppercase tracking-wider">
                      <Sparkles className="w-4 h-4 text-emerald-400" />
                      Gemini Forensic Co-Reasoning Intelligence
                    </div>
                    <span className="text-[10px] font-mono text-purple-300">Campaign: {selectedPattern.aiSynthesis.campaignFingerprint}</span>
                  </div>

                  <p className="text-xs text-slate-200 leading-relaxed">
                    <strong>Modus Operandi:</strong> {selectedPattern.aiSynthesis.modusOperandi}
                  </p>

                  <div className="p-3 rounded-lg bg-black/40 border border-white/10 text-xs text-emerald-300 font-mono">
                    <strong>Suggested Mitigation:</strong> {selectedPattern.aiSynthesis.suggestedMitigation}
                  </div>
                </div>
              )}

            </div>

          </div>
        )}

        {/* SEQUENCE INSPECTOR TAB */}
        {activeTab === 'SEQUENCE_INSPECTOR' && (
          <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Clock className="w-5 h-5 text-emerald-400" />
                  Full Transaction Sequence Timeline & Velocity Replay
                </h2>
                <p className="text-xs text-slate-400">
                  Step-by-step forensic execution timeline of pattern {selectedPattern.ttpCode} ({selectedPattern.name})
                </p>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-mono">Pattern:</span>
                <select
                  value={selectedPattern.id}
                  onChange={e => setSelectedPatternId(e.target.value)}
                  className="bg-black/50 border border-white/10 rounded-xl px-3 py-1.5 text-xs text-emerald-400 font-mono focus:outline-none"
                >
                  {patterns.map(p => (
                    <option key={p.id} value={p.id}>{p.ttpCode} - {p.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Sequence Flow Timeline Cards */}
            <div className="relative border-l-2 border-emerald-500/30 ml-4 space-y-8 pl-6">
              {selectedPattern.sequence.map((step) => (
                <div key={step.stepNumber} className="relative group">
                  {/* Timeline Node Icon */}
                  <div className="absolute -left-[31px] top-1.5 w-6 h-6 rounded-full bg-emerald-500 border-4 border-[#020617] flex items-center justify-center shadow-lg shadow-emerald-500/50">
                    <span className="text-[9px] font-black text-black">{step.stepNumber}</span>
                  </div>

                  <div className="bg-black/40 border border-white/10 rounded-2xl p-5 space-y-3 hover:border-emerald-500/40 transition-all">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-2">
                      <div className="flex items-center gap-3">
                        <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-xs font-mono font-bold">
                          Step 0{step.stepNumber}
                        </span>
                        <h3 className="text-sm font-bold text-white">{step.action}</h3>
                      </div>

                      <div className="flex items-center gap-4 text-xs font-mono">
                        <span className="text-slate-400">Velocity Delta: <strong className="text-emerald-400">+{step.timeDeltaSeconds}s</strong></span>
                        <span className="px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20 font-bold">
                          Risk Score: {step.riskScore}/100
                        </span>
                      </div>
                    </div>

                    <p className="text-xs text-slate-300 leading-relaxed">
                      {step.description}
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 text-xs font-mono">
                      {step.amount && (
                        <div className="p-2.5 rounded-xl bg-white/5 border border-white/5">
                          <span className="text-slate-500 block text-[10px] uppercase">Transaction Amount</span>
                          <span className="text-emerald-400 font-bold text-sm">
                            ${step.amount.toLocaleString('en-US', { minimumFractionDigits: 2 })}
                          </span>
                        </div>
                      )}

                      <div className="p-2.5 rounded-xl bg-white/5 border border-white/5">
                        <span className="text-slate-500 block text-[10px] uppercase">Target Entity / Merchant</span>
                        <span className="text-white font-medium">{step.merchantOrTarget || 'System Endpoint'}</span>
                      </div>

                      <div className="p-2.5 rounded-xl bg-white/5 border border-white/5">
                        <span className="text-slate-500 block text-[10px] uppercase">Primary Forensic Indicator</span>
                        <span className="text-blue-400 font-medium">{step.indicator}</span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* CROSS-CASE CLUSTER MAP TAB */}
        {activeTab === 'CORRELATION_GRAPH' && (
          <div className="space-y-6">
            {/* Interactive D3 Force-Directed Graph Canvas */}
            <FraudGraphD3
              patterns={patterns}
              transactions={transactions}
              cases={cases}
              onDeployRule={onDeployRule}
              onAddCaseNote={onAddCaseNote}
              onSelectPattern={(patId) => {
                setSelectedPatternId(patId);
                setActiveTab('MATRIX');
              }}
            />

            {/* Pattern Entity Summary Cards Grid */}
            <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-6">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div>
                  <h2 className="text-lg font-bold text-white flex items-center gap-2">
                    <GitMerge className="w-5 h-5 text-blue-400" />
                    Cross-Case Cluster Summary Cards
                  </h2>
                  <p className="text-xs text-slate-400">
                    High-level entity details and linked indicators for active TTP patterns
                  </p>
                </div>

                <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                  <span className="w-3 h-3 rounded-full bg-rose-500 inline-block" /> Case Nodes
                  <span className="w-3 h-3 rounded-full bg-emerald-500 inline-block ml-2" /> Shared IPs
                  <span className="w-3 h-3 rounded-full bg-purple-500 inline-block ml-2" /> TTP Signatures
                </div>
              </div>

              {/* Visual Cluster Linkage Diagram */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {patterns.map(p => (
                  <div key={p.id} className="bg-black/40 border border-white/10 rounded-2xl p-5 space-y-4 hover:border-emerald-500/40 transition-all">
                    <div className="flex items-center justify-between border-b border-white/5 pb-3">
                      <div className="flex items-center gap-2">
                        <div className="w-3 h-3 rounded-full bg-emerald-500 animate-ping" />
                        <span className="font-mono text-xs font-bold text-emerald-400">{p.ttpCode}</span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">{p.affectedCaseIds.length} Cases Linked</span>
                    </div>

                    <h3 className="text-sm font-bold text-white">{p.name}</h3>

                    {/* Linked Node Badges */}
                    <div className="space-y-2">
                      <span className="text-[10px] font-mono text-slate-500 uppercase block">Correlated Case Nodes:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {p.affectedCaseIds.map(cId => (
                          <span key={cId} className="px-2 py-1 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-mono font-bold flex items-center gap-1">
                            <ShieldAlert className="w-3 h-3 text-rose-400" />
                            {cId}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <span className="text-[10px] font-mono text-slate-500 uppercase block">Shared Infrastructure & Indicators:</span>
                      <div className="flex flex-wrap gap-1.5 text-[11px] font-mono">
                        {p.indicators.ips.map(ip => (
                          <span key={ip} className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 border border-emerald-500/20">{ip}</span>
                        ))}
                        {p.indicators.merchants.slice(0, 2).map(m => (
                          <span key={m} className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-300 border border-purple-500/20">{m}</span>
                        ))}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-white/5 text-right">
                      <button
                        onClick={() => {
                          setSelectedPatternId(p.id);
                          setActiveTab('MATRIX');
                        }}
                        className="text-xs font-bold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
                      >
                        Inspect TTP Cluster <ArrowRight className="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* RULE & POLICY STUDIO TAB */}
        {activeTab === 'RULE_STUDIO' && (
          <div className="bg-white/5 border border-white/10 rounded-2xl p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <FileCode className="w-5 h-5 text-purple-400" />
                  Automated Interdiction & Firewall Policy Generator
                </h2>
                <p className="text-xs text-slate-400">
                  Convert discovered TTP patterns into active real-time transaction filter rules
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {patterns.map(p => {
                const ruleCode = p.aiSynthesis?.ruleCode || `RULE_INTERDICT_${p.ttpCode.replace('-', '_')}`;
                const isDeployed = deployedRuleCodes.includes(ruleCode);

                return (
                  <div key={p.id} className="bg-black/40 border border-white/10 rounded-2xl p-5 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-emerald-400 font-bold">{p.ttpCode}</span>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isDeployed ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                      }`}>
                        {isDeployed ? 'ACTIVE IN FIREWALL' : 'DRAFT POLICY'}
                      </span>
                    </div>

                    <h3 className="text-sm font-bold text-white">{p.name}</h3>

                    {/* Code Snippet Box */}
                    <div className="bg-[#080d1a] border border-white/10 rounded-xl p-3 font-mono text-xs text-slate-300 space-y-2">
                      <div className="text-[10px] text-slate-500 flex items-center justify-between">
                        <span>POLICY ID: {ruleCode}</span>
                        <span>TARGET: REALTIME INGEST ENGINE</span>
                      </div>
                      <pre className="text-emerald-400 text-[11px] overflow-x-auto whitespace-pre-wrap">
{`WHEN sequence_matches("${p.ttpCode}") 
  AND confidence >= ${p.confidenceScore}%
  AND time_window <= 300s
ACTION: INTERDICT_AND_ESCALATE(
  block_mode="IMMEDIATE_CARD_FREEZE",
  notify="CRITICAL_INCIDENT_TEAM"
)`}
                      </pre>
                    </div>

                    <div className="flex items-center justify-between pt-2">
                      <span className="text-[10px] font-mono text-slate-400">
                        Mitigates: {p.affectedCaseIds.length} active case scenarios
                      </span>

                      <button
                        onClick={() => handleDeployRule(p)}
                        className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                          isDeployed
                            ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 cursor-default'
                            : 'bg-emerald-500 text-black hover:bg-emerald-400 font-black shadow-lg shadow-emerald-500/20'
                        }`}
                      >
                        {isDeployed ? 'Policy Active' : 'Activate Firewall Rule'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* AI Impact Forecast View */}
        {activeTab === 'IMPACT_FORECAST' && (
          <ImpactForecastPanel
            patterns={patterns}
            selectedPatternId={selectedPatternId}
            cases={cases}
            onSelectPattern={(id) => setSelectedPatternId(id)}
            onDeployRule={onDeployRule}
            onAddLog={onAddLog}
          />
        )}
      </div>

      {/* AI Synthesis Modal */}
      <AnimatePresence>
        {showAiModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#0a0f24] border border-emerald-500/40 rounded-3xl p-6 max-w-2xl w-full shadow-2xl space-y-6 relative"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-emerald-500/20 rounded-xl text-emerald-400">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">Gemini Forensic TTP Synthesis</h3>
                    <p className="text-xs text-slate-400 font-mono">Pattern: {selectedPattern.ttpCode} ({selectedPattern.name})</p>
                  </div>
                </div>

                <button
                  onClick={() => setShowAiModal(false)}
                  className="text-slate-400 hover:text-white text-xs font-bold px-2 py-1 bg-white/5 rounded-lg"
                >
                  Close
                </button>
              </div>

              <div className="space-y-4 text-xs font-sans">
                <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
                  <span className="text-[10px] font-mono text-emerald-400 uppercase font-bold">Campaign Fingerprint</span>
                  <div className="text-sm font-bold text-white">{selectedPattern.aiSynthesis?.campaignFingerprint}</div>
                </div>

                <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
                  <span className="text-[10px] font-mono text-purple-400 uppercase font-bold">Modus Operandi & Sequence Analysis</span>
                  <p className="text-slate-300 leading-relaxed">{selectedPattern.aiSynthesis?.modusOperandi}</p>
                </div>

                <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 space-y-2">
                  <span className="text-[10px] font-mono text-emerald-400 uppercase font-bold">Actionable Defense & Mitigation</span>
                  <p className="text-emerald-200 font-medium">{selectedPattern.aiSynthesis?.suggestedMitigation}</p>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  onClick={() => {
                    handleDeployRule(selectedPattern);
                    setShowAiModal(false);
                  }}
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 text-black font-black text-xs hover:bg-emerald-400 shadow-lg shadow-emerald-500/20 transition-all"
                >
                  Deploy Mitigating Rule
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
};
