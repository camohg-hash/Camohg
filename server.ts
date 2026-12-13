
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

console.log("DEBUG: Environment keys available:", Object.keys(process.env).filter(k => k.includes("KEY") || k.includes("API") || k.includes("GEMINI")));

import { 
  analyzeTransaction, 
  detectiveChat, 
  getMerchantReputation, 
  getSecurityTip,
  generateVelocityReport,
  predictImpactForecast,
  analyzePatternDrift,
  generateQuickFlagJustificationSummary
} from "./services/geminiBackend";

async function startServer() {
  const app = express();
  const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

  app.use(express.json());

  // API Routes
  app.post("/api/analyze-transaction", async (req, res) => {
    try {
      const { transaction, analyst } = req.body;
      const result = await analyzeTransaction(transaction, analyst);
      res.json(result);
    } catch (error: any) {
      console.error("Analysis API Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/investigative-chat", async (req, res) => {
    try {
      const { transaction, history, message } = req.body;
      const result = await detectiveChat(transaction, history, message);
      res.json({ text: result });
    } catch (error: any) {
      console.error("Chat API Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/verify-merchant", async (req, res) => {
    try {
      const { merchantName } = req.body;
      const result = await getMerchantReputation(merchantName);
      res.json(result);
    } catch (error: any) {
      console.error("Merchant API Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/security-tip", async (req, res) => {
    try {
      const { stats } = req.body;
      const result = await getSecurityTip(stats);
      res.json({ tip: result });
    } catch (error: any) {
      console.error("Security Tip API Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/velocity-forensic-report", async (req, res) => {
    try {
      const { transactions, velocityFilter, velocityViewMode, thresholds, analyst } = req.body;
      const report = await generateVelocityReport(transactions, velocityFilter, velocityViewMode, thresholds, analyst);
      res.json(report);
    } catch (error: any) {
      console.error("Velocity Forensic Report API Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/predict-impact-forecast", async (req, res) => {
    try {
      const { pattern, historicalCases, timeHorizonDays, growthRatePercent } = req.body;
      const forecast = await predictImpactForecast(pattern, historicalCases || [], timeHorizonDays || 30, growthRatePercent || 25);
      res.json(forecast);
    } catch (error: any) {
      console.error("Impact Forecast API Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/analyze-pattern-drift", async (req, res) => {
    try {
      const { transactions, baselineDays, comparisonHours } = req.body;
      const driftAnalysis = await analyzePatternDrift(transactions || [], baselineDays || 30, comparisonHours || 24);
      res.json(driftAnalysis);
    } catch (error: any) {
      console.error("Pattern Drift API Error:", error);
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/generate-quick-flag-justification", async (req, res) => {
    try {
      const { transaction, analysis, analyst, timelineEvents, existingNotes, forceRefresh } = req.body;
      const result = await generateQuickFlagJustificationSummary(transaction, analysis, analyst, {
        timelineEvents,
        existingNotes,
        forceRefresh
      });
      res.json(result);
    } catch (error: any) {
      console.error("Quick Flag AI Justification API Error:", error);
      const rawMsg = error?.message || "Failed to generate AI fraud investigation summary.";
      if (rawMsg.includes("GEMINI_API_KEY_UNCONFIGURED") || rawMsg.includes("API_KEY_INVALID") || rawMsg.includes("PERMISSION_DENIED")) {
        res.status(403).json({
          error: "Gemini API key is missing or invalid. Please verify your API key in Settings > Secrets."
        });
        return;
      }
      if (rawMsg.includes("RESOURCE_EXHAUSTED") || error?.status === 429) {
        res.status(429).json({
          error: "Gemini API rate limit reached. Please retry shortly or configure a billing-enabled key in Settings > Secrets."
        });
        return;
      }
      res.status(500).json({ error: rawMsg });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
