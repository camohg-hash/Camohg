import React, { useEffect, useMemo, useState } from "react";
import { BookmarkPlus, Clock, CornerDownLeft, Filter, Radar, Search, Trash2, X } from "lucide-react";
import type { SiemEvent } from "../../types";
import { SIEM_SOURCE_META } from "../lib/siemEngine";

export interface RecentSearchEntry {
  query: string;
  timestamp: number;
  resultCount?: number;
}

interface SearchTypeFilterDropdownProps {
  isOpen: boolean;
  searchTerm: string;
  selectedType: string;
  availableTypes: string[];
  matchingEvents: SiemEvent[];
  recentSearches: RecentSearchEntry[];
  onSelectType: (type: string) => void;
  onSelectEvent: (event: SiemEvent) => void;
  onApplyRecentSearch: (term: string) => void;
  onSaveCurrentSearch: (term: string) => void;
  onRemoveRecentSearch: (term: string) => void;
  onClearRecentSearches: () => void;
  onClose: () => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}

/**
 * Linear-time, ReDoS-safe matched term highlighter.
 * Splits text on exact case-insensitive matches of query tokens (length >= 2)
 * and renders bold emerald <mark> spans for clear visual contrast.
 */
function highlightMatchedText(text: string, query: string): React.ReactNode {
  const cleanQuery = query.trim();
  if (!cleanQuery) return text;

  const terms = cleanQuery
    .toLowerCase()
    .split(/\s+/)
    .map((t) => {
      const colonIdx = t.indexOf(":");
      return colonIdx > 0 ? t.slice(colonIdx + 1) : t;
    })
    .filter((t) => t.length >= 2);

  if (terms.length === 0) return text;

  const lower = text.toLowerCase();
  const ranges: { start: number; end: number }[] = [];

  for (const term of terms) {
    let pos = 0;
    while (pos < lower.length) {
      const idx = lower.indexOf(term, pos);
      if (idx === -1) break;
      ranges.push({ start: idx, end: idx + term.length });
      pos = idx + term.length;
    }
  }

  if (ranges.length === 0) return text;

  ranges.sort((a, b) => a.start - b.start || b.end - a.end);
  const merged: { start: number; end: number }[] = [];
  for (const r of ranges) {
    const prev = merged[merged.length - 1];
    if (!prev || r.start > prev.end) {
      merged.push({ ...r });
    } else if (r.end > prev.end) {
      prev.end = r.end;
    }
  }

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  for (let i = 0; i < merged.length; i++) {
    const { start, end } = merged[i];
    if (start > cursor) {
      parts.push(<React.Fragment key={`t-${i}`}>{text.slice(cursor, start)}</React.Fragment>);
    }
    parts.push(
      <mark
        key={`m-${i}`}
        className="bg-emerald-500/25 text-emerald-200 font-bold rounded px-0.5 border border-emerald-400/30"
      >
        {text.slice(start, end)}
      </mark>
    );
    cursor = end;
  }
  if (cursor < text.length) {
    parts.push(<React.Fragment key="t-end">{text.slice(cursor)}</React.Fragment>);
  }

  return parts;
}

function formatRelativeAge(timestamp: number): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

export const SearchTypeFilterDropdown: React.FC<SearchTypeFilterDropdownProps> = ({
  isOpen,
  searchTerm,
  selectedType,
  availableTypes,
  matchingEvents,
  recentSearches,
  onSelectType,
  onSelectEvent,
  onApplyRecentSearch,
  onSaveCurrentSearch,
  onRemoveRecentSearch,
  onClearRecentSearches,
  onClose,
  inputRef,
}) => {
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const trimmedQuery = searchTerm.trim();
  const visibleEvents = useMemo(() => matchingEvents.slice(0, 8), [matchingEvents]);

  const visibleRecentSearches = useMemo(() => {
    if (!trimmedQuery) return recentSearches.slice(0, 8);
    const q = trimmedQuery.toLowerCase();
    return recentSearches
      .filter((entry) => entry.query.toLowerCase().includes(q))
      .slice(0, 6);
  }, [recentSearches, trimmedQuery]);

  const isCurrentQuerySaved = useMemo(() => {
    if (!trimmedQuery) return true;
    const lower = trimmedQuery.toLowerCase();
    return recentSearches.some((entry) => entry.query.toLowerCase() === lower);
  }, [recentSearches, trimmedQuery]);

  const navigableCount = trimmedQuery ? visibleEvents.length : visibleRecentSearches.length;
  const safeHighlightedIndex =
    highlightedIndex >= 0 && highlightedIndex < navigableCount ? highlightedIndex : -1;

  useEffect(() => {
    if (!isOpen) return;
    const inputEl = inputRef.current;
    if (!inputEl) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        if (navigableCount > 0) {
          e.preventDefault();
          setHighlightedIndex((prev) => (prev + 1) % navigableCount);
        }
      } else if (e.key === "ArrowUp") {
        if (navigableCount > 0) {
          e.preventDefault();
          setHighlightedIndex((prev) => (prev <= 0 ? navigableCount - 1 : prev - 1));
        }
      } else if (e.key === "Enter") {
        // Only intercept Enter when the user explicitly highlighted an item via Arrow keys
        if (safeHighlightedIndex >= 0) {
          if (trimmedQuery && visibleEvents[safeHighlightedIndex]) {
            e.preventDefault();
            onSelectEvent(visibleEvents[safeHighlightedIndex]);
            setHighlightedIndex(-1);
            onClose();
          } else if (!trimmedQuery && visibleRecentSearches[safeHighlightedIndex]) {
            e.preventDefault();
            onApplyRecentSearch(visibleRecentSearches[safeHighlightedIndex].query);
            setHighlightedIndex(-1);
          }
        }
      } else if (e.key === "Escape") {
        setHighlightedIndex(-1);
        onClose();
      }
    };

    inputEl.addEventListener("keydown", handleKeyDown);
    return () => inputEl.removeEventListener("keydown", handleKeyDown);
  }, [
    isOpen,
    inputRef,
    trimmedQuery,
    navigableCount,
    visibleEvents,
    visibleRecentSearches,
    safeHighlightedIndex,
    onSelectEvent,
    onApplyRecentSearch,
    onClose,
  ]);

  if (!isOpen) return null;

  return (
    <div
      data-testid="search-type-filter-dropdown"
      className="absolute left-0 right-0 top-full mt-2 bg-slate-950/95 backdrop-blur-xl border border-white/15 rounded-xl shadow-2xl z-50 overflow-hidden"
    >
      {/* Live Matching Platform Events with Matched-Term Highlighting */}
      {trimmedQuery.length > 0 && (
        <div className="border-b border-white/10">
          <div className="px-3.5 py-2 bg-white/[0.03] flex items-center justify-between gap-2 text-[10px] font-mono uppercase tracking-wider text-slate-400">
            <span className="flex items-center gap-1.5">
              <Radar className="w-3 h-3 text-emerald-400" />
              Universal Platform Matches ({matchingEvents.length})
            </span>
            <div className="flex items-center gap-2.5">
              {!isCurrentQuerySaved && (
                <button
                  type="button"
                  data-testid="btn-save-search-query"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onSaveCurrentSearch(trimmedQuery);
                  }}
                  className="px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 inline-flex items-center gap-1 normal-case font-sans font-semibold transition-colors"
                >
                  <BookmarkPlus className="w-3 h-3" /> Save Query
                </button>
              )}
              <span className="hidden sm:inline">↑↓ Navigate · Enter</span>
            </div>
          </div>

          {visibleEvents.length > 0 ? (
            <div className="divide-y divide-white/5 max-h-64 overflow-y-auto">
              {visibleEvents.map((ev, idx) => {
                const isHighlighted = idx === safeHighlightedIndex;
                return (
                  <button
                    key={ev.id}
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onSelectEvent(ev);
                      onClose();
                    }}
                    className={`w-full text-left px-3.5 py-2.5 transition-colors flex items-start justify-between gap-3 ${
                      isHighlighted ? "bg-emerald-500/15" : "hover:bg-white/[0.04]"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs text-white font-medium truncate">
                        {highlightMatchedText(ev.title, searchTerm)}
                      </div>
                      <div className="text-[11px] text-slate-400 truncate mt-0.5">
                        {highlightMatchedText(ev.description, searchTerm)}
                      </div>
                      <div className="text-[10px] font-mono text-slate-500 mt-0.5 flex items-center gap-2">
                        <span className={SIEM_SOURCE_META[ev.source].accent}>
                          {SIEM_SOURCE_META[ev.source].shortLabel}
                        </span>
                        <span>·</span>
                        <span>{highlightMatchedText(ev.actor, searchTerm)}</span>
                        <span>·</span>
                        <span className="text-cyan-400/90">
                          {highlightMatchedText(ev.ipAddress, searchTerm)}
                        </span>
                      </div>
                    </div>
                    <div className="text-right font-mono shrink-0">
                      <div
                        className={`text-[10px] font-bold ${
                          ev.severity === "CRITICAL"
                            ? "text-rose-400"
                            : ev.severity === "HIGH"
                            ? "text-orange-400"
                            : "text-emerald-400"
                        }`}
                      >
                        {ev.severity}
                      </div>
                      <div className="text-[10px] text-slate-500 tabular-nums">
                        Risk {ev.riskScore}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="px-4 py-5 text-center text-xs text-slate-500 flex flex-col items-center gap-1.5">
              <Search className="w-4 h-4 opacity-50" />
              <span>No platform events matched &ldquo;{searchTerm}&rdquo;.</span>
            </div>
          )}
        </div>
      )}

      {/* Recent Search History Section (Always Accessible) */}
      <div
        data-testid="recent-search-history-section"
        className="border-b border-white/10"
      >
        <div className="px-3.5 py-2 bg-white/[0.02] flex items-center justify-between">
          <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3 h-3 text-cyan-400" />
            Recent Search History
            {recentSearches.length > 0 && (
              <span className="text-slate-500 tabular-nums">({recentSearches.length})</span>
            )}
          </span>
          {recentSearches.length > 0 && (
            <button
              type="button"
              data-testid="btn-clear-recent-searches"
              onMouseDown={(e) => {
                e.preventDefault();
                onClearRecentSearches();
              }}
              className="text-[10px] text-slate-500 hover:text-rose-400 inline-flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3 h-3" /> Clear History
            </button>
          )}
        </div>

        {visibleRecentSearches.length > 0 ? (
          <div className="divide-y divide-white/5 max-h-48 overflow-y-auto">
            {visibleRecentSearches.map((entry, idx) => {
              const isHighlighted = !trimmedQuery && idx === safeHighlightedIndex;
              return (
                <div
                  key={entry.query}
                  data-testid="recent-search-history-item"
                  className={`flex items-center justify-between gap-2 px-3.5 py-2 transition-colors group/hist ${
                    isHighlighted ? "bg-emerald-500/15" : "hover:bg-white/[0.04]"
                  }`}
                >
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      onApplyRecentSearch(entry.query);
                    }}
                    className="flex-1 min-w-0 flex items-center gap-2.5 text-left"
                  >
                    <Clock className="w-3.5 h-3.5 text-slate-500 group-hover/hist:text-emerald-400 shrink-0 transition-colors" />
                    <span className="text-xs font-mono text-slate-200 group-hover/hist:text-white truncate">
                      {trimmedQuery ? highlightMatchedText(entry.query, searchTerm) : entry.query}
                    </span>
                  </button>
                  <div className="flex items-center gap-2 shrink-0">
                    {typeof entry.resultCount === "number" && (
                      <span className="text-[10px] font-mono tabular-nums text-emerald-400/80">
                        {entry.resultCount} {entry.resultCount === 1 ? "hit" : "hits"}
                      </span>
                    )}
                    <span className="text-[10px] font-mono tabular-nums text-slate-500">
                      {formatRelativeAge(entry.timestamp)}
                    </span>
                    <button
                      type="button"
                      data-testid="btn-remove-recent-search"
                      onMouseDown={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        onRemoveRecentSearch(entry.query);
                      }}
                      aria-label={`Remove ${entry.query} from search history`}
                      title="Remove from history"
                      className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-rose-500/15 transition-colors"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="px-3.5 py-3 text-[11px] text-slate-500 flex items-center justify-between gap-2">
            <span>
              {trimmedQuery
                ? "No saved queries match your current input."
                : "No recent searches saved yet. Press Enter after typing a query to save it."}
            </span>
            {!trimmedQuery && (
              <span className="inline-flex items-center gap-1 text-[10px] font-mono text-slate-600 shrink-0">
                <CornerDownLeft className="w-3 h-3" /> Enter
              </span>
            )}
          </div>
        )}
      </div>

      {/* Transaction Type Quick Filter */}
      <div className="px-3.5 py-2.5">
        <div className="text-[10px] font-mono uppercase tracking-wider text-slate-400 mb-2 flex items-center gap-1">
          <Filter className="w-3 h-3" /> Filter Ledger Channel
        </div>
        <div className="flex flex-wrap gap-1.5">
          {availableTypes.map((type) => (
            <button
              key={type}
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                onSelectType(type);
              }}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                selectedType === type
                  ? "bg-emerald-500 text-slate-950"
                  : "bg-white/5 hover:bg-white/10 text-slate-300 border border-white/10"
              }`}
            >
              {type}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
