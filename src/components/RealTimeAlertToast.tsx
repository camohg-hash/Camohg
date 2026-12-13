import React from "react";
import { AlertOctagon, ExternalLink, X } from "lucide-react";

export interface ActiveToastAlert {
  id: string;
  title: string;
  detail: string;
  severity: "CRITICAL" | "HIGH" | "INFO";
  transactionId?: string;
}

interface RealTimeAlertToastProps {
  alerts: ActiveToastAlert[];
  onDismiss: (id: string) => void;
  onInspectTransaction?: (txId: string) => void;
}

export const RealTimeAlertToast: React.FC<RealTimeAlertToastProps> = ({
  alerts,
  onDismiss,
  onInspectTransaction,
}) => {
  if (alerts.length === 0) return null;

  return (
    <div
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[90] flex flex-col gap-2.5 max-w-md w-[calc(100vw-2.5rem)]"
    >
      {alerts.slice(0, 3).map((alert) => {
        const borderAccent =
          alert.severity === "CRITICAL"
            ? "border-rose-500/50 bg-slate-950/95"
            : alert.severity === "HIGH"
            ? "border-amber-500/50 bg-slate-950/95"
            : "border-emerald-500/40 bg-slate-950/95";

        return (
          <div
            key={alert.id}
            role="status"
            className={`rounded-xl border shadow-2xl backdrop-blur-xl p-3.5 flex items-start gap-3 ${borderAccent}`}
          >
            <AlertOctagon
              className={`w-4 h-4 shrink-0 mt-0.5 ${
                alert.severity === "CRITICAL"
                  ? "text-rose-400"
                  : alert.severity === "HIGH"
                  ? "text-amber-400"
                  : "text-emerald-400"
              }`}
            />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold text-white truncate">{alert.title}</div>
              <p className="text-[11px] text-slate-300 mt-0.5 line-clamp-2">{alert.detail}</p>
              {alert.transactionId && onInspectTransaction && (
                <button
                  type="button"
                  onClick={() => {
                    onInspectTransaction(alert.transactionId!);
                    onDismiss(alert.id);
                  }}
                  className="mt-1.5 text-[11px] font-mono text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
                >
                  <ExternalLink className="w-3 h-3" /> Inspect {alert.transactionId}
                </button>
              )}
            </div>
            <button
              type="button"
              data-testid="btn-dismiss-alert"
              onClick={() => onDismiss(alert.id)}
              aria-label="Dismiss alert"
              title="Dismiss alert"
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
