
import { GoogleGenAI, Type } from "@google/genai";
import { Transaction, AIAnalysisResult, Analyst } from "../types";

const getAIClient = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

/**
 * Utility to retry a function with exponential backoff.
 * Specifically handles 429 (Rate Limit) errors.
 */
const withRetry = async <T>(
  fn: () => Promise<T>,
  retries = 3,
  delay = 2000
): Promise<T> => {
  try {
    return await fn();
  } catch (error: any) {
    const errorString = error?.message || JSON.stringify(error) || "";
    const isRateLimit = 
      error?.status === 429 ||
      error?.code === 429 ||
      error?.error?.code === 429 ||
      error?.status === "RESOURCE_EXHAUSTED" ||
      error?.error?.status === "RESOURCE_EXHAUSTED" ||
      errorString.includes("429") ||
      errorString.includes("RESOURCE_EXHAUSTED") ||
      errorString.includes("quota");

    if (isRateLimit && retries > 0) {
      const jitter = Math.random() * 500;
      const nextDelay = delay + jitter;
      
      console.warn(`[AI Quota] Rate limit hit. Retrying in ${Math.round(nextDelay)}ms... (${retries} retries left)`);
      await new Promise((resolve) => setTimeout(resolve, nextDelay));
      return withRetry(fn, retries - 1, delay * 2);
    }
    throw error;
  }
};

export const analyzeTransactionWithGemini = async (
  transaction: Transaction, 
  analyst: Analyst | null
): Promise<AIAnalysisResult> => {
  const analystContext = analyst 
    ? `Active Analyst: ${analyst.name}
       Role: ${analyst.role}
       Clearance: Level ${analyst.clearance}`
    : "Analyst: System Automated Process";

  const performAnalysis = async () => {
    const ai = getAIClient();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Perform a deep forensic security analysis on:
      TxID: ${transaction.id}, User: ${transaction.userId}, Amount: $${transaction.amount}, Merchant: ${transaction.merchant}, Location: ${transaction.location}.
      Rule Score: ${transaction.score}%.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            riskLevel: { type: Type.STRING },
            classification: { type: Type.STRING, enum: ['false positive', 'true positive', 'suspicious', 'potential fraud', 'critical'] },
            confidence: { type: Type.NUMBER },
            forensicSummary: { type: Type.STRING },
            keyRiskFactors: { 
              type: Type.ARRAY, 
              items: { 
                type: Type.OBJECT,
                properties: { factor: { type: Type.STRING }, severity: { type: Type.STRING } },
                required: ["factor", "severity"]
              }
            },
            recommendedAction: { type: Type.STRING },
            behavioralInsight: { type: Type.STRING }
          },
          required: ["riskLevel", "classification", "confidence", "forensicSummary", "keyRiskFactors", "recommendedAction", "behavioralInsight"]
        }
      }
    });
    return JSON.parse(response.text || "{}");
  };

  try {
    return await withRetry(performAnalysis);
  } catch (error: any) {
    const errorString = error?.message || JSON.stringify(error) || "";
    const isQuota = errorString.includes("RESOURCE_EXHAUSTED") || errorString.includes("429") || errorString.includes("quota");
    
    if (isQuota) {
      console.warn("[AI Quota] Analysis stream throttled. Using local heuristics.");
    } else {
      console.error("Gemini Analysis Error:", error);
    }
    
    // Fallback result if API fails completely
    return {
      riskLevel: transaction.score > 70 ? "High" : "Medium",
      classification: "suspicious",
      confidence: 0.5,
      forensicSummary: "Automated analysis offline (Quota Limit). Manual verification required based on rule score.",
      keyRiskFactors: [{ factor: "System Quota", severity: "Medium" }],
      recommendedAction: "Perform manual audit",
      behavioralInsight: "External intelligence stream currently throttled."
    };
  }
};

export const investigativeChat = async (
  transaction: Transaction,
  history: { role: 'user' | 'model', parts: { text: string }[] }[],
  message: string
): Promise<string> => {
  const performChat = async () => {
    const ai = getAIClient();
    const chat = ai.chats.create({
      model: "gemini-3-flash-preview",
      config: {
        systemInstruction: `You are the DEFINE A+ AI Forensic Assistant. 
        You are helping an analyst investigate transaction ${transaction.id}. 
        Details: Merchant: ${transaction.merchant}, Amount: $${transaction.amount}, Location: ${transaction.location}. 
        Provide highly technical, investigative insights. Be concise and professional.`,
      },
      history: history
    });

    const result = await chat.sendMessage({ message });
    return result.text || "No response received.";
  };

  try {
    return await withRetry(performChat);
  } catch (error: any) {
    const errorString = error?.message || JSON.stringify(error) || "";
    const isQuota = errorString.includes("RESOURCE_EXHAUSTED") || errorString.includes("429") || errorString.includes("quota");
    
    if (isQuota) {
      console.warn("[AI Quota] Chat stream throttled.");
      return "Investigation stream interrupted due to network congestion (Quota Limit). Please try again in a moment.";
    }
    console.error("Chat Error:", error);
    return "Investigation stream interrupted due to network congestion. Please try again in a moment.";
  }
};

export const verifyMerchantReputation = async (merchantName: string): Promise<{ summary: string; sources: any[] }> => {
  const performSearch = async () => {
    const ai = getAIClient();
    const response = await ai.models.generateContent({
      model: "gemini-3-pro-preview",
      contents: `Research the reputation and legitimacy of the merchant: "${merchantName}". 
      Is this merchant known for fraudulent activities, phishing, or scam reports? 
      Provide a concise safety verdict and specific evidence from the web.`,
      config: {
        tools: [{ googleSearch: {} }]
      }
    });

    return {
      summary: response.text || "No significant data found.",
      sources: response.candidates?.[0]?.groundingMetadata?.groundingChunks || []
    };
  };

  try {
    return await withRetry(performSearch);
  } catch (error: any) {
    const errorString = error?.message || JSON.stringify(error) || "";
    const isQuota = errorString.includes("RESOURCE_EXHAUSTED") || errorString.includes("429") || errorString.includes("quota");
    
    if (isQuota) {
      console.warn("[AI Quota] Search stream throttled.");
    } else {
      console.error("Search Error:", error);
    }
    return { summary: "Search intelligence unavailable. Quota limit reached.", sources: [] };
  }
};

export const getExpertSecurityTip = async (stats: any, analyst: Analyst | null): Promise<string> => {
  const performTip = async () => {
    const ai = getAIClient();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Provide a 1-sentence strategic security tip based on: ${JSON.stringify(stats)}.`,
    });
    return response.text || "Systems operational.";
  };

  try {
    return await withRetry(performTip, 1, 500); // Fewer retries for non-critical tips
  } catch {
    return "Real-time velocity monitoring active. (Intelligence stream throttled)";
  }
};
