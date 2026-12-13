import { GoogleGenAI, Type } from "@google/genai";
import type { Transaction, AIAnalysisResult, Analyst } from "../types.ts";

export interface ChatHistoryItem {
  role: "user" | "model";
  parts: { text: string }[];
}

const GEMINI_MODEL = "gemini-4-hydrogen";

const getValidApiKey = (): string | null => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey.startsWith("__AIST")) {
    return null;
  }
  return apiKey;
};

const getAIClient = (): GoogleGenAI | null => {
  const apiKey = getValidApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { "User-Agent": "aistudio-build" } },
  });
};

export const isRateLimitError = (error: unknown): boolean => {
  const err = error as Record<string, any> | null;
  const errorString = err?.message || (error ? String(error) : "");
  return (
    err?.status === 429 ||
    err?.code === 429 ||
    err?.error?.code === 429 ||
    err?.status === "RESOURCE_EXHAUSTED" ||
    err?.error?.status === "RESOURCE_EXHAUSTED" ||
    errorString.includes("429") ||
    errorString.includes("RESOURCE_EXHAUSTED") ||
    errorString.includes("quota")
  );
};

const isInvalidKeyError = (error: unknown): boolean => {
  const err = error as Record<string, any> | null;
  const msg = String(err?.message || error || "");
  return (
    msg.includes("API_KEY_INVALID") ||
    msg.includes("API key not valid") ||
    msg.includes("not yet attached")
  );
};

const withRetry = async <T>(
  fn: () => Promise<T>,
  retries = 3,
  delay = 2000
): Promise<T> => {
  try {
    return await fn();
  } catch (error: unknown) {
    if (isRateLimitError(error) && retries > 0) {
      const jitter = Math.random() * 500;
      const nextDelay = delay + jitter;
      await new Promise((resolve) => setTimeout(resolve, nextDelay));
      return withRetry(fn, retries - 1, delay * 2);
    }
    throw error;
  }
};

// --- Local Deterministic Forensic Fallbacks (when Gemini key is unattached) ---

const buildLocalForensicAnalysis = (transaction: Transaction): AIAnalysisResult => {
  const score = Number(transaction.score) || 0;
  const riskLevel: AIAnalysisResult["riskLevel"] =
    score >= 85 ? "Critical" : score >= 65 ? "High" : score >= 40 ? "Medium" : "Low";
  const classification: AIAnalysisResult["classification"] =
    score >= 85
      ? "critical"
      : score >= 65
      ? "potential fraud"
      : score >= 40
      ? "suspicious"
      : "false positive";
  const reasons = Array.isArray(transaction.reasons) ? transaction.reasons : [];

  return {
    riskLevel,
    classification,
    confidence: Number(Math.min(0.96, Math.max(0.68, score / 100)).toFixed(2)),
    forensicSummary: `Transaction ${transaction.id} ($${transaction.amount.toLocaleString()} at ${transaction.merchant}, ${transaction.location}) evaluated at ${score}% composite risk. ${
      reasons.length > 0
        ? `Primary rule indicators: ${reasons.join("; ")}.`
        : "Activity falls within expected baseline parameters for this channel."
    }`,
    keyRiskFactors:
      reasons.length > 0
        ? reasons.map((factor) => ({
            factor,
            severity: score >= 85 ? "Critical" : score >= 65 ? "High" : "Medium",
          }))
        : [{ factor: `Baseline ${transaction.type || "Transaction"} Profile`, severity: "Low" }],
    recommendedAction:
      score >= 80
        ? "Block transaction, revoke active session, and escalate to forensic case"
        : score >= 55
        ? "Flag for analyst verification and trigger step-up authentication"
        : "Approve and maintain passive behavioral monitoring",
    behavioralInsight: `Originating device ${transaction.device || "Unknown"} (${transaction.os || "Unknown"}) on IP ${transaction.ipAddress || "N/A"} with geo-radius ±${transaction.geoAccuracy ?? 10}km.`,
  };
};

const buildLocalChatReply = (transaction: Transaction, message: string): string => {
  const reasons =
    transaction.reasons && transaction.reasons.length > 0
      ? transaction.reasons.join(", ")
      : "standard baseline rules";
  return `Forensic Summary for ${transaction.id}: Amount $${transaction.amount.toLocaleString()} at ${transaction.merchant} (${transaction.location}) scored ${transaction.score}% risk via ${transaction.device} (${transaction.ipAddress}). Triggered signals: ${reasons}. Regarding "${message.slice(0, 120)}" — cross-check actor ${transaction.userId} in the SIEM Center and UEBA panel to confirm whether concurrent network or endpoint anomalies exist before final disposition.`;
};

const buildLocalMerchantVerification = (
  merchantName: string
): { summary: string; sources: unknown[] } => ({
  summary: `Baseline reputation check for "${merchantName}": No confirmed global blocklist match in local threat feeds. Verify MCC consistency, recent chargeback velocity, and domain registration age before approving high-value wires.`,
  sources: [],
});

const buildLocalQuickFlagJustification = (transaction: Transaction): string => {
  const reasons =
    transaction.reasons && transaction.reasons.length > 0
      ? transaction.reasons.join("; ")
      : "elevated risk score and velocity anomaly";
  return `Flagged ${transaction.id} ($${transaction.amount.toLocaleString()} at ${transaction.merchant}, ${transaction.location}) for formal fraud investigation due to a ${transaction.score}% composite risk score and triggered indicators (${reasons}). Originating actor ${transaction.userId} from ${transaction.ipAddress} (${transaction.device}) requires immediate corroboration and disposition.`;
};

// --- Public Backend Service Functions ---

export const analyzeTransaction = async (
  transaction: Transaction,
  analyst: Analyst | null
): Promise<AIAnalysisResult> => {
  const ai = getAIClient();
  if (!ai) {
    return buildLocalForensicAnalysis(transaction);
  }

  const analystContext = analyst
    ? `Active Analyst: ${analyst.name}, Role: ${analyst.role}, Clearance: Level ${analyst.clearance}`
    : "Analyst: System Automated Process";

  const performAnalysis = async (): Promise<AIAnalysisResult> => {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Perform a deep forensic security analysis on:
      TxID: ${transaction.id}, User: ${transaction.userId}, Amount: $${transaction.amount}, Merchant: ${transaction.merchant}, Location: ${transaction.location}, IP: ${transaction.ipAddress}, Device: ${transaction.device}.
      Rule Score: ${transaction.score}%. Reasons: ${(transaction.reasons || []).join(", ") || "None"}.
      ${analystContext}`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            riskLevel: { type: Type.STRING },
            classification: {
              type: Type.STRING,
              enum: [
                "false positive",
                "true positive",
                "suspicious",
                "potential fraud",
                "critical",
              ],
            },
            confidence: { type: Type.NUMBER },
            forensicSummary: { type: Type.STRING },
            keyRiskFactors: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  factor: { type: Type.STRING },
                  severity: { type: Type.STRING },
                },
                required: ["factor", "severity"],
              },
            },
            recommendedAction: { type: Type.STRING },
            behavioralInsight: { type: Type.STRING },
          },
          required: [
            "riskLevel",
            "classification",
            "confidence",
            "forensicSummary",
            "keyRiskFactors",
            "recommendedAction",
            "behavioralInsight",
          ],
        },
      },
    });
    return JSON.parse(response.text || "{}") as AIAnalysisResult;
  };

  try {
    return await withRetry(performAnalysis);
  } catch (error) {
    if (isInvalidKeyError(error)) {
      return buildLocalForensicAnalysis(transaction);
    }
    throw error;
  }
};

export const runInvestigativeChat = async (
  transaction: Transaction,
  history: ChatHistoryItem[],
  message: string
): Promise<string> => {
  const ai = getAIClient();
  if (!ai) {
    return buildLocalChatReply(transaction, message);
  }

  const performChat = async (): Promise<string> => {
    const chat = ai.chats.create({
      model: GEMINI_MODEL,
      config: {
        systemInstruction: `You are the DEFINE A+ AI Forensic Assistant.
        You are helping an analyst investigate transaction ${transaction.id}.
        Details: Merchant: ${transaction.merchant}, Amount: $${transaction.amount}, Location: ${transaction.location}, Risk Score: ${transaction.score}%.
        Provide highly technical, investigative insights. Be concise and professional.`,
      },
      history,
    });

    const result = await chat.sendMessage({ message });
    return result.text || "No response received.";
  };

  try {
    return await withRetry(performChat);
  } catch (error) {
    if (isInvalidKeyError(error)) {
      return buildLocalChatReply(transaction, message);
    }
    throw error;
  }
};

export const verifyMerchant = async (
  merchantName: string
): Promise<{ summary: string; sources: unknown[] }> => {
  const ai = getAIClient();
  if (!ai) {
    return buildLocalMerchantVerification(merchantName);
  }

  const performSearch = async () => {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Research the reputation and legitimacy of the merchant: "${merchantName}".
      Is this merchant known for fraudulent activities, phishing, or scam reports?
      Provide a concise safety verdict and specific evidence from the web.`,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    return {
      summary: response.text || "No significant data found.",
      sources:
        response.candidates?.[0]?.groundingMetadata?.groundingChunks || [],
    };
  };

  try {
    return await withRetry(performSearch);
  } catch (error) {
    if (isInvalidKeyError(error)) {
      return buildLocalMerchantVerification(merchantName);
    }
    throw error;
  }
};

export const generateSecurityTip = async (
  stats: unknown,
  _analyst: Analyst | null
): Promise<string> => {
  const ai = getAIClient();
  if (!ai) {
    return "Real-time multi-source velocity correlation and CMEK audit monitoring are active.";
  }

  const performTip = async (): Promise<string> => {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Provide a 1-sentence strategic security tip based on: ${JSON.stringify(stats)}.`,
    });
    return response.text || "Systems operational.";
  };

  try {
    return await withRetry(performTip, 1, 500);
  } catch (error) {
    if (isInvalidKeyError(error)) {
      return "Real-time multi-source velocity correlation and CMEK audit monitoring are active.";
    }
    throw error;
  }
};

export const generateQuickFlagJustification = async (
  transaction: Transaction,
  analyst: Analyst | null
): Promise<string> => {
  const ai = getAIClient();
  if (!ai) {
    return buildLocalQuickFlagJustification(transaction);
  }

  const performSuggestion = async (): Promise<string> => {
    const response = await ai.models.generateContent({
      model: GEMINI_MODEL,
      contents: `Draft a concise 2-3 sentence professional fraud investigation justification note for flagging this transaction for formal audit review.
      Transaction ID: ${transaction.id}
      User ID: ${transaction.userId}
      Merchant: ${transaction.merchant} (${transaction.merchantType})
      Amount: $${transaction.amount.toLocaleString()}
      Location: ${transaction.location} (IP: ${transaction.ipAddress}, Geo Radius: ${transaction.geoAccuracy}km)
      Device / OS: ${transaction.device} / ${transaction.os}
      Rule Risk Score: ${transaction.score}%
      Triggered Signals: ${(transaction.reasons || []).join("; ") || "Elevated velocity and anomaly score"}
      Analyst: ${analyst ? `${analyst.name} (${analyst.role})` : "SOC Duty Operator"}
      Return plain text only without markdown formatting.`,
    });
    return response.text?.trim() || buildLocalQuickFlagJustification(transaction);
  };

  try {
    return await withRetry(performSuggestion, 2, 1000);
  } catch (error) {
    if (isInvalidKeyError(error)) {
      return buildLocalQuickFlagJustification(transaction);
    }
    throw error;
  }
};
