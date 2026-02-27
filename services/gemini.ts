import { GenerationRequest, ThumbnailStyle, ReceiptAnalysis } from "../types";

export const analyzePaymentReceipt = async (base64Image: string, mimeType: string): Promise<ReceiptAnalysis> => {
  try {
    const response = await fetch("/api/analyze-receipt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ base64Image, mimeType })
    });

    if (!response.ok) throw new Error("Receipt analysis failed");
    return await response.json();
  } catch (error) {
    console.error("Receipt Analysis Failed:", error);
    return {
      isValid: true,
      confidence: 50,
      reason: "Manual verification required (AI Analysis Failed)"
    };
  }
};

export const enhancePrompt = async (originalPrompt: string): Promise<string> => {
  try {
    const response = await fetch("/api/enhance-prompt", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ originalPrompt })
    });

    if (!response.ok) throw new Error("Prompt enhancement failed");
    const data = await response.json();
    return data.enhancedPrompt || originalPrompt;
  } catch (error) {
    console.error("Prompt Enhance Failed:", error);
    return originalPrompt;
  }
};

const getStylePrompt = (style: ThumbnailStyle, title: string, userPrompt: string): string => {
  const realismBoost = "hyper-realistic photography, 8k resolution, cinematic lighting, sharp focus, professional color grading, masterpiece, highly detailed textures, realistic skin, volumetric lighting";
  const negativePrompt = "Avoid: low quality, blurry, distorted faces, bad anatomy, text, watermarks, logos, cartoonish, 3d render look (unless specified), messy composition.";

  const base = `A high-impact YouTube thumbnail for "${title}". ${userPrompt}.`;
  
  let styleDescription = "";

  switch (style) {
    case ThumbnailStyle.MR_BEAST:
      styleDescription = `Style: High-energy viral. ${realismBoost}. Extreme close-up of a person with an exaggerated, high-intensity expression. Vibrant, saturated colors. Dynamic background related to the theme. Professional studio lighting with strong rim lights.`;
      break;
    case ThumbnailStyle.GAMING:
      styleDescription = `Style: Immersive Gaming. ${realismBoost}. Cinematic action shot. Intense neon lighting (cyan and magenta). Dynamic perspective. Particles and atmospheric effects.`;
      break;
    case ThumbnailStyle.VLOG:
      styleDescription = `Style: Cinematic Vlog. ${realismBoost}. Natural golden hour lighting. Authentic, candid emotion. Shallow depth of field. High-end lifestyle aesthetic.`;
      break;
    case ThumbnailStyle.PODCAST:
      styleDescription = `Style: Professional Podcast. ${realismBoost}. Moody studio lighting. Sharp focus on the subjects. Rich textures. Professional broadcast atmosphere.`;
      break;
    case ThumbnailStyle.MINIMALIST:
      styleDescription = `Style: Bold Minimalist. ${realismBoost}. Striking subject against a clean, high-contrast background. Perfect symmetry or rule of thirds. Elegant and powerful.`;
      break;
    default:
      styleDescription = `${realismBoost}. Professional viral thumbnail aesthetic.`;
      break;
  }

  return `${base} ${styleDescription} ${negativePrompt}`;
};

export const generateThumbnails = async (
  request: GenerationRequest, 
  count: number = 3, 
  userId?: string, 
  role?: string
): Promise<string[]> => {
  try {
    const fullPrompt = getStylePrompt(request.style, request.title, request.prompt);
    
    // Call our backend endpoint instead of calling Gemini directly
    const response = await fetch("/api/generate-image", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        prompt: fullPrompt,
        userId,
        role,
        count
      })
    });

    if (!response.ok) throw new Error("Generation failed");
    const data = await response.json();
    
    // If we need multiple images, we might need to call the backend multiple times 
    // or update the backend to handle count. For now, let's call it 'count' times 
    // if the backend only returns one.
    
    if (count > 1) {
      const additionalPromises = Array.from({ length: count - 1 }).map(async () => {
        const res = await fetch("/api/generate-image", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ prompt: fullPrompt, userId, role })
        });
        if (!res.ok) return null;
        const d = await res.json();
        return d.url;
      });
      
      const additionalResults = await Promise.all(additionalPromises);
      return [data.url, ...additionalResults.filter(Boolean)];
    }

    return [data.url];

  } catch (error: any) {
    console.error("Generation Error:", error);
    throw error;
  }
};
