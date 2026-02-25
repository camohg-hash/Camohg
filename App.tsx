
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { 
  Shield, AlertTriangle, Activity, TrendingUp, Zap, CheckCircle2, XCircle, Terminal,
  BrainCircuit, Database, Search, ArrowRight, ShieldAlert, Fingerprint, RefreshCcw,
  Info, Filter, CreditCard, Globe, Banknote, AlertCircle, ArrowUpDown, ChevronUp,
  ChevronDown, Clock, UserCheck, BarChart3, Timer, Users, Briefcase, ExternalLink,
  ShieldX, ShieldCheck as LucideShieldCheck, Eye, History, ShoppingBag, Sparkles,
  ShieldBan, FileText, Download, Lock, EyeOff, Check, LogIn, LogOut, KeyRound,
  ShieldHalf, Settings, Cpu, Layers, Power, SlidersHorizontal, Wifi, HardDrive,
  Target, ScanSearch, History as HistoryIcon, MessageSquareWarning, Gavel,
  ChevronRight, Copy, Pause, Play, MapPin, X, User, Bell, BellOff, LayoutDashboard,
  ClipboardList, MessageSquare, Search as SearchIcon, ShieldQuestion, Send,
  Command, Radar, FilterX, Laptop, Smartphone, Tablet, ChevronDown as ChevronDownIcon,
  UserPlus, ShieldCheck, UserMinus
} from 'lucide-react';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { Transaction, TransactionStatus, DashboardStats, AIAnalysisResult, Analyst, ActivityType } from './types';
import { analyzeTransactionWithGemini, getExpertSecurityTip, verifyMerchantReputation, investigativeChat } from './services/geminiService';

type View = 'FORENSICS' | 'ANALYST_DASHBOARD';
type DetailTab = 'OVERVIEW' | 'INTELLIGENCE' | 'INVESTIGATE';
type SortKey = 'amount' | 'score' | 'timestamp' | 'location';

const AUTHORIZED_OPERATORS = [
  { id: 'ADMIN-01', password: 'secure_password_1', name: 'Camohg', role: 'Security Director', clearance: 5, avatarColor: 'from-emerald-500 to-teal-600' },
  { id: 'ANALYST-07', password: 'password_123', name: 'Camohg', role: 'Forensic Specialist', clearance: 4, avatarColor: 'from-blue-500 to-indigo-600' },
];

const TRANSACTION_TYPES = ['e-Commerce', 'PoS', 'Wire', 'ATM Withdrawal', 'P2P Transfer', 'Insurance Claims'];

const getTypeIcon = (tx: Transaction) => {
  if (tx.activityType === 'login') return KeyRound;
  switch (tx.type) {
    case 'e-Commerce': return ShoppingBag;
    case 'PoS': return CreditCard;
    case 'Wire': return Globe;
    case 'ATM Withdrawal': return Banknote;
    case 'P2P Transfer': return Users;
    case 'Insurance Claims': return ClipboardList;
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
  'true positive': { color: 'text-rose-500', bg: 'bg-rose-500/10', border: 'border-rose-500/30', icon: ShieldX, label: 'True Positive' },
  'false positive': { color: 'text-emerald-400', bg: 'bg-emerald-400/10', border: 'border-emerald-400/30', icon: LucideShieldCheck as any, label: 'False Positive' },
  'false negative': { color: 'text-blue-400', bg: 'bg-blue-400/10', border: 'border-blue-400/30', icon: MessageSquareWarning, label: 'False Negative' },
  'suspicious': { color: 'text-amber-400', bg: 'bg-amber-400/10', border: 'border-amber-400/30', icon: Eye, label: 'Suspicious' },
  'potential fraud': { color: 'text-orange-500', bg: 'bg-orange-500/10', border: 'border-orange-500/30', icon: Radar, label: 'Potential Fraud' },
  'inconclusive': { color: 'text-slate-400', bg: 'bg-slate-400/10', border: 'border-slate-400/30', icon: ShieldQuestion, label: 'Inconclusive' },
  'critical': { color: 'text-rose-600', bg: 'bg-rose-600/10', border: 'border-rose-600/30', icon: ShieldAlert, label: 'Critical' },
  'fallback': { color: 'text-slate-400', bg: 'bg-slate-400/10', border: 'border-slate-400/30', icon: Activity, label: 'System Flag' },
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

const getClassificationStyle = (key: string | undefined) => {
  if (!key) return classificationStyles.fallback;
  return classificationStyles[key.toLowerCase()] || classificationStyles.fallback;
};

const getSeverityStyle = (key: string | undefined) => {
  if (!key) return severityStyles.fallback;
  return severityStyles[key] || severityStyles.fallback;
};

const generateTransaction = (prevTransactions: Transaction[]): Transaction => {
  const users = ['USR-8821', 'USR-1044', 'USR-0922', 'USR-3155', 'USR-4001'];
  const merchants = ['Global Cloud Services', 'Local Market', 'Apple Store', 'Luxury Watches Inc', 'Unknown Endpoint', 'Corner Gas', 'Digital Asset Hub', 'SafeGuard Insurance', 'Zenith Mutual'];
  const merchantTypes = ['Infrastructure', 'Retail', 'Electronics', 'Jewelry', 'P2P', 'Travel', 'Crypto', 'Insurance'];
  const locations = ['San Francisco, USA', 'New York, USA', 'London, UK', 'Moscow, RU', 'Shanghai, CN', 'Lagos, NG', 'Berlin, DE'];
  const devices = ['MacBook Pro 16"', 'iPhone 15 Pro', 'Google Pixel 8', 'Windows Workstation', 'iPad Pro'];
  const oss = ['macOS Sonoma', 'iOS 17.4', 'Android 14', 'Windows 11', 'iPadOS 17'];
  
  const isLogin = Math.random() > 0.7;
  const activityType: ActivityType = isLogin ? 'login' : 'transaction';
  const types = TRANSACTION_TYPES;
  
  const amount = isLogin ? 0 : (Math.random() > 0.90 ? Math.floor(Math.random() * 15000) + 5000 : Math.floor(Math.random() * 800) + 5);
  const id = `TXN-${Math.random().toString(36).substring(2, 10).toUpperCase()}`;
  
  let score = isLogin 
    ? (Math.random() > 0.9 ? 75 : Math.floor(Math.random() * 30))
    : (amount > 10000 ? 40 : (Math.random() > 0.8 ? Math.floor(Math.random() * 60) + 30 : Math.floor(Math.random() * 20)));
  
  const status = score >= 80 ? TransactionStatus.BLOCKED : score >= 40 ? TransactionStatus.FLAGGED : TransactionStatus.APPROVED;

  return { 
    id, 
    userId: users[Math.floor(Math.random() * users.length)], 
    activityType,
    amount, 
    merchant: isLogin ? 'System Login' : merchants[Math.floor(Math.random() * merchants.length)],
    merchantType: isLogin ? 'Authentication' : merchantTypes[Math.floor(Math.random() * merchantTypes.length)], 
    location: locations[Math.floor(Math.random() * locations.length)],
    type: isLogin ? 'Auth Event' : types[Math.floor(Math.random() * types.length)], 
    timestamp: Date.now(), 
    card: isLogin ? 'N/A' : `****${Math.floor(Math.random() * 9000) + 1000}`,
    score, 
    reasons: [], 
    status,
    ipAddress: `${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}.${Math.floor(Math.random() * 255)}`,
    device: devices[Math.floor(Math.random() * devices.length)],
    os: oss[Math.floor(Math.random() * oss.length)]
  };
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

const AnalystDashboardPage = ({ currentAnalyst, stats, transactions, onAnalyze }: { currentAnalyst: Analyst, stats: DashboardStats, transactions: Transaction[], onAnalyze: (tx: Transaction) => void }) => {
  const pendingCases = useMemo(() => transactions.filter(t => t.status === TransactionStatus.FLAGGED).slice(0, 8), [transactions]);
  
  return (
    <main className="max-w-[1600px] mx-auto p-6 space-y-8 animate-in fade-in duration-500">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h2 className="text-3xl font-black text-white uppercase tracking-tight">Analyst Dashboard</h2>
          <p className="text-xs text-slate-500 uppercase font-bold tracking-widest mt-1">Operational Oversight & Case Management</p>
        </div>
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
              <p className="text-[10px] uppercase tracking-widest text-emerald-400 font-black mb-8 px-4 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20">{currentAnalyst.role} // UNIT {currentAnalyst.id.split('-')[1]}</p>
              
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
              {pendingCases.length > 0 ? pendingCases.map(tx => (
                <div key={tx.id} className="p-8 flex items-center justify-between hover:bg-white/[0.02] transition-all group border-l-4 border-transparent hover:border-emerald-500">
                  <div className="flex items-center gap-8">
                    <div className={`p-4 rounded-2xl ${getSeverityStyle(getScoreSeverity(tx.score)).bg} border border-white/5 group-hover:rotate-12 transition-transform shadow-xl`}>
                      {React.createElement(getTypeIcon(tx), { className: `w-6 h-6 ${getSeverityStyle(getScoreSeverity(tx.score)).color}` })}
                    </div>
                    <div>
                      <div className="flex items-center gap-3 mb-2">
                        <span className="text-base font-black text-white tracking-tight">{tx.merchant}</span>
                        <span className="px-2 py-0.5 text-[10px] font-mono text-slate-500 border border-white/5 rounded-md bg-black/40">#{tx.id}</span>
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
                  <button 
                    onClick={() => onAnalyze(tx)}
                    className="flex items-center gap-3 px-8 py-3 rounded-2xl bg-white/5 hover:bg-emerald-500 hover:text-black transition-all text-xs font-black uppercase tracking-widest border border-white/10 active:scale-95 shadow-xl group-hover:shadow-emerald-500/20"
                  >
                    Investigate <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </button>
                </div>
              )) : (
                <div className="p-24 flex flex-col items-center justify-center text-slate-600 gap-4">
                   <LucideShieldCheck className="w-16 h-16 opacity-5" />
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
  const [stats, setStats] = useState<DashboardStats>({ total: 0, flagged: 0, blocked: 0, accuracy: 98.2, volume: 0 });
  const [securityTip, setSecurityTip] = useState<string>('');
  const [currentAnalyst, setCurrentAnalyst] = useState<Analyst | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterClassification, setFilterClassification] = useState<string | null>(null);
  const [selectedTypes, setSelectedTypes] = useState<string[]>([]);
  const [isTypeDropdownOpen, setIsTypeDropdownOpen] = useState(false);
  const typeDropdownRef = useRef<HTMLDivElement>(null);

  const [terminalLogs, setTerminalLogs] = useState<string[]>([]);
  const [loginName, setLoginName] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [showManualLogin, setShowManualLogin] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  // Sorting state
  const [sortConfig, setSortConfig] = useState<{ key: SortKey, direction: 'asc' | 'desc' }>({ key: 'timestamp', direction: 'desc' });

  // Chat states
  const [chatHistory, setChatHistory] = useState<{role: 'user' | 'model', parts: {text: string}[]}[]>([]);
  const [chatMessage, setChatMessage] = useState('');
  const [isChatting, setIsChatting] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement>(null);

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
    const initial: Transaction[] = [];
    for(let i=0; i<15; i++) initial.unshift(generateTransaction(initial));
    setTransactions(initial);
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

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [chatHistory]);

  const addLog = useCallback((msg: string) => {
    setTerminalLogs(prev => [`${new Date().toLocaleTimeString([], { hour12: false })} > ${msg}`, ...prev].slice(0, 10));
  }, []);

  const processedTransactions = useMemo(() => {
    let filtered = transactions.filter(tx => {
      const matchesSearch = tx.id.toLowerCase().includes(searchTerm.toLowerCase()) || 
        tx.merchant.toLowerCase().includes(searchTerm.toLowerCase()) ||
        tx.userId.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesType = selectedTypes.length === 0 || selectedTypes.includes(tx.type) || (selectedTypes.includes('Logins') && tx.activityType === 'login');
      
      return matchesSearch && matchesType;
    });
    
    return filtered.sort((a, b) => {
      const factor = sortConfig.direction === 'asc' ? 1 : -1;
      if (a[sortConfig.key] < b[sortConfig.key]) return -1 * factor;
      if (a[sortConfig.key] > b[sortConfig.key]) return 1 * factor;
      return 0;
    });
  }, [transactions, searchTerm, sortConfig, selectedTypes]);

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
    const interval = setInterval(() => {
      const nextTx = generateTransaction(transactions);
      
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
    }, 10000);
    return () => clearInterval(interval);
  }, [autoRefresh, transactions, notificationsEnabled]);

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
    setDetailTab('OVERVIEW');
    setIsAnalyzing(true);
    addLog(`Initiating AI forensic scan for ${tx.id}...`);
    setCurrentView('FORENSICS');
    try {
      const result = await analyzeTransactionWithGemini(tx, currentAnalyst);
      setAnalysis(result);
      addLog(`Forensic scan complete for ${tx.id}.`);
    } catch (err) {
      addLog(`ERR: Forensic scan failed.`);
    } finally {
      setIsAnalyzing(false);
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
    setChatMessage('');
    setIsChatting(true);
    
    const newHistory = [...chatHistory, { role: 'user' as const, parts: [{ text: userMsg }] }];
    setChatHistory(newHistory);

    const response = await investigativeChat(selectedTx, chatHistory, userMsg);
    setChatHistory([...newHistory, { role: 'model' as const, parts: [{ text: response }] }]);
    setIsChatting(false);
  };

  const downloadCSVReport = useCallback(() => {
    if (processedTransactions.length === 0) return;
    const headers = ['ID', 'User ID', 'Activity', 'Amount ($)', 'Merchant/Entity', 'Location', 'IP Address', 'Device', 'OS', 'Score (%)', 'Status'];
    const rows = processedTransactions.map(tx => [
      tx.id, tx.userId, tx.activityType, tx.amount, `"${tx.merchant.replace(/"/g, '""')}"`, `"${tx.location.replace(/"/g, '""')}"`, tx.ipAddress, `"${tx.device}"`, tx.os, tx.score, tx.status
    ]);
    const csvContent = [headers.join(','), ...rows.map(row => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.setAttribute('href', url);
    link.setAttribute('download', `define_aplus_forensic_report_${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    addLog('Security forensic report exported to CSV.');
  }, [processedTransactions, addLog]);

  const handleManualLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoggingIn(true);
    setLoginError(null);
    await new Promise(r => setTimeout(r, 800));
    const foundUser = AUTHORIZED_OPERATORS.find(u => u.id === loginName && u.password === loginPassword);
    if (foundUser) {
      setCurrentAnalyst({
        id: foundUser.id, name: foundUser.name, role: foundUser.role, clearance: foundUser.clearance,
        location: { city: 'Neo-Tokyo', coords: { lat: 35.6762, lng: 139.6503 } }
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
                <ShieldHalf className="w-4 h-4 text-emerald-500" />
                <h3 className="text-[10px] font-black uppercase tracking-widest text-slate-400">Severity Pane</h3>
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

                  <button onClick={downloadCSVReport} className="flex items-center gap-2 px-4 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500 hover:text-black text-[10px] font-black uppercase tracking-widest border border-emerald-500/20 transition-all active:scale-95">
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto max-h-[600px] overflow-y-auto custom-scrollbar">
                <table className="w-full text-left">
                  <thead className="text-[10px] uppercase text-slate-500 tracking-wider font-bold bg-black/20 sticky top-0 z-10">
                    <tr>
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
                    {processedTransactions.length > 0 ? processedTransactions.map(tx => (
                      <tr 
                        key={tx.id} 
                        className={`group hover:bg-white/[0.02] transition-all cursor-pointer border-l-4 ${newAlertIds.has(tx.id) ? 'border-rose-500 bg-rose-500/[0.03] animate-pulse duration-1000' : 'border-transparent'}`} 
                        onClick={() => handleAnalyze(tx)}
                      >
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className={`p-2.5 rounded-xl ${getSeverityStyle(getStatusSeverity(tx.status)).bg} border border-white/5 group-hover:scale-110 transition-transform`}>{React.createElement(getTypeIcon(tx), { className: `w-4 h-4 ${getSeverityStyle(getStatusSeverity(tx.status)).color}` })}</div>
                            <div>
                              <div className="text-sm font-bold text-white flex items-center gap-2">
                                {tx.merchant}
                                {tx.status === TransactionStatus.BLOCKED && <ShieldAlert className="w-3 h-3 text-rose-500 animate-bounce" />}
                              </div>
                              <div className="text-[10px] text-slate-500 uppercase tracking-tighter flex items-center gap-1">
                                {tx.userId} <span className="opacity-30">•</span> {tx.activityType} <span className="opacity-30">•</span> {tx.id} <span className="opacity-30">•</span> {tx.location}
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
                              <div className="text-[10px] text-slate-500 font-mono opacity-50">{tx.ipAddress}</div>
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
                        <td className="px-6 py-4 text-right"><button className="p-2.5 rounded-xl bg-emerald-500/10 hover:bg-emerald-500 hover:text-black transition-all active:scale-90"><BrainCircuit className="w-4 h-4" /></button></td>
                      </tr>
                    )) : (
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
                            <div className="p-3 rounded-xl bg-white/5 border border-white/5">
                               <div className="text-[8px] font-black text-slate-500 uppercase mb-1">IP Address</div>
                               <div className="text-xs font-mono text-white">{selectedTx.ipAddress}</div>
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
                      <div className="grid grid-cols-2 gap-3 pt-4 border-t border-white/10 mt-4">
                        <button onClick={() => {addLog(`MANUAL OVERRIDE: APPROVED ${selectedTx.id}`); setSelectedTx(null);}} className="flex items-center justify-center gap-2 py-3 bg-emerald-500 text-black font-black uppercase text-[10px] rounded-xl active:scale-95 transition-all"><Check className="w-3.5 h-3.5" /> Approve</button>
                        <button onClick={() => {addLog(`INTERDICTION: BLOCKED ${selectedTx.id}`); setSelectedTx(null);}} className="flex items-center justify-center gap-2 py-3 bg-rose-600 text-white font-black uppercase text-[10px] rounded-xl active:scale-95 transition-all"><ShieldBan className="w-3.5 h-3.5" /> Block</button>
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
      ) : (
        <AnalystDashboardPage currentAnalyst={currentAnalyst} stats={stats} transactions={transactions} onAnalyze={handleAnalyze} />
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

export default App;
