
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { 
  Shield, AlertTriangle, Activity, TrendingUp, Zap, CheckCircle2, XCircle, Terminal,
  BrainCircuit, Database, Search, ArrowRight, ShieldAlert, Fingerprint, RefreshCcw,
  Info, Filter, CreditCard, Globe, Banknote, AlertCircle, ArrowUpDown, ChevronUp,
  ChevronDown, Clock, UserCheck, BarChart3, Timer, Users, Briefcase, ExternalLink,
  ShieldX, ShieldCheck, Eye, History, ShoppingBag, Sparkles,
  ShieldBan, FileText, Download, Lock, EyeOff, Check, LogIn, LogOut, KeyRound, Save,
  ShoppingCart, ClipboardCheck, Scale, FileWarning, UserX,
  ShieldHalf, Settings, Cpu, Layers, Power, SlidersHorizontal, Wifi, HardDrive,
  Target, ScanSearch, History as HistoryIcon, MessageSquareWarning, Gavel,
  ChevronRight, Copy, Pause, Play, MapPin, X, User, Bell, BellOff, LayoutDashboard,
  ClipboardList, MessageSquare, Search as SearchIcon, ShieldQuestion, Send,
  Command, Radar, FilterX, Laptop, Smartphone, Tablet, ChevronDown as ChevronDownIcon,
  UserPlus, UserMinus, Share2, Server
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  BarChart, Bar, PieChart, Pie, Cell, Legend
} from 'recharts';
import Papa from 'papaparse';
import { Transaction, TransactionStatus, DashboardStats, AIAnalysisResult, Analyst, ActivityType, Role, Connector, Case, CaseStatus, SecurityLog, CMEKConfig, IAMPolicy, VPCServicePerimeter, Group, ComplianceStatus, DataSubjectRequest } from './types';
import { analyzeTransactionWithGemini, getExpertSecurityTip, verifyMerchantReputation, investigativeChat } from './services/geminiService';
import { triggerN8nWorkflow } from './src/services/automationService';

type View = 'FORENSICS' | 'ANALYST_DASHBOARD' | 'SETTINGS' | 'REPORTING' | 'CASES' | 'ANNOTATIONS' | 'COMPLIANCE';
type DetailTab = 'OVERVIEW' | 'INTELLIGENCE' | 'INVESTIGATE' | 'AUTOMATION';
type SortKey = 'amount' | 'score' | 'timestamp' | 'location';

const AUTHORIZED_OPERATORS: { id: string; password: string; name: string; role: Role; roleLabel: string; clearance: number; avatarColor: string; groupIds: string[] }[] = [
  { id: 'ADMIN-01', password: 'secure_password_1', name: 'Camohg', role: 'administrator', roleLabel: 'Security Director', clearance: 5, avatarColor: 'from-emerald-500 to-teal-600', groupIds: ['GRP-ADMIN'] },
  { id: 'ANALYST-07', password: 'password_123', name: 'Camohg', role: 'analyst', roleLabel: 'Forensic Specialist', clearance: 4, avatarColor: 'from-blue-500 to-indigo-600', groupIds: ['GRP-ALPHA'] },
  { id: 'AUDITOR-03', password: 'audit_pass', name: 'Camohg', role: 'auditor', roleLabel: 'System Auditor', clearance: 3, avatarColor: 'from-amber-500 to-orange-600', groupIds: ['GRP-AUDIT'] },
];

const TRANSACTION_TYPES = ['e-Commerce', 'PoS', 'Wire Transfer', 'ACH', 'ATM Withdrawal', 'P2P Transfer'];

const USER_ACCOUNT_AGES: Record<string, number> = {
  'USR-8821': 1240,
  'USR-1044': 15,
  'USR-0922': 450,
  'USR-3155': 82,
  'USR-4001': 2100
};

const getTypeIcon = (tx: Transaction) => {
  if (tx.activityType === 'login') return KeyRound;
  switch (tx.type) {
    case 'e-Commerce': return ShoppingBag;
    case 'PoS': return CreditCard;
    case 'Wire Transfer': return Globe;
    case 'ACH': return ArrowUpDown;
    case 'ATM Withdrawal': return Banknote;
    case 'P2P Transfer': return Users;
    default: return Activity;
  }
};

const getRiskFactorIcon = (factor: string) => {
  const f = factor.toLowerCase();
  if (f.includes('location') || f.includes('foreign') || f.includes('country') || f.includes('geo')) return Globe;
  if (f.includes('time') || f.includes('hour') || f.includes('temporal')) return Clock;
  if (f.includes('amount') || f.includes('high value') || f.includes('financial') || f.includes('price')) return ShoppingBag;
  if (f.includes('merchant') || f.includes('vendor') || f.includes('new entity')) return Users;
  if (f.includes('rapid') || f.includes('frequency') || f.includes('velocity') || f.includes('multiple') || f.includes('burst')) return RefreshCcw;
  if (f.includes('ip') || f.includes('network') || f.includes('vpn') || f.includes('proxy')) return Wifi;
  if (f.includes('device') || f.includes('hardware') || f.includes('browser') || f.includes('fingerprint')) return Cpu;
  return AlertCircle;
};

const getDeviceIcon = (device: string) => {
  if (device.includes('Mobile') || device.includes('iPhone') || device.includes('Android')) return Smartphone;
  if (device.includes('Tablet') || device.includes('iPad')) return Tablet;
  return Laptop;
};

const severityStyles: Record<string, any> = {
  'Low': { color: 'text-emerald-400', bg: 'bg-emerald-400/10', bar: 'bg-emerald-500', border: 'border-emerald-400/20', shadow: 'shadow-[0_0_10px_rgba(16,185,129,0.3)]' },
  'Medium': { color: 'text-amber-400', bg: 'bg-amber-400/10', bar: 'bg-amber-400', border: 'border-amber-400/20', shadow: 'shadow-[0_0_10px_rgba(251,191,36,0.3)]' },
  'High': { color: 'text-rose-500', bg: 'bg-rose-500/10', bar: 'bg-rose-500', border: 'border-rose-500/20', shadow: 'shadow-[0_0_10px_rgba(244,63,94,0.3)]' },
  'Critical': { color: 'text-rose-600', bg: 'bg-rose-600/10', bar: 'bg-rose-600', border: 'border-rose-600/20', shadow: 'shadow-[0_0_15px_rgba(225,29,72,0.4)]' },
  'fallback': { color: 'text-slate-400', bg: 'bg-slate-400/10', bar: 'bg-slate-500', border: 'border-slate-400/20', shadow: 'shadow-none' }
};

const classificationStyles: Record<string, any> = {
  'false positive': { color: 'text-emerald-400', bg: 'bg-emerald-400/10', border: 'border-emerald-400/30', icon: ShieldCheck as any, label: 'False Positive' },
  'confirmed fraud': { color: 'text-rose-500', bg: 'bg-rose-500/10', border: 'border-rose-500/30', icon: ShieldX, label: 'Confirmed Fraud' },
  'under review': { color: 'text-blue-400', bg: 'bg-blue-400/10', border: 'border-blue-400/30', icon: Clock, label: 'Under Review' },
  'suspicious': { color: 'text-amber-400', bg: 'bg-amber-400/10', border: 'border-amber-400/30', icon: Eye, label: 'Suspicious' },
  'critical': { color: 'text-rose-600', bg: 'bg-rose-600/10', border: 'border-rose-600/30', icon: ShieldAlert, label: 'Critical' },
  'escalation': { color: 'text-purple-400', bg: 'bg-purple-400/10', border: 'border-purple-400/30', icon: ArrowRight, label: 'Escalation' },
  'fallback': { color: 'text-slate-400', bg: 'bg-slate-400/10', border: 'border-slate-400/30', icon: Activity, label: 'Unassigned' },
};

const getStatusSeverity = (status: TransactionStatus) => {
  switch (status) {
    case TransactionStatus.APPROVED: return 'Low';
    case TransactionStatus.FLAGGED: return 'High';
    case TransactionStatus.BLOCKED: return 'Critical';
    default: return 'Low';
  }
};

const getScoreSeverity = (score: number): string => {
  if (score >= 80) return 'Critical';
  if (score >= 60) return 'High';
  if (score >= 35) return 'Medium';
  return 'Low';
};

// Security Layer: Data Integrity
const generateIntegrityHash = async (data: any): Promise<string> => {
  const msgUint8 = new TextEncoder().encode(JSON.stringify(data));
  const hashBuffer = await window.crypto.subtle.digest('SHA-256', msgUint8);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
};

const verifyIntegrity = async (data: any, hash: string): Promise<boolean> => {
  const currentHash = await generateIntegrityHash(data);
  return currentHash === hash;
};

// Security Layer: Model Protection
const sanitizeModelInput = (input: string): string => {
  // Basic prompt injection prevention
  const forbiddenPatterns = [/ignore previous instructions/i, /system prompt/i, /developer mode/i, /<script/i];
  let sanitized = input;
  forbiddenPatterns.forEach(pattern => {
    sanitized = sanitized.replace(pattern, '[REDACTED]');
  });
  return sanitized;
};

const getClassificationStyle = (key: string | undefined) => {
  if (!key) return classificationStyles.fallback;
  return classificationStyles[key.toLowerCase()] || classificationStyles.fallback;
};

const getSeverityStyle = (key: string | undefined) => {
  if (!key) return severityStyles.fallback;
  return severityStyles[key] || severityStyles.fallback;
};

const generateTransaction = async (prevTransactions: Transaction[], cmekConfig: CMEKConfig): Promise<Transaction> => {
  const users = ['USR-8821', 'USR-1044', 'USR-0922', 'USR-3155', 'USR-4001'];
  const merchants = ['Global Cloud Services', 'Local Market', 'Apple Store', 'Luxury Watches Inc', 'Unknown Endpoint', 'Corner Gas', 'Digital Asset Hub'];
  const merchantTypes = ['Infrastructure', 'Retail', 'Electronics', 'Jewelry', 'P2P', 'Travel', 'Crypto'];
  const locations = ['San Francisco, USA', 'New York, USA', 'London, UK', 'Moscow, RU', 'Shanghai, CN', 'Lagos, NG', 'Berlin, DE'];
  const devices = ['MacBook Pro 16"', 'iPhone 15 Pro', 'Google Pixel 8', 'Windows Workstation', 'iPad Pro'];
  const oss = ['macOS Sonoma', 'iOS 17.4', 'Android 14', 'Windows 11', 'iPadOS 17'];
  
  const randType = Math.random();
  const activityType: ActivityType = randType > 0.85 ? 'login' : 'transaction';
  const isLogin = activityType === 'login';
  const types = TRANSACTION_TYPES;
  
  const userId = users[Math.floor(Math.random() * users.length)];
  const txType = isLogin ? 'Auth Event' : types[Math.floor(Math.random() * types.length)];
  
  // Refined amount generation to produce anomalies for specific rails
  let amount = 0;
  if (!isLogin) {
    const rand = Math.random();
    if (txType === 'Wire Transfer') {
      // Wire transfers are usually larger, but we want to produce some extreme anomalies
      if (rand > 0.95) amount = Math.floor(Math.random() * 50000) + 25000; // Extreme anomaly (>25k)
      else if (rand < 0.05) amount = Math.random() * 2; // Micro-transaction anomaly (<2)
      else amount = Math.floor(Math.random() * 10000) + 1000;
    } else if (txType === 'ACH') {
      if (rand > 0.95) amount = Math.floor(Math.random() * 30000) + 15000; // High volume anomaly (>15k)
      else if (rand < 0.05) amount = Math.random() * 3; // Micro-transaction anomaly (<3)
      else amount = Math.floor(Math.random() * 5000) + 100;
    } else {
      // Standard retail/e-commerce distribution
      amount = rand > 0.95 ? Math.floor(Math.random() * 15000) + 5000 : Math.floor(Math.random() * 800) + 5;
    }
  }

  const merchant = isLogin ? 'System Login' : merchants[Math.floor(Math.random() * merchants.length)];
  const merchantType = isLogin ? 'Authentication' : merchantTypes[Math.floor(Math.random() * merchantTypes.length)];
  const location = locations[Math.floor(Math.random() * locations.length)];
  const id = `TXN-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
  
  const card = isLogin ? 'N/A' : (txType === 'ACH' || txType === 'Wire Transfer' ? 'N/A (Bank Rail)' : `****${Math.floor(Math.random() * 9000) + 1000}`);

  const annotation = undefined;

  // REAL-TIME FRAUD DETECTION LOGIC
  let score = 0;
  const reasons: string[] = [];

  let tx: Transaction;

  if (!isLogin) {
    // 1. Spending Patterns
    const userHistory = prevTransactions.filter(t => t.userId === userId && t.activityType === 'transaction');
    if (userHistory.length > 0) {
      const avgAmount = userHistory.reduce((sum, t) => sum + t.amount, 0) / userHistory.length;
      if (amount > avgAmount * 5) {
        score += 35;
        reasons.push('Transaction amount significantly exceeds user average');
      }
      
      // Velocity check (last 5 minutes)
      const recentTx = userHistory.filter(t => Date.now() - t.timestamp < 300000);
      if (recentTx.length > 3) {
        score += 40;
        reasons.push('High transaction velocity detected');
      }
    }

    // 2. Location Analysis
    const lastTx = userHistory[0];
    if (lastTx && lastTx.location !== location) {
      score += 25;
      reasons.push('Impossible travel: Location mismatch from previous activity');
    }
    
    // High-risk regions
    if (['Moscow, RU', 'Lagos, NG'].includes(location)) {
      score += 15;
      reasons.push('Activity originating from high-risk geographic zone');
    }

    // 3. Merchant Type Risk
    const highRiskMerchants = ['Crypto', 'Jewelry', 'P2P'];
    if (highRiskMerchants.includes(merchantType)) {
      score += 20;
      reasons.push(`High-risk merchant category: ${merchantType}`);
    }

    // 4. Large Transaction Threshold
    if (amount > 10000) {
      score += 30;
      reasons.push('Large transaction threshold exceeded');
    }

    // 5. ACH & Wire Transfer Anomaly Detection
    if (txType === 'Wire Transfer' && amount > 25000) {
      score += 45;
      reasons.push('High-value Wire Transfer: Potential business compromise or money laundering');
    }
    if (txType === 'ACH' && amount > 15000) {
      score += 35;
      reasons.push('Unusual ACH volume: Exceeds standard consumer payroll/utility patterns');
    }
    if ((txType === 'Wire Transfer' || txType === 'ACH') && amount < 5) {
      score += 25;
      reasons.push('Micro-transaction on high-value rail: Potential account validation/probing');
    }

    // 6. Behavioral Biometrics (ATO Detection)
    const typingSpeed = Math.floor(Math.random() * 300) + 20; // 20-320 CPM
    const mouseJitter = Math.random();
    const sessionDuration = Math.floor(Math.random() * 3600);

    // Simulate ATO: High jitter + unusual typing speed for the user
    if (mouseJitter > 0.8 || typingSpeed > 250 || typingSpeed < 40) {
      score += 30;
      reasons.push('Behavioral Biometrics: Anomalous input patterns detected (Potential ATO)');
    }

    // 7. Account Age Analysis
    const accountAgeDays = USER_ACCOUNT_AGES[userId] || 365;
    if (accountAgeDays < 30) {
      score += 25;
      reasons.push('High Risk: New account activity (under 30 days)');
    } else if (accountAgeDays < 90) {
      score += 10;
      reasons.push('Moderate Risk: Recent account activity (under 90 days)');
    }

    // 8. Card Skimming & Shimming Detection
    let isSkimmingRisk = false;
    let isPinCompromised = false;
    let isAfterHours = false;
    let isNetworkAlerted = false;
    let atmData = undefined;

    // After-hours detection (11 PM - 5 AM)
    const currentHour = new Date().getHours();
    if (currentHour >= 23 || currentHour < 5) {
      isAfterHours = true;
      score += 15;
      reasons.push('Anomalous Activity: Transaction initiated during high-risk after-hours window (11PM-5AM)');
    }

    if (txType === 'ATM Withdrawal') {
      const atmLocationId = `ATM-${Math.floor(Math.random() * 9000) + 1000}`;
      const insertionRetries = Math.random() > 0.9 ? Math.floor(Math.random() * 3) + 1 : 0;
      const insertionTiming = Math.floor(Math.random() * 1500) + 200; // 200ms - 1700ms
      const isShimmingDetected = Math.random() > 0.98; // Rare shimming indicator
      const pinAttempts = Math.random() > 0.92 ? Math.floor(Math.random() * 4) + 1 : 1;
      
      const userAtmHistory = prevTransactions.filter(t => t.userId === userId && t.type === 'ATM Withdrawal');
      const rapidSuccessionCount = userAtmHistory.filter(t => Date.now() - t.timestamp < 3600000).length;

      if (insertionRetries > 1) {
        isSkimmingRisk = true;
        score += 25;
        reasons.push('Skimming Risk: Multiple card insertion retries detected (Potential physical obstruction)');
      }

      if (insertionTiming < 400 || insertionTiming > 1400) {
        isSkimmingRisk = true;
        score += 20;
        reasons.push('Skimming Risk: Anomalous card insertion timing (Potential skimmer interference)');
      }

      if (isShimmingDetected) {
        isSkimmingRisk = true;
        score += 60;
        reasons.push('Shimming Alert: Deep-insert device detected via electrical resistance anomaly');
      }

      if (rapidSuccessionCount > 1) {
        isSkimmingRisk = true;
        score += 40;
        reasons.push(`Skimming Alert: Card used at ${rapidSuccessionCount + 1} ATMs in under 60 minutes (Data harvesting pattern)`);
      }

      if (pinAttempts > 2) {
        isPinCompromised = true;
        score += 50;
        reasons.push(`PIN Compromise: ${pinAttempts} consecutive failed PIN attempts detected across network`);
      }

      if (isSkimmingRisk || isPinCompromised || isShimmingDetected) {
        isNetworkAlerted = true;
        reasons.push('ATM Network Alert: Physical device compromise suspected. Operations notified.');
      }

      atmData = {
        insertionRetries,
        insertionTiming,
        atmLocationId,
        isShimmingDetected,
        rapidSuccessionCount,
        pinAttempts
      };
    }

    const finalScore = Math.min(score + Math.floor(Math.random() * 10), 100);
    const status = finalScore >= 80 ? TransactionStatus.BLOCKED : finalScore >= 40 ? TransactionStatus.FLAGGED : TransactionStatus.APPROVED;

    tx = { 
      id, 
      userId, 
      activityType,
      amount, 
      merchant,
      merchantType, 
      location,
      type: txType, 
      timestamp: Date.now(), 
      card,
      score: finalScore, 
      reasons, 
      status,
      annotation,
      ipAddress: `${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
      geoAccuracy: Math.floor(Math.random() * 50) + 1,
      device: devices[Math.floor(Math.random() * devices.length)],
      os: oss[Math.floor(Math.random() * oss.length)],
      accountAgeDays: USER_ACCOUNT_AGES[userId] || 365,
      isSkimmingRisk,
      isPinCompromised,
      isAfterHours,
      isNetworkAlerted,
      atmData,
      biometrics: {
        typingSpeed,
        mouseJitter,
        sessionDuration
      }
    };
  } else {
    // Login Event Path
    score = Math.floor(Math.random() * 20); // Base low score for logins
    if (Math.random() > 0.95) {
      score += 60;
      reasons.push('Anomalous login attempt from untrusted IP');
    }
    const finalScore = Math.min(score + Math.floor(Math.random() * 10), 100);
    const status = finalScore >= 80 ? TransactionStatus.BLOCKED : finalScore >= 40 ? TransactionStatus.FLAGGED : TransactionStatus.APPROVED;

    tx = { 
      id, 
      userId, 
      activityType,
      amount: 0, 
      merchant: 'System Login',
      merchantType: 'Authentication', 
      location,
      type: 'Auth Event', 
      timestamp: Date.now(), 
      card: 'N/A',
      score: finalScore, 
      reasons, 
      status,
      annotation,
      ipAddress: `${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
      geoAccuracy: Math.floor(Math.random() * 50) + 1,
      device: devices[Math.floor(Math.random() * devices.length)],
      os: oss[Math.floor(Math.random() * oss.length)],
      accountAgeDays: USER_ACCOUNT_AGES[userId] || 365,
      biometrics: {
        typingSpeed: Math.floor(Math.random() * 150) + 50,
        mouseJitter: Math.random() * 0.3,
        sessionDuration: Math.floor(Math.random() * 600)
      }
    };
  }

  tx.integrityHash = await generateIntegrityHash(tx);
  tx.cmekKeyId = cmekConfig.keyUri.split('/').pop() + '-v1';
  return tx;
};

const playSecurityAlert = () => {
  try {
    const context = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(880, context.currentTime); // A5
    oscillator.frequency.exponentialRampToValueAtTime(440, context.currentTime + 0.5);
    
    gain.gain.setValueAtTime(0.05, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.5);
    
    oscillator.connect(gain);
    gain.connect(context.destination);
    
    oscillator.start();
    oscillator.stop(context.currentTime + 0.5);
  } catch (e) {
    console.warn("Audio context failed:", e);
  }
};

const RealTimeChart = ({ transactions }: { transactions: Transaction[] }) => {
  const chartData = useMemo(() => {
    return [...transactions].slice(0, 20).reverse().map(tx => ({
      time: new Date(tx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      score: tx.score,
      amount: tx.amount,
      merchant: tx.merchant
    }));
  }, [transactions]);

  return (
    <div className="h-[200px] w-full mt-4">
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={chartData}>
          <defs>
            <linearGradient id="colorScore" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
              <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
            </linearGradient>
            <linearGradient id="colorAmount" x1="0" y1="0" x2="0" y2="1">
              <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2}/>
              <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
          <XAxis dataKey="time" hide />
          <YAxis hide domain={[0, 100]} />
          <Tooltip 
            contentStyle={{ backgroundColor: '#0f172a', borderColor: 'rgba(255,255,255,0.1)', borderRadius: '12px', fontSize: '10px' }}
            itemStyle={{ fontSize: '10px', fontWeight: 'bold' }}
            labelStyle={{ display: 'none' }}
          />
          <Area type="monotone" dataKey="score" stroke="#10b981" strokeWidth={2} fillOpacity={1} fill="url(#colorScore)" isAnimationActive={true} animationDuration={1000} />
          <Area type="monotone" dataKey="amount" stroke="#3b82f6" strokeWidth={1} strokeDasharray="5 5" fillOpacity={1} fill="url(#colorAmount)" isAnimationActive={true} animationDuration={1000} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
};

// Sub-components defined above App to prevent used-before-declaration issues
const MetricCard = ({ label, value, color, icon: Icon }: { label: string, value: string | number, color: string, icon: any }) => {
  const colors: Record<string, string> = {
    emerald: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/20 shadow-emerald-500/5',
    blue: 'text-blue-400 bg-blue-500/10 border-blue-500/20 shadow-blue-500/5',
    purple: 'text-purple-400 bg-purple-500/10 border-purple-500/20 shadow-purple-500/5',
  };
  return (
    <div className={`p-8 rounded-[2rem] bg-white/5 border border-white/10 flex flex-col justify-between relative overflow-hidden group hover:bg-white/[0.08] transition-all cursor-default shadow-2xl ${colors[color]}`}>
      <div className="flex items-center justify-between mb-8">
        <span className="text-xs font-black text-slate-500 uppercase tracking-[0.2em]">{label}</span>
        <Icon className={`w-5 h-5 opacity-40 group-hover:opacity-100 transition-opacity ${colors[color].split(' ')[0]}`} />
      </div>
      <span className={`text-4xl font-black tabular-nums tracking-tighter ${colors[color].split(' ')[0]}`}>{value}</span>
      <div className={`absolute bottom-0 right-0 w-32 h-32 opacity-10 group-hover:opacity-20 transition-opacity blur-3xl rounded-full translate-x-1/2 translate-y-1/2 ${color === 'emerald' ? 'bg-emerald-500' : color === 'blue' ? 'bg-blue-500' : 'bg-purple-500'}`}></div>
    </div>
  );
};

const StatCard = ({ icon: Icon, label, value, color }: { icon: any, label: string, value: string | number, color: string }) => (
  <div className="bg-white/5 border border-white/10 rounded-[1.5rem] p-6 group hover:bg-white/[0.08] transition-all cursor-default shadow-xl">
    <div className="flex items-center gap-4 mb-3">
      <div className={`p-3 rounded-2xl bg-black/40 border border-white/5 ${color} group-hover:scale-110 transition-transform shadow-lg shadow-black/20`}><Icon className="w-5 h-5" /></div>
      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500">{label}</span>
    </div>
    <div className="text-3xl font-black text-white tabular-nums tracking-tighter">{value}</div>
  </div>
);

const AnalystDashboardPage = ({ currentAnalyst, stats, transactions, onAnalyze, hideClosed, onToggleHideClosed }: { currentAnalyst: Analyst, stats: DashboardStats, transactions: Transaction[], onAnalyze: (tx: Transaction) => void, hideClosed: boolean, onToggleHideClosed: () => void }) => {
  const pendingCases = useMemo(() => {
    return transactions.filter(t => {
      const isPending = t.status === TransactionStatus.FLAGGED;
      const isClosed = t.annotation === 'False Positive' || t.annotation === 'Confirmed Fraud';
      return isPending && (!hideClosed || !isClosed);
    }).slice(0, 8);
  }, [transactions, hideClosed]);
  const canInvestigate = currentAnalyst.role !== 'auditor';

  const fraudRateData = useMemo(() => {
    // Group transactions by hour for the last 12 hours
    const now = Date.now();
    const hours = Array.from({ length: 12 }, (_, i) => {
      const time = new Date(now - (11 - i) * 3600000);
      return {
        time: time.getHours() + ':00',
        timestamp: time.getTime(),
        total: 0,
        blocked: 0
      };
    });

    transactions.forEach(tx => {
      const hourIndex = hours.findIndex(h => tx.timestamp >= h.timestamp && tx.timestamp < h.timestamp + 3600000);
      if (hourIndex !== -1) {
        hours[hourIndex].total++;
        if (tx.status === TransactionStatus.BLOCKED) hours[hourIndex].blocked++;
      }
    });

    return hours.map(h => ({
      time: h.time,
      rate: h.total > 0 ? (h.blocked / h.total) * 100 : 0
    }));
  }, [transactions]);

  const regionalData = useMemo(() => {
    const regions: Record<string, number> = {};
    transactions.forEach(tx => {
      const region = tx.location.split(', ')[1] || 'Unknown';
      regions[region] = (regions[region] || 0) + 1;
    });
    return Object.entries(regions).map(([region, volume]) => ({ region, volume })).sort((a, b) => b.volume - a.volume).slice(0, 5);
  }, [transactions]);

  const alertDistributionData = useMemo(() => {
    const counts = {
      Approved: transactions.filter(t => t.status === TransactionStatus.APPROVED).length,
      Flagged: transactions.filter(t => t.status === TransactionStatus.FLAGGED).length,
      Blocked: transactions.filter(t => t.status === TransactionStatus.BLOCKED).length,
    };
    return [
      { name: 'Approved', value: counts.Approved, color: '#10b981' },
      { name: 'Flagged', value: counts.Flagged, color: '#f59e0b' },
      { name: 'Blocked', value: counts.Blocked, color: '#ef4444' },
    ];
  }, [transactions]);
  
  return (
    <main className="max-w-[1600px] mx-auto p-6 space-y-8 animate-in fade-in duration-500">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tight">Analyst Dashboard</h2>
          <p className="text-xs text-slate-500 uppercase font-bold tracking-widest mt-1">Operational Oversight & Case Management</p>
        </div>
        <button 
          onClick={onToggleHideClosed}
          className={`flex items-center gap-2 px-6 py-2.5 rounded-xl border transition-all text-[10px] font-black uppercase tracking-widest active:scale-95 ${hideClosed ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'}`}
        >
          {hideClosed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
          {hideClosed ? 'Active Only' : 'All Activities'}
        </button>
      </div>

      <div className="grid grid-cols-12 gap-6">
        <div className="col-span-12 lg:col-span-4">
          <div className="bg-white/5 border border-white/10 rounded-3xl p-8 relative overflow-hidden group h-full">
            <div className="absolute top-0 right-0 w-48 h-48 bg-emerald-500/5 blur-3xl rounded-full"></div>
            <div className="flex flex-col items-center text-center relative z-10">
              <div className="w-24 h-24 rounded-3xl bg-gradient-to-br from-emerald-500 to-teal-600 p-0.5 mb-6 shadow-2xl shadow-emerald-500/20">
                <div className="w-full h-full bg-[#0a0a0c] rounded-[calc(1.5rem-2px)] flex items-center justify-center">
                  <User className="w-12 h-12 text-emerald-500" />
                </div>
              </div>
              <h2 className="text-2xl font-black text-white mb-1 uppercase tracking-tight">{currentAnalyst.name}</h2>
              <p className="text-[10px] uppercase tracking-widest text-emerald-400 font-black mb-8 px-4 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">{currentAnalyst.role.toUpperCase()} // UNIT {currentAnalyst.id.split('-')[1]}</p>
              
              <div className="grid grid-cols-2 gap-6 w-full pt-8 border-t border-white/5">
                <div className="text-left">
                  <div className="text-[9px] uppercase font-bold text-slate-500 mb-1.5 flex items-center gap-1.5"><Globe className="w-3 h-3" /> Station</div>
                  <div className="text-sm font-bold text-white tracking-tight">{currentAnalyst.location.city}</div>
                </div>
                <div className="text-right">
                  <div className="text-[9px] uppercase font-bold text-slate-500 mb-1.5 flex items-center gap-1.5 justify-end"><Lock className="w-3 h-3" /> Security</div>
                  <div className="text-sm font-bold text-emerald-500 tracking-tight">Clearance {currentAnalyst.clearance}</div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="col-span-12 lg:col-span-8">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 h-full">
            <MetricCard label="Resolved Today" value={Math.floor(stats.total * 0.4)} color="emerald" icon={CheckCircle2} />
            <MetricCard label="Avg Precision" value={`${stats.accuracy.toFixed(1)}%`} color="blue" icon={Target} />
            <MetricCard label="System Load" value="Optimal" color="purple" icon={Activity} />
          </div>
        </div>

        {/* Advanced Analytics Section */}
        <div className="col-span-12 grid grid-cols-1 md:grid-cols-3 gap-6">
          <section className="bg-white/5 border border-white/10 rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center gap-2 mb-6">
              <TrendingUp className="w-4 h-4 text-emerald-500" />
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">Fraud Rate Velocity</h3>
            </div>
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={fraudRateData}>
                  <defs>
                    <linearGradient id="colorRate" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                  <XAxis dataKey="time" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                  <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #ffffff10', borderRadius: '12px', fontSize: '10px' }}
                    itemStyle={{ color: '#10b981' }}
                  />
                  <Area type="monotone" dataKey="rate" stroke="#10b981" fillOpacity={1} fill="url(#colorRate)" strokeWidth={2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="bg-white/5 border border-white/10 rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center gap-2 mb-6">
              <Globe className="w-4 h-4 text-blue-400" />
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">Regional Volume</h3>
            </div>
            <div className="h-[200px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={regionalData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" horizontal={false} />
                  <XAxis type="number" hide />
                  <YAxis dataKey="region" type="category" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} width={60} />
                  <Tooltip 
                    cursor={{ fill: '#ffffff05' }}
                    contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #ffffff10', borderRadius: '12px', fontSize: '10px' }}
                  />
                  <Bar dataKey="volume" fill="#3b82f6" radius={[0, 4, 4, 0]} barSize={12} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="bg-white/5 border border-white/10 rounded-3xl p-6 shadow-2xl">
            <div className="flex items-center gap-2 mb-6">
              <ShieldAlert className="w-4 h-4 text-rose-500" />
              <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">Alert Distribution</h3>
            </div>
            <div className="h-[200px] w-full flex items-center">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={alertDistributionData}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={80}
                    paddingAngle={5}
                    dataKey="value"
                  >
                    {alertDistributionData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#0f172a', border: '1px solid #ffffff10', borderRadius: '12px', fontSize: '10px' }}
                  />
                  <Legend verticalAlign="bottom" align="center" iconType="circle" wrapperStyle={{ fontSize: '10px', paddingTop: '20px' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>

        <div className="col-span-12">
          <section className="bg-white/5 border border-white/10 rounded-3xl overflow-hidden shadow-2xl">
            <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.01]">
              <div>
                <h3 className="text-lg font-black uppercase tracking-widest text-white mb-1">Assigned Case Queue</h3>
                <p className="text-xs text-slate-500 uppercase font-bold tracking-tight">Priority anomalies flagged for backend verification</p>
              </div>
              <div className="px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs font-black text-emerald-400 flex items-center gap-2 shadow-lg shadow-emerald-500/5">
                <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                {pendingCases.length} ACTIVE CASES
              </div>
            </div>
            
            <div className="divide-y divide-white/5 bg-black/20">
              {pendingCases.length > 0 ? pendingCases.map(tx => {
                const severity = getScoreSeverity(tx.score);
                const isCritical = tx.status === TransactionStatus.BLOCKED || severity === 'Critical';
                const isHigh = severity === 'High';
                
                return (
                  <div 
                    key={tx.id} 
                    className={`p-8 flex items-center justify-between transition-all group border-l-4 ${
                      isCritical 
                        ? 'border-rose-600 bg-rose-600/[0.03] hover:bg-rose-600/[0.05]' 
                        : isHigh 
                          ? 'border-rose-500/40 bg-rose-500/[0.01] hover:bg-rose-500/[0.03]' 
                          : 'border-transparent hover:border-emerald-500 hover:bg-white/[0.02]'
                    }`}
                  >
                    <div className="flex items-center gap-8">
                      <div className={`p-4 rounded-2xl ${getSeverityStyle(getScoreSeverity(tx.score)).bg} border border-white/5 group-hover:rotate-12 transition-transform shadow-xl`}>
                        {React.createElement(getTypeIcon(tx), { className: `w-6 h-6 ${getSeverityStyle(getScoreSeverity(tx.score)).color}` })}
                      </div>
                      <div>
                        <div className="flex items-center gap-3 mb-2">
                          <span className="text-base font-black text-white tracking-tight">{tx.merchant}</span>
                          <span className="px-2 py-0.5 text-[10px] font-mono text-slate-500 border border-white/5 rounded-md bg-black/40">#{tx.id}</span>
                          {isCritical && <ShieldAlert className="w-4 h-4 text-rose-600 animate-pulse" />}
                        </div>
                        <div className="flex items-center gap-6">
                          <span className="text-xs font-bold text-emerald-400 bg-emerald-400/10 px-3 py-1 rounded-full border border-emerald-400/20">
                            {tx.activityType === 'transaction' ? `$${tx.amount.toLocaleString()}` : 'AUTH EVENT'}
                          </span>
                          <span className="text-[10px] text-slate-500 flex items-center gap-1.5 uppercase font-bold"><Clock className="w-3.5 h-3.5" /> 12m ago</span>
                          <span className="text-[10px] text-slate-500 uppercase font-bold flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" /> {tx.location}</span>
                        </div>
                      </div>
                    </div>
                    {canInvestigate && (
                      <button 
                        onClick={() => onAnalyze(tx)}
                        className="flex items-center gap-3 px-8 py-3 rounded-2xl bg-white/5 hover:bg-emerald-500 hover:text-black transition-all text-xs font-black uppercase tracking-widest border border-white/10 active:scale-95 shadow-xl group-hover:shadow-emerald-500/20"
                      >
                        Investigate <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                      </button>
                    )}
                  </div>
                );
              }) : (
                <div className="p-24 flex flex-col items-center justify-center text-slate-600 gap-4">
                   <ShieldCheck className="w-16 h-16 opacity-5" />
                   <p className="text-sm uppercase font-black tracking-widest text-slate-700">No cases in high-priority queue</p>
                </div>
              )}
            </div>
          </section>
        </div>
      </div>
    </main>
  );
};

const getConnectorIcon = (name: string) => {
  switch (name) {
    case 'Database': return Database;
    case 'Server': return Server;
    case 'CreditCard': return CreditCard;
    case 'ShieldCheck': return ShieldCheck;
    default: return Share2;
  }
};

const UserManagementModal = ({ operators, onClose }: { operators: any[], onClose: () => void }) => (
  <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
    <div className="bg-[#101012] border border-white/10 rounded-[2.5rem] w-full max-w-2xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
      <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
        <div className="flex items-center gap-4">
          <div className="p-3 rounded-2xl bg-blue-500/10 border border-blue-500/20">
            <Users className="w-6 h-6 text-blue-400" />
          </div>
          <div>
            <h3 className="text-xl font-black text-white uppercase tracking-tight">User Management</h3>
            <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Authorized Personnel Registry</p>
          </div>
        </div>
        <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-xl text-slate-500 hover:text-white transition-all"><X className="w-5 h-5" /></button>
      </div>
      <div className="p-8 max-h-[400px] overflow-y-auto custom-scrollbar">
        <div className="space-y-4">
          {operators.map((op, i) => (
            <div key={i} className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5">
              <div className="flex items-center gap-4">
                <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${op.avatarColor} flex items-center justify-center text-xs font-black text-white shadow-lg`}>
                  {op.name.charAt(0)}
                </div>
                <div>
                  <div className="text-sm font-black text-white uppercase tracking-tight">{op.name}</div>
                  <div className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">{op.roleLabel} // ID: {op.id}</div>
                </div>
              </div>
              <div className="flex items-center gap-6">
                <div className="text-right">
                  <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-1">Clearance</div>
                  <div className="flex gap-1">
                    {Array.from({ length: 5 }).map((_, idx) => (
                      <div key={idx} className={`w-1.5 h-3 rounded-full ${idx < op.clearance ? 'bg-emerald-500' : 'bg-white/10'}`} />
                    ))}
                  </div>
                </div>
                <button className="p-2 hover:bg-white/10 rounded-lg text-slate-500 hover:text-white transition-all"><Settings className="w-4 h-4" /></button>
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="p-8 bg-white/[0.02] border-t border-white/5 flex justify-end">
        <button onClick={onClose} className="px-8 py-4 rounded-2xl bg-white/5 border border-white/5 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:bg-white/10 hover:text-white transition-all">Close Registry</button>
      </div>
    </div>
  </div>
);

const GroupManagementModal = ({ groups, operators, onUpdate, onClose }: { groups: Group[], operators: any[], onUpdate: (groups: Group[]) => void, onClose: () => void }) => {
  const [localGroups, setLocalGroups] = useState(groups);

  const toggleMember = (groupId: string, operatorId: string) => {
    const updated = localGroups.map(g => {
      if (g.id === groupId) {
        const members = g.members.includes(operatorId) 
          ? g.members.filter(m => m !== operatorId)
          : [...g.members, operatorId];
        return { ...g, members };
      }
      return g;
    });
    setLocalGroups(updated);
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-[#101012] border border-white/10 rounded-[2.5rem] w-full max-w-4xl overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300 max-h-[90vh] flex flex-col">
        <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-blue-500/10 border border-blue-500/20">
              <Users className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <h3 className="text-xl font-black text-white uppercase tracking-tight">Group Access Management</h3>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Collaborative Forensic Units</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-xl text-slate-500 hover:text-white transition-all"><X className="w-5 h-5" /></button>
        </div>
        
        <div className="p-8 overflow-y-auto flex-grow space-y-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {localGroups.map(group => (
              <div key={group.id} className="p-6 rounded-2xl bg-white/5 border border-white/5 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-black text-white uppercase tracking-tight">{group.name}</h4>
                  <span className="text-[8px] font-black bg-white/10 text-slate-400 px-2 py-0.5 rounded uppercase tracking-widest">{group.id}</span>
                </div>
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-tight leading-relaxed">{group.description}</p>
                
                <div className="space-y-2">
                  <div className="text-[8px] font-black text-slate-600 uppercase tracking-widest">Unit Members</div>
                  <div className="grid grid-cols-1 gap-2">
                    {operators.map(op => {
                      const isMember = group.members.includes(op.id);
                      return (
                        <button 
                          key={op.id}
                          onClick={() => toggleMember(group.id, op.id)}
                          className={`flex items-center justify-between p-3 rounded-xl border transition-all ${isMember ? 'bg-blue-500/10 border-blue-500/30 text-white' : 'bg-white/5 border-white/5 text-slate-500 hover:bg-white/10'}`}
                        >
                          <div className="flex items-center gap-3">
                            <div className={`w-6 h-6 rounded-lg bg-gradient-to-br ${op.avatarColor} p-[1px]`}>
                              <div className="w-full h-full bg-black/40 rounded-[calc(0.5rem-1px)] flex items-center justify-center">
                                <User className="text-white w-3 h-3" />
                              </div>
                            </div>
                            <span className="text-[10px] font-bold">{op.name}</span>
                          </div>
                          {isMember ? <Check className="w-3 h-3 text-blue-400" /> : <UserPlus className="w-3 h-3 opacity-20" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="p-8 bg-white/[0.02] border-t border-white/5 flex gap-3">
          <button onClick={onClose} className="flex-grow py-4 rounded-2xl bg-white/5 border border-white/5 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:bg-white/10 hover:text-white transition-all">Cancel</button>
          <button onClick={() => { onUpdate(localGroups); onClose(); }} className="flex-grow py-4 rounded-2xl bg-blue-500 text-black text-[10px] font-black uppercase tracking-widest hover:bg-blue-400 transition-all shadow-lg shadow-blue-500/20">Sync Group Policies</button>
        </div>
      </div>
    </div>
  );
};

const CSVUploadModal = ({ onUpload, onClose, onNavigateToDashboard }: { onUpload: (data: any[]) => void, onClose: () => void, onNavigateToDashboard: () => void }) => {
  const [file, setFile] = useState<File | null>(null);
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
      setError(null);
      setIsSuccess(false);
    }
  };

  const handleUpload = () => {
    if (!file) return;
    setIsParsing(true);
    Papa.parse(file, {
      header: true,
      dynamicTyping: true,
      skipEmptyLines: true,
      complete: (results) => {
        setIsParsing(false);
        if (results.errors.length > 0) {
          setError(`Error parsing CSV: ${results.errors[0].message}`);
        } else {
          onUpload(results.data);
          setIsSuccess(true);
        }
      },
      error: (err) => {
        setIsParsing(false);
        setError(`Failed to read file: ${err.message}`);
      }
    });
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-[#101012] border border-white/10 rounded-[2.5rem] w-full max-w-lg overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
        <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
              <FileText className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-xl font-black text-white uppercase tracking-tight">CSV Data Ingestion</h3>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Bulk Transaction Import</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-xl text-slate-500 hover:text-white transition-all"><X className="w-5 h-5" /></button>
        </div>
        
        <div className="p-8 space-y-6">
          {!isSuccess ? (
            <>
              <div className="p-12 border-2 border-dashed border-white/10 rounded-3xl text-center hover:border-emerald-500/30 transition-all cursor-pointer relative group">
                <input 
                  type="file" 
                  accept=".csv" 
                  onChange={handleFileChange}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                />
                <Download className="w-12 h-12 text-slate-700 mx-auto mb-4 group-hover:text-emerald-500 transition-all" />
                <p className="text-xs text-slate-400 font-bold uppercase tracking-widest">
                  {file ? file.name : "Select CSV file to ingest"}
                </p>
                <p className="text-[10px] text-slate-600 mt-2 uppercase tracking-tighter">Drag and drop or click to browse</p>
              </div>

              {error && (
                <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-[10px] font-black uppercase tracking-widest flex items-center gap-3">
                  <AlertTriangle className="w-4 h-4" /> {error}
                </div>
              )}

              <div className="space-y-3">
                <h4 className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Expected CSV Schema</h4>
                <div className="grid grid-cols-2 gap-2">
                  {['id', 'userId', 'amount', 'merchant', 'location', 'type', 'timestamp', 'card', 'score', 'status', 'ipAddress', 'device', 'os'].map(field => (
                    <div key={field} className="px-3 py-1.5 rounded-lg bg-white/5 border border-white/5 text-[9px] font-bold text-slate-400 uppercase tracking-tight">
                      {field}
                    </div>
                  ))}
                  <button 
                    onClick={onNavigateToDashboard}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[9px] font-black text-emerald-400 uppercase tracking-tight flex items-center justify-center gap-2 hover:bg-emerald-500/20 transition-all"
                  >
                    <LayoutDashboard className="w-3 h-3" /> Dashboard
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="py-12 text-center animate-in zoom-in-95 duration-500">
              <div className="w-20 h-20 bg-emerald-500/20 border border-emerald-500/30 rounded-full flex items-center justify-center mx-auto mb-6">
                <CheckCircle2 className="w-10 h-10 text-emerald-400" />
              </div>
              <h4 className="text-2xl font-black text-white uppercase tracking-tight mb-2">Ingestion Complete</h4>
              <p className="text-xs text-slate-500 uppercase font-bold tracking-widest">Evidence has been successfully synchronized</p>
            </div>
          )}
        </div>

        <div className="p-8 bg-white/[0.02] border-t border-white/5 flex gap-3">
          {!isSuccess ? (
            <>
              <button onClick={onClose} className="flex-grow py-4 rounded-2xl bg-white/10 border border-white/20 text-[10px] font-black uppercase tracking-widest text-white hover:bg-white/20 transition-all shadow-lg">Cancel</button>
              <button 
                onClick={handleUpload}
                disabled={!file || isParsing}
                className={`flex-grow py-4 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg ${!file || isParsing ? 'bg-slate-800 text-slate-500 cursor-not-allowed' : 'bg-emerald-500 text-black hover:bg-emerald-400 shadow-emerald-500/20'}`}
              >
                {isParsing ? "Parsing Evidence..." : "Execute Ingestion"}
              </button>
            </>
          ) : (
            <>
              <button onClick={() => setIsSuccess(false)} className="flex-grow py-4 rounded-2xl bg-white/5 border border-white/5 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:bg-white/10 hover:text-white transition-all">Upload More</button>
              <button 
                onClick={onNavigateToDashboard}
                className="flex-grow py-4 rounded-2xl bg-emerald-500 text-black hover:bg-emerald-400 text-[10px] font-black uppercase tracking-widest transition-all shadow-lg shadow-emerald-500/20 flex items-center justify-center gap-2"
              >
                Go to Dashboard <ArrowRight className="w-4 h-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

const ForensicAnnotationPanel = ({ 
  transactionId, 
  initialNotes, 
  onSave 
}: { 
  transactionId: string, 
  initialNotes: string, 
  onSave: (notes: string) => void 
}) => {
  const [notes, setNotes] = useState(initialNotes);
  const [isSaving, setIsSaving] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);
  const [showSavedIndicator, setShowSavedIndicator] = useState(false);

  useEffect(() => {
    setNotes(initialNotes);
    setHasChanges(false);
    setShowSavedIndicator(false);
  }, [transactionId, initialNotes]);

  const handleSave = async () => {
    setIsSaving(true);
    // Simulate forensic processing delay for visual feedback
    await new Promise(resolve => setTimeout(resolve, 600));
    onSave(notes);
    setIsSaving(false);
    setHasChanges(false);
    setShowSavedIndicator(true);
    setTimeout(() => setShowSavedIndicator(false), 3000);
  };

  return (
    <div className="p-5 rounded-2xl bg-white/5 border border-white/10 transition-all duration-300">
      <div className="flex items-center justify-between mb-4">
        <div className="flex flex-col">
          <h3 className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Forensic Annotation Notes</h3>
          <span className="text-[8px] font-bold text-slate-600 uppercase tracking-widest mt-1">Supports Multi-Paragraph Analysis</span>
        </div>
        <button 
          onClick={handleSave}
          disabled={!hasChanges || isSaving}
          className={`px-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center gap-2 transition-all ${
            !hasChanges || isSaving 
              ? 'bg-white/5 text-slate-600 cursor-not-allowed border border-white/5' 
              : 'bg-emerald-500 text-black hover:bg-emerald-400 shadow-lg shadow-emerald-500/20 border border-emerald-400/20'
          }`}
        >
          {isSaving ? (
            <RefreshCcw className="w-3 h-3 animate-spin" />
          ) : (
            <Save className="w-3 h-3" />
          )}
          {isSaving ? 'Saving...' : 'Save Annotation'}
        </button>
      </div>
      <textarea 
        value={notes} 
        onChange={(e) => {
          setNotes(e.target.value);
          setHasChanges(e.target.value !== initialNotes);
        }}
        placeholder="Enter detailed forensic findings, behavioral observations, and investigation notes here... (3-4 paragraphs recommended for full documentation)"
        className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-emerald-500/50 font-medium min-h-[250px] resize-none placeholder:text-slate-700 leading-relaxed transition-all focus:bg-black/60"
      />
      {hasChanges && !isSaving && (
        <div className="mt-2 flex items-center gap-2 text-[8px] font-bold text-amber-500 uppercase tracking-widest animate-pulse">
          <AlertCircle className="w-3 h-3" /> Unsaved forensic changes detected
        </div>
      )}
      {showSavedIndicator && (
        <div className="mt-2 flex items-center gap-2 text-[8px] font-bold text-emerald-500 uppercase tracking-widest animate-in fade-in slide-in-from-bottom-1">
          <CheckCircle2 className="w-3 h-3" /> Forensic notes synchronized successfully
        </div>
      )}
    </div>
  );
};

const AnnotationRepository = ({ 
  transactions, 
  onViewDetails,
  onExport,
  isExporting,
  hideClosed,
  onToggleHideClosed
}: { 
  transactions: Transaction[], 
  onViewDetails: (tx: Transaction) => void,
  onExport: (txs: Transaction[], filename: string) => void,
  isExporting: boolean,
  hideClosed: boolean,
  onToggleHideClosed: () => void
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filter, setFilter] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  const annotatedTransactions = transactions.filter(tx => tx.annotation || tx.annotationNotes);

  const filteredTransactions = annotatedTransactions.filter(tx => {
    const matchesSearch = 
      tx.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      tx.merchant.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (tx.annotationNotes?.toLowerCase().includes(searchTerm.toLowerCase()));
    
    const matchesFilter = filter === 'ALL' || tx.annotation === filter;

    const isClosed = tx.annotation === 'False Positive' || tx.annotation === 'Confirmed Fraud';
    const matchesClosedFilter = !hideClosed || !isClosed;

    return matchesSearch && matchesFilter && matchesClosedFilter;
  });

  const toggleSelection = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (selectedIds.size === filteredTransactions.length && filteredTransactions.length > 0) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredTransactions.map(tx => tx.id)));
    }
  };

  const handleExportSelected = () => {
    const selectedTxs = filteredTransactions.filter(tx => selectedIds.has(tx.id));
    onExport(selectedTxs, `evidence_vault_export_${new Date().toISOString().split('T')[0]}.csv`);
  };

  return (
    <main className="max-w-[1600px] mx-auto p-6 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tight">Evidence Vault</h2>
          <p className="text-xs text-slate-500 uppercase font-bold tracking-widest mt-1">Centralized Annotation Repository</p>
        </div>
        <div className="flex flex-col sm:flex-row items-center gap-4">
          {selectedIds.size > 0 && (
            <div className="flex items-center gap-2 animate-in slide-in-from-right-2">
              <button 
                onClick={handleExportSelected}
                disabled={isExporting}
                className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-blue-500 text-white text-[10px] font-black uppercase tracking-widest hover:bg-blue-400 transition-all shadow-lg shadow-blue-500/20 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {isExporting ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                Export Selected ({selectedIds.size})
              </button>
              <button 
                onClick={() => setSelectedIds(new Set())}
                className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-slate-500 hover:text-white hover:bg-rose-500/20 hover:border-rose-500/30 transition-all"
                title="Clear Selection"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
          <button 
            onClick={toggleAll}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl bg-white/5 border border-white/10 text-slate-300 text-[10px] font-black uppercase tracking-widest hover:bg-white/10 transition-all"
          >
            {selectedIds.size === filteredTransactions.length && filteredTransactions.length > 0 ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Layers className="w-3.5 h-3.5" />}
            {selectedIds.size === filteredTransactions.length && filteredTransactions.length > 0 ? 'Deselect All' : 'Select All'}
          </button>
          <button 
            onClick={onToggleHideClosed}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-xl border transition-all text-[10px] font-black uppercase tracking-widest active:scale-95 ${hideClosed ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'}`}
          >
            {hideClosed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            {hideClosed ? 'Active Only' : 'All Evidence'}
          </button>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" />
            <input 
              type="text" 
              placeholder="Search evidence..." 
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-xl pl-11 pr-4 py-2.5 text-xs text-white outline-none focus:border-emerald-500/50 w-full transition-all"
            />
          </div>
          <select 
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white outline-none focus:border-emerald-500/50 cursor-pointer font-bold uppercase tracking-widest w-full sm:w-auto"
          >
            <option value="ALL">All Classifications</option>
            <option value="False Positive">False Positive</option>
            <option value="Confirmed Fraud">Confirmed Fraud</option>
            <option value="Under Review">Under Review</option>
            <option value="Suspicious">Suspicious</option>
            <option value="Critical">Critical</option>
            <option value="Escalation">Escalation</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {filteredTransactions.length > 0 ? (
          filteredTransactions.map(tx => (
            <div 
              key={tx.id} 
              onClick={() => toggleSelection(tx.id)}
              className={`bg-white/5 border rounded-[2rem] p-6 hover:bg-white/[0.07] transition-all group border-l-4 cursor-pointer relative ${selectedIds.has(tx.id) ? 'border-emerald-500 bg-emerald-500/[0.03]' : 'border-white/10 border-l-transparent hover:border-l-emerald-500'}`}
            >
              {selectedIds.has(tx.id) && (
                <div className="absolute top-6 right-6 w-6 h-6 rounded-full bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/20 animate-in zoom-in duration-200">
                  <Check className="w-4 h-4 text-black" />
                </div>
              )}
              <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                <div className="flex-grow space-y-4">
                  <div className="flex items-center gap-4">
                    <div className={`p-3 rounded-2xl ${getClassificationStyle(tx.annotation || 'fallback').bg} ${getClassificationStyle(tx.annotation || 'fallback').border} border shadow-lg`}>
                      {React.createElement(getClassificationStyle(tx.annotation || 'fallback').icon, { className: `w-5 h-5 ${getClassificationStyle(tx.annotation || 'fallback').color}` })}
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-1">
                        <span className="text-sm font-black text-white uppercase tracking-tight">{tx.merchant}</span>
                        <span className="px-2 py-0.5 rounded bg-white/5 text-[9px] font-mono text-slate-500 border border-white/5">#{tx.id}</span>
                      </div>
                      <div className="text-[10px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
                        <Clock className="w-3 h-3" /> {new Date(tx.timestamp).toLocaleString()} 
                        <span className="text-slate-700">•</span>
                        <Banknote className="w-3 h-3" /> ${tx.amount.toLocaleString()}
                        <span className="text-slate-700">•</span>
                        <span className={tx.accountAgeDays < 30 ? 'text-rose-400' : tx.accountAgeDays < 90 ? 'text-amber-400' : ''}>{tx.accountAgeDays}d Age</span>
                      </div>
                    </div>
                  </div>

                  {tx.annotationNotes && (
                    <div className="p-5 rounded-2xl bg-black/40 border border-white/5 relative overflow-hidden">
                      <div className="absolute top-0 left-0 w-1 h-full bg-emerald-500/20" />
                      <p className="text-xs text-slate-300 leading-relaxed italic">
                        "{tx.annotationNotes}"
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between lg:justify-start gap-4 lg:min-w-[180px]">
                  <div className={`px-4 py-1.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${getClassificationStyle(tx.annotation || 'fallback').bg} ${getClassificationStyle(tx.annotation || 'fallback').border} ${getClassificationStyle(tx.annotation || 'fallback').color} shadow-sm`}>
                    {tx.annotation || 'Unclassified'}
                  </div>
                  <div className="flex flex-row lg:flex-col gap-2 w-full lg:w-auto">
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        onViewDetails(tx);
                      }}
                      className="flex-1 flex items-center justify-center gap-2 px-6 py-3 rounded-2xl bg-emerald-500 text-black text-[10px] font-black uppercase tracking-widest hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20"
                    >
                      Review <ArrowRight className="w-4 h-4" />
                    </button>
                    <button 
                      onClick={(e) => {
                        e.stopPropagation();
                        onExport([tx], `evidence_vault_tx_${tx.id}.csv`);
                      }}
                      disabled={isExporting}
                      className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-slate-400 hover:text-white hover:bg-white/10 transition-all disabled:opacity-50 text-[9px] font-black uppercase tracking-widest"
                      title="Export Evidence"
                    >
                      {isExporting ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                      Export
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))
        ) : (
          <div className="py-32 text-center bg-white/5 border border-white/10 rounded-[3rem] border-dashed">
            <div className="w-20 h-20 bg-white/5 rounded-full flex items-center justify-center mx-auto mb-6">
              <Database className="w-10 h-10 text-slate-700" />
            </div>
            <h3 className="text-2xl font-black text-slate-500 uppercase tracking-tight">No Evidence Found</h3>
            <p className="text-[10px] text-slate-600 uppercase font-bold tracking-widest max-w-xs mx-auto mt-2">The vault is currently empty or your search parameters returned zero results.</p>
          </div>
        )}
      </div>
    </main>
  );
};

const DataRetentionModal = ({ currentDays, onSave, onClose }: { currentDays: number, onSave: (days: number) => void, onClose: () => void }) => {
  const [days, setDays] = useState(currentDays);
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-[#101012] border border-white/10 rounded-[2.5rem] w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
        <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20">
              <Database className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <h3 className="text-xl font-black text-white uppercase tracking-tight">Data Retention</h3>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Forensic Archival Policy</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-xl text-slate-500 hover:text-white transition-all"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-8 space-y-8">
          <div className="space-y-4">
            <div className="flex justify-between items-end">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Retention Period</label>
              <span className="text-2xl font-black text-emerald-500">{days} <span className="text-xs text-slate-500">Days</span></span>
            </div>
            <input 
              type="range" min="30" max="730" step="30" value={days} 
              onChange={e => setDays(parseInt(e.target.value))}
              className="w-full h-2 bg-white/5 rounded-lg appearance-none cursor-pointer accent-emerald-500"
            />
            <div className="flex justify-between text-[8px] font-black text-slate-600 uppercase tracking-widest">
              <span>30 Days</span>
              <span>1 Year</span>
              <span>2 Years</span>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-emerald-500/5 border border-emerald-500/10">
            <p className="text-[10px] text-emerald-500/70 leading-relaxed italic">
              "System will automatically purge forensic logs older than {days} days. Ensure compliance with regional data sovereignty protocols."
            </p>
          </div>
        </div>
        <div className="p-8 bg-white/[0.02] border-t border-white/5 flex gap-3">
          <button onClick={onClose} className="flex-grow py-4 rounded-2xl bg-white/5 border border-white/5 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:bg-white/10 hover:text-white transition-all">Cancel</button>
          <button onClick={() => onSave(days)} className="flex-grow py-4 rounded-2xl bg-emerald-500 text-black text-[10px] font-black uppercase tracking-widest hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20">Apply Policy</button>
        </div>
      </div>
    </div>
  );
};

const AIParametersModal = ({ currentSensitivity, currentAuto, onSave, onClose }: { currentSensitivity: number, currentAuto: boolean, onSave: (s: number, a: boolean) => void, onClose: () => void }) => {
  const [sensitivity, setSensitivity] = useState(currentSensitivity);
  const [auto, setAuto] = useState(currentAuto);
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-[#101012] border border-white/10 rounded-[2.5rem] w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
        <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-4">
            <div className="p-3 rounded-2xl bg-purple-500/10 border border-purple-500/20">
              <Cpu className="w-6 h-6 text-purple-400" />
            </div>
            <div>
              <h3 className="text-xl font-black text-white uppercase tracking-tight">AI Parameters</h3>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Neural Sensitivity Tuning</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-xl text-slate-500 hover:text-white transition-all"><X className="w-5 h-5" /></button>
        </div>
        <div className="p-8 space-y-8">
          <div className="space-y-4">
            <div className="flex justify-between items-end">
              <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Detection Sensitivity</label>
              <span className="text-2xl font-black text-purple-500">{sensitivity}%</span>
            </div>
            <input 
              type="range" min="10" max="100" step="5" value={sensitivity} 
              onChange={e => setSensitivity(parseInt(e.target.value))}
              className="w-full h-2 bg-white/5 rounded-lg appearance-none cursor-pointer accent-purple-500"
            />
            <div className="flex justify-between text-[8px] font-black text-slate-600 uppercase tracking-widest">
              <span>Conservative</span>
              <span>Balanced</span>
              <span>Aggressive</span>
            </div>
          </div>
          <div className="flex items-center justify-between p-4 rounded-2xl bg-white/5 border border-white/5">
            <div>
              <div className="text-[10px] font-black text-white uppercase tracking-widest mb-1">Auto-Interdiction</div>
              <div className="text-[9px] text-slate-500 font-bold uppercase">Automated block on high-risk detection</div>
            </div>
            <button 
              onClick={() => setAuto(!auto)}
              className={`w-12 h-6 rounded-full transition-all relative ${auto ? 'bg-purple-500' : 'bg-white/10'}`}
            >
              <div className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${auto ? 'left-7' : 'left-1'}`} />
            </button>
          </div>
        </div>
        <div className="p-8 bg-white/[0.02] border-t border-white/5 flex gap-3">
          <button onClick={onClose} className="flex-grow py-4 rounded-2xl bg-white/5 border border-white/5 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:bg-white/10 hover:text-white transition-all">Cancel</button>
          <button onClick={() => onSave(sensitivity, auto)} className="flex-grow py-4 rounded-2xl bg-purple-500 text-black text-[10px] font-black uppercase tracking-widest hover:bg-purple-400 transition-all shadow-lg shadow-purple-500/20">Apply Model</button>
        </div>
      </div>
    </div>
  );
};

const ConnectorConfigModal = ({ connector, onSave, onClose }: { connector: Connector, onSave: (c: Connector) => void, onClose: () => void }) => {
  const [config, setConfig] = useState(connector.config);
  const [status, setStatus] = useState(connector.status);

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/80 backdrop-blur-md animate-in fade-in duration-300">
      <div className="bg-[#101012] border border-white/10 rounded-[2.5rem] w-full max-w-md overflow-hidden shadow-2xl animate-in zoom-in-95 duration-300">
        <div className="p-8 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
          <div className="flex items-center gap-4">
            <div className={`p-3 rounded-2xl bg-black/40 border border-white/5 ${connector.color}`}>
              {React.createElement(getConnectorIcon(connector.icon), { className: "w-6 h-6" })}
            </div>
            <div>
              <h3 className="text-xl font-black text-white uppercase tracking-tight">{connector.name}</h3>
              <p className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Configuration Protocol // {connector.version}</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-xl text-slate-500 hover:text-white transition-all"><X className="w-5 h-5" /></button>
        </div>
        
        <div className="p-8 space-y-6">
          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Connection Status</label>
            <div className="grid grid-cols-3 gap-2">
              {['Connected', 'Standby', 'Disconnected'].map((s) => (
                <button 
                  key={s}
                  onClick={() => setStatus(s as any)}
                  className={`py-2 rounded-xl text-[9px] font-black uppercase tracking-widest border transition-all ${status === s ? 'bg-emerald-500 text-black border-emerald-500' : 'bg-white/5 border-white/5 text-slate-500 hover:bg-white/10'}`}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">API Endpoint</label>
            <input 
              type="text" 
              value={config.endpoint || ''} 
              onChange={e => setConfig({ ...config, endpoint: e.target.value })}
              placeholder="https://api.provider.com/v1"
              className="w-full bg-white/5 border border-white/5 rounded-xl py-3 px-4 text-xs text-white focus:bg-white/10 focus:border-emerald-500/50 outline-none transition-all placeholder:text-slate-700"
            />
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Secure API Key</label>
            <div className="relative">
              <input 
                type="password" 
                value={config.apiKey || ''} 
                onChange={e => setConfig({ ...config, apiKey: e.target.value })}
                placeholder="••••••••••••••••"
                className="w-full bg-white/5 border border-white/5 rounded-xl py-3 px-4 text-xs text-white focus:bg-white/10 focus:border-emerald-500/50 outline-none transition-all placeholder:text-slate-700"
              />
              <Lock className="w-3.5 h-3.5 absolute right-4 top-1/2 -translate-y-1/2 text-slate-600" />
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-[10px] font-black text-slate-500 uppercase tracking-widest ml-1">Sync Interval (Seconds)</label>
            <input 
              type="number" 
              value={config.syncInterval || 60} 
              onChange={e => setConfig({ ...config, syncInterval: parseInt(e.target.value) })}
              className="w-full bg-white/5 border border-white/5 rounded-xl py-3 px-4 text-xs text-white focus:bg-white/10 focus:border-emerald-500/50 outline-none transition-all"
            />
          </div>
        </div>

        <div className="p-8 bg-white/[0.02] border-t border-white/5 flex gap-3">
          <button onClick={onClose} className="flex-grow py-4 rounded-2xl bg-white/5 border border-white/5 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:bg-white/10 hover:text-white transition-all">Cancel</button>
          <button 
            onClick={() => onSave({ ...connector, status, config })}
            className="flex-grow py-4 rounded-2xl bg-emerald-500 text-black text-[10px] font-black uppercase tracking-widest hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20"
          >
            Apply Changes
          </button>
        </div>
      </div>
    </div>
  );
};

const ReportingPage = ({ transactions, stats, hideClosed, onToggleHideClosed }: { transactions: Transaction[], stats: DashboardStats, hideClosed: boolean, onToggleHideClosed: () => void }) => {
  const filteredTransactions = useMemo(() => {
    if (!hideClosed) return transactions;
    return transactions.filter(t => t.annotation !== 'False Positive' && t.annotation !== 'Confirmed Fraud');
  }, [transactions, hideClosed]);

  const statusData = useMemo(() => {
    const statuses: Record<string, number> = {
      [TransactionStatus.APPROVED]: 0,
      [TransactionStatus.FLAGGED]: 0,
      [TransactionStatus.BLOCKED]: 0,
    };
    filteredTransactions.forEach(tx => statuses[tx.status]++);
    return Object.entries(statuses).map(([name, value]) => ({ name, value }));
  }, [filteredTransactions]);

  const merchantRiskData = useMemo(() => {
    const merchants: Record<string, { total: number, blocked: number }> = {};
    filteredTransactions.forEach(tx => {
      if (!merchants[tx.merchant]) merchants[tx.merchant] = { total: 0, blocked: 0 };
      merchants[tx.merchant].total++;
      if (tx.status === TransactionStatus.BLOCKED) merchants[tx.merchant].blocked++;
    });
    return Object.entries(merchants)
      .map(([name, data]) => ({ 
        name, 
        risk: data.total > 0 ? (data.blocked / data.total) * 100 : 0,
        total: data.total
      }))
      .sort((a, b) => b.risk - a.risk)
      .slice(0, 6);
  }, [filteredTransactions]);

  const timeSeriesData = useMemo(() => {
    const now = Date.now();
    const hours = Array.from({ length: 24 }, (_, i) => {
      const time = new Date(now - (23 - i) * 3600000);
      return {
        time: time.getHours() + ':00',
        timestamp: time.getTime(),
        total: 0,
        blocked: 0,
        flagged: 0
      };
    });

    filteredTransactions.forEach(tx => {
      const hourIndex = hours.findIndex(h => tx.timestamp >= h.timestamp && tx.timestamp < h.timestamp + 3600000);
      if (hourIndex !== -1) {
        hours[hourIndex].total++;
        if (tx.status === TransactionStatus.BLOCKED) hours[hourIndex].blocked++;
        if (tx.status === TransactionStatus.FLAGGED) hours[hourIndex].flagged++;
      }
    });

    return hours;
  }, [filteredTransactions]);

  const COLORS = ['#10b981', '#f59e0b', '#ef4444'];

  return (
    <main className="max-w-[1600px] mx-auto p-6 space-y-8 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 mb-8">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tight">Intelligence & Reporting</h2>
          <p className="text-xs text-slate-500 uppercase font-bold tracking-widest mt-1">Real-time Fraud Visualization via Looker Studio</p>
        </div>
        <div className="flex items-center gap-3">
           <button 
             onClick={onToggleHideClosed}
             className={`flex items-center gap-2 px-4 py-2 rounded-xl border transition-all text-[10px] font-black uppercase tracking-widest active:scale-95 ${hideClosed ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'}`}
           >
             {hideClosed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
             {hideClosed ? 'Active Only' : 'All Activities'}
           </button>
           <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-slate-400">
             <Clock className="w-3.5 h-3.5 text-emerald-500" /> Last 24 Hours
           </div>
           <button className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500 text-black text-[10px] font-black uppercase tracking-widest hover:bg-emerald-400 transition-all shadow-lg shadow-emerald-500/20">
             <Download className="w-3.5 h-3.5" /> Export PDF
           </button>
           <button className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-white transition-all">
             <ExternalLink className="w-3.5 h-3.5" /> Open Full Report
           </button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6">
        {/* Main Trend Chart */}
        <div className="col-span-12 lg:col-span-8 bg-white/5 border border-white/10 rounded-[2.5rem] p-8 shadow-2xl">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                <TrendingUp className="w-4 h-4 text-emerald-500" />
              </div>
              <h3 className="text-sm font-black text-white uppercase tracking-widest">Fraud Velocity & Volume</h3>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-[10px] font-bold text-slate-500 uppercase">Total</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-rose-500" />
                <span className="text-[10px] font-bold text-slate-500 uppercase">Blocked</span>
              </div>
            </div>
          </div>
          <div className="h-[400px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={timeSeriesData}>
                <defs>
                  <linearGradient id="colorTotal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorBlocked" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                <XAxis dataKey="time" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#151518', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', fontSize: '10px' }}
                  itemStyle={{ fontWeight: 'bold' }}
                />
                <Area type="monotone" dataKey="total" stroke="#10b981" fillOpacity={1} fill="url(#colorTotal)" strokeWidth={3} />
                <Area type="monotone" dataKey="blocked" stroke="#ef4444" fillOpacity={1} fill="url(#colorBlocked)" strokeWidth={3} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Status Distribution */}
        <div className="col-span-12 lg:col-span-4 bg-white/5 border border-white/10 rounded-[2.5rem] p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-8">
            <div className="p-2 rounded-xl bg-blue-500/10 border border-blue-500/20">
              <PieChart className="w-4 h-4 text-blue-500" />
            </div>
            <h3 className="text-sm font-black text-white uppercase tracking-widest">Status Distribution</h3>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={100}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {statusData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip 
                  contentStyle={{ backgroundColor: '#151518', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', fontSize: '10px' }}
                />
                <Legend verticalAlign="bottom" height={36} iconType="circle" wrapperStyle={{ fontSize: '10px', textTransform: 'uppercase', fontWeight: 'bold' }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-8 space-y-4">
            {statusData.map((item, i) => (
              <div key={i} className="flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5">
                <div className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS[i] }} />
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{item.name}</span>
                </div>
                <span className="text-xs font-black text-white">{item.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Merchant Risk Analysis */}
        <div className="col-span-12 lg:col-span-6 bg-white/5 border border-white/10 rounded-[2.5rem] p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-8">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20">
              <ShoppingBag className="w-4 h-4 text-amber-500" />
            </div>
            <h3 className="text-sm font-black text-white uppercase tracking-widest">Merchant Risk Exposure</h3>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={merchantRiskData} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" horizontal={false} />
                <XAxis type="number" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} tickFormatter={(v) => `${v}%`} />
                <YAxis dataKey="name" type="category" stroke="#64748b" fontSize={10} tickLine={false} axisLine={false} width={100} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#151518', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '12px', fontSize: '10px' }}
                />
                <Bar dataKey="risk" fill="#f59e0b" radius={[0, 4, 4, 0]} barSize={20} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* System Health / Stats */}
        <div className="col-span-12 lg:col-span-6 bg-white/5 border border-white/10 rounded-[2.5rem] p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-8">
            <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/20">
              <Zap className="w-4 h-4 text-purple-500" />
            </div>
            <h3 className="text-sm font-black text-white uppercase tracking-widest">Operational Intelligence</h3>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
              <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Avg Precision</div>
              <div className="text-2xl font-black text-white">{stats.accuracy.toFixed(1)}%</div>
              <div className="mt-2 text-[8px] font-bold text-emerald-500 uppercase tracking-widest flex items-center gap-1">
                <TrendingUp className="w-2.5 h-2.5" /> +0.4% from yesterday
              </div>
            </div>
            <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
              <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">False Positive Rate</div>
              <div className="text-2xl font-black text-white">1.8%</div>
              <div className="mt-2 text-[8px] font-bold text-emerald-500 uppercase tracking-widest flex items-center gap-1">
                <TrendingUp className="w-2.5 h-2.5" /> -0.2% from yesterday
              </div>
            </div>
            <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
              <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Total Volume</div>
              <div className="text-2xl font-black text-white">${(stats.volume / 1000).toFixed(1)}k</div>
              <div className="mt-2 text-[8px] font-bold text-slate-600 uppercase tracking-widest">Last 24 Hours</div>
            </div>
            <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
              <div className="text-[10px] font-black text-slate-500 uppercase tracking-widest mb-2">Cases Resolved</div>
              <div className="text-2xl font-black text-white">{Math.floor(stats.total * 0.4)}</div>
              <div className="mt-2 text-[8px] font-bold text-emerald-500 uppercase tracking-widest flex items-center gap-1">
                <CheckCircle2 className="w-2.5 h-2.5" /> 88% SLA compliance
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
};

const CaseManagementPage: React.FC<{
  cases: Case[];
  transactions: Transaction[];
  currentAnalyst: Analyst;
  groups: Group[];
  onClaim: (caseId: string) => void;
  onResolve: (caseId: string, status: CaseStatus) => void;
  onViewDetails: (tx: Transaction) => void;
}> = ({ cases, transactions, currentAnalyst, groups, onClaim, onResolve, onViewDetails }) => {
  const [filter, setFilter] = useState<CaseStatus | 'all'>('all');
  const [groupFilter, setGroupFilter] = useState<string | 'all'>('all');

  const filteredCases = cases.filter(c => {
    const statusMatch = filter === 'all' || c.status === filter;
    const groupMatch = groupFilter === 'all' || c.assignedGroupId === groupFilter;
    return statusMatch && groupMatch;
  });

  const getTransaction = (txId: string) => transactions.find(t => t.id === txId);

  return (
    <main className="max-w-[1600px] mx-auto p-6 animate-in fade-in duration-500">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tight">Centralized Case Management</h2>
          <p className="text-xs text-slate-500 uppercase font-bold tracking-widest mt-1">AI-Flagged Evidence Pipeline // Real-Time Collision Prevention</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex bg-white/5 rounded-xl p-1 border border-white/5">
            {(['all', CaseStatus.OPEN, CaseStatus.IN_PROGRESS, CaseStatus.RESOLVED] as const).map((s) => (
              <button
                key={s}
                onClick={() => setFilter(s)}
                className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${filter === s ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}
              >
                {s}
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

      <div className="grid grid-cols-1 gap-4">
        {filteredCases.length === 0 ? (
          <div className="bg-white/5 border border-white/10 rounded-3xl p-20 text-center">
            <Briefcase className="w-16 h-16 text-slate-700 mx-auto mb-4 opacity-20" />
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

            return (
              <div key={c.id} className={`bg-white/5 border rounded-2xl p-6 transition-all ${isAssignedToMe ? 'border-emerald-500/50 bg-emerald-500/5' : 'border-white/5 hover:border-white/10'}`}>
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-6">
                    <div className={`p-4 rounded-2xl bg-black/40 border ${tx.score > 70 ? 'border-rose-500/30 text-rose-500' : 'border-amber-500/30 text-amber-500'}`}>
                      <AlertTriangle className="w-6 h-6" />
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-2">
                        <span className="text-[10px] font-black bg-white/10 text-white px-2 py-0.5 rounded uppercase tracking-widest">{c.id}</span>
                        <span className={`text-[10px] font-black px-2 py-0.5 rounded uppercase tracking-widest ${
                          c.status === CaseStatus.OPEN ? 'bg-blue-500/20 text-blue-400' :
                          c.status === CaseStatus.IN_PROGRESS ? 'bg-amber-500/20 text-amber-400' :
                          'bg-emerald-500/20 text-emerald-400'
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
                      <h3 className="text-lg font-black text-white uppercase tracking-tight mb-1">{tx.merchant}</h3>
                      <div className="flex items-center gap-4 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                        <span>TXID: {tx.id}</span>
                        <span>•</span>
                        <span>Amount: ${tx.amount.toLocaleString()}</span>
                        <span>•</span>
                        <span>Risk Score: <span className={tx.score > 70 ? 'text-rose-500' : 'text-amber-500'}>{tx.score}</span></span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => onViewDetails(tx)}
                      className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest transition-all flex items-center gap-2"
                    >
                      <Eye className="w-3.5 h-3.5" /> View Evidence
                    </button>
                    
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

                <div className="mt-6 grid grid-cols-3 gap-4">
                  <div className="p-4 rounded-xl bg-black/20 border border-white/5">
                    <div className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-2">AI Reasoning</div>
                    <div className="space-y-1">
                      {tx.reasons.map((r, i) => (
                        <div key={i} className="text-[9px] text-slate-400 flex items-center gap-2">
                          <div className="w-1 h-1 rounded-full bg-emerald-500" /> {r}
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-black/20 border border-white/5">
                    <div className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-2">Forensic Metadata</div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <div className="text-[7px] text-slate-600 uppercase font-black">IP Address</div>
                        <div className="text-[9px] text-slate-400 font-mono">{tx.ipAddress}</div>
                      </div>
                      <div>
                        <div className="text-[7px] text-slate-600 uppercase font-black">Device</div>
                        <div className="text-[9px] text-slate-400">{tx.device}</div>
                      </div>
                    </div>
                  </div>
                  <div className="p-4 rounded-xl bg-black/20 border border-white/5">
                    <div className="text-[8px] font-black text-slate-500 uppercase tracking-widest mb-2">Case Timeline</div>
                    <div className="text-[9px] text-slate-400">
                      Opened: {new Date(c.openedAt).toLocaleString()}
                    </div>
                    <div className="text-[9px] text-slate-400">
                      Last Update: {new Date(c.updatedAt).toLocaleString()}
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </main>
  );
};

const VPCManager: React.FC<{ perimeter: VPCServicePerimeter; onUpdate: (status: VPCServicePerimeter['status']) => void }> = ({ perimeter, onUpdate }) => {
  return (
    <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
      <div className="flex items-center justify-between mb-6">
        <h4 className="text-xs font-black text-white uppercase flex items-center gap-2">
          <Radar className="w-3.5 h-3.5 text-blue-400" /> VPC Service Controls
        </h4>
        <div className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase ${
          perimeter.status === 'Enforced' ? 'bg-emerald-500/10 text-emerald-500' :
          perimeter.status === 'Dry Run' ? 'bg-amber-500/10 text-amber-500' :
          'bg-rose-500/10 text-rose-500'
        }`}>
          {perimeter.status}
        </div>
      </div>
      
      <div className="space-y-4">
        <div>
          <div className="text-[8px] text-slate-500 uppercase font-black mb-1">Perimeter Name</div>
          <div className="text-[10px] text-white font-bold">{perimeter.name}</div>
        </div>

        <div>
          <div className="text-[8px] text-slate-500 uppercase font-black mb-1">Restricted Services</div>
          <div className="flex flex-wrap gap-1 mt-1">
            {perimeter.restrictedServices.map(service => (
              <span key={service} className="px-2 py-0.5 bg-blue-500/10 text-blue-400 text-[8px] font-black rounded-md border border-blue-500/20">
                {service}
              </span>
            ))}
          </div>
        </div>

        <div>
          <div className="text-[8px] text-slate-500 uppercase font-black mb-1">Access Levels</div>
          <div className="text-[9px] text-slate-300 font-mono break-all">{perimeter.accessLevels[0]}</div>
        </div>

        <div className="pt-4 border-t border-white/5 flex items-center justify-between">
          <div className="text-[8px] text-slate-500 uppercase font-black">
            Last Updated: {new Date(perimeter.lastUpdated).toLocaleDateString()}
          </div>
          <div className="flex gap-2">
            <button 
              onClick={() => onUpdate('Dry Run')}
              className={`px-3 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all ${perimeter.status === 'Dry Run' ? 'bg-amber-500 text-black' : 'bg-white/5 text-slate-400 hover:bg-white/10'}`}
            >
              Dry Run
            </button>
            <button 
              onClick={() => onUpdate('Enforced')}
              className={`px-3 py-1.5 rounded-lg text-[8px] font-black uppercase tracking-widest transition-all ${perimeter.status === 'Enforced' ? 'bg-emerald-500 text-black' : 'bg-white/5 text-slate-400 hover:bg-white/10'}`}
            >
              Enforce
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

const IAMManager: React.FC<{ policies: IAMPolicy[]; onUpdate: (role: string, member: string, action: 'add' | 'remove') => void }> = ({ policies, onUpdate }) => {
  const [newMember, setNewMember] = useState('');
  const [selectedRole, setSelectedRole] = useState(policies[0]?.role || '');

  return (
    <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
      <h4 className="text-xs font-black text-white uppercase mb-6 flex items-center gap-2">
        <UserCheck className="w-3.5 h-3.5 text-purple-400" /> IAM Access Control
      </h4>
      
      <div className="space-y-6">
        {policies.map(policy => (
          <div key={policy.role} className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-black text-purple-400 uppercase tracking-widest">{policy.role}</span>
              <span className="text-[8px] text-slate-500 font-bold">{policy.members.length} Members</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {policy.members.map(member => (
                <div key={member} className="flex items-center gap-2 px-2 py-1 bg-white/5 border border-white/5 rounded-lg group">
                  <span className="text-[9px] text-slate-300 font-mono">{member}</span>
                  <button 
                    onClick={() => onUpdate(policy.role, member, 'remove')}
                    className="opacity-0 group-hover:opacity-100 text-rose-500 hover:text-rose-400 transition-all"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ))}

        <div className="pt-4 border-t border-white/5 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            <select 
              value={selectedRole}
              onChange={e => setSelectedRole(e.target.value)}
              className="bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-[10px] text-white outline-none focus:border-purple-500/50"
            >
              {policies.map(p => <option key={p.role} value={p.role}>{p.role}</option>)}
            </select>
            <input 
              type="text"
              placeholder="user:email@example.com"
              value={newMember}
              onChange={e => setNewMember(e.target.value)}
              className="bg-black/20 border border-white/10 rounded-lg px-3 py-2 text-[10px] text-white outline-none focus:border-purple-500/50 placeholder:text-slate-700"
            />
          </div>
          <button 
            onClick={() => {
              if (newMember) {
                onUpdate(selectedRole, newMember, 'add');
                setNewMember('');
              }
            }}
            className="w-full py-2 bg-purple-500/10 hover:bg-purple-500/20 text-purple-500 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all"
          >
            Grant Access
          </button>
        </div>
      </div>
    </div>
  );
};

const CMEKManager: React.FC<{ config: CMEKConfig; onRotate: () => void }> = ({ config, onRotate }) => {
  return (
    <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
      <div className="flex items-center justify-between mb-6">
        <h4 className="text-xs font-black text-white uppercase flex items-center gap-2">
          <KeyRound className="w-3.5 h-3.5 text-emerald-400" /> Customer-Managed Encryption Keys (CMEK)
        </h4>
        <div className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase ${
          config.status === 'Active' ? 'bg-emerald-500/10 text-emerald-500' :
          config.status === 'Rotating' ? 'bg-blue-500/10 text-blue-500 animate-pulse' :
          'bg-rose-500/10 text-rose-500'
        }`}>
          {config.status}
        </div>
      </div>
      
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <div className="text-[8px] text-slate-500 uppercase font-black mb-1">Provider</div>
            <div className="text-[10px] text-white font-bold">{config.keyProvider}</div>
          </div>
          <div>
            <div className="text-[8px] text-slate-500 uppercase font-black mb-1">Algorithm</div>
            <div className="text-[10px] text-white font-bold">{config.encryptionAlgorithm}</div>
          </div>
        </div>
        
        <div>
          <div className="text-[8px] text-slate-500 uppercase font-black mb-1">Key URI</div>
          <div className="text-[9px] text-slate-300 font-mono break-all bg-black/20 p-2 rounded-lg border border-white/5">{config.keyUri}</div>
        </div>

        <div>
          <div className="text-[8px] text-slate-500 uppercase font-black mb-1">Service Account</div>
          <div className="text-[9px] text-slate-300 font-mono break-all">{config.serviceAccount}</div>
        </div>

        <div className="pt-4 border-t border-white/5 flex items-center justify-between">
          <div>
            <div className="text-[8px] text-slate-500 uppercase font-black mb-1">Last Rotation</div>
            <div className="text-[10px] text-white font-bold">{new Date(config.lastRotation).toLocaleDateString()}</div>
          </div>
          <button 
            onClick={onRotate}
            disabled={config.status === 'Rotating'}
            className="px-4 py-2 bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-500 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all disabled:opacity-50"
          >
            {config.status === 'Rotating' ? 'Rotating...' : 'Rotate Key'}
          </button>
        </div>
      </div>
    </div>
  );
};

const SecurityLogViewer: React.FC<{ logs: SecurityLog[] }> = ({ logs }) => {
  return (
    <div className="bg-black/40 border border-white/5 rounded-2xl overflow-hidden">
      <div className="p-4 border-b border-white/5 bg-white/5 flex items-center justify-between">
        <h3 className="text-[10px] font-black text-white uppercase tracking-widest flex items-center gap-2">
          <ShieldAlert className="w-3.5 h-3.5 text-rose-500" /> Security Event Audit Log
        </h3>
        <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Real-Time Monitoring Active</span>
      </div>
      <div className="max-h-[400px] overflow-y-auto font-mono text-[9px]">
        {logs.length === 0 ? (
          <div className="p-8 text-center text-slate-600 uppercase font-black italic">No security events recorded</div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/5 bg-white/5">
                <th className="p-3 text-slate-500 uppercase font-black">Timestamp</th>
                <th className="p-3 text-slate-500 uppercase font-black">Event</th>
                <th className="p-3 text-slate-500 uppercase font-black">Severity</th>
                <th className="p-3 text-slate-500 uppercase font-black">Details</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((log) => (
                <tr key={log.id} className="border-b border-white/5 hover:bg-white/5 transition-colors">
                  <td className="p-3 text-slate-400">{new Date(log.timestamp).toLocaleTimeString()}</td>
                  <td className="p-3 font-bold text-white uppercase">{log.event}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full font-black uppercase ${
                      log.severity === 'CRITICAL' ? 'bg-rose-500/20 text-rose-500' :
                      log.severity === 'WARNING' ? 'bg-amber-500/20 text-amber-500' :
                      'bg-emerald-500/20 text-emerald-500'
                    }`}>
                      {log.severity}
                    </span>
                  </td>
                  <td className="p-3 text-slate-500 italic">{log.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

const App: React.FC = () => {
  const [currentView, setCurrentView] = useState<View>('FORENSICS');
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const [analysis, setAnalysis] = useState<AIAnalysisResult | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [detailTab, setDetailTab] = useState<DetailTab>('OVERVIEW');
  const [merchantIntel, setMerchantIntel] = useState<{summary: string; sources: any[]} | null>(null);
  const [isFetchingIntel, setIsFetchingIntel] = useState(false);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [newAlertIds, setNewAlertIds] = useState<Set<string>>(new Set());
  const [selectedTxIds, setSelectedTxIds] = useState<Set<string>>(new Set());
  const [isExporting, setIsExporting] = useState(false);
  const [stats, setStats] = useState<DashboardStats>({ total: 0, flagged: 0, blocked: 0, accuracy: 98.2, volume: 0 });
  const [securityTip, setSecurityTip] = useState<string>('');
  const [currentAnalyst, setCurrentAnalyst] = useState<Analyst | null>(null);
  const [groups, setGroups] = useState<Group[]>([
    { id: 'GRP-ALPHA', name: 'Alpha Forensic Unit', description: 'Primary investigative unit for high-value transactions.', members: ['ANALYST-07'], roles: ['analyst'], createdAt: Date.now() - 86400000 * 30 },
    { id: 'GRP-BETA', name: 'Beta Behavioral Unit', description: 'Specialized unit for behavioral biometrics and drift analysis.', members: [], roles: ['analyst'], createdAt: Date.now() - 86400000 * 15 },
    { id: 'GRP-ADMIN', name: 'Security Directors', description: 'System-wide administrative control and oversight.', members: ['ADMIN-01'], roles: ['administrator'], createdAt: Date.now() - 86400000 * 60 },
    { id: 'GRP-AUDIT', name: 'Compliance Auditors', description: 'External and internal compliance auditing group.', members: ['AUDITOR-03'], roles: ['auditor'], createdAt: Date.now() - 86400000 * 45 },
  ]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterClassification, setFilterClassification] = useState<string | null>(null);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [hideClosed, setHideClosed] = useState(false);
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
  const typeDropdownRef = useRef<HTMLDivElement>(null);

  const [terminalLogs, setTerminalLogs] = useState<string[]>([]);
  const [loginName, setLoginName] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [showManualLogin, setShowManualLogin] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const addLog = useCallback((msg: string) => {
    setTerminalLogs(prev => [`${new Date().toLocaleTimeString([], { hour12: false })} > ${msg}`, ...prev].slice(0, 10));
  }, []);

  const addSecurityLog = useCallback((event: string, severity: 'INFO' | 'WARNING' | 'CRITICAL', details: string) => {
    const newLog: SecurityLog = {
      id: `SEC-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
      timestamp: Date.now(),
      event,
      severity,
      analystId: currentAnalyst?.id,
      details,
      ipAddress: '127.0.0.1' // In a real app, this would be the client IP
    };
    setSecurityLogs(prev => [newLog, ...prev].slice(0, 100));
    if (severity === 'CRITICAL') {
      addLog(`SECURITY_ALERT: ${event} - ${details}`);
    }
  }, [currentAnalyst, addLog]);

  const handleRotateCMEK = useCallback(async () => {
    addLog('CMEK: Initiating manual key rotation...');
    setCmekConfig(prev => ({ ...prev, status: 'Rotating' }));
    
    // Simulate KMS API call
    await new Promise(resolve => setTimeout(resolve, 3000));
    
    const now = Date.now();
    setCmekConfig(prev => ({
      ...prev,
      status: 'Active',
      lastRotation: now
    }));
    
    addSecurityLog('CMEK_KEY_ROTATED', 'INFO', `Key rotated successfully by ${currentAnalyst?.id}`);
    addLog('CMEK: Key rotation complete. New version active.');
  }, [currentAnalyst, addLog, addSecurityLog]);

  const handleUpdateVPCPerimeter = useCallback((status: VPCServicePerimeter['status']) => {
    setVpcPerimeter(prev => ({ ...prev, status, lastUpdated: Date.now() }));
    addSecurityLog('VPC_SC_POLICY_UPDATE', 'WARNING', `Perimeter status changed to ${status} by ${currentAnalyst?.id}`);
    addLog(`VPC-SC: Perimeter policy updated to ${status}.`);
  }, [currentAnalyst, addSecurityLog, addLog]);

  const handleUpdateIAMPolicy = useCallback((role: string, member: string, action: 'add' | 'remove') => {
    setIamPolicies(prev => prev.map(policy => {
      if (policy.role === role) {
        const newMembers = action === 'add' 
          ? [...new Set([...policy.members, member])]
          : policy.members.filter(m => m !== member);
        return { ...policy, members: newMembers };
      }
      return policy;
    }));
    addSecurityLog('IAM_POLICY_UPDATE', 'WARNING', `${action === 'add' ? 'Added' : 'Removed'} ${member} ${action === 'add' ? 'to' : 'from'} ${role}`);
    addLog(`IAM: Updated policy for ${role}.`);
  }, [addSecurityLog, addLog]);

  // Sorting state
  const [sortConfig, setSortConfig] = useState<{ key: SortKey, direction: 'asc' | 'desc' }>({ key: 'timestamp', direction: 'desc' });

  // Chat states
  const [chatHistory, setChatHistory] = useState<{role: 'user' | 'model', parts: {text: string}[]}[]>([]);
  const [chatMessage, setChatMessage] = useState('');
  const [isChatting, setIsChatting] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);

  // Automation states
  const [isAutomating, setIsAutomating] = useState(false);
  const [automationResult, setAutomationResult] = useState<{success: boolean, message: string} | null>(null);

  // Analyst Notes states
  const [notes, setNotes] = useState('');
  const [isSavingNotes, setIsSavingNotes] = useState(false);
  const [saveDropdownOpen, setSaveDropdownOpen] = useState(false);

  // Connector states
  const [connectors, setConnectors] = useState<Connector[]>([]);
  const [selectedConnector, setSelectedConnector] = useState<Connector | null>(null);
  const [isConfiguringConnector, setIsConfiguringConnector] = useState(false);

  // Case Management states
  const [cases, setCases] = useState<Case[]>([]);
  const [selectedCase, setSelectedCase] = useState<Case | null>(null);

  // Layered Defense states
  const [securityLogs, setSecurityLogs] = useState<SecurityLog[]>([]);
  const [isIntegrityCheckRunning, setIsIntegrityCheckRunning] = useState(false);
  const [integrityAlerts, setIntegrityAlerts] = useState<string[]>([]);
  const [modelHealth, setModelHealth] = useState<'Optimal' | 'Degraded' | 'Attacked'>('Optimal');

  const [cmekConfig, setCmekConfig] = useState<CMEKConfig>({
    keyProvider: 'Google Cloud KMS',
    keyUri: 'projects/define-aplus/locations/global/keyRings/forensics-ring/cryptoKeys/primary-key',
    serviceAccount: 'cmek-manager@define-aplus.iam.gserviceaccount.com',
    status: 'Active',
    lastRotation: Date.now() - (86400000 * 45), // 45 days ago
    rotationPeriodDays: 90,
    encryptionAlgorithm: 'AES-256-GCM'
  });

  const [vpcPerimeter, setVpcPerimeter] = useState<VPCServicePerimeter>({
    id: 'sp-forensics-perimeter',
    name: 'Forensics Data Perimeter',
    status: 'Enforced',
    resources: ['projects/define-aplus'],
    restrictedServices: ['storage.googleapis.com', 'bigquery.googleapis.com', 'logging.googleapis.com'],
    accessLevels: ['accessPolicies/define-aplus/accessLevels/corp_network'],
    lastUpdated: Date.now() - 86400000
  });

  const [iamPolicies, setIamPolicies] = useState<IAMPolicy[]>([
    { role: 'roles/fraud.analyst', members: ['group:analysts@define-aplus.com'] },
    { role: 'roles/fraud.admin', members: ['user:admin@define-aplus.com'] },
    { role: 'roles/fraud.auditor', members: ['user:auditor@define-aplus.com'] }
  ]);

  // System Config states
  const [showUserManagement, setShowUserManagement] = useState(false);
  const [showGroupManagement, setShowGroupManagement] = useState(false);
  const [showCSVUpload, setShowCSVUpload] = useState(false);
  const [showDataRetention, setShowDataRetention] = useState(false);
  const [showAIParameters, setShowAIParameters] = useState(false);
  const [complianceData, setComplianceData] = useState<ComplianceStatus[]>([
    {
      id: 'FW-GDPR',
      framework: 'GDPR',
      status: 'Compliant',
      lastAudit: Date.now() - 30 * 24 * 60 * 60 * 1000,
      nextAudit: Date.now() + 60 * 24 * 60 * 60 * 1000,
      score: 100,
      controls: [
        { id: 'GDPR-01', name: 'Right to Access', status: 'Pass', description: 'Mechanism for data subject access requests implemented.' },
        { id: 'GDPR-02', name: 'Right to Erasure', status: 'Pass', description: 'Automated data deletion protocols active.' },
        { id: 'GDPR-03', name: 'Data Minimization', status: 'Pass', description: 'Forensic logs only store necessary PII.' }
      ]
    },
    {
      id: 'FW-NIST',
      framework: 'NIST SP 800-53',
      status: 'Compliant',
      lastAudit: Date.now() - 15 * 24 * 60 * 60 * 1000,
      nextAudit: Date.now() + 165 * 24 * 60 * 60 * 1000,
      score: 98,
      controls: [
        { id: 'AC-2', name: 'Account Management', status: 'Pass', description: 'RBAC and IAM policies enforced.' },
        { id: 'AU-2', name: 'Audit Events', status: 'Pass', description: 'Comprehensive security logging active.' },
        { id: 'SI-7', name: 'Software Integrity', status: 'Pass', description: 'SHA-256 integrity hashing on all data blocks.' }
      ]
    },
    {
      id: 'FW-PCI',
      framework: 'PCI DSS v4.0',
      status: 'Compliant',
      lastAudit: Date.now() - 45 * 24 * 60 * 60 * 1000,
      nextAudit: Date.now() + 45 * 24 * 60 * 60 * 1000,
      score: 100,
      controls: [
        { id: 'PCI-03', name: 'Protect Stored Data', status: 'Pass', description: 'CMEK encryption active for all transaction data.' },
        { id: 'PCI-07', name: 'Restrict Access', status: 'Pass', description: 'Need-to-know access enforced via IAM.' },
        { id: 'PCI-10', name: 'Monitor Access', status: 'Pass', description: 'Real-time monitoring of all network activity.' }
      ]
    },
    {
      id: 'FW-FISMA',
      framework: 'FISMA',
      status: 'Compliant',
      lastAudit: Date.now() - 10 * 24 * 60 * 60 * 1000,
      nextAudit: Date.now() + 355 * 24 * 60 * 60 * 1000,
      score: 97,
      controls: [
        { id: 'FISMA-01', name: 'System Inventory', status: 'Pass', description: 'Complete asset tracking of all connectors.' },
        { id: 'FISMA-02', name: 'Risk Assessment', status: 'Pass', description: 'AI-driven risk scoring for all activities.' }
      ]
    }
  ]);
  const [dsrRequests, setDsrRequests] = useState<DataSubjectRequest[]>([
    { id: 'DSR-001', userId: 'USR-8821', type: 'Access', status: 'Pending', requestedAt: Date.now() - 2 * 24 * 60 * 60 * 1000 },
    { id: 'DSR-002', userId: 'USR-1044', type: 'Deletion', status: 'Pending', requestedAt: Date.now() - 1 * 24 * 60 * 60 * 1000 },
    { id: 'DSR-003', userId: 'USR-3155', type: 'Portability', status: 'Completed', requestedAt: Date.now() - 10 * 24 * 60 * 60 * 1000, completedAt: Date.now() - 9 * 24 * 60 * 60 * 1000 }
  ]);

  const [retentionDays, setRetentionDays] = useState(90);
  const [aiSensitivity, setAiSensitivity] = useState(75);
  const [autoInterdiction, setAutoInterdiction] = useState(false);

  useEffect(() => {
    const savedRetention = localStorage.getItem('system_retention');
    if (savedRetention) setRetentionDays(parseInt(savedRetention));
    
    const savedSensitivity = localStorage.getItem('system_sensitivity');
    if (savedSensitivity) setAiSensitivity(parseInt(savedSensitivity));

    const savedAuto = localStorage.getItem('system_auto_interdiction');
    if (savedAuto) setAutoInterdiction(savedAuto === 'true');
  }, []);

  const handleSaveRetention = (days: number) => {
    setRetentionDays(days);
    localStorage.setItem('system_retention', days.toString());
    setShowDataRetention(false);
  };

  const handleSaveAIParams = (sensitivity: number, auto: boolean) => {
    setAiSensitivity(sensitivity);
    setAutoInterdiction(auto);
    localStorage.setItem('system_sensitivity', sensitivity.toString());
    localStorage.setItem('system_auto_interdiction', auto.toString());
    setShowAIParameters(false);
  };

  useEffect(() => {
    const savedConnectors = localStorage.getItem('system_connectors');
    if (savedConnectors) {
      setConnectors(JSON.parse(savedConnectors));
    } else {
      const initialConnectors: Connector[] = [
        { id: 'bq-01', name: 'BigQuery', status: 'Connected', icon: 'Database', color: 'text-blue-400', version: 'v2.4.0', config: { endpoint: 'https://bigquery.googleapis.com', syncInterval: 15 } },
        { id: 'sql-01', name: 'Cloud SQL', status: 'Connected', icon: 'Server', color: 'text-emerald-400', version: 'v2.4.0', config: { endpoint: 'https://sqladmin.googleapis.com', syncInterval: 60 } },
        { id: 'stripe-01', name: 'Stripe API', status: 'Standby', icon: 'CreditCard', color: 'text-indigo-400', version: 'v2.4.0', config: { syncInterval: 300 } },
        { id: 'auth0-01', name: 'Auth0', status: 'Standby', icon: 'ShieldCheck', color: 'text-orange-400', version: 'v2.4.0', config: { syncInterval: 3600 } }
      ];
      setConnectors(initialConnectors);
      localStorage.setItem('system_connectors', JSON.stringify(initialConnectors));
    }
  }, []);

  const handleUpdateConnector = (updated: Connector) => {
    const newConnectors = connectors.map(c => c.id === updated.id ? updated : c);
    setConnectors(newConnectors);
    localStorage.setItem('system_connectors', JSON.stringify(newConnectors));
    setIsConfiguringConnector(false);
    setSelectedConnector(null);
  };

  const handleClaimCase = (caseId: string) => {
    if (!currentAnalyst) return;
    setCases(prev => prev.map(c => 
      c.id === caseId ? { ...c, status: CaseStatus.IN_PROGRESS, assignedTo: currentAnalyst.id, updatedAt: Date.now() } : c
    ));
    addLog(`CASE_CLAIM: ${caseId} assigned to ${currentAnalyst.name}`);
  };

  const handleResolveCase = (caseId: string, status: CaseStatus) => {
    setCases(prev => prev.map(c => 
      c.id === caseId ? { ...c, status, updatedAt: Date.now() } : c
    ));
    addLog(`CASE_RESOLVE: ${caseId} marked as ${status.toUpperCase()}`);
  };

  const handleProcessDSR = (id: string, status: DataSubjectRequest['status']) => {
    setDsrRequests(prev => prev.map(r => 
      r.id === id ? { ...r, status, completedAt: status === 'Completed' ? Date.now() : undefined } : r
    ));
    const request = dsrRequests.find(r => r.id === id);
    if (request) {
      addSecurityLog('GDPR_DSR_PROCESS', 'INFO', `GDPR ${request.type} request for ${request.userId} marked as ${status.toUpperCase()} by ${currentAnalyst?.id}`);
      addLog(`GDPR Protocol: ${request.type} request for ${request.userId} ${status === 'Completed' ? 'executed' : 'rejected'}.`);
    }
  };

  const handleSaveNotes = useCallback(() => {
    if (!currentAnalyst) return;
    setIsSavingNotes(true);
    localStorage.setItem(`analyst_notes_${currentAnalyst.id}`, notes);
    setTimeout(() => {
      setIsSavingNotes(false);
      setSaveDropdownOpen(false);
    }, 800);
  }, [currentAnalyst, notes]);

  useEffect(() => {
    if (currentAnalyst) {
      setNotes(localStorage.getItem(`analyst_notes_${currentAnalyst.id}`) || '');
    } else {
      setNotes('');
    }
  }, [currentAnalyst]);

  // Behavioral Biometrics Tracking
  const [biometrics, setBiometrics] = useState({ typingSpeed: 0, mouseJitter: 0, lastActivity: Date.now() });
  const keyCount = useRef(0);
  const startTime = useRef(Date.now());
  const mouseMoves = useRef<{x: number, y: number, t: number}[]>([]);

  useEffect(() => {
    const handleKeyPress = () => {
      keyCount.current += 1;
      const elapsed = (Date.now() - startTime.current) / 60000; // minutes
      if (elapsed > 0) {
        setBiometrics(prev => ({ ...prev, typingSpeed: Math.floor(keyCount.current / elapsed), lastActivity: Date.now() }));
      }
    };

    const handleMouseMove = (e: MouseEvent) => {
      mouseMoves.current.push({ x: e.clientX, y: e.clientY, t: Date.now() });
      if (mouseMoves.current.length > 100) mouseMoves.current.shift();
      
      // Calculate jitter (variance in movement speed/direction)
      if (mouseMoves.current.length > 10) {
        let totalJitter = 0;
        for (let i = 1; i < mouseMoves.current.length; i++) {
          const d1 = Math.sqrt(Math.pow(mouseMoves.current[i].x - mouseMoves.current[i-1].x, 2) + Math.pow(mouseMoves.current[i].y - mouseMoves.current[i-1].y, 2));
          totalJitter += d1;
        }
        setBiometrics(prev => ({ ...prev, mouseJitter: Math.min(totalJitter / 5000, 1), lastActivity: Date.now() }));
      }
    };

    window.addEventListener('keypress', handleKeyPress);
    window.addEventListener('mousemove', handleMouseMove);
    return () => {
      window.removeEventListener('keypress', handleKeyPress);
      window.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  // Persistence - Load session
  useEffect(() => {
    const savedAnalyst = localStorage.getItem('define_aplus_active_session');
    if (savedAnalyst) {
      try {
        setCurrentAnalyst(JSON.parse(savedAnalyst));
      } catch (e) {
        localStorage.removeItem('define_aplus_active_session');
      }
    }
  }, []);

  // Persistence - Save session
  useEffect(() => {
    if (currentAnalyst) {
      localStorage.setItem('define_aplus_active_session', JSON.stringify(currentAnalyst));
    } else {
      localStorage.removeItem('define_aplus_active_session');
    }
  }, [currentAnalyst]);

  useEffect(() => {
    const init = async () => {
      const initial: Transaction[] = [];
      for(let i=0; i<15; i++) {
        const tx = await generateTransaction(initial, cmekConfig);
        initial.unshift(tx);
      }
      setTransactions(initial);

      // Initialize cases for flagged transactions
      const initialCases: Case[] = initial
        .filter(tx => tx.status === TransactionStatus.FLAGGED)
        .map((tx, index) => ({
          id: `CASE-${tx.id.split('-')[1]}`,
          transactionId: tx.id,
          status: CaseStatus.OPEN,
          assignedGroupId: index % 2 === 0 ? 'GRP-ALPHA' : 'GRP-BETA',
          openedAt: tx.timestamp,
          updatedAt: tx.timestamp,
          evidence: [tx.id],
          notes: [`Initial AI flag: ${tx.reasons.join(', ')}`]
        }));
      setCases(initialCases);
      addSecurityLog('SYSTEM_BOOT', 'INFO', 'Layered defense system initialized');
      addSecurityLog('CMEK_ACTIVE', 'INFO', `Data encryption managed by ${cmekConfig.keyProvider}`);
    };
    init();
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      if (typeDropdownRef.current && !typeDropdownRef.current.contains(e.target as Node)) {
        setIsTypeDropdownOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Integrity Monitoring Loop
  useEffect(() => {
    const monitorIntegrity = async () => {
      if (transactions.length === 0) return;
      
      setIsIntegrityCheckRunning(true);
      const alerts: string[] = [];
      
      for (const tx of transactions) {
        if (tx.integrityHash) {
          const { integrityHash, ...data } = tx;
          const isValid = await verifyIntegrity(data, integrityHash);
          if (!isValid) {
            alerts.push(`TX_TAMPER_DETECTED: ${tx.id}`);
            addSecurityLog('DATA_INTEGRITY_VIOLATION', 'CRITICAL', `Hash mismatch for transaction ${tx.id}`);
          }
        }
      }
      
      setIntegrityAlerts(alerts);
      setIsIntegrityCheckRunning(false);
    };

    const interval = setInterval(monitorIntegrity, 30000); // Check every 30s
    return () => clearInterval(interval);
  }, [transactions, addSecurityLog]);

  const processedTransactions = useMemo(() => {
    let filtered = transactions.filter(tx => {
      const matchesSearch = tx.id.toLowerCase().includes(searchTerm.toLowerCase()) || 
        tx.merchant.toLowerCase().includes(searchTerm.toLowerCase()) ||
        tx.userId.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesType = selectedTypes.length === 0 || selectedTypes.includes(tx.type) || (selectedTypes.includes('Logins') && tx.activityType === 'login');
      
      const matchesClassification = !filterClassification || tx.annotation?.toLowerCase() === filterClassification.toLowerCase();

      const isClosed = tx.annotation === 'False Positive' || tx.annotation === 'Confirmed Fraud';
      const matchesClosedFilter = !hideClosed || !isClosed;

      return matchesSearch && matchesType && matchesClassification && matchesClosedFilter;
    });
    
    return filtered.sort((a, b) => {
      const factor = sortConfig.direction === 'asc' ? 1 : -1;
      if (a[sortConfig.key] < b[sortConfig.key]) return -1 * factor;
      if (a[sortConfig.key] > b[sortConfig.key]) return 1 * factor;
      return 0;
    });
  }, [transactions, searchTerm, sortConfig, selectedTypes, filterClassification, hideClosed]);

  useEffect(() => {
    const flagged = transactions.filter(t => t.status === TransactionStatus.FLAGGED).length;
    const blocked = transactions.filter(t => t.status === TransactionStatus.BLOCKED).length;
    setStats({
      total: transactions.length, flagged, blocked, accuracy: 98.2 + (Math.random() * 0.5),
      volume: transactions.reduce((acc, t) => acc + t.amount, 0)
    });
  }, [transactions]);

  useEffect(() => {
    if (currentAnalyst) getExpertSecurityTip(stats, currentAnalyst).then(setSecurityTip);
  }, [stats.total, currentAnalyst]);

  useEffect(() => {
    if (!autoRefresh) return;
    const interval = setInterval(async () => {
      const nextTx = await generateTransaction(transactions, cmekConfig);
      
      if (notificationsEnabled && (nextTx.status === TransactionStatus.FLAGGED || nextTx.status === TransactionStatus.BLOCKED)) {
        playSecurityAlert();
        setNewAlertIds(prev => {
          const next = new Set(prev);
          next.add(nextTx.id);
          return next;
        });
        setTimeout(() => {
          setNewAlertIds(prev => {
            const next = new Set(prev);
            next.delete(nextTx.id);
            return next;
          });
        }, 6000);
      }

      setTransactions(prev => [nextTx, ...prev].slice(0, 50));

      if (nextTx.status === TransactionStatus.FLAGGED) {
        setCases(prev => [
          {
            id: `CASE-${nextTx.id.split('-')[1]}`,
            transactionId: nextTx.id,
            status: CaseStatus.OPEN,
            assignedGroupId: Math.random() > 0.5 ? 'GRP-ALPHA' : 'GRP-BETA',
            openedAt: nextTx.timestamp,
            updatedAt: nextTx.timestamp,
            evidence: [nextTx.id],
            notes: [`Real-time AI detection: ${nextTx.reasons.join(', ')}`]
          },
          ...prev
        ]);
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [autoRefresh, transactions, notificationsEnabled]);

  const handleCSVUpload = (data: any[]) => {
    const newTransactions: Transaction[] = data.map(item => ({
      id: item.id || `TX-${Math.random().toString(36).substr(2, 9).toUpperCase()}`,
      userId: item.userId || 'USER-UNKNOWN',
      activityType: (item.activityType as ActivityType) || 'transaction',
      amount: Number(item.amount) || 0,
      merchant: item.merchant || 'Unknown Merchant',
      merchantType: item.merchantType || 'Retail',
      location: item.location || 'Unknown',
      type: item.type || 'e-Commerce',
      timestamp: Number(item.timestamp) || Date.now(),
      card: item.card || '**** **** **** 0000',
      score: Number(item.score) || Math.floor(Math.random() * 100),
      reasons: Array.isArray(item.reasons) ? item.reasons : (item.reasons ? String(item.reasons).split(',') : []),
      status: (item.status as TransactionStatus) || TransactionStatus.APPROVED,
      ipAddress: item.ipAddress || '127.0.0.1',
      geoAccuracy: Number(item.geoAccuracy) || 10,
      device: item.device || 'Unknown Device',
      os: item.os || 'Unknown OS',
      accountAgeDays: Number(item.accountAgeDays) || (USER_ACCOUNT_AGES[item.userId] || 365),
    }));

    setTransactions(prev => [...newTransactions, ...prev].slice(0, 100));
    addSecurityLog('DATA_INGESTION', 'INFO', `Bulk ingestion of ${newTransactions.length} transactions executed by ${currentAnalyst?.id}`);
    addLog(`Successfully ingested ${newTransactions.length} transactions via CSV.`);
  };

  const handleSort = (key: SortKey) => {
    setSortConfig(prev => ({
      key,
      direction: prev.key === key && prev.direction === 'desc' ? 'asc' : 'desc'
    }));
  };

  const toggleTypeSelection = (type: string) => {
    setSelectedTypes(prev => 
      prev.includes(type) ? prev.filter(t => t !== type) : [...prev, type]
    );
  };

  const handleAnalyze = async (tx: Transaction) => {
    setSelectedTx(tx);
    setAnalysis(null);
    setMerchantIntel(null);
    setChatHistory([]);
    setAutomationResult(null);
    setDetailTab('OVERVIEW');
    setIsAnalyzing(true);
    addLog(`Initiating AI forensic scan for ${tx.id}...`);
    addSecurityLog('FORENSIC_SCAN_INIT', 'INFO', `Analyst ${currentAnalyst?.id} initiated scan for ${tx.id}`);
    setCurrentView('FORENSICS');
    try {
      const result = await analyzeTransactionWithGemini(tx, currentAnalyst);
      setAnalysis(result);
      addLog(`Forensic scan complete for ${tx.id}.`);
    } catch (err) {
      addLog(`ERR: Forensic scan failed.`);
      addSecurityLog('MODEL_ERROR', 'WARNING', `Scan failed for ${tx.id}`);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleUpdateAnnotation = (txId: string, annotation: any) => {
    setTransactions(prev => prev.map(tx => tx.id === txId ? { ...tx, annotation } : tx));
    if (selectedTx?.id === txId) {
      setSelectedTx(prev => prev ? { ...prev, annotation } : null);
    }
    addLog(`Updated annotation for ${txId} to ${annotation}`);
  };

  const handleUpdateAnnotationNotes = (txId: string, notes: string) => {
    setTransactions(prev => prev.map(tx => tx.id === txId ? { ...tx, annotationNotes: notes } : tx));
    if (selectedTx?.id === txId) {
      setSelectedTx(prev => prev ? { ...prev, annotationNotes: notes } : null);
    }
  };

  const handleTriggerAutomation = async () => {
    if (!selectedTx || !currentAnalyst) return;
    setIsAutomating(true);
    setAutomationResult(null);
    try {
      const res = await triggerN8nWorkflow(selectedTx, 'MANUAL_TRIGGER', currentAnalyst.name);
      setAutomationResult(res);
      addLog(`AUTOMATION: Triggered n8n workflow for ${selectedTx.id}`);
    } catch (err) {
      setAutomationResult({ success: false, message: 'Failed to trigger automation' });
    } finally {
      setIsAutomating(false);
    }
  };

  const handleFetchMerchantIntel = async () => {
    if (!selectedTx) return;
    setIsFetchingIntel(true);
    addLog(`Querying global intelligence for entity: ${selectedTx.merchant}`);
    const intel = await verifyMerchantReputation(selectedTx.merchant);
    setMerchantIntel(intel);
    setIsFetchingIntel(false);
    addLog(`Reputation analysis received.`);
  };

  const handleChat = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!chatMessage.trim() || !selectedTx || isChatting) return;

    const userMsg = chatMessage;
    const sanitizedMsg = sanitizeModelInput(userMsg);
    
    if (sanitizedMsg !== userMsg) {
      addSecurityLog('MODEL_PROTECTION_TRIGGER', 'WARNING', `Sanitized prompt from ${currentAnalyst?.id}`);
      setModelHealth('Degraded');
    }

    setChatMessage('');
    setIsChatting(true);
    
    const newHistory = [...chatHistory, { role: 'user' as const, parts: [{ text: sanitizedMsg }] }];
    setChatHistory(newHistory);

    try {
      const response = await investigativeChat(selectedTx, chatHistory, sanitizedMsg);
      setChatHistory([...newHistory, { role: 'model' as const, parts: [{ text: response }] }]);
    } catch (error) {
      addSecurityLog('MODEL_ERROR', 'WARNING', 'Chat response failure');
    } finally {
      setIsChatting(false);
    }
  };

  const downloadCSVReport = useCallback(() => {
    if (processedTransactions.length === 0) return;
    setIsExporting(true);
    // Use setTimeout to allow UI to update to "Exporting..." state before heavy processing
    setTimeout(() => {
      exportTransactionsToCSV(processedTransactions, `define_aplus_forensic_report_${new Date().toISOString().split('T')[0]}.csv`);
      addLog('Security forensic report exported to CSV.');
      setIsExporting(false);
    }, 10);
  }, [processedTransactions, addLog]);

  const exportTransactionsToCSV = (txs: Transaction[], filename: string) => {
    if (txs.length === 0) return;
    
    // Optimized CSV generation: join rows with a single join call
    const headers = ['ID', 'User ID', 'Activity', 'Amount ($)', 'Merchant/Entity', 'Location', 'IP Address', 'Geo Accuracy (km)', 'Device', 'OS', 'Score (%)', 'Status'];
    const csvRows = [headers.join(',')];
    
    for (const tx of txs) {
      const row = [
        tx.id, 
        tx.userId, 
        tx.activityType, 
        tx.amount, 
        `"${tx.merchant.replace(/"/g, '""')}"`, 
        `"${tx.location.replace(/"/g, '""')}"`, 
        tx.ipAddress, 
        tx.geoAccuracy, 
        `"${tx.device}"`, 
        tx.os, 
        tx.score, 
        tx.status
      ];
      csvRows.push(row.join(','));
    }
    
    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    
    // Clean up: remove link and revoke URL to prevent memory leaks
    setTimeout(() => {
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    }, 100);
  };

  const exportSelectedToCSV = useCallback(() => {
    const selectedTxs = transactions.filter(tx => selectedTxIds.has(tx.id));
    if (selectedTxs.length === 0) return;
    setIsExporting(true);
    setTimeout(() => {
      exportTransactionsToCSV(selectedTxs, `define_aplus_selected_report_${new Date().toISOString().split('T')[0]}.csv`);
      addLog(`Exported ${selectedTxs.length} selected activities to CSV.`);
      setIsExporting(false);
    }, 10);
  }, [selectedTxIds, transactions, addLog]);

  const toggleTxSelection = (id: string, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setSelectedTxIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const toggleAllSelection = () => {
    if (selectedTxIds.size === processedTransactions.length && processedTransactions.length > 0) {
      setSelectedTxIds(new Set());
    } else {
      setSelectedTxIds(new Set(processedTransactions.map(tx => tx.id)));
    }
  };

  const handleManualLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError(null);
    await new Promise(r => setTimeout(r, 800));
    const foundUser = AUTHORIZED_OPERATORS.find(u => u.id === loginName && u.password === loginPassword);
    if (foundUser) {
      setCurrentAnalyst({
        id: foundUser.id, name: foundUser.name, role: foundUser.role, clearance: foundUser.clearance,
        location: { city: 'Neo-Tokyo', coords: { lat: 35.6762, lng: 139.6503 } },
        groupIds: foundUser.groupIds
      });
      setLoginName('');
      setLoginPassword('');
    } else {
      setLoginError('Authentication invalid. Session rejection triggered.');
    }
    setIsLoggingIn(false);
  };

  const selectOperator = async (op: typeof AUTHORIZED_OPERATORS[0]) => {
    setLoginName(op.id);
    setShowManualLogin(true);
  };

  const SortIndicator = ({ active, direction }: { active: boolean, direction: 'asc' | 'desc' }) => {
    if (!active) return <ArrowUpDown className="w-2.5 h-2.5 opacity-30" />;
    return direction === 'asc' ? <ChevronUp className="w-2.5 h-2.5 text-emerald-500" /> : <ChevronDown className="w-2.5 h-2.5 text-emerald-500" />;
  };

  if (!currentAnalyst) {
    return (
      <div className="min-h-screen bg-[#020203] flex items-center justify-center p-6 font-sans overflow-hidden relative">
        {/* Abstract background elements */}
        <div className="absolute top-0 left-0 w-full h-full opacity-30 pointer-events-none">
          <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-emerald-500/10 blur-[120px] rounded-full"></div>
          <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-blue-500/10 blur-[120px] rounded-full"></div>
        </div>

        <div className="max-w-[440px] w-full bg-[#0a0a0c]/80 backdrop-blur-2xl border border-white/10 rounded-[3rem] p-10 shadow-2xl relative z-10 animate-in fade-in zoom-in-95 duration-700">
          <div className="flex flex-col items-center mb-10">
            <div className="w-16 h-16 rounded-3xl bg-emerald-500 flex items-center justify-center mb-6 shadow-xl shadow-emerald-500/20 rotate-3 hover:rotate-0 transition-transform cursor-pointer">
              <Shield className="text-black w-8 h-8" />
            </div>
            <h1 className="text-2xl font-black text-white tracking-tighter mb-2">DEFINE A+ <span className="text-emerald-500">AI</span></h1>
            <p className="text-[10px] uppercase font-black text-slate-500 tracking-[0.3em]">Operational Security Interface</p>
          </div>
          
          {!showManualLogin ? (
            <div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <h2 className="text-xs font-black uppercase text-slate-400 tracking-widest text-center mb-6">Select Authorized Profile</h2>
              {AUTHORIZED_OPERATORS.map((op) => (
                <button 
                  key={op.id}
                  onClick={() => selectOperator(op)}
                  className="w-full p-4 rounded-3xl bg-white/5 border border-white/5 hover:bg-white/10 hover:border-white/10 transition-all flex items-center gap-4 group"
                >
                  <div className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${op.avatarColor} p-[1px] shadow-lg`}>
                    <div className="w-full h-full bg-black/40 rounded-[calc(1rem-1px)] flex items-center justify-center">
                      <User className="text-white w-5 h-5 group-hover:scale-110 transition-transform" />
                    </div>
                  </div>
                  <div className="text-left flex-grow">
                    <div className="text-sm font-bold text-white tracking-tight">{op.name}</div>
                    <div className="text-[9px] font-black uppercase text-slate-500">{op.role} // Clearance {op.clearance}</div>
                  </div>
                  <ChevronRight className="w-4 h-4 text-slate-600 group-hover:text-emerald-500 group-hover:translate-x-1 transition-all" />
                </button>
              ))}
              <div className="pt-6 flex justify-center">
                <button 
                  onClick={() => setShowManualLogin(true)}
                  className="text-[9px] font-black uppercase text-slate-600 hover:text-emerald-500 flex items-center gap-2 transition-colors"
                >
                  <UserPlus className="w-3.5 h-3.5" /> Manual Authorization Entry
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleManualLogin} className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
              <div className="flex items-center justify-between mb-4">
                <button type="button" onClick={() => {setShowManualLogin(false); setLoginError(null);}} className="text-slate-500 hover:text-white transition-colors"><ChevronRight className="w-5 h-5 rotate-180" /></button>
                <div className="text-center">
                  <h2 className="text-xs font-black uppercase text-emerald-500 tracking-widest">Operator Verification</h2>
                  <p className="text-[8px] font-bold text-slate-500 uppercase">Input encrypted credentials</p>
                </div>
                <div className="w-5" />
              </div>
              
              <div className="space-y-4">
                <div className="relative group">
                  <User className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 group-focus-within:text-emerald-500 transition-colors" />
                  <input 
                    type="text" 
                    placeholder="Operator ID" 
                    value={loginName} 
                    onChange={e => setLoginName(e.target.value)} 
                    className="w-full bg-black/40 border border-white/5 rounded-2xl py-4 pl-12 pr-6 text-white text-sm focus:bg-black/60 focus:border-emerald-500/50 outline-none transition-all placeholder:text-slate-700 font-bold" 
                  />
                </div>
                <div className="relative group">
                  <KeyRound className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-600 group-focus-within:text-emerald-500 transition-colors" />
                  <input 
                    type="password" 
                    placeholder="Encrypted Token" 
                    value={loginPassword} 
                    onChange={e => setLoginPassword(e.target.value)} 
                    className="w-full bg-black/40 border border-white/5 rounded-2xl py-4 pl-12 pr-6 text-white text-sm focus:bg-black/60 focus:border-emerald-500/50 outline-none transition-all placeholder:text-slate-700 font-bold" 
                  />
                </div>
              </div>

              {loginError && (
                <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-[10px] font-bold text-center animate-shake">
                  <AlertCircle className="w-4 h-4 inline-block mr-2 mb-0.5" /> {loginError}
                </div>
              )}

              <button 
                type="submit" 
                disabled={isLoggingIn}
                className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 disabled:bg-emerald-500/50 text-black font-black uppercase text-xs rounded-2xl transition-all shadow-xl shadow-emerald-500/20 active:scale-95 flex items-center justify-center gap-3"
              >
                {isLoggingIn ? (
                  <>
                    <RefreshCcw className="w-4 h-4 animate-spin" />
                    Verifying Secure Token...
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Authorize Session
                  </>
                )}
              </button>
            </form>
          )}

          <div className="mt-10 pt-8 border-t border-white/5 text-center">
            <p className="text-[8px] font-black text-slate-700 uppercase tracking-[0.2em] leading-relaxed">
              Define A+ Unified Forensic Interface<br />
              Secure Link Encryption Active
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-slate-200 font-sans selection:bg-emerald-500/30">
      <header className="border-b border-white/5 bg-black/60 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-[1600px] mx-auto px-6 h-20 flex items-center justify-between gap-8">
          <div className="flex items-center gap-8 shrink-0">
            <div className="flex items-center gap-3 cursor-pointer" onClick={() => setCurrentView('ANALYST_DASHBOARD')}>
              <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center shadow-lg shadow-emerald-500/10"><Shield className="text-black w-6 h-6" /></div>
              <h1 className="text-lg font-bold text-white tracking-tight hidden xl:block">DEFINE A+ <span className="text-emerald-500">AI</span></h1>
            </div>
            <nav className="flex bg-white/5 rounded-xl p-1 border border-white/5">
              <button onClick={() => setCurrentView('FORENSICS')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'FORENSICS' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}>Forensics</button>
              <button onClick={() => setCurrentView('ANALYST_DASHBOARD')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'ANALYST_DASHBOARD' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}>Analyst Dashboard</button>
              <button onClick={() => setCurrentView('CASES')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'CASES' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}>Cases</button>
              <button onClick={() => setCurrentView('ANNOTATIONS')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'ANNOTATIONS' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}>Evidence Vault</button>
              <button onClick={() => setCurrentView('REPORTING')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'REPORTING' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}>Reporting</button>
              <button onClick={() => setCurrentView('COMPLIANCE')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'COMPLIANCE' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}>Compliance</button>
              {(currentAnalyst.role === 'administrator' || currentAnalyst.role === 'auditor') && (
                <button onClick={() => setCurrentView('SETTINGS')} className={`px-4 py-2 rounded-lg text-xs font-bold transition-all ${currentView === 'SETTINGS' ? 'bg-emerald-500 text-black shadow-lg shadow-emerald-500/20' : 'text-slate-400 hover:text-white'}`}>Settings</button>
              )}
            </nav>
          </div>

          <div className="flex-grow max-w-2xl relative group">
            <SearchIcon className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors" />
            <input 
              ref={searchInputRef}
              type="text" 
              value={searchTerm} 
              onChange={e => setSearchTerm(e.target.value)} 
              placeholder="Search TXID, User, or Entity..." 
              className="w-full bg-white/5 border border-white/5 rounded-2xl py-3 pl-12 pr-12 text-sm text-white focus:bg-white/10 focus:border-emerald-500/50 outline-none transition-all placeholder:text-slate-600 font-medium" 
            />
            <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-2">
              {searchTerm && (
                <button onClick={() => setSearchTerm('')} className="p-1 hover:bg-white/10 rounded-lg text-slate-500 hover:text-white transition-colors"><X className="w-3.5 h-3.5" /></button>
              )}
              <div className="hidden sm:flex items-center gap-1 px-1.5 py-0.5 rounded border border-white/10 bg-black/40 text-[9px] font-black text-slate-500 select-none">
                <Command className="w-2.5 h-2.5" /> K
              </div>
            </div>
          </div>

          {currentView === 'ANALYST_DASHBOARD' && (
            <div className="flex items-center gap-3 flex-grow max-w-md">
              <div className="relative flex-grow group">
                <FileText className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-emerald-500 transition-colors" />
                <input 
                  type="text" 
                  value={notes} 
                  onChange={e => setNotes(e.target.value)} 
                  placeholder="Investigation Notes..." 
                  className="w-full bg-white/5 border border-white/5 rounded-2xl py-3 pl-12 pr-4 text-xs text-white focus:bg-white/10 focus:border-emerald-500/50 outline-none transition-all placeholder:text-slate-600 font-medium" 
                />
              </div>
              <div className="relative">
                <button 
                  onClick={() => setSaveDropdownOpen(!saveDropdownOpen)}
                  className="flex items-center gap-2 px-4 py-3 rounded-2xl bg-emerald-500 text-black text-[10px] font-black uppercase tracking-widest hover:bg-emerald-400 transition-all active:scale-95 shadow-lg shadow-emerald-500/20"
                >
                  {isSavingNotes ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                  Save
                  <ChevronDown className={`w-3 h-3 transition-transform ${saveDropdownOpen ? 'rotate-180' : ''}`} />
                </button>
                
                {saveDropdownOpen && (
                  <div className="absolute top-full mt-2 right-0 w-48 bg-[#151518] border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-[100] animate-in slide-in-from-top-2 duration-200">
                    <button 
                      onClick={handleSaveNotes}
                      className="w-full px-4 py-3 text-left text-[9px] font-black uppercase tracking-widest text-slate-300 hover:bg-white/5 hover:text-emerald-400 transition-all flex items-center gap-3 border-b border-white/5"
                    >
                      <Database className="w-3.5 h-3.5" /> Commit to Case
                    </button>
                    <button 
                      onClick={handleSaveNotes}
                      className="w-full px-4 py-3 text-left text-[9px] font-black uppercase tracking-widest text-slate-300 hover:bg-white/5 hover:text-blue-400 transition-all flex items-center gap-3 border-b border-white/5"
                    >
                      <History className="w-3.5 h-3.5" /> Save Draft
                    </button>
                    <button 
                      onClick={() => setSaveDropdownOpen(false)}
                      className="w-full px-4 py-3 text-left text-[9px] font-black uppercase tracking-widest text-rose-500 hover:bg-rose-500/10 transition-all flex items-center gap-3"
                    >
                      <X className="w-3.5 h-3.5" /> Discard
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}

          <div className="flex items-center gap-2 shrink-0">
             <div className="text-right hidden md:block mr-2">
                <div className="text-xs font-bold text-white leading-none mb-1">{currentAnalyst.name}</div>
                <div className="text-[8px] uppercase font-black text-emerald-500 tracking-wider">SEC_OP // LVL {currentAnalyst.clearance}</div>
             </div>
             <button 
                onClick={() => setNotificationsEnabled(!notificationsEnabled)} 
                className={`p-2.5 rounded-xl border transition-all active:scale-95 ${notificationsEnabled ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20' : 'bg-white/5 border-white/10 text-slate-500 hover:bg-white/10'}`}
                title={notificationsEnabled ? "Mute Security Alerts" : "Enable Security Alerts"}
             >
                {notificationsEnabled ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
             </button>
             <button 
                onClick={() => setCurrentAnalyst(null)} 
                className="p-2.5 rounded-xl bg-white/5 border border-white/10 hover:bg-rose-500/20 text-rose-500 transition-all active:scale-95 group relative"
                title="Terminate Session"
             >
                <LogOut className="w-4 h-4" />
                <span className="absolute top-full mt-3 right-0 bg-rose-600 text-white text-[8px] font-black uppercase px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap z-[100]">Disconnect Profile</span>
             </button>
          </div>
        </div>
      </header>

      {currentView === 'FORENSICS' ? (
        <main className="max-w-[1600px] mx-auto p-6 grid grid-cols-12 gap-6 animate-in fade-in duration-500">
          
          <div className="col-span-12 xl:col-span-2 space-y-6">
            <section className="bg-white/5 border border-white/5 rounded-3xl overflow-hidden shadow-2xl p-5 sticky top-24">
              <div className="flex items-center gap-2 mb-6 border-b border-white/5 pb-4">
                <LayoutDashboard className="w-4 h-4 text-emerald-500" />
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Status Badges</h3>
              </div>
              <div className="space-y-2">
                {Object.entries(classificationStyles).filter(([k]) => k !== 'fallback').map(([key, style]: [string, any]) => (
                  <button 
                    key={key}
                    onClick={() => setFilterClassification(filterClassification === key ? null : key)}
                    className={`w-full flex items-center justify-between p-3 rounded-2xl border transition-all group ${filterClassification === key ? `${style.bg} ${style.border} scale-105` : 'bg-transparent border-transparent hover:bg-white/5'}`}
                  >
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-xl ${style.bg} border ${style.border} group-hover:scale-110 transition-transform`}>
                        <style.icon className={`w-3.5 h-3.5 ${style.color}`} />
                      </div>
                      <span className={`text-[10px] font-bold uppercase tracking-tight ${filterClassification === key ? style.color : 'text-slate-500 group-hover:text-slate-300'}`}>
                        {style.label}
                      </span>
                    </div>
                  </button>
                ))}
                
                {filterClassification && (
                  <button onClick={() => setFilterClassification(null)} className="w-full flex items-center justify-center gap-2 mt-4 py-2 rounded-xl text-[9px] font-black uppercase tracking-widest text-slate-500 hover:text-white hover:bg-white/5 transition-all">
                    <FilterX className="w-3 h-3" /> Clear Protocol
                  </button>
                )}
              </div>
              
              <div className="mt-8 pt-8 border-t border-white/5 space-y-4">
                <div className="flex items-center gap-2 mb-4">
                  <Fingerprint className="w-4 h-4 text-emerald-500" />
                  <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Analyst Biometrics</h3>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-tighter">Typing Speed</span>
                    <span className="text-[10px] font-mono text-emerald-500 font-black">{biometrics.typingSpeed} <span className="text-[8px] opacity-50">CPM</span></span>
                  </div>
                  <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden border border-white/5">
                    <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${Math.min((biometrics.typingSpeed / 200) * 100, 100)}%` }} />
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-[9px] font-bold text-slate-500 uppercase tracking-tighter">Mouse Jitter</span>
                    <span className="text-[10px] font-mono text-emerald-500 font-black">{(biometrics.mouseJitter * 100).toFixed(0)}%</span>
                  </div>
                  <div className="h-1.5 w-full bg-black/40 rounded-full overflow-hidden border border-white/5">
                    <div className="h-full bg-emerald-500 transition-all duration-500" style={{ width: `${biometrics.mouseJitter * 100}%` }} />
                  </div>

                  <div className="pt-2 flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span className="text-[8px] font-black text-slate-600 uppercase tracking-widest">Active Monitoring</span>
                  </div>
                </div>
              </div>

              <div className="mt-8 p-4 rounded-2xl bg-black/40 border border-white/5">
                <p className="text-[8px] font-black text-slate-600 uppercase mb-2 tracking-widest text-center">Protocol Efficiency</p>
                <div className="flex items-end justify-center gap-1.5 h-12">
                   {[40, 70, 45, 90, 65, 80, 55].map((h, i) => (
                     <div key={i} className="w-1 bg-emerald-500/20 rounded-full relative overflow-hidden h-full">
                       <div className="absolute bottom-0 left-0 w-full bg-emerald-500 rounded-full transition-all duration-1000" style={{ height: `${h}%` }}></div>
                     </div>
                   ))}
                </div>
              </div>
            </section>
          </div>

          <div className="col-span-12 xl:col-span-6 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <StatCard icon={Zap} label="Processed" value={`$${stats.volume.toLocaleString()}`} color="text-blue-400" />
              <StatCard icon={AlertTriangle} label="Flagged" value={stats.flagged} color="text-amber-400" />
              <StatCard icon={ShieldAlert} label="Interdicted" value={stats.blocked} color="text-rose-500" />
              <StatCard icon={Target} label="AI Precision" value={`${stats.accuracy.toFixed(1)}%`} color="text-emerald-400" />
            </div>

            <section className="bg-white/5 border border-white/5 rounded-3xl overflow-hidden shadow-2xl p-6 relative">
              <div className="absolute top-0 right-0 p-6 flex items-center gap-2">
                <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div><span className="text-[8px] font-black uppercase text-slate-500">Risk Intensity</span></div>
                <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-blue-500 shadow-[0_0_8px_rgba(59,130,246,0.5)]"></div><span className="text-[8px] font-black uppercase text-slate-500">Volume</span></div>
              </div>
              <div className="flex items-center gap-2 mb-2"><TrendingUp className="w-4 h-4 text-emerald-500" /><h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">Activity Velocity Monitor</h2></div>
              <p className="text-[10px] text-slate-500 uppercase font-bold">Real-time behavior pattern recognition</p>
              <RealTimeChart transactions={transactions} />
            </section>

            <section className="bg-white/5 border border-white/5 rounded-3xl overflow-hidden shadow-2xl">
              <div className="p-4 border-b border-white/5 flex items-center justify-between bg-white/[0.02]">
                <div className="flex items-center gap-2"><Database className="w-4 h-4 text-emerald-500" /><h2 className="text-xs font-bold uppercase tracking-widest text-slate-400">Unified Activity Ledger</h2></div>
                <div className="flex items-center gap-3">
                  <button 
                    onClick={() => setHideClosed(!hideClosed)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl border transition-all text-[10px] font-black uppercase tracking-widest active:scale-95 ${hideClosed ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'}`}
                    title={hideClosed ? "Showing Active Only" : "Showing All Activities"}
                  >
                    {hideClosed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {hideClosed ? 'Active Only' : 'All Activities'}
                  </button>
                  <div className="relative" ref={typeDropdownRef}>
                    <button 
                      onClick={() => setIsTypeDropdownOpen(!isTypeDropdownOpen)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-xl border transition-all text-[10px] font-black uppercase tracking-widest active:scale-95 ${selectedTypes.length > 0 ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' : 'bg-white/5 border-white/10 text-slate-400 hover:text-white'}`}
                    >
                      <Filter className="w-3.5 h-3.5" />
                      {selectedTypes.length === 0 ? 'All Types' : `${selectedTypes.length} Active`}
                      <ChevronDownIcon className={`w-3 h-3 transition-transform ${isTypeDropdownOpen ? 'rotate-180' : ''}`} />
                    </button>
                    
                    {isTypeDropdownOpen && (
                      <div className="absolute right-0 top-full mt-2 w-56 bg-[#0f172a] border border-white/10 rounded-2xl shadow-2xl z-20 py-2 animate-in fade-in zoom-in-95 duration-100 origin-top-right">
                        <div className="px-4 py-2 border-b border-white/5 mb-1 flex items-center justify-between">
                          <span className="text-[9px] font-black uppercase text-slate-500 tracking-widest">Filter Activity</span>
                          <button 
                            onClick={() => setSelectedTypes([])}
                            className="text-[8px] font-black uppercase text-emerald-500 hover:text-emerald-400"
                          >
                            Reset
                          </button>
                        </div>
                        {[...TRANSACTION_TYPES, 'Logins'].map(type => {
                          const isSelected = selectedTypes.includes(type);
                          return (
                            <button 
                              key={type} 
                              onClick={() => toggleTypeSelection(type)}
                              className={`w-full px-4 py-2.5 flex items-center justify-between hover:bg-white/5 transition-colors group`}
                            >
                              <span className={`text-[10px] font-bold ${isSelected ? 'text-emerald-400' : 'text-slate-400 group-hover:text-white'}`}>
                                {type}
                              </span>
                              {isSelected && <Check className="w-3 h-3 text-emerald-500" />}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <button 
                    onClick={downloadCSVReport} 
                    disabled={isExporting}
                    className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all active:scale-95 ${isExporting ? 'bg-white/5 border-white/10 text-slate-500 cursor-not-allowed' : 'bg-emerald-500/10 hover:bg-emerald-500 hover:text-black border-emerald-500/20'}`}
                  >
                    {isExporting ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                    {isExporting ? 'Processing...' : 'Export All'}
                  </button>
                  {selectedTxIds.size > 0 && (
                    <div className="flex items-center gap-2 animate-in slide-in-from-right-2">
                      <button 
                        onClick={exportSelectedToCSV} 
                        disabled={isExporting}
                        className={`flex items-center gap-2 px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest border transition-all active:scale-95 ${isExporting ? 'bg-white/5 border-white/10 text-slate-500 cursor-not-allowed' : 'bg-blue-500 text-white border-blue-400/20'}`}
                      >
                        {isExporting ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                        {isExporting ? 'Processing...' : `Export Selected (${selectedTxIds.size})`}
                      </button>
                      <button 
                        onClick={() => {
                          setSelectedTxIds(new Set());
                          addLog('Forensic selection cleared.');
                        }}
                        className="p-2 rounded-xl bg-white/5 border border-white/10 text-slate-500 hover:text-white hover:bg-rose-500/20 hover:border-rose-500/30 transition-all"
                        title="Clear Selection"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
              <div className="overflow-x-auto max-h-[600px] overflow-y-auto custom-scrollbar">
                <table className="w-full text-left">
                  <thead className="text-[10px] uppercase text-slate-500 tracking-wider font-bold bg-black/20 sticky top-0 z-10">
                    <tr>
                      <th className="px-6 py-4 w-10">
                        <button 
                          onClick={toggleAllSelection}
                          className={`w-4 h-4 rounded border transition-all flex items-center justify-center ${selectedTxIds.size === processedTransactions.length && processedTransactions.length > 0 ? 'bg-emerald-500 border-emerald-500 text-black' : 'bg-white/5 border-white/10 hover:border-white/30'}`}
                        >
                          {selectedTxIds.size === processedTransactions.length && processedTransactions.length > 0 && <Check className="w-3 h-3" />}
                        </button>
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-white/5 transition-colors group/head" onClick={() => handleSort('location')}>
                        <div className="flex items-center gap-2">Subject / Entity <SortIndicator active={sortConfig.key === 'location'} direction={sortConfig.direction} /></div>
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-white/5 transition-colors group/head" onClick={() => handleSort('amount')}>
                        <div className="flex items-center gap-2">Financials <SortIndicator active={sortConfig.key === 'amount'} direction={sortConfig.direction} /></div>
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-white/5 transition-colors group/head" onClick={() => handleSort('score')}>
                        <div className="flex items-center gap-2">Risk Vector <SortIndicator active={sortConfig.key === 'score'} direction={sortConfig.direction} /></div>
                      </th>
                      <th className="px-6 py-4 cursor-pointer hover:bg-white/5 transition-colors group/head" onClick={() => handleSort('timestamp')}>
                        <div className="flex items-center gap-2">Temporal <SortIndicator active={sortConfig.key === 'timestamp'} direction={sortConfig.direction} /></div>
                      </th>
                      <th className="px-6 py-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {processedTransactions.length > 0 ? processedTransactions.map(tx => {
                      const severity = getScoreSeverity(tx.score);
                      const isNewAlert = newAlertIds.has(tx.id);
                      const isCritical = tx.status === TransactionStatus.BLOCKED || severity === 'Critical';
                      const isHigh = severity === 'High';
                      const isMedium = severity === 'Medium';

                      let rowHighlightClass = 'border-transparent';
                      if (isNewAlert) {
                        rowHighlightClass = 'border-rose-500 bg-rose-500/[0.08] animate-pulse duration-1000';
                      } else if (isCritical) {
                        rowHighlightClass = 'border-rose-600 bg-rose-600/[0.04]';
                      } else if (isHigh) {
                        rowHighlightClass = 'border-rose-500/40 bg-rose-500/[0.02]';
                      } else if (isMedium) {
                        rowHighlightClass = 'border-amber-400/20 bg-amber-400/[0.01]';
                      }

                      return (
                        <tr 
                          key={tx.id} 
                          className={`group hover:bg-white/[0.02] transition-all cursor-pointer border-l-4 ${rowHighlightClass} ${selectedTxIds.has(tx.id) ? 'bg-emerald-500/[0.03]' : ''}`} 
                          onClick={() => handleAnalyze(tx)}
                        >
                          <td className="px-6 py-4" onClick={(e) => e.stopPropagation()}>
                            <button 
                              onClick={(e) => toggleTxSelection(tx.id, e)}
                              className={`w-4 h-4 rounded border transition-all flex items-center justify-center ${selectedTxIds.has(tx.id) ? 'bg-emerald-500 border-emerald-500 text-black' : 'bg-white/5 border-white/10 hover:border-white/30'}`}
                            >
                              {selectedTxIds.has(tx.id) && <Check className="w-3 h-3" />}
                            </button>
                          </td>
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className={`p-2.5 rounded-xl ${getSeverityStyle(getStatusSeverity(tx.status)).bg} border border-white/5 group-hover:scale-110 transition-transform`}>{React.createElement(getTypeIcon(tx), { className: `w-4 h-4 ${getSeverityStyle(getStatusSeverity(tx.status)).color}` })}</div>
                              <div>
                                <div className="text-sm font-bold text-white flex items-center gap-2">
                                  {tx.merchant}
                                  {tx.status === TransactionStatus.BLOCKED && <ShieldAlert className="w-3 h-3 text-rose-600 animate-bounce" />}
                                  {severity === 'Critical' && tx.status !== TransactionStatus.BLOCKED && <AlertTriangle className="w-3 h-3 text-rose-500" />}
                                  {isHigh && <div className="w-1.5 h-1.5 rounded-full bg-rose-500/60 shadow-[0_0_8px_rgba(244,63,94,0.4)]" />}
                                  {tx.isSkimmingRisk && <div className="px-1.5 py-0.5 rounded bg-purple-500/10 border border-purple-500/20 text-[8px] font-black text-purple-400 uppercase tracking-tighter">Skimming Risk</div>}
                                  {tx.isPinCompromised && <div className="px-1.5 py-0.5 rounded bg-orange-500/10 border border-orange-500/20 text-[8px] font-black text-orange-400 uppercase tracking-tighter">PIN Compromise</div>}
                                  {tx.isAfterHours && <div className="px-1.5 py-0.5 rounded bg-slate-500/10 border border-slate-500/20 text-[8px] font-black text-slate-400 uppercase tracking-tighter">After-Hours</div>}
                                  {tx.isNetworkAlerted && <div className="px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/20 text-[8px] font-black text-rose-400 uppercase tracking-tighter animate-pulse">Network Alerted</div>}
                                </div>
                                <div className="text-[10px] text-slate-500 uppercase tracking-tighter flex items-center gap-1">
                                  {tx.userId} <span className="opacity-30">•</span> {tx.activityType} <span className="opacity-30">•</span> {tx.id} <span className="opacity-30">•</span> {tx.location} <span className="opacity-30">•</span> <span className={tx.accountAgeDays < 30 ? 'text-rose-400' : tx.accountAgeDays < 90 ? 'text-amber-400' : ''}>{tx.accountAgeDays}d Age</span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            {tx.activityType === 'transaction' ? (
                              <>
                                <div className="text-sm font-bold text-white">${tx.amount.toLocaleString()}</div>
                                <div className="text-[10px] text-slate-500 font-mono opacity-50">{tx.card}</div>
                              </>
                            ) : (
                              <>
                                <div className="text-sm font-bold text-blue-400">AUTH</div>
                                <div className="text-[10px] text-slate-500 font-mono opacity-50 flex items-center gap-1.5">
                                  {tx.ipAddress}
                                  <span className="text-[8px] text-emerald-500/60 font-black">±{tx.geoAccuracy}km</span>
                                </div>
                              </>
                            )}
                          </td>
                          <td className="px-6 py-4 min-w-[140px]">
                             <div className="flex flex-col gap-1.5">
                                <div className="h-2 w-full bg-white/5 rounded-full overflow-hidden relative border border-white/5">
                                  <div className={`h-full absolute left-0 top-0 transition-all duration-700 ${getSeverityStyle(getScoreSeverity(tx.score)).bar} ${getSeverityStyle(getScoreSeverity(tx.score)).shadow}`} style={{ width: `${tx.score}%` }} />
                                </div>
                                <div className={`text-[9px] font-black uppercase flex justify-between ${getSeverityStyle(getScoreSeverity(tx.score)).color}`}>
                                  <span>Threat Index</span>
                                  <span>{tx.score}%</span>
                                </div>
                             </div>
                          </td>
                          <td className="px-6 py-4">
                             <div className="text-xs font-bold text-slate-300">{new Date(tx.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                             <div className="text-[9px] uppercase font-bold text-slate-600 tracking-wider">{new Date(tx.timestamp).toLocaleDateString()}</div>
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              <button 
                                onClick={(e) => {
                                  e.stopPropagation();
                                  exportTransactionsToCSV([tx], `define_aplus_tx_${tx.id}.csv`);
                                  addLog(`Exported transaction ${tx.id} to CSV.`);
                                }}
                                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-blue-500/10 hover:bg-blue-500 text-blue-400 hover:text-white border border-blue-500/20 transition-all active:scale-90 text-[9px] font-black uppercase tracking-widest"
                                title="Export to CSV"
                              >
                                <Download className="w-3.5 h-3.5" />
                                Export
                              </button>
                              <button className="p-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500 hover:text-black transition-all active:scale-90"><BrainCircuit className="w-4 h-4" /></button>
                            </div>
                          </td>
                        </tr>
                      );
                    }) : (
                      <tr><td colSpan={5} className="py-20 text-center"><div className="flex flex-col items-center justify-center text-slate-600 gap-4"><SearchIcon className="w-12 h-12 opacity-10" /><div className="text-xs font-black uppercase tracking-widest">No matching results</div></div></td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>

          <div className="col-span-12 xl:col-span-4">
            <div className="sticky top-24 space-y-6">
              <section className={`bg-black/40 backdrop-blur-md border border-white/10 rounded-[2.5rem] overflow-hidden shadow-2xl transition-all duration-500 ${selectedTx ? 'opacity-100 scale-100' : 'opacity-40 scale-[0.98] blur-sm grayscale pointer-events-none'}`}>
                <div className="flex border-b border-white/10 bg-white/5 overflow-x-auto no-scrollbar">
                  <button onClick={() => setDetailTab('OVERVIEW')} className={`flex-1 min-w-[100px] py-4 text-[10px] font-black uppercase tracking-widest transition-colors ${detailTab === 'OVERVIEW' ? 'text-emerald-500 bg-emerald-500/5' : 'text-slate-500 hover:text-white'}`}>Forensics</button>
                  <button onClick={() => setDetailTab('INTELLIGENCE')} className={`flex-1 min-w-[100px] py-4 text-[10px] font-black uppercase tracking-widest transition-colors ${detailTab === 'INTELLIGENCE' ? 'text-blue-500 bg-blue-500/5' : 'text-slate-500 hover:text-white'}`}>Intelligence</button>
                  <button onClick={() => setDetailTab('INVESTIGATE')} className={`flex-1 min-w-[100px] py-4 text-[10px] font-black uppercase tracking-widest transition-colors ${detailTab === 'INVESTIGATE' ? 'text-purple-500 bg-purple-500/5' : 'text-slate-500 hover:text-white'}`}>Investigate</button>
                  <button onClick={() => setDetailTab('AUTOMATION')} className={`flex-1 min-w-[100px] py-4 text-[10px] font-black uppercase tracking-widest transition-colors ${detailTab === 'AUTOMATION' ? 'text-emerald-400 bg-emerald-400/5' : 'text-slate-500 hover:text-white'}`}>Automation</button>
                </div>

                <div className="p-6 min-h-[450px] flex flex-col">
                  {isAnalyzing ? (
                    <div className="flex flex-col items-center justify-center py-20 text-emerald-500 gap-4"><RefreshCcw className="w-10 h-10 animate-spin" /><span className="text-[10px] font-black uppercase tracking-tighter">Analyzing Activity Trace...</span></div>
                  ) : selectedTx ? (
                    <>
                      {detailTab === 'OVERVIEW' && (
                        <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                          <div className="p-5 rounded-2xl bg-white/5 border border-white/10 shadow-inner">
                            <div className="flex justify-between items-end mb-3">
                              <h3 className="text-[10px] font-black uppercase text-slate-500 tracking-widest">Risk Score</h3>
                              <div className="flex items-baseline gap-1"><span className={`text-xl font-black ${getSeverityStyle(getScoreSeverity(selectedTx.score)).color}`}>{selectedTx.score}</span><span className="text-[10px] font-bold text-slate-500">%</span></div>
                            </div>
                            <div className="h-3 w-full bg-black/40 rounded-full overflow-hidden border border-white/5 mb-2 p-[1px]">
                              <div className={`h-full rounded-full transition-all duration-1000 ease-out ${getSeverityStyle(getScoreSeverity(selectedTx.score)).bar} ${getSeverityStyle(getScoreSeverity(selectedTx.score)).shadow}`} style={{ width: `${selectedTx.score}%` }} />
                            </div>
                            <div className="flex justify-between text-[8px] font-black uppercase text-slate-600"><span>Minimal</span><span>Elevated</span><span>Critical</span></div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <button 
                              onClick={() => {
                                exportTransactionsToCSV([selectedTx], `define_aplus_tx_${selectedTx.id}.csv`);
                                addLog(`Quick Export: Transaction ${selectedTx.id} saved to CSV.`);
                              }}
                              disabled={isExporting}
                              className="flex items-center justify-center gap-2 px-4 py-3 rounded-2xl bg-white/5 border border-white/10 text-slate-300 text-[9px] font-black uppercase tracking-widest hover:bg-white/10 transition-all active:scale-95 disabled:opacity-50"
                            >
                              {isExporting ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
                              Quick Export
                            </button>
                            <button 
                              onClick={() => toggleTxSelection(selectedTx.id)}
                              className={`flex items-center justify-center gap-2 px-4 py-3 rounded-2xl border text-[9px] font-black uppercase tracking-widest transition-all active:scale-95 ${selectedTxIds.has(selectedTx.id) ? 'bg-emerald-500 border-emerald-500 text-black' : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'}`}
                            >
                              {selectedTxIds.has(selectedTx.id) ? <Check className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5" />}
                              {selectedTxIds.has(selectedTx.id) ? 'Selected' : 'Select Case'}
                            </button>
                          </div>

                          <div className="p-5 rounded-2xl bg-white/5 border border-white/10">
                            <h3 className="text-[10px] font-black uppercase text-slate-500 tracking-widest mb-4">Case Classification</h3>
                            <div className="relative group/dropdown">
                              <select 
                                value={selectedTx.annotation || ''} 
                                onChange={(e) => handleUpdateAnnotation(selectedTx.id, e.target.value)}
                                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-xs text-white outline-none focus:border-emerald-500/50 appearance-none cursor-pointer font-bold"
                              >
                                <option value="" disabled>Select Classification...</option>
                                {Object.entries(classificationStyles).filter(([k]) => k !== 'fallback').map(([key, style]) => (
                                  <option key={key} value={style.label}>{style.label}</option>
                                ))}
                              </select>
                              <ChevronDown className="w-4 h-4 absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none group-focus-within/dropdown:text-emerald-500 transition-colors" />
                            </div>
                            {selectedTx.annotation && (
                              <div className={`mt-3 flex items-center gap-2 px-3 py-2 rounded-lg border ${getClassificationStyle(selectedTx.annotation).bg} ${getClassificationStyle(selectedTx.annotation).border}`}>
                                {React.createElement(getClassificationStyle(selectedTx.annotation).icon, { className: `w-3.5 h-3.5 ${getClassificationStyle(selectedTx.annotation).color}` })}
                                <span className={`text-[10px] font-black uppercase tracking-widest ${getClassificationStyle(selectedTx.annotation).color}`}>{selectedTx.annotation}</span>
                              </div>
                            )}
                          </div>

                          <ForensicAnnotationPanel 
                            transactionId={selectedTx.id}
                            initialNotes={selectedTx.annotationNotes || ''}
                            onSave={(notes) => handleUpdateAnnotationNotes(selectedTx.id, notes)}
                          />

                          <div className="grid grid-cols-2 gap-3">
                            <div className="p-3 rounded-xl bg-white/5 border border-white/5">
                               <div className="text-[8px] font-black text-slate-500 uppercase mb-1">IP Address</div>
                               <div className="text-xs font-mono text-white flex items-center justify-between">
                                 {selectedTx.ipAddress}
                                 <span className="text-[9px] text-emerald-500 font-bold">±{selectedTx.geoAccuracy}km</span>
                               </div>
                            </div>
                            <div className="p-3 rounded-xl bg-white/5 border border-white/5">
                               <div className="text-[8px] font-black text-slate-500 uppercase mb-1">Subject ID</div>
                               <div className="text-xs font-bold text-white">{selectedTx.userId}</div>
                            </div>
                            <div className="col-span-2 p-3 rounded-xl bg-white/5 border border-white/5 flex items-center gap-3">
                               <div className="p-2 rounded-lg bg-black/20">{React.createElement(getDeviceIcon(selectedTx.device), { className: "w-4 h-4 text-slate-400" })}</div>
                               <div>
                                 <div className="text-[8px] font-black text-slate-500 uppercase">Hardware Fingerprint</div>
                                 <div className="text-xs font-bold text-white">{selectedTx.device} <span className="text-slate-500 font-normal">({selectedTx.os})</span></div>
                               </div>
                            </div>
                          </div>

                          {selectedTx.biometrics && (
                            <div className="space-y-3">
                              <h3 className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-1">Behavioral Biometrics</h3>
                              <div className="grid grid-cols-3 gap-2">
                                <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 flex flex-col items-center justify-center gap-1">
                                  <div className="text-[8px] font-black text-slate-500 uppercase">Typing</div>
                                  <div className="text-xs font-bold text-white">{selectedTx.biometrics.typingSpeed} <span className="text-[8px] text-slate-500">CPM</span></div>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 flex flex-col items-center justify-center gap-1">
                                  <div className="text-[8px] font-black text-slate-500 uppercase">Jitter</div>
                                  <div className="text-xs font-bold text-white">{(selectedTx.biometrics.mouseJitter * 100).toFixed(0)}%</div>
                                </div>
                                <div className="p-2.5 rounded-xl bg-white/5 border border-white/5 flex flex-col items-center justify-center gap-1">
                                  <div className="text-[8px] font-black text-slate-500 uppercase">Session</div>
                                  <div className="text-xs font-bold text-white">{Math.floor(selectedTx.biometrics.sessionDuration / 60)}m</div>
                                </div>
                              </div>
                            </div>
                          )}

                          {(selectedTx.type === 'ACH' || selectedTx.type === 'Wire Transfer') && (
                            <div className="space-y-3">
                              <h3 className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-1">Bank Rail Analysis</h3>
                              <div className="p-4 rounded-2xl bg-blue-500/5 border border-blue-500/10 space-y-3">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Globe className="w-3.5 h-3.5 text-blue-400" />
                                    <span className="text-[10px] font-bold text-slate-300 uppercase">Network Protocol</span>
                                  </div>
                                  <span className="text-[10px] font-mono text-blue-400 font-black">{selectedTx.type === 'ACH' ? 'NACHA-SEC' : 'SWIFT/ISO20022'}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <ShieldAlert className="w-3.5 h-3.5 text-blue-400" />
                                    <span className="text-[10px] font-bold text-slate-300 uppercase">Settlement Risk</span>
                                  </div>
                                  <span className={`text-[10px] font-black uppercase ${selectedTx.score > 60 ? 'text-rose-500' : 'text-emerald-500'}`}>
                                    {selectedTx.score > 60 ? 'High (T+0)' : 'Standard'}
                                  </span>
                                </div>
                                <div className="pt-2 border-t border-white/5 flex items-center justify-between">
                                  <div>
                                    <div className="text-[8px] font-black text-slate-500 uppercase mb-1">Trace ID</div>
                                    <div className="text-[10px] font-mono text-slate-400 break-all">{selectedTx.id.replace('TXN-', 'TRACE-')}</div>
                                  </div>
                                  {selectedTx.cmekKeyId && (
                                    <div className="text-right">
                                      <div className="text-[8px] font-black text-emerald-500 uppercase mb-1 flex items-center gap-1 justify-end"><KeyRound className="w-2.5 h-2.5" /> CMEK Protected</div>
                                      <div className="text-[9px] font-mono text-slate-500">{selectedTx.cmekKeyId}</div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            </div>
                          )}

                          {selectedTx.type === 'ATM Withdrawal' && selectedTx.atmData && (
                            <div className="space-y-3">
                              <h3 className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-1">ATM Skimming/Shimming Analysis</h3>
                              <div className="p-4 rounded-2xl bg-purple-500/5 border border-purple-500/10 space-y-3">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <Target className="w-3.5 h-3.5 text-purple-400" />
                                    <span className="text-[10px] font-bold text-slate-300 uppercase">ATM Location ID</span>
                                  </div>
                                  <span className="text-[10px] font-mono text-purple-400 font-black">{selectedTx.atmData.atmLocationId}</span>
                                </div>

                                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/5">
                                  <div>
                                    <div className="text-[8px] font-black text-slate-500 uppercase">Insertion Timing</div>
                                    <div className={`text-xs font-bold ${selectedTx.atmData.insertionTiming < 400 || selectedTx.atmData.insertionTiming > 1400 ? 'text-rose-400' : 'text-white'}`}>
                                      {selectedTx.atmData.insertionTiming}ms
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-[8px] font-black text-slate-500 uppercase">Retries</div>
                                    <div className={`text-xs font-bold ${selectedTx.atmData.insertionRetries > 0 ? 'text-rose-400' : 'text-slate-400'}`}>
                                      {selectedTx.atmData.insertionRetries}
                                    </div>
                                  </div>
                                </div>

                                <div className="grid grid-cols-2 gap-3 pt-2 border-t border-white/5">
                                  <div>
                                    <div className="text-[8px] font-black text-slate-500 uppercase">PIN Attempts</div>
                                    <div className={`text-xs font-bold ${selectedTx.atmData.pinAttempts > 2 ? 'text-rose-400' : 'text-white'}`}>
                                      {selectedTx.atmData.pinAttempts}
                                    </div>
                                  </div>
                                  <div>
                                    <div className="text-[8px] font-black text-slate-500 uppercase">Access Window</div>
                                    <div className={`text-xs font-bold ${selectedTx.isAfterHours ? 'text-amber-400' : 'text-emerald-400'}`}>
                                      {selectedTx.isAfterHours ? 'After-Hours' : 'Standard'}
                                    </div>
                                  </div>
                                </div>

                                <div className="space-y-2 pt-2 border-t border-white/5">
                                  <div className="text-[8px] font-black text-slate-500 uppercase">Physical & Logic Anomalies</div>
                                  <div className="flex flex-wrap gap-2">
                                    {selectedTx.isNetworkAlerted && (
                                      <span className="px-2 py-0.5 rounded bg-rose-500/20 text-[8px] font-black text-rose-400 uppercase animate-pulse">Network Ops Alerted</span>
                                    )}
                                    {selectedTx.atmData.isShimmingDetected && (
                                      <span className="px-2 py-0.5 rounded bg-rose-500/20 text-[8px] font-black text-rose-400 uppercase">Shimmer Detected</span>
                                    )}
                                    {selectedTx.atmData.pinAttempts > 2 && (
                                      <span className="px-2 py-0.5 rounded bg-rose-500/20 text-[8px] font-black text-rose-400 uppercase">PIN Brute-Force</span>
                                    )}
                                    {selectedTx.isAfterHours && (
                                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-[8px] font-black text-amber-400 uppercase">After-Hours Access</span>
                                    )}
                                    {selectedTx.atmData.insertionTiming < 400 && (
                                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-[8px] font-black text-amber-400 uppercase">Ultra-Fast Insertion</span>
                                    )}
                                    {selectedTx.atmData.insertionTiming > 1400 && (
                                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-[8px] font-black text-amber-400 uppercase">Sluggish Insertion</span>
                                    )}
                                    {selectedTx.atmData.rapidSuccessionCount > 0 && (
                                      <span className="px-2 py-0.5 rounded bg-rose-500/20 text-[8px] font-black text-rose-400 uppercase">Rapid ATM Succession</span>
                                    )}
                                    {!selectedTx.isSkimmingRisk && (
                                      <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-[8px] font-black text-emerald-400 uppercase">Standard Insertion</span>
                                    )}
                                  </div>
                                </div>

                                {selectedTx.atmData.rapidSuccessionCount > 0 && (
                                  <div className="pt-2 border-t border-white/5">
                                    <div className="text-[8px] font-black text-slate-500 uppercase mb-1">Harvesting Intelligence</div>
                                    <p className="text-[10px] text-slate-400 leading-relaxed italic">
                                      Card used at {selectedTx.atmData.rapidSuccessionCount + 1} distinct ATM terminals within 60 minutes. Pattern matches automated cash-out of harvested magnetic stripe data.
                                    </p>
                                  </div>
                                )}
                              </div>
                            </div>
                          )}

                          {selectedTx.reasons && selectedTx.reasons.length > 0 && (
                            <div className="space-y-2">
                              <h3 className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-1">System Risk Factors</h3>
                              <div className="flex flex-wrap gap-2">
                                {selectedTx.reasons.map((reason, i) => (
                                  <div key={i} className="px-3 py-1.5 rounded-lg bg-rose-500/10 border border-rose-500/20 text-[10px] text-rose-400 font-bold flex items-center gap-2">
                                    <AlertTriangle className="w-3 h-3" />
                                    {reason}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}

                          {analysis && (
                            <>
                              <div className={`p-4 rounded-2xl border ${getClassificationStyle(analysis.classification).border} ${getClassificationStyle(analysis.classification).bg}`}>
                                <div className="flex items-center justify-between mb-2">
                                  <div className="flex items-center gap-2">
                                    {analysis.classification && React.createElement(getClassificationStyle(analysis.classification).icon, { className: `w-3.5 h-3.5 ${getClassificationStyle(analysis.classification).color}` })}
                                    <span className={`text-[10px] font-black uppercase tracking-widest ${getClassificationStyle(analysis.classification).color}`}>{getClassificationStyle(analysis.classification).label}</span>
                                  </div>
                                  <div className="text-[10px] font-bold text-white bg-black/40 px-2 py-0.5 rounded border border-white/10">AI Conf: {(analysis.confidence * 100).toFixed(0)}%</div>
                                </div>
                                <p className="text-xs text-slate-300 italic leading-relaxed">"{analysis.forensicSummary}"</p>
                              </div>
                              <div className="space-y-3">
                                <h3 className="text-[9px] font-black uppercase text-slate-500 tracking-[0.2em] ml-1">Behavioral Markers</h3>
                                {analysis.keyRiskFactors?.map((rf, i) => (
                                  <div key={i} className={`flex items-center justify-between p-3 rounded-xl bg-white/5 border border-white/5 group/rf`}>
                                    <div className="flex items-center gap-3">
                                      <div className={`p-1.5 rounded-lg bg-black/20 ${getSeverityStyle(rf.severity).color}`}>
                                        {React.createElement(getRiskFactorIcon(rf.factor), { className: "w-3.5 h-3.5" })}
                                      </div>
                                      <span className="text-xs font-medium text-slate-300">{rf.factor}</span>
                                    </div>
                                    <span className={`text-[8px] font-black px-2 py-0.5 rounded-full uppercase tracking-tighter ${getSeverityStyle(rf.severity).bg} ${getSeverityStyle(rf.severity).color}`}>{rf.severity}</span>
                                  </div>
                                ))}
                              </div>
                            </>
                          )}
                        </div>
                      )}
                      {detailTab === 'INTELLIGENCE' && (
                        <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                          <div className="bg-blue-500/10 border border-blue-500/20 p-4 rounded-xl">
                            <h4 className="text-[10px] font-black text-blue-400 uppercase tracking-widest flex items-center gap-2 mb-2"><Globe className="w-3.5 h-3.5" /> Entity Intelligence</h4>
                            <p className="text-xs text-blue-100 mb-4 leading-relaxed">Analyze history and reputation of {selectedTx.activityType === 'login' ? 'Auth Node' : 'Merchant Entity'}.</p>
                            <button disabled={isFetchingIntel} onClick={handleFetchMerchantIntel} className="w-full py-2.5 bg-blue-500 hover:bg-blue-400 text-black font-black uppercase text-[10px] rounded-lg transition-all flex items-center justify-center gap-2">{isFetchingIntel ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <SearchIcon className="w-3.5 h-3.5" />} Scan Reputation</button>
                          </div>
                          {merchantIntel && (
                            <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-4 max-h-[250px] overflow-y-auto custom-scrollbar">
                              <p className="text-xs text-slate-300 leading-relaxed font-medium">"{merchantIntel.summary}"</p>
                              {merchantIntel.sources?.length > 0 && (
                                <div className="pt-3 border-t border-white/5">
                                  <h5 className="text-[9px] font-black uppercase text-slate-500 mb-2">Sources</h5>
                                  <div className="space-y-1">
                                    {merchantIntel.sources.slice(0, 5).map((s: any, idx: number) => (
                                      <a key={idx} href={s.web?.uri} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 text-[10px] text-blue-400 truncate hover:text-blue-300 transition-colors">
                                        <ExternalLink className="w-3 h-3 shrink-0" /> 
                                        <span className="truncate">{s.web?.title || `Report Source ${idx + 1}`}</span>
                                      </a>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                      {detailTab === 'INVESTIGATE' && (
                        <div className="flex-grow flex flex-col h-[400px] animate-in slide-in-from-right-4 duration-300">
                          <div className="flex-grow overflow-y-auto custom-scrollbar space-y-4 mb-4 pr-2" ref={chatScrollRef}>
                            <div className="bg-purple-500/10 border border-purple-500/20 p-3 rounded-xl"><p className="text-[10px] text-purple-400 uppercase font-black mb-1">AI Assistant</p><p className="text-xs text-slate-300">I am monitoring activity {selectedTx.id}. Ask me about auth patterns, device consistency, or behavioral drift.</p></div>
                            {chatHistory.map((msg, i) => (
                              <div key={i} className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>
                                <p className={`text-[8px] font-black uppercase mb-1 ${msg.role === 'user' ? 'text-blue-400' : 'text-emerald-400'}`}>{msg.role === 'user' ? currentAnalyst?.name : 'AI Analysis'}</p>
                                <div className={`p-3 rounded-2xl text-xs max-w-[90%] ${msg.role === 'user' ? 'bg-blue-500/10 border border-blue-500/20 text-white' : 'bg-emerald-500/5 border border-emerald-500/20 text-slate-300'}`}>{msg.parts[0]?.text}</div>
                              </div>
                            ))}
                            {isChatting && <div className="flex items-center gap-2 text-[10px] text-emerald-500 animate-pulse"><RefreshCcw className="w-3 h-3 animate-spin" /> Reasoning...</div>}
                          </div>
                          <form onSubmit={handleChat} className="flex gap-2">
                            <input type="text" value={chatMessage} onChange={e => setChatMessage(e.target.value)} placeholder="Ask AI Investigator..." className="flex-grow bg-black/40 border border-white/10 rounded-xl px-4 py-2 text-xs text-white outline-none focus:border-purple-500/50" />
                            <button type="submit" className="p-2.5 bg-purple-600 hover:bg-purple-500 text-white rounded-xl transition-all"><Send className="w-4 h-4" /></button>
                          </form>
                        </div>
                      )}
                      {detailTab === 'AUTOMATION' && (
                        <div className="space-y-6 animate-in slide-in-from-right-4 duration-300">
                          <div className="bg-emerald-500/10 border border-emerald-500/20 p-4 rounded-xl">
                            <h4 className="text-[10px] font-black text-emerald-400 uppercase tracking-widest flex items-center gap-2 mb-2"><Cpu className="w-3.5 h-3.5" /> n8n Workflow Engine</h4>
                            <p className="text-xs text-emerald-100 mb-4 leading-relaxed">Trigger automated response workflows, notify stakeholders, or initiate secondary verification via n8n.</p>
                            <button 
                              disabled={isAutomating || !currentAnalyst || currentAnalyst.role === 'auditor'} 
                              onClick={handleTriggerAutomation} 
                              className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-black font-black uppercase text-[10px] rounded-lg transition-all flex items-center justify-center gap-2"
                            >
                              {isAutomating ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />} 
                              Trigger Workflow
                            </button>
                          </div>
                          
                          {automationResult && (
                            <div className={`p-4 rounded-xl border ${automationResult.success ? 'bg-emerald-500/5 border-emerald-500/20 text-emerald-400' : 'bg-rose-500/5 border-rose-500/20 text-rose-400'} space-y-2`}>
                              <div className="flex items-center gap-2">
                                {automationResult.success ? <CheckCircle2 className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                                <span className="text-[10px] font-black uppercase tracking-widest">{automationResult.success ? 'Success' : 'Failed'}</span>
                              </div>
                              <p className="text-xs leading-relaxed opacity-80">{automationResult.message}</p>
                            </div>
                          )}

                          <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
                            <h5 className="text-[9px] font-black uppercase text-slate-500">Automation History</h5>
                            <div className="space-y-2">
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="text-slate-400">Status Sync</span>
                                <span className="text-emerald-500 font-bold">ACTIVE</span>
                              </div>
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="text-slate-400">Slack Notification</span>
                                <span className="text-slate-500">PENDING</span>
                              </div>
                              <div className="flex items-center justify-between text-[10px]">
                                <span className="text-slate-400">Email Dispatch</span>
                                <span className="text-slate-500">PENDING</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/10 mt-4">
                        <button 
                          disabled={currentAnalyst.role === 'auditor'}
                          onClick={async () => {
                            addLog(`MANUAL OVERRIDE: APPROVED ${selectedTx.id}`);
                            await triggerN8nWorkflow(selectedTx, 'APPROVE', currentAnalyst.name);
                            setSelectedTx(null);
                          }} 
                          className="flex items-center justify-center gap-2 py-3 bg-emerald-500 text-black font-black uppercase text-[10px] rounded-xl active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <Check className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button 
                          disabled={currentAnalyst.role === 'auditor'}
                          onClick={async () => {
                            addLog(`INTERDICTION: BLOCKED ${selectedTx.id}`);
                            await triggerN8nWorkflow(selectedTx, 'BLOCK', currentAnalyst.name);
                            setSelectedTx(null);
                          }} 
                          className="flex items-center justify-center gap-2 py-3 bg-rose-600 text-white font-black uppercase text-[10px] rounded-xl active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
                        >
                          <ShieldBan className="w-3.5 h-3.5" /> Block
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex flex-col items-center justify-center h-full text-slate-600 py-20"><Fingerprint className="w-12 h-12 mb-4 opacity-20" /><p className="text-xs uppercase font-bold tracking-widest text-slate-700">Select activity for forensic deep-dive</p></div>
                  )}
                </div>
              </section>

              <div className="bg-black border border-white/10 rounded-3xl overflow-hidden shadow-xl">
                 <div className="px-4 py-2 border-b border-white/10 bg-white/5 text-slate-500 flex items-center justify-between">
                    <div className="flex items-center gap-2"><Terminal className="w-3.5 h-3.5" /><span className="text-[9px] font-black uppercase tracking-widest">Security Terminal</span></div>
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse shadow-[0_0_8px_rgba(16,185,129,0.5)]"></div>
                 </div>
                 <div className="p-4 h-[120px] overflow-y-auto custom-scrollbar font-mono text-[10px] bg-black/40">
                    <div className="text-emerald-500 opacity-60 mb-2 italic">"{securityTip}"</div>
                    {terminalLogs.map((log, i) => <div key={i} className="text-slate-500 mb-1 animate-in fade-in slide-in-from-left-2">&gt; {log}</div>)}
                 </div>
              </div>
            </div>
          </div>
        </main>
      ) : currentView === 'ANALYST_DASHBOARD' ? (
        <AnalystDashboardPage 
          currentAnalyst={currentAnalyst} 
          stats={stats} 
          transactions={transactions} 
          onAnalyze={handleAnalyze} 
          hideClosed={hideClosed} 
          onToggleHideClosed={() => setHideClosed(!hideClosed)}
        />
      ) : currentView === 'REPORTING' ? (
        <ReportingPage 
          transactions={transactions} 
          stats={stats} 
          hideClosed={hideClosed} 
          onToggleHideClosed={() => setHideClosed(!hideClosed)}
        />
      ) : currentView === 'ANNOTATIONS' ? (
        <AnnotationRepository 
          transactions={transactions} 
          isExporting={isExporting}
          onExport={exportTransactionsToCSV}
          onViewDetails={(tx) => {
            setSelectedTx(tx);
            setCurrentView('FORENSICS');
          }}
          hideClosed={hideClosed}
          onToggleHideClosed={() => setHideClosed(!hideClosed)}
        />
      ) : currentView === 'CASES' && currentAnalyst ? (
        <CaseManagementPage 
          cases={cases} 
          transactions={transactions} 
          currentAnalyst={currentAnalyst}
          groups={groups}
          onClaim={handleClaimCase}
          onResolve={handleResolveCase}
          onViewDetails={(tx) => {
            setSelectedTx(tx);
            setCurrentView('FORENSICS');
          }}
        />
      ) : currentView === 'COMPLIANCE' ? (
        <ComplianceDashboard 
          complianceData={complianceData} 
          dsrRequests={dsrRequests} 
          onProcessDSR={handleProcessDSR} 
        />
      ) : currentView === 'SETTINGS' && (currentAnalyst.role === 'administrator' || currentAnalyst.role === 'auditor') ? (
        <main className="max-w-[1600px] mx-auto p-6 animate-in fade-in duration-500">
          <div className="bg-white/5 border border-white/10 rounded-3xl p-12 text-center">
            <Settings className="w-16 h-16 text-emerald-500 mx-auto mb-6 opacity-20" />
            <h2 className="text-3xl font-black text-white uppercase tracking-tight mb-2">System Configuration</h2>
            <p className="text-xs text-slate-500 uppercase font-bold tracking-widest mb-12">Administrative Control Panel</p>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-4xl mx-auto text-left">
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <h3 className="text-sm font-black text-white uppercase mb-4 flex items-center gap-2"><Users className="w-4 h-4 text-blue-400" /> User Management</h3>
                <p className="text-xs text-slate-500 mb-6">Configure authorized operators and clearance levels.</p>
                <button onClick={() => setShowUserManagement(true)} className="w-full py-2 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all">Manage Users</button>
              </div>
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <h3 className="text-sm font-black text-white uppercase mb-4 flex items-center gap-2"><Share2 className="w-4 h-4 text-purple-400" /> Group Access</h3>
                <p className="text-xs text-slate-500 mb-6">Manage collaborative units and shared case permissions.</p>
                <button onClick={() => setShowGroupManagement(true)} className="w-full py-2 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all">Manage Groups</button>
              </div>
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <h3 className="text-sm font-black text-white uppercase mb-4 flex items-center gap-2"><Database className="w-4 h-4 text-emerald-400" /> Data Retention</h3>
                <p className="text-xs text-slate-500 mb-6">Set archival policies for forensic activity logs.</p>
                <button onClick={() => setShowDataRetention(true)} className="w-full py-2 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all">Configure Logs</button>
              </div>
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <h3 className="text-sm font-black text-white uppercase mb-4 flex items-center gap-2"><FileText className="w-4 h-4 text-orange-400" /> Data Ingestion</h3>
                <p className="text-xs text-slate-500 mb-6">Bulk import transaction evidence via CSV files.</p>
                <button onClick={() => setShowCSVUpload(true)} className="w-full py-2 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all">Upload CSV</button>
              </div>
              <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                <h3 className="text-sm font-black text-white uppercase mb-4 flex items-center gap-2"><Cpu className="w-4 h-4 text-purple-400" /> AI Parameters</h3>
                <p className="text-xs text-slate-500 mb-6">Adjust sensitivity thresholds for behavior modeling.</p>
                <button onClick={() => setShowAIParameters(true)} className="w-full py-2 bg-white/5 hover:bg-white/10 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all">Tune Model</button>
              </div>
            </div>

            <div className="mt-12 max-w-4xl mx-auto text-left">
              <div className="flex items-center justify-between mb-6">
                <div className="flex items-center gap-3">
                  <ShieldCheck className="w-5 h-5 text-emerald-500" />
                  <h3 className="text-lg font-black text-white uppercase tracking-tight">Layered Defense Strategy</h3>
                </div>
                <div className="flex items-center gap-4">
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${isIntegrityCheckRunning ? 'bg-blue-500 animate-pulse' : 'bg-emerald-500'}`} />
                    <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Integrity: {isIntegrityCheckRunning ? 'Scanning' : 'Verified'}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${modelHealth === 'Optimal' ? 'bg-emerald-500' : modelHealth === 'Degraded' ? 'bg-amber-500' : 'bg-rose-500 animate-pulse'}`} />
                    <span className="text-[8px] font-black text-slate-500 uppercase tracking-widest">Model: {modelHealth}</span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-12">
                <div className="space-y-4">
                  <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                    <h4 className="text-xs font-black text-white uppercase mb-2 flex items-center gap-2">
                      <Fingerprint className="w-3.5 h-3.5 text-blue-400" /> Data Integrity (SHA-256)
                    </h4>
                    <p className="text-[10px] text-slate-500 mb-4 uppercase font-bold tracking-tight">Cryptographic hashing ensures forensic evidence remains untampered.</p>
                    {integrityAlerts.length > 0 ? (
                      <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-500 text-[9px] font-black uppercase tracking-widest flex items-center gap-2">
                        <AlertTriangle className="w-4 h-4" /> {integrityAlerts.length} Integrity Violations Detected
                      </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-500 text-[9px] font-black uppercase tracking-widest flex items-center gap-2">
                        <CheckCircle2 className="w-4 h-4" /> All data blocks verified
                      </div>
                    )}
                  </div>

                  <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                    <h4 className="text-xs font-black text-white uppercase mb-2 flex items-center gap-2">
                      <BrainCircuit className="w-3.5 h-3.5 text-purple-400" /> Model Protection (Guardrails)
                    </h4>
                    <p className="text-[10px] text-slate-500 mb-4 uppercase font-bold tracking-tight">Active prompt sanitization and adversarial attack detection.</p>
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">Sanitization Engine</span>
                      <span className="text-[9px] font-black text-emerald-500 uppercase tracking-widest">Active</span>
                    </div>
                    <div className="w-full h-1 bg-white/5 rounded-full mt-2 overflow-hidden">
                      <div className="h-full bg-emerald-500 w-[100%]" />
                    </div>
                  </div>

                  <div className="p-6 rounded-2xl bg-white/5 border border-white/5">
                    <h4 className="text-xs font-black text-white uppercase mb-2 flex items-center gap-2">
                      <Lock className="w-3.5 h-3.5 text-amber-400" /> Access Control (RBAC)
                    </h4>
                    <p className="text-[10px] text-slate-500 mb-4 uppercase font-bold tracking-tight">Role-based authorization with session integrity verification.</p>
                    <div className="flex items-center justify-between text-[9px] font-black uppercase tracking-widest">
                      <span className="text-slate-400">Your Clearance</span>
                      <span className="text-amber-500">Level {currentAnalyst?.clearance}</span>
                    </div>
                  </div>

                  <CMEKManager config={cmekConfig} onRotate={handleRotateCMEK} />
                  <VPCManager perimeter={vpcPerimeter} onUpdate={handleUpdateVPCPerimeter} />
                  <IAMManager policies={iamPolicies} onUpdate={handleUpdateIAMPolicy} />
                </div>

                <SecurityLogViewer logs={securityLogs} />
              </div>

              <div className="flex items-center gap-3 mb-6">
                <Share2 className="w-5 h-5 text-emerald-500" />
                <h3 className="text-lg font-black text-white uppercase tracking-tight">Data Source Connectors</h3>
              </div>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {connectors.map((connector, i) => (
                  <div key={i} className="p-4 rounded-2xl bg-white/5 border border-white/5 hover:border-white/10 transition-all group">
                    <div className="flex items-center justify-between mb-3">
                      <div className={`p-2 rounded-xl bg-black/40 border border-white/5 ${connector.color}`}>
                        {React.createElement(getConnectorIcon(connector.icon), { className: "w-4 h-4" })}
                      </div>
                      <div className={`text-[8px] font-black uppercase px-2 py-0.5 rounded-full ${connector.status === 'Connected' ? 'bg-emerald-500/10 text-emerald-500' : connector.status === 'Standby' ? 'bg-amber-500/10 text-amber-500' : 'bg-slate-500/10 text-slate-500'}`}>
                        {connector.status}
                      </div>
                    </div>
                    <div className="text-xs font-black text-white uppercase tracking-widest mb-1">{connector.name}</div>
                    <div className="text-[9px] text-slate-500 font-bold uppercase tracking-tighter">{connector.version} // SEC_TUNNEL</div>
                    <button 
                      onClick={() => {
                        setSelectedConnector(connector);
                        setIsConfiguringConnector(true);
                      }}
                      className="mt-4 w-full py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-[8px] font-black uppercase tracking-widest opacity-0 group-hover:opacity-100 transition-all"
                    >
                      Configure
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </main>
      ) : (
        <main className="max-w-[1600px] mx-auto p-6 flex items-center justify-center min-h-[60vh]">
          <div className="text-center">
            <ShieldAlert className="w-16 h-16 text-rose-500 mx-auto mb-6 opacity-20" />
            <h2 className="text-2xl font-black text-white uppercase tracking-tight mb-2">Access Restricted</h2>
            <p className="text-xs text-slate-500 uppercase font-bold tracking-widest">Insufficient Clearance for Forensic Configuration</p>
            <button 
              onClick={() => setCurrentView('FORENSICS')}
              className="mt-8 px-6 py-3 bg-white/5 border border-white/10 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-400 hover:text-white transition-all"
            >
              Return to Forensics
            </button>
          </div>
        </main>
      )}

      {isConfiguringConnector && selectedConnector && (
        <ConnectorConfigModal 
          connector={selectedConnector} 
          onSave={handleUpdateConnector} 
          onClose={() => {
            setIsConfiguringConnector(false);
            setSelectedConnector(null);
          }} 
        />
      )}

      {showUserManagement && (
        <UserManagementModal 
          operators={AUTHORIZED_OPERATORS} 
          onClose={() => setShowUserManagement(false)} 
        />
      )}

      {showGroupManagement && (
        <GroupManagementModal 
          groups={groups} 
          operators={AUTHORIZED_OPERATORS} 
          onUpdate={(updated) => {
            setGroups(updated);
            addSecurityLog('GROUP_POLICY_UPDATE', 'WARNING', `Group access policies synchronized by ${currentAnalyst?.id}`);
          }}
          onClose={() => setShowGroupManagement(false)} 
        />
      )}

      {showCSVUpload && (
        <CSVUploadModal 
          onUpload={handleCSVUpload}
          onClose={() => setShowCSVUpload(false)}
          onNavigateToDashboard={() => {
            setCurrentView('ANALYST_DASHBOARD');
            setShowCSVUpload(false);
          }}
        />
      )}

      {showDataRetention && (
        <DataRetentionModal 
          currentDays={retentionDays} 
          onSave={handleSaveRetention} 
          onClose={() => setShowDataRetention(false)} 
        />
      )}

      {showAIParameters && (
        <AIParametersModal 
          currentSensitivity={aiSensitivity} 
          currentAuto={autoInterdiction} 
          onSave={handleSaveAIParams} 
          onClose={() => setShowAIParameters(false)} 
        />
      )}

      <footer className="mt-12 border-t border-white/5 p-8 bg-black/20 text-center">
        <div className="flex flex-col items-center gap-4">
          <div className="flex items-center gap-2 opacity-20">
            <Shield className="w-4 h-4" />
            <div className="w-px h-3 bg-white"></div>
            <Zap className="w-4 h-4" />
          </div>
          <p className="text-[10px] font-black uppercase text-slate-600 tracking-[0.4em]">© 2024 DEFINE A+ AI // ADVANCED FORENSIC UNIT // SYSTEM PROTOCOL v3.0.1</p>
        </div>
      </footer>
    </div>
  );
};

const ComplianceDashboard = ({ 
  complianceData, 
  dsrRequests, 
  onProcessDSR 
}: { 
  complianceData: ComplianceStatus[], 
  dsrRequests: DataSubjectRequest[],
  onProcessDSR: (id: string, status: DataSubjectRequest['status']) => void
}) => {
  return (
    <main className="max-w-[1600px] mx-auto p-6 animate-in fade-in duration-500 space-y-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tight mb-2">Legal & Regulatory Compliance</h2>
          <p className="text-xs text-slate-500 uppercase font-bold tracking-widest">Framework Adherence & Data Subject Rights Protocol</p>
        </div>
        <div className="flex items-center gap-4">
          <div className="px-4 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-500" />
            <div>
              <div className="text-[10px] font-black text-emerald-500 uppercase tracking-widest">Overall Status</div>
              <div className="text-xs font-bold text-white">COMPLIANT</div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Framework Status */}
        <section className="bg-white/5 border border-white/5 rounded-3xl p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-8">
            <Scale className="w-6 h-6 text-blue-400" />
            <h3 className="text-lg font-black text-white uppercase tracking-tight">Framework Adherence</h3>
          </div>
          <div className="space-y-6">
            {complianceData.map((framework) => (
              <div key={framework.id} className="p-6 rounded-2xl bg-black/40 border border-white/5 hover:border-white/10 transition-all group">
                <div className="flex items-center justify-between mb-4">
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/5 flex items-center justify-center">
                      <ClipboardCheck className="w-6 h-6 text-emerald-500" />
                    </div>
                    <div>
                      <h4 className="text-sm font-black text-white uppercase tracking-widest">{framework.framework}</h4>
                      <p className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">Last Audit: {new Date(framework.lastAudit).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-[10px] font-black uppercase px-3 py-1 rounded-full ${framework.status === 'Compliant' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'}`}>
                      {framework.status}
                    </div>
                    <div className="text-xs font-mono text-slate-400 mt-1">{framework.score}% Score</div>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-6">
                  {framework.controls.map((control) => (
                    <div key={control.id} className="p-3 rounded-xl bg-white/5 border border-white/5 flex items-center justify-between">
                      <div className="flex flex-col">
                        <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{control.id}</span>
                        <span className="text-[10px] font-bold text-slate-300">{control.name}</span>
                      </div>
                      <div className={`w-2 h-2 rounded-full ${control.status === 'Pass' ? 'bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]' : 'bg-rose-500 shadow-[0_0_8px_rgba(244,63,94,0.5)]'}`} />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Data Subject Requests (GDPR) */}
        <section className="bg-white/5 border border-white/5 rounded-3xl p-8 shadow-2xl">
          <div className="flex items-center gap-3 mb-8">
            <UserX className="w-6 h-6 text-purple-400" />
            <h3 className="text-lg font-black text-white uppercase tracking-tight">Data Subject Requests (DSR)</h3>
          </div>
          <div className="space-y-4">
            {dsrRequests.map((request) => (
              <div key={request.id} className="p-5 rounded-2xl bg-black/40 border border-white/5 flex items-center justify-between group">
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-xl ${request.status === 'Completed' ? 'bg-emerald-500/10 text-emerald-500' : 'bg-amber-500/10 text-amber-500'}`}>
                    {request.type === 'Deletion' ? <UserX className="w-5 h-5" /> : request.type === 'Access' ? <FileText className="w-5 h-5" /> : <Share2 className="w-5 h-5" />}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">{request.type} Request</span>
                      <span className="text-[9px] font-black text-slate-500 uppercase tracking-widest">{request.id}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 font-bold uppercase tracking-tighter">User: {request.userId} • Requested: {new Date(request.requestedAt).toLocaleDateString()}</div>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  {request.status === 'Pending' ? (
                    <>
                      <button 
                        onClick={() => onProcessDSR(request.id, 'Completed')}
                        className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black text-[10px] font-black uppercase tracking-widest rounded-lg transition-all active:scale-95"
                      >
                        Execute
                      </button>
                      <button 
                        onClick={() => onProcessDSR(request.id, 'Rejected')}
                        className="px-4 py-2 bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-500 text-[10px] font-black uppercase tracking-widest rounded-lg transition-all border border-transparent hover:border-rose-500/30"
                      >
                        Reject
                      </button>
                    </>
                  ) : (
                    <div className="flex items-center gap-2 px-4 py-2 rounded-lg bg-white/5 border border-white/5">
                      {request.status === 'Completed' ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> : <XCircle className="w-3.5 h-3.5 text-rose-500" />}
                      <span className={`text-[10px] font-black uppercase tracking-widest ${request.status === 'Completed' ? 'text-emerald-500' : 'text-rose-500'}`}>{request.status}</span>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="mt-12 p-6 rounded-2xl bg-blue-500/5 border border-blue-500/20">
            <div className="flex items-center gap-3 mb-4">
              <FileWarning className="w-5 h-5 text-blue-400" />
              <h4 className="text-xs font-black text-white uppercase tracking-widest">Compliance Advisory</h4>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              All Data Subject Requests must be processed within 30 days under GDPR Article 12. 
              Execution of "Deletion" requests triggers an automated purge of all forensic logs associated with the User ID across all unified connectors.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
};

export default App;
