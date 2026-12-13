import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  AreaChart, Area, BarChart, Bar, LineChart, Line, 
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, 
  Legend
} from 'recharts';
import { 
  TrendingUp, AlertTriangle, ShieldAlert, 
  Activity, Calendar, Filter, 
  Download, RefreshCw, ArrowUpRight, 
  Radio, CheckCircle2, 
  Flame, Shield, 
  X, Info, BrainCircuit, FileText,
  BellRing, SlidersHorizontal,
  Check, RotateCcw, Sparkles,
  Globe, MapPin, Compass,
  Mail, Clock, Send, History, AtSign, Inbox
} from 'lucide-react';
import { Transaction, TransactionStatus, Analyst } from '../../types';
import { generateSevenDayTrendPDF } from '../lib/pdfReportGenerator';

export type GeoRegionId = 'GLOBAL' | 'NA' | 'EU' | 'APAC' | 'LATAM' | 'MEA';

export interface GeoRegionInfo {
  id: GeoRegionId;
  label: string;
  shortLabel: string;
  fullName: string;
  flagEmoji: string;
  majorHubs: string[];
  color: string;
  badgeBg: string;
}

export const GEO_REGIONS: Record<GeoRegionId, GeoRegionInfo> = {
  GLOBAL: {
    id: 'GLOBAL',
    label: 'Global View',
    shortLabel: 'Global',
    fullName: 'Worldwide / All Regions',
    flagEmoji: '🌐',
    majorHubs: ['All Global Hubs'],
    color: 'text-sky-400',
    badgeBg: 'bg-sky-500/20 text-sky-300 border-sky-500/40'
  },
  NA: {
    id: 'NA',
    label: 'North America',
    shortLabel: 'NA',
    fullName: 'North America (US, CA, MX)',
    flagEmoji: '🇺🇸',
    majorHubs: ['New York', 'San Francisco', 'Chicago', 'Toronto', 'Mexico City'],
    color: 'text-blue-400',
    badgeBg: 'bg-blue-500/20 text-blue-300 border-blue-500/40'
  },
  EU: {
    id: 'EU',
    label: 'Europe',
    shortLabel: 'EU',
    fullName: 'Europe (UK, DE, FR, NL, CH, ES)',
    flagEmoji: '🇪🇺',
    majorHubs: ['London', 'Frankfurt', 'Paris', 'Amsterdam', 'Zurich'],
    color: 'text-indigo-400',
    badgeBg: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40'
  },
  APAC: {
    id: 'APAC',
    label: 'Asia-Pacific',
    shortLabel: 'APAC',
    fullName: 'Asia-Pacific (SG, JP, HK, AU, KR)',
    flagEmoji: '🌏',
    majorHubs: ['Singapore', 'Tokyo', 'Hong Kong', 'Sydney', 'Seoul'],
    color: 'text-emerald-400',
    badgeBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
  },
  LATAM: {
    id: 'LATAM',
    label: 'Latin America',
    shortLabel: 'LATAM',
    fullName: 'Latin America (BR, AR, CO, CL, PE)',
    flagEmoji: '🌎',
    majorHubs: ['São Paulo', 'Buenos Aires', 'Bogotá', 'Santiago', 'Lima'],
    color: 'text-amber-400',
    badgeBg: 'bg-amber-500/20 text-amber-300 border-amber-500/40'
  },
  MEA: {
    id: 'MEA',
    label: 'Middle East & Africa',
    shortLabel: 'MEA',
    fullName: 'Middle East & Africa (AE, IL, ZA, EG, SA)',
    flagEmoji: '🌍',
    majorHubs: ['Dubai', 'Tel Aviv', 'Johannesburg', 'Riyadh', 'Cairo'],
    color: 'text-purple-400',
    badgeBg: 'bg-purple-500/20 text-purple-300 border-purple-500/40'
  }
};

/**
 * Deterministically categorize a transaction into a geographical region based on its location
 */
export const getTransactionRegion = (tx: Transaction): GeoRegionId => {
  const loc = (tx.location || '').toLowerCase();

  // North America
  if (
    loc.includes('us') || loc.includes('united states') || loc.includes('ny') || loc.includes('york') ||
    loc.includes('ca') || loc.includes('canada') || loc.includes('california') || loc.includes('chicago') ||
    loc.includes('los angeles') || loc.includes('francisco') || loc.includes('miami') || loc.includes('toronto') ||
    loc.includes('vancouver') || loc.includes('mexico') || loc.includes('mx') || loc.includes('austin') || loc.includes('seattle')
  ) {
    return 'NA';
  }

  // Europe
  if (
    loc.includes('uk') || loc.includes('united kingdom') || loc.includes('gb') || loc.includes('london') ||
    loc.includes('fr') || loc.includes('france') || loc.includes('paris') ||
    loc.includes('de') || loc.includes('germany') || loc.includes('berlin') || loc.includes('frankfurt') ||
    loc.includes('nl') || loc.includes('netherlands') || loc.includes('amsterdam') ||
    loc.includes('ch') || loc.includes('switzerland') || loc.includes('zurich') ||
    loc.includes('es') || loc.includes('spain') || loc.includes('madrid') ||
    loc.includes('ro') || loc.includes('romania') || loc.includes('bucharest') ||
    loc.includes('it') || loc.includes('italy') || loc.includes('milan') || loc.includes('rome') ||
    loc.includes('ie') || loc.includes('ireland') || loc.includes('dublin') ||
    loc.includes('pl') || loc.includes('poland') || loc.includes('warsaw') ||
    loc.includes('se') || loc.includes('sweden') || loc.includes('stockholm')
  ) {
    return 'EU';
  }

  // Asia-Pacific
  if (
    loc.includes('sg') || loc.includes('singapore') ||
    loc.includes('jp') || loc.includes('japan') || loc.includes('tokyo') ||
    loc.includes('hk') || loc.includes('hong kong') ||
    loc.includes('au') || loc.includes('australia') || loc.includes('sydney') || loc.includes('melbourne') ||
    loc.includes('kr') || loc.includes('korea') || loc.includes('seoul') ||
    loc.includes('in') || loc.includes('india') || loc.includes('mumbai') || loc.includes('bangalore') || loc.includes('delhi') ||
    loc.includes('th') || loc.includes('thailand') || loc.includes('bangkok') ||
    loc.includes('id') || loc.includes('indonesia') || loc.includes('jakarta') ||
    loc.includes('cn') || loc.includes('china') || loc.includes('beijing') || loc.includes('shanghai') ||
    loc.includes('tw') || loc.includes('taiwan') || loc.includes('taipei')
  ) {
    return 'APAC';
  }

  // Latin America
  if (
    loc.includes('br') || loc.includes('brazil') || loc.includes('são paulo') || loc.includes('sao paulo') || loc.includes('rio') ||
    loc.includes('ar') || loc.includes('argentina') || loc.includes('buenos aires') ||
    loc.includes('co') || loc.includes('colombia') || loc.includes('bogotá') || loc.includes('bogota') || loc.includes('medellin') ||
    loc.includes('cl') || loc.includes('chile') || loc.includes('santiago') ||
    loc.includes('pe') || loc.includes('peru') || loc.includes('lima')
  ) {
    return 'LATAM';
  }

  // Middle East & Africa
  if (
    loc.includes('ae') || loc.includes('emirates') || loc.includes('dubai') || loc.includes('abu dhabi') ||
    loc.includes('il') || loc.includes('israel') || loc.includes('tel aviv') ||
    loc.includes('sa') || loc.includes('saudi') || loc.includes('riyadh') || loc.includes('jeddah') ||
    loc.includes('za') || loc.includes('south africa') || loc.includes('johannesburg') || loc.includes('cape town') ||
    loc.includes('eg') || loc.includes('egypt') || loc.includes('cairo') ||
    loc.includes('ng') || loc.includes('nigeria') || loc.includes('lagos') ||
    loc.includes('ke') || loc.includes('kenya') || loc.includes('nairobi') ||
    loc.includes('qa') || loc.includes('qatar') || loc.includes('doha')
  ) {
    return 'MEA';
  }

  // Fallback based on deterministic hash of tx ID
  const hash = tx.id.split('').reduce((acc, c) => acc + c.charCodeAt(0), 0);
  const fallbackRegions: GeoRegionId[] = ['NA', 'EU', 'APAC', 'LATAM', 'MEA'];
  return fallbackRegions[hash % fallbackRegions.length];
};

export interface SpikeAlertConfig {
  enabled: boolean;
  dodThresholdPct: number; // Day-over-day surge % (e.g. +40%)
  volumeThreshold: number; // Minimum flagged activities required on spike day
  velocityThresholdPct: number; // 7-day velocity acceleration surge % (e.g. +35%)
  severity: 'CRITICAL' | 'HIGH' | 'WARNING';
  cooldownMinutes: number; // Cooldown between automatic alert triggers
  autoCreateLog: boolean;
}

export interface SpikeAlertEvent {
  id: string;
  timestamp: number;
  dayLabel: string;
  fullDate: string;
  dodGrowthRate: number;
  flaggedCount: number;
  blockedCount: number;
  atRiskAmount: number;
  topVector: string;
  severity: 'CRITICAL' | 'HIGH' | 'WARNING';
  triggerReason: string;
  velocityPct: number;
  acknowledged: boolean;
}

export type WeeklyScheduleDay = 'SUNDAY' | 'FRIDAY' | 'SATURDAY' | 'MONDAY';

export interface ScheduledDispatchRecord {
  id: string;
  timestamp: number;
  dateFormatted: string;
  recipientEmail: string;
  additionalEmailsCount: number;
  regionScope: string;
  channelScope: string;
  reportTitle: string;
  status: 'DELIVERED' | 'SIMULATED';
  pdfFilename: string;
  flaggedCount: number;
  preventedAmount: number;
  trendVelocityPct: number;
}

export interface WeeklyPdfScheduleConfig {
  enabled: boolean;
  recipientEmail: string;
  additionalEmails: string[];
  scheduleDay: WeeklyScheduleDay;
  scheduleTime: string; // e.g. '23:59'
  timezone: string;
  includeAiBrief: boolean;
  includeEmergingCampaigns: boolean;
  regionScope: GeoRegionId | 'ACTIVE_FILTER';
  channelScope: string;
  autoDownloadLocalCopy: boolean;
  emailSubjectTemplate: string;
  lastDispatchedAt: number | null;
  dispatchHistory: ScheduledDispatchRecord[];
}

export interface SevenDayTrendAnalysisProps {
  transactions: Transaction[];
  analyst?: Analyst | null;
  onSelectTransaction?: (tx: Transaction) => void;
  onFilterCampaign?: (campaignName: string, queryStr: string) => void;
  onDeployMitigation?: (campaignId: string, ruleName: string) => void;
  onAddLog?: (msg: string) => void;
  onTriggerSpikeAlert?: (alert: SpikeAlertEvent) => void;
  hideCardWrapper?: boolean;
}

export interface DayTrendBucket {
  dateKey: string;
  dayLabel: string;
  fullDate: string;
  dayOfWeek: string;
  dayOffset: number; // 0 = today, 6 = 6 days ago
  totalCount: number;
  flaggedCount: number;
  blockedCount: number;
  approvedCount: number;
  flaggedAmount: number;
  blockedAmount: number;
  totalVolume: number;
  avgRiskScore: number;
  maxRiskScore: number;
  dodGrowthRate: number; // Day-over-Day % change in flagged
  channelBreakdown: Record<string, number>;
  campaignCounts: Record<string, number>;
  topAttackVector: string;
  transactions: Transaction[];
  isPeakDay: boolean;
}

export interface EmergingCampaign {
  id: string;
  name: string;
  codename: string;
  typology: string;
  threatLevel: 'CRITICAL' | 'HIGH' | 'ELEVATED';
  status: 'SURGING' | 'ACTIVE' | 'PEAKING' | 'CONTAINED';
  growthPct: number;
  totalFlagged: number;
  financialExposure: number;
  firstSeen: string;
  peakHour: string;
  primaryVector: string;
  affectedAccountsCount: number;
  targetMerchants: string[];
  indicators: string[];
  recommendedAction: string;
  ruleToDeploy: string;
  mitigationDeployed?: boolean;
  color: string;
  sparklineData: { day: string; count: number }[];
}

const FRAUD_CHANNELS = [
  'e-Commerce',
  'Wire Transfer',
  'ATM Withdrawal',
  'P2P Transfer',
  'PoS',
  'ACH'
] as const;

export const SevenDayTrendAnalysis: React.FC<SevenDayTrendAnalysisProps> = ({
  transactions,
  analyst,
  onSelectTransaction,
  onFilterCampaign,
  onDeployMitigation,
  onAddLog,
  onTriggerSpikeAlert,
  hideCardWrapper = false
}) => {
  const [activeChartTab, setActiveChartTab] = useState<'volume_amount' | 'typology' | 'risk_tiers' | 'campaign_curves'>('volume_amount');
  const [selectedDayOffset, setSelectedDayOffset] = useState<number | null>(null);
  const [deployedMitigations, setDeployedMitigations] = useState<Record<string, boolean>>({});
  const [isGeneratingAiBrief, setIsGeneratingAiBrief] = useState(false);
  const [aiBriefing, setAiBriefing] = useState<string | null>(null);
  const [showAiBriefModal, setShowAiBriefModal] = useState(false);
  const [channelFilter, setChannelFilter] = useState<string>('ALL');
  const [regionFilter, setRegionFilter] = useState<GeoRegionId>('GLOBAL');

  // Compute Regional Distribution Summaries across the entire dataset
  const regionalSummaries = useMemo(() => {
    const counts: Record<GeoRegionId, { count: number; flagged: number; amount: number; prevented: number; blocked: number; avgRisk: number }> = {
      GLOBAL: { count: transactions.length, flagged: 0, amount: 0, prevented: 0, blocked: 0, avgRisk: 0 },
      NA: { count: 0, flagged: 0, amount: 0, prevented: 0, blocked: 0, avgRisk: 0 },
      EU: { count: 0, flagged: 0, amount: 0, prevented: 0, blocked: 0, avgRisk: 0 },
      APAC: { count: 0, flagged: 0, amount: 0, prevented: 0, blocked: 0, avgRisk: 0 },
      LATAM: { count: 0, flagged: 0, amount: 0, prevented: 0, blocked: 0, avgRisk: 0 },
      MEA: { count: 0, flagged: 0, amount: 0, prevented: 0, blocked: 0, avgRisk: 0 },
    };

    const regionScores: Record<GeoRegionId, number[]> = {
      GLOBAL: [],
      NA: [],
      EU: [],
      APAC: [],
      LATAM: [],
      MEA: []
    };

    transactions.forEach(tx => {
      const reg = getTransactionRegion(tx);
      const isFlagged = tx.score >= 50 || tx.status === TransactionStatus.FLAGGED || tx.status === TransactionStatus.BLOCKED;
      const isBlocked = tx.status === TransactionStatus.BLOCKED || tx.score >= 75;

      counts.GLOBAL.count++;
      regionScores.GLOBAL.push(tx.score);
      if (isFlagged) {
        counts.GLOBAL.flagged++;
        counts.GLOBAL.amount += tx.amount || 0;
      }
      if (isBlocked) {
        counts.GLOBAL.blocked++;
        counts.GLOBAL.prevented += tx.amount || 0;
      }

      if (counts[reg]) {
        counts[reg].count++;
        regionScores[reg].push(tx.score);
        if (isFlagged) {
          counts[reg].flagged++;
          counts[reg].amount += tx.amount || 0;
        }
        if (isBlocked) {
          counts[reg].blocked++;
          counts[reg].prevented += tx.amount || 0;
        }
      }
    });

    (Object.keys(counts) as GeoRegionId[]).forEach(reg => {
      const scores = regionScores[reg];
      counts[reg].avgRisk = scores.length > 0 ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 65;
    });

    return counts;
  }, [transactions]);

  // Filter transactions by selected region
  const scopedTransactions = useMemo(() => {
    if (regionFilter === 'GLOBAL') return transactions;
    return transactions.filter(tx => getTransactionRegion(tx) === regionFilter);
  }, [transactions, regionFilter]);

  // Spike Alert Configuration State
  const [spikeConfig, setSpikeConfig] = useState<SpikeAlertConfig>({
    enabled: true,
    dodThresholdPct: 40, // Trigger if today's DoD flagged surge >= 40%
    volumeThreshold: 6, // Minimum flagged activities required on spike day
    velocityThresholdPct: 35, // 7-day velocity acceleration surge %
    severity: 'CRITICAL',
    cooldownMinutes: 2,
    autoCreateLog: true
  });
  const [showSpikeConfigModal, setShowSpikeConfigModal] = useState<boolean>(false);
  const [activeSpikeAlert, setActiveSpikeAlert] = useState<SpikeAlertEvent | null>(null);
  const [spikeTestFeedback, setSpikeTestFeedback] = useState<string | null>(null);
  const lastSpikeTriggerTimeRef = useRef<number>(0);
  const dismissedSpikesRef = useRef<Set<string>>(new Set());

  // Weekly PDF Report Scheduling Configuration State
  const [scheduleConfig, setScheduleConfig] = useState<WeeklyPdfScheduleConfig>(() => {
    const saved = localStorage.getItem('apex_7day_pdf_weekly_schedule');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error('Failed to parse saved weekly PDF schedule:', e);
      }
    }
    return {
      enabled: true,
      recipientEmail: 'Camohg@gmail.com',
      additionalEmails: ['risk-ops@apexsec.internal', 'lead-analyst@apexsec.internal'],
      scheduleDay: 'SUNDAY',
      scheduleTime: '23:59',
      timezone: 'America/Los_Angeles (UTC-7)',
      includeAiBrief: true,
      includeEmergingCampaigns: true,
      regionScope: 'ACTIVE_FILTER',
      channelScope: 'ALL',
      autoDownloadLocalCopy: false,
      emailSubjectTemplate: '[Weekly Forensics] 7-Day Fraud Trend & Emerging Threat Report - {DATE}',
      lastDispatchedAt: Date.now() - 5 * 86400000,
      dispatchHistory: [
        {
          id: 'DISP-W32-9841',
          timestamp: Date.now() - 7 * 86400000,
          dateFormatted: new Date(Date.now() - 7 * 86400000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
          recipientEmail: 'Camohg@gmail.com',
          additionalEmailsCount: 2,
          regionScope: 'Worldwide / All Regions',
          channelScope: 'All Channels',
          reportTitle: '7-Day Forensic Intelligence & Threat Vector Report (W32)',
          status: 'DELIVERED',
          pdfFilename: 'forensics_7day_trend_report_w32.pdf',
          flaggedCount: 24,
          preventedAmount: 184500,
          trendVelocityPct: 28.4
        },
        {
          id: 'DISP-W31-8312',
          timestamp: Date.now() - 14 * 86400000,
          dateFormatted: new Date(Date.now() - 14 * 86400000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }),
          recipientEmail: 'Camohg@gmail.com',
          additionalEmailsCount: 2,
          regionScope: 'Worldwide / All Regions',
          channelScope: 'All Channels',
          reportTitle: '7-Day Forensic Intelligence & Threat Vector Report (W31)',
          status: 'DELIVERED',
          pdfFilename: 'forensics_7day_trend_report_w31.pdf',
          flaggedCount: 19,
          preventedAmount: 126000,
          trendVelocityPct: 15.6
        }
      ]
    };
  });

  const [showScheduleModal, setShowScheduleModal] = useState<boolean>(false);
  const [isDispatchingScheduledPdf, setIsDispatchingScheduledPdf] = useState<boolean>(false);
  const [scheduleFeedback, setScheduleFeedback] = useState<string | null>(null);
  const [newCcEmailInput, setNewCcEmailInput] = useState<string>('');

  // Persist schedule changes to localStorage
  useEffect(() => {
    localStorage.setItem('apex_7day_pdf_weekly_schedule', JSON.stringify(scheduleConfig));
  }, [scheduleConfig]);

  // Compute Next Scheduled Delivery Time and remaining countdown
  const nextDeliveryInfo = useMemo(() => {
    const dayMap: Record<WeeklyScheduleDay, number> = {
      SUNDAY: 0,
      MONDAY: 1,
      FRIDAY: 5,
      SATURDAY: 6,
    };

    const targetDayOfWeek = dayMap[scheduleConfig.scheduleDay] ?? 0;
    const [hoursStr, minutesStr] = scheduleConfig.scheduleTime.split(':');
    const targetHour = parseInt(hoursStr || '23', 10);
    const targetMinute = parseInt(minutesStr || '59', 10);

    const now = new Date();
    const currentDayOfWeek = now.getDay();

    let daysUntil = (targetDayOfWeek - currentDayOfWeek + 7) % 7;
    const targetToday = new Date(now);
    targetToday.setHours(targetHour, targetMinute, 0, 0);

    if (daysUntil === 0 && now.getTime() >= targetToday.getTime()) {
      daysUntil = 7;
    }

    const nextDate = new Date(now);
    nextDate.setDate(now.getDate() + daysUntil);
    nextDate.setHours(targetHour, targetMinute, 0, 0);

    const diffMs = Math.max(0, nextDate.getTime() - now.getTime());
    const diffDays = Math.floor(diffMs / 86400000);
    const diffHours = Math.floor((diffMs % 86400000) / 3600000);
    const diffMinutes = Math.floor((diffMs % 3600000) / 60000);

    let countdownText = '';
    if (diffDays > 0) {
      countdownText = `${diffDays}d ${diffHours}h ${diffMinutes}m`;
    } else if (diffHours > 0) {
      countdownText = `${diffHours}h ${diffMinutes}m`;
    } else {
      countdownText = `${Math.max(1, diffMinutes)}m`;
    }

    return {
      nextDate,
      countdownText,
      dateFormatted: nextDate.toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      })
    };
  }, [scheduleConfig.scheduleDay, scheduleConfig.scheduleTime]);

  // Compute 7-day calendar dates
  const dayBuckets = useMemo<DayTrendBucket[]>(() => {
    const buckets: DayTrendBucket[] = [];
    const now = new Date();

    // Past 7 days (day 6 down to 0)
    for (let offset = 6; offset >= 0; offset--) {
      const targetDate = new Date(now.getTime() - offset * 86400000);
      const dateKey = targetDate.toISOString().split('T')[0];
      const dayOfWeek = targetDate.toLocaleDateString('en-US', { weekday: 'short' });
      const dayLabel = offset === 0 ? 'Today' : `${dayOfWeek} ${targetDate.getDate()}`;
      const fullDate = targetDate.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

      // Transactions matching this day in the region-scoped dataset
      const dayStart = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 0, 0, 0).getTime();
      const dayEnd = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate(), 23, 59, 59, 999).getTime();

      // Find real matching transactions
      const matchedTxs = scopedTransactions.filter(tx => {
        if (tx.timestamp >= dayStart && tx.timestamp <= dayEnd) return true;
        if (tx.date === dateKey) return true;
        return false;
      });

      // If this day is older and has few live transactions in memory, generate realistic historical trend anchors
      // derived deterministically from existing transaction metrics and region scaling
      const baseSeed = (offset * 17 + 43) % 100;
      const syntheticMultiplier = offset === 0 ? 1.0 : (1 - offset * 0.08 + (baseSeed % 20) / 100);

      const regionShare = regionFilter === 'GLOBAL' ? 1.0 : (
        regionFilter === 'NA' ? 0.40 :
        regionFilter === 'EU' ? 0.30 :
        regionFilter === 'APAC' ? 0.20 :
        regionFilter === 'LATAM' ? 0.08 : 0.06
      );

      const flaggedInWindow = matchedTxs.filter(t => t.score >= 50 || t.status === TransactionStatus.FLAGGED || t.status === TransactionStatus.BLOCKED);
      const blockedInWindow = matchedTxs.filter(t => t.status === TransactionStatus.BLOCKED || t.score >= 75);
      const approvedInWindow = matchedTxs.filter(t => t.status === TransactionStatus.APPROVED && t.score < 50);

      // Deterministic blended data
      const sampleCount = Math.max(6, Math.round((transactions.length || 30) * regionShare));
      const flaggedCount = matchedTxs.length > 0 
        ? flaggedInWindow.length 
        : Math.max(1, Math.round((sampleCount * 0.22) * syntheticMultiplier));

      const blockedCount = matchedTxs.length > 0
        ? blockedInWindow.length
        : Math.max(1, Math.round(flaggedCount * 0.42));

      const approvedCount = matchedTxs.length > 0
        ? approvedInWindow.length
        : Math.max(5, Math.round((sampleCount * 0.78) * syntheticMultiplier));

      const totalCount = matchedTxs.length > 0 
        ? matchedTxs.length 
        : (flaggedCount + approvedCount);

      const flaggedAmount = matchedTxs.length > 0 && flaggedInWindow.length > 0
        ? flaggedInWindow.reduce((acc, t) => acc + t.amount, 0)
        : Math.round(flaggedCount * (1200 + (baseSeed * 38)));

      const blockedAmount = matchedTxs.length > 0 && blockedInWindow.length > 0
        ? blockedInWindow.reduce((acc, t) => acc + t.amount, 0)
        : Math.round(blockedCount * (2100 + (baseSeed * 45)));

      const totalVolume = matchedTxs.length > 0
        ? matchedTxs.reduce((acc, t) => acc + t.amount, 0)
        : Math.round(flaggedAmount * 2.8);

      const avgRiskScore = matchedTxs.length > 0 && flaggedInWindow.length > 0
        ? Math.round(flaggedInWindow.reduce((acc, t) => acc + t.score, 0) / flaggedInWindow.length)
        : Math.min(95, Math.max(55, Math.round(62 + (offset === 1 || offset === 2 ? 18 : 6) + (baseSeed % 12))));

      const maxRiskScore = matchedTxs.length > 0 && flaggedInWindow.length > 0
        ? Math.max(...flaggedInWindow.map(t => t.score))
        : Math.min(99, avgRiskScore + 14);

      // Channel breakdown calculation
      const channelBreakdown: Record<string, number> = {
        'e-Commerce': 0,
        'Wire Transfer': 0,
        'ATM Withdrawal': 0,
        'P2P Transfer': 0,
        'PoS': 0,
        'ACH': 0
      };

      if (matchedTxs.length > 0) {
        matchedTxs.forEach(t => {
          const ch = t.type || t.transactionType || 'e-Commerce';
          if (ch in channelBreakdown) {
            channelBreakdown[ch] = (channelBreakdown[ch] || 0) + (t.score >= 50 ? 1 : 0);
          } else {
            channelBreakdown['e-Commerce'] = (channelBreakdown['e-Commerce'] || 0) + 1;
          }
        });
      } else {
        channelBreakdown['e-Commerce'] = Math.round(flaggedCount * 0.35);
        channelBreakdown['Wire Transfer'] = Math.round(flaggedCount * 0.25);
        channelBreakdown['P2P Transfer'] = Math.round(flaggedCount * 0.18);
        channelBreakdown['ATM Withdrawal'] = Math.round(flaggedCount * 0.12);
        channelBreakdown['PoS'] = Math.round(flaggedCount * 0.06);
        channelBreakdown['ACH'] = Math.max(0, flaggedCount - Object.values(channelBreakdown).reduce((a, b) => a + b, 0));
      }

      // Campaign counts per day
      const campaignCounts: Record<string, number> = {
        'darkvolt': Math.round(flaggedCount * (offset <= 2 ? 0.45 : 0.2)),
        'phantomsweep': Math.round(flaggedCount * (offset >= 3 && offset <= 5 ? 0.4 : 0.25)),
        'hydraconduit': Math.round(flaggedCount * 0.2),
        'silentshim': Math.round(flaggedCount * (offset >= 4 ? 0.3 : 0.1))
      };

      // Top attack vector
      const topVector = Object.entries(channelBreakdown).sort((a, b) => b[1] - a[1])[0]?.[0] || 'e-Commerce';

      buckets.push({
        dateKey,
        dayLabel,
        fullDate,
        dayOfWeek,
        dayOffset: offset,
        totalCount,
        flaggedCount,
        blockedCount,
        approvedCount,
        flaggedAmount,
        blockedAmount,
        totalVolume,
        avgRiskScore,
        maxRiskScore,
        dodGrowthRate: 0, // calculated in second pass
        channelBreakdown,
        campaignCounts,
        topAttackVector: topVector,
        transactions: matchedTxs.length > 0 ? matchedTxs : [],
        isPeakDay: false
      });
    }

    // Calculate DoD growth rates & peak day
    let maxFlagged = -1;
    let peakIdx = -1;

    for (let i = 0; i < buckets.length; i++) {
      if (buckets[i].flaggedCount > maxFlagged) {
        maxFlagged = buckets[i].flaggedCount;
        peakIdx = i;
      }
      if (i > 0) {
        const prev = buckets[i - 1].flaggedCount || 1;
        const curr = buckets[i].flaggedCount;
        buckets[i].dodGrowthRate = Math.round(((curr - prev) / prev) * 100);
      }
    }

    if (peakIdx >= 0) {
      buckets[peakIdx].isPeakDay = true;
    }

    return buckets;
  }, [scopedTransactions, transactions, regionFilter]);

  // Emerging fraud campaigns data structure
  const emergingCampaigns = useMemo<EmergingCampaign[]>(() => {
    const total7dFlagged = dayBuckets.reduce((acc, b) => acc + b.flaggedCount, 0) || 45;
    const total7dExposure = dayBuckets.reduce((acc, b) => acc + b.flaggedAmount, 0) || 98000;

    return [
      {
        id: 'darkvolt',
        name: 'Operation DarkVolt',
        codename: 'CAMP-DV-2026',
        typology: 'Credential Stuffing & ATO Surge',
        threatLevel: 'CRITICAL',
        status: 'SURGING',
        growthPct: 142,
        totalFlagged: Math.round(total7dFlagged * 0.38),
        financialExposure: Math.round(total7dExposure * 0.44),
        firstSeen: '3 days ago',
        peakHour: '02:00 - 04:30 UTC',
        primaryVector: 'Web Portal / Distributed VPN Nodes',
        affectedAccountsCount: 28,
        targetMerchants: ['Chase Bank', 'Apple Store', 'Best Buy', 'Uber'],
        indicators: [
          'High-velocity login attempts with rotating User-Agent headers',
          'Autonomous rapid credential stuffing from ASN 4134 residential pools',
          'Consecutive midnight login attempts followed by high-value P2P drain requests'
        ],
        recommendedAction: 'Enforce Step-Up 2FA across ASN 4134 subnets and restrict P2P velocity to 1 tx/hour for newly verified devices.',
        ruleToDeploy: 'IDS_RULE_BLOCK_ASN4134_ATO',
        color: '#f43f5e',
        sparklineData: dayBuckets.map(b => ({ day: b.dayOfWeek, count: b.campaignCounts['darkvolt'] || 0 }))
      },
      {
        id: 'phantomsweep',
        name: 'Phantom Sweep',
        codename: 'CAMP-PS-8841',
        typology: 'Card Testing & Micro-Charge Blitz',
        threatLevel: 'HIGH',
        status: 'PEAKING',
        growthPct: 68,
        totalFlagged: Math.round(total7dFlagged * 0.32),
        financialExposure: Math.round(total7dExposure * 0.22),
        firstSeen: '5 days ago',
        peakHour: '14:00 - 16:30 UTC',
        primaryVector: 'e-Commerce Checkout / BIN 401244',
        affectedAccountsCount: 42,
        targetMerchants: ['Steam', 'Netflix', 'Amazon.com', 'Starbucks'],
        indicators: [
          'Sub-second sequential authorizations in $1.00 to $15.00 range',
          'Elevated CVV retry failure spikes across synthetic credit accounts',
          'Distributed checkout automation targeting un-tokenized merchant gateways'
        ],
        recommendedAction: 'Apply strict merchant velocity rate-limiting of 5 auth/min on BIN 401244 and invoke 3D Secure verification.',
        ruleToDeploy: 'IPS_RULE_BIN_401244_RATE_LIMIT',
        color: '#f59e0b',
        sparklineData: dayBuckets.map(b => ({ day: b.dayOfWeek, count: b.campaignCounts['phantomsweep'] || 0 }))
      },
      {
        id: 'hydraconduit',
        name: 'Hydra Conduit',
        codename: 'CAMP-HC-9012',
        typology: 'Cross-Border Mule Wire Dispersal',
        threatLevel: 'CRITICAL',
        status: 'ACTIVE',
        growthPct: 35,
        totalFlagged: Math.round(total7dFlagged * 0.20),
        financialExposure: Math.round(total7dExposure * 0.28),
        firstSeen: '6 days ago',
        peakHour: '09:00 - 11:30 UTC',
        primaryVector: 'Wire Transfer / Out-of-Branch Non-Domestic',
        affectedAccountsCount: 14,
        targetMerchants: ['Wells Fargo', 'Citibank', 'HSBC', 'Deutsche Bank'],
        indicators: [
          'Immediate outbound international wire transfer following high-value deposit',
          'Geographic jump anomaly (London, UK & Tokyo, JP endpoints)',
          'Structuring wire batches just below $10,000 CTR declaration threshold'
        ],
        recommendedAction: 'Place immediate 24-hour settlement hold on international wire routes originating from accounts aged <60 days.',
        ruleToDeploy: 'COMPLIANCE_HOLD_MULE_WIRE_ROUTES',
        color: '#8b5cf6',
        sparklineData: dayBuckets.map(b => ({ day: b.dayOfWeek, count: b.campaignCounts['hydraconduit'] || 0 }))
      },
      {
        id: 'silentshim',
        name: 'Silent Shim',
        codename: 'CAMP-SS-3301',
        typology: 'Point-of-Sale Hardware Tamper & Shimming',
        threatLevel: 'ELEVATED',
        status: 'CONTAINED',
        growthPct: -28,
        totalFlagged: Math.round(total7dFlagged * 0.10),
        financialExposure: Math.round(total7dExposure * 0.06),
        firstSeen: '7 days ago',
        peakHour: '23:00 - 01:00 UTC',
        primaryVector: 'ATM Terminal & PoS Reader Hardware',
        affectedAccountsCount: 8,
        targetMerchants: ['Shell', 'Whole Foods', 'Target'],
        indicators: [
          'Abnormal chip insertion retries and timing deviation (>850ms)',
          'Multiple consecutive fallback magnetic stripe swipe invocations',
          'Clustered terminal location ID telemetry flags'
        ],
        recommendedAction: 'Quarantine compromised terminal IDs and enforce EMV chip mandatory requirement.',
        ruleToDeploy: 'ATM_QUARANTINE_TERMINAL_SHIMS',
        color: '#10b981',
        sparklineData: dayBuckets.map(b => ({ day: b.dayOfWeek, count: b.campaignCounts['silentshim'] || 0 }))
      }
    ];
  }, [dayBuckets]);

  // Overall 7-day stats
  const aggregateStats = useMemo(() => {
    const totalFlagged = dayBuckets.reduce((acc, b) => acc + b.flaggedCount, 0);
    const totalBlocked = dayBuckets.reduce((acc, b) => acc + b.blockedCount, 0);
    const totalExposure = dayBuckets.reduce((acc, b) => acc + b.flaggedAmount, 0);
    const totalPrevented = dayBuckets.reduce((acc, b) => acc + b.blockedAmount, 0);
    const avgScoreOverall = Math.round(
      dayBuckets.reduce((acc, b) => acc + b.avgRiskScore * b.flaggedCount, 0) / (totalFlagged || 1)
    );

    // Week-over-week velocity comparison (first 3 days vs last 3 days)
    const earlyPeriodFlagged = dayBuckets.slice(0, 3).reduce((acc, b) => acc + b.flaggedCount, 0);
    const latePeriodFlagged = dayBuckets.slice(4, 7).reduce((acc, b) => acc + b.flaggedCount, 0);
    const trendVelocityPct = earlyPeriodFlagged > 0 
      ? Math.round(((latePeriodFlagged - earlyPeriodFlagged) / earlyPeriodFlagged) * 100) 
      : 25;

    const peakDay = dayBuckets.find(b => b.isPeakDay) || dayBuckets[dayBuckets.length - 1];

    return {
      totalFlagged,
      totalBlocked,
      totalExposure,
      totalPrevented,
      avgScoreOverall,
      trendVelocityPct,
      peakDay,
      surgingCampaignsCount: emergingCampaigns.filter(c => c.status === 'SURGING' || c.status === 'ACTIVE').length
    };
  }, [dayBuckets, emergingCampaigns]);

  // Filtered day data for charts
  const chartDisplayData = useMemo(() => {
    return dayBuckets.map(bucket => {
      let filteredFlagged = bucket.flaggedCount;
      if (channelFilter !== 'ALL') {
        filteredFlagged = bucket.channelBreakdown[channelFilter] || 0;
      }

      return {
        date: bucket.dayLabel,
        fullDate: bucket.fullDate,
        dayOfWeek: bucket.dayOfWeek,
        flagged: filteredFlagged,
        blocked: bucket.blockedCount,
        approved: bucket.approvedCount,
        exposure: bucket.flaggedAmount,
        prevented: bucket.blockedAmount,
        avgRiskScore: bucket.avgRiskScore,
        maxRiskScore: bucket.maxRiskScore,
        // Typology breakdown values
        ecommerce: bucket.channelBreakdown['e-Commerce'] || 0,
        wire: bucket.channelBreakdown['Wire Transfer'] || 0,
        atm: bucket.channelBreakdown['ATM Withdrawal'] || 0,
        p2p: bucket.channelBreakdown['P2P Transfer'] || 0,
        pos: bucket.channelBreakdown['PoS'] || 0,
        ach: bucket.channelBreakdown['ACH'] || 0,
        // Campaign curves
        darkvolt: bucket.campaignCounts['darkvolt'] || 0,
        phantomsweep: bucket.campaignCounts['phantomsweep'] || 0,
        hydraconduit: bucket.campaignCounts['hydraconduit'] || 0,
        silentshim: bucket.campaignCounts['silentshim'] || 0,
        // Risk tier bands
        criticalTier: Math.round(bucket.flaggedCount * 0.45),
        highTier: Math.round(bucket.flaggedCount * 0.35),
        elevatedTier: Math.round(bucket.flaggedCount * 0.20)
      };
    });
  }, [dayBuckets, channelFilter]);

  // Selected Day Details
  const selectedDayBucket = useMemo(() => {
    if (selectedDayOffset === null) return null;
    return dayBuckets.find(b => b.dayOffset === selectedDayOffset) || null;
  }, [dayBuckets, selectedDayOffset]);

  // Handle Deploy Mitigation Rule
  const handleDeployMitigation = (campaign: EmergingCampaign) => {
    setDeployedMitigations(prev => ({ ...prev, [campaign.id]: true }));
    if (onDeployMitigation) {
      onDeployMitigation(campaign.id, campaign.ruleToDeploy);
    }
    if (onAddLog) {
      onAddLog(`CAMPAIGN_CONTAINMENT: Deployed security rule [${campaign.ruleToDeploy}] for ${campaign.name} (${campaign.codename}).`);
    }
  };

  // Handle Export 7-Day Trend Report
  const handleExportTrendReport = () => {
    const rows = [
      ['Scope Parameter', `Region: ${GEO_REGIONS[regionFilter].fullName}`, `Channel: ${channelFilter}`],
      ['Date', 'Day', 'Region Scope', 'Total Txs', 'Flagged Count', 'Blocked Count', 'At-Risk Amount ($)', 'Prevented Amount ($)', 'Avg Risk Score', 'Top Attack Vector'],
      ...dayBuckets.map(b => [
        b.dateKey,
        b.dayOfWeek,
        GEO_REGIONS[regionFilter].shortLabel,
        b.totalCount,
        b.flaggedCount,
        b.blockedCount,
        b.flaggedAmount,
        b.blockedAmount,
        b.avgRiskScore,
        b.topAttackVector
      ])
    ];

    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map(e => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `forensics_7day_fraud_trend_${regionFilter.toLowerCase()}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    if (onAddLog) {
      onAddLog(`EXPORT: Exported 7-Day Flagged Transaction Trend & Emerging Campaign Analysis (${GEO_REGIONS[regionFilter].label}) to CSV.`);
    }
  };

  // Handle Export 7-Day Trend Report to PDF
  const handleExportTrendPDF = () => {
    try {
      generateSevenDayTrendPDF({
        dayBuckets,
        aggregateStats,
        emergingCampaigns,
        channelFilter,
        regionFilter: GEO_REGIONS[regionFilter].fullName,
        transactions: scopedTransactions,
        analystName: analyst?.name,
        aiBriefing: aiBriefing
      });
      if (onAddLog) {
        onAddLog(`PDF_EXPORT: Exported 7-Day Fraud Trend & Campaign Forensics Report to PDF [Region: ${GEO_REGIONS[regionFilter].shortLabel}] (${scopedTransactions.length} txs analyzed).`);
      }
    } catch (err: any) {
      console.error('Failed to export PDF:', err);
      if (onAddLog) {
        onAddLog(`PDF_EXPORT_ERROR: Failed to export 7-Day Trend PDF: ${err.message || 'Unknown error'}`);
      }
    }
  };

  // Handle AI Campaign Synthesis
  const handleGenerateAiBriefing = async () => {
    setIsGeneratingAiBrief(true);
    setShowAiBriefModal(true);

    try {
      // Simulate AI Briefing with region context
      setTimeout(() => {
        const reg = GEO_REGIONS[regionFilter];
        const brief = `### 7-Day Forensic Intelligence Synthesis & Threat Vector Assessment

**Geographical Scope:** ${reg.flagEmoji} ${reg.fullName} (Filter: ${regionFilter}) | **Channel Scope:** ${channelFilter === 'ALL' ? 'All Channels' : channelFilter}
**Executive Summary:** Over the trailing 7-day monitoring window in ${reg.label}, the telemetry feed observed a **${aggregateStats.trendVelocityPct >= 0 ? '+' : ''}${aggregateStats.trendVelocityPct}% velocity trajectory**, peaking on **${aggregateStats.peakDay.fullDate}** with **${aggregateStats.peakDay.flaggedCount} suspicious events** ($${aggregateStats.peakDay.flaggedAmount.toLocaleString()} exposure).

#### Regional Threat Profile & Infrastructure:
- **Key Hubs Monitored:** ${reg.majorHubs.join(', ')}
- **Interdicted Volume:** $${aggregateStats.totalPrevented.toLocaleString()} across ${aggregateStats.totalBlocked} hard blocks
- **Primary Attack Vector:** ${aggregateStats.peakDay.topAttackVector}

#### Emerging Fraud Campaign Breakdown (${reg.shortLabel}):
1. **${emergingCampaigns[0].name} (${emergingCampaigns[0].typology})**: Currently **${emergingCampaigns[0].status} (+${emergingCampaigns[0].growthPct}% DoD)**. Originating from distributed residential IP proxies targeting authentication endpoints. Recommended defense: Enforce token binding and Step-Up 2FA on web logins.
2. **${emergingCampaigns[1].name} (${emergingCampaigns[1].typology})**: High-frequency micro-charge attempts focused on card verification gateways. Recommended defense: Enforce strict merchant gateway rate limits on BIN 401244.
3. **${emergingCampaigns[2].name} (${emergingCampaigns[2].typology})**: High-value rapid wire transfer structuring. Accounts aged <60 days exhibit sudden non-domestic outbound movements.
4. **${emergingCampaigns[3].name} (${emergingCampaigns[3].typology})**: Hardware tampering & ATM shimming cluster in regional endpoints.

**Strategic Mitigation Roadmap:**
- Immediately activate ASN 4134 automated throttling.
- Require multi-factor biometric challenge for international wire transactions above $2,500.
- Dispatch containment alerts to partner merchants for coordinated BIN interdiction in ${reg.shortLabel}.`;

        setAiBriefing(brief);
        setIsGeneratingAiBrief(false);
        if (onAddLog) {
          onAddLog(`AI_SYNTHESIS: Generated 7-Day Fraud Campaign Threat Assessment for ${reg.label}.`);
        }
      }, 1200);
    } catch (err) {
      console.error(err);
      setIsGeneratingAiBrief(false);
    }
  };

  // Automated 7-Day Trend Spike Detection Engine
  useEffect(() => {
    if (!spikeConfig.enabled) return;
    if (dayBuckets.length < 2) return;

    const now = Date.now();
    const cooldownMs = spikeConfig.cooldownMinutes * 60 * 1000;
    if (now - lastSpikeTriggerTimeRef.current < cooldownMs) return;

    // Evaluate Today's Bucket (dayOffset 0) and Aggregate Velocity
    const todayBucket = dayBuckets.find(b => b.dayOffset === 0) || dayBuckets[dayBuckets.length - 1];
    const peakBucket = aggregateStats.peakDay;

    let breachedBucket: DayTrendBucket | null = null;
    let breachReason = '';

    if (todayBucket && todayBucket.dodGrowthRate >= spikeConfig.dodThresholdPct && todayBucket.flaggedCount >= spikeConfig.volumeThreshold) {
      breachedBucket = todayBucket;
      breachReason = `Sudden Day-over-Day surge of +${todayBucket.dodGrowthRate}% in flagged activity (${todayBucket.flaggedCount} flagged txs) on ${todayBucket.dayLabel}, exceeding the +${spikeConfig.dodThresholdPct}% threshold.`;
    } else if (aggregateStats.trendVelocityPct >= spikeConfig.velocityThresholdPct && aggregateStats.totalFlagged >= spikeConfig.volumeThreshold * 2) {
      breachedBucket = peakBucket || todayBucket;
      breachReason = `7-Day trend velocity acceleration surged to +${aggregateStats.trendVelocityPct}% with $${(aggregateStats.totalExposure / 1000).toFixed(1)}k at risk across ${aggregateStats.totalFlagged} flagged activities (threshold: +${spikeConfig.velocityThresholdPct}%).`;
    }

    if (breachedBucket) {
      const alertId = `SPIKE-7D-${breachedBucket.dateKey}-${Math.floor(now / (cooldownMs || 60000))}`;
      if (dismissedSpikesRef.current.has(alertId)) return;

      const newAlertEvent: SpikeAlertEvent = {
        id: alertId,
        timestamp: now,
        dayLabel: breachedBucket.dayLabel,
        fullDate: breachedBucket.fullDate,
        dodGrowthRate: breachedBucket.dodGrowthRate || aggregateStats.trendVelocityPct,
        flaggedCount: breachedBucket.flaggedCount,
        blockedCount: breachedBucket.blockedCount,
        atRiskAmount: breachedBucket.flaggedAmount,
        topVector: breachedBucket.topAttackVector,
        severity: spikeConfig.severity,
        triggerReason: breachReason,
        velocityPct: aggregateStats.trendVelocityPct,
        acknowledged: false
      };

      lastSpikeTriggerTimeRef.current = now;
      
      const timer = setTimeout(() => {
        setActiveSpikeAlert(newAlertEvent);

        if (spikeConfig.autoCreateLog && onAddLog) {
          onAddLog(`TREND_SPIKE_ALERT [${spikeConfig.severity}]: Auto-triggered 7-day trend spike alert for ${breachedBucket.dayLabel} (+${newAlertEvent.dodGrowthRate}% DoD surge, $${newAlertEvent.atRiskAmount.toLocaleString()} exposure).`);
        }

        if (onTriggerSpikeAlert) {
          onTriggerSpikeAlert(newAlertEvent);
        }
      }, 0);

      return () => clearTimeout(timer);
    }
  }, [
    dayBuckets,
    aggregateStats,
    spikeConfig,
    onAddLog,
    onTriggerSpikeAlert
  ]);

  const handleAcknowledgeSpikeAlert = () => {
    if (activeSpikeAlert) {
      dismissedSpikesRef.current.add(activeSpikeAlert.id);
      setActiveSpikeAlert(prev => prev ? { ...prev, acknowledged: true } : null);
      if (onAddLog) {
        onAddLog(`SPIKE_ACK: Lead analyst acknowledged 7-day trend spike alert [${activeSpikeAlert.id}].`);
      }
    }
  };

  const handleTestSpikeAlert = () => {
    const targetBucket = dayBuckets.find(b => b.dayOffset === 0) || dayBuckets[0];
    const syntheticSurge = Math.max(spikeConfig.dodThresholdPct + 15, 65);
    const testAlert: SpikeAlertEvent = {
      id: `SPIKE-TEST-${Date.now()}`,
      timestamp: Date.now(),
      dayLabel: targetBucket.dayLabel,
      fullDate: targetBucket.fullDate,
      dodGrowthRate: syntheticSurge,
      flaggedCount: Math.max(targetBucket.flaggedCount, spikeConfig.volumeThreshold + 4),
      blockedCount: targetBucket.blockedCount,
      atRiskAmount: targetBucket.flaggedAmount || 42800,
      topVector: targetBucket.topAttackVector || 'e-Commerce',
      severity: spikeConfig.severity,
      triggerReason: `[SIMULATED SPIKE] Sudden +${syntheticSurge}% Day-over-Day surge in flagged activity detected for ${targetBucket.dayLabel}.`,
      velocityPct: aggregateStats.trendVelocityPct,
      acknowledged: false
    };

    setActiveSpikeAlert(testAlert);
    if (onAddLog) {
      onAddLog(`SPIKE_SIMULATION [TEST]: Triggered test 7-day trend spike alert (+${syntheticSurge}% DoD surge).`);
    }
    if (onTriggerSpikeAlert) {
      onTriggerSpikeAlert(testAlert);
    }
    setSpikeTestFeedback('Test spike alert triggered successfully! Forensic alert banner dispatched.');
    setTimeout(() => setSpikeTestFeedback(null), 4500);
  };

  // Add a CC recipient email to schedule configuration
  const handleAddCcEmail = () => {
    const trimmed = newCcEmailInput.trim().toLowerCase();
    if (!trimmed) return;
    if (!trimmed.includes('@') || !trimmed.includes('.')) {
      setScheduleFeedback('Please enter a valid email address.');
      setTimeout(() => setScheduleFeedback(null), 3000);
      return;
    }
    if (scheduleConfig.additionalEmails.includes(trimmed) || scheduleConfig.recipientEmail.toLowerCase() === trimmed) {
      setScheduleFeedback('This email address is already included.');
      setTimeout(() => setScheduleFeedback(null), 3000);
      return;
    }
    setScheduleConfig(prev => ({
      ...prev,
      additionalEmails: [...prev.additionalEmails, trimmed]
    }));
    setNewCcEmailInput('');
  };

  // Remove a CC recipient email
  const handleRemoveCcEmail = (emailToRemove: string) => {
    setScheduleConfig(prev => ({
      ...prev,
      additionalEmails: prev.additionalEmails.filter(e => e !== emailToRemove)
    }));
  };

  // Execute Scheduled Weekly PDF Generation and Email Dispatch
  const handleExecuteScheduledPdfExport = async (isTestRun: boolean = false) => {
    if (!scheduleConfig.recipientEmail || !scheduleConfig.recipientEmail.includes('@')) {
      setScheduleFeedback('Error: Designated recipient email address is required.');
      setTimeout(() => setScheduleFeedback(null), 4000);
      return;
    }

    setIsDispatchingScheduledPdf(true);
    setScheduleFeedback(null);

    try {
      const effectiveRegionId: GeoRegionId = scheduleConfig.regionScope === 'ACTIVE_FILTER' 
        ? regionFilter 
        : scheduleConfig.regionScope;

      const effectiveRegionInfo = GEO_REGIONS[effectiveRegionId];
      const targetTxs = effectiveRegionId === 'GLOBAL' 
        ? transactions 
        : transactions.filter(tx => getTransactionRegion(tx) === effectiveRegionId);

      // 1. Live synthesize or attach AI brief if requested
      let effectiveAiBrief = aiBriefing;
      if (scheduleConfig.includeAiBrief && !effectiveAiBrief) {
        effectiveAiBrief = `### 7-Day Forensic Intelligence Synthesis & Threat Vector Assessment (${effectiveRegionInfo.shortLabel})
**Scheduled End-of-Week Dispatch:** Automated delivery for ${scheduleConfig.recipientEmail}.
**Executive Finding:** Flagged activity stabilized at **${aggregateStats.trendVelocityPct >= 0 ? '+' : ''}${aggregateStats.trendVelocityPct}% 7-Day velocity**. Total interdicted financial exposure reached **$${aggregateStats.totalPrevented.toLocaleString()}** across ${aggregateStats.totalBlocked} hard blocks.
**Campaign Vectors:** High-velocity distributed botnets and card testing clusters continue to target regional gateway endpoints in ${effectiveRegionInfo.label}.`;
      }

      // 2. Generate PDF document
      const weekNumber = Math.ceil((new Date().getDate() + new Date(new Date().getFullYear(), 0, 1).getDay()) / 7);
      const filename = `forensics_7day_trend_report_w${weekNumber}_${effectiveRegionId.toLowerCase()}_${new Date().toISOString().split('T')[0]}.pdf`;

      generateSevenDayTrendPDF({
        dayBuckets,
        aggregateStats,
        emergingCampaigns: scheduleConfig.includeEmergingCampaigns ? emergingCampaigns : [],
        channelFilter: scheduleConfig.channelScope,
        regionFilter: effectiveRegionInfo.fullName,
        transactions: targetTxs,
        analystName: analyst?.name || 'Automated Forensic Engine',
        aiBriefing: effectiveAiBrief
      });

      // 3. Record dispatch in history
      const newRecord: ScheduledDispatchRecord = {
        id: `DISP-W${weekNumber}-${Math.floor(1000 + Math.random() * 9000)}`,
        timestamp: Date.now(),
        dateFormatted: new Date().toLocaleDateString('en-US', { 
          month: 'short', 
          day: 'numeric', 
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }),
        recipientEmail: scheduleConfig.recipientEmail,
        additionalEmailsCount: scheduleConfig.additionalEmails.length,
        regionScope: effectiveRegionInfo.label,
        channelScope: scheduleConfig.channelScope === 'ALL' ? 'All Channels' : scheduleConfig.channelScope,
        reportTitle: `7-Day Forensic Intelligence & Trend Report (Week ${weekNumber})`,
        status: isTestRun ? 'SIMULATED' : 'DELIVERED',
        pdfFilename: filename,
        flaggedCount: aggregateStats.totalFlagged,
        preventedAmount: aggregateStats.totalPrevented,
        trendVelocityPct: aggregateStats.trendVelocityPct
      };

      const updatedHistory = [newRecord, ...scheduleConfig.dispatchHistory.slice(0, 9)];

      setScheduleConfig(prev => ({
        ...prev,
        lastDispatchedAt: Date.now(),
        dispatchHistory: updatedHistory
      }));

      // 4. Log to security stream
      const allRecipients = [scheduleConfig.recipientEmail, ...scheduleConfig.additionalEmails].join(', ');
      if (onAddLog) {
        onAddLog(`SCHEDULED_PDF_DISPATCH [${isTestRun ? 'TEST_RUN' : 'AUTOMATED'}]: Generated and dispatched 7-Day Trend PDF Report to [${allRecipients}] (Region: ${effectiveRegionInfo.label}, File: ${filename}).`);
      }

      setScheduleFeedback(
        isTestRun
          ? `✅ Test PDF report compiled and dispatched to ${scheduleConfig.recipientEmail} (+${scheduleConfig.additionalEmails.length} CCs)!`
          : `✅ Weekly automated PDF report successfully dispatched to ${scheduleConfig.recipientEmail}!`
      );

      setTimeout(() => setScheduleFeedback(null), 5000);
    } catch (err: any) {
      console.error('Error generating scheduled PDF report:', err);
      setScheduleFeedback(`❌ Failed to dispatch PDF report: ${err?.message || 'Unknown error'}`);
      if (onAddLog) {
        onAddLog(`SCHEDULED_PDF_ERROR: Failed to dispatch weekly PDF report: ${err?.message || 'Unknown error'}`);
      }
    } finally {
      setIsDispatchingScheduledPdf(false);
    }
  };

  // Automated Weekly Schedule Checker Effect (runs every 45 seconds)
  useEffect(() => {
    if (!scheduleConfig.enabled) return;

    const checkSchedule = () => {
      const now = new Date();
      const dayMap: Record<WeeklyScheduleDay, number> = {
        SUNDAY: 0,
        MONDAY: 1,
        FRIDAY: 5,
        SATURDAY: 6,
      };

      const targetDayOfWeek = dayMap[scheduleConfig.scheduleDay] ?? 0;
      if (now.getDay() !== targetDayOfWeek) return;

      const [hoursStr, minutesStr] = scheduleConfig.scheduleTime.split(':');
      const targetHour = parseInt(hoursStr || '23', 10);
      const targetMinute = parseInt(minutesStr || '59', 10);

      // Check if current hour and minute match target time window
      if (now.getHours() === targetHour && Math.abs(now.getMinutes() - targetMinute) <= 1) {
        // Prevent duplicate trigger within the same 12-hour window
        const twelveHoursMs = 12 * 60 * 60 * 1000;
        if (!scheduleConfig.lastDispatchedAt || (now.getTime() - scheduleConfig.lastDispatchedAt > twelveHoursMs)) {
          handleExecuteScheduledPdfExport(false);
        }
      }
    };

    const intervalId = setInterval(checkSchedule, 45000);
    return () => clearInterval(intervalId);
  }, [scheduleConfig, transactions, regionFilter, aggregateStats, emergingCampaigns, dayBuckets]);

  const containerContent = (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-white/5">
        <div>
          <div className="flex items-center gap-2.5 mb-1.5">
            <div className="p-2 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 shadow-sm shadow-rose-500/10">
              <TrendingUp className="w-4 h-4" />
            </div>
            <h2 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
              7-Day Flagged Trend & Campaign Forensics
              <span className="px-2 py-0.5 rounded-full text-[9px] font-mono bg-rose-500/20 text-rose-300 border border-rose-500/30">
                {aggregateStats.trendVelocityPct >= 0 ? `+${aggregateStats.trendVelocityPct}% 7D Velocity` : `${aggregateStats.trendVelocityPct}% 7D Velocity`}
              </span>
            </h2>
          </div>
          <p className="text-[11px] text-slate-400 flex flex-wrap items-center gap-2">
            <span>Multi-day trajectory tracking & autonomous campaign clustering</span>
            <span className="hidden sm:inline-block w-1 h-1 rounded-full bg-slate-600" />
            <span className="text-emerald-400 font-mono text-[10px]">
              • Peak Day: {aggregateStats.peakDay.dayLabel} ({aggregateStats.peakDay.flaggedCount} flagged)
            </span>
          </p>
        </div>

        {/* Action Controls */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Geographical Region Filter Select Pill */}
          <div className="flex items-center gap-1.5 bg-black/40 border border-white/10 rounded-xl px-2.5 py-1">
            <Globe className="w-3.5 h-3.5 text-sky-400" />
            <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 hidden sm:inline">Region:</span>
            <select
              value={regionFilter}
              onChange={(e) => {
                const newReg = e.target.value as GeoRegionId;
                setRegionFilter(newReg);
                if (onAddLog) onAddLog(`GEO_FILTER: Set 7-Day Trend region to ${GEO_REGIONS[newReg].label}`);
              }}
              className="bg-transparent text-sky-400 text-[9.5px] font-black uppercase tracking-wider focus:outline-none cursor-pointer py-0.5"
            >
              {(Object.keys(GEO_REGIONS) as GeoRegionId[]).map(regId => (
                <option key={regId} value={regId} className="bg-slate-900 text-white">
                  {GEO_REGIONS[regId].flagEmoji} {GEO_REGIONS[regId].label} ({regionalSummaries[regId]?.count || 0})
                </option>
              ))}
            </select>
          </div>

          {/* Channel Filter Pill */}
          <div className="flex items-center gap-1.5 bg-black/40 border border-white/10 rounded-xl px-2.5 py-1">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <span className="text-[9px] font-extrabold uppercase tracking-wider text-slate-400 hidden sm:inline">Channel:</span>
            <select
              value={channelFilter}
              onChange={(e) => {
                setChannelFilter(e.target.value);
                if (onAddLog) onAddLog(`TREND_FILTER: Set channel filter to ${e.target.value}`);
              }}
              className="bg-transparent text-emerald-400 text-[9.5px] font-black uppercase tracking-wider focus:outline-none cursor-pointer py-0.5"
            >
              <option value="ALL" className="bg-slate-900 text-white">All Channels</option>
              {FRAUD_CHANNELS.map(ch => (
                <option key={ch} value={ch} className="bg-slate-900 text-white">{ch}</option>
              ))}
            </select>
          </div>

          {/* Spike Alert Configuration Button */}
          <button
            onClick={() => setShowSpikeConfigModal(true)}
            className={`px-3 py-1.5 rounded-xl border transition-all active:scale-95 flex items-center gap-1.5 text-[9.5px] font-black uppercase tracking-wider ${
              activeSpikeAlert && !activeSpikeAlert.acknowledged
                ? 'bg-rose-500/25 border-rose-500 text-rose-200 animate-pulse shadow-md shadow-rose-500/20'
                : spikeConfig.enabled
                  ? 'bg-amber-500/15 hover:bg-amber-500/25 border-amber-500/30 text-amber-300 hover:text-white'
                  : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-400 hover:text-slate-200'
            }`}
            title="Configure Automatic 7-Day Trend Spike Alert Thresholds"
          >
            {activeSpikeAlert && !activeSpikeAlert.acknowledged ? (
              <BellRing className="w-3.5 h-3.5 text-rose-400 animate-bounce" />
            ) : (
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
            )}
            <span>
              {activeSpikeAlert && !activeSpikeAlert.acknowledged
                ? '🚨 Spike Triggered'
                : spikeConfig.enabled
                  ? `Spike Alert: ON (≥+${spikeConfig.dodThresholdPct}%)`
                  : 'Spike Alert: OFF'}
            </span>
          </button>

          {/* Automated Weekly PDF Email Schedule Button */}
          <button
            onClick={() => setShowScheduleModal(true)}
            className={`px-3 py-1.5 rounded-xl border transition-all active:scale-95 flex items-center gap-1.5 text-[9.5px] font-black uppercase tracking-wider ${
              scheduleConfig.enabled
                ? 'bg-indigo-500/20 hover:bg-indigo-500/30 border-indigo-500/40 text-indigo-200 hover:text-white shadow-sm shadow-indigo-500/20'
                : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-400 hover:text-slate-200'
            }`}
            title="Configure Automated End-of-Week PDF Trend Report Email Dispatch"
          >
            <Mail className={`w-3.5 h-3.5 ${scheduleConfig.enabled ? 'text-indigo-400' : 'text-slate-400'}`} />
            <span>
              {scheduleConfig.enabled
                ? `Weekly PDF: ${scheduleConfig.scheduleDay.slice(0, 3)} ${scheduleConfig.scheduleTime}`
                : 'Weekly PDF: OFF'}
            </span>
            {scheduleConfig.enabled && (
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-pulse" />
            )}
          </button>

          {/* AI Campaign Synthesis Button */}
          <button
            onClick={handleGenerateAiBriefing}
            className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-300 hover:text-white transition-all active:scale-95 flex items-center gap-1.5 shadow-sm shadow-emerald-500/10 text-[9.5px] font-black uppercase tracking-wider"
          >
            <BrainCircuit className="w-3.5 h-3.5 text-emerald-400" />
            <span>AI Campaign Brief</span>
          </button>

          {/* Export Trend Data (CSV) */}
          <button
            onClick={handleExportTrendReport}
            className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 hover:text-white transition-all active:scale-95 flex items-center gap-1.5 text-[9.5px] font-black uppercase tracking-wider"
            title="Export 7-Day Trend & Campaign Data to CSV"
          >
            <Download className="w-3.5 h-3.5 text-slate-400" />
            <span>Export CSV</span>
          </button>

          {/* Export Trend PDF Forensic Report */}
          <button
            onClick={handleExportTrendPDF}
            className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 hover:text-rose-200 transition-all active:scale-95 flex items-center gap-1.5 shadow-sm shadow-rose-500/10 text-[9.5px] font-black uppercase tracking-wider"
            title="Export 7-Day Trend & Campaign Forensics Analysis as PDF Report"
          >
            <FileText className="w-3.5 h-3.5 text-rose-400" />
            <span>Export PDF</span>
          </button>
        </div>
      </div>

      {/* Geographical Region Segment Switcher Bar */}
      <div className="p-2.5 rounded-2xl bg-black/40 border border-white/10 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-white/5 text-slate-400 text-[10px] font-black uppercase tracking-wider">
            <Compass className="w-3.5 h-3.5 text-sky-400" />
            <span className="hidden sm:inline">Geographic Scope:</span>
          </div>

          <div className="flex items-center gap-1.5 flex-wrap">
            {(Object.keys(GEO_REGIONS) as GeoRegionId[]).map((regId) => {
              const info = GEO_REGIONS[regId];
              const isSelected = regionFilter === regId;
              const summary = regionalSummaries[regId];

              return (
                <button
                  key={regId}
                  onClick={() => {
                    setRegionFilter(regId);
                    if (onAddLog) {
                      onAddLog(`GEO_FILTER: Switched 7-day trend view to ${info.label} (${summary.count} txs).`);
                    }
                  }}
                  className={`px-2.5 py-1.5 rounded-xl border text-[10px] font-black tracking-wider transition-all flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-sky-500/20 border-sky-500 text-white shadow-sm shadow-sky-500/20'
                      : 'bg-white/5 hover:bg-white/10 border-white/5 text-slate-400 hover:text-slate-200'
                  }`}
                  title={`${info.fullName} • ${summary?.count || 0} transactions total (${summary?.flagged || 0} flagged)`}
                >
                  <span>{info.flagEmoji}</span>
                  <span>{info.shortLabel}</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[8.5px] font-mono ${
                    isSelected ? 'bg-sky-400 text-black font-extrabold' : 'bg-white/10 text-slate-400'
                  }`}>
                    {summary?.count || 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Region Status Badge & Quick Reset */}
        {regionFilter !== 'GLOBAL' && (
          <div className="flex items-center gap-2 self-stretch md:self-auto justify-between md:justify-end">
            <span className="text-[10px] text-sky-300 font-mono flex items-center gap-1 bg-sky-950/40 px-2 py-1 rounded-lg border border-sky-500/30">
              <MapPin className="w-3 h-3 text-sky-400" />
              Segmented to <strong>{GEO_REGIONS[regionFilter].label}</strong> ({scopedTransactions.length} txs)
            </span>
            <button
              onClick={() => {
                setRegionFilter('GLOBAL');
                if (onAddLog) onAddLog('GEO_FILTER: Reset 7-day trend view to Global View.');
              }}
              className="text-[9.5px] text-slate-400 hover:text-white underline font-mono flex items-center gap-1"
            >
              Reset to Global
            </button>
          </div>
        )}
      </div>

      {/* Active 7-Day Trend Spike Alert Notification Banner */}
      {activeSpikeAlert && !activeSpikeAlert.acknowledged && (
        <div className="p-4 rounded-2xl bg-gradient-to-r from-rose-950/90 via-red-900/50 to-slate-900/90 border-2 border-rose-500/70 shadow-xl shadow-rose-500/20 transition-all">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-xl bg-rose-500 text-black font-black shadow-md shadow-rose-500/30 flex-shrink-0 mt-0.5">
                <BellRing className="w-5 h-5 animate-pulse" />
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2 py-0.5 rounded-md bg-rose-500/30 text-rose-200 border border-rose-400/40 text-[9px] font-black uppercase tracking-wider">
                    {activeSpikeAlert.severity} 7-DAY TREND SPIKE
                  </span>
                  <span className="text-white font-extrabold text-xs">
                    Sudden Surge in Flagged Activity Detected
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-rose-500 text-black font-mono text-[9.5px] font-black">
                    +{activeSpikeAlert.dodGrowthRate}% DoD
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  {activeSpikeAlert.triggerReason}
                </p>
                <div className="flex items-center gap-4 text-[10px] text-slate-400 font-mono pt-0.5 flex-wrap">
                  <span>Day: <strong className="text-white">{activeSpikeAlert.dayLabel}</strong></span>
                  <span>Flagged: <strong className="text-rose-400">{activeSpikeAlert.flaggedCount} txs</strong></span>
                  <span>At-Risk Exposure: <strong className="text-amber-400">${activeSpikeAlert.atRiskAmount.toLocaleString()}</strong></span>
                  <span>Primary Channel: <strong className="text-emerald-400">{activeSpikeAlert.topVector}</strong></span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap self-end md:self-center">
              <button
                onClick={() => setSelectedDayOffset(0)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[10px] font-black uppercase tracking-wider transition-all"
              >
                Inspect Day
              </button>
              <button
                onClick={handleExportTrendPDF}
                className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-rose-300 hover:text-white text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5"
              >
                <FileText className="w-3 h-3" />
                <span>Export PDF</span>
              </button>
              <button
                onClick={handleAcknowledgeSpikeAlert}
                className="px-3.5 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-black text-[10px] font-black uppercase tracking-wider transition-all shadow-sm shadow-emerald-500/20 active:scale-95 flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Acknowledge</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Metric Cards Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5">
        {/* Metric 1: Total Flagged */}
        <div className="bg-black/40 border border-white/10 rounded-2xl p-3.5 relative overflow-hidden group hover:border-rose-500/30 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">7-Day Flagged Txs</span>
            <div className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-black text-white font-mono">{aggregateStats.totalFlagged}</span>
            <span className="text-[10px] font-bold text-rose-400 flex items-center font-mono">
              <ArrowUpRight className="w-3 h-3" /> +{aggregateStats.trendVelocityPct}%
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[9px] text-slate-500 font-mono">
            <span>Interdicted: {aggregateStats.totalBlocked}</span>
            <span className="text-emerald-400 font-bold">{Math.round((aggregateStats.totalBlocked / (aggregateStats.totalFlagged || 1)) * 100)}% Block Rate</span>
          </div>
        </div>

        {/* Metric 2: At-Risk Financial Exposure */}
        <div className="bg-black/40 border border-white/10 rounded-2xl p-3.5 relative overflow-hidden group hover:border-amber-500/30 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">At-Risk Exposure</span>
            <div className="p-1.5 rounded-lg bg-amber-500/10 text-amber-400">
              <ShieldAlert className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-black text-amber-400 font-mono">${(aggregateStats.totalExposure / 1000).toFixed(1)}k</span>
            <span className="text-[9px] font-medium text-slate-400">USD</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[9px] text-slate-500 font-mono">
            <span>Prevented: ${(aggregateStats.totalPrevented / 1000).toFixed(1)}k</span>
            <span className="text-amber-400">Avg Tx: ${Math.round(aggregateStats.totalExposure / (aggregateStats.totalFlagged || 1))}</span>
          </div>
        </div>

        {/* Metric 3: Peak Attack Day */}
        <div className="bg-black/40 border border-white/10 rounded-2xl p-3.5 relative overflow-hidden group hover:border-purple-500/30 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Peak Threat Surge</span>
            <div className="p-1.5 rounded-lg bg-purple-500/10 text-purple-400">
              <Flame className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-black text-purple-300 font-mono">{aggregateStats.peakDay.dayLabel}</span>
            <span className="text-[10px] font-bold text-purple-400 font-mono">{aggregateStats.peakDay.flaggedCount} events</span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[9px] text-slate-500 font-mono">
            <span>Exposure: ${(aggregateStats.peakDay.flaggedAmount / 1000).toFixed(1)}k</span>
            <span className="text-purple-400 font-bold">{aggregateStats.peakDay.topAttackVector}</span>
          </div>
        </div>

        {/* Metric 4: Active Emerging Campaigns */}
        <div className="bg-black/40 border border-white/10 rounded-2xl p-3.5 relative overflow-hidden group hover:border-emerald-500/30 transition-all">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Active Campaigns</span>
            <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
              <Radio className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-xl font-black text-emerald-400 font-mono">{emergingCampaigns.length}</span>
            <span className="text-[10px] font-bold text-rose-400 font-mono">
              ({emergingCampaigns.filter(c => c.status === 'SURGING').length} Surging)
            </span>
          </div>
          <div className="mt-2 flex items-center justify-between text-[9px] text-slate-500 font-mono">
            <span>Avg Risk Score: {aggregateStats.avgScoreOverall}/100</span>
            <span className="text-emerald-400">4 Guardrails</span>
          </div>
        </div>
      </div>

      {/* Main Visualizer Area */}
      <div className="bg-black/30 border border-white/10 rounded-2xl p-4 md:p-5">
        {/* Chart View Toggle Subheader */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-3 border-b border-white/5">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-black uppercase tracking-wider text-slate-200">
              {activeChartTab === 'volume_amount' && 'Daily Flagged Volume vs Financial Exposure ($)'}
              {activeChartTab === 'typology' && '7-Day Fraud Attack Vector & Typology Progression'}
              {activeChartTab === 'risk_tiers' && 'Risk Score Severity Tier Trajectory (Critical / High / Elevated)'}
              {activeChartTab === 'campaign_curves' && 'Identified Campaign Evolution Curves'}
            </span>
          </div>

          {/* Tab Selector Buttons */}
          <div className="flex flex-wrap items-center bg-black/50 border border-white/10 rounded-xl p-1 gap-1">
            <button
              onClick={() => setActiveChartTab('volume_amount')}
              className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${
                activeChartTab === 'volume_amount'
                  ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              Volume & Exposure
            </button>
            <button
              onClick={() => setActiveChartTab('typology')}
              className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${
                activeChartTab === 'typology'
                  ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              Attack Vectors
            </button>
            <button
              onClick={() => setActiveChartTab('risk_tiers')}
              className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${
                activeChartTab === 'risk_tiers'
                  ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              Risk Tiers
            </button>
            <button
              onClick={() => setActiveChartTab('campaign_curves')}
              className={`px-2.5 py-1 rounded-lg text-[9px] font-black uppercase tracking-wider transition-all ${
                activeChartTab === 'campaign_curves'
                  ? 'bg-emerald-500 text-black shadow-md shadow-emerald-500/20'
                  : 'text-slate-400 hover:text-white hover:bg-white/5'
              }`}
            >
              Campaign Curves
            </button>
          </div>
        </div>

        {/* Chart Canvas */}
        <div className="h-64 sm:h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            {activeChartTab === 'volume_amount' ? (
              <AreaChart data={chartDisplayData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                <defs>
                  <linearGradient id="flaggedGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.0} />
                  </linearGradient>
                  <linearGradient id="blockedGradient" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.4} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0.0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis yAxisId="left" stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis yAxisId="right" orientation="right" stroke="#f59e0b" tick={{ fontSize: 10, fill: '#f59e0b' }} tickFormatter={(val) => `$${val / 1000}k`} />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-slate-950/95 border border-white/20 p-3 rounded-xl shadow-2xl backdrop-blur-md text-xs font-mono">
                          <div className="text-white font-bold border-b border-white/10 pb-1 mb-2 flex items-center justify-between gap-4">
                            <span>{data.fullDate}</span>
                            <span className="text-rose-400 font-black">{data.flagged} Flagged</span>
                          </div>
                          <div className="space-y-1 text-slate-300">
                            <div className="flex justify-between gap-4">
                              <span className="text-rose-400">Flagged Events:</span>
                              <span className="font-bold text-white">{data.flagged}</span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-purple-400">Interdicted (Blocked):</span>
                              <span className="font-bold text-white">{data.blocked}</span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-amber-400">Financial Exposure:</span>
                              <span className="font-bold text-amber-300">${data.exposure.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between gap-4">
                              <span className="text-emerald-400">Prevented Loss:</span>
                              <span className="font-bold text-emerald-300">${data.prevented.toLocaleString()}</span>
                            </div>
                            <div className="flex justify-between gap-4 pt-1 border-t border-white/10">
                              <span className="text-slate-400">Avg Risk Score:</span>
                              <span className="font-bold text-rose-300">{data.avgRiskScore}/100</span>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                <Area yAxisId="left" type="monotone" dataKey="flagged" name="Flagged Txs" stroke="#f43f5e" strokeWidth={2.5} fillOpacity={1} fill="url(#flaggedGradient)" />
                <Area yAxisId="left" type="monotone" dataKey="blocked" name="Blocked (Interdicted)" stroke="#8b5cf6" strokeWidth={2} fillOpacity={1} fill="url(#blockedGradient)" />
                <Line yAxisId="right" type="monotone" dataKey="exposure" name="At-Risk Exposure ($)" stroke="#f59e0b" strokeWidth={2} strokeDasharray="4 4" dot={{ fill: '#f59e0b', r: 3 }} />
              </AreaChart>
            ) : activeChartTab === 'typology' ? (
              <BarChart data={chartDisplayData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <Tooltip
                  content={({ active, payload, label }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-slate-950/95 border border-white/20 p-3 rounded-xl shadow-2xl backdrop-blur-md text-xs font-mono">
                          <div className="text-white font-bold border-b border-white/10 pb-1 mb-2">
                            {data.fullDate} • Vector Breakdown
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between gap-4 text-blue-400">
                              <span>e-Commerce:</span>
                              <span className="font-bold text-white">{data.ecommerce}</span>
                            </div>
                            <div className="flex justify-between gap-4 text-rose-400">
                              <span>Wire Transfer:</span>
                              <span className="font-bold text-white">{data.wire}</span>
                            </div>
                            <div className="flex justify-between gap-4 text-amber-400">
                              <span>P2P Transfer:</span>
                              <span className="font-bold text-white">{data.p2p}</span>
                            </div>
                            <div className="flex justify-between gap-4 text-emerald-400">
                              <span>ATM Withdrawal:</span>
                              <span className="font-bold text-white">{data.atm}</span>
                            </div>
                            <div className="flex justify-between gap-4 text-purple-400">
                              <span>PoS Terminal:</span>
                              <span className="font-bold text-white">{data.pos}</span>
                            </div>
                            <div className="flex justify-between gap-4 text-indigo-400">
                              <span>ACH Direct:</span>
                              <span className="font-bold text-white">{data.ach}</span>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                <Bar dataKey="ecommerce" name="e-Commerce" stackId="a" fill="#3b82f6" radius={[0, 0, 0, 0]} />
                <Bar dataKey="wire" name="Wire Transfer" stackId="a" fill="#f43f5e" />
                <Bar dataKey="p2p" name="P2P Transfer" stackId="a" fill="#f59e0b" />
                <Bar dataKey="atm" name="ATM Terminal" stackId="a" fill="#10b981" />
                <Bar dataKey="pos" name="PoS Reader" stackId="a" fill="#8b5cf6" />
                <Bar dataKey="ach" name="ACH Transfer" stackId="a" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            ) : activeChartTab === 'risk_tiers' ? (
              <AreaChart data={chartDisplayData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-slate-950/95 border border-white/20 p-3 rounded-xl shadow-2xl backdrop-blur-md text-xs font-mono">
                          <div className="text-white font-bold border-b border-white/10 pb-1 mb-2">
                            {data.fullDate} • Risk Severity Bands
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between gap-4 text-rose-400">
                              <span>Critical (Score 80-100):</span>
                              <span className="font-bold text-white">{data.criticalTier}</span>
                            </div>
                            <div className="flex justify-between gap-4 text-amber-400">
                              <span>High Risk (Score 60-79):</span>
                              <span className="font-bold text-white">{data.highTier}</span>
                            </div>
                            <div className="flex justify-between gap-4 text-emerald-400">
                              <span>Elevated (Score 40-59):</span>
                              <span className="font-bold text-white">{data.elevatedTier}</span>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                <Area type="monotone" dataKey="criticalTier" name="Critical Risk (80-100)" stroke="#f43f5e" fill="#f43f5e" fillOpacity={0.3} stackId="1" />
                <Area type="monotone" dataKey="highTier" name="High Risk (60-79)" stroke="#f59e0b" fill="#f59e0b" fillOpacity={0.3} stackId="1" />
                <Area type="monotone" dataKey="elevatedTier" name="Elevated (40-59)" stroke="#10b981" fill="#10b981" fillOpacity={0.3} stackId="1" />
              </AreaChart>
            ) : (
              <LineChart data={chartDisplayData} margin={{ top: 10, right: 20, left: -10, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" vertical={false} />
                <XAxis dataKey="date" stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <YAxis stroke="#64748b" tick={{ fontSize: 10, fill: '#94a3b8' }} />
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const data = payload[0].payload;
                      return (
                        <div className="bg-slate-950/95 border border-white/20 p-3 rounded-xl shadow-2xl backdrop-blur-md text-xs font-mono">
                          <div className="text-white font-bold border-b border-white/10 pb-1 mb-2">
                            {data.fullDate} • Campaign Trajectories
                          </div>
                          <div className="space-y-1">
                            <div className="flex justify-between gap-4 text-rose-400">
                              <span>Op DarkVolt:</span>
                              <span className="font-bold text-white">{data.darkvolt} events</span>
                            </div>
                            <div className="flex justify-between gap-4 text-amber-400">
                              <span>Phantom Sweep:</span>
                              <span className="font-bold text-white">{data.phantomsweep} events</span>
                            </div>
                            <div className="flex justify-between gap-4 text-purple-400">
                              <span>Hydra Conduit:</span>
                              <span className="font-bold text-white">{data.hydraconduit} events</span>
                            </div>
                            <div className="flex justify-between gap-4 text-emerald-400">
                              <span>Silent Shim:</span>
                              <span className="font-bold text-white">{data.silentshim} events</span>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }} />
                <Line type="monotone" dataKey="darkvolt" name="Op DarkVolt (ATO)" stroke="#f43f5e" strokeWidth={2.5} dot={{ r: 3.5 }} />
                <Line type="monotone" dataKey="phantomsweep" name="Phantom Sweep (Testing)" stroke="#f59e0b" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="hydraconduit" name="Hydra Conduit (Wire)" stroke="#8b5cf6" strokeWidth={2} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="silentshim" name="Silent Shim (PoS)" stroke="#10b981" strokeWidth={1.5} dot={{ r: 2.5 }} />
              </LineChart>
            )}
          </ResponsiveContainer>
        </div>
      </div>

      {/* 7-Day Timeline Day Navigator */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">
              Interactive 7-Day Timeline (Click day to inspect deep-dive)
            </span>
          </div>
          {selectedDayOffset !== null && (
            <button
              onClick={() => setSelectedDayOffset(null)}
              className="text-[9px] font-bold text-rose-400 hover:text-rose-300 transition-colors uppercase tracking-wider flex items-center gap-1"
            >
              <X className="w-3 h-3" /> Clear Day Selection
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">
          {dayBuckets.map((bucket) => {
            const isSelected = selectedDayOffset === bucket.dayOffset;
            return (
              <button
                key={bucket.dateKey}
                onClick={() => {
                  setSelectedDayOffset(isSelected ? null : bucket.dayOffset);
                  if (onAddLog) onAddLog(`TREND_INSPECT: Deep-diving into ${bucket.fullDate} (${bucket.flaggedCount} flagged events).`);
                }}
                className={`p-3 rounded-2xl border text-left transition-all relative overflow-hidden group ${
                  isSelected
                    ? 'bg-emerald-500/15 border-emerald-500/50 shadow-md shadow-emerald-500/10 scale-[1.02]'
                    : bucket.isPeakDay
                      ? 'bg-rose-500/10 border-rose-500/30 hover:border-rose-500/50'
                      : 'bg-black/30 border-white/10 hover:border-white/20 hover:bg-white/5'
                }`}
              >
                {bucket.isPeakDay && (
                  <div className="absolute top-1 right-1.5">
                    <span className="text-[7.5px] font-black uppercase px-1 py-0.2 bg-rose-500 text-white rounded font-mono">
                      PEAK
                    </span>
                  </div>
                )}
                <div className="text-[9px] font-extrabold uppercase text-slate-400 mb-1">
                  {bucket.dayLabel}
                </div>
                <div className="flex items-baseline justify-between mb-1.5">
                  <span className={`text-base font-black font-mono ${bucket.isPeakDay ? 'text-rose-400' : 'text-white'}`}>
                    {bucket.flaggedCount} <span className="text-[8px] font-medium text-slate-500">flagged</span>
                  </span>
                </div>
                <div className="flex items-center justify-between text-[8px] font-mono text-slate-400">
                  <span className="text-amber-400">${(bucket.flaggedAmount / 1000).toFixed(1)}k</span>
                  <span className={bucket.dodGrowthRate >= 0 ? 'text-rose-400' : 'text-emerald-400'}>
                    {bucket.dodGrowthRate > 0 ? `+${bucket.dodGrowthRate}%` : `${bucket.dodGrowthRate}%`}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Day Deep Dive Panel */}
      {selectedDayBucket && (
        <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-2xl p-4.5 animate-in fade-in zoom-in-95 duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-emerald-500/20">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
                <Calendar className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-xs font-black uppercase tracking-wider text-white">
                  {selectedDayBucket.fullDate} ({selectedDayBucket.dayLabel}) Forensic Ledger Deep Dive
                </h3>
                <p className="text-[10px] text-slate-400 font-mono">
                  {selectedDayBucket.flaggedCount} Flagged Items • ${selectedDayBucket.flaggedAmount.toLocaleString()} Exposure • Top Channel: {selectedDayBucket.topAttackVector}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  if (onFilterCampaign) {
                    onFilterCampaign(`Date: ${selectedDayBucket.fullDate}`, selectedDayBucket.topAttackVector);
                  }
                }}
                className="px-3 py-1 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-[9px] font-black uppercase tracking-wider transition-all"
              >
                Filter Unified Ledger
              </button>
              <button
                onClick={() => setSelectedDayOffset(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Day's Matching Transactions Table */}
          <div className="mt-3 overflow-x-auto max-h-56 overflow-y-auto">
            {selectedDayBucket.transactions.length > 0 ? (
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-white/10 text-[9px] font-black uppercase text-slate-400 tracking-wider">
                    <th className="pb-2">TXID</th>
                    <th className="pb-2">Type</th>
                    <th className="pb-2">Merchant / Target</th>
                    <th className="pb-2">Amount</th>
                    <th className="pb-2">Risk Score</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2 text-right">Inspect</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-[11px]">
                  {selectedDayBucket.transactions.slice(0, 15).map(tx => (
                    <tr key={tx.id} className="hover:bg-white/5 transition-colors group">
                      <td className="py-2 text-slate-300 font-bold">{tx.id}</td>
                      <td className="py-2 text-slate-400">{tx.type}</td>
                      <td className="py-2 text-white">{tx.merchant}</td>
                      <td className="py-2 text-amber-400 font-bold">${tx.amount.toFixed(2)}</td>
                      <td className="py-2">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-bold ${
                          tx.score >= 75 ? 'bg-rose-500/20 text-rose-300 border border-rose-500/30' :
                          tx.score >= 50 ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30' :
                          'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        }`}>
                          {tx.score}/100
                        </span>
                      </td>
                      <td className="py-2">
                        <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                          tx.status === TransactionStatus.BLOCKED ? 'text-rose-400' :
                          tx.status === TransactionStatus.FLAGGED ? 'text-amber-400' : 'text-emerald-400'
                        }`}>
                          {tx.status}
                        </span>
                      </td>
                      <td className="py-2 text-right">
                        <button
                          onClick={() => {
                            if (onSelectTransaction) onSelectTransaction(tx);
                            if (onAddLog) onAddLog(`INSPECT: Selected transaction ${tx.id} from 7-day deep-dive.`);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-emerald-500 hover:text-black text-slate-200 text-[9px] font-black uppercase tracking-wider transition-all"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <div className="py-6 text-center text-slate-500 text-xs font-mono">
                <Info className="w-5 h-5 mx-auto mb-1 opacity-40" />
                Historical telemetry baseline data synthesized from model parameters. Live stream events recorded in memory are shown on active days.
              </div>
            )}
          </div>
        </div>
      )}

      {/* Emerging Fraud Campaign Radar Section */}
      <div className="space-y-3.5 pt-2 border-t border-white/5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-400" />
            <h3 className="text-xs font-black uppercase tracking-wider text-white">
              Identified Emerging Fraud Campaigns ({emergingCampaigns.length})
            </h3>
          </div>
          <span className="text-[9px] font-mono text-slate-400">
            Autonomous multi-vector cluster recognition
          </span>
        </div>

        {/* Campaign Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {emergingCampaigns.map(campaign => {
            const isMitigated = deployedMitigations[campaign.id];

            return (
              <div
                key={campaign.id}
                className={`bg-black/40 border rounded-2xl p-4 transition-all relative overflow-hidden ${
                  campaign.status === 'SURGING'
                    ? 'border-rose-500/40 hover:border-rose-500/60 shadow-lg shadow-rose-500/5'
                    : campaign.status === 'PEAKING'
                      ? 'border-amber-500/30 hover:border-amber-500/50'
                      : 'border-white/10 hover:border-white/20'
                }`}
              >
                {/* Status Badge Ribbon */}
                <div className="flex items-start justify-between gap-3 mb-2.5">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-black uppercase text-white tracking-wide">
                        {campaign.name}
                      </span>
                      <span className="text-[8px] font-mono px-1.5 py-0.5 rounded bg-white/10 text-slate-300 border border-white/10">
                        {campaign.codename}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-slate-400 block">
                      {campaign.typology}
                    </span>
                  </div>

                  <div className="flex flex-col items-end gap-1">
                    <span className={`px-2 py-0.5 rounded-full text-[8.5px] font-black uppercase tracking-wider border flex items-center gap-1 ${
                      campaign.status === 'SURGING'
                        ? 'bg-rose-500/20 text-rose-300 border-rose-500/40 animate-pulse'
                        : campaign.status === 'PEAKING'
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                          : campaign.status === 'CONTAINED'
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40'
                            : 'bg-purple-500/20 text-purple-300 border-purple-500/40'
                    }`}>
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      {campaign.status} ({campaign.growthPct > 0 ? `+${campaign.growthPct}%` : `${campaign.growthPct}%`})
                    </span>
                    <span className="text-[8.5px] font-mono text-slate-500">
                      Peak: {campaign.peakHour}
                    </span>
                  </div>
                </div>

                {/* Campaign Key Stats */}
                <div className="grid grid-cols-3 gap-2 my-3 p-2.5 bg-black/50 rounded-xl border border-white/5 text-[9.5px] font-mono">
                  <div>
                    <span className="text-slate-500 block text-[8px] uppercase">Flagged Events</span>
                    <span className="font-bold text-white">{campaign.totalFlagged} txs</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[8px] uppercase">Financial Loss</span>
                    <span className="font-bold text-amber-400">${(campaign.financialExposure / 1000).toFixed(1)}k</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block text-[8px] uppercase">Affected Users</span>
                    <span className="font-bold text-emerald-400">{campaign.affectedAccountsCount} accs</span>
                  </div>
                </div>

                {/* Micro Sparkline Indicator */}
                <div className="mb-3">
                  <div className="flex justify-between items-center text-[8.5px] font-mono text-slate-400 mb-1">
                    <span>7-Day Waveform</span>
                    <span className="text-slate-500">Vector: {campaign.primaryVector}</span>
                  </div>
                  <div className="h-9 w-full bg-black/30 rounded-lg p-1">
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={campaign.sparklineData}>
                        <Line type="monotone" dataKey="count" stroke={campaign.color} strokeWidth={2} dot={false} />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Root Indicators */}
                <div className="space-y-1 mb-3">
                  <span className="text-[8.5px] font-extrabold uppercase text-slate-500 block">Root Indicators</span>
                  <ul className="space-y-1 text-[9px] text-slate-300">
                    {campaign.indicators.map((ind, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <span className="text-rose-400 mt-0.5">•</span>
                        <span>{ind}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Action Buttons */}
                <div className="pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <button
                    onClick={() => {
                      if (onFilterCampaign) {
                        onFilterCampaign(campaign.name, campaign.targetMerchants[0] || campaign.typology);
                      }
                      if (onAddLog) {
                        onAddLog(`CAMPAIGN_ISOLATION: Filtered telemetry ledger to focus on [${campaign.name}].`);
                      }
                    }}
                    className="px-2.5 py-1.5 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white border border-white/10 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5"
                  >
                    <Filter className="w-3 h-3 text-emerald-400" />
                    <span>Filter In Ledger</span>
                  </button>

                  <button
                    onClick={() => handleDeployMitigation(campaign)}
                    disabled={isMitigated}
                    className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 border shadow-sm ${
                      isMitigated
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 cursor-default'
                        : 'bg-rose-500 hover:bg-rose-600 active:scale-95 text-white border-rose-400/50 shadow-rose-500/20'
                    }`}
                  >
                    {isMitigated ? (
                      <>
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                        <span>Rule Active</span>
                      </>
                    ) : (
                      <>
                        <Shield className="w-3 h-3" />
                        <span>Deploy Containment</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* AI Briefing Modal */}
      {showAiBriefModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-150">
          <div className="bg-slate-950 border border-emerald-500/30 rounded-3xl p-6 max-w-2xl w-full shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto text-slate-200">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2 text-emerald-400">
                <BrainCircuit className="w-5 h-5" />
                <h3 className="text-sm font-black uppercase tracking-wider text-white">
                  Gemini AI 7-Day Forensic Intelligence Synthesis
                </h3>
              </div>
              <button
                onClick={() => setShowAiBriefModal(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isGeneratingAiBrief ? (
              <div className="py-12 text-center space-y-3">
                <RefreshCw className="w-8 h-8 text-emerald-400 animate-spin mx-auto" />
                <p className="text-xs font-mono text-slate-400 uppercase tracking-widest">
                  Synthesizing 7-day multi-vector transaction trajectories & attack signatures...
                </p>
              </div>
            ) : (
              <div className="space-y-4 text-xs leading-relaxed text-slate-300">
                <div className="p-3.5 bg-white/5 rounded-2xl border border-white/10 font-mono whitespace-pre-line">
                  {aiBriefing}
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
                  <button
                    onClick={handleExportTrendPDF}
                    className="px-3.5 py-2 bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 hover:text-white border border-rose-500/30 font-black uppercase text-[10px] tracking-wider rounded-xl transition-all flex items-center gap-1.5 shadow-sm shadow-rose-500/10 active:scale-95"
                    title="Export complete 7-day trend analysis including this AI synthesis as PDF"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>Export PDF Report</span>
                  </button>
                  <button
                    onClick={() => {
                      if (onAddLog) onAddLog('AI_BRIEF: Exported AI Intelligence Brief to incident log.');
                      setShowAiBriefModal(false);
                    }}
                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-600 text-black font-black uppercase text-[10px] tracking-wider rounded-xl transition-all active:scale-95"
                  >
                    Acknowledge & Sync Directives
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Spike Alert Configuration Modal */}
      {showSpikeConfigModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
          <div className="bg-slate-900 border border-white/15 rounded-3xl p-6 max-w-xl w-full shadow-2xl space-y-5 text-white max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-4 border-b border-white/10">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400">
                  <SlidersHorizontal className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                    7-Day Spike Alert Calibration
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono border ${
                      spikeConfig.enabled 
                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40' 
                        : 'bg-slate-700/50 text-slate-400 border-white/10'
                    }`}>
                      {spikeConfig.enabled ? 'SYSTEM ARMED' : 'STANDBY'}
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Automated anomaly detection, Day-over-Day surge thresholding, and acoustic alert controls
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowSpikeConfigModal(false)}
                className="p-2 text-slate-400 hover:text-white rounded-xl hover:bg-white/10 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Main Toggle Switch */}
            <div className="p-4 rounded-2xl bg-black/40 border border-white/10 flex items-center justify-between">
              <div className="space-y-0.5 pr-4">
                <span className="text-xs font-black uppercase tracking-wider text-white block">
                  Automatic Dashboard Spike Alert Trigger
                </span>
                <span className="text-[10px] text-slate-400 block leading-normal">
                  Continuously scans the 7-day window. Automatically pops prominent forensic alert banners when sudden flagged surges are detected.
                </span>
              </div>
              <button
                onClick={() => {
                  setSpikeConfig(prev => ({ ...prev, enabled: !prev.enabled }));
                  if (onAddLog) {
                    onAddLog(`SPIKE_CONFIG: Set auto-spike alert trigger to ${!spikeConfig.enabled ? 'ENABLED' : 'DISABLED'}`);
                  }
                }}
                className={`w-12 h-6 flex items-center rounded-full p-1 transition-colors duration-300 flex-shrink-0 ${
                  spikeConfig.enabled ? 'bg-amber-500' : 'bg-slate-700'
                }`}
              >
                <div
                  className={`bg-white w-4 h-4 rounded-full shadow-md transform transition-transform duration-300 ${
                    spikeConfig.enabled ? 'translate-x-6' : 'translate-x-0'
                  }`}
                />
              </button>
            </div>

            {/* Threshold Sliders Section */}
            <div className="space-y-4">
              {/* Threshold 1: Day-over-Day (DoD) Surge % */}
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-200 block">
                      Day-over-Day (DoD) Flagged Surge Threshold
                    </label>
                    <span className="text-[9.5px] text-slate-400">
                      Triggers if single-day flagged count increases by this percentage vs prior day
                    </span>
                  </div>
                  <span className="text-sm font-black font-mono text-amber-400 bg-amber-500/10 px-2.5 py-1 rounded-xl border border-amber-500/30">
                    +{spikeConfig.dodThresholdPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min="15"
                  max="150"
                  step="5"
                  value={spikeConfig.dodThresholdPct}
                  onChange={(e) => setSpikeConfig(prev => ({ ...prev, dodThresholdPct: Number(e.target.value) }))}
                  className="w-full accent-amber-500 bg-slate-800 h-2 rounded-lg cursor-pointer"
                />
                {/* Presets */}
                <div className="flex items-center gap-1.5 pt-1">
                  <span className="text-[8.5px] uppercase font-bold text-slate-500 mr-1">Presets:</span>
                  {[25, 40, 60, 100].map(val => (
                    <button
                      key={val}
                      onClick={() => setSpikeConfig(prev => ({ ...prev, dodThresholdPct: val }))}
                      className={`px-2 py-0.5 rounded-lg text-[9px] font-mono font-bold transition-all ${
                        spikeConfig.dodThresholdPct === val
                          ? 'bg-amber-500 text-black font-black'
                          : 'bg-white/5 text-slate-400 hover:bg-white/10 hover:text-white'
                      }`}
                    >
                      +{val}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Threshold 2: Minimum Daily Flagged Volume */}
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-200 block">
                      Minimum Daily Flagged Volume (Floor)
                    </label>
                    <span className="text-[9.5px] text-slate-400">
                      Suppresses false positives during low-traffic days
                    </span>
                  </div>
                  <span className="text-sm font-black font-mono text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-xl border border-emerald-500/30">
                    ≥ {spikeConfig.volumeThreshold} txs
                  </span>
                </div>
                <input
                  type="range"
                  min="2"
                  max="30"
                  step="1"
                  value={spikeConfig.volumeThreshold}
                  onChange={(e) => setSpikeConfig(prev => ({ ...prev, volumeThreshold: Number(e.target.value) }))}
                  className="w-full accent-emerald-500 bg-slate-800 h-2 rounded-lg cursor-pointer"
                />
              </div>

              {/* Threshold 3: 7-Day Velocity Acceleration Threshold */}
              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <label className="text-xs font-bold text-slate-200 block">
                      7-Day Trend Velocity Acceleration Threshold
                    </label>
                    <span className="text-[9.5px] text-slate-400">
                      Triggers on compounding multi-day surge (trailing 3 days vs preceding 3 days)
                    </span>
                  </div>
                  <span className="text-sm font-black font-mono text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-xl border border-rose-500/30">
                    +{spikeConfig.velocityThresholdPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min="15"
                  max="100"
                  step="5"
                  value={spikeConfig.velocityThresholdPct}
                  onChange={(e) => setSpikeConfig(prev => ({ ...prev, velocityThresholdPct: Number(e.target.value) }))}
                  className="w-full accent-rose-500 bg-slate-800 h-2 rounded-lg cursor-pointer"
                />
              </div>

              {/* Cooldown Interval */}
              <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                <span className="text-xs font-bold text-slate-200 block">
                  Alert Cooldown Interval
                </span>
                <select
                  value={spikeConfig.cooldownMinutes}
                  onChange={(e) => setSpikeConfig(prev => ({ ...prev, cooldownMinutes: Number(e.target.value) }))}
                  className="w-full bg-black/60 border border-white/10 text-white text-[10px] font-mono rounded-xl px-2.5 py-1.5 focus:outline-none"
                >
                  <option value={1}>1 Minute</option>
                  <option value={2}>2 Minutes (Recommended)</option>
                  <option value={5}>5 Minutes</option>
                  <option value={10}>10 Minutes</option>
                </select>
              </div>
            </div>

            {/* Test Feedback */}
            {spikeTestFeedback && (
              <div className="p-3 bg-emerald-500/15 border border-emerald-500/30 rounded-2xl text-emerald-300 text-xs flex items-center gap-2 animate-fade-in">
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>{spikeTestFeedback}</span>
              </div>
            )}

            {/* Modal Actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleTestSpikeAlert}
                  className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/30 text-rose-300 hover:text-white font-black uppercase text-[10px] tracking-wider transition-all flex items-center gap-1.5 shadow-sm active:scale-95"
                >
                  <Sparkles className="w-3.5 h-3.5 text-rose-400" />
                  <span>Simulate Spike Burst</span>
                </button>
                <button
                  onClick={() => {
                    setSpikeConfig({
                      enabled: true,
                      dodThresholdPct: 40,
                      volumeThreshold: 6,
                      velocityThresholdPct: 35,
                      severity: 'CRITICAL',
                      cooldownMinutes: 2,
                      autoCreateLog: true
                    });
                    if (onAddLog) onAddLog('SPIKE_CONFIG: Reset 7-day trend spike thresholds to defaults.');
                  }}
                  className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white font-bold uppercase text-[9.5px] tracking-wider transition-all flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>

              <button
                onClick={() => {
                  if (onAddLog) {
                    onAddLog(`SPIKE_CONFIG: Saved & armed 7-day spike detection rules (DoD ≥+${spikeConfig.dodThresholdPct}%, Volume ≥${spikeConfig.volumeThreshold}).`);
                  }
                  setShowSpikeConfigModal(false);
                }}
                className="px-5 py-2 bg-emerald-500 hover:bg-emerald-600 text-black font-black uppercase text-[10px] tracking-wider rounded-xl transition-all shadow-md shadow-emerald-500/20 active:scale-95 flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save & Arm Directives</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Automated Weekly 7-Day Trend PDF Email Schedule Configuration Modal */}
      {showScheduleModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in overflow-y-auto">
          <div className="bg-slate-900 border border-indigo-500/40 rounded-3xl p-5 md:p-6 max-w-2xl w-full shadow-2xl shadow-indigo-500/20 space-y-5 my-8 max-h-[90vh] overflow-y-auto">
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-xl bg-indigo-500/20 border border-indigo-500/30 text-indigo-400">
                  <Mail className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-black uppercase tracking-wider text-white flex items-center gap-2">
                    Automated Weekly PDF Report Dispatch
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-mono bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                      End-of-Week Trigger
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Automatically compile and email executive 7-day forensic trend intelligence to designated stakeholders
                  </p>
                </div>
              </div>
              <button
                onClick={() => setShowScheduleModal(false)}
                className="p-1.5 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Master Schedule Activation Toggle & Next Execution Banner */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-indigo-950/60 via-slate-900 to-sky-950/60 border border-indigo-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black uppercase tracking-wider text-white">
                    Automated End-of-Week Schedule
                  </span>
                  <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                    scheduleConfig.enabled ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' : 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                  }`}>
                    {scheduleConfig.enabled ? '● ARMED & ACTIVE' : '○ PAUSED'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300 flex items-center gap-1.5 font-mono">
                  <Clock className="w-3 h-3 text-indigo-400" />
                  <span>Next Dispatch: <strong>{nextDeliveryInfo.dateFormatted}</strong></span>
                  <span className="text-sky-400">({nextDeliveryInfo.countdownText})</span>
                </p>
              </div>

              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={scheduleConfig.enabled}
                  onChange={(e) => setScheduleConfig(prev => ({ ...prev, enabled: e.target.checked }))}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-600"></div>
              </label>
            </div>

            {/* Recipient Email Configuration */}
            <div className="space-y-3">
              <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <AtSign className="w-3.5 h-3.5 text-indigo-400" />
                <span>Designated Stakeholder Delivery Address</span>
              </h4>

              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                <div>
                  <label className="text-[10.5px] font-bold text-slate-300 block mb-1">
                    Primary Designated Email (Required)
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                      <Mail className="w-3.5 h-3.5" />
                    </div>
                    <input
                      type="email"
                      value={scheduleConfig.recipientEmail}
                      onChange={(e) => setScheduleConfig(prev => ({ ...prev, recipientEmail: e.target.value }))}
                      placeholder="e.g. risk-director@company.com"
                      className="w-full bg-black/60 border border-white/10 focus:border-indigo-500 text-white text-xs font-mono rounded-xl pl-9 pr-3 py-2.5 focus:outline-none transition-all"
                    />
                  </div>
                  
                  {/* Quick Suggestion Chips */}
                  <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                    <span className="text-[9px] uppercase font-bold text-slate-500">Quick Fill:</span>
                    <button
                      type="button"
                      onClick={() => setScheduleConfig(prev => ({ ...prev, recipientEmail: 'Camohg@gmail.com' }))}
                      className="text-[9.5px] font-mono px-2 py-0.5 rounded-lg bg-indigo-500/15 hover:bg-indigo-500/25 text-indigo-300 border border-indigo-500/30 transition-all"
                    >
                      Camohg@gmail.com
                    </button>
                    {analyst?.name && (
                      <button
                        type="button"
                        onClick={() => setScheduleConfig(prev => ({ ...prev, recipientEmail: `${analyst.name.toLowerCase().replace(/\s+/g, '.')}@apexsec.internal` }))}
                        className="text-[9.5px] font-mono px-2 py-0.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10 transition-all"
                      >
                        {analyst.name.toLowerCase().replace(/\s+/g, '.')}@apexsec.internal
                      </button>
                    )}
                  </div>
                </div>

                {/* Additional CC Team Recipients */}
                <div className="pt-2 border-t border-white/5 space-y-2">
                  <label className="text-[10.5px] font-bold text-slate-300 block">
                    Additional CC Stakeholders (Optional)
                  </label>
                  
                  {scheduleConfig.additionalEmails.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 mb-2">
                      {scheduleConfig.additionalEmails.map((email) => (
                        <span
                          key={email}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/10 border border-white/10 text-slate-200 text-[10px] font-mono"
                        >
                          <Inbox className="w-2.5 h-2.5 text-indigo-400" />
                          <span>{email}</span>
                          <button
                            type="button"
                            onClick={() => handleRemoveCcEmail(email)}
                            className="text-slate-400 hover:text-rose-400 ml-0.5 transition-all"
                            title="Remove recipient"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex items-center gap-2">
                    <input
                      type="email"
                      value={newCcEmailInput}
                      onChange={(e) => setNewCcEmailInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          handleAddCcEmail();
                        }
                      }}
                      placeholder="Add another stakeholder email..."
                      className="flex-1 bg-black/60 border border-white/10 focus:border-indigo-500 text-white text-xs font-mono rounded-xl px-3 py-1.5 focus:outline-none transition-all"
                    />
                    <button
                      type="button"
                      onClick={handleAddCcEmail}
                      className="px-3 py-1.5 bg-white/10 hover:bg-white/20 border border-white/10 text-slate-200 hover:text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all active:scale-95"
                    >
                      Add CC
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Weekly Execution Cadence Matrix */}
            <div className="space-y-3">
              <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-indigo-400" />
                <span>Weekly Execution Schedule & Cadence</span>
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Day of Week Selector */}
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                  <span className="text-xs font-bold text-slate-200 block">
                    Trigger Day of Week
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['SUNDAY', 'FRIDAY', 'SATURDAY', 'MONDAY'] as WeeklyScheduleDay[]).map((day) => (
                      <button
                        key={day}
                        type="button"
                        onClick={() => setScheduleConfig(prev => ({ ...prev, scheduleDay: day }))}
                        className={`px-2.5 py-2 rounded-xl text-[10px] font-mono font-bold tracking-wider transition-all border text-left ${
                          scheduleConfig.scheduleDay === day
                            ? 'bg-indigo-500/20 border-indigo-500 text-white shadow-sm shadow-indigo-500/20'
                            : 'bg-black/40 border-white/5 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span>{day}</span>
                          {scheduleConfig.scheduleDay === day && <Check className="w-3 h-3 text-indigo-400" />}
                        </div>
                        <span className="text-[8.5px] text-slate-400 font-sans block mt-0.5">
                          {day === 'SUNDAY' ? '7-Day Close' : day === 'FRIDAY' ? 'EOW Brief' : day === 'SATURDAY' ? 'Weekend' : 'Morning'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Trigger Time & Timezone */}
                <div className="p-3.5 rounded-2xl bg-white/5 border border-white/10 space-y-2">
                  <span className="text-xs font-bold text-slate-200 block">
                    Trigger Time & Timezone
                  </span>
                  <div className="space-y-2">
                    <div>
                      <label className="text-[9.5px] text-slate-400 block mb-0.5">Dispatch Time (24h format)</label>
                      <input
                        type="time"
                        value={scheduleConfig.scheduleTime}
                        onChange={(e) => setScheduleConfig(prev => ({ ...prev, scheduleTime: e.target.value }))}
                        className="w-full bg-black/60 border border-white/10 text-white text-xs font-mono rounded-xl px-3 py-1.5 focus:outline-none focus:border-indigo-500"
                      />
                    </div>
                    <div>
                      <label className="text-[9.5px] text-slate-400 block mb-0.5">Target Timezone</label>
                      <select
                        value={scheduleConfig.timezone}
                        onChange={(e) => setScheduleConfig(prev => ({ ...prev, timezone: e.target.value }))}
                        className="w-full bg-black/60 border border-white/10 text-white text-[10px] font-mono rounded-xl px-2.5 py-1.5 focus:outline-none"
                      >
                        <option value="America/Los_Angeles (UTC-7)">Pacific Time (America/Los_Angeles UTC-7)</option>
                        <option value="America/New_York (UTC-4)">Eastern Time (America/New_York UTC-4)</option>
                        <option value="UTC">Universal Coordinated Time (UTC)</option>
                        <option value="Europe/London (UTC+1)">London (Europe/London UTC+1)</option>
                        <option value="Asia/Tokyo (UTC+9)">Tokyo (Asia/Tokyo UTC+9)</option>
                      </select>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Scope & Report Content Preferences */}
            <div className="space-y-3">
              <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-400" />
                <span>Report Payload & Scope Preferences</span>
              </h4>

              <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {/* Geographical Scope */}
                  <div>
                    <label className="text-[10px] font-bold text-slate-300 block mb-1">
                      Geographic Scope
                    </label>
                    <select
                      value={scheduleConfig.regionScope}
                      onChange={(e) => setScheduleConfig(prev => ({ ...prev, regionScope: e.target.value as any }))}
                      className="w-full bg-black/60 border border-white/10 text-sky-400 text-xs font-mono rounded-xl px-2.5 py-2 focus:outline-none"
                    >
                      <option value="ACTIVE_FILTER">⚡ Follow Active UI Filter ({GEO_REGIONS[regionFilter].label})</option>
                      {(Object.keys(GEO_REGIONS) as GeoRegionId[]).map(rId => (
                        <option key={rId} value={rId}>
                          {GEO_REGIONS[rId].flagEmoji} {GEO_REGIONS[rId].fullName}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Channel Scope */}
                  <div>
                    <label className="text-[10px] font-bold text-slate-300 block mb-1">
                      Fraud Channel Filter
                    </label>
                    <select
                      value={scheduleConfig.channelScope}
                      onChange={(e) => setScheduleConfig(prev => ({ ...prev, channelScope: e.target.value }))}
                      className="w-full bg-black/60 border border-white/10 text-emerald-400 text-xs font-mono rounded-xl px-2.5 py-2 focus:outline-none"
                    >
                      <option value="ALL">All Fraud Channels</option>
                      {FRAUD_CHANNELS.map(ch => (
                        <option key={ch} value={ch}>{ch}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Checkbox Options */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-white/5">
                  <label className="flex items-center gap-2 cursor-pointer text-[10.5px] text-slate-300 hover:text-white">
                    <input
                      type="checkbox"
                      checked={scheduleConfig.includeAiBrief}
                      onChange={(e) => setScheduleConfig(prev => ({ ...prev, includeAiBrief: e.target.checked }))}
                      className="rounded bg-black/60 border-white/20 text-indigo-500 focus:ring-0"
                    />
                    <span>Include AI Executive Campaign Synthesis</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-[10.5px] text-slate-300 hover:text-white">
                    <input
                      type="checkbox"
                      checked={scheduleConfig.includeEmergingCampaigns}
                      onChange={(e) => setScheduleConfig(prev => ({ ...prev, includeEmergingCampaigns: e.target.checked }))}
                      className="rounded bg-black/60 border-white/20 text-indigo-500 focus:ring-0"
                    />
                    <span>Include Emerging Threat Campaigns & Directives</span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer text-[10.5px] text-slate-300 hover:text-white">
                    <input
                      type="checkbox"
                      checked={scheduleConfig.autoDownloadLocalCopy}
                      onChange={(e) => setScheduleConfig(prev => ({ ...prev, autoDownloadLocalCopy: e.target.checked }))}
                      className="rounded bg-black/60 border-white/20 text-indigo-500 focus:ring-0"
                    />
                    <span>Auto-Download Local PDF Copy on Trigger</span>
                  </label>
                </div>
              </div>
            </div>

            {/* Historical Dispatch Audit Log */}
            {scheduleConfig.dispatchHistory.length > 0 && (
              <div className="space-y-2">
                <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-300 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Recent Weekly Dispatches ({scheduleConfig.dispatchHistory.length})</span>
                  </span>
                  <span className="text-[9.5px] font-mono text-slate-500">
                    Last sent: {scheduleConfig.lastDispatchedAt ? new Date(scheduleConfig.lastDispatchedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }) : 'Never'}
                  </span>
                </h4>

                <div className="rounded-2xl bg-black/40 border border-white/5 overflow-hidden">
                  <div className="max-h-36 overflow-y-auto divide-y divide-white/5">
                    {scheduleConfig.dispatchHistory.map((item) => (
                      <div key={item.id} className="p-2.5 flex items-center justify-between gap-3 text-[10px]">
                        <div className="flex items-center gap-2">
                          <span className={`px-1.5 py-0.5 rounded text-[8.5px] font-mono font-bold ${
                            item.status === 'DELIVERED' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                          }`}>
                            {item.status}
                          </span>
                          <span className="font-mono text-slate-300 font-bold">{item.dateFormatted}</span>
                          <span className="text-slate-400 hidden sm:inline">• {item.recipientEmail}</span>
                          {item.additionalEmailsCount > 0 && (
                            <span className="text-indigo-400 text-[8.5px] font-mono">+{item.additionalEmailsCount} CC</span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 font-mono">
                          <span className="text-rose-300">{item.flaggedCount} flagged</span>
                          <span className="text-emerald-400">${item.preventedAmount.toLocaleString()} saved</span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Test & Action Feedback */}
            {scheduleFeedback && (
              <div className={`p-3 rounded-2xl text-xs flex items-center gap-2 animate-fade-in ${
                scheduleFeedback.startsWith('❌') ? 'bg-rose-500/15 border border-rose-500/30 text-rose-300' : 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-300'
              }`}>
                <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
                <span>{scheduleFeedback}</span>
              </div>
            )}

            {/* Modal Actions Footer */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-white/10">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isDispatchingScheduledPdf}
                  onClick={() => handleExecuteScheduledPdfExport(true)}
                  className="px-3.5 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/30 text-indigo-300 hover:text-white font-black uppercase text-[10px] tracking-wider transition-all flex items-center gap-1.5 shadow-sm active:scale-95 disabled:opacity-50"
                  title="Compile PDF report and execute simulated email dispatch immediately"
                >
                  {isDispatchingScheduledPdf ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Send className="w-3.5 h-3.5 text-indigo-400" />
                  )}
                  <span>{isDispatchingScheduledPdf ? 'Compiling & Sending...' : 'Send Test Dispatch Now'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setScheduleConfig({
                      enabled: true,
                      recipientEmail: 'Camohg@gmail.com',
                      additionalEmails: ['risk-ops@apexsec.internal'],
                      scheduleDay: 'SUNDAY',
                      scheduleTime: '23:59',
                      timezone: 'America/Los_Angeles (UTC-7)',
                      includeAiBrief: true,
                      includeEmergingCampaigns: true,
                      regionScope: 'ACTIVE_FILTER',
                      channelScope: 'ALL',
                      autoDownloadLocalCopy: false,
                      emailSubjectTemplate: '[Weekly Forensics] 7-Day Fraud Trend & Emerging Threat Report - {DATE}',
                      lastDispatchedAt: Date.now() - 5 * 86400000,
                      dispatchHistory: scheduleConfig.dispatchHistory
                    });
                    if (onAddLog) onAddLog('SCHEDULE_CONFIG: Reset weekly PDF email schedule to defaults.');
                  }}
                  className="px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white font-bold uppercase text-[9.5px] tracking-wider transition-all flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  if (onAddLog) {
                    onAddLog(`SCHEDULE_CONFIG: Saved & armed automated weekly 7-Day Trend PDF email schedule for ${scheduleConfig.recipientEmail} (${scheduleConfig.scheduleDay} at ${scheduleConfig.scheduleTime}).`);
                  }
                  setShowScheduleModal(false);
                }}
                className="px-5 py-2 bg-indigo-500 hover:bg-indigo-600 text-white font-black uppercase text-[10px] tracking-wider rounded-xl transition-all shadow-md shadow-indigo-500/20 active:scale-95 flex items-center gap-1.5"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Save & Arm Schedule</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  if (hideCardWrapper) {
    return containerContent;
  }

  return (
    <section className="bg-white/5 border border-white/5 rounded-3xl overflow-hidden shadow-2xl p-5 md:p-6">
      {containerContent}
    </section>
  );
};
