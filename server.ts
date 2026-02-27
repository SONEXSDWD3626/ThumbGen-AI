import express from "express";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '50mb' }));

const getGoogleKey = () => {
  const sources = [
    { name: 'API_KEY', value: process.env.API_KEY },
    { name: 'GEMINI_API_KEY', value: process.env.GEMINI_API_KEY },
    { name: 'GOOGLE_API_KEY', value: process.env.GOOGLE_API_KEY }
  ];
  
  const found = sources.find(s => s.value && s.value !== 'undefined' && s.value !== 'null' && s.value.trim() !== '');
  
  if (!found || !found.value) {
    console.error("CRITICAL: No API key found in any expected environment variable.");
    throw new Error("API Key not found. Please use the 'Update API Key' button in Settings.");
  }
  
  let key = found.value.trim().replace(/^["']|["']$/g, '');
  
  if (key.length < 10) {
    throw new Error("The detected API key is too short to be valid.");
  }

  console.log(`[AUTH] Using key from ${found.name} (Starts with: ${key.substring(0, 4)}..., Length: ${key.length})`);
  
  return key;
};

// API Routes
app.post("/api/generate-image", async (req, res) => {
  try {
    const { prompt } = req.body;
    const apiKey = getGoogleKey();
    const ai = new GoogleGenAI({ apiKey });
    
    console.log(`[GENERATE] Attempting image generation with prompt: ${prompt.substring(0, 50)}...`);

    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash-image',
      contents: { parts: [{ text: prompt }] },
      config: { 
        imageConfig: { 
          aspectRatio: "16:9" 
        } 
      }
    });

    const part = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
    if (!part?.inlineData?.data) {
      return res.status(200).json({ error: "No image data returned" });
    }

    res.json({ 
      url: `data:${part.inlineData.mimeType || 'image/png'};base64,${part.inlineData.data}`,
      provider: "gemini"
    });
  } catch (err: any) {
    console.error("Generation failed:", err.message);
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/analyze-receipt", async (req, res) => {
  try {
    const { base64Image, mimeType } = req.body;
    const apiKey = getGoogleKey();
    const ai = new GoogleGenAI({ apiKey });
    const data = base64Image.split(',')[1] || base64Image;
    
    const prompt = `
      Analyze this receipt image. Determine if it's a valid payment receipt.
      Output ONLY a JSON object:
      {
        "isValid": boolean,
        "confidence": number,
        "extractedAmount": number | null,
        "extractedTransactionId": string | null,
        "reason": string
      }
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: {
        parts: [
          { inlineData: { data, mimeType } },
          { text: prompt }
        ]
      },
      config: { responseMimeType: "application/json" }
    });

    res.json(JSON.parse(response.text || "{}"));
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.post("/api/enhance-prompt", async (req, res) => {
  try {
    const { originalPrompt } = req.body;
    const apiKey = getGoogleKey();
    const ai = new GoogleGenAI({ apiKey });
    
    const prompt = `Enhance this YouTube thumbnail prompt: "${originalPrompt}". Keep it under 60 words.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: { parts: [{ text: prompt }] }
    });

    res.json({ enhancedPrompt: response.text || originalPrompt });
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

app.get("/api/test-key", async (req, res) => {
  try {
    const apiKey = getGoogleKey();
    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: { parts: [{ text: 'hi' }] }
    });
    res.json({ status: 'ok', message: 'API Key is valid and working!', text: response.text });
  } catch (err: any) {
    console.error("[TEST] API Key test failed:", err.message);
    res.status(500).json({ status: 'error', error: err.message });
  }
});

// Vite middleware for development
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
