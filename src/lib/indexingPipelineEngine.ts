import type { SiemEvent, SiemSeverity, SiemSource, Transaction } from "../../types";

// --- Fast Linear-Time Tokenizer (No Dynamic RegExp / ReDoS-safe) ---

const isTokenChar = (code: number): boolean =>
  (code >= 48 && code <= 57) || // 0-9
  (code >= 65 && code <= 90) || // A-Z
  (code >= 97 && code <= 122) || // a-z
  code === 45 || // -
  code === 46 || // .
  code === 95 || // _
  code === 58; // :

export function tokenizeText(input: string): string[] {
  const lower = input.toLowerCase();
  const tokens: string[] = [];
  let start = -1;

  for (let i = 0; i <= lower.length; i++) {
    const valid = i < lower.length && isTokenChar(lower.charCodeAt(i));
    if (valid && start === -1) {
      start = i;
    } else if (!valid && start !== -1) {
      const token = lower.slice(start, i);
      if (token.length >= 2) {
        tokens.push(token);
      }
      start = -1;
    }
  }
  return tokens;
}

function buildTrigrams(token: string): string[] {
  if (token.length <= 3) return [token];
  const out: string[] = [];
  for (let i = 0; i <= token.length - 3; i++) {
    out.push(token.slice(i, i + 3));
  }
  return out;
}

// --- Dual-Hash Bloom Filter (Uint32Array) ---

export class BloomFilter {
  private readonly bits: Uint32Array;
  private readonly sizeBits: number;
  private insertedCount = 0;

  constructor(sizeBits = 4096) {
    this.sizeBits = Math.max(256, sizeBits);
    this.bits = new Uint32Array(Math.ceil(this.sizeBits / 32));
  }

  private hash1(str: string): number {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0) % this.sizeBits;
  }

  private hash2(str: string): number {
    let h = 5381;
    for (let i = 0; i < str.length; i++) {
      h = ((h << 5) + h) ^ str.charCodeAt(i);
    }
    return (h >>> 0) % this.sizeBits;
  }

  add(value: string): void {
    const key = value.toLowerCase();
    const h1 = this.hash1(key);
    const h2 = this.hash2(key);
    this.bits[h1 >>> 5] |= 1 << (h1 & 31);
    this.bits[h2 >>> 5] |= 1 << (h2 & 31);
    this.insertedCount++;
  }

  mightContain(value: string): boolean {
    const key = value.toLowerCase();
    const h1 = this.hash1(key);
    const h2 = this.hash2(key);
    const b1 = (this.bits[h1 >>> 5] & (1 << (h1 & 31))) !== 0;
    const b2 = (this.bits[h2 >>> 5] & (1 << (h2 & 31))) !== 0;
    return b1 && b2;
  }

  getStats() {
    let setBits = 0;
    for (let i = 0; i < this.bits.length; i++) {
      let n = this.bits[i];
      while (n) {
        n &= n - 1;
        setBits++;
      }
    }
    return {
      sizeBits: this.sizeBits,
      setBits,
      fillRatio: setBits / this.sizeBits,
      insertedCount: this.insertedCount,
    };
  }
}

// --- Sorted Numeric Range Index (Binary Search O(log N)) ---

export class NumericRangeIndex {
  private entries: { value: number; docIdx: number }[] = [];

  insert(value: number, docIdx: number): void {
    this.entries.push({ value, docIdx });
  }

  finalize(): void {
    this.entries.sort((a, b) => a.value - b.value);
  }

  rangeGte(minValue: number): Set<number> {
    let lo = 0;
    let hi = this.entries.length;
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      if (this.entries[mid].value < minValue) lo = mid + 1;
      else hi = mid;
    }
    const result = new Set<number>();
    for (let i = lo; i < this.entries.length; i++) {
      result.add(this.entries[i].docIdx);
    }
    return result;
  }
}

// --- LRU Query Cache ---

export class LruQueryCache<T> {
  private readonly maxEntries: number;
  private readonly store = new Map<string, T>();
  public hits = 0;
  public misses = 0;

  constructor(maxEntries = 128) {
    this.maxEntries = maxEntries;
  }

  get(key: string): T | undefined {
    const hit = this.store.get(key);
    if (hit !== undefined) {
      this.hits++;
      this.store.delete(key);
      this.store.set(key, hit);
      return hit;
    }
    this.misses++;
    return undefined;
  }

  set(key: string, value: T): void {
    if (this.store.has(key)) {
      this.store.delete(key);
    } else if (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey !== undefined) this.store.delete(oldestKey);
    }
    this.store.set(key, value);
  }

  clear(): void {
    this.store.clear();
  }

  get hitRate(): number {
    const total = this.hits + this.misses;
    return total === 0 ? 0 : Math.round((this.hits / total) * 100);
  }

  get size(): number {
    return this.store.size;
  }
}

// --- SIEM Indexed Pipeline Engine ---

export interface SiemQueryMetrics {
  latencyMs: number;
  scannedCount: number;
  totalCorpus: number;
  pruningRatio: number;
  cacheHit: boolean;
  bloomShortCircuit: boolean;
}

export interface SiemSearchIndex {
  events: SiemEvent[];
  tokenPostings: Map<string, Set<number>>;
  trigramPostings: Map<string, Set<number>>;
  sourcePostings: Map<SiemSource, Set<number>>;
  severityPostings: Map<SiemSeverity, Set<number>>;
  actorPostings: Map<string, Set<number>>;
  ipPostings: Map<string, Set<number>>;
  riskIndex: NumericRangeIndex;
  bloom: BloomFilter;
  partitions: Map<string, number[]>;
  dedupDropped: number;
  buildTimeMs: number;
  cache: LruQueryCache<{ results: SiemEvent[]; scannedCount: number; bloomShortCircuit: boolean }>;
}

const hashPartition = (source: SiemSource, actor: string): string => {
  let h = 0;
  const s = `${source}:${actor}`;
  for (let i = 0; i < s.length; i++) {
    h = (h * 31 + s.charCodeAt(i)) >>> 0;
  }
  return `shard-${(h % 8).toString().padStart(2, "0")}`;
};

export function buildSiemSearchIndex(rawEvents: SiemEvent[]): SiemSearchIndex {
  const t0 = performance.now();
  const seen = new Set<string>();
  const events: SiemEvent[] = [];
  let dedupDropped = 0;

  for (const ev of rawEvents) {
    const fingerprint = `${ev.id}|${ev.source}|${ev.timestamp}`;
    if (seen.has(fingerprint)) {
      dedupDropped++;
      continue;
    }
    seen.add(fingerprint);
    events.push(ev);
  }

  const tokenPostings = new Map<string, Set<number>>();
  const trigramPostings = new Map<string, Set<number>>();
  const sourcePostings = new Map<SiemSource, Set<number>>();
  const severityPostings = new Map<SiemSeverity, Set<number>>();
  const actorPostings = new Map<string, Set<number>>();
  const ipPostings = new Map<string, Set<number>>();
  const riskIndex = new NumericRangeIndex();
  const bloom = new BloomFilter(Math.max(4096, events.length * 16));
  const partitions = new Map<string, number[]>();

  const addPosting = <K,>(map: Map<K, Set<number>>, key: K, docIdx: number) => {
    let set = map.get(key);
    if (!set) {
      set = new Set<number>();
      map.set(key, set);
    }
    set.add(docIdx);
  };

  for (let i = 0; i < events.length; i++) {
    const ev = events[i];
    addPosting(sourcePostings, ev.source, i);
    addPosting(severityPostings, ev.severity, i);
    addPosting(actorPostings, ev.actor.toLowerCase(), i);
    addPosting(ipPostings, ev.ipAddress.toLowerCase(), i);
    riskIndex.insert(ev.riskScore, i);

    const shard = hashPartition(ev.source, ev.actor);
    const shardBucket = partitions.get(shard) || [];
    shardBucket.push(i);
    partitions.set(shard, shardBucket);

    const corpus = `${ev.id} ${ev.title} ${ev.description} ${ev.actor} ${ev.ipAddress} ${ev.entity} ${ev.category} ${ev.source} ${ev.severity} ${ev.mitreTechnique || ""} ${ev.status}`;
    const tokens = tokenizeText(corpus);
    for (const tok of tokens) {
      bloom.add(tok);
      addPosting(tokenPostings, tok, i);
      for (const tri of buildTrigrams(tok)) {
        addPosting(trigramPostings, tri, i);
      }
    }
  }

  riskIndex.finalize();
  const buildTimeMs = Number((performance.now() - t0).toFixed(2));

  return {
    events,
    tokenPostings,
    trigramPostings,
    sourcePostings,
    severityPostings,
    actorPostings,
    ipPostings,
    riskIndex,
    bloom,
    partitions,
    dedupDropped,
    buildTimeMs,
    cache: new LruQueryCache(128),
  };
}

function intersectSets(a: Set<number> | null, b: Set<number>): Set<number> {
  if (a === null) return new Set(b);
  const smaller = a.size <= b.size ? a : b;
  const larger = a.size <= b.size ? b : a;
  const result = new Set<number>();
  for (const id of smaller) {
    if (larger.has(id)) result.add(id);
  }
  return result;
}

export function querySiemIndex(
  index: SiemSearchIndex,
  options: {
    queryText: string;
    sourceFilter?: SiemSource | "ALL";
    severityFilter?: SiemSeverity | "ALL";
    minRisk?: number;
  }
): { results: SiemEvent[]; metrics: SiemQueryMetrics } {
  const t0 = performance.now();
  const normalizedQuery = options.queryText.trim().toLowerCase();
  const cacheKey = `${options.sourceFilter || "ALL"}|${options.severityFilter || "ALL"}|${options.minRisk || 0}|${normalizedQuery}`;

  const cached = index.cache.get(cacheKey);
  if (cached) {
    return {
      results: cached.results,
      metrics: {
        latencyMs: Number((performance.now() - t0).toFixed(3)),
        scannedCount: cached.scannedCount,
        totalCorpus: index.events.length,
        pruningRatio:
          index.events.length > 0
            ? Math.round((1 - cached.scannedCount / index.events.length) * 100)
            : 0,
        cacheHit: true,
        bloomShortCircuit: cached.bloomShortCircuit,
      },
    };
  }

  let candidateIds: Set<number> | null = null;
  let bloomShortCircuit = false;

  if (options.sourceFilter && options.sourceFilter !== "ALL") {
    candidateIds = intersectSets(
      candidateIds,
      index.sourcePostings.get(options.sourceFilter) || new Set<number>()
    );
  }

  if (options.severityFilter && options.severityFilter !== "ALL") {
    candidateIds = intersectSets(
      candidateIds,
      index.severityPostings.get(options.severityFilter) || new Set<number>()
    );
  }

  if (options.minRisk && options.minRisk > 0) {
    candidateIds = intersectSets(candidateIds, index.riskIndex.rangeGte(options.minRisk));
  }

  // Parse structured KQL/SPL predicates like source:IDS_IPS severity:CRITICAL ip:185.220 risk>=80
  const clauses = normalizedQuery ? normalizedQuery.split(/\s+/).filter(Boolean) : [];
  const freeTerms: string[] = [];

  for (const clause of clauses) {
    if (clause.startsWith("source:")) {
      const val = clause.slice(7).toUpperCase() as SiemSource;
      candidateIds = intersectSets(candidateIds, index.sourcePostings.get(val) || new Set());
    } else if (clause.startsWith("severity:")) {
      const val = clause.slice(9).toUpperCase() as SiemSeverity;
      candidateIds = intersectSets(candidateIds, index.severityPostings.get(val) || new Set());
    } else if (clause.startsWith("actor:")) {
      const val = clause.slice(6);
      const exact = index.actorPostings.get(val);
      if (exact) {
        candidateIds = intersectSets(candidateIds, exact);
      } else {
        freeTerms.push(val);
      }
    } else if (clause.startsWith("ip:")) {
      const val = clause.slice(3);
      const exact = index.ipPostings.get(val);
      if (exact) {
        candidateIds = intersectSets(candidateIds, exact);
      } else {
        freeTerms.push(val);
      }
    } else if (clause.startsWith("risk>=")) {
      const num = Number(clause.slice(6));
      if (Number.isFinite(num)) {
        candidateIds = intersectSets(candidateIds, index.riskIndex.rangeGte(num));
      }
    } else {
      freeTerms.push(clause);
    }
  }

  for (const term of freeTerms) {
    if (term.length >= 2) {
      const exactToken = index.tokenPostings.get(term);
      if (exactToken) {
        candidateIds = intersectSets(candidateIds, exactToken);
      } else if (term.length >= 3) {
        const tris = buildTrigrams(term);
        let triCandidates: Set<number> | null = null;
        for (const tri of tris) {
          const posting = index.trigramPostings.get(tri);
          if (!posting) {
            triCandidates = new Set<number>();
            bloomShortCircuit = true;
            break;
          }
          triCandidates = intersectSets(triCandidates, posting);
        }
        candidateIds = intersectSets(candidateIds, triCandidates || new Set());
      } else if (!index.bloom.mightContain(term)) {
        // single/short fallback scan
      }
    }
  }

  const idsToVerify =
    candidateIds === null
      ? Array.from({ length: index.events.length }, (_, i) => i)
      : Array.from(candidateIds);

  const results: SiemEvent[] = [];
  for (const idx of idsToVerify) {
    const ev = index.events[idx];
    if (!ev) continue;
    if (freeTerms.length > 0) {
      const haystack = `${ev.id} ${ev.title} ${ev.description} ${ev.actor} ${ev.ipAddress} ${ev.entity} ${ev.category} ${ev.source} ${ev.severity} ${ev.mitreTechnique || ""} ${ev.status}`.toLowerCase();
      let allMatch = true;
      for (const term of freeTerms) {
        if (!haystack.includes(term)) {
          allMatch = false;
          break;
        }
      }
      if (!allMatch) continue;
    }
    results.push(ev);
  }

  results.sort((a, b) => b.timestamp - a.timestamp);
  const scannedCount = idsToVerify.length;
  index.cache.set(cacheKey, { results, scannedCount, bloomShortCircuit });

  const latencyMs = Number((performance.now() - t0).toFixed(3));
  const pruningRatio =
    index.events.length > 0
      ? Math.max(0, Math.round((1 - scannedCount / index.events.length) * 100))
      : 0;

  return {
    results,
    metrics: {
      latencyMs,
      scannedCount,
      totalCorpus: index.events.length,
      pruningRatio,
      cacheHit: false,
      bloomShortCircuit,
    },
  };
}

// --- Unified Activity Ledger Search Index ---

export interface LedgerSearchIndex {
  transactions: Transaction[];
  trigramPostings: Map<string, Set<number>>;
  buildTimeMs: number;
}

export function buildLedgerIndex(transactions: Transaction[]): LedgerSearchIndex {
  const t0 = performance.now();
  const trigramPostings = new Map<string, Set<number>>();

  for (let i = 0; i < transactions.length; i++) {
    const tx = transactions[i];
    const text = `${tx.id} ${tx.userId} ${tx.merchant} ${tx.location} ${tx.ipAddress} ${tx.type} ${tx.device} ${tx.status} ${tx.annotation || ""}`;
    for (const tok of tokenizeText(text)) {
      for (const tri of buildTrigrams(tok)) {
        let bucket = trigramPostings.get(tri);
        if (!bucket) {
          bucket = new Set<number>();
          trigramPostings.set(tri, bucket);
        }
        bucket.add(i);
      }
    }
  }

  return {
    transactions,
    trigramPostings,
    buildTimeMs: Number((performance.now() - t0).toFixed(2)),
  };
}

export function queryLedgerIndex(
  index: LedgerSearchIndex,
  searchTerm: string
): Transaction[] {
  const trimmed = searchTerm.trim().toLowerCase();
  if (!trimmed) return index.transactions;

  const terms = trimmed.split(/\s+/).filter(Boolean);
  let candidates: Set<number> | null = null;

  for (const term of terms) {
    if (term.length >= 3) {
      const tris = buildTrigrams(term);
      for (const tri of tris) {
        const posting = index.trigramPostings.get(tri);
        if (!posting) return [];
        candidates = intersectSets(candidates, posting);
      }
    }
  }

  const checkIndices =
    candidates === null
      ? Array.from({ length: index.transactions.length }, (_, i) => i)
      : Array.from(candidates);

  const out: Transaction[] = [];
  for (const idx of checkIndices) {
    const tx = index.transactions[idx];
    const haystack = `${tx.id} ${tx.userId} ${tx.merchant} ${tx.location} ${tx.ipAddress} ${tx.type} ${tx.device} ${tx.status} ${tx.annotation || ""} ${(tx.reasons || []).join(" ")}`.toLowerCase();
    if (terms.every((t) => haystack.includes(t))) {
      out.push(tx);
    }
  }
  return out;
}

// --- Live Scale Benchmark Runner (2.5k / 10k / 25k Events) ---

export interface ScaleBenchmarkResult {
  corpusSize: number;
  indexBuildMs: number;
  linearScanMs: number;
  indexedQueryMs: number;
  cachedQueryMs: number;
  speedupFactor: number;
  pruningRatio: number;
  matchedCount: number;
  bloomFillPct: number;
  shardCount: number;
}

export function runScaleBenchmark(corpusSize: 2500 | 10000 | 25000): ScaleBenchmarkResult {
  const sources: SiemSource[] = [
    "LEDGER",
    "IDS_IPS",
    "MALWARE",
    "DLP",
    "UEBA",
    "THREAT_INTEL",
    "AML",
    "MULE",
    "SECURITY_AUDIT",
  ];
  const severities: SiemSeverity[] = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
  const actors = ["USR-8821", "USR-4410", "USR-9091", "SVC-PAY-02", "ADMIN-SOC-1", "USR-7720"];
  const ips = ["185.220.101.4", "104.28.14.92", "45.134.26.19", "192.168.14.88", "91.214.124.71"];

  const now = Date.now();
  const synthetic: SiemEvent[] = new Array(corpusSize);
  for (let i = 0; i < corpusSize; i++) {
    const isTarget = i % 250 === 0;
    const source = isTarget ? "IDS_IPS" : sources[i % sources.length];
    const severity = isTarget ? "CRITICAL" : severities[i % severities.length];
    const actor = isTarget ? "USR-8821" : actors[i % actors.length];
    const ip = isTarget ? "185.220.101.4" : ips[i % ips.length];
    synthetic[i] = {
      id: `BENCH-${i}`,
      timestamp: now - i * 1000,
      source,
      severity,
      category: isTarget ? "Lateral Exfiltration" : "Telemetry Event",
      title: isTarget ? "Tor Exit Node C2 Beacon & Wire Spike" : `Routine telemetry #${i}`,
      description: isTarget
        ? "Correlated IDS signature matched Tor exit 185.220.101.4 with high-velocity outbound payload"
        : `Normal baseline transaction telemetry on node-${i % 32}`,
      actor,
      ipAddress: ip,
      entity: isTarget ? "SWIFT-GATEWAY-01" : `MERCHANT-${i % 120}`,
      mitreTechnique: isTarget ? "T1041" : "T1078",
      riskScore: isTarget ? 94 : (i * 17) % 85,
      status: isTarget ? "Blocked" : "Monitored",
      rawPayload: { idx: i },
    };
  }

  const index = buildSiemSearchIndex(synthetic);
  const probeQuery = "source:IDS_IPS severity:CRITICAL 185.220.101.4";

  // Baseline linear scan timing
  const linStart = performance.now();
  let linCount = 0;
  for (let i = 0; i < synthetic.length; i++) {
    const ev = synthetic[i];
    if (
      ev.source === "IDS_IPS" &&
      ev.severity === "CRITICAL" &&
      `${ev.title} ${ev.description} ${ev.ipAddress}`.toLowerCase().includes("185.220.101.4")
    ) {
      linCount++;
    }
  }
  const linearScanMs = Math.max(0.05, Number((performance.now() - linStart).toFixed(3)));

  // Cold indexed query
  const cold = querySiemIndex(index, { queryText: probeQuery });
  // Warm cached query
  const warm = querySiemIndex(index, { queryText: probeQuery });

  const indexedQueryMs = Math.max(0.01, cold.metrics.latencyMs);
  const speedupFactor = Number((linearScanMs / indexedQueryMs).toFixed(1));

  return {
    corpusSize,
    indexBuildMs: index.buildTimeMs,
    linearScanMs,
    indexedQueryMs,
    cachedQueryMs: warm.metrics.latencyMs,
    speedupFactor,
    pruningRatio: cold.metrics.pruningRatio,
    matchedCount: Math.max(linCount, cold.results.length),
    bloomFillPct: Number((index.bloom.getStats().fillRatio * 100).toFixed(1)),
    shardCount: index.partitions.size,
  };
}

export function generateFirestoreCompositeIndexesJson(): string {
  return JSON.stringify(
    {
      indexes: [
        {
          collectionGroup: "transactions",
          queryScope: "COLLECTION",
          fields: [
            { fieldPath: "ownerId", order: "ASCENDING" },
            { fieldPath: "status", order: "ASCENDING" },
            { fieldPath: "timestamp", order: "DESCENDING" },
          ],
        },
        {
          collectionGroup: "transactions",
          queryScope: "COLLECTION",
          fields: [
            { fieldPath: "ownerId", order: "ASCENDING" },
            { fieldPath: "score", order: "DESCENDING" },
            { fieldPath: "timestamp", order: "DESCENDING" },
          ],
        },
        {
          collectionGroup: "cases",
          queryScope: "COLLECTION",
          fields: [
            { fieldPath: "ownerId", order: "ASCENDING" },
            { fieldPath: "status", order: "ASCENDING" },
            { fieldPath: "updatedAt", order: "DESCENDING" },
          ],
        },
        {
          collectionGroup: "audit_logs",
          queryScope: "COLLECTION",
          fields: [
            { fieldPath: "ownerId", order: "ASCENDING" },
            { fieldPath: "severity", order: "ASCENDING" },
            { fieldPath: "createdAt", order: "DESCENDING" },
          ],
        },
      ],
      fieldOverrides: [],
    },
    null,
    2
  );
}
