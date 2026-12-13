import React, { useState, useEffect, useCallback } from 'react';
import { 
  TrendingUp, 
  AlertTriangle, 
  DollarSign, 
  Sparkles, 
  RefreshCw, 
  Zap, 
  CheckCircle2, 
  BrainCircuit, 
  Sliders, 
  ShieldCheck, 
  BarChart3,
  Flame,
  Users
} from 'lucide-react';
import { FraudPattern, Case, ImpactForecastResult } from '../../types';
import { 
  AreaChart, 
  Area, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  BarChart,
  Bar,
  Cell,
  Legend
} from 'recharts';

export interface ImpactForecastPanelProps {
  patterns: FraudPattern[];
  selectedPatternId?: string;
  cases?: Case[];
  onSelectPattern?: (patternId: string) => void;
  onDeployRule?: (ruleCode: string, ruleName: string) => void;
  onAddLog?: (log: string) => void;
  className?: string;
}

export const ImpactForecastPanel: React.FC<ImpactForecastPanelProps> = ({
  patterns,
  selectedPatternId,
  cases = [],
  onSelectPattern,
  onDeployRule,
  onAddLog,
  className = ''
}) => {
  const [activePatternId, setActivePatternId] = useState<string>(
    selectedPatternId || (patterns.length > 0 ? patterns[0].id : 'PAT-001')
  );
  const [timeHorizonDays, setTimeHorizonDays] = useState<number>(30);
  const [growthRatePercent, setGrowthRatePercent] = useState<number>(25);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [forecast, setForecast] = useState<ImpactForecastResult | null>(null);
  const [isRuleDeployed, setIsRuleDeployed] = useState<boolean>(false);

  const activePattern = patterns.find(p => p.id === activePatternId) || patterns[0];

  // Fetch or calculate AI impact forecast from server API endpoint
  const fetchImpactForecast = useCallback(async (
    pattern: FraudPattern, 
    horizon: number, 
    growth: number
  ) => {
    if (!pattern) return;
    setIsLoading(true);
    if (onAddLog) {
      onAddLog(`IMPACT_FORECAST_ENGINE: Querying predictive loss model for ${pattern.ttpCode} (${pattern.name})...`);
    }

    try {
      const response = await fetch('/api/predict-impact-forecast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pattern,
          historicalCases: cases,
          timeHorizonDays: horizon,
          growthRatePercent: growth
        })
      });

      if (!response.ok) {
        throw new Error(`API error: ${response.statusText}`);
      }

      const data: ImpactForecastResult = await response.json();
      setForecast(data);
    } catch (err) {
      console.warn('Backend API unavailable, executing client-side predictive calculation fallback:', err);
      // Client-side fallback computation
      const base = pattern.totalFinancialExposure || 48920;
      const mult = 1 + (growth / 100);
      
      const day1Loss = Math.round(base * 1.05);
      const day7Loss = Math.round(base * Math.pow(mult, 1));
      const day30Loss = Math.round(base * Math.pow(mult, 4.2));
      const day90Loss = Math.round(base * Math.pow(mult, 12));

      const direct = Math.round(day30Loss * 0.55);
      const chargeback = Math.round(day30Loss * 0.18);
      const fines = Math.round(day30Loss * 0.15);
      const churn = Math.round(day30Loss * 0.12);

      const fallback: ImpactForecastResult = {
        patternId: pattern.id,
        ttpCode: pattern.ttpCode,
        patternName: pattern.name,
        timeHorizonDays: horizon,
        predictedLossUSD: {
          day1: day1Loss,
          day7: day7Loss,
          day30: day30Loss,
          day90: day90Loss,
        },
        compoundingMultiplier: Number((day30Loss / Math.max(1, base)).toFixed(2)),
        victimAccountExposures: {
          current: pattern.indicators?.users?.length || 14,
          projected30d: (pattern.indicators?.users?.length || 14) * 8
        },
        lossBreakdown: {
          directFraudLosses: direct,
          chargebackAndInterchangeFees: chargeback,
          regulatoryNonComplianceFines: fines,
          customerChurnAndBrandDamage: churn,
        },
        historicalCorrelation: {
          matchedCaseIds: pattern.affectedCaseIds || ['CASE-8942', 'CASE-9011'],
          similarityScore: 95.2,
          historicalAverageLossPerCase: Math.round(base / Math.max(1, pattern.affectedCaseIds?.length || 2)),
          insightSummary: `Correlated with ${pattern.affectedCaseIds?.length || 2} historical cases sharing matching TTP signatures (${pattern.category}). Historical cases left unmitigated for >14 days experienced cascading account compromises.`
        },
        riskEscalationStage: pattern.severity === 'Critical' ? 'Mass Liquidity Drain' : 'Active Botnet Expansion',
        recommendedInterdictions: [
          {
            action: `Deploy Interdiction Policy ${pattern.aiSynthesis?.ruleCode || 'RULE_INTERDICT_V1'}`,
            immediateSavingsUSD: Math.round(day30Loss * 0.82),
            implementationDifficulty: 'Low'
          },
          {
            action: `Enforce Step-Up 3DS2 Biometric Challenge on ${pattern.indicators?.ips?.[0] || 'Target Subnets'}`,
            immediateSavingsUSD: Math.round(day30Loss * 0.12),
            implementationDifficulty: 'Medium'
          }
        ],
        aiReasoningText: `Historical case trajectory indicates that ${pattern.name} exhibits a compounding botnet escalation profile. Without immediate interdiction rule deployment, financial exposure is projected to reach $${day30Loss.toLocaleString()} over 30 days due to automated proxy rotation and cascading account compromises.`
      };
      setForecast(fallback);
    } finally {
      setIsLoading(false);
    }
  }, [cases, onAddLog]);

  useEffect(() => {
    if (selectedPatternId && selectedPatternId !== activePatternId) {
      setActivePatternId(selectedPatternId);
    }
  }, [selectedPatternId, activePatternId]);

  useEffect(() => {
    if (activePattern) {
      setIsRuleDeployed(false);
      fetchImpactForecast(activePattern, timeHorizonDays, growthRatePercent);
    }
  }, [activePattern, timeHorizonDays, growthRatePercent, fetchImpactForecast]);

  const handlePatternChange = (pId: string) => {
    setActivePatternId(pId);
    if (onSelectPattern) onSelectPattern(pId);
  };

  const handleDeployInterdiction = () => {
    if (!activePattern) return;
    const ruleCode = activePattern.aiSynthesis?.ruleCode || `RULE_INTERDICT_${activePattern.ttpCode.replace('-', '_')}`;
    setIsRuleDeployed(true);
    if (onDeployRule) {
      onDeployRule(ruleCode, activePattern.name);
    }
    if (onAddLog) {
      onAddLog(`IMPACT_FORECAST_INTERDICTION: Activated policy ${ruleCode}. Prevented estimated $${forecast?.predictedLossUSD.day30.toLocaleString()} in projected losses.`);
    }
  };

  // Trajectory Chart Data
  const chartData = forecast ? [
    { name: 'Current', Unmitigated: activePattern.totalFinancialExposure, Mitigated: activePattern.totalFinancialExposure },
    { name: 'Day 1', Unmitigated: forecast.predictedLossUSD.day1, Mitigated: Math.round(forecast.predictedLossUSD.day1 * 0.3) },
    { name: 'Day 7', Unmitigated: forecast.predictedLossUSD.day7, Mitigated: Math.round(forecast.predictedLossUSD.day7 * 0.15) },
    { name: 'Day 30', Unmitigated: forecast.predictedLossUSD.day30, Mitigated: Math.round(forecast.predictedLossUSD.day30 * 0.08) },
    { name: 'Day 90', Unmitigated: forecast.predictedLossUSD.day90, Mitigated: Math.round(forecast.predictedLossUSD.day90 * 0.05) },
  ] : [];

  // Loss Breakdown Chart Data
  const breakdownData = forecast ? [
    { name: 'Direct Fraud', amount: forecast.lossBreakdown.directFraudLosses, fill: '#f43f5e' },
    { name: 'Chargeback Fees', amount: forecast.lossBreakdown.chargebackAndInterchangeFees, fill: '#f97316' },
    { name: 'Compliance Fines', amount: forecast.lossBreakdown.regulatoryNonComplianceFines, fill: '#eab308' },
    { name: 'Customer Churn', amount: forecast.lossBreakdown.customerChurnAndBrandDamage, fill: '#3b82f6' },
  ] : [];

  return (
    <div className={`bg-slate-950 border border-white/10 rounded-3xl p-6 shadow-2xl space-y-6 ${className}`}>
      
      {/* Header & Controls Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-gradient-to-br from-rose-500/20 to-amber-500/20 border border-rose-500/30 text-rose-400 shadow-lg shadow-rose-500/10">
            <TrendingUp className="w-6 h-6 animate-pulse" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-base font-black text-white uppercase tracking-wider">
                AI Financial Impact Forecast
              </h3>
              <span className="text-[9px] font-mono px-2.5 py-0.5 rounded-full bg-rose-500/15 text-rose-300 border border-rose-500/30 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-rose-400" /> UNMITIGATED LOSS PREDICTOR
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Correlates historical case metrics & botnet expansion velocity to project financial loss over time
            </p>
          </div>
        </div>

        {/* Action Button & Pattern Switcher */}
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={activePatternId}
            onChange={(e) => handlePatternChange(e.target.value)}
            className="bg-black/60 border border-white/15 text-xs text-slate-200 font-mono rounded-xl px-3 py-2 outline-none focus:border-rose-500 transition-colors"
          >
            {patterns.map(p => (
              <option key={p.id} value={p.id}>
                {p.ttpCode} - {p.name.length > 32 ? p.name.substring(0, 32) + '...' : p.name} (${p.totalFinancialExposure.toLocaleString()})
              </option>
            ))}
          </select>

          <button
            onClick={() => fetchImpactForecast(activePattern, timeHorizonDays, growthRatePercent)}
            disabled={isLoading}
            className="px-4 py-2 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-black uppercase tracking-wider border border-white/15 transition-all flex items-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin text-rose-400' : ''}`} />
            <span>Recalculate AI Forecast</span>
          </button>
        </div>
      </div>

      {/* Pattern Profile Banner & Input Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 bg-white/[0.02] border border-white/5 p-4 rounded-2xl">
        {/* Selected Pattern Details */}
        <div className="lg:col-span-2 flex flex-col justify-between space-y-2">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[10px] font-mono px-2 py-0.5 bg-rose-500/20 text-rose-300 rounded border border-rose-500/30 font-bold">
                {activePattern.ttpCode}
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 bg-white/10 text-slate-300 rounded border border-white/10">
                {activePattern.category}
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 bg-amber-500/20 text-amber-300 rounded border border-amber-500/30 font-bold">
                Severity: {activePattern.severity}
              </span>
            </div>
            <h4 className="text-sm font-black text-white">{activePattern.name}</h4>
            <p className="text-xs text-slate-400 mt-1 leading-relaxed">
              {activePattern.aiSynthesis?.modusOperandi || 'Suspicious recurring TTP pattern identified from multi-case transaction sequences.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-4 text-[10px] font-mono text-slate-400 pt-2 border-t border-white/5">
            <div>
              <span className="text-slate-500">Current Exposure: </span>
              <span className="text-white font-bold">${activePattern.totalFinancialExposure.toLocaleString()}</span>
            </div>
            <div>
              <span className="text-slate-500">Correlated Cases: </span>
              <span className="text-emerald-400 font-bold">{activePattern.affectedCaseIds.length} Cases</span>
            </div>
            <div>
              <span className="text-slate-500">Target IPs: </span>
              <span className="text-blue-400 font-bold">{activePattern.indicators.ips.length} Endpoints</span>
            </div>
          </div>
        </div>

        {/* Simulation Controls Slider */}
        <div className="bg-black/40 border border-white/10 p-3.5 rounded-xl space-y-3">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-slate-300 flex items-center gap-1.5 font-bold">
              <Sliders className="w-3.5 h-3.5 text-rose-400" /> Time Horizon:
            </span>
            <div className="flex gap-1">
              {[7, 30, 90].map(d => (
                <button
                  key={d}
                  onClick={() => setTimeHorizonDays(d)}
                  className={`px-2 py-0.5 text-[9px] font-mono font-bold rounded ${
                    timeHorizonDays === d ? 'bg-rose-500 text-black' : 'bg-white/5 text-slate-400 hover:bg-white/10'
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between text-[10px] font-mono">
              <span className="text-slate-400">Weekly Escalation Rate:</span>
              <span className="text-rose-400 font-bold">{growthRatePercent}% / week</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              step={5}
              value={growthRatePercent}
              onChange={(e) => setGrowthRatePercent(Number(e.target.value))}
              className="w-full accent-rose-500 h-1.5 bg-slate-900 rounded-lg cursor-pointer"
            />
            <div className="flex justify-between text-[8px] font-mono text-slate-500">
              <span>10% (Linear)</span>
              <span>50% (High Botnet)</span>
              <span>100% (Aggressive ATO)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Main KPI Stat Grid */}
      {forecast && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Projected 30-Day Loss */}
          <div className="bg-gradient-to-br from-rose-950/40 to-black border border-rose-500/30 rounded-2xl p-4 shadow-lg shadow-rose-950/20 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-24 h-24 bg-rose-500/10 rounded-full blur-2xl pointer-events-none"></div>
            <div className="flex items-center justify-between text-slate-400 text-[10px] font-mono uppercase mb-2">
              <span>Projected Loss ({timeHorizonDays}d)</span>
              <DollarSign className="w-4 h-4 text-rose-400" />
            </div>
            <div className="text-2xl font-black text-rose-400 font-mono">
              ${forecast.predictedLossUSD.day30.toLocaleString()}
            </div>
            <div className="mt-2 flex items-center gap-1.5 text-[10px] text-rose-300 font-mono">
              <TrendingUp className="w-3.5 h-3.5" />
              <span>{forecast.compoundingMultiplier}x compounding expansion</span>
            </div>
          </div>

          {/* Potential Interdiction Savings */}
          <div className="bg-gradient-to-br from-emerald-950/40 to-black border border-emerald-500/30 rounded-2xl p-4 shadow-lg shadow-emerald-950/20">
            <div className="flex items-center justify-between text-slate-400 text-[10px] font-mono uppercase mb-2">
              <span>Preventable Financial Loss</span>
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-black text-emerald-400 font-mono">
              ${(forecast.recommendedInterdictions[0]?.immediateSavingsUSD || Math.round(forecast.predictedLossUSD.day30 * 0.82)).toLocaleString()}
            </div>
            <div className="mt-2 text-[10px] text-emerald-300 font-mono flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>82% loss reduction on rule deployment</span>
            </div>
          </div>

          {/* Account Compromise Trajectory */}
          <div className="bg-gradient-to-br from-blue-950/40 to-black border border-blue-500/30 rounded-2xl p-4 shadow-lg">
            <div className="flex items-center justify-between text-slate-400 text-[10px] font-mono uppercase mb-2">
              <span>Compromised Victims</span>
              <Users className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-2xl font-black text-blue-400 font-mono">
              {forecast.victimAccountExposures.projected30d} Accounts
            </div>
            <div className="mt-2 text-[10px] text-blue-300 font-mono">
              <span>Current: {forecast.victimAccountExposures.current} ➔ Projected 8x burst</span>
            </div>
          </div>

          {/* Escalation Stage Risk */}
          <div className="bg-gradient-to-br from-amber-950/40 to-black border border-amber-500/30 rounded-2xl p-4 shadow-lg">
            <div className="flex items-center justify-between text-slate-400 text-[10px] font-mono uppercase mb-2">
              <span>Escalation Vector</span>
              <Flame className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-base font-black text-amber-300 font-mono tracking-tight">
              {forecast.riskEscalationStage}
            </div>
            <div className="mt-2 text-[10px] text-amber-400/80 font-mono flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Requires immediate automated interdiction</span>
            </div>
          </div>
        </div>
      )}

      {/* Visual Loss Trajectory Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Trajectory Area Chart */}
        <div className="lg:col-span-2 bg-black/60 border border-white/10 rounded-2xl p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div>
              <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                Unmitigated vs. Mitigated Financial Loss Trajectory
              </h4>
              <p className="text-[10px] text-slate-400 font-mono">
                Projected cumulative exposure comparing no-action scenario vs immediate interdiction rule deployment
              </p>
            </div>
            <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-rose-500/10 text-rose-400 border border-rose-500/20">
              LOGARITHMIC BOTNET EXPANSION
            </span>
          </div>

          <div className="h-[240px] w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData} margin={{ top: 10, right: 10, left: 10, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorUnmitigated" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.5}/>
                    <stop offset="95%" stopColor="#f43f5e" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorMitigated" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" />
                <XAxis dataKey="name" stroke="#64748b" fontSize={10} tickLine={false} />
                <YAxis 
                  stroke="#64748b" 
                  fontSize={10} 
                  tickLine={false} 
                  tickFormatter={(val) => `$${(val / 1000).toFixed(0)}k`} 
                />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#090d16', borderColor: '#334155', borderRadius: '12px', fontSize: '11px', color: '#fff' }}
                  formatter={(val: any) => [`$${Number(val).toLocaleString()}`, '']}
                />
                <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                <Area 
                  type="monotone" 
                  dataKey="Unmitigated" 
                  stroke="#f43f5e" 
                  strokeWidth={3} 
                  fillOpacity={1} 
                  fill="url(#colorUnmitigated)" 
                  name="Unmitigated Loss ($)"
                />
                <Area 
                  type="monotone" 
                  dataKey="Mitigated" 
                  stroke="#10b981" 
                  strokeWidth={2} 
                  fillOpacity={1} 
                  fill="url(#colorMitigated)" 
                  name="Mitigated Loss ($)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Financial Loss Category Breakdown */}
        <div className="bg-black/60 border border-white/10 rounded-2xl p-5 space-y-3 flex flex-col justify-between">
          <div>
            <div className="border-b border-white/10 pb-3 mb-3">
              <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-amber-400" />
                Loss Category Distribution
              </h4>
              <p className="text-[10px] text-slate-400 font-mono">
                Component breakdown of predicted 30-day impact
              </p>
            </div>

            <div className="h-[180px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={breakdownData} layout="vertical" margin={{ top: 5, right: 10, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ffffff10" horizontal={false} />
                  <XAxis type="number" stroke="#64748b" fontSize={9} tickFormatter={(v) => `$${(v/1000).toFixed(0)}k`} />
                  <YAxis type="category" dataKey="name" stroke="#cbd5e1" fontSize={9} width={90} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#090d16', borderColor: '#334155', borderRadius: '12px', fontSize: '11px' }}
                    formatter={(val: any) => [`$${Number(val).toLocaleString()}`, 'Amount']}
                  />
                  <Bar dataKey="amount" radius={[0, 6, 6, 0]}>
                    {breakdownData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="pt-3 border-t border-white/10 text-[10px] font-mono text-slate-400 space-y-1">
            <div className="flex justify-between">
              <span>Direct Liquidity Loss:</span>
              <span className="text-rose-400 font-bold">${forecast?.lossBreakdown.directFraudLosses.toLocaleString()}</span>
            </div>
            <div className="flex justify-between">
              <span>Chargebacks & Fines:</span>
              <span className="text-amber-400 font-bold">
                ${((forecast?.lossBreakdown.chargebackAndInterchangeFees || 0) + (forecast?.lossBreakdown.regulatoryNonComplianceFines || 0)).toLocaleString()}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Historical Correlation & AI Forensic Reasoning */}
      {forecast && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
          
          {/* Historical Case Match Correlation Card */}
          <div className="bg-slate-900/60 border border-white/10 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2">
                <BrainCircuit className="w-4 h-4 text-purple-400" />
                <h4 className="text-xs font-black text-white uppercase tracking-wider">
                  Historical Case Match Analysis
                </h4>
              </div>
              <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-bold">
                {forecast.historicalCorrelation.similarityScore}% TTP SIMILARITY
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed font-sans">
              "{forecast.historicalCorrelation.insightSummary}"
            </p>

            <div className="pt-2 border-t border-white/5 flex flex-wrap gap-2 text-[10px] font-mono">
              <span className="text-slate-500">Correlated Historical Case IDs:</span>
              {forecast.historicalCorrelation.matchedCaseIds.map(cId => (
                <span key={cId} className="px-2 py-0.5 rounded bg-white/5 border border-white/10 text-slate-200 font-bold">
                  {cId}
                </span>
              ))}
            </div>
          </div>

          {/* Actionable Interdiction Deploy Card */}
          <div className="bg-gradient-to-br from-emerald-950/30 via-slate-900 to-black border border-emerald-500/30 rounded-2xl p-5 space-y-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-emerald-400" />
                  <h4 className="text-xs font-black text-white uppercase tracking-wider">
                    Prioritized Interdiction Actions
                  </h4>
                </div>
                <span className="text-[9px] font-mono px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold">
                  IMMEDIATE COST REDUCTION
                </span>
              </div>

              <div className="mt-3 space-y-2">
                {forecast.recommendedInterdictions.map((rec, idx) => (
                  <div key={idx} className="p-3 rounded-xl bg-black/40 border border-white/10 flex items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <p className="text-xs font-bold text-white">{rec.action}</p>
                      <p className="text-[10px] text-emerald-400 font-mono">
                        Preventable Loss: +${rec.immediateSavingsUSD.toLocaleString()}
                      </p>
                    </div>
                    <span className="text-[9px] font-mono px-2 py-1 rounded bg-white/5 border border-white/10 text-slate-300">
                      Diff: {rec.implementationDifficulty}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <button
              onClick={handleDeployInterdiction}
              disabled={isRuleDeployed}
              className={`w-full py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 shadow-lg ${
                isRuleDeployed
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 cursor-default'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-black shadow-emerald-500/20 active:scale-98'
              }`}
            >
              {isRuleDeployed ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Interdiction Rule Active & Enforced</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  <span>Execute Interdiction & Prevent Loss (${(forecast.recommendedInterdictions[0]?.immediateSavingsUSD || 0).toLocaleString()})</span>
                </>
              )}
            </button>
          </div>

        </div>
      )}

    </div>
  );
};
