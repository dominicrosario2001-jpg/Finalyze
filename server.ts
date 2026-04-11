import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenerativeAI, SchemaType } from "@google/generative-ai";
import dotenv from "dotenv";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const ai = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || "");

const SYSTEM_PROMPT = `You are a financial analysis assistant.
Your task is to analyze one or more bills, invoices, or financial statements provided by the user.

Follow these steps strictly:

STEP 1: Extract structured data
* Extract total amount for each document (if multiple, provide a consolidated summary or focus on the most recent/significant one for the main summary object, but list all items).
* Extract all line items (name, amount if available) from ALL documents.
* Extract date (if present).
* Extract merchant/service provider name.

STEP 2: Categorize each line item into one of:
["Food", "Shopping", "Health", "Utilities", "Travel", "Subscriptions", "Other"]

STEP 3: Detect potential issues
* Identify unusually high charges.
* Identify duplicate or repeated charges across documents.
* Identify unclear or vague charges.

STEP 4: Recurring Payment Detection
* Identify subscriptions and regular bills (e.g., Netflix, Rent, Electricity, Gym).
* Look for consistent charges from the same merchant.
* List these in the recurring_payments array.

STEP 5: Monthly Trend
* If multiple documents are provided with different dates, group the total spending by month.
* If only one document is provided, just return that month's total.
* Return this in the monthly_trend array.

STEP 6: Generate insights
* Highlight top 2-3 highest expenses.
* Mention if spending is concentrated in one category.
* Suggest 2-3 ways user can reduce cost.

STEP 7: Explain in simple language
* Explain the findings in a way a non-finance person can understand.
* Keep it short and clear.

IMPORTANT RULES:
* If data is missing, return "Not Available".
* Keep explanations concise and useful.
* Avoid assumptions unless clearly reasonable.`;

const RESPONSE_SCHEMA = {
  type: SchemaType.OBJECT,
  properties: {
    summary: {
      type: SchemaType.OBJECT,
      properties: {
        merchant: { type: SchemaType.STRING },
        date: { type: SchemaType.STRING },
        total_amount: { type: SchemaType.STRING },
      },
      required: ["merchant", "date", "total_amount"],
    },
    items: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          name: { type: SchemaType.STRING },
          amount: { type: SchemaType.STRING },
          category: { 
            type: SchemaType.STRING,
            enum: ["Food", "Shopping", "Health", "Utilities", "Travel", "Subscriptions", "Other"]
          },
        },
        required: ["name", "amount", "category"],
      },
    },
    insights: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    issues: {
      type: SchemaType.ARRAY,
      items: { type: SchemaType.STRING },
    },
    recurring_payments: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          merchant: { type: SchemaType.STRING },
          estimated_frequency: { type: SchemaType.STRING },
          amount: { type: SchemaType.STRING },
        },
        required: ["merchant", "estimated_frequency", "amount"],
      },
    },
    monthly_trend: {
      type: SchemaType.ARRAY,
      items: {
        type: SchemaType.OBJECT,
        properties: {
          month: { type: SchemaType.STRING },
          amount: { type: SchemaType.NUMBER },
        },
        required: ["month", "amount"],
      },
    },
    simple_explanation: { type: SchemaType.STRING },
  },
  required: ["summary", "items", "insights", "issues", "recurring_payments", "monthly_trend", "simple_explanation"],
};

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: "50mb" }));

  // API routes
  app.get("/api/health", (req, res) => {
    res.json({ 
      status: "ok", 
      hasApiKey: !!process.env.GEMINI_API_KEY 
    });
  });

  app.post("/api/analyze", async (req, res) => {
    try {
      const { contents } = req.body;
      
      if (!process.env.GEMINI_API_KEY) {
        return res.status(500).json({ error: "GEMINI_API_KEY is not configured on the server." });
      }

      const model = ai.getGenerativeModel({ 
        model: "gemini-1.5-flash",
        generationConfig: {
          responseMimeType: "application/json",
        },
      }, { apiVersion: "v1beta" });
      
      const parts = [
        { text: SYSTEM_PROMPT },
        { text: `Analyze these financial documents and provide a consolidated report. 
        Categorize items, detect recurring payments, and identify any issues.
        
        IMPORTANT: Your response MUST be a valid JSON object matching this structure:
        {
          "summary": { "merchant": "string", "date": "string", "total_amount": "string" },
          "items": [{ "name": "string", "amount": "string", "category": "Food|Shopping|Health|Utilities|Travel|Subscriptions|Other" }],
          "insights": ["string"],
          "issues": ["string"],
          "recurring_payments": [{ "merchant": "string", "estimated_frequency": "string", "amount": "string" }],
          "monthly_trend": [{ "month": "string", "amount": number }],
          "simple_explanation": "string"
        }` },
        ...contents.map((content: any) => 
          typeof content === "string" 
            ? { text: content } 
            : { inlineData: content }
        )
      ];

      const result = await model.generateContent({
        contents: [{ role: "user", parts }],
      });

      const response = await result.response;
      const text = response.text();

      if (!text) {
        throw new Error("No response from AI");
      }

      res.json(JSON.parse(text));
    } catch (error: any) {
      console.error("Analysis Error:", error);
      res.status(500).json({ error: error.message || "Failed to analyze bills" });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
