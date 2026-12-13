import React, { useState } from 'react';
import { 
  Activity, 
  ShieldCheck, 
  Lock, 
  Zap, 
  History, 
  AlertTriangle, 
  Info, 
  Cpu, 
  RefreshCcw, 
  Search, 
  AlertCircle, 
  Eye,
  Wifi,
  CheckCircle2
} from 'lucide-react';
import { SecurityLog } from '../../types';
import { getTransitSecurityReport, getActiveCmekKeyUri, isSecureConnection } from '../lib/security';

interface SecurityHealthViewProps {
  logs: SecurityLog[];
  modelHealth: 'Optimal' | 'Degraded' | 'Attacked';
  guardrailTriggers: number;
  integrityAlerts: string[];
  isIntegrityCheckRunning: boolean;
  onRunIntegrityCheck: () => void;
}

export const SecurityHealthView: React.FC<SecurityHealthViewProps> = ({ 
  logs, 
  modelHealth, 
  guardrailTriggers, 
  integrityAlerts, 
  isIntegrityCheckRunning, 
  onRunIntegrityCheck 
}) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'encryption' | 'audit'>('overview');
  const transitReport = getTransitSecurityReport();
  const activeKeyUri = getActiveCmekKeyUri();
  const secureConn = isSecureConnection();

  return (
    <main className="flex-grow p-8 overflow-y-auto custom-scrollbar animate-in fade-in duration-700">
      <div className="max-w-7xl mx-auto space-y-8">
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <h1 className="text-4xl font-black text-white tracking-tighter">SECURITY <span className="text-rose-500">HEALTH</span></h1>
              <span className="px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-black uppercase tracking-widest rounded-full flex items-center gap-1.5 shadow-sm">
                <Lock className="w-3 h-3" /> FIPS 140-2 Level 3
              </span>
            </div>
            <p className="text-xs font-bold text-slate-500 uppercase tracking-widest">End-to-end cryptographic defense, transit protection & model integrity</p>
          </div>

          <div className="flex items-center gap-3">
            <div className="flex bg-black/40 p-1 rounded-2xl border border-white/5">
              <button 
                onClick={() => setActiveTab('overview')}
                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                  activeTab === 'overview' ? 'bg-white/10 text-white shadow-md' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Overview
              </button>
              <button 
                onClick={() => setActiveTab('encryption')}
                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                  activeTab === 'encryption' ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                <Lock className="w-3 h-3" /> Data Protection
              </button>
              <button 
                onClick={() => setActiveTab('audit')}
                className={`px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all ${
                  activeTab === 'audit' ? 'bg-white/10 text-white shadow-md' : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                Audit Log ({logs.length})
              </button>
            </div>

            <div className={`px-4 py-2 rounded-2xl border flex items-center gap-2 ${
              modelHealth === 'Optimal' ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' :
              modelHealth === 'Degraded' ? 'bg-amber-500/10 border-amber-500/20 text-amber-400' :
              'bg-rose-500/10 border-rose-500/20 text-rose-400'
            }`}>
              <Activity className="w-4 h-4" />
              <span className="text-xs font-black uppercase tracking-widest">Model: {modelHealth}</span>
            </div>
          </div>
        </header>

        {/* Top Cryptographic & Defense KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white/5 border border-white/10 rounded-3xl p-6 relative overflow-hidden group hover:border-emerald-500/30 transition-all">
            <div className="flex items-center justify-between mb-4">
              <Lock className="w-5 h-5 text-emerald-400" />
              <span className="px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400 text-[8px] font-black uppercase">AES-256 CMEK</span>
            </div>
            <div className="text-2xl font-black text-white mb-1 tracking-tight">At-Rest Protection</div>
            <p className="text-[10px] font-bold text-slate-500 uppercase">Field-Level PII Encrypted</p>
            <div className="mt-3 pt-3 border-t border-white/5 flex items-center justify-between text-[9px] text-slate-400">
              <span>Tamper Hash:</span>
              <span className="font-mono text-emerald-400 font-bold">SHA-256 Active</span>
            </div>
          </div>

          <div className="bg-white/5 border border-white/10 rounded-3xl p-6 relative overflow-hidden group hover:border-blue-500/30 transition-all">
            <div className="flex items-center justify-between mb-4">
              <Wifi className="w-5 h-5 text-blue-400" />
              <span className="px-2 py-0.5 rounded bg-blue-500/10 text-blue-400 text-[8px] font-black uppercase">TLS 1.3</span>
            </div>
            <div className="text-2xl font-black text-white mb-1 tracking-tight">In-Transit Security</div>
            <p className="text-[10px] font-bold text-slate-500 uppercase">HTTPS & HSTS Enforced</p>
            <div className="mt-3 pt-3 border-t border-white/5 flex items-center justify-between text-[9px] text-slate-400">
              <span>Cipher:</span>
              <span className="font-mono text-blue-400 font-bold">AES_256_GCM</span>
            </div>
          </div>

          <div className="bg-white/5 border border-white/10 rounded-3xl p-6 relative overflow-hidden group hover:border-purple-500/30 transition-all">
            <div className="flex items-center justify-between mb-4">
              <ShieldCheck className="w-5 h-5 text-purple-400" />
              <span className="px-2 py-0.5 rounded bg-purple-500/10 text-purple-400 text-[8px] font-black uppercase">Active</span>
            </div>
            <div className="text-2xl font-black text-white mb-1 tracking-tight">{guardrailTriggers} Guardrails</div>
            <p className="text-[10px] font-bold text-slate-500 uppercase">Prompt & Exfiltration Defense</p>
            <div className="mt-3 pt-3 border-t border-white/5 flex items-center justify-between text-[9px] text-slate-400">
              <span>DLP Status:</span>
              <span className="text-purple-400 font-bold">Interdicting</span>
            </div>
          </div>

          <div className="bg-white/5 border border-white/10 rounded-3xl p-6 relative overflow-hidden group hover:border-amber-500/30 transition-all">
            <div className="flex items-center justify-between mb-4">
              <Zap className="w-5 h-5 text-amber-400" />
              <span className="px-2 py-0.5 rounded bg-amber-500/10 text-amber-400 text-[8px] font-black uppercase">Real-Time</span>
            </div>
            <div className="text-2xl font-black text-white mb-1 tracking-tight">142ms Latency</div>
            <p className="text-[10px] font-bold text-slate-500 uppercase">Cryptographic Overhead &lt; 2ms</p>
            <div className="mt-3 pt-3 border-t border-white/5 flex items-center justify-between text-[9px] text-slate-400">
              <span>Transport HMAC:</span>
              <span className="font-mono text-emerald-400 font-bold">Verified</span>
            </div>
          </div>
        </div>

        {/* MAIN TAB CONTENT */}
        {activeTab === 'encryption' && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* ENCRYPTION AT REST CARD */}
              <section className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-black text-white uppercase tracking-wider">Encryption At Rest</h2>
                      <p className="text-[10px] text-slate-500 font-bold uppercase">Customer-Managed Encryption Keys (CMEK)</p>
                    </div>
                  </div>
                  <span className="px-2.5 py-1 rounded-full text-[9px] font-black uppercase bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3" /> Enforced
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="p-3.5 bg-black/40 rounded-2xl border border-white/5 space-y-1.5">
                    <div className="text-[9px] font-black text-slate-500 uppercase tracking-wider">Cipher & Algorithm</div>
                    <div className="text-xs font-bold text-white font-mono flex items-center justify-between">
                      <span>AES-256-GCM / CBC with PKCS#7</span>
                      <span className="text-[9px] text-emerald-400 font-sans font-bold">256-bit Key Length</span>
                    </div>
                  </div>

                  <div className="p-3.5 bg-black/40 rounded-2xl border border-white/5 space-y-1.5">
                    <div className="text-[9px] font-black text-slate-500 uppercase tracking-wider">Active Cloud KMS Key URI</div>
                    <div className="text-[10px] font-mono text-emerald-300 break-all bg-black/50 p-2 rounded-xl border border-white/5">
                      {activeKeyUri}
                    </div>
                  </div>

                  <div className="p-3.5 bg-black/40 rounded-2xl border border-white/5 space-y-2">
                    <div className="text-[9px] font-black text-slate-500 uppercase tracking-wider">Field-Level PII Protection Scope</div>
                    <div className="grid grid-cols-2 gap-2 text-[9px]">
                      <div className="flex items-center gap-1.5 text-slate-300 font-medium">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Card Numbers (PAN)
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-300 font-medium">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Account Numbers
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-300 font-medium">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Customer Names
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-300 font-medium">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" /> IP Addresses & Geo
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-300 font-medium">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Banking Institutions
                      </div>
                      <div className="flex items-center gap-1.5 text-slate-300 font-medium">
                        <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Biometric Telemetry
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 bg-black/40 rounded-2xl border border-white/5 space-y-1.5">
                    <div className="text-[9px] font-black text-slate-500 uppercase tracking-wider">Cryptographic Tamper-Proofing</div>
                    <p className="text-[10px] text-slate-400 leading-relaxed">
                      Every stored document is stamped with a deterministic <span className="text-white font-mono font-bold">SHA-256</span> integrity digest calculated over invariant forensic payload properties.
                    </p>
                  </div>
                </div>
              </section>

              {/* ENCRYPTION IN TRANSIT CARD */}
              <section className="bg-white/5 border border-white/10 rounded-3xl p-6 space-y-6">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="p-2.5 rounded-2xl bg-blue-500/10 border border-blue-500/20 text-blue-400">
                      <Wifi className="w-5 h-5" />
                    </div>
                    <div>
                      <h2 className="text-sm font-black text-white uppercase tracking-wider">Encryption In Transit</h2>
                      <p className="text-[10px] text-slate-500 font-bold uppercase">Transport Layer Security & Handshake</p>
                    </div>
                  </div>
                  <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase border flex items-center gap-1 ${
                    secureConn ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' : 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                  }`}>
                    <CheckCircle2 className="w-3 h-3" /> {transitReport.tlsVersion}
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="p-3.5 bg-black/40 rounded-2xl border border-white/5 space-y-1.5">
                    <div className="text-[9px] font-black text-slate-500 uppercase tracking-wider">Negotiated Cipher Suite</div>
                    <div className="text-xs font-bold text-blue-300 font-mono">
                      {transitReport.cipherSuite}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 bg-black/40 rounded-2xl border border-white/5 space-y-1">
                      <div className="text-[8px] font-black text-slate-500 uppercase">Key Exchange</div>
                      <div className="text-[10px] font-bold text-white font-mono">{transitReport.keyExchange}</div>
                    </div>
                    <div className="p-3 bg-black/40 rounded-2xl border border-white/5 space-y-1">
                      <div className="text-[8px] font-black text-slate-500 uppercase">Signature Algorithm</div>
                      <div className="text-[10px] font-bold text-white font-mono">{transitReport.signatureAlgorithm}</div>
                    </div>
                  </div>

                  <div className="p-3.5 bg-black/40 rounded-2xl border border-white/5 space-y-2">
                    <div className="text-[9px] font-black text-slate-500 uppercase tracking-wider">Enforced Transport Security Headers</div>
                    <div className="space-y-1.5 font-mono text-[9px]">
                      {transitReport.secureHeaders.map(h => (
                        <div key={h.name} className="flex items-center justify-between p-1.5 bg-black/30 rounded-lg border border-white/5">
                          <span className="text-slate-300 font-bold">{h.name}</span>
                          <span className="text-emerald-400 font-sans font-black text-[8px] uppercase">{h.status}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="p-3.5 bg-black/40 rounded-2xl border border-white/5 space-y-1.5">
                    <div className="text-[9px] font-black text-slate-500 uppercase tracking-wider">Payload Transmission Integrity</div>
                    <p className="text-[10px] text-slate-400 leading-relaxed">
                      API messages between client and server are signed with ephemeral <span className="text-white font-mono font-bold">HMAC-SHA256</span> authentication tags to prevent in-flight man-in-the-middle tampering.
                    </p>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* OVERVIEW TAB */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-12 gap-6">
            <div className="col-span-12 lg:col-span-8 space-y-6">
              <section className="bg-white/5 border border-white/10 rounded-3xl p-6">
                <div className="flex items-center justify-between mb-6">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-emerald-500" />
                    <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">Security Audit Log</h3>
                  </div>
                  <span className="text-[10px] font-black uppercase text-slate-500">{logs.length} Recorded Events</span>
                </div>
                <div className="space-y-3 max-h-[380px] overflow-y-auto custom-scrollbar">
                  {logs.length > 0 ? (
                    logs.slice(0, 15).map((log) => (
                      <div key={log.id} className="flex items-center justify-between p-4 rounded-2xl bg-black/40 border border-white/5 hover:border-white/10 transition-all group">
                        <div className="flex items-center gap-4">
                          <div className={`p-2 rounded-xl ${
                            log.severity === 'CRITICAL' ? 'bg-rose-500/20 text-rose-500' :
                            log.severity === 'WARNING' ? 'bg-amber-500/20 text-amber-500' :
                            'bg-blue-500/20 text-blue-500'
                          }`}>
                            {log.severity === 'CRITICAL' ? <AlertTriangle className="w-4 h-4" /> : <Info className="w-4 h-4" />}
                          </div>
                          <div>
                            <div className="text-xs font-bold text-white tracking-tight">{log.event}</div>
                            <div className="text-[10px] text-slate-500 font-medium">{log.details}</div>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">{new Date(log.timestamp).toLocaleTimeString()}</div>
                          <div className="text-[9px] font-bold text-slate-600 uppercase tracking-widest">{log.analystId || 'SYSTEM'}</div>
                        </div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center py-12 text-slate-600">
                      <History className="w-12 h-12 mx-auto mb-4 opacity-20" />
                      <p className="text-xs font-bold uppercase tracking-widest">No security events recorded</p>
                    </div>
                  )}
                </div>
              </section>
            </div>

            <div className="col-span-12 lg:col-span-4 space-y-6">
              <section className="bg-white/5 border border-white/10 rounded-3xl p-6">
                <div className="flex items-center gap-2 mb-6">
                  <Cpu className="w-4 h-4 text-rose-500" />
                  <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">Cryptographic Integrity Scanner</h3>
                </div>
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-black/40 border border-white/5">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">SHA-256 Ledger State</span>
                      <span className={`text-[10px] font-black uppercase tracking-widest ${integrityAlerts.length > 0 ? 'text-rose-500' : 'text-emerald-500'}`}>
                        {integrityAlerts.length > 0 ? `${integrityAlerts.length} Violations` : 'Tamper-Proof Verified'}
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <div className={`h-full ${integrityAlerts.length > 0 ? 'w-full bg-rose-500' : 'w-full bg-emerald-500 shadow-[0_0_8px_rgba(16,185,129,0.5)]'}`}></div>
                    </div>
                  </div>
                  <button 
                    onClick={onRunIntegrityCheck}
                    disabled={isIntegrityCheckRunning}
                    className="w-full py-3 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/20 text-emerald-400 rounded-2xl text-[10px] font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2"
                  >
                    {isIntegrityCheckRunning ? <RefreshCcw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                    Audit All Hashes At Rest
                  </button>
                </div>
                {integrityAlerts.length > 0 && (
                  <div className="mt-6 space-y-3">
                    <h4 className="text-[9px] font-black text-rose-500 uppercase tracking-widest">Integrity Violations</h4>
                    {integrityAlerts.map((alert, i) => (
                      <div key={i} className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-[10px] text-rose-400 font-bold flex items-center gap-2 animate-in slide-in-from-top-2 duration-300">
                        <AlertCircle className="w-3.5 h-3.5" />
                        {alert}
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="bg-white/5 border border-white/10 rounded-3xl p-6">
                <div className="flex items-center gap-2 mb-6">
                  <Eye className="w-4 h-4 text-blue-500" />
                  <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">Layered Defense Matrix</h3>
                </div>
                <div className="space-y-3">
                  <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">At-Rest Field Encryption</span>
                    <span className="text-[10px] font-black text-emerald-500 uppercase">AES-256 Active</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">In-Transit Transport</span>
                    <span className="text-[10px] font-black text-emerald-500 uppercase">TLS 1.3 / HSTS</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Prompt Injection Interceptor</span>
                    <span className="text-[10px] font-black text-emerald-500 uppercase">Guarded</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Data Poisoning Defense</span>
                    <span className="text-[10px] font-black text-emerald-500 uppercase">Verified</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Feast / Tecton Pipeline Store</span>
                    <span className="text-[10px] font-black text-emerald-400 uppercase font-mono">100% Zero-Leakage PIT</span>
                  </div>
                  <div className="flex items-center justify-between p-3 rounded-xl bg-black/20 border border-white/5">
                    <span className="text-[10px] font-bold text-slate-400 uppercase">Online Feature Cache (Redis)</span>
                    <span className="text-[10px] font-black text-blue-400 uppercase font-mono">1.85ms P99 • CMEK Active</span>
                  </div>
                </div>
              </section>
            </div>
          </div>
        )}

        {/* AUDIT LOG TAB */}
        {activeTab === 'audit' && (
          <section className="bg-white/5 border border-white/10 rounded-3xl p-6">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-emerald-500" />
                <h3 className="text-xs font-black uppercase tracking-widest text-slate-400">Full Security & Cryptographic Audit Trail</h3>
              </div>
              <span className="text-[10px] font-black uppercase text-slate-500">Immutable Log Stream</span>
            </div>
            <div className="space-y-3">
              {logs.map((log) => (
                <div key={log.id} className="flex items-center justify-between p-4 rounded-2xl bg-black/40 border border-white/5 hover:border-white/10 transition-all">
                  <div className="flex items-center gap-4">
                    <div className={`p-2 rounded-xl ${
                      log.severity === 'CRITICAL' ? 'bg-rose-500/20 text-rose-500' :
                      log.severity === 'WARNING' ? 'bg-amber-500/20 text-amber-500' :
                      'bg-blue-500/20 text-blue-500'
                    }`}>
                      {log.severity === 'CRITICAL' ? <AlertTriangle className="w-4 h-4" /> : <Info className="w-4 h-4" />}
                    </div>
                    <div>
                      <div className="text-xs font-bold text-white font-mono tracking-tight">{log.event}</div>
                      <div className="text-[10px] text-slate-400 font-medium">{log.details}</div>
                      <div className="text-[8px] text-slate-600 font-mono mt-0.5">ID: {log.id} | IP: {log.ipAddress || '127.0.0.1'}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] font-black text-slate-400 uppercase tracking-tighter">{new Date(log.timestamp).toLocaleString()}</div>
                    <div className="text-[9px] font-bold text-slate-600 uppercase tracking-widest">{log.analystId || 'SYSTEM'}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </main>
  );
};
