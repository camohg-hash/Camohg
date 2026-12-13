import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { 
  AlertTriangle, 
  ShieldAlert, 
  ShieldBan, 
  Eye, 
  X, 
  Clock, 
  MapPin, 
  CreditCard,
  Globe
} from 'lucide-react';
import { SecurityAlert, TransactionStatus } from '../../types';
import { decryptTxField } from '../lib/utils';

interface RealTimeAlertToastProps {
  alerts: SecurityAlert[];
  onDismiss: (alertId: string) => void;
  onDismissAll?: () => void;
  onBlockTx: (txId: string) => void;
  onInspectTx: (alert: SecurityAlert) => void;
  autoDismissMs?: number;
}

export const RealTimeAlertToast: React.FC<RealTimeAlertToastProps> = ({
  alerts,
  onDismiss,
  onDismissAll,
  onBlockTx,
  onInspectTx,
  autoDismissMs = 7000
}) => {
  const [hoveredAlertId, setHoveredAlertId] = useState<string | null>(null);
  const [locallyDismissedIds, setLocallyDismissedIds] = useState<Set<string>>(() => new Set());
  const onDismissRef = useRef(onDismiss);

  useEffect(() => {
    onDismissRef.current = onDismiss;
  }, [onDismiss]);

  const activeAlerts = alerts.filter(a => !a.read && !locallyDismissedIds.has(a.id));
  const newestUnHoveredAlert = activeAlerts.filter(a => a.id !== hoveredAlertId).slice(-1)[0];
  const newestAlertId = newestUnHoveredAlert?.id ?? null;

  // Stable auto-dismiss timer that does not reset on unrelated parent re-renders
  useEffect(() => {
    if (!newestAlertId || autoDismissMs <= 0) return;

    const timer = setTimeout(() => {
      setLocallyDismissedIds(prev => {
        const next = new Set(prev);
        next.add(newestAlertId);
        return next;
      });
      onDismissRef.current(newestAlertId);
    }, autoDismissMs);

    return () => clearTimeout(timer);
  }, [newestAlertId, autoDismissMs]);

  const handleExitSingleAlert = (e: React.MouseEvent, alertId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setLocallyDismissedIds(prev => {
      const next = new Set(prev);
      next.add(alertId);
      return next;
    });
    if (hoveredAlertId === alertId) {
      setHoveredAlertId(null);
    }
    onDismiss(alertId);
  };

  const handleExitAllAlerts = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setLocallyDismissedIds(prev => {
      const next = new Set(prev);
      activeAlerts.forEach(a => next.add(a.id));
      return next;
    });
    setHoveredAlertId(null);
    if (onDismissAll) {
      onDismissAll();
    } else {
      activeAlerts.forEach(a => onDismiss(a.id));
    }
  };

  if (activeAlerts.length === 0) return null;

  // Show up to 3 newest active toasts
  const visibleAlerts = activeAlerts.slice(-3).reverse();

  const toastStack = (
    <div
      id="realtime-alert-toast-stack"
      data-testid="realtime-alert-toast-stack"
      className="fixed bottom-6 right-6 z-[170] flex flex-col gap-3 max-w-md w-[calc(100vw-3rem)] sm:w-full pointer-events-none"
    >
      {activeAlerts.length > 1 && (
        <div className="flex justify-end pointer-events-auto">
          <button
            id="btn-dismiss-all-alert-toasts"
            data-testid="btn-dismiss-all-alert-toasts"
            type="button"
            onClick={handleExitAllAlerts}
            className="px-3 py-1.5 rounded-xl bg-[#0b0f19]/95 hover:bg-rose-500/20 border border-white/15 hover:border-rose-500/40 text-[10px] font-black uppercase tracking-wider text-slate-200 hover:text-white flex items-center gap-1.5 shadow-xl backdrop-blur-xl transition-all cursor-pointer active:scale-95"
            title="Dismiss all active alerts"
          >
            <X className="w-3.5 h-3.5 text-rose-400" />
            <span>Dismiss All Alerts ({activeAlerts.length})</span>
          </button>
        </div>
      )}

      {visibleAlerts.map(alert => {
        const tx = alert.transaction;
        const score = alert.riskScore ?? tx?.score ?? 85;
        const isCritical = score >= 85 || alert.type === TransactionStatus.BLOCKED;
        const isHigh = score >= 70 && score < 85;

        const borderColor = isCritical 
          ? 'border-rose-500/50 shadow-rose-500/20' 
          : isHigh 
            ? 'border-amber-500/50 shadow-amber-500/20' 
            : 'border-blue-500/50 shadow-blue-500/20';

        const badgeBg = isCritical 
          ? 'bg-rose-500/20 text-rose-400 border-rose-500/30' 
          : isHigh 
            ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' 
            : 'bg-blue-500/20 text-blue-400 border-blue-500/30';

        return (
          <div
            key={alert.id}
            onMouseEnter={() => setHoveredAlertId(alert.id)}
            onMouseLeave={() => setHoveredAlertId(null)}
            className={`pointer-events-auto bg-[#0b0f19]/95 backdrop-blur-xl border ${borderColor} rounded-2xl p-4 shadow-2xl transition-all duration-300 animate-in slide-in-from-bottom-5 fade-in relative overflow-hidden group`}
          >
            {/* Countdown progress line */}
            <div className="absolute top-0 left-0 right-0 h-1 bg-white/5 overflow-hidden pointer-events-none">
              <div 
                className={`h-full ${isCritical ? 'bg-rose-500' : isHigh ? 'bg-amber-500' : 'bg-blue-500'} transition-all duration-300`}
                style={{
                  width: hoveredAlertId === alert.id ? '100%' : '100%',
                  animation: hoveredAlertId === alert.id ? 'none' : `shrink ${autoDismissMs}ms linear forwards`
                }}
              />
            </div>

            {/* Header / Meta */}
            <div className="flex items-center justify-between gap-2 mb-2 relative z-10">
              <div className="flex items-center gap-2">
                <div className={`p-1.5 rounded-lg border ${badgeBg}`}>
                  {isCritical ? <ShieldAlert className="w-4 h-4 text-rose-400 animate-pulse" /> : <AlertTriangle className="w-4 h-4 text-amber-400" />}
                </div>
                <div>
                  <span className={`text-[10px] font-black uppercase tracking-widest ${isCritical ? 'text-rose-400' : isHigh ? 'text-amber-400' : 'text-blue-400'}`}>
                    {isCritical ? 'CRITICAL THREAT DETECTED' : 'SUSPICIOUS ACTIVITY ALERT'}
                  </span>
                  <div className="text-[9px] text-slate-500 font-mono flex items-center gap-1">
                    <Clock className="w-2.5 h-2.5" /> {alert.timestamp || 'Just Now'}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  id={`btn-dismiss-alert-toast-${alert.id}`}
                  data-testid="btn-dismiss-alert-toast"
                  type="button"
                  onClick={e => handleExitSingleAlert(e, alert.id)}
                  aria-label="Exit Alert"
                  className="p-1.5 text-slate-300 hover:text-white bg-white/5 hover:bg-rose-500/25 border border-white/10 hover:border-rose-500/40 rounded-lg transition-all cursor-pointer active:scale-95 relative z-20"
                  title="Exit / Dismiss Alert"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Transaction Data Card */}
            {tx && (
              <div className="bg-black/50 border border-white/5 rounded-xl p-3 mb-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-mono text-slate-300 font-bold flex items-center gap-1">
                    <CreditCard className="w-3.5 h-3.5 text-slate-500" /> {tx.id}
                  </span>
                  <span className="font-black text-white font-mono text-sm">
                    ${tx.amount.toLocaleString(undefined, { minimumFractionDigits: 2 })}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[10px] text-slate-400 font-medium">
                  <div className="truncate flex items-center gap-1">
                    <span className="text-slate-500">Merchant:</span>
                    <span className="text-slate-200 truncate">{tx.merchant}</span>
                  </div>
                  <div className="truncate flex items-center gap-1 justify-end">
                    <MapPin className="w-2.5 h-2.5 text-blue-400" />
                    <span className="text-slate-200 truncate">{decryptTxField(tx, 'location') || 'Remote'}</span>
                  </div>
                  <div className="truncate flex items-center gap-1 col-span-2 text-[9px] font-mono text-emerald-400">
                    <Globe className="w-2.5 h-2.5 text-emerald-400" />
                    <span>IP: {decryptTxField(tx, 'ipAddress') || '192.168.1.1'}</span>
                    <span className="text-slate-500">•</span>
                    <Clock className="w-2.5 h-2.5 text-amber-400" />
                    <span className="text-amber-400/90">{tx.time ? `${tx.date || ''} ${tx.time}` : new Date(tx.timestamp).toLocaleTimeString()}</span>
                  </div>
                </div>

                {/* Risk Reasons Tag */}
                {tx.reasons && tx.reasons.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1 border-t border-white/5">
                    {tx.reasons.slice(0, 2).map((r, i) => (
                      <span key={i} className="text-[9px] bg-rose-500/10 text-rose-300 border border-rose-500/20 px-1.5 py-0.5 rounded font-mono truncate max-w-full">
                        • {r}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Risk Score Pill & Quick Actions */}
            <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/5">
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-slate-400">Risk Score:</span>
                <span className={`text-xs font-black font-mono px-2 py-0.5 rounded-full border ${badgeBg}`}>
                  {score}%
                </span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onInspectTx(alert)}
                  className="px-2.5 py-1.5 bg-white/5 hover:bg-white/10 text-slate-200 border border-white/10 rounded-lg text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 transition-all active:scale-95"
                >
                  <Eye className="w-3 h-3 text-blue-400" /> Inspect
                </button>
                {tx && tx.status !== TransactionStatus.BLOCKED && (
                  <button
                    type="button"
                    onClick={() => onBlockTx(tx.id)}
                    className="px-2.5 py-1.5 bg-rose-600 hover:bg-rose-500 text-white rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center gap-1 transition-all active:scale-95 shadow-md shadow-rose-600/30"
                  >
                    <ShieldBan className="w-3 h-3" /> Freeze
                  </button>
                )}
              </div>
            </div>

          </div>
        );
      })}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(toastStack, document.body) : toastStack;
};
