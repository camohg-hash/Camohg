import { Transaction, TransactionStatus } from '../../types';
import { SiemEvent, SiemSeverity, SiemSourceId, matchesSiemQuery } from './siemEngine';

export interface PipelineOptimizationConfig {
  invertedIndexEnabled: boolean;
  bloomFilterEnabled: boolean;
  btreeRangeEnabled: boolean;
  lruCacheEnabled: boolean;
  lruMaxEntries: number;
  microBatchSize: number;
  partitionCount: number;
  dedupEnabled: boolean;
}

export const DEFAULT_PIPELINE_OPTIMIZATION_CONFIG: PipelineOptimizationConfig = {
  invertedIndexEnabled: true,
  bloomFilterEnabled: true,
  btreeRangeEnabled: true,
  lruCacheEnabled: true,
  lruMaxEntries: 128,
  microBatchSize: 250,
  partitionCount: 8,
  dedupEnabled: true
};

/**
 * Deterministic Bloom filter backed by a compact Uint32Array bitset.
 * Uses Kirsch-Mitzenmacher double hashing (FNV-1a + DJB2) for O(k) membership checks.
 */
export class BloomFilter {
  private readonly bits: Uint32Array;
  private readonly bitSize: number;
  private readonly hashCount: number;
  private insertedCount = 0;

  constructor(expectedItems = 2048, bitsPerItem = 10, hashCount = 4) {
    const rawBits = Math.max(256, expectedItems * bitsPerItem);
    const words = Math.ceil(rawBits / 32);
    this.bits = new Uint32Array(words);
    this.bitSize = words * 32;
    this.hashCount = Math.max(2, Math.min(7, hashCount));
  }

  private hashPair(value: string): [number, number] {
    let h1 = 2166136261 >>> 0;
    let h2 = 5381 >>> 0;
    for (let i = 0; i < value.length; i++) {
      const ch = value.charCodeAt(i);
      h1 ^= ch;
      h1 = Math.imul(h1, 16777619) >>> 0;
      h2 = (((h2 << 5) + h2) ^ ch) >>> 0;
    }
    return [h1, h2 || 1];
  }

  add(value: string): void {
    const normalized = value.trim().toLowerCase();
    if (!normalized) return;
    const [h1, h2] = this.hashPair(normalized);
    for (let i = 0; i < this.hashCount; i++) {
      const bitIndex = ((h1 + Math.imul(i, h2)) >>> 0) % this.bitSize;
      const wordIndex = bitIndex >>> 5;
      const mask = 1 << (bitIndex & 31);
      this.bits[wordIndex] = (this.bits[wordIndex] ?? 0) | mask;
    }
    this.insertedCount += 1;
  }

  mightContain(value: string): boolean {
    const normalized = value.trim().toLowerCase();
    if (!normalized) return true;
    const [h1, h2] = this.hashPair(normalized);
    for (let i = 0; i < this.hashCount; i++) {
      const bitIndex = ((h1 + Math.imul(i, h2)) >>> 0) % this.bitSize;
      const wordIndex = bitIndex >>> 5;
      const mask = 1 << (bitIndex & 31);
      if (((this.bits[wordIndex] ?? 0) & mask) === 0) {
        return false;
      }
    }
    return true;
  }

  getStats(): { bitSize: number; memoryKb: number; insertedCount: number; estimatedFpRatePct: number } {
    const m = this.bitSize;
    const k = this.hashCount;
    const n = this.insertedCount;
    const fp = n === 0 ? 0 : Math.pow(1 - Math.exp((-k * n) / m), k);
    return {
      bitSize: m,
      memoryKb: Number(((this.bits.byteLength || 0) / 1024).toFixed(2)),
      insertedCount: n,
      estimatedFpRatePct: Number((fp * 100).toFixed(3))
    };
  }
}

/**
 * O(1) Map-backed Least Recently Used (LRU) query cache with live hit/miss telemetry.
 */
export class LruQueryCache<V> {
  private readonly store = new Map<string, V>();
  private readonly maxEntries: number;
  public hits = 0;
  public misses = 0;
  public evictions = 0;

  constructor(maxEntries = 128) {
    this.maxEntries = Math.max(8, maxEntries);
  }

  get(key: string): V | undefined {
    const existing = this.store.get(key);
    if (existing === undefined) {
      this.misses += 1;
      return undefined;
    }
    // Refresh recency
    this.store.delete(key);
    this.store.set(key, existing);
    this.hits += 1;
    return existing;
  }

  set(key: string, value: V): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) {
        this.store.delete(oldestKey);
        this.evictions += 1;
      }
    }
    this.store.set(key, value);
  }

  clear(): void {
    this.store.clear();
  }

  get size(): number {
    return this.store.size;
  }

  getHitRatePct(): number {
    const total = this.hits + this.misses;
    if (total === 0) return 0;
    return Number(((this.hits / total) * 100).toFixed(1));
  }
}

/**
 * Sorted numeric range index (B-Tree leaf emulation via contiguous sorted array)
 * supporting O(log N + K) range predicates such as riskScore >= threshold.
 */
export interface SortedNumericEntry {
  value: number;
  docIndex: number;
}

export class NumericRangeIndex {
  private readonly entries: SortedNumericEntry[];

  constructor(items: SortedNumericEntry[]) {
    this.entries = [...items].sort((a, b) => a.value - b.value);
  }

  rangeGte(minValue: number): number[] {
    let low = 0;
    let high = this.entries.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (this.entries[mid].value < minValue) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }
    const result: number[] = [];
    for (let i = low; i < this.entries.length; i++) {
      result.push(this.entries[i].docIndex);
    }
    return result;
  }

  rangeBetween(minValue: number, maxValue: number): number[] {
    let low = 0;
    let high = this.entries.length;
    while (low < high) {
      const mid = (low + high) >>> 1;
      if (this.entries[mid].value < minValue) {
        low = mid + 1;
      } else {
        high = mid;
      }
    }
    const result: number[] = [];
    for (let i = low; i < this.entries.length; i++) {
      if (this.entries[i].value > maxValue) break;
      result.push(this.entries[i].docIndex);
    }
    return result;
  }

  get size(): number {
    return this.entries.length;
  }
}

/**
 * Linear-time safe tokenizer (avoids regex backtracking).
 * Extracts lowercased word tokens and 3-character trigrams for fast substring pruning.
 */
export function tokenizeForIndex(rawText: string): { tokens: string[]; trigrams: string[] } {
  const lower = rawText.toLowerCase();
  const tokenSet = new Set<string>();
  const trigramSet = new Set<string>();

  let current = '';
  for (let i = 0; i < lower.length; i++) {
    const code = lower.charCodeAt(i);
    const isAlnum =
      (code >= 48 && code <= 57) ||
      (code >= 97 && code <= 122) ||
      code === 45 || // -
      code === 95 || // _
      code === 46; // .
    if (isAlnum) {
      current += lower[i];
    } else if (current.length > 0) {
      if (current.length >= 2) {
        tokenSet.add(current);
      }
      if (current.length >= 3) {
        const limit = Math.min(current.length - 2, 24);
        for (let t = 0; t < limit; t++) {
          trigramSet.add(current.slice(t, t + 3));
        }
      }
      current = '';
    }
  }
  if (current.length > 0) {
    if (current.length >= 2) {
      tokenSet.add(current);
    }
    if (current.length >= 3) {
      const limit = Math.min(current.length - 2, 24);
      for (let t = 0; t < limit; t++) {
        trigramSet.add(current.slice(t, t + 3));
      }
    }
  }

  return {
    tokens: Array.from(tokenSet),
    trigrams: Array.from(trigramSet)
  };
}

function addToPostingMap(map: Map<string, number[]>, key: string, docIndex: number): void {
  if (!key) return;
  const list = map.get(key);
  if (list) {
    if (list[list.length - 1] !== docIndex) {
      list.push(docIndex);
    }
  } else {
    map.set(key, [docIndex]);
  }
}

/**
 * Sorted posting-list intersection in O(min(|A|, |B|) * log(max)) or O(|A| + |B|).
 */
function intersectSortedIndices(a: number[], b: number[]): number[] {
  const result: number[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    const av = a[i];
    const bv = b[j];
    if (av === bv) {
      result.push(av);
      i += 1;
      j += 1;
    } else if (av < bv) {
      i += 1;
    } else {
      j += 1;
    }
  }
  return result;
}

function unionSortedIndices(lists: number[][]): number[] {
  const set = new Set<number>();
  for (const list of lists) {
    for (let i = 0; i < list.length; i++) {
      set.add(list[i]);
    }
  }
  return Array.from(set).sort((a, b) => a - b);
}

// ============================================================================
// 1. UNIFIED ACTIVITY LEDGER INDEX
// ============================================================================

export interface LedgerSearchIndex {
  docs: Transaction[];
  byId: Map<string, number>;
  byStatus: Map<string, number[]>;
  byType: Map<string, number[]>;
  byActivityType: Map<string, number[]>;
  byAnnotation: Map<string, number[]>;
  tokenPostings: Map<string, number[]>;
  trigramPostings: Map<string, number[]>;
  scoreRange: NumericRangeIndex;
  bloom: BloomFilter;
  queryCache: LruQueryCache<Transaction[]>;
  buildTimeMs: number;
  estimatedMemoryKb: number;
  revision: number;
}

let ledgerRevisionCounter = 1;

export function buildLedgerIndex(transactions: Transaction[]): LedgerSearchIndex {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const byId = new Map<string, number>();
  const byStatus = new Map<string, number[]>();
  const byType = new Map<string, number[]>();
  const byActivityType = new Map<string, number[]>();
  const byAnnotation = new Map<string, number[]>();
  const tokenPostings = new Map<string, number[]>();
  const trigramPostings = new Map<string, number[]>();
  const scoreEntries: SortedNumericEntry[] = new Array(transactions.length);
  const bloom = new BloomFilter(Math.max(1024, transactions.length * 8), 10, 4);

  let totalPostingRefs = 0;

  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i];
    byId.set(tx.id.toLowerCase(), i);
    addToPostingMap(byStatus, String(tx.status || '').toLowerCase(), i);
    if (tx.type) addToPostingMap(byType, tx.type, i);
    if (tx.activityType) addToPostingMap(byActivityType, tx.activityType, i);
    if (tx.annotation) addToPostingMap(byAnnotation, tx.annotation.toLowerCase(), i);

    scoreEntries[i] = { value: tx.score, docIndex: i };

    const compositeText = [
      tx.id,
      tx.merchant,
      tx.merchantType || '',
      tx.userId,
      tx.type || '',
      tx.activityType || '',
      tx.customerName || '',
      tx.bank || '',
      tx.channel || '',
      tx.ipAddress || '',
      tx.card || '',
      tx.accountNumber || '',
      tx.location || '',
      tx.device || '',
      tx.os || '',
      String(tx.status || ''),
      tx.annotation || '',
      tx.annotationNotes || '',
      Array.isArray(tx.reasons) ? tx.reasons.join(' ') : '',
      String(tx.amount ?? ''),
      String(tx.score ?? '')
    ].join(' ');

    const { tokens, trigrams } = tokenizeForIndex(compositeText);
    for (let t = 0; t < tokens.length; t++) {
      addToPostingMap(tokenPostings, tokens[t], i);
      bloom.add(tokens[t]);
      totalPostingRefs += 1;
    }
    for (let g = 0; g < trigrams.length; g++) {
      addToPostingMap(trigramPostings, trigrams[g], i);
      bloom.add(trigrams[g]);
      totalPostingRefs += 1;
    }
  }

  const scoreRange = new NumericRangeIndex(scoreEntries);
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const estimatedMemoryKb = Number(
    ((totalPostingRefs * 8 + bloom.getStats().memoryKb * 1024 + transactions.length * 48) / 1024).toFixed(1)
  );

  ledgerRevisionCounter += 1;

  return {
    docs: transactions,
    byId,
    byStatus,
    byType,
    byActivityType,
    byAnnotation,
    tokenPostings,
    trigramPostings,
    scoreRange,
    bloom,
    queryCache: new LruQueryCache<Transaction[]>(128),
    buildTimeMs: Number((t1 - t0).toFixed(2)),
    estimatedMemoryKb,
    revision: ledgerRevisionCounter
  };
}

export interface LedgerQueryOptions {
  searchTerm: string;
  selectedTypes: string[];
  filterClassification: string | null;
  hideClosed: boolean;
  sortKey: 'amount' | 'score' | 'timestamp' | 'location';
  sortDirection: 'asc' | 'desc';
}

export interface LedgerQueryResult {
  items: Transaction[];
  executionMs: number;
  candidatesEvaluated: number;
  cacheHit: boolean;
  strategy: 'LRU_CACHE' | 'INDEX_PRUNED' | 'BLOOM_SHORT_CIRCUIT' | 'FULL_SCAN';
}

export function queryLedgerIndex(
  index: LedgerSearchIndex,
  options: LedgerQueryOptions
): LedgerQueryResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const cacheKey = `${index.revision}|${options.searchTerm.trim().toLowerCase()}|${options.selectedTypes.join(',')}|${options.filterClassification || ''}|${options.hideClosed ? '1' : '0'}|${options.sortKey}:${options.sortDirection}`;

  const cached = index.queryCache.get(cacheKey);
  if (cached) {
    const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
    return {
      items: cached,
      executionMs: Number((t1 - t0).toFixed(3)),
      candidatesEvaluated: 0,
      cacheHit: true,
      strategy: 'LRU_CACHE'
    };
  }

  const s = options.searchTerm.toLowerCase().trim();
  let candidateIndices: number[] | null = null;
  let usedIndex = false;

  // 1. Classification facet lookup O(1)
  if (options.filterClassification) {
    const clsList = index.byAnnotation.get(options.filterClassification.toLowerCase()) || [];
    candidateIndices = clsList;
    usedIndex = true;
  }

  // 2. Activity type facet lookup O(1)
  if (options.selectedTypes.length > 0) {
    const typeLists: number[][] = [];
    for (const selected of options.selectedTypes) {
      if (selected === 'Logins') {
        const loginList = index.byActivityType.get('login');
        if (loginList) typeLists.push(loginList);
      }
      const exactList = index.byType.get(selected);
      if (exactList) typeLists.push(exactList);
    }
    const typeUnion = unionSortedIndices(typeLists);
    candidateIndices = candidateIndices ? intersectSortedIndices(candidateIndices, typeUnion) : typeUnion;
    usedIndex = true;
  }

  // 3. Search term pruning via B-Tree / Status Index / Trigram Inverted Index + Bloom Filter
  if (s) {
    if (s === 'score:critical' || s === 'critical') {
      const highScore = index.scoreRange.rangeGte(70);
      const flagged = index.byStatus.get(TransactionStatus.FLAGGED.toLowerCase()) || [];
      const blocked = index.byStatus.get(TransactionStatus.BLOCKED.toLowerCase()) || [];
      const union = unionSortedIndices([highScore, flagged, blocked]);
      candidateIndices = candidateIndices ? intersectSortedIndices(candidateIndices, union) : union;
      usedIndex = true;
    } else if (s === 'status:blocked' || s === 'blocked') {
      const blocked = index.byStatus.get('blocked') || [];
      candidateIndices = candidateIndices ? intersectSortedIndices(candidateIndices, blocked) : blocked;
      usedIndex = true;
    } else if (s === 'status:flagged' || s === 'flagged') {
      const flagged = index.byStatus.get('flagged') || [];
      candidateIndices = candidateIndices ? intersectSortedIndices(candidateIndices, flagged) : flagged;
      usedIndex = true;
    } else if (s.length >= 3) {
      const exactIdIdx = index.byId.get(s);
      if (exactIdIdx !== undefined) {
        candidateIndices = candidateIndices ? intersectSortedIndices(candidateIndices, [exactIdIdx]) : [exactIdIdx];
        usedIndex = true;
      } else {
        const { trigrams } = tokenizeForIndex(s);
        if (trigrams.length > 0) {
          for (let g = 0; g < trigrams.length; g++) {
            if (!index.bloom.mightContain(trigrams[g])) {
              index.queryCache.set(cacheKey, []);
              const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
              return {
                items: [],
                executionMs: Number((t1 - t0).toFixed(3)),
                candidatesEvaluated: 0,
                cacheHit: false,
                strategy: 'BLOOM_SHORT_CIRCUIT'
              };
            }
          }

          let postingIntersection: number[] | null = null;
          for (let g = 0; g < trigrams.length; g++) {
            const posting = index.trigramPostings.get(trigrams[g]) || [];
            postingIntersection = postingIntersection
              ? intersectSortedIndices(postingIntersection, posting)
              : posting;
            if (postingIntersection.length === 0) break;
          }
          if (postingIntersection) {
            candidateIndices = candidateIndices
              ? intersectSortedIndices(candidateIndices, postingIntersection)
              : postingIntersection;
            usedIndex = true;
          }
        }
      }
    }
  }

  const candidateDocs =
    candidateIndices !== null
      ? candidateIndices.map(idx => index.docs[idx])
      : index.docs;

  // Final verification on pruned candidates
  const filtered: Transaction[] = [];
  for (let i = 0; i < candidateDocs.length; i++) {
    const tx = candidateDocs[i];
    if (options.hideClosed && (tx.annotation === 'False Positive' || tx.annotation === 'Confirmed Fraud')) {
      continue;
    }
    if (
      s &&
      s !== 'score:critical' &&
      s !== 'critical' &&
      s !== 'status:blocked' &&
      s !== 'blocked' &&
      s !== 'status:flagged' &&
      s !== 'flagged'
    ) {
      const txHaystack = [
        tx.id,
        tx.merchant,
        tx.merchantType || '',
        tx.userId,
        tx.type || '',
        tx.activityType || '',
        tx.customerName || '',
        tx.bank || '',
        tx.channel || '',
        tx.ipAddress || '',
        tx.card || '',
        tx.accountNumber || '',
        tx.location || '',
        tx.device || '',
        tx.os || '',
        String(tx.status || ''),
        tx.annotation || '',
        tx.annotationNotes || '',
        Array.isArray(tx.reasons) ? tx.reasons.join(' ') : '',
        String(tx.amount ?? ''),
        String(tx.score ?? '')
      ]
        .join(' ')
        .toLowerCase();

      const terms = s.split(/\s+/).filter(Boolean);
      const matched = terms.every(term => txHaystack.includes(term));
      if (!matched) continue;
    }
    filtered.push(tx);
  }

  const factor = options.sortDirection === 'asc' ? 1 : -1;
  filtered.sort((a, b) => {
    const av = a[options.sortKey];
    const bv = b[options.sortKey];
    if (av < bv) return -1 * factor;
    if (av > bv) return 1 * factor;
    return 0;
  });

  index.queryCache.set(cacheKey, filtered);
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  return {
    items: filtered,
    executionMs: Number((t1 - t0).toFixed(3)),
    candidatesEvaluated: candidateDocs.length,
    cacheHit: false,
    strategy: usedIndex ? 'INDEX_PRUNED' : 'FULL_SCAN'
  };
}

// ============================================================================
// 2. SIEM INVERTED & COMPOSITE INDEX ENGINE
// ============================================================================

export interface SiemSearchIndex {
  events: SiemEvent[];
  byId: Map<string, number>;
  bySource: Map<SiemSourceId, number[]>;
  bySeverity: Map<SiemSeverity, number[]>;
  byOutcome: Map<string, number[]>;
  byIp: Map<string, number[]>;
  bySubnet24: Map<string, number[]>;
  byActor: Map<string, number[]>;
  byMitre: Map<string, number[]>;
  tokenPostings: Map<string, number[]>;
  trigramPostings: Map<string, number[]>;
  riskRange: NumericRangeIndex;
  timestampRange: NumericRangeIndex;
  bloom: BloomFilter;
  queryCache: LruQueryCache<SiemEvent[]>;
  partitionDistribution: number[];
  buildTimeMs: number;
  estimatedMemoryKb: number;
  revision: number;
}

let siemRevisionCounter = 1;

function extractSubnet24(ip: string): string {
  const parts = ip.split('.');
  if (parts.length !== 4) return '';
  return `${parts[0]}.${parts[1]}.${parts[2]}.0/24`;
}

function hashPartition(key: string, partitionCount: number): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < key.length; i++) {
    h ^= key.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h % Math.max(1, partitionCount);
}

export function buildSiemIndex(events: SiemEvent[], partitionCount = 8): SiemSearchIndex {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();

  const byId = new Map<string, number>();
  const bySource = new Map<SiemSourceId, number[]>();
  const bySeverity = new Map<SiemSeverity, number[]>();
  const byOutcome = new Map<string, number[]>();
  const byIp = new Map<string, number[]>();
  const bySubnet24 = new Map<string, number[]>();
  const byActor = new Map<string, number[]>();
  const byMitre = new Map<string, number[]>();
  const tokenPostings = new Map<string, number[]>();
  const trigramPostings = new Map<string, number[]>();
  const riskEntries: SortedNumericEntry[] = new Array(events.length);
  const tsEntries: SortedNumericEntry[] = new Array(events.length);
  const bloom = new BloomFilter(Math.max(1024, events.length * 10), 10, 4);
  const partitionDistribution = new Array<number>(Math.max(1, partitionCount)).fill(0);

  let totalPostingRefs = 0;

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    byId.set(ev.id, i);

    const srcList = bySource.get(ev.source);
    if (srcList) srcList.push(i);
    else bySource.set(ev.source, [i]);

    const sevList = bySeverity.get(ev.severity);
    if (sevList) sevList.push(i);
    else bySeverity.set(ev.severity, [i]);

    addToPostingMap(byOutcome, ev.outcome.toLowerCase(), i);

    const ipLower = ev.sourceIp.toLowerCase();
    if (ipLower && ipLower !== 'internal' && ipLower !== 'n/a') {
      addToPostingMap(byIp, ipLower, i);
      bloom.add(ipLower);
      const subnet = extractSubnet24(ipLower);
      if (subnet) {
        addToPostingMap(bySubnet24, subnet, i);
        bloom.add(subnet);
      }
    }

    const actorLower = ev.actor.toLowerCase();
    if (actorLower) {
      addToPostingMap(byActor, actorLower, i);
      bloom.add(actorLower);
    }

    if (ev.mitreTechnique) {
      const mLower = ev.mitreTechnique.toLowerCase();
      addToPostingMap(byMitre, mLower, i);
      bloom.add(mLower);
    }

    riskEntries[i] = { value: ev.riskScore, docIndex: i };
    tsEntries[i] = { value: ev.timestamp, docIndex: i };

    const pIdx = hashPartition(ev.sourceIp || ev.actor || ev.id, partitionCount);
    partitionDistribution[pIdx] = (partitionDistribution[pIdx] ?? 0) + 1;

    const payloadScalars: string[] = [];
    if (ev.rawPayload && typeof ev.rawPayload === 'object') {
      for (const val of Object.values(ev.rawPayload)) {
        if (typeof val === 'string' || typeof val === 'number') {
          payloadScalars.push(String(val));
        } else if (Array.isArray(val)) {
          for (const item of val) {
            if (typeof item === 'string' || typeof item === 'number') {
              payloadScalars.push(String(item));
            }
          }
        }
      }
    }

    const fullText = [
      ev.id,
      ev.source,
      ev.sourceLabel,
      ev.sourceGroup,
      ev.category,
      ev.severity,
      ev.outcome,
      ev.title,
      ev.summary,
      ev.actor,
      ev.sourceIp,
      ev.target,
      ev.mitreTechnique || '',
      ev.mitreTactic || '',
      ev.linkedTxId || '',
      String(ev.riskScore),
      ev.cefLine || '',
      payloadScalars.join(' ')
    ].join(' ');
    const { tokens, trigrams } = tokenizeForIndex(fullText);
    for (let t = 0; t < tokens.length; t++) {
      addToPostingMap(tokenPostings, tokens[t], i);
      bloom.add(tokens[t]);
      totalPostingRefs += 1;
    }
    for (let g = 0; g < trigrams.length; g++) {
      addToPostingMap(trigramPostings, trigrams[g], i);
      bloom.add(trigrams[g]);
      totalPostingRefs += 1;
    }
  }

  const riskRange = new NumericRangeIndex(riskEntries);
  const timestampRange = new NumericRangeIndex(tsEntries);
  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const estimatedMemoryKb = Number(
    ((totalPostingRefs * 8 + bloom.getStats().memoryKb * 1024 + events.length * 64) / 1024).toFixed(1)
  );

  siemRevisionCounter += 1;

  return {
    events,
    byId,
    bySource,
    bySeverity,
    byOutcome,
    byIp,
    bySubnet24,
    byActor,
    byMitre,
    tokenPostings,
    trigramPostings,
    riskRange,
    timestampRange,
    bloom,
    queryCache: new LruQueryCache<SiemEvent[]>(128),
    partitionDistribution,
    buildTimeMs: Number((t1 - t0).toFixed(2)),
    estimatedMemoryKb,
    revision: siemRevisionCounter
  };
}

export interface SiemIndexedQueryParams {
  query: string;
  sourceFilter: SiemSourceId | 'ALL';
  severityFilter: SiemSeverity | 'ALL';
  eventIdFilter: string[] | null;
}

export interface SiemIndexedQueryResult {
  items: SiemEvent[];
  executionMs: number;
  candidatesEvaluated: number;
  totalEvents: number;
  pruningPct: number;
  cacheHit: boolean;
  strategy: 'LRU_CACHE' | 'BLOOM_REJECT' | 'INDEX_PRUNED' | 'FULL_SCAN';
}

export function querySiemIndex(
  index: SiemSearchIndex,
  params: SiemIndexedQueryParams,
  config: Partial<PipelineOptimizationConfig> = {}
): SiemIndexedQueryResult {
  const useIndex = config.invertedIndexEnabled ?? true;
  const useBloom = config.bloomFilterEnabled ?? true;
  const useBtree = config.btreeRangeEnabled ?? true;
  const useCache = config.lruCacheEnabled ?? true;

  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const trimmed = params.query.trim();
  const idKey = params.eventIdFilter ? params.eventIdFilter.join(',') : '';
  const cacheKey = `${index.revision}|${params.sourceFilter}|${params.severityFilter}|${idKey}|${trimmed.toLowerCase()}`;

  if (useCache) {
    const cached = index.queryCache.get(cacheKey);
    if (cached) {
      const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
      return {
        items: cached,
        executionMs: Number((t1 - t0).toFixed(3)),
        candidatesEvaluated: 0,
        totalEvents: index.events.length,
        pruningPct: 100,
        cacheHit: true,
        strategy: 'LRU_CACHE'
      };
    }
  }

  let candidateIndices: number[] | null = null;
  let usedIndex = false;

  if (useIndex) {
    if (params.eventIdFilter && params.eventIdFilter.length > 0) {
      const ids: number[] = [];
      for (const id of params.eventIdFilter) {
        const idx = index.byId.get(id);
        if (idx !== undefined) ids.push(idx);
      }
      ids.sort((a, b) => a - b);
      candidateIndices = ids;
      usedIndex = true;
    }

    if (params.sourceFilter !== 'ALL') {
      const srcList = index.bySource.get(params.sourceFilter) || [];
      candidateIndices = candidateIndices ? intersectSortedIndices(candidateIndices, srcList) : srcList;
      usedIndex = true;
    }

    if (params.severityFilter !== 'ALL') {
      const sevList = index.bySeverity.get(params.severityFilter) || [];
      candidateIndices = candidateIndices ? intersectSortedIndices(candidateIndices, sevList) : sevList;
      usedIndex = true;
    }

    if (trimmed) {
      const parts = trimmed.split(/\s+/);
      for (let p = 0; p < parts.length; p++) {
        const token = parts[p].toLowerCase();
        if (!token) continue;

        if (token.startsWith('risk>=') && useBtree) {
          const threshold = Number(token.slice(6));
          if (!Number.isNaN(threshold)) {
            const rangeList = index.riskRange.rangeGte(threshold);
            candidateIndices = candidateIndices
              ? intersectSortedIndices(candidateIndices, rangeList)
              : rangeList;
            usedIndex = true;
          }
          continue;
        }

        const colonIdx = token.indexOf(':');
        if (colonIdx > 0) {
          const field = token.slice(0, colonIdx);
          const val = token.slice(colonIdx + 1);
          if (!val) continue;

          if (field === 'severity') {
            const upper = val.toUpperCase() as SiemSeverity;
            const list = index.bySeverity.get(upper);
            if (list) {
              candidateIndices = candidateIndices ? intersectSortedIndices(candidateIndices, list) : list;
              usedIndex = true;
            }
          } else if (field === 'outcome') {
            const list = index.byOutcome.get(val);
            if (list) {
              candidateIndices = candidateIndices ? intersectSortedIndices(candidateIndices, list) : list;
              usedIndex = true;
            }
          } else if (field === 'ip') {
            if (useBloom && val.split('.').length === 4 && !index.bloom.mightContain(val)) {
              if (useCache) index.queryCache.set(cacheKey, []);
              const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
              return {
                items: [],
                executionMs: Number((t1 - t0).toFixed(3)),
                candidatesEvaluated: 0,
                totalEvents: index.events.length,
                pruningPct: 100,
                cacheHit: false,
                strategy: 'BLOOM_REJECT'
              };
            }
            const exact = index.byIp.get(val);
            if (exact) {
              candidateIndices = candidateIndices ? intersectSortedIndices(candidateIndices, exact) : exact;
              usedIndex = true;
            }
          } else if (field === 'actor') {
            const exact = index.byActor.get(val);
            if (exact) {
              candidateIndices = candidateIndices ? intersectSortedIndices(candidateIndices, exact) : exact;
              usedIndex = true;
            }
          } else if (field === 'mitre') {
            const exact = index.byMitre.get(val);
            if (exact) {
              candidateIndices = candidateIndices ? intersectSortedIndices(candidateIndices, exact) : exact;
              usedIndex = true;
            }
          }
        } else if (token.length >= 3) {
          const { trigrams } = tokenizeForIndex(token);
          if (trigrams.length > 0) {
            if (useBloom) {
              for (let g = 0; g < trigrams.length; g++) {
                if (!index.bloom.mightContain(trigrams[g])) {
                  if (useCache) index.queryCache.set(cacheKey, []);
                  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
                  return {
                    items: [],
                    executionMs: Number((t1 - t0).toFixed(3)),
                    candidatesEvaluated: 0,
                    totalEvents: index.events.length,
                    pruningPct: 100,
                    cacheHit: false,
                    strategy: 'BLOOM_REJECT'
                  };
                }
              }
            }
            let posting: number[] | null = null;
            for (let g = 0; g < trigrams.length; g++) {
              const pList = index.trigramPostings.get(trigrams[g]) || [];
              posting = posting ? intersectSortedIndices(posting, pList) : pList;
              if (posting.length === 0) break;
            }
            if (posting) {
              candidateIndices = candidateIndices ? intersectSortedIndices(candidateIndices, posting) : posting;
              usedIndex = true;
            }
          }
        }
      }
    }
  }

  const candidateEvents =
    candidateIndices !== null ? candidateIndices.map(i => index.events[i]) : index.events;

  const idSet = params.eventIdFilter ? new Set(params.eventIdFilter) : null;
  const results: SiemEvent[] = [];

  for (let i = 0; i < candidateEvents.length; i++) {
    const ev = candidateEvents[i];
    if (idSet && !idSet.has(ev.id)) continue;
    if (params.sourceFilter !== 'ALL' && ev.source !== params.sourceFilter) continue;
    if (params.severityFilter !== 'ALL' && ev.severity !== params.severityFilter) continue;
    if (trimmed && !matchesSiemQuery(ev, trimmed)) continue;
    results.push(ev);
  }

  if (useCache) {
    index.queryCache.set(cacheKey, results);
  }

  const t1 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const totalEvents = index.events.length;
  const pruningPct =
    totalEvents === 0
      ? 0
      : Number((((totalEvents - candidateEvents.length) / totalEvents) * 100).toFixed(1));

  return {
    items: results,
    executionMs: Number((t1 - t0).toFixed(3)),
    candidatesEvaluated: candidateEvents.length,
    totalEvents,
    pruningPct: Math.max(0, pruningPct),
    cacheHit: false,
    strategy: usedIndex ? 'INDEX_PRUNED' : 'FULL_SCAN'
  };
}

// ============================================================================
// 3. LIVE SCALE BENCHMARK SUITE (LINEAR SCAN VS INDEXED PIPELINE)
// ============================================================================

export interface BenchmarkQueryRow {
  id: string;
  label: string;
  queryString: string;
  matchCount: number;
  linearScanMs: number;
  indexedMs: number;
  cachedMs: number;
  speedupFactor: number;
  docsScannedLinear: number;
  docsScannedIndexed: number;
  strategy: string;
}

export interface PipelineBenchmarkReport {
  corpusSize: number;
  indexBuildTimeMs: number;
  estimatedMemoryKb: number;
  bloomMemoryKb: number;
  bloomFpRatePct: number;
  dedupReducedCount: number;
  partitionCount: number;
  partitionSkewPct: number;
  throughputEventsPerSec: number;
  avgLinearMs: number;
  avgIndexedMs: number;
  overallSpeedupFactor: number;
  queries: BenchmarkQueryRow[];
  executedAt: number;
}

const BENCH_SOURCES: SiemSourceId[] = [
  'LEDGER',
  'IDS_IPS',
  'MALWARE',
  'DLP',
  'UEBA',
  'THREAT_INTEL',
  'AML',
  'SECURITY_AUDIT'
];
const BENCH_SEVERITIES: SiemSeverity[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW', 'INFO'];
const BENCH_OUTCOMES: SiemEvent['outcome'][] = ['BLOCKED', 'DETECTED', 'MITIGATED', 'MONITORED', 'ALLOWED'];
const BENCH_ACTORS = [
  'usr_alpha_910',
  'usr_treasury_44',
  'svc_wire_gateway',
  'usr_retail_882',
  'ext_partner_api',
  'analyst_tier3'
];
const BENCH_MITRE = ['T1021', 'T1041', 'T1204', 'T1565', 'T1078', 'T1110'];

export function runIndexingScaleBenchmark(
  corpusSize: number,
  config: PipelineOptimizationConfig
): PipelineBenchmarkReport {
  const safeSize = Math.max(500, Math.min(25000, corpusSize));
  const now = Date.now();

  // Generate deterministic synthetic SIEM corpus (with ~6% duplicate events to exercise dedup)
  const rawEvents: SiemEvent[] = new Array(safeSize);
  const seenSignatures = new Set<string>();
  let dedupReducedCount = 0;

  for (let i = 0; i < safeSize; i++) {
    const isDuplicate = config.dedupEnabled && i > 20 && i % 17 === 0;
    const baseIdx = isDuplicate ? i - 17 : i;
    const source = BENCH_SOURCES[baseIdx % BENCH_SOURCES.length];
    const severity =
      baseIdx % 23 === 0
        ? 'CRITICAL'
        : baseIdx % 7 === 0
          ? 'HIGH'
          : BENCH_SEVERITIES[baseIdx % BENCH_SEVERITIES.length];
    const outcome = BENCH_OUTCOMES[baseIdx % BENCH_OUTCOMES.length];
    const actor = BENCH_ACTORS[baseIdx % BENCH_ACTORS.length];
    const octet3 = (baseIdx * 13) % 250;
    const octet4 = ((baseIdx * 29) % 240) + 10;
    const sourceIp = baseIdx === 42 || baseIdx === 319 ? '185.220.101.44' : `10.${(baseIdx % 60) + 1}.${octet3}.${octet4}`;
    const riskScore =
      severity === 'CRITICAL' ? 88 + (baseIdx % 12) : severity === 'HIGH' ? 68 + (baseIdx % 18) : (baseIdx * 7) % 62;
    const mitre = BENCH_MITRE[baseIdx % BENCH_MITRE.length];
    const sig = `${source}|${actor}|${sourceIp}|${mitre}|${riskScore}`;

    if (config.dedupEnabled && seenSignatures.has(sig)) {
      dedupReducedCount += 1;
    } else {
      seenSignatures.add(sig);
    }

    rawEvents[i] = {
      id: `BENCH-${i}`,
      timestamp: now - (safeSize - i) * 1200,
      source,
      sourceLabel: source,
      sourceGroup: source === 'LEDGER' ? 'UNIFIED_LEDGER' : 'DEFENSE',
      category: source === 'LEDGER' ? 'Payment Telemetry' : 'Security Alert',
      severity,
      outcome,
      title:
        baseIdx % 41 === 0
          ? `Credential stuffing & high-velocity wire burst #${baseIdx}`
          : `Telemetry event #${baseIdx} on ${source}`,
      summary: `Automated ingestion record for ${actor} from ${sourceIp} with risk ${riskScore}`,
      actor,
      sourceIp,
      target: `gateway-node-${baseIdx % 12}`,
      mitreTechnique: mitre,
      mitreTactic: 'Lateral Movement',
      riskScore,
      linkedView: 'SIEM',
      cefLine: '',
      rawPayload: {}
    };
  }

  const effectiveEvents = config.dedupEnabled
    ? rawEvents.slice(0, Math.max(100, safeSize - dedupReducedCount))
    : rawEvents;

  const index = buildSiemIndex(effectiveEvents, config.partitionCount);
  const throughputEventsPerSec = Math.round(
    effectiveEvents.length / Math.max(0.001, index.buildTimeMs / 1000)
  );

  // Partition skew calculation
  const avgPerPartition = effectiveEvents.length / Math.max(1, config.partitionCount);
  const maxPartition = Math.max(...index.partitionDistribution, 0);
  const partitionSkewPct =
    avgPerPartition === 0
      ? 0
      : Number((((maxPartition - avgPerPartition) / avgPerPartition) * 100).toFixed(1));

  const querySpecs: { id: string; label: string; queryString: string; source: SiemSourceId | 'ALL'; severity: SiemSeverity | 'ALL' }[] = [
    {
      id: 'Q1',
      label: 'Exact IP Threat Pivot',
      queryString: 'ip:185.220.101.44',
      source: 'ALL',
      severity: 'ALL'
    },
    {
      id: 'Q2',
      label: 'Composite Severity + Risk Range',
      queryString: 'risk>=92',
      source: 'LEDGER',
      severity: 'CRITICAL'
    },
    {
      id: 'Q3',
      label: 'Full-Text Trigram Search',
      queryString: 'credential stuffing',
      source: 'ALL',
      severity: 'ALL'
    },
    {
      id: 'Q4',
      label: 'Non-Existent IOC (Bloom Filter)',
      queryString: 'ip:203.0.113.254',
      source: 'ALL',
      severity: 'ALL'
    }
  ];

  // Repeat each probe 5x for stable sub-millisecond timing
  const REPEATS = 5;
  const rows: BenchmarkQueryRow[] = querySpecs.map(spec => {
    const tLin0 = performance.now();
    let linMatchCount = 0;
    for (let r = 0; r < REPEATS; r++) {
      const res = effectiveEvents.filter(ev => {
        if (spec.source !== 'ALL' && ev.source !== spec.source) return false;
        if (spec.severity !== 'ALL' && ev.severity !== spec.severity) return false;
        return matchesSiemQuery(ev, spec.queryString);
      });
      linMatchCount = res.length;
    }
    const linearScanMs = Number(((performance.now() - tLin0) / REPEATS).toFixed(3));

    // Cold indexed execution (cache bypassed)
    const tIdx0 = performance.now();
    let idxRes = querySiemIndex(
      index,
      {
        query: spec.queryString,
        sourceFilter: spec.source,
        severityFilter: spec.severity,
        eventIdFilter: null
      },
      { ...config, lruCacheEnabled: false }
    );
    for (let r = 1; r < REPEATS; r++) {
      idxRes = querySiemIndex(
        index,
        {
          query: spec.queryString,
          sourceFilter: spec.source,
          severityFilter: spec.severity,
          eventIdFilter: null
        },
        { ...config, lruCacheEnabled: false }
      );
    }
    const indexedMs = Number(((performance.now() - tIdx0) / REPEATS).toFixed(3));

    // Warm LRU cache execution
    querySiemIndex(
      index,
      {
        query: spec.queryString,
        sourceFilter: spec.source,
        severityFilter: spec.severity,
        eventIdFilter: null
      },
      config
    );
    const tCache0 = performance.now();
    for (let r = 0; r < REPEATS; r++) {
      querySiemIndex(
        index,
        {
          query: spec.queryString,
          sourceFilter: spec.source,
          severityFilter: spec.severity,
          eventIdFilter: null
        },
        config
      );
    }
    const cachedMs = Number(((performance.now() - tCache0) / REPEATS).toFixed(3));

    const effectiveIndexed = Math.max(0.005, indexedMs);
    const speedupFactor = Number((linearScanMs / effectiveIndexed).toFixed(1));

    return {
      id: spec.id,
      label: spec.label,
      queryString: spec.queryString,
      matchCount: linMatchCount,
      linearScanMs,
      indexedMs,
      cachedMs,
      speedupFactor,
      docsScannedLinear: effectiveEvents.length,
      docsScannedIndexed: idxRes.candidatesEvaluated,
      strategy: idxRes.strategy
    };
  });

  const avgLinearMs = Number(
    (rows.reduce((sum, r) => sum + r.linearScanMs, 0) / rows.length).toFixed(3)
  );
  const avgIndexedMs = Number(
    (rows.reduce((sum, r) => sum + r.indexedMs, 0) / rows.length).toFixed(3)
  );
  const overallSpeedupFactor = Number(
    (avgLinearMs / Math.max(0.005, avgIndexedMs)).toFixed(1)
  );

  const bloomStats = index.bloom.getStats();

  return {
    corpusSize: effectiveEvents.length,
    indexBuildTimeMs: index.buildTimeMs,
    estimatedMemoryKb: index.estimatedMemoryKb,
    bloomMemoryKb: bloomStats.memoryKb,
    bloomFpRatePct: bloomStats.estimatedFpRatePct,
    dedupReducedCount,
    partitionCount: config.partitionCount,
    partitionSkewPct,
    throughputEventsPerSec,
    avgLinearMs,
    avgIndexedMs,
    overallSpeedupFactor,
    queries: rows,
    executedAt: Date.now()
  };
}

// ============================================================================
// 4. FIRESTORE COMPOSITE INDEX BLUEPRINT DEFINITIONS
// ============================================================================

export interface FirestoreCompositeIndexSpec {
  collectionGroup: string;
  queryScope: 'COLLECTION';
  fields: { fieldPath: string; order: 'ASCENDING' | 'DESCENDING' }[];
  purpose: string;
  eliminates: string;
}

export const RECOMMENDED_FIRESTORE_INDEXES: FirestoreCompositeIndexSpec[] = [
  {
    collectionGroup: 'transactions',
    queryScope: 'COLLECTION',
    fields: [
      { fieldPath: 'status', order: 'ASCENDING' },
      { fieldPath: 'score', order: 'DESCENDING' },
      { fieldPath: 'timestamp', order: 'DESCENDING' }
    ],
    purpose: 'Accelerates Unified Activity Ledger critical/blocked queues ordered by risk and recency.',
    eliminates: 'Client-side O(N log N) sorting and unindexed status/score collection scans.'
  },
  {
    collectionGroup: 'transactions',
    queryScope: 'COLLECTION',
    fields: [
      { fieldPath: 'analystId', order: 'ASCENDING' },
      { fieldPath: 'timestamp', order: 'DESCENDING' }
    ],
    purpose: 'Powers operator-scoped forensic queues and real-time onSnapshot pagination.',
    eliminates: 'Full collection reads when filtering by assigned analyst.'
  },
  {
    collectionGroup: 'cases',
    queryScope: 'COLLECTION',
    fields: [
      { fieldPath: 'status', order: 'ASCENDING' },
      { fieldPath: 'updatedAt', order: 'DESCENDING' }
    ],
    purpose: 'Indexes active SIEM-escalated and fraud investigation cases by lifecycle state.',
    eliminates: 'Latency spikes in Case Management triage lists at high case counts.'
  },
  {
    collectionGroup: 'security_logs',
    queryScope: 'COLLECTION',
    fields: [
      { fieldPath: 'severity', order: 'ASCENDING' },
      { fieldPath: 'timestamp', order: 'DESCENDING' }
    ],
    purpose: 'Enables sub-50ms SIEM audit log ingestion and severity-partitioned queries.',
    eliminates: 'Sequential timestamp scans across historical security audit records.'
  },
  {
    collectionGroup: 'aml_cases',
    queryScope: 'COLLECTION',
    fields: [
      { fieldPath: 'riskLevel', order: 'ASCENDING' },
      { fieldPath: 'status', order: 'ASCENDING' },
      { fieldPath: 'updatedAt', order: 'DESCENDING' }
    ],
    purpose: 'Supports regulatory SAR filing queues filtered by AML risk tier.',
    eliminates: 'Cross-field filtering latency in AML Compliance views.'
  },
  {
    collectionGroup: 'settings_audit_logs',
    queryScope: 'COLLECTION',
    fields: [
      { fieldPath: 'settingCategory', order: 'ASCENDING' },
      { fieldPath: 'timestamp', order: 'DESCENDING' }
    ],
    purpose: 'Speeds up Settings Audit Modal timeline filtering by configuration domain.',
    eliminates: 'Linear filtering across audit history streams.'
  }
];

export function serializeFirestoreIndexesJson(): string {
  return JSON.stringify(
    {
      indexes: RECOMMENDED_FIRESTORE_INDEXES.map(spec => ({
        collectionGroup: spec.collectionGroup,
        queryScope: spec.queryScope,
        fields: spec.fields
      })),
      fieldOverrides: []
    },
    null,
    2
  );
}
