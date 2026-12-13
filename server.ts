import "dotenv/config";
import express from "express";
import path from "path";
import { fileURLToPath } from "url";
import {
  analyzeTransaction,
  generateQuickFlagJustification,
  generateSecurityTip,
  isRateLimitError,
  runInvestigativeChat,
  verifyMerchant,
  type ChatHistoryItem,
} from "./services/geminiBackend.ts";
import type { Analyst, Transaction } from "./types.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isValidTransaction = (tx: unknown): tx is Transaction => {
  if (!tx || typeof tx !== "object") return false;
  const candidate = tx as Record<string, unknown>;
  return (
    typeof candidate.id === "string" &&
    candidate.id.length > 0 &&
    typeof candidate.merchant === "string" &&
    typeof candidate.amount === "number" &&
    Number.isFinite(candidate.amount)
  );
};

const sanitizeHistory = (history: unknown): ChatHistoryItem[] => {
  if (!Array.isArray(history)) return [];
  return history
    .slice(-50)
    .filter((item): item is ChatHistoryItem => {
      if (!item || typeof item !== "object") return false;
      const entry = item as Record<string, unknown>;
      if (entry.role !== "user" && entry.role !== "model") return false;
      if (!Array.isArray(entry.parts)) return false;
      return entry.parts.every(
        (p) =>
          p &&
          typeof p === "object" &&
          typeof (p as Record<string, unknown>).text === "string"
      );
    })
    .map((item) => ({
      role: item.role,
      parts: item.parts.map((p) => ({ text: p.text.slice(0, 8000) })),
    }));
};

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: "2mb" }));

  app.post("/api/analyze-transaction", async (req, res) => {
    const { transaction, analyst } = req.body ?? {};
    if (!isValidTransaction(transaction)) {
      res.status(400).json({ error: "Invalid transaction payload." });
      return;
    }

    try {
      const result = await analyzeTransaction(
        transaction,
        (analyst && typeof analyst === "object" ? analyst : null) as Analyst | null
      );
      res.json(result);
    } catch (error) {
      if (isRateLimitError(error)) {
        res.status(429).json({ error: "RESOURCE_EXHAUSTED" });
        return;
      }
      console.error("[Server] Analyze transaction error:", error);
      res.status(500).json({ error: "Failed to analyze transaction." });
    }
  });

  app.post("/api/investigative-chat", async (req, res) => {
    const { transaction, history, message } = req.body ?? {};
    if (!isValidTransaction(transaction)) {
      res.status(400).json({ error: "Invalid transaction payload." });
      return;
    }
    if (typeof message !== "string" || !message.trim() || message.length > 10000) {
      res.status(400).json({ error: "Invalid message payload." });
      return;
    }

    try {
      const reply = await runInvestigativeChat(
        transaction,
        sanitizeHistory(history),
        message.trim()
      );
      res.json({ reply });
    } catch (error) {
      if (isRateLimitError(error)) {
        res.status(429).json({ error: "RESOURCE_EXHAUSTED" });
        return;
      }
      console.error("[Server] Investigative chat error:", error);
      res.status(500).json({ error: "Failed to generate investigative response." });
    }
  });

  app.post("/api/verify-merchant", async (req, res) => {
    const { merchantName } = req.body ?? {};
    if (
      typeof merchantName !== "string" ||
      !merchantName.trim() ||
      merchantName.length > 300
    ) {
      res.status(400).json({ error: "Invalid merchantName payload." });
      return;
    }

    try {
      const result = await verifyMerchant(merchantName.trim());
      res.json(result);
    } catch (error) {
      if (isRateLimitError(error)) {
        res.status(429).json({ error: "RESOURCE_EXHAUSTED" });
        return;
      }
      console.error("[Server] Verify merchant error:", error);
      res.status(500).json({ error: "Failed to verify merchant reputation." });
    }
  });

  app.post("/api/security-tip", async (req, res) => {
    const { stats, analyst } = req.body ?? {};
    if (!stats || typeof stats !== "object") {
      res.status(400).json({ error: "Invalid stats payload." });
      return;
    }

    try {
      const tip = await generateSecurityTip(
        stats,
        (analyst && typeof analyst === "object" ? analyst : null) as Analyst | null
      );
      res.json({ tip });
    } catch (error) {
      if (isRateLimitError(error)) {
        res.status(429).json({ error: "RESOURCE_EXHAUSTED" });
        return;
      }
      const message = error instanceof Error ? error.message : String(error);
      if (message.includes("API_KEY_INVALID") || message.includes("not yet attached")) {
        res.json({
          tip: "Real-time multi-source velocity correlation and CMEK audit monitoring are active.",
        });
        return;
      }
      console.error("[Server] Security tip error:", error);
      res.status(500).json({ error: "Failed to generate security tip." });
    }
  });

  app.post("/api/generate-quick-flag-justification", async (req, res) => {
    const { transaction, analyst } = req.body ?? {};
    if (!isValidTransaction(transaction)) {
      res.status(400).json({ error: "Invalid transaction payload." });
      return;
    }

    try {
      const justification = await generateQuickFlagJustification(
        transaction,
        (analyst && typeof analyst === "object" ? analyst : null) as Analyst | null
      );
      res.json({ justification });
    } catch (error) {
      if (isRateLimitError(error)) {
        res.status(429).json({ error: "RESOURCE_EXHAUSTED" });
        return;
      }
      console.error("[Server] Quick flag justification error:", error);
      res.status(500).json({ error: "Failed to generate justification." });
    }
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "API route not found." });
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    app.use(express.static(distDir));
    app.use((req, res, next) => {
      if (req.method !== "GET") {
        next();
        return;
      }
      res.sendFile(path.join(distDir, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
