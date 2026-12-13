import type { Transaction, AIAnalysisResult, Analyst } from "../types";

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    let message = `HTTP ${response.status}`;
    try {
      const data = await response.json();
      if (data?.error) message = String(data.error);
    } catch {
      // ignore non-json error body
    }
    const err = new Error(message) as Error & { status?: number };
    err.status = response.status;
    throw err;
  }

  return (await response.json()) as T;
}

export const analyzeTransactionWithGemini = async (
  transaction: Transaction,
  analyst: Analyst | null
): Promise<AIAnalysisResult> => {
  try {
    return await postJson<AIAnalysisResult>("/api/analyze-transaction", {
      transaction,
      analyst,
    });
  } catch (error: unknown) {
    console.warn("[AI Proxy] Transaction analysis fallback engaged:", error);
    return {
      riskLevel: transaction.score > 75 ? "High" : transaction.score > 45 ? "Medium" : "Low",
      classification: transaction.score > 75 ? "potential fraud" : "suspicious",
      confidence: 0.72,
      forensicSummary: `Automated heuristic assessment for ${transaction.id} ($${transaction.amount.toLocaleString()} at ${transaction.merchant}). Rule engine scored ${transaction.score}% based on velocity and geolocation signals.`,
      keyRiskFactors: (transaction.reasons || []).length > 0
        ? transaction.reasons.map((r) => ({
            factor: r,
            severity: transaction.score > 75 ? "High" : "Medium",
          }))
        : [{ factor: "Rule Score Threshold", severity: "Medium" }],
      recommendedAction:
        transaction.score > 75 ? "Escalate to Case & Interdict" : "Perform analyst review",
      behavioralInsight: `Session telemetry from ${transaction.device} (${transaction.ipAddress}) requires corroboration against baseline actor profile.`,
    };
  }
};

export const investigativeChat = async (
  transaction: Transaction,
  history: { role: "user" | "model"; parts: { text: string }[] }[],
  message: string
): Promise<string> => {
  try {
    const data = await postJson<{ reply: string }>("/api/investigative-chat", {
      transaction,
      history,
      message,
    });
    return data.reply || "No response received.";
  } catch (error: unknown) {
    console.warn("[AI Proxy] Investigative chat error:", error);
    return "Investigation stream temporarily unavailable. Verify rule triggers and device telemetry directly while service reconnects.";
  }
};

export const verifyMerchantReputation = async (
  merchantName: string
): Promise<{ summary: string; sources: any[] }> => {
  try {
    return await postJson<{ summary: string; sources: any[] }>("/api/verify-merchant", {
      merchantName,
    });
  } catch (error: unknown) {
    console.warn("[AI Proxy] Merchant verification error:", error);
    return {
      summary: `Reputation check for "${merchantName}" temporarily throttled. Cross-reference merchant MCC and historical chargeback ratio manually.`,
      sources: [],
    };
  }
};

export const getExpertSecurityTip = async (
  stats: any,
  analyst: Analyst | null
): Promise<string> => {
  try {
    const data = await postJson<{ tip: string }>("/api/security-tip", {
      stats,
      analyst,
    });
    return data.tip || "Real-time velocity monitoring active.";
  } catch {
    return "Real-time velocity monitoring active across unified telemetry streams.";
  }
};

export const generateQuickFlagJustification = async (
  transaction: Transaction,
  analyst: Analyst | null
): Promise<string> => {
  try {
    const data = await postJson<{ justification: string }>(
      "/api/generate-quick-flag-justification",
      { transaction, analyst }
    );
    return data.justification;
  } catch {
    const reasons =
      transaction.reasons && transaction.reasons.length > 0
        ? transaction.reasons.join(", ")
        : "anomalous velocity and risk score threshold";
    return `Transaction ${transaction.id} ($${transaction.amount.toLocaleString()} at ${transaction.merchant}, ${transaction.location}) flagged for formal fraud review based on ${transaction.score}% risk score and triggered indicators: ${reasons}. Actor ${transaction.userId} via ${transaction.ipAddress} (${transaction.device}) requires immediate disposition and corroboration.`;
  }
};
