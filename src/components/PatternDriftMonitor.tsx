import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { 
  Activity, 
  AlertTriangle, 
  TrendingUp, 
  Sparkles, 
  RefreshCw, 
  Zap, 
  ShieldAlert, 
  ShieldCheck,
  CheckCircle2, 
  BrainCircuit, 
  BarChart3, 
  Users, 
  Bell, 
  Filter,
  Layers,
  Globe,
  MapPin,
  CreditCard,
  SlidersHorizontal,
  ChevronDown,
  ChevronUp,
  Search,
  X,
  Radio,
  Clock,
  ArrowRight,
  ShieldBan,
  LineChart as LineChartIcon,
  FolderTree
} from 'lucide-react';
import { 
  Radar, 
  RadarChart, 
  PolarGrid, 
  PolarAngleAxis, 
  PolarRadiusAxis, 
  ResponsiveContainer, 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  Tooltip, 
  Legend,
  AreaChart,
  Area,
  Line,
  ReferenceLine
} from 'recharts';
import { Transaction, PatternDriftAnalysis, PatternDriftMetric, SecurityAlert, TransactionStatus, DriftNotificationAlert, DriftType, DriftHourlyDataPoint } from '../../types';
import { fetchPatternDriftAnalysis } from '../../services/geminiService';

export type DriftGroupingMode = 'NONE' | 'TRANSACTION_TYPE' | 'SEVERITY' | 'GEO_ORIGIN';

interface PatternDriftMonitorProps {
  transactions: Transaction[];
  onTriggerAlert?: (alert: Partial<SecurityAlert>) => void;
  onAddLog?: (msg: string) => void;
  onAddSecurityLog?: (event: string, severity: 'INFO' | 'WARNING' | 'CRITICAL', details: string) => void;
  onNavigateToView?: (viewName: string) => void;
}

// Initial realistic drift alerts with full categorization vectors
const INITIAL_MONITOR_DRIFT_ALERTS: DriftNotificationAlert[] = [
  {
    id: 'DRIFT-2026-081',
    timestamp: Date.now() - 4 * 60 * 1000,
    title: 'Adversarial High-Velocity Ticket Burst',
    driftType: 'VELOCITY_SURGE',
    severity: 'CRITICAL',
    transactionType: 'POS Terminal / Retail Travel',
    geographicOrigin: 'East Asia & Pacific (CN / AS4837)',
    driftScore: 88,
    status: 'ACTIVE',
    summary: 'Sudden 340% velocity spike detected on POS terminals across international travel corridors.',
    rootCause: 'Automated replay script triggering rapid sub-$15 auth inquiries within a 90-second cluster.',
    psiScore: 0.42,
    klDivergence: 1.68,
    modelId: 'xgboost-fraud-v4.2.1',
    affectedCohort: 'Cross-Border / Travel POS',
    hourlyTrend: [
      { time: '-60m', baseline: 4.2, observed: 4.4, deviationPct: 5 },
      { time: '-50m', baseline: 4.2, observed: 4.8, deviationPct: 14 },
      { time: '-40m', baseline: 4.2, observed: 5.6, deviationPct: 33 },
      { time: '-30m', baseline: 4.2, observed: 9.8, deviationPct: 133 },
      { time: '-20m', baseline: 4.2, observed: 16.4, deviationPct: 290 },
      { time: '-10m', baseline: 4.2, observed: 24.2, deviationPct: 476 },
      { time: 'Now', baseline: 4.2, observed: 28.6, deviationPct: 581 }
    ],
    metrics: [
      { name: 'Velocity (tx/min)', baseline: 4.2, current: 28.6, deltaPercent: 580.9, unit: 'tx/m', severity: 'SEVERE' },
      { name: 'Avg Auth Ticket', baseline: '$142.50', current: '$12.10', deltaPercent: -91.5, unit: '$', severity: 'SEVERE' },
      { name: 'Proxy / Tor Ingress', baseline: '0.8%', current: '34.2%', deltaPercent: 4175.0, unit: '%', severity: 'SEVERE' }
    ],
    recommendedAction: 'Deploy rate-limit threshold of 5 tx/min per card PAN on international terminals.'
  },
  {
    id: 'DRIFT-2026-082',
    timestamp: Date.now() - 11 * 60 * 1000,
    title: 'Coordinated Micro-Deposit Layering Campaign',
    driftType: 'ADVERSARIAL_INJECTION',
    severity: 'CRITICAL',
    transactionType: 'Micro-Authorizations / Subscriptions',
    geographicOrigin: 'East Asia & Pacific (CN / AS4837)',
    driftScore: 92,
    status: 'ACTIVE',
    summary: 'Synchronized surge of $0.01 - $1.00 test authorizations from AS4837 subnet.',
    rootCause: 'Botnet probe testing card validity across automated recurring billing gateways.',
    psiScore: 0.58,
    klDivergence: 2.14,
    modelId: 'gemini-realtime-sentinel',
    affectedCohort: 'Recurring Billing Subscriptions',
    hourlyTrend: [
      { time: '-60m', baseline: 2.1, observed: 2.2, deviationPct: 5 },
      { time: '-50m', baseline: 2.1, observed: 3.5, deviationPct: 67 },
      { time: '-40m', baseline: 2.1, observed: 7.8, deviationPct: 271 },
      { time: '-30m', baseline: 2.1, observed: 14.5, deviationPct: 590 },
      { time: '-20m', baseline: 2.1, observed: 22.0, deviationPct: 947 },
      { time: '-10m', baseline: 2.1, observed: 31.4, deviationPct: 1395 },
      { time: 'Now', baseline: 2.1, observed: 39.8, deviationPct: 1795 }
    ],
    metrics: [
      { name: 'Micro-Auth Volume', baseline: 2.1, current: 39.8, deltaPercent: 1795.2, unit: 'tx/m', severity: 'SEVERE' },
      { name: 'AS4837 Subnet Ratio', baseline: '0.2%', current: '48.9%', deltaPercent: 24350.0, unit: '%', severity: 'SEVERE' }
    ],
    recommendedAction: 'Enforce CAPTCHA & 3D-Secure challenge on all sub-$1.00 charges originating from AS4837.'
  },
  {
    id: 'DRIFT-2026-079',
    timestamp: Date.now() - 19 * 60 * 1000,
    title: 'Off-Hours High-Ticket Shift & Distribution Skew',
    driftType: 'DISTRIBUTION_SHIFT',
    severity: 'HIGH',
    transactionType: 'E-Commerce / Digital Goods',
    geographicOrigin: 'North America (US-East / Domestic)',
    driftScore: 72,
    status: 'INVESTIGATING',
    summary: 'Population Stability Index (PSI: 0.36) breached critical threshold across off-hours transactions.',
    rootCause: 'Significant shift towards nighttime e-commerce digital gift card authorizations exceeding 3x nominal baseline.',
    psiScore: 0.36,
    klDivergence: 1.12,
    modelId: 'feast-stream-encoder-v3',
    affectedCohort: 'Digital Goods / Nighttime Ingress',
    hourlyTrend: [
      { time: '-60m', baseline: 8.4, observed: 9.1, deviationPct: 8 },
      { time: '-50m', baseline: 8.4, observed: 10.4, deviationPct: 24 },
      { time: '-40m', baseline: 8.4, observed: 13.8, deviationPct: 64 },
      { time: '-30m', baseline: 8.4, observed: 19.2, deviationPct: 128 },
      { time: '-20m', baseline: 8.4, observed: 25.6, deviationPct: 205 },
      { time: '-10m', baseline: 8.4, observed: 29.8, deviationPct: 255 },
      { time: 'Now', baseline: 8.4, observed: 31.2, deviationPct: 271 }
    ],
    metrics: [
      { name: 'Off-Hours Ratio', baseline: '8.4%', current: '31.2%', deltaPercent: 271.4, unit: '%', severity: 'SEVERE' },
      { name: 'Mean Tx Amount', baseline: '$180.00', current: '$640.50', deltaPercent: 255.8, unit: '$', severity: 'ELEVATED' }
    ],
    recommendedAction: 'Step up mandatory multi-factor biometric confirmation for transactions > $500 initiated between 01:00-05:00.'
  },
  {
    id: 'DRIFT-2026-078',
    timestamp: Date.now() - 32 * 60 * 1000,
    title: 'Rapid Account Draining & Split-Routing Dispersion',
    driftType: 'CONCEPT_DRIFT',
    severity: 'HIGH',
    transactionType: 'Cross-Border Wire / Liquidity',
    geographicOrigin: 'Eastern Europe & Baltics',
    driftScore: 79,
    status: 'ACTIVE',
    summary: 'Outbound wire distribution shifted from consolidated batches to fragmented multi-sink routing.',
    rootCause: 'Split wire routing pattern targeting liquidity sinks with randomized intermediary SWIFT destination routing.',
    psiScore: 0.39,
    klDivergence: 1.45,
    modelId: 'aml-behavior-graph-v2',
    affectedCohort: 'High-Net-Worth Commercial Outbound',
    hourlyTrend: [
      { time: '-60m', baseline: 1.2, observed: 1.3, deviationPct: 8 },
      { time: '-50m', baseline: 1.2, observed: 2.1, deviationPct: 75 },
      { time: '-40m', baseline: 1.2, observed: 4.4, deviationPct: 266 },
      { time: '-30m', baseline: 1.2, observed: 7.2, deviationPct: 500 },
      { time: '-20m', baseline: 1.2, observed: 9.8, deviationPct: 716 },
      { time: '-10m', baseline: 1.2, observed: 12.5, deviationPct: 941 },
      { time: 'Now', baseline: 1.2, observed: 14.1, deviationPct: 1075 }
    ],
    metrics: [
      { name: 'Split-Wire Ratio', baseline: '1.2%', current: '14.1%', deltaPercent: 1075.0, unit: '%', severity: 'SEVERE' },
      { name: 'Velocity Dispersion', baseline: '0.15', current: '0.84', deltaPercent: 460.0, unit: 'entropy', severity: 'SEVERE' }
    ],
    recommendedAction: 'Place automated 60-minute holding queue on rapid multi-destination wire authorizations.'
  },
  {
    id: 'DRIFT-2026-074',
    timestamp: Date.now() - 65 * 60 * 1000,
    title: 'Model Prediction Confidence Degradation',
    driftType: 'CONCEPT_DRIFT',
    severity: 'MEDIUM',
    transactionType: 'Account Onboarding / KYC',
    geographicOrigin: 'North America (US-East / Domestic)',
    driftScore: 54,
    status: 'INVESTIGATING',
    summary: 'Ensemble model decision entropy increased by 28%, indicating emerging novel fraud signatures.',
    rootCause: 'Adversaries shifting from direct card theft to synthetic identity account layering schemes.',
    psiScore: 0.22,
    klDivergence: 0.74,
    modelId: 'ensemble-forensics-lgbm',
    affectedCohort: 'New User Onboarding (0-7 Days)',
    hourlyTrend: [
      { time: '-60m', baseline: 0.18, observed: 0.19, deviationPct: 5 },
      { time: '-50m', baseline: 0.18, observed: 0.22, deviationPct: 22 },
      { time: '-40m', baseline: 0.18, observed: 0.28, deviationPct: 55 },
      { time: '-30m', baseline: 0.18, observed: 0.34, deviationPct: 89 },
      { time: '-20m', baseline: 0.18, observed: 0.39, deviationPct: 117 },
      { time: '-10m', baseline: 0.18, observed: 0.43, deviationPct: 139 },
      { time: 'Now', baseline: 0.18, observed: 0.46, deviationPct: 156 }
    ],
    metrics: [
      { name: 'Prediction Entropy', baseline: 0.18, current: 0.46, deltaPercent: 155.5, unit: 'bits', severity: 'ELEVATED' },
      { name: 'Inconclusive Ratio', baseline: '3.1%', current: '12.8%', deltaPercent: 312.9, unit: '%', severity: 'ELEVATED' }
    ],
    recommendedAction: 'Trigger retraining pipeline with latest 72h annotated ground-truth telemetry.'
  },
  {
    id: 'DRIFT-2026-071',
    timestamp: Date.now() - 85 * 60 * 1000,
    title: 'Cross-Border In-Store Terminal Velocity Skew',
    driftType: 'CROSS_BORDER_ANOMALY',
    severity: 'HIGH',
    transactionType: 'POS Terminal / Retail Travel',
    geographicOrigin: 'Western Europe (UK / DE Gateway)',
    driftScore: 68,
    status: 'ACTIVE',
    summary: 'Physical terminal telemetry reporting anomalous travel velocities between airport transit hubs.',
    rootCause: 'Compromised cloned magnetic stripe tokens presented simultaneously at physical terminals in London and Frankfurt.',
    psiScore: 0.31,
    klDivergence: 1.05,
    modelId: 'xgboost-fraud-v4.2.1',
    affectedCohort: 'High-Frequency In-Store POS',
    hourlyTrend: [
      { time: '-60m', baseline: 3.5, observed: 3.8, deviationPct: 8 },
      { time: '-50m', baseline: 3.5, observed: 4.9, deviationPct: 40 },
      { time: '-40m', baseline: 3.5, observed: 6.8, deviationPct: 94 },
      { time: '-30m', baseline: 3.5, observed: 9.2, deviationPct: 162 },
      { time: '-20m', baseline: 3.5, observed: 12.4, deviationPct: 254 },
      { time: '-10m', baseline: 3.5, observed: 14.1, deviationPct: 302 },
      { time: 'Now', baseline: 3.5, observed: 15.6, deviationPct: 345 }
    ],
    metrics: [
      { name: 'Impossible Velocity Index', baseline: '0.05', current: '0.78', deltaPercent: 1460.0, unit: 'score', severity: 'SEVERE' },
      { name: 'Multi-Terminal PAN Collisions', baseline: '1', current: '18', deltaPercent: 1700.0, unit: 'count', severity: 'SEVERE' }
    ],
    recommendedAction: 'Temporarily freeze tokenized PAN credentials exhibiting sub-60-minute multi-country physical usage.'
  },
  {
    id: 'DRIFT-2026-065',
    timestamp: Date.now() - 110 * 60 * 1000,
    title: 'Recurring Subscription Micro-Refund Velocity',
    driftType: 'FEATURE_DRIFT',
    severity: 'LOW',
    transactionType: 'Micro-Authorizations / Subscriptions',
    geographicOrigin: 'Western Europe (UK / DE Gateway)',
    driftScore: 38,
    status: 'ACKNOWLEDGED',
    summary: 'Mild variation in recurring quarterly SaaS settlement disputes and automated reversal volume.',
    rootCause: 'Merchant scheduled subscription migration causing localized refund retry cascades.',
    psiScore: 0.12,
    klDivergence: 0.35,
    modelId: 'feast-stream-encoder-v3',
    affectedCohort: 'SaaS Subscription Recurring',
    hourlyTrend: [
      { time: '-60m', baseline: 5.0, observed: 5.1, deviationPct: 2 },
      { time: '-50m', baseline: 5.0, observed: 5.4, deviationPct: 8 },
      { time: '-40m', baseline: 5.0, observed: 5.9, deviationPct: 18 },
      { time: '-30m', baseline: 5.0, observed: 6.4, deviationPct: 28 },
      { time: '-20m', baseline: 5.0, observed: 6.8, deviationPct: 36 },
      { time: '-10m', baseline: 5.0, observed: 7.1, deviationPct: 42 },
      { time: 'Now', baseline: 5.0, observed: 7.2, deviationPct: 44 }
    ],
    metrics: [
      { name: 'Refund Velocity', baseline: '5.0/hr', current: '7.2/hr', deltaPercent: 44.0, unit: '/hr', severity: 'NORMAL' },
      { name: 'Chargeback Ratio', baseline: '0.45%', current: '0.78%', deltaPercent: 73.3, unit: '%', severity: 'NORMAL' }
    ],
    recommendedAction: 'Monitor merchant migration batch window through next 24-hour cycle.'
  },
  {
    id: 'DRIFT-2026-060',
    timestamp: Date.now() - 140 * 60 * 1000,
    title: 'Tor / Proxy Exit Node Ingress Surge',
    driftType: 'ADVERSARIAL_INJECTION',
    severity: 'CRITICAL',
    transactionType: 'Crypto / Fast Liquidity',
    geographicOrigin: 'Global Botnet / Tor Exit Cluster',
    driftScore: 85,
    status: 'ACTIVE',
    summary: 'Anonymized VPN subnet cycling through high-speed instant crypto off-ramp channels.',
    rootCause: 'Coordinated obfuscation layer executing rapid unverified wallet withdrawals.',
    psiScore: 0.52,
    klDivergence: 1.95,
    modelId: 'gemini-realtime-sentinel',
    affectedCohort: 'Instant Wallet Top-Up Gateways',
    hourlyTrend: [
      { time: '-60m', baseline: 1.8, observed: 2.0, deviationPct: 11 },
      { time: '-50m', baseline: 1.8, observed: 3.8, deviationPct: 111 },
      { time: '-40m', baseline: 1.8, observed: 8.2, deviationPct: 355 },
      { time: '-30m', baseline: 1.8, observed: 14.5, deviationPct: 705 },
      { time: '-20m', baseline: 1.8, observed: 21.0, deviationPct: 1066 },
      { time: '-10m', baseline: 1.8, observed: 27.6, deviationPct: 1433 },
      { time: 'Now', baseline: 1.8, observed: 31.4, deviationPct: 1644 }
    ],
    metrics: [
      { name: 'Tor/Proxy Ingress', baseline: '1.8%', current: '31.4%', deltaPercent: 1644.4, unit: '%', severity: 'SEVERE' },
      { name: 'Wallet Drain Speed', baseline: '$250/m', current: '$4,850/m', deltaPercent: 1840.0, unit: '$/m', severity: 'SEVERE' }
    ],
    recommendedAction: 'Enable strict proof-of-work challenge and block anonymous exit gateways on liquidity routes.'
  }
];

// Mini-chart component for individual alert cards
const DriftMiniChart: React.FC<{ alert: DriftNotificationAlert }> = ({ alert }) => {
  const data = alert.hourlyTrend || [];
  const isCritical = alert.severity === 'CRITICAL';
  const isHigh = alert.severity === 'HIGH';
  const strokeColor = isCritical ? '#f43f5e' : isHigh ? '#f59e0b' : '#3b82f6';
  const fillColor = isCritical ? 'rgba(244, 63, 94, 0.25)' : isHigh ? 'rgba(245, 158, 11, 0.25)' : 'rgba(59, 130, 246, 0.25)';

  if (data.length === 0) return null;

  return (
    <div className="h-16 w-full max-w-[200px] shrink-0 bg-black/40 rounded-xl p-1 border border-white/5 relative">
      <div className="absolute top-1 left-2 z-10 flex items-center gap-1 text-[8px] font-mono text-slate-400">
        <span>1h Trajectory</span>
        <span className={`font-bold ${isCritical ? 'text-rose-400' : isHigh ? 'text-amber-400' : 'text-blue-400'}`}>
          +{data[data.length - 1]?.deviationPct || 0}%
        </span>
      </div>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 12, right: 2, left: 2, bottom: 0 }}>
          <ReferenceLine y={data[0]?.baseline || 10} stroke="#64748b" strokeDasharray="2 2" strokeWidth={1} />
          <Area type="monotone" dataKey="observed" stroke={strokeColor} fill={fillColor} strokeWidth={1.5} dot={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

export const PatternDriftMonitor: React.FC<PatternDriftMonitorProps> = ({
  transactions,
  onTriggerAlert,
  onAddLog,
  onAddSecurityLog,
  onNavigateToView
}) => {
  const [baselineDays, setBaselineDays] = useState<number>(30);
  const [comparisonHours] = useState<number>(24);
  const [driftThreshold, setDriftThreshold] = useState<number>(60);
  const [analysis, setAnalysis] = useState<PatternDriftAnalysis | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isAlertBroadcasting, setIsAlertBroadcasting] = useState<boolean>(false);
  const [appliedInterdictions, setAppliedInterdictions] = useState<string[]>([]);
  const [selectedMetric, setSelectedMetric] = useState<PatternDriftMetric | null>(null);

  // Grouping and Filtering State for Drift Alerts
  const [driftAlerts, setDriftAlerts] = useState<DriftNotificationAlert[]>(INITIAL_MONITOR_DRIFT_ALERTS);
  const [groupBy, setGroupBy] = useState<DriftGroupingMode>('TRANSACTION_TYPE');
  const [alertSearchQuery, setAlertSearchQuery] = useState<string>('');
  const [selectedSeverityFilter, setSelectedSeverityFilter] = useState<string>('ALL');
  const [expandedGroupKeys, setExpandedGroupKeys] = useState<Record<string, boolean>>({
    'POS Terminal / Retail Travel': true,
    'Micro-Authorizations / Subscriptions': true,
    'CRITICAL': true,
    'East Asia & Pacific (CN / AS4837)': true
  });
  const [expandedAlertId, setExpandedAlertId] = useState<string | null>('DRIFT-2026-081');

  const runDriftScan = useCallback(async () => {
    setIsLoading(true);
    try {
      const result = await fetchPatternDriftAnalysis(transactions, baselineDays, comparisonHours);
      setAnalysis(result);
      if (onAddLog) {
        onAddLog(`PATTERN_DRIFT: AI drift evaluation completed. Score: ${result.overallDriftScore}% (${result.driftStatus}).`);
      }
      
      // Auto trigger security alert if drift exceeds threshold
      if (result.overallDriftScore >= driftThreshold && onTriggerAlert) {
        onTriggerAlert({
          type: TransactionStatus.FLAGGED,
          message: `🚨 AI PATTERN DRIFT DETECTED: 24h transactions deviated ${result.overallDriftScore}% from baseline profile (${result.driftStatus}).`,
          severity: result.overallDriftScore >= 75 ? 'CRITICAL' : 'HIGH',
          riskScore: result.overallDriftScore,
          reasons: [
            result.rootCauseAnalysis,
            `Baseline Window: ${baselineDays} days | 24h Sample Size: ${result.sampleCount24h}`
          ]
        });
      }
    } catch (err) {
      console.error("Pattern drift scan error:", err);
    } finally {
      setIsLoading(false);
    }
  }, [transactions, baselineDays, comparisonHours, driftThreshold, onAddLog, onTriggerAlert]);

  useEffect(() => {
    runDriftScan();
  }, [runDriftScan]);

  const handleApplyInterdiction = (actionText: string) => {
    if (!appliedInterdictions.includes(actionText)) {
      setAppliedInterdictions(prev => [...prev, actionText]);
      if (onAddLog) {
        onAddLog(`DRIFT_INTERDICTION_ENFORCED: ${actionText}`);
      }
      if (onAddSecurityLog) {
        onAddSecurityLog('POLICY_ENFORCED', 'WARNING', `Pattern drift interdiction enforced: ${actionText}`);
      }
    }
  };

  const handleManualBroadcast = () => {
    if (!analysis) return;
    setIsAlertBroadcasting(true);
    setTimeout(() => {
      if (onTriggerAlert) {
        onTriggerAlert({
          type: TransactionStatus.FLAGGED,
          message: `MANUAL OPS BROADCAST: Pattern Drift Alert (${analysis.overallDriftScore}% Score) sent to all duty threat analysts.`,
          severity: 'CRITICAL',
          riskScore: analysis.overallDriftScore,
          reasons: [analysis.rootCauseAnalysis]
        });
      }
      if (onAddLog) {
        onAddLog(`OPS_BROADCAST: Pattern drift alert broadcasted manually to SOC operations.`);
      }
      setIsAlertBroadcasting(false);
    }, 600);
  };

  // Helper for status colors
  const getStatusStyle = (status: string) => {
    switch (status) {
      case 'Critical Anomaly':
        return { bg: 'bg-rose-500/10', border: 'border-rose-500/30', text: 'text-rose-400', badge: 'bg-rose-500 text-black' };
      case 'Significant Drift':
        return { bg: 'bg-amber-500/10', border: 'border-amber-500/30', text: 'text-amber-400', badge: 'bg-amber-500 text-black' };
      case 'Minor Drift':
        return { bg: 'bg-blue-500/10', border: 'border-blue-500/30', text: 'text-blue-400', badge: 'bg-blue-500 text-white' };
      default:
        return { bg: 'bg-emerald-500/10', border: 'border-emerald-500/30', text: 'text-emerald-400', badge: 'bg-emerald-500 text-black' };
    }
  };

  const getDevBadge = (level: 'Normal' | 'Moderate' | 'Severe') => {
    if (level === 'Severe') return 'bg-rose-500/20 text-rose-400 border-rose-500/30';
    if (level === 'Moderate') return 'bg-amber-500/20 text-amber-400 border-amber-500/30';
    return 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30';
  };

  // Radar data preparation
  const radarData = analysis?.metrics ? analysis.metrics.map(m => {
    const baseNorm = Math.min(100, Math.max(10, m.baselineValue));
    const currNorm = Math.min(100, Math.max(10, m.current24hValue));
    return {
      subject: m.metricName.replace('Transaction', 'Tx').replace('Ratio', '%').replace('Average', 'Avg'),
      Baseline: baseNorm,
      Current24h: currNorm,
      fullMark: 100
    };
  }) : [];

  const statusStyle = getStatusStyle(analysis?.driftStatus || 'Stable');

  // Filtered alerts
  const filteredAlerts = useMemo(() => {
    return driftAlerts.filter(alert => {
      if (selectedSeverityFilter !== 'ALL' && alert.severity !== selectedSeverityFilter) {
        return false;
      }
      if (alertSearchQuery.trim()) {
        const q = alertSearchQuery.toLowerCase().trim();
        const matchTitle = alert.title.toLowerCase().includes(q);
        const matchSummary = alert.summary.toLowerCase().includes(q);
        const matchRoot = alert.rootCause.toLowerCase().includes(q);
        const matchTxType = alert.transactionType?.toLowerCase().includes(q);
        const matchGeo = alert.geographicOrigin?.toLowerCase().includes(q);
        const matchCohort = alert.affectedCohort?.toLowerCase().includes(q);
        const matchId = alert.id.toLowerCase().includes(q);
        if (!matchTitle && !matchSummary && !matchRoot && !matchTxType && !matchGeo && !matchCohort && !matchId) {
          return false;
        }
      }
      return true;
    });
  }, [driftAlerts, selectedSeverityFilter, alertSearchQuery]);

  // Grouping logic based on selected toggle mode (Transaction Type, Severity, Geographic Origin, or None)
  interface AlertCluster {
    key: string;
    title: string;
    groupType: DriftGroupingMode;
    icon: React.ReactNode;
    alerts: DriftNotificationAlert[];
    highestSeverity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW';
    avgDriftScore: number;
    maxPsi: number;
    vectorSummary: string;
  }

  const alertClusters = useMemo<AlertCluster[]>(() => {
    if (groupBy === 'NONE') {
      return [{
        key: 'all_alerts',
        title: 'All Active Drift Alerts Stream (Ungrouped)',
        groupType: 'NONE',
        icon: <Layers className="w-4 h-4 text-emerald-400" />,
        alerts: filteredAlerts,
        highestSeverity: filteredAlerts.some(a => a.severity === 'CRITICAL') ? 'CRITICAL' : filteredAlerts.some(a => a.severity === 'HIGH') ? 'HIGH' : 'MEDIUM',
        avgDriftScore: filteredAlerts.length > 0 ? Math.round(filteredAlerts.reduce((acc, a) => acc + a.driftScore, 0) / filteredAlerts.length) : 0,
        maxPsi: filteredAlerts.length > 0 ? Math.max(...filteredAlerts.map(a => a.psiScore || 0)) : 0,
        vectorSummary: 'Consolidated stream of all monitored drift telemetry events.'
      }];
    }

    const clusterMap: Record<string, DriftNotificationAlert[]> = {};

    filteredAlerts.forEach(alert => {
      let groupKey = 'Other / Unclassified';
      if (groupBy === 'TRANSACTION_TYPE') {
        groupKey = alert.transactionType || alert.affectedCohort || 'Generic Transactions';
      } else if (groupBy === 'SEVERITY') {
        groupKey = alert.severity;
      } else if (groupBy === 'GEO_ORIGIN') {
        groupKey = alert.geographicOrigin || 'Global / Distributed';
      }

      if (!clusterMap[groupKey]) {
        clusterMap[groupKey] = [];
      }
      clusterMap[groupKey].push(alert);
    });

    return Object.entries(clusterMap).map(([key, alerts]) => {
      let icon = <CreditCard className="w-4 h-4 text-indigo-400" />;
      let title = key;

      if (groupBy === 'TRANSACTION_TYPE') {
        icon = <CreditCard className="w-4 h-4 text-indigo-400" />;
      } else if (groupBy === 'SEVERITY') {
        if (key === 'CRITICAL') {
          icon = <ShieldAlert className="w-4 h-4 text-rose-500" />;
          title = 'Critical Severity Incidents (Score ≥ 75%)';
        } else if (key === 'HIGH') {
          icon = <AlertTriangle className="w-4 h-4 text-amber-500" />;
          title = 'High Risk Drift Anomalies (Score 50-74%)';
        } else if (key === 'MEDIUM') {
          icon = <Activity className="w-4 h-4 text-blue-400" />;
          title = 'Moderate / Medium Deviations';
        } else {
          icon = <ShieldCheck className="w-4 h-4 text-emerald-400" />;
          title = 'Low Risk Advisories';
        }
      } else if (groupBy === 'GEO_ORIGIN') {
        icon = <Globe className="w-4 h-4 text-emerald-400" />;
      }

      const isCrit = alerts.some(a => a.severity === 'CRITICAL');
      const isHi = alerts.some(a => a.severity === 'HIGH');
      const highestSev: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' = isCrit ? 'CRITICAL' : isHi ? 'HIGH' : 'MEDIUM';
      const avgScore = Math.round(alerts.reduce((acc, a) => acc + a.driftScore, 0) / alerts.length);
      const maxPsi = Math.max(...alerts.map(a => a.psiScore || 0));

      const commonRoots = Array.from(new Set(alerts.map(a => a.driftType.replace(/_/g, ' ')))).join(', ');

      return {
        key,
        title,
        groupType: groupBy,
        icon,
        alerts,
        highestSeverity: highestSev,
        avgDriftScore: avgScore,
        maxPsi,
        vectorSummary: `Identified across ${alerts.length} alert vectors (${commonRoots})`
      };
    });
  }, [filteredAlerts, groupBy]);

  // Alert Fatigue reduction metric
  const rawAlertCount = filteredAlerts.length;
  const clusterCount = alertClusters.length;
  const fatigueReductionPct = groupBy !== 'NONE' && rawAlertCount > 1 
    ? Math.max(0, Math.round(((rawAlertCount - clusterCount) / rawAlertCount) * 100))
    : 0;

  // Toggle cluster expansion
  const toggleGroupExpand = (key: string) => {
    setExpandedGroupKeys(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  // Batch acknowledge a whole cluster
  const handleAcknowledgeCluster = (cluster: AlertCluster, e: React.MouseEvent) => {
    e.stopPropagation();
    const alertIds = new Set(cluster.alerts.map(a => a.id));
    setDriftAlerts(prev => prev.map(a => alertIds.has(a.id) ? { ...a, status: 'ACKNOWLEDGED' } : a));
    if (onAddLog) {
      onAddLog(`DRIFT_GROUP_ACKNOWLEDGED: Batch acknowledged ${cluster.alerts.length} alerts in cluster "${cluster.title}"`);
    }
  };

  // Batch apply mitigation
  const handleApplyClusterMitigation = (cluster: AlertCluster, e: React.MouseEvent) => {
    e.stopPropagation();
    const alertIds = new Set(cluster.alerts.map(a => a.id));
    const firstAction = cluster.alerts[0]?.recommendedAction || 'Enforce group velocity guardrail';
    setDriftAlerts(prev => prev.map(a => alertIds.has(a.id) ? { ...a, status: 'INVESTIGATING', appliedInterdiction: firstAction } : a));
    handleApplyInterdiction(firstAction);
    if (onAddLog) {
      onAddLog(`BATCH_MITIGATION_APPLIED: Cluster "${cluster.title}" -> "${firstAction}"`);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* Top Banner & Control Center */}
      <div className="bg-black/40 backdrop-blur-md border border-white/10 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-bl from-blue-500/10 via-emerald-500/5 to-transparent blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <div className="p-2.5 rounded-2xl bg-gradient-to-br from-blue-500/20 to-emerald-500/20 border border-blue-500/30 shadow-lg">
                <Activity className="w-5 h-5 text-blue-400 animate-pulse" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-black uppercase text-white tracking-wider">AI Pattern Drift Monitor</h2>
                  <span className={`px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border ${statusStyle.bg} ${statusStyle.border} ${statusStyle.text}`}>
                    {analysis?.driftStatus || 'CALCULATING'}
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 uppercase font-bold tracking-widest mt-0.5">
                  24-Hour Transaction Profile vs. {baselineDays}-Day Historical Behavioral Baseline
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Baseline Horizon Controls */}
            <div className="flex items-center bg-white/5 border border-white/10 rounded-2xl p-1">
              <span className="text-[9px] font-black uppercase tracking-wider text-slate-500 px-3">Baseline:</span>
              {[7, 14, 30].map(days => (
                <button
                  key={days}
                  onClick={() => setBaselineDays(days)}
                  className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                    baselineDays === days
                      ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {days}D
                </button>
              ))}
            </div>

            {/* Threshold Selector */}
            <div className="flex items-center bg-white/5 border border-white/10 rounded-2xl p-1">
              <span className="text-[9px] font-black uppercase tracking-wider text-slate-500 px-3">Alert Limit:</span>
              {[40, 60, 80].map(thresh => (
                <button
                  key={thresh}
                  onClick={() => setDriftThreshold(thresh)}
                  className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all ${
                    driftThreshold === thresh
                      ? 'bg-amber-500 text-black shadow-md shadow-amber-500/20'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {thresh}%
                </button>
              ))}
            </div>

            {/* Manual Scan Button */}
            <button
              onClick={runDriftScan}
              disabled={isLoading}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-black text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50 shadow-lg shadow-emerald-500/20"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              {isLoading ? 'Scanning Drift...' : 'Recalculate Drift'}
            </button>

            {/* Broadcast Security Alert Button */}
            <button
              onClick={handleManualBroadcast}
              disabled={isAlertBroadcasting}
              className="flex items-center gap-2 px-5 py-3 rounded-2xl bg-rose-500/20 hover:bg-rose-500 text-rose-400 hover:text-white border border-rose-500/30 text-[10px] font-black uppercase tracking-widest transition-all active:scale-95 disabled:opacity-50"
            >
              <Bell className="w-3.5 h-3.5" />
              {isAlertBroadcasting ? 'Broadcasting...' : 'Broadcast Ops Alert'}
            </button>
          </div>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Overall Drift Score */}
        <div className="bg-black/40 border border-white/10 rounded-3xl p-5 relative overflow-hidden">
          <div className="flex justify-between items-start mb-3">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">Overall Pattern Drift</span>
            <Sparkles className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className={`text-3xl font-black ${statusStyle.text}`}>
              {analysis?.overallDriftScore || 0}%
            </span>
            <span className="text-[10px] font-bold text-slate-400 uppercase">
              Score
            </span>
          </div>
          <div className="mt-3 h-2 w-full bg-black/60 rounded-full overflow-hidden border border-white/5">
            <div 
              className={`h-full transition-all duration-1000 ${
                (analysis?.overallDriftScore || 0) >= 75 ? 'bg-rose-500 shadow-rose-500/50' : 
                (analysis?.overallDriftScore || 0) >= 55 ? 'bg-amber-500 shadow-amber-500/50' : 'bg-emerald-500 shadow-emerald-500/50'
              }`} 
              style={{ width: `${analysis?.overallDriftScore || 0}%` }}
            />
          </div>
          <div className="flex justify-between items-center mt-2 text-[8px] font-black uppercase text-slate-500">
            <span>Threshold: {driftThreshold}%</span>
            <span>{analysis?.overallDriftScore && analysis.overallDriftScore >= driftThreshold ? 'ALERT TRIGGERED' : 'WITHIN BOUNDS'}</span>
          </div>
        </div>

        {/* Severely Deviated Metrics Count */}
        <div className="bg-black/40 border border-white/10 rounded-3xl p-5 relative overflow-hidden">
          <div className="flex justify-between items-start mb-3">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">Deviated Metrics</span>
            <AlertTriangle className="w-4 h-4 text-amber-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-amber-400">
              {analysis?.metrics?.filter(m => m.deviationLevel === 'Severe' || m.deviationLevel === 'Moderate').length || 0}
            </span>
            <span className="text-[10px] font-bold text-slate-400 uppercase">
              / {analysis?.metrics?.length || 6} Vectors
            </span>
          </div>
          <p className="text-[9px] text-slate-500 mt-2">
            {analysis?.metrics?.filter(m => m.deviationLevel === 'Severe').length || 0} Critical / Severe Deviations
          </p>
        </div>

        {/* Sample Window Evaluation */}
        <div className="bg-black/40 border border-white/10 rounded-3xl p-5 relative overflow-hidden">
          <div className="flex justify-between items-start mb-3">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">24h Sample Size</span>
            <Users className="w-4 h-4 text-blue-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-blue-400">
              {analysis?.sampleCount24h || transactions.length}
            </span>
            <span className="text-[10px] font-bold text-slate-400 uppercase">
              TXs
            </span>
          </div>
          <p className="text-[9px] text-slate-500 mt-2">
            Baseline Window: {analysis?.sampleCountBaseline || transactions.length * 5} Historical TXs
          </p>
        </div>

        {/* Alert Fatigue Reduction & Grouping KPI */}
        <div className="bg-black/40 border border-white/10 rounded-3xl p-5 relative overflow-hidden">
          <div className="flex justify-between items-start mb-3">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">Alert Fatigue Reducer</span>
            <FolderTree className="w-4 h-4 text-indigo-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-3xl font-black text-indigo-400">
              {fatigueReductionPct > 0 ? `-${fatigueReductionPct}%` : `${clusterCount} Clust.`}
            </span>
            <span className="text-[10px] font-bold text-slate-400 uppercase">
              Fatigue
            </span>
          </div>
          <p className="text-[9px] text-slate-400 mt-2">
            {rawAlertCount} alerts condensed into {clusterCount} actionable triage clusters
          </p>
        </div>
      </div>

      {/* AI Forensic Diagnosis & Root Cause Analysis */}
      {analysis && (
        <div className="bg-gradient-to-r from-blue-950/40 via-emerald-950/30 to-black/60 border border-white/10 rounded-3xl p-6 shadow-2xl relative">
          <div className="flex items-center justify-between mb-4 border-b border-white/10 pb-4">
            <div className="flex items-center gap-2">
              <BrainCircuit className="w-5 h-5 text-emerald-400" />
              <h3 className="text-xs font-black uppercase text-white tracking-widest">
                AI Pattern Drift Forensic Diagnosis
              </h3>
            </div>
            <span className="text-[9px] font-mono text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20">
              Gemini 2.5 Flash Synthesis
            </span>
          </div>

          <p className="text-xs text-slate-300 font-medium leading-relaxed mb-5">
            {analysis.rootCauseAnalysis}
          </p>

          <div className="space-y-3">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-400 block">
              Recommended Dynamic Interdictions
            </span>
            <div className="flex flex-wrap gap-2">
              {analysis.recommendedInterdictions.map((rec, idx) => {
                const isEnforced = appliedInterdictions.includes(rec);
                return (
                  <button
                    key={idx}
                    onClick={() => handleApplyInterdiction(rec)}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all border ${
                      isEnforced
                        ? 'bg-emerald-500 text-black border-emerald-400 shadow-md shadow-emerald-500/20'
                        : 'bg-white/5 hover:bg-white/10 text-slate-300 border-white/10 hover:border-emerald-500/40'
                    }`}
                  >
                    {isEnforced ? <CheckCircle2 className="w-3.5 h-3.5 text-black" /> : <Zap className="w-3.5 h-3.5 text-amber-400" />}
                    <span>{rec}</span>
                    {isEnforced && <span className="text-[8px] bg-black/20 px-1.5 py-0.5 rounded font-mono">ACTIVE</span>}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 🚀 PATTERN DRIFT ALERTS WITH INTERACTIVE GROUPING TOGGLE SECTION */}
      {/* ========================================================================= */}
      <section className="bg-white/5 border border-white/10 rounded-3xl overflow-hidden shadow-2xl" id="pattern-drift-alerts-grouped-section">
        {/* Section Header */}
        <div className="p-6 border-b border-white/5 bg-gradient-to-r from-indigo-500/[0.06] via-transparent to-amber-500/[0.04] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shadow-lg shadow-indigo-500/10">
              <FolderTree className="w-5 h-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2.5">
                <h3 className="text-sm font-black uppercase tracking-wider text-white">
                  Pattern Drift Alert Clusters & Intelligence Feed
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  {rawAlertCount} Incidents • {clusterCount} Clusters
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-medium mt-0.5">
                Intelligently cluster similar anomaly vectors to mitigate analyst fatigue and accelerate batch interdictions.
              </p>
            </div>
          </div>

          {/* Grouping Toggle Selector Buttons */}
          <div className="flex items-center gap-1.5 p-1 bg-black/50 border border-white/15 rounded-2xl" id="drift-grouping-mode-toggle">
            <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 px-2 flex items-center gap-1">
              <SlidersHorizontal className="w-3 h-3 text-indigo-400" /> Group By:
            </span>

            <button
              onClick={() => setGroupBy('TRANSACTION_TYPE')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                groupBy === 'TRANSACTION_TYPE'
                  ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
              id="drift-group-by-tx-type-btn"
              title="Group by Transaction Type (e.g., POS, Wire, Micro-Deposit, E-Commerce)"
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Transaction Type</span>
            </button>

            <button
              onClick={() => setGroupBy('SEVERITY')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                groupBy === 'SEVERITY'
                  ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/30 font-black'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
              id="drift-group-by-severity-btn"
              title="Group by Alert Severity (Critical, High, Medium, Low)"
            >
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Severity</span>
            </button>

            <button
              onClick={() => setGroupBy('GEO_ORIGIN')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                groupBy === 'GEO_ORIGIN'
                  ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/30 font-black'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
              id="drift-group-by-geo-origin-btn"
              title="Group by Geographic Origin & Subnet Region"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Geographic Origin</span>
            </button>

            <button
              onClick={() => setGroupBy('NONE')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                groupBy === 'NONE'
                  ? 'bg-white/20 text-white shadow-sm'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
              id="drift-group-by-none-btn"
              title="Ungrouped flat alert stream"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Ungrouped</span>
            </button>
          </div>
        </div>

        {/* Filter and Search Bar for Alerts */}
        <div className="p-4 border-b border-white/5 bg-white/[0.01] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-[260px] flex-wrap">
            {/* Severity Quick Filters */}
            <div className="flex items-center gap-1.5 p-1 bg-black/40 border border-white/10 rounded-2xl">
              {['ALL', 'CRITICAL', 'HIGH', 'LOW'].map(sev => {
                const isSelected = selectedSeverityFilter === sev;
                const count = sev === 'ALL' ? driftAlerts.length : driftAlerts.filter(a => a.severity === sev).length;
                return (
                  <button
                    key={sev}
                    onClick={() => setSelectedSeverityFilter(sev)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                      isSelected
                        ? sev === 'CRITICAL'
                          ? 'bg-rose-500 text-white'
                          : sev === 'HIGH'
                          ? 'bg-amber-500 text-black font-black'
                          : sev === 'LOW'
                          ? 'bg-blue-500 text-white'
                          : 'bg-white/20 text-white'
                        : 'text-slate-400 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <span>{sev}</span>
                    <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded bg-black/30">
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Pattern Search Input */}
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="w-3.5 h-3.5 text-amber-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={alertSearchQuery}
                onChange={(e) => setAlertSearchQuery(e.target.value)}
                placeholder="Search transaction type, geo subnet, error message, root cause..."
                className="w-full bg-black/50 border border-white/10 focus:border-indigo-500/50 rounded-xl pl-9 pr-8 py-1.5 text-xs text-white placeholder-slate-400 focus:outline-none"
                id="pattern-drift-alert-search-input"
              />
              {alertSearchQuery && (
                <button
                  onClick={() => setAlertSearchQuery('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          </div>

          {/* Fatigue Reduction Efficiency Badge */}
          {fatigueReductionPct > 0 && (
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-indigo-400 animate-spin" />
              <span>Analyst Fatigue Reduced by <strong>{fatigueReductionPct}%</strong></span>
            </div>
          )}
        </div>

        {/* Grouped Clusters Accordion Feed */}
        <div className="divide-y divide-white/5 max-h-[750px] overflow-y-auto custom-scrollbar p-4 space-y-4">
          {alertClusters.length > 0 ? (
            alertClusters.map((cluster) => {
              const isExpanded = expandedGroupKeys[cluster.key] ?? true;
              const isCriticalCluster = cluster.highestSeverity === 'CRITICAL';
              const isHighCluster = cluster.highestSeverity === 'HIGH';

              return (
                <div
                  key={cluster.key}
                  className={`rounded-2xl border transition-all overflow-hidden ${
                    isCriticalCluster 
                      ? 'bg-gradient-to-r from-rose-950/20 via-black/40 to-black/40 border-rose-500/30' 
                      : isHighCluster 
                      ? 'bg-gradient-to-r from-amber-950/20 via-black/40 to-black/40 border-amber-500/30'
                      : 'bg-black/30 border-white/10'
                  }`}
                >
                  {/* Group Header Bar */}
                  <div
                    onClick={() => toggleGroupExpand(cluster.key)}
                    className="p-4 cursor-pointer hover:bg-white/[0.02] flex flex-wrap items-center justify-between gap-3 select-none"
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-xl border ${
                        isCriticalCluster ? 'bg-rose-500/20 border-rose-500/30 text-rose-400' :
                        isHighCluster ? 'bg-amber-500/20 border-amber-500/30 text-amber-400' :
                        'bg-indigo-500/20 border-indigo-500/30 text-indigo-400'
                      }`}>
                        {cluster.icon}
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="text-xs font-black uppercase tracking-wider text-white">
                            {cluster.title}
                          </h4>
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-black uppercase ${
                            isCriticalCluster ? 'bg-rose-500 text-white' :
                            isHighCluster ? 'bg-amber-500 text-black' :
                            'bg-blue-500 text-white'
                          }`}>
                            {cluster.alerts.length} {cluster.alerts.length === 1 ? 'Alert' : 'Alerts Grouped'}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400 bg-white/5 px-2 py-0.5 rounded border border-white/5">
                            Avg Drift: <strong className="text-white">{cluster.avgDriftScore}%</strong>
                          </span>
                          {cluster.maxPsi > 0 && (
                            <span className="text-[10px] font-mono text-slate-400 bg-white/5 px-2 py-0.5 rounded border border-white/5">
                              Peak PSI: <strong className={cluster.maxPsi >= 0.25 ? 'text-rose-400' : 'text-amber-400'}>{cluster.maxPsi.toFixed(2)}</strong>
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                          {cluster.vectorSummary}
                        </p>
                      </div>
                    </div>

                    {/* Batch Actions & Expand Indicator */}
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => handleAcknowledgeCluster(cluster, e)}
                        className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-slate-300 hover:text-white bg-white/5 hover:bg-white/10 border border-white/10 transition-all"
                        title="Acknowledge all alerts in this cluster"
                      >
                        Acknowledge All ({cluster.alerts.length})
                      </button>

                      <button
                        onClick={(e) => handleApplyClusterMitigation(cluster, e)}
                        className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-[10px] font-black text-black bg-amber-400 hover:bg-amber-300 transition-all shadow-sm"
                        title="Apply primary dynamic interdiction to all alerts in cluster"
                      >
                        <Zap className="w-3 h-3 text-black" />
                        <span>Batch Interdiction</span>
                      </button>

                      <div className="p-1 rounded-lg bg-white/5 text-slate-400">
                        {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                      </div>
                    </div>
                  </div>

                  {/* Expanded Alert List Inside Group */}
                  {isExpanded && (
                    <div className="border-t border-white/5 divide-y divide-white/5 bg-black/40">
                      {cluster.alerts.map((alert) => {
                        const isCardExpanded = expandedAlertId === alert.id;
                        const isCrit = alert.severity === 'CRITICAL';
                        const isHi = alert.severity === 'HIGH';

                        return (
                          <div
                            key={alert.id}
                            className="p-4 hover:bg-white/[0.02] transition-colors"
                          >
                            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                              {/* Left Meta & Description */}
                              <div className="flex-1 space-y-2">
                                <div className="flex items-center gap-2.5 flex-wrap">
                                  <span className="text-[11px] font-mono font-bold text-slate-400 bg-white/5 px-2 py-0.5 rounded border border-white/5">
                                    {alert.id}
                                  </span>
                                  <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                                    isCrit ? 'bg-rose-500 text-white' : isHi ? 'bg-amber-500 text-black' : 'bg-blue-500 text-white'
                                  }`}>
                                    {alert.severity}
                                  </span>
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300 bg-white/5 px-2 py-0.5 rounded">
                                    {alert.driftType.replace(/_/g, ' ')}
                                  </span>
                                  {alert.transactionType && (
                                    <span className="text-[10px] text-indigo-300 bg-indigo-500/10 px-2 py-0.5 rounded border border-indigo-500/20 flex items-center gap-1">
                                      <CreditCard className="w-3 h-3" /> {alert.transactionType}
                                    </span>
                                  )}
                                  {alert.geographicOrigin && (
                                    <span className="text-[10px] text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 flex items-center gap-1">
                                      <MapPin className="w-3 h-3" /> {alert.geographicOrigin}
                                    </span>
                                  )}
                                  <span className="text-[10px] font-mono text-slate-500">
                                    <Clock className="w-3 h-3 inline mr-1" />
                                    {new Date(alert.timestamp).toLocaleTimeString()}
                                  </span>
                                </div>

                                <h5 className="text-xs font-black text-white">
                                  {alert.title}
                                </h5>

                                <p className="text-[11px] text-slate-300 leading-relaxed font-medium">
                                  {alert.summary}
                                </p>

                                <div className="text-[10px] text-slate-400 bg-black/50 p-2 rounded-xl border border-white/5">
                                  <strong className="text-slate-300">Root Cause:</strong> {alert.rootCause}
                                </div>
                              </div>

                              {/* Right: 1h Trajectory Mini-Chart & Deviation KPI */}
                              <div className="flex items-center gap-3 shrink-0">
                                <DriftMiniChart alert={alert} />

                                <div className="text-right min-w-[80px]">
                                  <div className="text-lg font-black font-mono text-white">
                                    {alert.driftScore}%
                                  </div>
                                  <div className="text-[9px] font-bold uppercase text-slate-500">
                                    Drift Deviation
                                  </div>
                                  <button
                                    onClick={() => setExpandedAlertId(isCardExpanded ? null : alert.id)}
                                    className="mt-1.5 text-[10px] font-bold text-indigo-400 hover:text-indigo-300 uppercase tracking-wider flex items-center gap-1 ml-auto"
                                  >
                                    <span>{isCardExpanded ? 'Less' : 'Details'}</span>
                                    {isCardExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                  </button>
                                </div>
                              </div>
                            </div>

                            {/* Detailed Drill-Down Metrics when Expanded */}
                            {isCardExpanded && (
                              <div className="mt-4 pt-4 border-t border-white/5 grid grid-cols-1 md:grid-cols-2 gap-4 animate-in fade-in duration-300">
                                <div className="space-y-2">
                                  <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">
                                    Telemetry Vector Comparison (Baseline vs Current)
                                  </span>
                                  <div className="space-y-1.5">
                                    {alert.metrics.map((m, idx) => (
                                      <div key={idx} className="flex items-center justify-between text-[10px] bg-black/40 p-2 rounded-lg border border-white/5 font-mono">
                                        <span className="text-slate-300 font-sans">{m.name}</span>
                                        <div className="flex items-center gap-2">
                                          <span className="text-slate-500">Base: {m.baseline}</span>
                                          <ArrowRight className="w-2.5 h-2.5 text-slate-600" />
                                          <span className="text-white font-bold">Obs: {m.current}</span>
                                          <span className={`px-1.5 py-0.2 rounded font-bold ${
                                            m.deltaPercent > 0 ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'
                                          }`}>
                                            {m.deltaPercent > 0 ? `+${m.deltaPercent}%` : `${m.deltaPercent}%`}
                                          </span>
                                        </div>
                                      </div>
                                    ))}
                                  </div>
                                </div>

                                <div className="space-y-2 flex flex-col justify-between">
                                  <div>
                                    <span className="text-[9px] font-black uppercase tracking-wider text-slate-400 block mb-1">
                                      Recommended Action
                                    </span>
                                    <p className="text-[11px] text-amber-300/90 font-medium bg-amber-500/10 border border-amber-500/20 p-2.5 rounded-xl">
                                      {alert.recommendedAction}
                                    </p>
                                  </div>

                                  <div className="flex items-center justify-end gap-2 pt-2 flex-wrap">
                                    {onNavigateToView && (
                                      <button
                                        type="button"
                                        onClick={() => onNavigateToView('ML_RETRAINING')}
                                        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-500/20 hover:bg-blue-500/30 border border-blue-500/40 text-blue-200 text-[10px] font-bold transition-all"
                                      >
                                        <span>Retrain ML Models</span>
                                      </button>
                                    )}
                                    <button
                                      onClick={() => handleApplyInterdiction(alert.recommendedAction)}
                                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-black text-[10px] font-black uppercase tracking-wider transition-all"
                                    >
                                      <Zap className="w-3 h-3 text-black" />
                                      <span>Enforce Interdiction</span>
                                    </button>
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })
          ) : (
            <div className="text-center py-12 text-slate-500">
              <ShieldCheck className="w-8 h-8 mx-auto mb-2 opacity-30 text-emerald-400" />
              <p className="text-xs uppercase font-bold tracking-wider">No drift alerts matching filter parameters.</p>
            </div>
          )}
        </div>
      </section>

      {/* Visual Comparative Charts Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Radar Chart Component */}
        <div className="lg:col-span-6 bg-black/40 border border-white/10 rounded-3xl p-6 shadow-2xl flex flex-col justify-between">
          <div className="flex justify-between items-center mb-4 border-b border-white/5 pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-emerald-400" />
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-300">
                Behavioral Profile Deviation Radar
              </h3>
            </div>
            <span className="text-[8px] font-black uppercase text-slate-500 tracking-wider">
              30D Baseline vs 24H Current
            </span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart cx="50%" cy="50%" outerRadius="75%" data={radarData}>
                <PolarGrid stroke="#334155" />
                <PolarAngleAxis dataKey="subject" stroke="#94a3b8" tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }} />
                <PolarRadiusAxis angle={30} domain={[0, 100]} stroke="#475569" />
                <Radar name="Baseline (30D)" dataKey="Baseline" stroke="#10b981" fill="#10b981" fillOpacity={0.2} />
                <Radar name="Current (24H)" dataKey="Current24h" stroke="#f43f5e" fill="#f43f5e" fillOpacity={0.4} />
                <Legend wrapperStyle={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 700, paddingTop: '10px' }} />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Comparative Bar Chart Component */}
        <div className="lg:col-span-6 bg-black/40 border border-white/10 rounded-3xl p-6 shadow-2xl flex flex-col justify-between">
          <div className="flex justify-between items-center mb-4 border-b border-white/5 pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-blue-400" />
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-300">
                Metric Magnitude Shift Analysis
              </h3>
            </div>
            <span className="text-[8px] font-black uppercase text-slate-500 tracking-wider">
              Comparative Metrics
            </span>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analysis?.metrics || []} margin={{ top: 10, right: 10, left: -20, bottom: 25 }}>
                <XAxis 
                  dataKey="metricName" 
                  stroke="#64748b" 
                  tick={{ fill: '#94a3b8', fontSize: 8, fontWeight: 700 }} 
                  interval={0}
                  angle={-15}
                  textAnchor="end"
                />
                <YAxis stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 9 }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#0f172a', borderColor: '#334155', borderRadius: '12px', fontSize: '11px', fontWeight: 'bold' }}
                />
                <Bar name="Baseline" dataKey="baselineValue" fill="#059669" radius={[4, 4, 0, 0]} />
                <Bar name="24H Profile" dataKey="current24hValue" fill="#e11d48" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detailed Metric Deviation Breakdown Table */}
      <div className="bg-black/40 border border-white/10 rounded-3xl p-6 shadow-2xl">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-emerald-400" />
            <h3 className="text-xs font-black uppercase text-white tracking-widest">
              Detailed Pattern Metric Deviations (24h vs Baseline)
            </h3>
          </div>
          <span className="text-[9px] font-black uppercase tracking-widest text-slate-500">
            {analysis?.metrics?.length || 0} Monitored Parameters
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="text-[9px] uppercase text-slate-500 tracking-widest font-black border-b border-white/5 bg-white/[0.02]">
              <tr>
                <th className="py-3 px-4">Behavioral Metric Vector</th>
                <th className="py-3 px-4">Historical Baseline</th>
                <th className="py-3 px-4">Last 24 Hours</th>
                <th className="py-3 px-4">Shift %</th>
                <th className="py-3 px-4">Deviation Level</th>
                <th className="py-3 px-4">Metric Explanation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-xs font-medium">
              {analysis?.metrics.map((metric, idx) => (
                <tr 
                  key={idx} 
                  onClick={() => setSelectedMetric(metric)}
                  className="hover:bg-white/5 cursor-pointer transition-colors group"
                >
                  <td className="py-3.5 px-4 font-bold text-white flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500/50 group-hover:bg-emerald-400" />
                    {metric.metricName}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-slate-400">
                    {metric.unit === '$' ? `$${metric.baselineValue.toLocaleString()}` : `${metric.baselineValue}${metric.unit}`}
                  </td>
                  <td className="py-3.5 px-4 font-mono font-bold text-white">
                    {metric.unit === '$' ? `$${metric.current24hValue.toLocaleString()}` : `${metric.current24hValue}${metric.unit}`}
                  </td>
                  <td className="py-3.5 px-4 font-mono font-black">
                    <span className={metric.changePercentage > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                      {metric.changePercentage > 0 ? `+${metric.changePercentage}%` : `${metric.changePercentage}%`}
                    </span>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-wider border ${getDevBadge(metric.deviationLevel)}`}>
                      {metric.deviationLevel}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-[10px] text-slate-400 max-w-xs truncate">
                    {metric.description}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
