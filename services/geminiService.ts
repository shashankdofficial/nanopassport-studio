import { GoogleGenAI } from "@google/genai";
import { MODEL_NAME } from "../constants";

export const processImageWithGemini = async (
  apiKey: string,
  base64Image: string,
  targetStandard: string,
  targetColorName: string = 'White',
  targetColorHex: string = '#FFFFFF'
): Promise<string> => {
  // We initialize the client with the user-provided key
  const ai = new GoogleGenAI({ apiKey });

  // Clean the base64 string if it contains headers
  const cleanBase64 = base64Image.replace(/^data:image\/(png|jpeg|jpg|webp);base64,/, "");

  // UPDATED PROMPT: Request Solid Background & PRESERVE FRAMING.
  const prompt = `
    Input: Portrait/Selfie (Already cropped by user).
    Task: Segment the person and replace the background.
    Output: Subject on a SOLID ${targetColorName.toUpperCase()} background (Hex: ${targetColorHex}).
    
    CRITICAL CONSTRAINTS:
    1. The background must be a solid, flat color: ${targetColorName}.
    2. Do NOT generate transparency. 
    3. Do NOT generate a checkerboard pattern.
    4. PRESERVE FRAMING: The input image is already cropped to the desired composition. Do NOT zoom, crop, or move the subject. Maintain the subject's exact size and position relative to the frame.
    
    Retouching:
    1. Soften harsh shadows on the face.
    2. Balance lighting to look like a studio photo.
    3. PRESERVE IDENTITY: Do not change facial features.
  `;

  try {
    const response = await ai.models.generateContent({
      model: MODEL_NAME,
      contents: {
        parts: [
          {
            text: prompt,
          },
          {
            inlineData: {
              mimeType: "image/jpeg",
              data: cleanBase64,
            },
          },
        ],
      },
    });

    const parts = response.candidates?.[0]?.content?.parts;
    
    if (!parts) {
      throw new Error("No content generated.");
    }

    let resultImageBase64 = "";

    for (const part of parts) {
      if (part.inlineData && part.inlineData.data) {
        resultImageBase64 = part.inlineData.data;
        break;
      }
    }

    if (!resultImageBase64) {
      const textPart = parts.find(p => p.text);
      if (textPart) {
        throw new Error(`AI Refusal: ${textPart.text}`);
      }
      throw new Error("No image data found in response.");
    }

    return `data:image/png;base64,${resultImageBase64}`;

  } catch (error) {
    console.error("Gemini API Error:", error);
    throw error;
  }
};