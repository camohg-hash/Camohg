import type {
  MuleAccountProfile,
  MuleAccountStatus,
  MuleRingCluster,
  MuleTypology,
  Transaction,
} from "../../types";

export interface MuleDetectionThresholds {
  minPassThroughPct: number;
  maxDwellMinutes: number;
  maxNewAccountAgeDays: number;
  minFanInSenders: number;
}

export const DEFAULT_MULE_THRESHOLDS: MuleDetectionThresholds = {
  minPassThroughPct: 75,
  maxDwellMinutes: 45,
  maxNewAccountAgeDays: 90,
  minFanInSenders: 3,
};

const now = Date.now();
const mins = (m: number) => now - m * 60 * 1000;

export const INITIAL_MULE_ACCOUNTS: MuleAccountProfile[] = [
  {
    id: "MULE-001",
    accountId: "USR-1044",
    holderAlias: "Synthetic Retail Onboarding #44",
    ringId: "RING-ALPHA-01",
    typology: "Synthetic Mule Account",
    muleScore: 95,
    passThroughRatioPct: 96,
    avgDwellMinutes: 11,
    fanInSenders: 7,
    fanOutRecipients: 2,
    inboundVolume: 59400,
    outboundVolume: 57020,
    accountAgeDays: 15,
    sharedDeviceHash: "DEV-FP-98A4C1",
    ipAddress: "45.134.26.19",
    location: "Bucharest, RO",
    status: "Active",
    lastActivity: mins(7),
    linkedTransactionIds: [],
    signals: [
      "96% pass-through drained within 11 minutes",
      "15-day-old account receiving 7 unrelated P2P inflows",
      "Shared headless device fingerprint DEV-FP-98A4C1 across 3 accounts",
    ],
  },
  {
    id: "MULE-002",
    accountId: "USR-8821",
    holderAlias: "Dormant Private Wealth Conduit",
    ringId: "RING-ALPHA-01",
    typology: "Crypto Off-Ramp Mule",
    muleScore: 92,
    passThroughRatioPct: 93,
    avgDwellMinutes: 14,
    fanInSenders: 5,
    fanOutRecipients: 1,
    inboundVolume: 84200,
    outboundVolume: 78300,
    accountAgeDays: 1240,
    sharedDeviceHash: "DEV-FP-98A4C1",
    ipAddress: "185.220.101.4",
    location: "Frankfurt Tor Exit",
    status: "Active",
    lastActivity: mins(4),
    linkedTransactionIds: [],
    signals: [
      "Dormant account sudden wire-to-VASP off-ramp burst",
      "Connected to Tor Exit 185.220.101.4 & shared mule device hash",
      "Rapid multi-hop consolidation to Offshore VASP Desk",
    ],
  },
  {
    id: "MULE-003",
    accountId: "USR-3155",
    holderAlias: "East-Coast Smurfing Aggregator",
    ringId: "RING-BETA-02",
    typology: "Fan-In Collector",
    muleScore: 86,
    passThroughRatioPct: 89,
    avgDwellMinutes: 23,
    fanInSenders: 9,
    fanOutRecipients: 2,
    inboundVolume: 44800,
    outboundVolume: 39870,
    accountAgeDays: 82,
    sharedDeviceHash: "DEV-FP-31B7E0",
    ipAddress: "104.28.14.92",
    location: "Singapore Proxy",
    status: "Active",
    lastActivity: mins(19),
    linkedTransactionIds: [],
    signals: [
      "9 distinct retail senders structured under $5,000 threshold",
      "89% outbound ACH sweep within 23m average dwell time",
      "Geolocation velocity mismatch against KYC residential address",
    ],
  },
  {
    id: "MULE-004",
    accountId: "USR-0922",
    holderAlias: "Rapid ACH Layering Relay",
    ringId: "RING-BETA-02",
    typology: "Rapid Pass-Through",
    muleScore: 81,
    passThroughRatioPct: 84,
    avgDwellMinutes: 31,
    fanInSenders: 4,
    fanOutRecipients: 3,
    inboundVolume: 31900,
    outboundVolume: 26800,
    accountAgeDays: 450,
    sharedDeviceHash: "DEV-FP-31B7E0",
    ipAddress: "91.214.124.71",
    location: "Eastern Europe VPN",
    status: "SAR Escalated",
    lastActivity: mins(38),
    linkedTransactionIds: [],
    signals: [
      "Sequential inbound ACH followed by immediate P2P fan-out",
      "Shares device fingerprint DEV-FP-31B7E0 with USR-3155",
    ],
  },
  {
    id: "MULE-005",
    accountId: "USR-7740",
    holderAlias: "Student Account Recruiting Mule",
    ringId: "RING-GAMMA-03",
    typology: "Smurfing Funnel",
    muleScore: 76,
    passThroughRatioPct: 79,
    avgDwellMinutes: 39,
    fanInSenders: 6,
    fanOutRecipients: 1,
    inboundVolume: 18600,
    outboundVolume: 14700,
    accountAgeDays: 29,
    sharedDeviceHash: "DEV-FP-77C2D9",
    ipAddress: "198.51.100.44",
    location: "Newark, US",
    status: "Active",
    lastActivity: mins(52),
    linkedTransactionIds: [],
    signals: [
      "29-day account exhibiting structured ATM + Wire cash-out funnel",
      "Immediate balance depletion leaving <$40 residual floor",
    ],
  },
];

export const INITIAL_MULE_RINGS: MuleRingCluster[] = [
  {
    id: "RING-ALPHA-01",
    name: "Alpha Synthetic-to-VASP Mule Syndicate",
    primaryTypology: "Synthetic Mule Account",
    severity: "CRITICAL",
    totalFlowVolume: 143600,
    memberAccountIds: ["USR-1044", "USR-8821"],
    sharedInfrastructure: "DEV-FP-98A4C1 · Tor/Proxy Cluster",
    controllerIp: "185.220.101.4",
    avgPassThroughPct: 95,
    avgDwellMinutes: 12,
    status: "Active",
    edges: [
      {
        id: "EDGE-A1",
        from: "7 Compromised Retail Accts",
        fromRole: "Victim / Feeder",
        to: "USR-1044",
        toRole: "Mule Layer",
        amount: 59400,
        dwellMinutes: 11,
        channel: "P2P Fan-In",
      },
      {
        id: "EDGE-A2",
        from: "USR-1044",
        fromRole: "Mule Layer",
        to: "USR-8821",
        toRole: "Mule Layer",
        amount: 57020,
        dwellMinutes: 14,
        channel: "Fast Wire Hop",
      },
      {
        id: "EDGE-A3",
        from: "USR-8821",
        fromRole: "Mule Layer",
        to: "Offshore VASP Bridge",
        toRole: "Cash-Out / VASP",
        amount: 78300,
        dwellMinutes: 6,
        channel: "SWIFT / Stablecoin",
      },
    ],
  },
  {
    id: "RING-BETA-02",
    name: "Beta Structured ACH Fan-In Relay",
    primaryTypology: "Fan-In Collector",
    severity: "HIGH",
    totalFlowVolume: 76700,
    memberAccountIds: ["USR-3155", "USR-0922"],
    sharedInfrastructure: "DEV-FP-31B7E0 · Proxy ASN-13335",
    controllerIp: "104.28.14.92",
    avgPassThroughPct: 87,
    avgDwellMinutes: 27,
    status: "Active",
    edges: [
      {
        id: "EDGE-B1",
        from: "9 Structured ACH Senders",
        fromRole: "Victim / Feeder",
        to: "USR-3155",
        toRole: "Mule Layer",
        amount: 44800,
        dwellMinutes: 23,
        channel: "Sub-$5k ACH",
      },
      {
        id: "EDGE-B2",
        from: "USR-3155",
        fromRole: "Mule Layer",
        to: "USR-0922",
        toRole: "Mule Layer",
        amount: 31900,
        dwellMinutes: 31,
        channel: "Internal P2P",
      },
      {
        id: "EDGE-B3",
        from: "USR-0922",
        fromRole: "Mule Layer",
        to: "Cross-Chain Mixer Desk",
        toRole: "Cash-Out / VASP",
        amount: 26800,
        dwellMinutes: 9,
        channel: "Wire Off-Ramp",
      },
    ],
  },
  {
    id: "RING-GAMMA-03",
    name: "Gamma Recruited ATM Cash-Out Funnel",
    primaryTypology: "Smurfing Funnel",
    severity: "HIGH",
    totalFlowVolume: 18600,
    memberAccountIds: ["USR-7740"],
    sharedInfrastructure: "DEV-FP-77C2D9 · Mobile Emulator",
    controllerIp: "198.51.100.44",
    avgPassThroughPct: 79,
    avgDwellMinutes: 39,
    status: "Active",
    edges: [
      {
        id: "EDGE-G1",
        from: "6 Phished Cardholders",
        fromRole: "Victim / Feeder",
        to: "USR-7740",
        toRole: "Mule Layer",
        amount: 18600,
        dwellMinutes: 39,
        channel: "P2P Transfer",
      },
      {
        id: "EDGE-G2",
        from: "USR-7740",
        fromRole: "Mule Layer",
        to: "Rapid ATM Cash-Out Cluster",
        toRole: "Cash-Out / VASP",
        amount: 14700,
        dwellMinutes: 12,
        channel: "ATM Withdrawal",
      },
    ],
  },
];

/**
 * Enriches mule account profiles using real-time transactions from the Unified Activity Ledger.
 * Dynamically links matching ledger transactions, recalculates risk scores, and detects
 * newly emerging mule patterns based on the analyst's active thresholds.
 */
export function evaluateLiveMuleProfiles(
  baseAccounts: MuleAccountProfile[],
  transactions: Transaction[],
  thresholds: MuleDetectionThresholds
): MuleAccountProfile[] {
  const txByUser = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    const list = txByUser.get(tx.userId) || [];
    list.push(tx);
    txByUser.set(tx.userId, list);
  }

  const knownUserIds = new Set(baseAccounts.map((a) => a.accountId));
  const enriched: MuleAccountProfile[] = baseAccounts.map((acc) => {
    const userTxs = txByUser.get(acc.accountId) || [];
    const liveVolume = userTxs.reduce((sum, tx) => sum + tx.amount, 0);
    const linkedIds = Array.from(
      new Set([...acc.linkedTransactionIds, ...userTxs.map((t) => t.id)])
    ).slice(0, 12);

    // Dynamic threshold scoring boost when account exceeds active thresholds
    let score = acc.muleScore;
    if (acc.passThroughRatioPct >= thresholds.minPassThroughPct) score = Math.min(99, score + 1);
    if (acc.avgDwellMinutes <= thresholds.maxDwellMinutes) score = Math.min(99, score + 1);
    if (acc.accountAgeDays <= thresholds.maxNewAccountAgeDays) score = Math.min(99, score + 1);

    const latestTs =
      userTxs.length > 0
        ? Math.max(acc.lastActivity, ...userTxs.map((t) => t.timestamp))
        : acc.lastActivity;

    return {
      ...acc,
      muleScore: score,
      inboundVolume: acc.inboundVolume + Math.round(liveVolume * 0.5),
      outboundVolume: acc.outboundVolume + Math.round(liveVolume * 0.45),
      linkedTransactionIds: linkedIds,
      lastActivity: latestTs,
    };
  });

  // Detect any net-new ledger accounts crossing mule heuristics (rapid high-risk transfer activity)
  for (const [userId, userTxs] of txByUser.entries()) {
    if (knownUserIds.has(userId)) continue;
    const transferTxs = userTxs.filter(
      (t) =>
        t.type === "Wire Transfer" ||
        t.type === "P2P Transfer" ||
        t.type === "ACH" ||
        t.type === "ATM Withdrawal"
    );
    const totalAmt = transferTxs.reduce((s, t) => s + t.amount, 0);
    const highRiskCount = transferTxs.filter((t) => t.score >= 65).length;

    if (transferTxs.length >= 2 && (highRiskCount >= 1 || totalAmt >= 8000)) {
      const top = transferTxs[0];
      const estimatedPassThrough = Math.min(97, 74 + transferTxs.length * 4);
      const estimatedDwell = Math.max(9, 42 - transferTxs.length * 5);
      const typology: MuleTypology =
        top.accountAgeDays <= thresholds.maxNewAccountAgeDays
          ? "Synthetic Mule Account"
          : top.type === "Wire Transfer"
          ? "Rapid Pass-Through"
          : "Fan-In Collector";

      enriched.unshift({
        id: `MULE-LIVE-${userId}`,
        accountId: userId,
        holderAlias: `Live-Detected Ledger Conduit (${top.location})`,
        ringId: "RING-ALPHA-01",
        typology,
        muleScore: Math.min(98, Math.max(72, top.score + 8)),
        passThroughRatioPct: estimatedPassThrough,
        avgDwellMinutes: estimatedDwell,
        fanInSenders: Math.max(3, transferTxs.length + 1),
        fanOutRecipients: Math.max(1, Math.floor(transferTxs.length / 2)),
        inboundVolume: Math.round(totalAmt),
        outboundVolume: Math.round((totalAmt * estimatedPassThrough) / 100),
        accountAgeDays: top.accountAgeDays || 30,
        sharedDeviceHash: `DEV-LIVE-${userId.slice(-4)}`,
        ipAddress: top.ipAddress,
        location: top.location,
        status: "Active" as MuleAccountStatus,
        lastActivity: top.timestamp,
        linkedTransactionIds: transferTxs.map((t) => t.id),
        signals: [
          `Detected live from ${transferTxs.length} rapid ${top.type} movements ($${totalAmt.toLocaleString()})`,
          `Estimated ${estimatedPassThrough}% pass-through within ${estimatedDwell}m dwell window`,
        ],
      });
    }
  }

  enriched.sort((a, b) => b.muleScore - a.muleScore);
  return enriched;
}

export function matchesMuleThresholds(
  profile: MuleAccountProfile,
  thresholds: MuleDetectionThresholds
): boolean {
  const passThroughHit = profile.passThroughRatioPct >= thresholds.minPassThroughPct;
  const dwellHit = profile.avgDwellMinutes <= thresholds.maxDwellMinutes;
  const fanInHit = profile.fanInSenders >= thresholds.minFanInSenders;
  const ageHit = profile.accountAgeDays <= thresholds.maxNewAccountAgeDays;
  return (passThroughHit && dwellHit) || (fanInHit && ageHit) || profile.muleScore >= 85;
}
