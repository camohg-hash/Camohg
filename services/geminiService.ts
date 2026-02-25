
import { GoogleGenAI, Type } from "@google/genai";
import { Transaction, AIAnalysisResult, Analyst } from "../types";

const getAIClient = () => new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeTransactionWithGemini = async (
  transaction: Transaction, 
  analyst: Analyst | null
): Promise<AIAnalysisResult> => {
  try {
    const ai = getAIClient();
    const analystContext = analyst 
      ? `Active Analyst: ${analyst.name}
         Role: ${analyst.role}
         Clearance: Level ${analyst.clearance}`
      : "Analyst: System Automated Process";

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
        },
        thinkingConfig: { thinkingBudget: 1000 }
      }
    });

    return JSON.parse(response.text || "{}");
  } catch (error) {
    console.error("Gemini Analysis Error:", error);
    throw error;
  }
};

export const investigativeChat = async (
  transaction: Transaction,
  history: { role: 'user' | 'model', parts: { text: string }[] }[],
  message: string
): Promise<string> => {
  try {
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
  } catch (error) {
    console.error("Chat Error:", error);
    return "Investigation stream interrupted.";
  }
};

export const verifyMerchantReputation = async (merchantName: string): Promise<{ summary: string; sources: any[] }> => {
  try {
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
  } catch (error) {
    return { summary: "Search intelligence unavailable.", sources: [] };
  }
};

export const getExpertSecurityTip = async (stats: any, analyst: Analyst | null): Promise<string> => {
  try {
    const ai = getAIClient();
    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Provide a 1-sentence strategic security tip based on: ${JSON.stringify(stats)}.`,
    });
    return response.text || "Systems operational.";
  } catch {
    return "Real-time velocity monitoring active.";
  }
};
