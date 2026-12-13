import React, { useState, useMemo } from 'react';
import { 
  Activity, 
  AlertTriangle, 
  TrendingUp, 
  ShieldAlert, 
  ShieldCheck, 
  Zap, 
  CheckCircle2, 
  RefreshCw, 
  SlidersHorizontal, 
  Sparkles, 
  Flame, 
  Radio, 
  ArrowUpRight, 
  ArrowDownRight, 
  Search, 
  ChevronDown, 
  ChevronUp, 
  Clock, 
  Cpu, 
  Lock, 
  Terminal, 
  UserCheck, 
  Users, 
  User, 
  UserPlus,
  X,
  Filter,
  LineChart as LineChartIcon
} from 'lucide-react';
import { 
  ResponsiveContainer, 
  AreaChart, 
  Area, 
  Line, 
  XAxis, 
  YAxis, 
  Tooltip, 
  ReferenceLine 
} from 'recharts';
import { Transaction, DriftNotificationAlert, DriftType, Analyst, Role, DriftHourlyDataPoint } from '../../types';
import { fetchPatternDriftAnalysis } from '../../services/geminiService';

export interface TeamMember {
  id: string;
  name: string;
  role: string;
  clearance: number;
  title: string;
}

const DEFAULT_TEAM_MEMBERS: TeamMember[] = [
  { id: 'camohg1@gmail.com', name: 'Camohg 1', role: 'Administrator', clearance: 5, title: 'Chief Security Officer' },
  { id: 'camohg2@gmail.com', name: 'Camohg 2', role: 'Auditor', clearance: 3, title: 'Compliance Overseer' },
  { id: 'camohg3@gmail.com', name: 'Camohg 3', role: 'Senior Analyst', clearance: 4, title: 'Senior Forensic Lead' },
  { id: 'lead-mlops@sentinel.internal', name: 'Elena Rostova', role: 'Analyst', clearance: 4, title: 'ML Pipeline & Drift Engineer' },
  { id: 'analyst-sec-ops@sentinel.internal', name: 'Devon Vance', role: 'Analyst', clearance: 3, title: 'L2 Anomaly Investigator' },
  { id: 'duty-triage@sentinel.internal', name: 'Marcus Thorne', role: 'Analyst', clearance: 2, title: 'SOC Incident Responder' }
];

interface DriftNotificationFeedProps {
  transactions: Transaction[];
  currentAnalyst?: Analyst | null;
  analysts?: Analyst[];
  onNavigateToPatternDrift?: () => void;
  onSelectTransaction?: (tx: Transaction) => void;
  onAddLog?: (msg: string) => void;
  onAddSecurityLog?: (event: string, severity: 'INFO' | 'WARNING' | 'CRITICAL', details: string) => void;
  className?: string;
  isCompact?: boolean;
}

// Generate 1-hour deviation timeline points if not provided
function getHourlyTrendForAlert(alert: DriftNotificationAlert): DriftHourlyDataPoint[] {
  if (alert.hourlyTrend && alert.hourlyTrend.length > 0) {
    return alert.hourlyTrend;
  }

  const times = ['-60m', '-50m', '-40m', '-30m', '-20m', '-10m', 'Now'];
  const baseline = 25.0;
  const score = alert.driftScore;

  const multipliers = [
    1.02,
    1.08,
    1.18 + (score > 70 ? 0.35 : 0.05),
    1.45 + (score > 70 ? 0.85 : 0.20),
    2.10 + (score > 70 ? 1.60 : 0.45),
    2.85 + (score > 70 ? 2.40 : 0.70),
    1.0 + (score / 100) * (score > 75 ? 5.2 : score > 50 ? 2.8 : 1.5)
  ];

  return times.map((t, idx) => {
    const mult = multipliers[idx];
    const obs = +(baseline * mult).toFixed(1);
    const base = baseline;
    const dev = Math.round(((obs - base) / base) * 100);
    return {
      time: t,
      observed: obs,
      baseline: base,
      deviationPct: dev
    };
  });
}

const INITIAL_DRIFT_ALERTS: DriftNotificationAlert[] = [
  {
    id: 'DRIFT-2026-081',
    timestamp: Date.now() - 4 * 60 * 1000,
    title: 'Adversarial High-Velocity Ticket Burst',
    driftType: 'VELOCITY_SURGE',
    severity: 'CRITICAL',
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
    id: 'DRIFT-2026-079',
    timestamp: Date.now() - 19 * 60 * 1000,
    title: 'Behavioral Feature Distribution Skew (Amount & Time Window)',
    driftType: 'DISTRIBUTION_SHIFT',
    severity: 'HIGH',
    driftScore: 72,
    status: 'INVESTIGATING',
    assignedAnalystId: 'lead-mlops@sentinel.internal',
    assignedAnalystName: 'Elena Rostova',
    assignedAt: Date.now() - 15 * 60 * 1000,
    summary: 'Population Stability Index (PSI: 0.36) breached critical threshold (0.25) across off-hours transactions.',
    rootCause: 'Significant shift towards nighttime e-commerce authorizations exceeding 3x nominal baseline.',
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
      { name: 'Mean Transaction Amount', baseline: '$180.00', current: '$640.50', deltaPercent: 255.8, unit: '$', severity: 'ELEVATED' }
    ],
    recommendedAction: 'Step up mandatory multi-factor biometric confirmation for transactions > $500 initiated between 01:00-05:00.'
  },
  {
    id: 'DRIFT-2026-074',
    timestamp: Date.now() - 65 * 60 * 1000,
    title: 'Model Prediction Confidence Degradation',
    driftType: 'CONCEPT_DRIFT',
    severity: 'MEDIUM',
    driftScore: 54,
    status: 'INVESTIGATING',
    assignedAnalystId: 'camohg3@gmail.com',
    assignedAnalystName: 'Camohg 3',
    assignedAt: Date.now() - 45 * 60 * 1000,
    summary: 'Ensemble model decision entropy increased by 28%, indicating emerging novel fraud signatures.',
    rootCause: 'Adversaries shifting from direct card theft to synthetic account layering schemes.',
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
      { name: 'Inconclusive Classification Ratio', baseline: '3.1%', current: '12.8%', deltaPercent: 312.9, unit: '%', severity: 'ELEVATED' }
    ],
    recommendedAction: 'Trigger retraining pipeline with latest 72h annotated ground-truth telemetry.'
  }
];

// Custom Recharts Tooltip for the Mini-Chart
const CustomMiniChartTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    const data = payload[0]?.payload as DriftHourlyDataPoint;
    const dev = data?.deviationPct ?? 0;
    const isPositive = dev > 0;
    return (
      <div className="bg-[#0b0f19]/95 border border-white/10 rounded-xl p-2.5 shadow-2xl backdrop-blur-md text-[10px] font-mono z-50">
        <div className="text-slate-400 font-bold mb-1.5 flex items-center justify-between gap-3 border-b border-white/5 pb-1">
          <span>Window: <strong className="text-white">{label}</strong></span>
          <span className={`font-black px-1.5 py-0.5 rounded text-[9px] ${isPositive ? 'bg-rose-500/20 text-rose-400' : 'bg-emerald-500/20 text-emerald-400'}`}>
            {isPositive ? `+${dev}%` : `${dev}%`}
          </span>
        </div>
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-3 text-slate-300">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-amber-400"></span>
              Observed:
            </span>
            <strong className="text-white font-bold">{data?.observed}</strong>
          </div>
          <div className="flex items-center justify-between gap-3 text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-slate-500"></span>
              Baseline:
            </span>
            <strong className="text-slate-300 font-bold">{data?.baseline}</strong>
          </div>
        </div>
      </div>
    );
  }
  return null;
};

// Mini-Chart Component visualizing transaction pattern deviation over the last hour
const DriftItemMiniChart: React.FC<{ alert: DriftNotificationAlert; isExpanded?: boolean }> = ({ alert, isExpanded = false }) => {
  const trendData = useMemo(() => getHourlyTrendForAlert(alert), [alert]);
  const isCritical = alert.severity === 'CRITICAL';
  const isHigh = alert.severity === 'HIGH';

  const strokeColor = isCritical ? '#f43f5e' : isHigh ? '#f59e0b' : '#3b82f6';
  const gradientId = `driftGradient-${alert.id}`;
  const peakDeviation = trendData[trendData.length - 1]?.deviationPct ?? alert.driftScore;

  return (
    <div 
      className="bg-black/40 border border-white/10 rounded-2xl p-3 flex flex-col justify-between relative overflow-hidden group/chart hover:border-white/20 transition-all"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Chart Header & Peak Deviation Badge */}
      <div className="flex items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-1.5">
          <LineChartIcon className={`w-3.5 h-3.5 ${isCritical ? 'text-rose-400' : isHigh ? 'text-amber-400' : 'text-blue-400'}`} />
          <span className="text-[10px] font-black uppercase tracking-wider text-slate-300">
            1-Hour Drift Trajectory
          </span>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-[9px] font-mono text-slate-500">Peak Delta:</span>
          <span className={`text-[10px] font-black font-mono px-1.5 py-0.5 rounded-md ${
            peakDeviation >= 100 ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
            peakDeviation >= 50 ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
            'bg-blue-500/20 text-blue-400 border border-blue-500/30'
          }`}>
            +{peakDeviation}%
          </span>
        </div>
      </div>

      {/* Recharts Area / Line Chart */}
      <div className="w-full h-[58px]">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={trendData} margin={{ top: 4, right: 4, left: 4, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor={strokeColor} stopOpacity={0.4} />
                <stop offset="95%" stopColor={strokeColor} stopOpacity={0.0} />
              </linearGradient>
            </defs>
            <XAxis dataKey="time" hide />
            <YAxis hide domain={['auto', 'auto']} />
            <Tooltip content={<CustomMiniChartTooltip />} />
            {/* Dashed Baseline Reference */}
            <Line 
              type="monotone" 
              dataKey="baseline" 
              stroke="#64748b" 
              strokeWidth={1.5} 
              strokeDasharray="3 3" 
              dot={false} 
              isAnimationActive={false}
            />
            {/* Observed Pattern Line & Area Gradient */}
            <Area 
              type="monotone" 
              dataKey="observed" 
              stroke={strokeColor} 
              strokeWidth={2} 
              fillOpacity={1} 
              fill={`url(#${gradientId})`}
              dot={{ r: 2, fill: strokeColor, stroke: '#000', strokeWidth: 1 }}
              activeDot={{ r: 4, fill: strokeColor, stroke: '#fff', strokeWidth: 1.5 }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Mini Legend Row */}
      <div className="flex items-center justify-between text-[9px] font-mono text-slate-500 mt-1 pt-1 border-t border-white/5">
        <span className="flex items-center gap-1">
          <span className="w-2 h-0.5 bg-slate-500 inline-block"></span>
          Baseline (30d)
        </span>
        <span className="flex items-center gap-1 font-bold text-slate-300">
          <span className="w-2 h-0.5 rounded-full inline-block" style={{ backgroundColor: strokeColor }}></span>
          Observed (Past 1h)
        </span>
      </div>
    </div>
  );
};

export const DriftNotificationFeed: React.FC<DriftNotificationFeedProps> = ({
  transactions,
  currentAnalyst,
  analysts = [],
  onNavigateToPatternDrift,
  onSelectTransaction,
  onAddLog,
  onAddSecurityLog,
  className = '',
  isCompact = false
}) => {
  const [alerts, setAlerts] = useState<DriftNotificationAlert[]>(INITIAL_DRIFT_ALERTS);
  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSeverity, setSelectedSeverity] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedType, setSelectedType] = useState<string>('ALL');
  const [selectedAssignmentFilter, setSelectedAssignmentFilter] = useState<string>('ALL');
  const [expandedAlertId, setExpandedAlertId] = useState<string | null>(alerts[0]?.id || null);
  const [activeJsonModalAlert, setActiveJsonModalAlert] = useState<DriftNotificationAlert | null>(null);

  // Consolidated list of assignable team members
  const teamMembersList = useMemo<TeamMember[]>(() => {
    if (analysts && analysts.length > 0) {
      const mapped = analysts.map(a => ({
        id: a.id,
        name: a.name,
        role: a.role || 'Analyst',
        clearance: a.clearance || 3,
        title: a.role === Role.ADMIN ? 'Chief Security Officer' : a.role === Role.AUDITOR ? 'Compliance Overseer' : a.role === Role.SENIOR_ANALYST ? 'Senior Analyst' : (a.roleLabel || 'Senior Forensic Lead')
      }));
      const ids = new Set(mapped.map(m => m.id));
      const filteredDefaults = DEFAULT_TEAM_MEMBERS.filter(d => !ids.has(d.id));
      return [...mapped, ...filteredDefaults];
    }
    return DEFAULT_TEAM_MEMBERS;
  }, [analysts]);

  // Run real-time AI Drift scan on transactions
  const handleRunAiScan = async () => {
    setIsScanning(true);
    if (onAddLog) onAddLog('AI_DRIFT_FEED: Running real-time telemetry distribution scan against 30-day baseline...');
    
    try {
      const result = await fetchPatternDriftAnalysis(transactions, 30, 24);
      
      const newAlertId = `DRIFT-${new Date().getFullYear()}-${Math.floor(100 + Math.random() * 900)}`;
      const severity: 'CRITICAL' | 'HIGH' | 'MEDIUM' | 'LOW' = 
        result.overallDriftScore >= 75 ? 'CRITICAL' : 
        result.overallDriftScore >= 50 ? 'HIGH' : 'MEDIUM';

      const convertedMetrics = result.metrics.map(m => ({
        name: m.metricName,
        baseline: m.baselineValue,
        current: m.current24hValue,
        deltaPercent: m.changePercentage,
        unit: m.unit,
        severity: (m.deviationLevel === 'Severe' ? 'SEVERE' : m.deviationLevel === 'Moderate' ? 'ELEVATED' : 'NORMAL') as any
      }));

      // Generate 1-hour deviation timeline for the scan
      const baselineVal = 20;
      const hourlyTrend: DriftHourlyDataPoint[] = [
        { time: '-60m', baseline: baselineVal, observed: +(baselineVal * 1.05).toFixed(1), deviationPct: 5 },
        { time: '-50m', baseline: baselineVal, observed: +(baselineVal * 1.15).toFixed(1), deviationPct: 15 },
        { time: '-40m', baseline: baselineVal, observed: +(baselineVal * 1.35).toFixed(1), deviationPct: 35 },
        { time: '-30m', baseline: baselineVal, observed: +(baselineVal * (1 + result.overallDriftScore / 180)).toFixed(1), deviationPct: Math.round(result.overallDriftScore * 0.55) },
        { time: '-20m', baseline: baselineVal, observed: +(baselineVal * (1 + result.overallDriftScore / 130)).toFixed(1), deviationPct: Math.round(result.overallDriftScore * 0.76) },
        { time: '-10m', baseline: baselineVal, observed: +(baselineVal * (1 + result.overallDriftScore / 110)).toFixed(1), deviationPct: Math.round(result.overallDriftScore * 0.90) },
        { time: 'Now', baseline: baselineVal, observed: +(baselineVal * (1 + result.overallDriftScore / 85)).toFixed(1), deviationPct: Math.round((result.overallDriftScore / 85) * 100) }
      ];

      const newAlert: DriftNotificationAlert = {
        id: newAlertId,
        timestamp: Date.now(),
        title: `AI Pattern Drift Alert: ${result.driftStatus}`,
        driftType: result.overallDriftScore > 70 ? 'CONCEPT_DRIFT' : 'FEATURE_DRIFT',
        severity,
        driftScore: result.overallDriftScore,
        status: 'ACTIVE',
        summary: result.rootCauseAnalysis,
        rootCause: `Detected in 24h evaluation window across ${result.sampleCount24h} transactions against baseline of ${result.sampleCountBaseline} historical records.`,
        psiScore: +(0.20 + (result.overallDriftScore / 250)).toFixed(3),
        klDivergence: +(0.60 + (result.overallDriftScore / 100)).toFixed(2),
        modelId: 'gemini-realtime-drift-sentinel',
        affectedCohort: 'Global 24h Transactions',
        hourlyTrend,
        metrics: convertedMetrics,
        recommendedAction: result.recommendedInterdictions[0] || 'Inspect anomalous feature subsets.'
      };

      setAlerts(prev => [newAlert, ...prev]);
      setExpandedAlertId(newAlert.id);

      if (onAddSecurityLog) {
        onAddSecurityLog('DRIFT_DETECTION_TRIGGERED', severity === 'CRITICAL' ? 'CRITICAL' : 'WARNING', `AI Drift Sentinel generated alert ${newAlert.id} (Score: ${newAlert.driftScore}%)`);
      }
      if (onAddLog) {
        onAddLog(`AI_DRIFT_ALERT_GENERATED: Alert ${newAlert.id} dispatched with score ${newAlert.driftScore}% (${result.driftStatus})`);
      }
    } catch (err) {
      console.error('Scan error:', err);
    } finally {
      setIsScanning(false);
    }
  };

  // Inject synthetic drift attack for analyst training / simulation
  const handleSimulateSyntheticDrift = () => {
    const attackScenarios: Array<{
      title: string;
      driftType: DriftType;
      severity: 'CRITICAL' | 'HIGH';
      driftScore: number;
      summary: string;
      rootCause: string;
      psi: number;
      kl: number;
      action: string;
      cohort: string;
    }> = [
      {
        title: 'Coordinated Micro-Deposit Layering Campaign',
        driftType: 'ADVERSARIAL_INJECTION',
        severity: 'CRITICAL',
        driftScore: 92,
        summary: 'Synchronized surge of $0.01 - $1.00 test authorizations from AS4837 (China Unicom) subnet.',
        rootCause: 'Botnet probe testing card validity across automated recurring billing gateways.',
        psi: 0.58,
        kl: 2.15,
        action: 'Enable adaptive honeypot challenge on authorizations < $2.00 from untrusted ASNs.',
        cohort: 'Low-Value Recurring Gateways'
      },
      {
        title: 'Geospatial Velocity Breach (Super-Sonic Ingress)',
        driftType: 'CROSS_BORDER_ANOMALY',
        severity: 'CRITICAL',
        driftScore: 85,
        summary: 'Physical card-present authorizations occurring across 3 distant continents within 45 minutes.',
        rootCause: 'Cloned card relay network executing simultaneous cash-out attempts at international ATMs.',
        psi: 0.44,
        kl: 1.82,
        action: 'Quarantine card tokens with velocity delta > 900 km/h and alert regional fraud desks.',
        cohort: 'Physical ATM / POS Clusters'
      },
      {
        title: 'Feature Store Embedding Shift (Token Vector Drift)',
        driftType: 'FEATURE_DRIFT',
        severity: 'HIGH',
        driftScore: 68,
        summary: 'Cosine distance of merchant descriptor embeddings deviated by 0.38 against historical 30d clusters.',
        rootCause: 'Merchant category code (MCC) evasion using newly minted shell merchant entities.',
        psi: 0.31,
        kl: 0.95,
        action: 'Route suspicious newly registered merchant volume to Tier-2 analyst queue.',
        cohort: 'Newly Formed Digital Storefronts'
      }
    ];

    const scenario = attackScenarios[Math.floor(Math.random() * attackScenarios.length)];
    const simId = `SIM-DRIFT-${Date.now().toString().slice(-4)}`;

    const simAlert: DriftNotificationAlert = {
      id: simId,
      timestamp: Date.now(),
      title: scenario.title,
      driftType: scenario.driftType,
      severity: scenario.severity,
      driftScore: scenario.driftScore,
      status: 'ACTIVE',
      summary: scenario.summary,
      rootCause: scenario.rootCause,
      psiScore: scenario.psi,
      klDivergence: scenario.kl,
      modelId: 'simulation-adversarial-sandbox',
      affectedCohort: scenario.cohort,
      recommendedAction: scenario.action,
      hourlyTrend: [
        { time: '-60m', baseline: 12.0, observed: 12.6, deviationPct: 5 },
        { time: '-50m', baseline: 12.0, observed: 14.8, deviationPct: 23 },
        { time: '-40m', baseline: 12.0, observed: 21.6, deviationPct: 80 },
        { time: '-30m', baseline: 12.0, observed: 35.4, deviationPct: 195 },
        { time: '-20m', baseline: 12.0, observed: 58.2, deviationPct: 385 },
        { time: '-10m', baseline: 12.0, observed: 82.0, deviationPct: 583 },
        { time: 'Now', baseline: 12.0, observed: 98.4, deviationPct: 720 }
      ],
      metrics: [
        { name: 'Drift Index (PSI)', baseline: 0.08, current: scenario.psi, deltaPercent: Math.round((scenario.psi / 0.08 - 1) * 100), unit: 'PSI', severity: 'SEVERE' },
        { name: 'Anomaly Cluster Density', baseline: '1.2%', current: `${Math.round(scenario.driftScore * 0.4)}%`, deltaPercent: 1200, unit: '%', severity: 'SEVERE' },
        { name: 'Decision Uncertainty', baseline: '4.5%', current: '38.2%', deltaPercent: 748, unit: '%', severity: 'SEVERE' }
      ]
    };

    setAlerts(prev => [simAlert, ...prev]);
    setExpandedAlertId(simAlert.id);

    if (onAddSecurityLog) {
      onAddSecurityLog('SYNTHETIC_DRIFT_INJECTED', scenario.severity, `Injected synthetic drift scenario: ${scenario.title}`);
    }
    if (onAddLog) {
      onAddLog(`SIMULATION: Injected pattern drift event ${simId} (Drift: ${scenario.driftScore}%)`);
    }
  };

  // Assign task to an analyst
  const handleAssignAnalyst = (alertId: string, analystId: string, e?: React.MouseEvent | React.ChangeEvent<HTMLSelectElement>) => {
    if (e) {
      e.stopPropagation();
    }

    const targetAnalyst = teamMembersList.find(m => m.id === analystId);
    const delegatorName = currentAnalyst?.name || 'Administrator';

    setAlerts(prev => prev.map(a => {
      if (a.id === alertId) {
        if (!analystId) {
          return {
            ...a,
            assignedAnalystId: undefined,
            assignedAnalystName: undefined,
            assignedAt: undefined
          };
        }
        return {
          ...a,
          assignedAnalystId: targetAnalyst?.id || analystId,
          assignedAnalystName: targetAnalyst?.name || analystId,
          assignedAt: Date.now(),
          status: a.status === 'ACTIVE' ? 'INVESTIGATING' : a.status
        };
      }
      return a;
    }));

    if (!analystId) {
      if (onAddLog) onAddLog(`UNASSIGNED: Drift investigation task for ${alertId} was unassigned.`);
      if (onAddSecurityLog) {
        onAddSecurityLog('DRIFT_TASK_UNASSIGNED', 'INFO', `Drift task ${alertId} unassigned by ${delegatorName}.`);
      }
      return;
    }

    const assignedName = targetAnalyst?.name || analystId;
    if (onAddLog) {
      onAddLog(`TASK_DELEGATION: Drift investigation ${alertId} delegated to ${assignedName} by ${delegatorName}.`);
    }
    if (onAddSecurityLog) {
      onAddSecurityLog(
        'DRIFT_INVESTIGATION_ASSIGNED',
        'INFO',
        `Admin ${delegatorName} delegated investigation of Drift Alert ${alertId} to analyst ${assignedName} (${targetAnalyst?.title || targetAnalyst?.role || 'Team Member'}).`
      );
    }
  };

  // Enforce interdiction policy
  const handleEnforceInterdiction = (alertId: string, actionText: string) => {
    setAlerts(prev => prev.map(a => {
      if (a.id === alertId) {
        return {
          ...a,
          status: 'INVESTIGATING',
          appliedInterdiction: actionText
        };
      }
      return a;
    }));

    if (onAddLog) {
      onAddLog(`INTERDICTION_ENFORCED: Policy applied for ${alertId} -> "${actionText}"`);
    }
    if (onAddSecurityLog) {
      onAddSecurityLog('POLICY_ENFORCED', 'WARNING', `Analyst applied drift mitigation: ${actionText}`);
    }
  };

  // Instantly mark as resolved and clear the notification from feed, logging to system security logs
  const handleMarkAsResolved = (alert: DriftNotificationAlert, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
    }

    const analystName = currentAnalyst?.name || 'Duty Analyst';
    
    // Clear notification instantly from active feed
    setAlerts(prev => prev.filter(a => a.id !== alert.id));

    // Log resolution to system security logs
    if (onAddSecurityLog) {
      onAddSecurityLog(
        'DRIFT_ALERT_RESOLVED',
        'INFO',
        `Drift Alert ${alert.id} ("${alert.title}") marked as resolved and cleared by analyst ${analystName}. Anomaly mitigation completed. Root cause: ${alert.rootCause || alert.summary}`
      );
    }

    // Log to audit stream
    if (onAddLog) {
      onAddLog(`RESOLVED: Drift notification ${alert.id} cleared from feed by ${analystName}.`);
    }
  };

  // Toggle acknowledge / resolve status
  const handleUpdateStatus = (alertId: string, nextStatus: 'ACTIVE' | 'ACKNOWLEDGED' | 'INVESTIGATING' | 'RESOLVED') => {
    setAlerts(prev => prev.map(a => {
      if (a.id === alertId) {
        return {
          ...a,
          status: nextStatus,
          acknowledgedBy: currentAnalyst?.name || 'Duty Analyst',
          acknowledgedAt: Date.now()
        };
      }
      return a;
    }));

    if (onAddLog) {
      onAddLog(`DRIFT_ALERT_STATUS_UPDATED: Alert ${alertId} transitioned to ${nextStatus}`);
    }
  };

  // Acknowledge all active alerts
  const handleAcknowledgeAll = () => {
    setAlerts(prev => prev.map(a => ({
      ...a,
      status: a.status === 'ACTIVE' ? 'ACKNOWLEDGED' : a.status,
      acknowledgedBy: currentAnalyst?.name || 'Duty Analyst',
      acknowledgedAt: Date.now()
    })));
    if (onAddLog) onAddLog('DRIFT_FEED: All active drift alerts acknowledged.');
  };

  // Filtered alerts
  const filteredAlerts = useMemo(() => {
    return alerts.filter(alert => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = alert.title.toLowerCase().includes(q);
        const matchesSummary = alert.summary.toLowerCase().includes(q);
        const matchesRootCause = alert.rootCause?.toLowerCase().includes(q);
        const matchesId = alert.id.toLowerCase().includes(q);
        const matchesCohort = alert.affectedCohort?.toLowerCase().includes(q);
        const matchesModel = alert.modelId?.toLowerCase().includes(q);
        const matchesDriftType = alert.driftType?.toLowerCase().replace(/_/g, ' ').includes(q);
        const matchesAction = alert.recommendedAction?.toLowerCase().includes(q) || alert.appliedInterdiction?.toLowerCase().includes(q);
        const matchesAssignee = alert.assignedAnalystName?.toLowerCase().includes(q);
        const matchesMetrics = alert.metrics?.some(m => 
          m.name.toLowerCase().includes(q) || 
          String(m.baseline).toLowerCase().includes(q) || 
          String(m.current).toLowerCase().includes(q) ||
          m.unit?.toLowerCase().includes(q) ||
          m.severity?.toLowerCase().includes(q)
        );

        if (!matchesTitle && !matchesSummary && !matchesRootCause && !matchesId && !matchesCohort && !matchesModel && !matchesDriftType && !matchesAction && !matchesAssignee && !matchesMetrics) {
          return false;
        }
      }
      if (selectedSeverity !== 'ALL' && alert.severity !== selectedSeverity) return false;
      if (selectedStatus !== 'ALL' && alert.status !== selectedStatus) return false;
      if (selectedType !== 'ALL' && alert.driftType !== selectedType) return false;
      if (selectedAssignmentFilter === 'ASSIGNED' && !alert.assignedAnalystId) return false;
      if (selectedAssignmentFilter === 'UNASSIGNED' && alert.assignedAnalystId) return false;
      if (selectedAssignmentFilter === 'ASSIGNED_TO_ME' && alert.assignedAnalystId !== currentAnalyst?.id) return false;

      return true;
    });
  }, [alerts, searchQuery, selectedSeverity, selectedStatus, selectedType, selectedAssignmentFilter, currentAnalyst]);

  // Statistics & Severity counts
  const activeCount = alerts.filter(a => a.status === 'ACTIVE').length;
  const criticalCount = alerts.filter(a => a.severity === 'CRITICAL').length;
  const highCount = alerts.filter(a => a.severity === 'HIGH').length;
  const mediumCount = alerts.filter(a => a.severity === 'MEDIUM').length;
  const lowCount = alerts.filter(a => a.severity === 'LOW').length;
  const assignedCount = alerts.filter(a => !!a.assignedAnalystId).length;
  const maxDriftScore = alerts.length > 0 ? Math.max(...alerts.map(a => a.driftScore)) : 0;
  const avgPsi = alerts.length > 0 ? +(alerts.reduce((acc, a) => acc + (a.psiScore || 0), 0) / alerts.length).toFixed(3) : 0;

  return (
    <section className={`bg-white/5 border border-white/10 rounded-3xl overflow-hidden shadow-2xl ${className}`} id="drift-notification-feed">
      {/* Top Header Bar */}
      <div className="p-6 border-b border-white/5 bg-gradient-to-r from-amber-500/[0.04] via-transparent to-rose-500/[0.04] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="relative">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400 shadow-lg shadow-amber-500/10">
              <Flame className="w-5 h-5 animate-pulse" />
            </div>
            {activeCount > 0 && (
              <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[9px] font-black flex items-center justify-center ring-2 ring-[#0a0a0c]">
                {activeCount}
              </span>
            )}
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="text-base font-black uppercase tracking-tight text-white flex items-center gap-2">
                Drift Notification Feed
              </h3>
              <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1.5 font-mono">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                AI Watchdog Live
              </span>
            </div>
            <p className="text-[11px] text-slate-400 font-medium mt-0.5">
              Real-time telemetry distribution alerts, 1-hour deviation trajectories & analyst task delegation
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={handleSimulateSyntheticDrift}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-300 hover:bg-purple-500/20 text-xs font-black uppercase tracking-wider transition-all active:scale-95 shadow-lg shadow-purple-500/5"
            title="Inject simulated pattern shift anomaly"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Simulate Anomaly</span>
          </button>

          <button
            onClick={handleRunAiScan}
            disabled={isScanning}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 text-black hover:bg-amber-400 text-xs font-black uppercase tracking-wider transition-all active:scale-95 shadow-lg shadow-amber-500/20 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
            <span>{isScanning ? 'Evaluating Drift...' : 'Scan Now'}</span>
          </button>

          {onNavigateToPatternDrift && (
            <button
              onClick={onNavigateToPatternDrift}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:bg-white/10 text-xs font-bold uppercase tracking-wider transition-all active:scale-95"
            >
              <span>Full Analytics</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* KPI Overview Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-white/5 border-b border-white/5 bg-black/20 text-center">
        <div className="p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-center gap-1.5 mb-1">
            <Radio className="w-3 h-3 text-rose-500" /> Active Incidents
          </span>
          <div className="flex items-baseline justify-center gap-2">
            <span className="text-xl font-black font-mono text-white">{activeCount}</span>
            {criticalCount > 0 && (
              <span className="text-[10px] font-black text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-md border border-rose-500/20">
                {criticalCount} CRITICAL
              </span>
            )}
          </div>
        </div>

        <div className="p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-center gap-1.5 mb-1">
            <TrendingUp className="w-3 h-3 text-amber-400" /> Peak Drift Score
          </span>
          <div className="flex items-baseline justify-center gap-1.5">
            <span className={`text-xl font-black font-mono ${maxDriftScore >= 75 ? 'text-rose-400' : maxDriftScore >= 50 ? 'text-amber-400' : 'text-emerald-400'}`}>
              {maxDriftScore}%
            </span>
            <span className="text-[10px] font-bold text-slate-500 uppercase">deviation</span>
          </div>
        </div>

        <div className="p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-center gap-1.5 mb-1">
            <Activity className="w-3 h-3 text-blue-400" /> Population Stability (PSI)
          </span>
          <div className="flex items-baseline justify-center gap-1.5">
            <span className={`text-xl font-black font-mono ${avgPsi >= 0.25 ? 'text-rose-400' : avgPsi >= 0.10 ? 'text-amber-400' : 'text-emerald-400'}`}>
              {avgPsi}
            </span>
            <span className="text-[10px] font-bold text-slate-500 uppercase">{avgPsi >= 0.25 ? 'Severe' : avgPsi >= 0.1 ? 'Moderate' : 'Stable'}</span>
          </div>
        </div>

        <div className="p-4">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 flex items-center justify-center gap-1.5 mb-1">
            <Users className="w-3 h-3 text-indigo-400" /> Delegated Tasks
          </span>
          <div className="flex items-baseline justify-center gap-1.5">
            <span className="text-xl font-black font-mono text-indigo-400">{assignedCount}</span>
            <span className="text-[10px] font-bold text-slate-500 uppercase">assigned</span>
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="p-4 border-b border-white/5 bg-white/[0.01] flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-[280px] flex-wrap">
            {/* Quick Severity Filter Buttons (Critical, High, Low, All) */}
            <div className="flex items-center gap-1.5 p-1 bg-black/40 border border-white/10 rounded-2xl" id="drift-severity-filter-buttons">
              <button
                onClick={() => setSelectedSeverity('ALL')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                  selectedSeverity === 'ALL'
                    ? 'bg-white/20 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
                id="filter-severity-btn-all"
                title="Show all alerts"
              >
                <span>All</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-white/10 text-slate-300">
                  {alerts.length}
                </span>
              </button>

              <button
                onClick={() => setSelectedSeverity(selectedSeverity === 'CRITICAL' ? 'ALL' : 'CRITICAL')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                  selectedSeverity === 'CRITICAL'
                    ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/20'
                    : 'text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 border border-transparent hover:border-rose-500/20'
                }`}
                id="filter-severity-btn-critical"
                title="Filter by Critical alerts"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                <span>Critical</span>
                <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md ${
                  selectedSeverity === 'CRITICAL' ? 'bg-black/30 text-white' : 'bg-rose-500/20 text-rose-300'
                }`}>
                  {criticalCount}
                </span>
              </button>

              <button
                onClick={() => setSelectedSeverity(selectedSeverity === 'HIGH' ? 'ALL' : 'HIGH')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                  selectedSeverity === 'HIGH'
                    ? 'bg-amber-500 text-black shadow-lg shadow-amber-500/20 font-black'
                    : 'text-amber-400 hover:text-amber-300 hover:bg-amber-500/10 border border-transparent hover:border-amber-500/20'
                }`}
                id="filter-severity-btn-high"
                title="Filter by High severity alerts"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>High</span>
                <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md ${
                  selectedSeverity === 'HIGH' ? 'bg-black/30 text-black font-black' : 'bg-amber-500/20 text-amber-300'
                }`}>
                  {highCount}
                </span>
              </button>

              <button
                onClick={() => setSelectedSeverity(selectedSeverity === 'LOW' ? 'ALL' : 'LOW')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                  selectedSeverity === 'LOW'
                    ? 'bg-blue-500 text-white shadow-lg shadow-blue-500/20 font-black'
                    : 'text-blue-400 hover:text-blue-300 hover:bg-blue-500/10 border border-transparent hover:border-blue-500/20'
                }`}
                id="filter-severity-btn-low"
                title="Filter by Low severity alerts"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Low</span>
                <span className={`text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md ${
                  selectedSeverity === 'LOW' ? 'bg-black/30 text-white' : 'bg-blue-500/20 text-blue-300'
                }`}>
                  {lowCount}
                </span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {/* Assignment Filter */}
              <select
                value={selectedAssignmentFilter}
                onChange={(e) => setSelectedAssignmentFilter(e.target.value)}
                className="bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-indigo-500/50 font-medium"
                id="drift-feed-assignment-filter"
              >
                <option value="ALL">All Delegations</option>
                <option value="ASSIGNED">Assigned Tasks ({assignedCount})</option>
                <option value="UNASSIGNED">Unassigned Tasks</option>
                {currentAnalyst && <option value="ASSIGNED_TO_ME">Assigned to Me</option>}
              </select>

              {/* Status Filter */}
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-amber-500/50 font-medium"
                id="drift-feed-status-select"
              >
                <option value="ALL">All Statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="INVESTIGATING">Investigating</option>
                <option value="ACKNOWLEDGED">Acknowledged</option>
                <option value="RESOLVED">Resolved</option>
              </select>

              {/* Type Filter */}
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="bg-black/40 border border-white/10 rounded-xl px-2.5 py-1.5 text-xs text-slate-300 focus:outline-none focus:border-amber-500/50 font-medium hidden md:block"
                id="drift-feed-type-select"
              >
                <option value="ALL">All Drift Categories</option>
                <option value="VELOCITY_SURGE">Velocity Surge</option>
                <option value="DISTRIBUTION_SHIFT">Distribution Shift</option>
                <option value="CONCEPT_DRIFT">Concept Drift</option>
                <option value="FEATURE_DRIFT">Feature Drift</option>
                <option value="ADVERSARIAL_INJECTION">Adversarial Injection</option>
                <option value="CROSS_BORDER_ANOMALY">Cross-Border Anomaly</option>
              </select>
            </div>
          </div>

          {activeCount > 0 && (
            <button
              onClick={handleAcknowledgeAll}
              className="text-[11px] font-bold text-slate-400 hover:text-white px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 transition-all shrink-0"
            >
              Acknowledge All ({activeCount})
            </button>
          )}
        </div>

        {/* Dedicated Drift Pattern & Error Message Search Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-amber-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search transaction patterns, drift error messages, root causes, metrics, models, or cohorts..."
              className="w-full bg-black/60 border border-white/15 focus:border-amber-500/70 rounded-2xl pl-10 pr-24 py-2 text-xs text-white placeholder-slate-400 focus:outline-none transition-all shadow-inner"
              id="drift-feed-pattern-search-input"
            />
            {searchQuery ? (
              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                <span className="text-[10px] font-mono font-bold text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-md border border-amber-500/30">
                  {filteredAlerts.length} {filteredAlerts.length === 1 ? 'match' : 'matches'}
                </span>
                <button
                  onClick={() => setSearchQuery('')}
                  className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-all"
                  title="Clear search"
                  id="drift-feed-clear-search-btn"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-mono text-slate-500 hidden sm:inline-block">
                {filteredAlerts.length} alerts
              </span>
            )}
          </div>

          {/* Quick Pattern Search Shortcut Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 custom-scrollbar text-[11px]">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap pl-1">
              Quick search:
            </span>
            {['Micro-Deposit', 'Velocity', 'PSI Breach', 'AS4837', 'Concept Drift'].map((keyword) => (
              <button
                key={keyword}
                onClick={() => setSearchQuery(searchQuery === keyword ? '' : keyword)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-medium whitespace-nowrap transition-all border ${
                  searchQuery.toLowerCase() === keyword.toLowerCase()
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 font-bold'
                    : 'bg-white/5 text-slate-400 hover:text-slate-200 hover:bg-white/10 border-white/5'
                }`}
              >
                {keyword}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Alerts Feed List */}
      <div className="divide-y divide-white/5 max-h-[620px] overflow-y-auto custom-scrollbar">
        {filteredAlerts.length > 0 ? (
          filteredAlerts.map(alert => {
            const isExpanded = expandedAlertId === alert.id;
            const isCritical = alert.severity === 'CRITICAL';
            const isHigh = alert.severity === 'HIGH';
            const isResolved = alert.status === 'RESOLVED';
            const isAssigned = !!alert.assignedAnalystId;

            return (
              <div 
                key={alert.id}
                className={`transition-all ${
                  isResolved 
                    ? 'opacity-60 bg-black/10' 
                    : isCritical 
                      ? 'bg-rose-500/[0.03] hover:bg-rose-500/[0.06] border-l-4 border-rose-500' 
                      : isHigh 
                        ? 'bg-amber-500/[0.02] hover:bg-amber-500/[0.05] border-l-4 border-amber-500' 
                        : 'hover:bg-white/[0.02] border-l-4 border-transparent'
                }`}
              >
                {/* Alert Header Row */}
                <div 
                  className="p-5 cursor-pointer flex flex-col xl:flex-row items-start xl:items-center justify-between gap-5"
                  onClick={() => setExpandedAlertId(isExpanded ? null : alert.id)}
                >
                  {/* Left Metadata & Summary */}
                  <div className="flex items-start gap-4 flex-1 min-w-0">
                    {/* Severity Icon Beacon */}
                    <div className={`p-2.5 rounded-2xl border mt-0.5 flex-shrink-0 ${
                      isCritical 
                        ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' 
                        : isHigh 
                          ? 'bg-amber-500/10 border-amber-500/30 text-amber-400' 
                          : 'bg-blue-500/10 border-blue-500/30 text-blue-400'
                    }`}>
                      {isCritical ? <ShieldAlert className="w-5 h-5 animate-pulse" /> : <AlertTriangle className="w-5 h-5" />}
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2 mb-1.5">
                        <span className={`px-2.5 py-0.5 rounded-md text-[9px] font-black uppercase tracking-widest font-mono ${
                          isCritical ? 'bg-rose-500/20 text-rose-400 border border-rose-500/30' :
                          isHigh ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30' :
                          'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                        }`}>
                          {alert.severity}
                        </span>

                        <span className="px-2 py-0.5 rounded-md text-[9px] font-bold uppercase tracking-wider bg-white/5 text-slate-300 border border-white/10 font-mono">
                          {alert.driftType.replace(/_/g, ' ')}
                        </span>

                        <span className="text-[10px] font-mono text-slate-500">
                          #{alert.id}
                        </span>

                        <span className="text-[10px] text-slate-400 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-slate-500" />
                          {new Date(alert.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>

                        {/* Assignee Badge in Header */}
                        {isAssigned && (
                          <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase bg-indigo-500/10 text-indigo-300 border border-indigo-500/30 flex items-center gap-1 font-mono">
                            <UserCheck className="w-3 h-3 text-indigo-400" />
                            <span>Assigned: {alert.assignedAnalystName}</span>
                          </span>
                        )}
                      </div>

                      <h4 className="text-sm font-black text-white tracking-tight flex items-center gap-2 flex-wrap">
                        <span>{alert.title}</span>
                        {alert.appliedInterdiction && (
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1 font-mono">
                            <Lock className="w-2.5 h-2.5" /> Interdiction Active
                          </span>
                        )}
                      </h4>

                      <p className="text-xs text-slate-300 mt-1 line-clamp-2">
                        {alert.summary}
                      </p>
                    </div>
                  </div>

                  {/* Middle / Right Visual: Recharts Mini-Chart */}
                  <div className="w-full xl:w-[260px] flex-shrink-0">
                    <DriftItemMiniChart alert={alert} isExpanded={isExpanded} />
                  </div>

                  {/* Right Action Controls & Scores */}
                  <div className="flex items-center gap-3 flex-shrink-0 flex-wrap justify-end w-full xl:w-auto pt-2 xl:pt-0 border-t xl:border-t-0 border-white/5">
                    {/* 'Assign to Analyst' Quick Dropdown */}
                    <div 
                      onClick={(e) => e.stopPropagation()} 
                      className="flex items-center gap-1.5 bg-black/40 border border-white/10 hover:border-indigo-500/40 rounded-xl px-2.5 py-1.5 transition-all"
                      title="Delegate drift investigation to specific team member"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-indigo-400 flex-shrink-0" />
                      <select
                        value={alert.assignedAnalystId || ''}
                        onChange={(e) => handleAssignAnalyst(alert.id, e.target.value, e)}
                        className="bg-transparent text-[11px] font-bold text-slate-300 focus:outline-none cursor-pointer max-w-[130px] truncate"
                        id={`assign-analyst-dropdown-${alert.id}`}
                      >
                        <option value="" className="bg-[#0f172a] text-slate-400">
                          {isAssigned ? 'Reassign...' : 'Assign to Analyst...'}
                        </option>
                        {teamMembersList.map(member => (
                          <option key={member.id} value={member.id} className="bg-[#0f172a] text-white">
                            {member.name} ({member.title})
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Mark as Resolved button */}
                    <button
                      onClick={(e) => handleMarkAsResolved(alert, e)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500 text-emerald-400 hover:text-black border border-emerald-500/30 text-xs font-black uppercase tracking-wider transition-all active:scale-95 shadow-sm whitespace-nowrap"
                      title="Mark as Resolved and log to system security logs"
                      id={`resolve-drift-alert-${alert.id}`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Mark as Resolved</span>
                    </button>

                    <div className="text-right pl-1">
                      <div className="flex items-center justify-end gap-1">
                        <span className={`text-lg font-black font-mono ${isCritical ? 'text-rose-400' : isHigh ? 'text-amber-400' : 'text-blue-400'}`}>
                          {alert.driftScore}%
                        </span>
                      </div>
                      <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest">
                        Drift Index
                      </span>
                    </div>

                    <button 
                      className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
                      aria-label="Toggle Details"
                    >
                      {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Expanded Details Panel */}
                {isExpanded && (
                  <div className="px-5 pb-5 pt-2 border-t border-white/5 bg-black/40 space-y-4 animate-in fade-in duration-300">
                    {/* Delegation & Assignment Management Box */}
                    <div className="p-4 rounded-2xl bg-indigo-500/[0.04] border border-indigo-500/20 flex flex-wrap items-center justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <div className="p-2.5 rounded-xl bg-indigo-500/10 border border-indigo-500/30 text-indigo-400">
                          <Users className="w-4 h-4" />
                        </div>
                        <div>
                          <span className="text-[10px] font-black uppercase tracking-wider text-indigo-400 block">
                            Investigation Task Delegation
                          </span>
                          <p className="text-xs text-slate-300 font-medium">
                            {isAssigned ? (
                              <>
                                Assigned to <strong className="text-white font-bold">{alert.assignedAnalystName}</strong>
                                {alert.assignedAt && (
                                  <span className="text-[10px] text-slate-500 ml-2">
                                    (Delegated {new Date(alert.assignedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})
                                  </span>
                                )}
                              </>
                            ) : (
                              <span className="text-slate-400">No analyst assigned yet. Admins can delegate triage and forensic tasks.</span>
                            )}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        {currentAnalyst && alert.assignedAnalystId !== currentAnalyst.id && (
                          <button
                            onClick={(e) => handleAssignAnalyst(alert.id, currentAnalyst.id, e)}
                            className="px-3 py-1.5 rounded-xl bg-indigo-500/20 hover:bg-indigo-500 text-indigo-300 hover:text-white border border-indigo-500/40 text-xs font-bold transition-all flex items-center gap-1.5"
                          >
                            <User className="w-3.5 h-3.5" />
                            <span>Claim Investigation</span>
                          </button>
                        )}

                        <div className="flex items-center gap-2 bg-black/60 border border-white/10 rounded-xl px-3 py-1.5">
                          <span className="text-[10px] font-bold text-slate-400 uppercase">Delegate to:</span>
                          <select
                            value={alert.assignedAnalystId || ''}
                            onChange={(e) => handleAssignAnalyst(alert.id, e.target.value, e)}
                            className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
                            id={`assign-analyst-dropdown-expanded-${alert.id}`}
                          >
                            <option value="" className="bg-[#0f172a] text-slate-400">-- Unassigned --</option>
                            {teamMembersList.map(member => (
                              <option key={member.id} value={member.id} className="bg-[#0f172a] text-white">
                                {member.name} — {member.title} ({member.role})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Detailed 1-Hour Telemetry Trajectory Chart */}
                    <div className="p-4 rounded-2xl bg-white/[0.02] border border-white/5">
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <LineChartIcon className="w-4 h-4 text-amber-400" />
                          <span className="text-xs font-black uppercase tracking-wider text-white">
                            60-Minute Telemetry Divergence Graph (vs Nominal Baseline)
                          </span>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400">
                          Sample Rate: 10m Buckets // Population Target: {alert.affectedCohort || 'Global Stream'}
                        </span>
                      </div>

                      <div className="w-full h-[110px] mt-2">
                        <ResponsiveContainer width="100%" height="100%">
                          <AreaChart data={getHourlyTrendForAlert(alert)} margin={{ top: 10, right: 15, left: 0, bottom: 0 }}>
                            <defs>
                              <linearGradient id={`detailGrad-${alert.id}`} x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor={isCritical ? '#f43f5e' : isHigh ? '#f59e0b' : '#3b82f6'} stopOpacity={0.45} />
                                <stop offset="95%" stopColor={isCritical ? '#f43f5e' : isHigh ? '#f59e0b' : '#3b82f6'} stopOpacity={0.0} />
                              </linearGradient>
                            </defs>
                            <XAxis dataKey="time" stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                            <YAxis stroke="#64748b" tick={{ fill: '#94a3b8', fontSize: 10 }} />
                            <Tooltip content={<CustomMiniChartTooltip />} />
                            <ReferenceLine y={getHourlyTrendForAlert(alert)[0]?.baseline} stroke="#94a3b8" strokeDasharray="3 3" label={{ value: '30d Nominal Baseline', fill: '#94a3b8', fontSize: 9, position: 'top' }} />
                            <Area 
                              type="monotone" 
                              dataKey="observed" 
                              stroke={isCritical ? '#f43f5e' : isHigh ? '#f59e0b' : '#3b82f6'} 
                              strokeWidth={2.5} 
                              fill={`url(#detailGrad-${alert.id})`}
                              dot={{ r: 3, fill: isCritical ? '#f43f5e' : isHigh ? '#f59e0b' : '#3b82f6', stroke: '#000', strokeWidth: 1.5 }}
                              activeDot={{ r: 5, fill: '#fff' }}
                            />
                          </AreaChart>
                        </ResponsiveContainer>
                      </div>
                    </div>

                    {/* Root Cause & Affected Cohort */}
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5">
                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5 mb-1">
                          <Sparkles className="w-3 h-3" /> AI Root Cause Analysis
                        </span>
                        <p className="text-xs text-slate-300 font-medium leading-relaxed">
                          {alert.rootCause}
                        </p>
                      </div>

                      <div className="p-3.5 rounded-2xl bg-white/[0.02] border border-white/5 flex flex-col justify-between">
                        <div>
                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-1">
                            <Cpu className="w-3 h-3 text-blue-400" /> Target Model & Cohort
                          </span>
                          <div className="flex flex-wrap items-center gap-2 mt-1">
                            <span className="px-2.5 py-1 rounded-lg bg-blue-500/10 text-blue-300 border border-blue-500/20 text-[10px] font-mono font-bold">
                              {alert.modelId || 'ensemble-pipeline-v3'}
                            </span>
                            <span className="px-2.5 py-1 rounded-lg bg-purple-500/10 text-purple-300 border border-purple-500/20 text-[10px] font-bold">
                              {alert.affectedCohort || 'Global Stream'}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-4 mt-3 pt-2 border-t border-white/5 text-[11px] font-mono">
                          <span className="text-slate-400">PSI: <strong className="text-white">{alert.psiScore ?? '0.34'}</strong></span>
                          <span className="text-slate-400">KL Divergence: <strong className="text-white">{alert.klDivergence ?? '1.25'}</strong></span>
                        </div>
                      </div>
                    </div>

                    {/* Metric Comparison Snapshot */}
                    {alert.metrics && alert.metrics.length > 0 && (
                      <div className="space-y-2">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                          <SlidersHorizontal className="w-3 h-3" /> Empirical Metric Deviations (30d Baseline vs Current 24h)
                        </span>
                        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                          {alert.metrics.map((metric, idx) => {
                            const isPositive = metric.deltaPercent > 0;
                            return (
                              <div key={idx} className="p-3 rounded-xl bg-black/50 border border-white/5 flex flex-col justify-between">
                                <div className="flex items-center justify-between mb-1.5">
                                  <span className="text-[11px] font-bold text-slate-300 truncate max-w-[160px]" title={metric.name}>
                                    {metric.name}
                                  </span>
                                  <span className={`text-[10px] font-mono font-black flex items-center ${isPositive ? 'text-rose-400' : 'text-blue-400'}`}>
                                    {isPositive ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                                    {metric.deltaPercent > 0 ? `+${metric.deltaPercent}%` : `${metric.deltaPercent}%`}
                                  </span>
                                </div>
                                <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
                                  <span>Base: <strong className="text-slate-200">{metric.baseline} {metric.unit || ''}</strong></span>
                                  <span>Now: <strong className="text-amber-300">{metric.current} {metric.unit || ''}</strong></span>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Recommended Policy & Interdiction Enforcement */}
                    <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/[0.06] to-transparent border border-amber-500/20 flex flex-wrap items-center justify-between gap-3">
                      <div className="max-w-xl">
                        <span className="text-[10px] font-black uppercase tracking-wider text-amber-400 flex items-center gap-1 mb-1">
                          <Zap className="w-3 h-3" /> Recommended Automated Interdiction
                        </span>
                        <p className="text-xs font-semibold text-slate-200">
                          {alert.recommendedAction}
                        </p>
                      </div>

                      <div className="flex items-center gap-2">
                        {alert.appliedInterdiction ? (
                          <span className="px-3 py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-500/40 text-emerald-300 text-xs font-black uppercase flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Enforced
                          </span>
                        ) : (
                          <button
                            onClick={() => handleEnforceInterdiction(alert.id, alert.recommendedAction)}
                            className="px-4 py-2 rounded-xl bg-amber-500 text-black hover:bg-amber-400 text-xs font-black uppercase tracking-wider transition-all active:scale-95 shadow-lg shadow-amber-500/20"
                          >
                            Enforce Interdiction
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Status & Action Buttons Toolbar */}
                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-bold text-slate-500 uppercase">Triage Status:</span>
                        <button
                          onClick={() => handleUpdateStatus(alert.id, 'ACKNOWLEDGED')}
                          className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase border transition-all ${
                            alert.status === 'ACKNOWLEDGED' 
                              ? 'bg-blue-500 text-white border-blue-400' 
                              : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          Acknowledge
                        </button>
                        <button
                          onClick={() => handleUpdateStatus(alert.id, 'INVESTIGATING')}
                          className={`px-3 py-1 rounded-lg text-[10px] font-black uppercase border transition-all ${
                            alert.status === 'INVESTIGATING' 
                              ? 'bg-amber-500 text-black border-amber-400' 
                              : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          Investigate
                        </button>
                        <button
                          onClick={(e) => handleMarkAsResolved(alert, e)}
                          className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-[10px] font-black uppercase bg-emerald-500 text-black hover:bg-emerald-400 border border-emerald-400 transition-all active:scale-95 shadow-sm"
                          title="Mark as resolved and log resolution"
                          id={`resolve-drift-alert-expanded-${alert.id}`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Mark as Resolved</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setActiveJsonModalAlert(alert)}
                          className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-bold transition-all flex items-center gap-1.5"
                          title="View Raw Forensic Schema"
                        >
                          <Terminal className="w-3.5 h-3.5" />
                          <span>Raw Telemetry</span>
                        </button>

                        {onNavigateToPatternDrift && (
                          <button
                            onClick={onNavigateToPatternDrift}
                            className="px-4 py-1.5 rounded-xl bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/30 text-blue-300 text-xs font-black uppercase tracking-wider transition-all flex items-center gap-1.5"
                          >
                            <span>Deep Forensics</span>
                            <ArrowUpRight className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        ) : (
          <div className="p-16 text-center text-slate-500 flex flex-col items-center justify-center gap-3">
            <ShieldCheck className="w-12 h-12 text-emerald-500/40" />
            <p className="text-xs uppercase font-black tracking-widest text-slate-400">
              No matching drift alerts in active window
            </p>
            <button
              onClick={() => {
                setSearchQuery('');
                setSelectedSeverity('ALL');
                setSelectedStatus('ALL');
                setSelectedType('ALL');
                setSelectedAssignmentFilter('ALL');
              }}
              className="text-[11px] font-bold text-amber-400 hover:underline"
            >
              Reset Filters
            </button>
          </div>
        )}
      </div>

      {/* Raw Telemetry Modal */}
      {activeJsonModalAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
          <div className="bg-[#0f172a] border border-white/10 rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl">
            <div className="p-6 border-b border-white/10 flex items-center justify-between bg-white/[0.02]">
              <div className="flex items-center gap-2.5">
                <Terminal className="w-5 h-5 text-amber-400" />
                <h4 className="text-sm font-black uppercase tracking-tight text-white">
                  Raw Forensic Telemetry // {activeJsonModalAlert.id}
                </h4>
              </div>
              <button
                onClick={() => setActiveJsonModalAlert(null)}
                className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white"
              >
                ✕
              </button>
            </div>
            <div className="p-6 max-h-[420px] overflow-y-auto font-mono text-xs text-emerald-400 bg-black/60">
              <pre className="whitespace-pre-wrap">{JSON.stringify(activeJsonModalAlert, null, 2)}</pre>
            </div>
            <div className="p-4 border-t border-white/10 bg-black/40 flex justify-end">
              <button
                onClick={() => setActiveJsonModalAlert(null)}
                className="px-6 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white uppercase tracking-wider"
              >
                Close Inspector
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
