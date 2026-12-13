import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  Bell, 
  X, 
  ShieldAlert, 
  ShieldCheck,
  AlertTriangle, 
  CheckCircle2, 
  Trash2, 
  Sliders, 
  Search, 
  ShieldBan, 
  Eye, 
  Clock, 
  Check,
  Globe,
  MapPin
} from 'lucide-react';
import { SecurityAlert, TransactionStatus } from '../../types';
import { decryptTxField } from '../lib/utils';

interface NotificationCenterProps {
  alerts: SecurityAlert[];
  onAcknowledgeAlert: (alertId: string) => void;
  onDismissAlert?: (alertId: string) => void;
  onAcknowledgeAll: () => void;
  onClearAll: () => void;
  onBlockTx: (txId: string) => void;
  onInspectTx: (alert: SecurityAlert) => void;
  alertThreshold: number;
  onChangeAlertThreshold: (threshold: number) => void;
  onTriggerTestAlert: () => void;
}

export const NotificationCenter: React.FC<NotificationCenterProps> = ({
  alerts,
  onAcknowledgeAlert,
  onDismissAlert,
  onAcknowledgeAll,
  onClearAll,
  onBlockTx,
  onInspectTx,
  alertThreshold,
  onChangeAlertThreshold,
  onTriggerTestAlert
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'all' | 'unread' | 'critical' | 'high'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [showSettings, setShowSettings] = useState(false);

  // Close Alert Stream drawer when pressing Escape
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  const unreadCount = alerts.filter(a => !a.read && !a.acknowledged).length;

  const filteredAlerts = useMemo(() => {
    return alerts.filter(alert => {
      const tx = alert.transaction;
      const score = alert.riskScore ?? tx?.score ?? 70;
      
      // Tab filter
      if (activeTab === 'unread' && (alert.read || alert.acknowledged)) return false;
      if (activeTab === 'critical' && score < 85 && alert.type !== TransactionStatus.BLOCKED) return false;
      if (activeTab === 'high' && (score < 65 || score >= 85)) return false;

      // Search filter
      if (!searchTerm) return true;
      const term = searchTerm.toLowerCase();
      const txIdMatch = tx?.id?.toLowerCase().includes(term);
      const merchantMatch = tx?.merchant?.toLowerCase().includes(term);
      const userMatch = tx?.userId?.toLowerCase().includes(term);
      const reasonMatch = tx?.reasons?.some(r => r.toLowerCase().includes(term));
      const msgMatch = alert.message?.toLowerCase().includes(term);

      return txIdMatch || merchantMatch || userMatch || reasonMatch || msgMatch;
    });
  }, [alerts, activeTab, searchTerm]);

  const handleCloseDrawer = (e?: React.MouseEvent) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setIsOpen(false);
  };

  const drawerMarkup = isOpen ? (
    <div
      id="alert-stream-overlay"
      data-testid="alert-stream-overlay"
      onClick={handleCloseDrawer}
      className="fixed inset-0 z-[180] flex justify-end bg-black/60 backdrop-blur-sm animate-in fade-in duration-200"
    >
      <div 
        id="alert-stream-drawer"
        data-testid="alert-stream-drawer"
        className="w-full max-w-md bg-[#0a0d14] border-l border-white/10 h-full shadow-2xl flex flex-col animate-in slide-in-from-right duration-300 relative"
        onClick={e => e.stopPropagation()}
      >
        
        {/* Drawer Header */}
        <div className="p-5 border-b border-white/10 bg-black/40 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-rose-500/10 border border-rose-500/20 rounded-xl text-rose-400">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                Alert Stream
                {unreadCount > 0 && (
                  <span className="text-[9px] bg-rose-500/20 text-rose-400 border border-rose-500/30 px-2 py-0.5 rounded-full font-mono">
                    {unreadCount} UNREAD
                  </span>
                )}
              </h3>
              <p className="text-[10px] text-slate-400 font-mono">Real-time fraud interdiction pipeline</p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowSettings(!showSettings)}
              className={`p-2 rounded-xl border transition-all cursor-pointer ${
                showSettings 
                  ? 'bg-emerald-500 text-black border-emerald-500' 
                  : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
              }`}
              title="Alert Settings & Thresholds"
            >
              <Sliders className="w-4 h-4" />
            </button>
            <button
              id="btn-close-alert-stream"
              data-testid="btn-close-alert-stream"
              type="button"
              onClick={handleCloseDrawer}
              aria-label="Exit Alerts"
              title="Exit Alerts (Esc)"
              className="p-2 text-slate-300 hover:text-white bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/40 rounded-xl transition-all cursor-pointer active:scale-95"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

            {/* Threshold Settings Drawer Banner */}
            {showSettings && (
              <div className="p-4 bg-[#070b14] border-b border-white/10 animate-in slide-in-from-top-2 duration-200 space-y-3">
                <div className="flex items-center justify-between pb-2 border-b border-white/5">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-xs font-bold text-white uppercase tracking-wider">Alert Sensitivity</span>
                  </div>
                  <button
                    type="button"
                    onClick={onTriggerTestAlert}
                    className="px-2.5 py-1 bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 rounded-lg text-[9px] font-mono font-bold uppercase tracking-wider transition-all flex items-center gap-1"
                    title="Dispatch test security alert"
                  >
                    Test Alert Trigger
                  </button>
                </div>
                
                {onChangeAlertThreshold && alertThreshold !== undefined && (
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center justify-between">
                      <label className="text-[10px] font-mono text-slate-300">
                        Minimum Risk Score Trigger Threshold:
                      </label>
                      <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        {alertThreshold}% Risk
                      </span>
                    </div>

                    <input
                      type="range"
                      min={30}
                      max={95}
                      step={5}
                      value={alertThreshold}
                      onChange={(e) => onChangeAlertThreshold(Number(e.target.value))}
                      className="w-full accent-emerald-500 cursor-pointer h-1.5 bg-slate-900 rounded-lg border border-white/10"
                    />

                    <div className="flex justify-between text-[8px] font-mono text-slate-500">
                      <span>30% (High Frequency)</span>
                      <span>65% (Balanced)</span>
                      <span>95% (Critical Only)</span>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Filter Tabs & Search Bar */}
            <div className="p-4 border-b border-white/10 space-y-3 bg-black/20">
              <div className="flex bg-white/5 p-1 rounded-xl border border-white/5 text-[10px] font-bold">
                <button
                  onClick={() => setActiveTab('all')}
                  className={`flex-1 py-1.5 rounded-lg transition-all ${activeTab === 'all' ? 'bg-emerald-500 text-black font-black' : 'text-slate-400 hover:text-white'}`}
                >
                  All ({alerts.length})
                </button>
                <button
                  onClick={() => setActiveTab('unread')}
                  className={`flex-1 py-1.5 rounded-lg transition-all ${activeTab === 'unread' ? 'bg-rose-500 text-white font-black' : 'text-slate-400 hover:text-white'}`}
                >
                  Unread ({unreadCount})
                </button>
                <button
                  onClick={() => setActiveTab('critical')}
                  className={`flex-1 py-1.5 rounded-lg transition-all ${activeTab === 'critical' ? 'bg-amber-500 text-black font-black' : 'text-slate-400 hover:text-white'}`}
                >
                  Critical
                </button>
              </div>

              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder="Filter by TXID, Merchant, Reason..."
                  className="w-full bg-black/40 border border-white/10 rounded-xl py-2 pl-9 pr-3 text-xs text-white placeholder:text-slate-600 outline-none focus:border-emerald-500/50"
                />
                {searchTerm && (
                  <button onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white">
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
                <button
                  onClick={onAcknowledgeAll}
                  disabled={unreadCount === 0}
                  className="hover:text-emerald-400 font-bold uppercase tracking-wider flex items-center gap-1 disabled:opacity-40 transition-colors"
                >
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" /> Acknowledge All
                </button>
                <button
                  onClick={onClearAll}
                  disabled={alerts.length === 0}
                  className="hover:text-rose-400 font-bold uppercase tracking-wider flex items-center gap-1 disabled:opacity-40 transition-colors"
                >
                  <Trash2 className="w-3 h-3 text-rose-400" /> Clear Stream
                </button>
              </div>
            </div>

            {/* Alert Items Stream List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
              {filteredAlerts.length === 0 ? (
                <div className="text-center py-16 text-slate-600 space-y-3">
                  <ShieldCheck className="w-10 h-10 mx-auto text-emerald-500/30" />
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-500">No matching alerts found</p>
                  <p className="text-[10px] text-slate-600">All transaction feeds normal & verified safe.</p>
                </div>
              ) : (
                filteredAlerts.map(alert => {
                  const tx = alert.transaction;
                  const score = alert.riskScore ?? tx?.score ?? 70;
                  const isCritical = score >= 85 || alert.type === TransactionStatus.BLOCKED;

                  const isAck = alert.acknowledged || alert.read;

                  return (
                    <div
                      key={alert.id}
                      className={`p-4 rounded-2xl border transition-all space-y-3 relative ${
                        isAck 
                          ? 'bg-black/30 border-white/5 opacity-70' 
                          : isCritical 
                            ? 'bg-rose-500/10 border-rose-500/30 shadow-lg shadow-rose-500/5' 
                            : 'bg-amber-500/10 border-amber-500/30 shadow-lg shadow-amber-500/5'
                      }`}
                    >
                      {/* Top Bar */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <div className={`p-1 rounded ${isCritical ? 'bg-rose-500/20 text-rose-400' : 'bg-amber-500/20 text-amber-400'}`}>
                            {isCritical ? <ShieldAlert className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
                          </div>
                          <span className={`text-[10px] font-black font-mono px-2 py-0.5 rounded-full border ${
                            isCritical ? 'bg-rose-500/20 text-rose-300 border-rose-500/30' : 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                          }`}>
                            SCORE {score}%
                          </span>
                        </div>

                        <div className="flex items-center gap-2 text-[9px] font-mono text-slate-500">
                          <span className="flex items-center gap-1">
                            <Clock className="w-3 h-3" /> {alert.timestamp}
                          </span>
                          <button
                            type="button"
                            onClick={e => {
                              e.stopPropagation();
                              if (onDismissAlert) {
                                onDismissAlert(alert.id);
                              } else {
                                onAcknowledgeAlert(alert.id);
                              }
                            }}
                            aria-label="Dismiss Alert"
                            title="Dismiss Alert"
                            className="p-1 text-slate-400 hover:text-white hover:bg-rose-500/20 rounded-lg transition-colors cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Transaction Summary Card */}
                      {tx && (
                        <div className="bg-black/40 border border-white/5 rounded-xl p-2.5 space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="font-mono text-white font-bold">{tx.id}</span>
                            <span className="font-black text-emerald-400 font-mono">${tx.amount?.toLocaleString()}</span>
                          </div>
                          <div className="text-[10px] text-slate-400 flex justify-between">
                            <span>User: <strong className="text-slate-200">{tx.userId}</strong></span>
                            <span>Merchant: <strong className="text-slate-200">{tx.merchant}</strong></span>
                          </div>
                          <div className="text-[9px] text-slate-400 flex items-center justify-between font-mono pt-1 border-t border-white/5">
                            <span className="flex items-center gap-1 text-emerald-400">
                              <Globe className="w-2.5 h-2.5" /> {decryptTxField(tx, 'ipAddress')}
                            </span>
                            <span className="flex items-center gap-1 text-blue-400">
                              <MapPin className="w-2.5 h-2.5" /> {decryptTxField(tx, 'location')}
                            </span>
                          </div>
                          {tx.reasons && tx.reasons.length > 0 && (
                            <div className="text-[9px] text-rose-400 font-mono italic pt-1 border-t border-white/5">
                              Reason: {tx.reasons.join(', ')}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Actions */}
                      <div className="flex items-center justify-between pt-1">
                        <button
                          onClick={() => onAcknowledgeAlert(alert.id)}
                          className={`text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                            isAck ? 'text-slate-500' : 'text-emerald-400 hover:underline'
                          }`}
                        >
                          <Check className="w-3 h-3" /> {isAck ? 'Acknowledged' : 'Acknowledge'}
                        </button>

                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => {
                              onInspectTx(alert);
                              setIsOpen(false);
                            }}
                            className="px-2.5 py-1 bg-white/5 hover:bg-white/10 text-slate-200 rounded-lg text-[9px] font-bold uppercase tracking-wider flex items-center gap-1 transition-all"
                          >
                            <Eye className="w-3 h-3 text-blue-400" /> Inspect
                          </button>
                          {tx && tx.status !== TransactionStatus.BLOCKED && (
                            <button
                              onClick={() => onBlockTx(tx.id)}
                              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-[9px] font-black uppercase tracking-wider flex items-center gap-1 transition-all"
                            >
                              <ShieldBan className="w-3 h-3" /> Interdict
                            </button>
                          )}
                        </div>
                      </div>

                    </div>
                  );
                })
              )}
            </div>

            {/* Footer */}
            <div className="p-3 border-t border-white/10 bg-black/40 text-center">
              <span className="text-[9px] font-mono text-slate-500 uppercase tracking-widest">
                DEFINE A+ REAL-TIME INTERDICTION AGENT ACTIVE
              </span>
            </div>

          </div>
        </div>
  ) : null;

  return (
    <>
      {/* Header Notification Bell Toggle Button */}
      <div className="relative">
        <button
          id="btn-open-alert-stream"
          data-testid="btn-open-alert-stream"
          type="button"
          onClick={() => setIsOpen(prev => !prev)}
          className={`relative p-2.5 rounded-xl border transition-all active:scale-95 cursor-pointer ${
            unreadCount > 0 
              ? 'bg-rose-500/10 border-rose-500/40 text-rose-400 hover:bg-rose-500/20' 
              : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
          }`}
          title="Real-Time Suspicious Alert Feed"
        >
          <Bell className="w-5 h-5" />
          
          {unreadCount > 0 && (
            <>
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 text-black font-black text-[10px] rounded-full flex items-center justify-center shadow-lg shadow-rose-500/50 animate-pulse">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
              <span className="absolute -top-1 -right-1 w-5 h-5 bg-rose-500 rounded-full animate-ping opacity-75 pointer-events-none" />
            </>
          )}
        </button>
      </div>

      {/* Portaled Sliding Drawer Overlay & Panel (escapes header backdrop-blur stacking context) */}
      {drawerMarkup && (typeof document !== 'undefined' ? createPortal(drawerMarkup, document.body) : drawerMarkup)}
    </>
  );
};
