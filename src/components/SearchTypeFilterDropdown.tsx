import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  CreditCard, 
  Globe, 
  Landmark, 
  ArrowLeftRight, 
  Banknote, 
  Smartphone, 
  KeyRound, 
  Check, 
  Filter, 
  Sparkles, 
  CornerDownLeft, 
  AlertTriangle, 
  ShieldAlert, 
  RotateCcw,
  Zap,
  History,
  Clock,
  Trash2,
  X,
  ArrowUpRight,
  Layers
} from 'lucide-react';
import { Transaction, TransactionStatus } from '../../types';
import { SiemEvent } from '../lib/siemEngine';

export interface SearchHistoryEntry {
  id: string;
  query: string;
  timestamp: number;
  resultCount?: number;
}

const STORAGE_KEY_SEARCH_HISTORY = 'fraud_guard_search_history_v1';
const MAX_HISTORY_ITEMS = 10;

const DEFAULT_SEED_SEARCHES: SearchHistoryEntry[] = [
  { id: 'seed-1', query: 'Wire Transfer', timestamp: Date.now() - 1000 * 60 * 12 },
  { id: 'seed-2', query: 'score:critical', timestamp: Date.now() - 1000 * 60 * 45 },
  { id: 'seed-3', query: 'Shell Offshore', timestamp: Date.now() - 1000 * 60 * 120 },
  { id: 'seed-4', query: 'Confirmed Fraud', timestamp: Date.now() - 1000 * 60 * 360 }
];

export function loadSearchHistory(): SearchHistoryEntry[] {
  try {
    const data = localStorage.getItem(STORAGE_KEY_SEARCH_HISTORY);
    if (data === null) {
      // First visit - seed with common realistic forensic searches
      try {
        localStorage.setItem(STORAGE_KEY_SEARCH_HISTORY, JSON.stringify(DEFAULT_SEED_SEARCHES));
      } catch (err) {
        console.warn('Could not initialize search history storage:', err);
      }
      return DEFAULT_SEED_SEARCHES;
    }
    const parsed = JSON.parse(data);
    if (Array.isArray(parsed)) {
      return parsed.slice(0, MAX_HISTORY_ITEMS);
    }
    return [];
  } catch {
    return [];
  }
}

export function saveSearchToStorage(query: string, resultCount?: number): SearchHistoryEntry[] {
  const trimmed = query.trim();
  if (!trimmed) return loadSearchHistory();

  try {
    const current = loadSearchHistory();
    // Remove duplicates (case-insensitive)
    const filtered = current.filter(item => item.query.toLowerCase() !== trimmed.toLowerCase());
    const newEntry: SearchHistoryEntry = {
      id: `${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
      query: trimmed,
      timestamp: Date.now(),
      resultCount
    };
    const updated = [newEntry, ...filtered].slice(0, MAX_HISTORY_ITEMS);
    localStorage.setItem(STORAGE_KEY_SEARCH_HISTORY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}

export function removeSearchFromStorage(idOrQuery: string): SearchHistoryEntry[] {
  try {
    const current = loadSearchHistory();
    const updated = current.filter(item => item.id !== idOrQuery && item.query.toLowerCase() !== idOrQuery.toLowerCase());
    localStorage.setItem(STORAGE_KEY_SEARCH_HISTORY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}

export function clearSearchHistoryStorage(): void {
  try {
    localStorage.setItem(STORAGE_KEY_SEARCH_HISTORY, JSON.stringify([]));
  } catch (err) {
    console.warn('Could not clear search history storage:', err);
  }
}

function formatRelativeTime(timestamp: number): string {
  const diffMs = Date.now() - timestamp;
  const diffSecs = Math.floor(diffMs / 1000);
  const diffMins = Math.floor(diffSecs / 60);
  const diffHours = Math.floor(diffMins / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (diffSecs < 30) return 'Just now';
  if (diffSecs < 60) return `${diffSecs}s ago`;
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays === 1) return 'Yesterday';
  return `${diffDays}d ago`;
}

/**
 * Extracts normalized search terms from free-text or structured tokens (e.g., ip:185.220, source:ledger)
 * for case-insensitive result highlighting without dynamic regex construction.
 */
function extractHighlightTerms(rawQuery: string): string[] {
  const trimmed = rawQuery.trim();
  if (!trimmed) return [];

  const termSet = new Set<string>();
  const rawTokens = trimmed.split(/\s+/).filter(Boolean);

  for (const rawToken of rawTokens) {
    const lower = rawToken.toLowerCase();
    // Skip numeric comparison expressions such as risk>=80
    if (
      lower.startsWith('risk>=') ||
      lower.startsWith('risk<=') ||
      lower.startsWith('risk>') ||
      lower.startsWith('risk<') ||
      lower.startsWith('risk=')
    ) {
      continue;
    }

    const colonIdx = lower.indexOf(':');
    if (colonIdx > 0 && colonIdx < lower.length - 1) {
      const valuePart = lower.slice(colonIdx + 1).trim();
      if (valuePart.length >= 2) {
        termSet.add(valuePart);
      }
    } else if (lower.length >= 1) {
      termSet.add(lower);
    }
  }

  // Sort longest-first so longer matches take precedence
  return Array.from(termSet).sort((a, b) => b.length - a.length);
}

/**
 * Linear-time, ReDoS-safe highlighter returning React nodes with bolded <mark> spans.
 */
function renderHighlightedText(text: string, terms: string[]): React.ReactNode {
  if (!text || terms.length === 0) return text;

  const lowerText = text.toLowerCase();
  const ranges: Array<[number, number]> = [];

  for (const term of terms) {
    if (!term) continue;
    let startIdx = 0;
    while (startIdx < lowerText.length) {
      const matchIdx = lowerText.indexOf(term, startIdx);
      if (matchIdx === -1) break;
      ranges.push([matchIdx, matchIdx + term.length]);
      startIdx = matchIdx + term.length;
    }
  }

  if (ranges.length === 0) return text;

  // Sort by start index ascending and merge overlapping intervals
  ranges.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const merged: Array<[number, number]> = [];
  for (const [start, end] of ranges) {
    const last = merged[merged.length - 1];
    if (!last || start > last[1]) {
      merged.push([start, end]);
    } else if (end > last[1]) {
      last[1] = end;
    }
  }

  const nodes: React.ReactNode[] = [];
  let cursor = 0;

  for (let i = 0; i < merged.length; i++) {
    const [start, end] = merged[i];
    if (start > cursor) {
      nodes.push(text.slice(cursor, start));
    }
    nodes.push(
      <mark
        key={`${start}-${end}-${i}`}
        className="bg-emerald-500/25 text-emerald-200 font-bold rounded-[3px] px-0.5 ring-1 ring-emerald-400/30"
      >
        {text.slice(start, end)}
      </mark>
    );
    cursor = end;
  }

  if (cursor < text.length) {
    nodes.push(text.slice(cursor));
  }

  return nodes;
}

export interface TransactionTypeItem {
  id: string;
  name: string;
  category: string;
  description: string;
  icon: React.ElementType;
  color: string;
  bgColor: string;
  borderColor: string;
}

export const COMMON_TRANSACTION_TYPES: TransactionTypeItem[] = [
  {
    id: 'e-Commerce',
    name: 'e-Commerce',
    category: 'Digital / CNP',
    description: 'Online purchases, web checkouts, and card-not-present digital transactions',
    icon: Globe,
    color: 'text-blue-400',
    bgColor: 'bg-blue-500/10',
    borderColor: 'border-blue-500/25'
  },
  {
    id: 'PoS',
    name: 'PoS (Point of Sale)',
    category: 'Card Present / In-Store',
    description: 'Physical EMV chip, contactless NFC, and in-store merchant terminal swipes',
    icon: CreditCard,
    color: 'text-emerald-400',
    bgColor: 'bg-emerald-500/10',
    borderColor: 'border-emerald-500/25'
  },
  {
    id: 'Wire Transfer',
    name: 'Wire Transfer',
    category: 'High-Value Settlement',
    description: 'High-value domestic RTGS and international SWIFT cross-border wires',
    icon: Landmark,
    color: 'text-amber-400',
    bgColor: 'bg-amber-500/10',
    borderColor: 'border-amber-500/25'
  },
  {
    id: 'ACH',
    name: 'ACH Payment',
    category: 'Clearing House',
    description: 'Automated Clearing House direct debits, payroll deposits, and recurring batches',
    icon: ArrowLeftRight,
    color: 'text-indigo-400',
    bgColor: 'bg-indigo-500/10',
    borderColor: 'border-indigo-500/25'
  },
  {
    id: 'ATM Withdrawal',
    name: 'ATM Withdrawal',
    category: 'Cash Dispenser',
    description: 'Physical cash dispenser withdrawals, ATM pin debit, and balance inquiries',
    icon: Banknote,
    color: 'text-purple-400',
    bgColor: 'bg-purple-500/10',
    borderColor: 'border-purple-500/25'
  },
  {
    id: 'P2P Transfer',
    name: 'P2P Transfer',
    category: 'Peer-to-Peer',
    description: 'Mobile wallet instant transfers, peer splits, and instant payment rails',
    icon: Smartphone,
    color: 'text-cyan-400',
    bgColor: 'bg-cyan-500/10',
    borderColor: 'border-cyan-500/25'
  },
  {
    id: 'Logins',
    name: 'Authentication Events',
    category: 'Identity & Access',
    description: 'User access sessions, credential verification, and portal login telemetry',
    icon: KeyRound,
    color: 'text-rose-400',
    bgColor: 'bg-rose-500/10',
    borderColor: 'border-rose-500/25'
  }
];

interface SearchTypeFilterDropdownProps {
  isOpen: boolean;
  onClose: () => void;
  transactions: Transaction[];
  selectedTypes: string[];
  onToggleType: (type: string) => void;
  onSelectExactType: (type: string) => void;
  onClearTypes: () => void;
  onApplySearchPreset?: (query: string) => void;
  currentSearchTerm: string;
  matchingEvents?: SiemEvent[];
  totalMatchingEvents?: number;
  searchExecutionMs?: number;
  onSelectEvent?: (event: SiemEvent) => void;
  onOpenAllInSiem?: (query: string) => void;
}

export const SearchTypeFilterDropdown: React.FC<SearchTypeFilterDropdownProps> = ({
  isOpen,
  onClose,
  transactions,
  selectedTypes,
  onToggleType,
  onSelectExactType,
  onClearTypes,
  onApplySearchPreset,
  currentSearchTerm,
  matchingEvents = [],
  totalMatchingEvents = 0,
  searchExecutionMs,
  onSelectEvent,
  onOpenAllInSiem
}) => {
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);
  const [historyItems, setHistoryItems] = useState<SearchHistoryEntry[]>(() => loadSearchHistory());

  // Re-read storage on window storage event (e.g. cross-tab or updates)
  useEffect(() => {
    const handleStorageChange = () => {
      setHistoryItems(loadSearchHistory());
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const handleSelectHistoryQuery = useCallback((query: string) => {
    // Move query to top of history
    const updated = saveSearchToStorage(query);
    setHistoryItems(updated);
    if (onApplySearchPreset) {
      onApplySearchPreset(query);
    }
    onClose();
  }, [onApplySearchPreset, onClose]);

  const handleDeleteHistoryItem = useCallback((e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const updated = removeSearchFromStorage(id);
    setHistoryItems(updated);
  }, []);

  const handleClearAllHistory = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    clearSearchHistoryStorage();
    setHistoryItems([]);
  }, []);

  // Compute live counts and threat stats for each transaction type
  const typeStats = useMemo(() => {
    const counts: Record<string, { total: number; highRisk: number; blocked: number }> = {};
    
    COMMON_TRANSACTION_TYPES.forEach(t => {
      counts[t.id] = { total: 0, highRisk: 0, blocked: 0 };
    });

    transactions.forEach(tx => {
      const typeKey = tx.type || (tx.activityType === 'login' ? 'Logins' : '');
      if (typeKey && counts[typeKey]) {
        counts[typeKey].total += 1;
        if (tx.score >= 70 || tx.status === TransactionStatus.FLAGGED) {
          counts[typeKey].highRisk += 1;
        }
        if (tx.status === TransactionStatus.BLOCKED) {
          counts[typeKey].blocked += 1;
        }
      } else if (tx.activityType === 'login' && counts['Logins']) {
        counts['Logins'].total += 1;
      }
    });

    return counts;
  }, [transactions]);

  // Filter types if user is currently typing something in search
  const filteredTypes = useMemo(() => {
    if (!currentSearchTerm || currentSearchTerm.trim() === '') {
      return COMMON_TRANSACTION_TYPES;
    }
    const q = currentSearchTerm.toLowerCase().trim();
    const matches = COMMON_TRANSACTION_TYPES.filter(t => 
      t.name.toLowerCase().includes(q) || 
      t.category.toLowerCase().includes(q) ||
      t.description.toLowerCase().includes(q) ||
      t.id.toLowerCase().includes(q)
    );
    return matches.length > 0 ? matches : COMMON_TRANSACTION_TYPES;
  }, [currentSearchTerm]);

  // Filter matching history items if searching
  const matchingHistoryItems = useMemo(() => {
    if (!currentSearchTerm || currentSearchTerm.trim() === '') {
      return historyItems;
    }
    const q = currentSearchTerm.toLowerCase().trim();
    return historyItems.filter(h => h.query.toLowerCase().includes(q));
  }, [historyItems, currentSearchTerm]);

  const highlightTerms = useMemo(
    () => extractHighlightTerms(currentSearchTerm),
    [currentSearchTerm]
  );

  // Reset keyboard highlight whenever the user changes their search query or reopens
  useEffect(() => {
    setHighlightedIndex(-1);
  }, [currentSearchTerm, isOpen]);

  // Ensure highlighted index stays in valid range (-1 means user is typing a custom search)
  const safeHighlightedIndex =
    highlightedIndex >= 0 && highlightedIndex < filteredTypes.length ? highlightedIndex : -1;

  // Keyboard navigation within dropdown (only hijacks Enter if user explicitly pressed ArrowUp/ArrowDown)
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setHighlightedIndex(prev => (prev < 0 ? 0 : (prev + 1) % filteredTypes.length));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setHighlightedIndex(prev => (prev <= 0 ? filteredTypes.length - 1 : prev - 1));
      } else if (e.key === 'Enter' && safeHighlightedIndex >= 0) {
        const item = filteredTypes[safeHighlightedIndex];
        if (item) {
          e.preventDefault();
          onSelectExactType(item.id);
          onClose();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, filteredTypes, safeHighlightedIndex, onSelectExactType, onClose]);

  if (!isOpen) return null;

  return (
    <div 
      className="absolute top-full left-0 right-0 mt-2 bg-[#0c0d12]/95 backdrop-blur-2xl border border-white/10 rounded-2xl shadow-2xl shadow-black/80 overflow-hidden z-[110] animate-in fade-in slide-in-from-top-2 duration-150 max-h-[85vh] flex flex-col"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Header bar */}
      <div className="px-4 py-2.5 bg-white/[0.03] border-b border-white/5 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <div className="p-1 rounded-md bg-emerald-500/10 border border-emerald-500/20">
            <Filter className="w-3 h-3 text-emerald-400" />
          </div>
          <span className="text-[10px] font-black uppercase text-white tracking-widest">
            Search Suggestions & History
          </span>
          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-[8.5px] font-bold text-emerald-400 border border-emerald-500/30">
            Alt + S
          </span>
        </div>

        <div className="flex items-center gap-2">
          {selectedTypes.length > 0 && (
            <button 
              onClick={onClearTypes}
              className="text-[9px] font-black uppercase text-amber-400 hover:text-amber-300 flex items-center gap-1 transition-colors px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20"
            >
              <RotateCcw className="w-2.5 h-2.5" />
              Reset Filters ({selectedTypes.length})
            </button>
          )}
          <div className="hidden sm:flex items-center gap-1 text-[8.5px] font-mono text-slate-500">
            <span>Use</span>
            <kbd className="px-1 py-0.2 rounded bg-black/50 border border-white/10 text-slate-300">↑</kbd>
            <kbd className="px-1 py-0.2 rounded bg-black/50 border border-white/10 text-slate-300">↓</kbd>
            <span>to navigate</span>
            <kbd className="px-1 py-0.2 rounded bg-black/50 border border-white/10 text-slate-300">↵</kbd>
            <span>select</span>
          </div>
        </div>
      </div>

      {/* Main scrollable body */}
      <div className="overflow-y-auto divide-y divide-white/5 flex-1">
        {/* LIVE UNIVERSAL EVENT SEARCH RESULTS ACROSS ALL 8 PLATFORM SOURCES */}
        {currentSearchTerm && currentSearchTerm.trim().length > 0 && (
          <div className="p-3 bg-emerald-500/[0.03] border-b border-white/10">
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-2 min-w-0">
                <Layers className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="text-[11px] font-semibold text-white truncate">
                  Matching Platform Events ({totalMatchingEvents.toLocaleString()})
                </span>
                {typeof searchExecutionMs === 'number' && (
                  <span className="text-[10px] font-mono tabular-nums text-emerald-400">
                    {searchExecutionMs} ms
                  </span>
                )}
              </div>
              {onOpenAllInSiem && (
                <button
                  type="button"
                  onClick={() => {
                    saveSearchToStorage(currentSearchTerm.trim(), totalMatchingEvents);
                    onOpenAllInSiem(currentSearchTerm.trim());
                    onClose();
                  }}
                  className="text-[11px] font-medium text-emerald-400 hover:text-emerald-300 flex items-center gap-1 whitespace-nowrap shrink-0"
                >
                  <span>View all in SIEM</span>
                  <ArrowUpRight className="w-3 h-3" />
                </button>
              )}
            </div>

            {matchingEvents.length > 0 ? (
              <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
                {matchingEvents.slice(0, 8).map(ev => (
                  <button
                    key={ev.id}
                    type="button"
                    onClick={() => {
                      saveSearchToStorage(currentSearchTerm.trim(), totalMatchingEvents);
                      onSelectEvent?.(ev);
                      onClose();
                    }}
                    className="w-full text-left px-3 py-2 rounded-lg bg-white/[0.03] hover:bg-emerald-500/10 border border-white/5 hover:border-emerald-500/30 transition-colors flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5 text-[11px] font-mono">
                        <span
                          className={
                            ev.severity === 'CRITICAL'
                              ? 'text-rose-400 font-semibold'
                              : ev.severity === 'HIGH'
                                ? 'text-amber-400 font-semibold'
                                : ev.severity === 'MEDIUM'
                                  ? 'text-sky-400'
                                  : 'text-slate-400'
                          }
                        >
                          {renderHighlightedText(ev.severity, highlightTerms)}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="text-emerald-300">
                          {renderHighlightedText(ev.sourceLabel, highlightTerms)}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-400 truncate">
                          {renderHighlightedText(ev.id, highlightTerms)}
                        </span>
                      </div>
                      <div className="text-xs font-medium text-white truncate mt-0.5">
                        {renderHighlightedText(ev.title, highlightTerms)}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {renderHighlightedText(ev.actor, highlightTerms)} ·{' '}
                        {renderHighlightedText(ev.sourceIp, highlightTerms)} ·{' '}
                        {renderHighlightedText(ev.summary, highlightTerms)}
                      </div>
                    </div>
                    <div className="text-right shrink-0 text-[10px] font-mono tabular-nums text-slate-500">
                      <div>{new Date(ev.timestamp).toLocaleTimeString([], { hour12: false })}</div>
                      <div className="text-emerald-400 mt-0.5">Inspect</div>
                    </div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="px-3 py-3 rounded-lg bg-black/30 border border-white/5 text-xs text-slate-400">
                No matching events found across Unified Activity Ledger or Defense & Intelligence logs for &ldquo;{currentSearchTerm.trim()}&rdquo;.
              </div>
            )}
          </div>
        )}

        {/* RECENT SEARCHES SECTION */}
        <div className="p-3 bg-white/[0.015] border-b border-white/5">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <div className="p-1 rounded-md bg-cyan-500/10 border border-cyan-500/20 text-cyan-400">
                <History className="w-3.5 h-3.5" />
              </div>
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-200">
                {currentSearchTerm && currentSearchTerm.trim() ? 'Matching Recent Searches' : 'Recent Searches'}
              </span>
              <span className="text-[8.5px] font-mono text-cyan-400 font-bold px-1.5 py-0.5 rounded-full bg-cyan-500/10 border border-cyan-500/20">
                {matchingHistoryItems.length}
              </span>
            </div>

            {historyItems.length > 0 && (
              <button
                type="button"
                onClick={handleClearAllHistory}
                className="text-[9px] font-bold text-slate-500 hover:text-rose-400 transition-colors flex items-center gap-1 px-2 py-0.5 rounded-lg hover:bg-rose-500/10"
                title="Clear all recent searches from localStorage"
              >
                <Trash2 className="w-3 h-3" />
                Clear All
              </button>
            )}
          </div>

          {/* List of Recent Searches */}
          {matchingHistoryItems.length > 0 ? (
            <div className="space-y-1">
              {matchingHistoryItems.map((item) => (
                <div
                  key={item.id}
                  onClick={() => handleSelectHistoryQuery(item.query)}
                  className="group/item flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.03] hover:bg-cyan-500/10 border border-white/5 hover:border-cyan-500/30 cursor-pointer transition-all duration-150"
                  title={`Run search: "${item.query}"`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Clock className="w-3.5 h-3.5 text-cyan-400/70 group-hover/item:text-cyan-300 shrink-0" />
                    <span className="text-xs font-semibold text-slate-200 group-hover/item:text-white truncate">
                      {renderHighlightedText(item.query, highlightTerms)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[9px] font-mono text-slate-500 group-hover/item:text-slate-400">
                      {formatRelativeTime(item.timestamp)}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => handleDeleteHistoryItem(e, item.id)}
                      className="p-1 rounded-md text-slate-500 hover:text-rose-400 hover:bg-rose-500/20 transition-colors opacity-70 group-hover/item:opacity-100"
                      title="Remove from recent searches"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-3 py-3 rounded-xl bg-black/30 border border-white/5 text-center">
              <p className="text-[10px] text-slate-500 font-mono">
                {currentSearchTerm && currentSearchTerm.trim()
                  ? `No previous searches matching "${currentSearchTerm}"`
                  : 'No recent searches saved in localStorage.'}
              </p>
              {historyItems.length === 0 && (
                <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
                  <span className="text-[8.5px] uppercase font-bold text-slate-600 mr-1">Try:</span>
                  {['Wire Transfer', 'score:critical', 'Shell Offshore', 'Confirmed Fraud'].map(suggested => (
                    <button
                      key={suggested}
                      type="button"
                      onClick={() => handleSelectHistoryQuery(suggested)}
                      className="text-[9px] font-mono px-2 py-0.5 rounded-lg bg-white/5 hover:bg-cyan-500/10 text-cyan-400 border border-white/10 hover:border-cyan-500/30 transition-colors"
                    >
                      {suggested}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Quick Filter Presets Row */}
        <div className="px-3 py-2 bg-black/40 flex flex-wrap items-center gap-1.5">
          <span className="text-[8px] font-black uppercase tracking-wider text-slate-500 mr-1 flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5 text-emerald-400" /> Quick Presets:
          </span>
          <button
            onClick={() => {
              onClearTypes();
              if (onApplySearchPreset) onApplySearchPreset('');
              onClose();
            }}
            className={`px-2 py-1 rounded-lg text-[8.5px] font-bold uppercase tracking-wider transition-all border ${
              selectedTypes.length === 0 && (!currentSearchTerm || currentSearchTerm === '')
                ? 'bg-emerald-500 text-black border-emerald-400 shadow-sm'
                : 'bg-white/5 text-slate-400 border-white/5 hover:text-white hover:bg-white/10'
            }`}
          >
            All Activity
          </button>

          <button
            onClick={() => {
              if (onApplySearchPreset) onApplySearchPreset('score:critical');
              onClose();
            }}
            className="px-2 py-1 rounded-lg text-[8.5px] font-bold uppercase tracking-wider text-rose-400 bg-rose-500/10 border border-rose-500/20 hover:bg-rose-500/20 transition-all flex items-center gap-1"
          >
            <AlertTriangle className="w-2.5 h-2.5" />
            High Risk (Score ≥ 70)
          </button>

          <button
            onClick={() => {
              if (onApplySearchPreset) onApplySearchPreset('status:blocked');
              onClose();
            }}
            className="px-2 py-1 rounded-lg text-[8.5px] font-bold uppercase tracking-wider text-amber-400 bg-amber-500/10 border border-amber-500/20 hover:bg-amber-500/20 transition-all flex items-center gap-1"
          >
            <ShieldAlert className="w-2.5 h-2.5" />
            Interdictions
          </button>
        </div>

        {/* Suggested Transaction Types List */}
        <div className="p-2 space-y-1">
          <div className="px-2 py-1 flex items-center justify-between text-[8.5px] font-black uppercase tracking-wider text-slate-400">
            <span>Transaction Type Filter Suggestions</span>
            <span>{filteredTypes.length} Available</span>
          </div>

          {filteredTypes.map((item, index) => {
            const isSelected = selectedTypes.includes(item.id) || currentSearchTerm.toLowerCase() === item.id.toLowerCase();
            const isHighlighted = safeHighlightedIndex === index;
            const stats = typeStats[item.id] || { total: 0, highRisk: 0, blocked: 0 };
            const Icon = item.icon;

            return (
              <div
                key={item.id}
                onClick={() => {
                  onSelectExactType(item.id);
                  onClose();
                }}
                onMouseEnter={() => setHighlightedIndex(index)}
                className={`w-full text-left p-2.5 rounded-xl cursor-pointer transition-all flex items-center justify-between gap-3 group ${
                  isSelected
                    ? 'bg-emerald-500/15 border border-emerald-500/30'
                    : isHighlighted
                      ? 'bg-white/10 border border-white/10'
                      : 'hover:bg-white/5 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  {/* Icon box */}
                  <div className={`p-2 rounded-xl border ${item.bgColor} ${item.borderColor} shrink-0 shadow-sm transition-transform group-hover:scale-105`}>
                    <Icon className={`w-4 h-4 ${item.color}`} />
                  </div>

                  {/* Info Text */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`text-xs font-black tracking-tight truncate ${isSelected ? 'text-emerald-400' : 'text-white group-hover:text-emerald-300'}`}>
                        {renderHighlightedText(item.name, highlightTerms)}
                      </span>
                      <span className="text-[8px] font-extrabold uppercase tracking-widest px-1.5 py-0.5 rounded bg-white/5 text-slate-400 border border-white/5">
                        {renderHighlightedText(item.category, highlightTerms)}
                      </span>
                    </div>
                    <p className="text-[9.5px] text-slate-400 truncate mt-0.5 max-w-md">
                      {renderHighlightedText(item.description, highlightTerms)}
                    </p>
                  </div>
                </div>

                {/* Right side: Stats & Selection */}
                <div className="flex items-center gap-2 shrink-0">
                  {/* Threat indicators */}
                  {stats.highRisk > 0 && (
                    <span className="px-1.5 py-0.5 rounded bg-rose-500/15 border border-rose-500/25 text-[8.5px] font-black text-rose-400 flex items-center gap-1" title={`${stats.highRisk} high-risk transactions detected`}>
                      <AlertTriangle className="w-2.5 h-2.5 text-rose-400" />
                      {stats.highRisk}
                    </span>
                  )}

                  {/* Total count badge */}
                  <span className="px-2 py-0.5 rounded-lg bg-black/40 border border-white/10 text-[9px] font-mono text-slate-300 font-bold">
                    {stats.total} {stats.total === 1 ? 'tx' : 'txs'}
                  </span>

                  {/* Multi-toggle button */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleType(item.id);
                    }}
                    className={`p-1.5 rounded-lg border transition-all ${
                      selectedTypes.includes(item.id)
                        ? 'bg-emerald-500 text-black border-emerald-400 shadow-sm'
                        : 'bg-white/5 text-slate-400 border-white/5 hover:text-white hover:bg-white/10'
                    }`}
                    title={selectedTypes.includes(item.id) ? 'Remove from multi-filter' : 'Add to multi-filter'}
                  >
                    <Check className={`w-3 h-3 ${selectedTypes.includes(item.id) ? 'text-black' : 'opacity-20 group-hover:opacity-60'}`} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer Instructions */}
      <div className="px-4 py-2 bg-black/60 border-t border-white/5 flex items-center justify-between text-[8.5px] font-medium text-slate-500 shrink-0">
        <div className="flex items-center gap-3">
          <span className="flex items-center gap-1 text-slate-400">
            <Zap className="w-2.5 h-2.5 text-amber-400" />
            <span>Shortcut: </span>
            <kbd className="px-1 py-0.2 rounded bg-black border border-white/10 text-emerald-400 font-black">Alt + S</kbd>
            <span>focuses & suggests types anytime</span>
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span>Click to run or press</span>
          <kbd className="px-1 py-0.2 rounded bg-black border border-white/10 text-white font-bold flex items-center gap-0.5">
            <CornerDownLeft className="w-2 h-2" /> Enter
          </kbd>
        </div>
      </div>
    </div>
  );
};
