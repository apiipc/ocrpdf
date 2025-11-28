import { GoogleGenAI, GenerateContentResponse, Part } from "@google/genai";
import { MODEL_CHAT, MODEL_OCR, MODEL_SEARCH } from "../constants";
import { BilingualConfig } from "../types";
// @ts-ignore
import mammoth from "mammoth/mammoth.browser";

// --- CẤU HÌNH API KEY ---
// QUAN TRỌNG: Key cũ của bạn đã bị Google khóa vì lộ trên public code.
// Hãy vào Vercel -> Settings -> Environment Variables để thêm Key mới với tên là API_KEY.
// Nếu test dưới local, hãy tạo file .env.local và thêm API_KEY=...
const HARD_CODED_API_KEY = ""; 
// --------------------------------

// Helper to convert File to Base64 or Text Part based on type
export const fileToPart = async (file: File): Promise<Part> => {
  const isDocx = file.name.toLowerCase().endsWith('.docx') || 
                 file.type === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
  
  const isTxt = file.type === "text/plain" || file.name.toLowerCase().endsWith('.txt');

  if (isDocx) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const arrayBuffer = e.target?.result as ArrayBuffer;
          if (!arrayBuffer) {
            reject(new Error("Failed to read file"));
            return;
          }
          // Convert DOCX to HTML to preserve structure for the model
          // Mammoth converts images to base64 data URIs by default
          const result = await mammoth.convertToHtml({ arrayBuffer });
          const htmlContent = result.value;

          resolve({ text: htmlContent });
        } catch (err) {
          reject(err);
        }
      };
      reader.onerror = reject;
      reader.readAsArrayBuffer(file);
    });
  } else if (isTxt) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        resolve({ text: e.target?.result as string });
      };
      reader.onerror = reject;
      reader.readAsText(file);
    });
  } else {
    // Images and PDF (Supported by inlineData)
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const base64String = (reader.result as string).split(',')[1];
        resolve({
          inlineData: {
            data: base64String,
            mimeType: file.type,
          },
        });
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }
};

// Initialize Gemini Client
const getAIClient = () => {
  // THỨ TỰ ƯU TIÊN:
  // 1. Key cứng (HARD_CODED_API_KEY) - Chỉ dùng khi test local, không commit lên git.
  // 2. Biến môi trường (Environment Variable) - Khuyên dùng trên Vercel.
  const apiKey = HARD_CODED_API_KEY || process.env.API_KEY;
  
  if (!apiKey) {
    throw new Error("API Key chưa được cấu hình. Hãy vào Vercel Settings > Environment Variables và thêm biến 'API_KEY'.");
  }
  return new GoogleGenAI({ apiKey });
};

export const streamChatResponse = async function* (
  history: { role: string; content: string }[],
  currentMessage: string,
  useSearch: boolean,
  imageFile?: File
) {
  const ai = getAIClient();
  
  const modelName = useSearch ? MODEL_SEARCH : MODEL_CHAT;
  
  const tools = useSearch ? [{ googleSearch: {} }] : undefined;
  
  const chat = ai.chats.create({
    model: modelName,
    config: {
      tools: tools,
      systemInstruction: "You are a helpful, intelligent assistant named DocuMind. You can analyze documents, answer questions, and search the web for real-time information. If the user asks about recent events, use Google Search. Be concise and professional."
    }
  });

  const parts: (string | Part)[] = [currentMessage];
  
  if (imageFile) {
     const filePart = await fileToPart(imageFile);
     parts.unshift(filePart);
  }

  // Re-creating chat with history
  const historyParts = history.map(h => ({
    role: h.role,
    parts: [{ text: h.content }]
  }));

  const statefulChat = ai.chats.create({
    model: modelName,
    config: {
      tools: tools,
    },
    history: historyParts
  });

  const result = await statefulChat.sendMessageStream({
    message: parts.length === 1 ? parts[0] : parts
  });

  for await (const chunk of result) {
    yield chunk as GenerateContentResponse;
  }
};

export const processDocumentOCR = async (
  file: File,
  targetLanguage: string,
  preserveStructure: boolean,
  bilingualConfig: BilingualConfig
): Promise<string> => {
  const ai = getAIClient();
  const filePart = await fileToPart(file);

  let prompt = `
    Analyze the attached document content.
    Task: Extract all text content.
    Format: Output the content in clean, semantic HTML format.
  `;

  if (preserveStructure) {
    prompt += `
    CRITICAL: Preserve the original visual structure, including headers, lists, tables, and layout using semantic HTML tags (table, ul, ol, h1-h6).
    Use inline CSS for styling to make it look professional (e.g., border-collapse for tables, padding for cells, bold headers).
    `;
  } else {
    prompt += `
    Extract the text as simple paragraphs in HTML <p> tags.
    `;
  }

  // --- Translation & Bilingual Logic ---
  if (targetLanguage !== 'Original' && targetLanguage !== 'Ngôn ngữ gốc') {
    if (bilingualConfig.enabled) {
      const isOriginalFirst = bilingualConfig.layout === 'original_first';
      prompt += `
      BILINGUAL MODE ENABLED:
      For every sentence, paragraph, or table cell, you MUST provide BOTH the original text and the translation in ${targetLanguage}.
      
      Structure requirements:
      1. Wrap the Original Text in a span with class "source-text".
      2. Wrap the Translated Text in a span with class "target-text".
      3. ${isOriginalFirst ? 'Place the Original Text first, followed by a <br/> tag, then the Translated Text.' : 'Place the Translated Text first, followed by a <br/> tag, then the Original Text.'}
      
      Example format:
      <p><span class="source-text">Hello world</span><br/><span class="target-text">Xin chào thế giới</span></p>
      `;
    } else {
      prompt += `
      Translation: Translate the extracted text into ${targetLanguage}. 
      Ensure the translated text fits into the preserved structure (e.g., table cells should correspond to the translated values).
      `;
    }
  }

  // --- Image Preservation Logic ---
  const imageMap = new Map<string, string>();
  let contentToSend = "";
  let markersList: string[] = [];

  if ('text' in filePart && filePart.text) {
    contentToSend = filePart.text;
    
    // Check if it looks like HTML with images (from DOCX)
    // Relaxed check: just look for <img tag
    if (/<img/i.test(contentToSend)) {
      let imgIndex = 0;
      // Universal regex to match <img ... > regardless of attributes
      contentToSend = contentToSend.replace(/<img[^>]+>/gi, (match) => {
        // Use standard double bracket notation which LLMs respect better as "tokens"
        const placeholder = `[[IMG_${imgIndex++}]]`;
        imageMap.set(placeholder, match);
        markersList.push(placeholder);
        return `\n<p>${placeholder}</p>\n`; 
      });

      // Add instruction to prompt if images were found
      if (markersList.length > 0) {
        prompt += `
        IMPORTANT: The document contains ${markersList.length} images, marked with placeholders like [[IMG_0]].
        You MUST include these exact placeholders in your output HTML at the correct locations relative to the text.
        Do NOT translate, remove, or modify these [[IMG_X]] markers.
        Do NOT put them inside the translation span tags, keep them separate.
        `;
      }
    }
  }

  prompt += `
    Do not add conversational filler like "Here is the document".
    Output ONLY the raw HTML content. 
    Do NOT include \`\`\`html code blocks.
    Do NOT include <html>, <head>, or <body> tags, just the content.
  `;

  // Use the modified content (with placeholders) for the request
  const partsToSend: Part[] = [];
  if (contentToSend) {
    partsToSend.push({ text: contentToSend });
  } else if ('inlineData' in filePart) {
    partsToSend.push(filePart);
  }
  partsToSend.push({ text: prompt });

  const response = await ai.models.generateContent({
    model: MODEL_OCR,
    contents: {
      parts: partsToSend
    }
  });

  let text = response.text || "Failed to extract text.";
  
  // Basic cleanup to ensure we get raw HTML without markdown code blocks
  text = text.replace(/^```html\s*/, '').replace(/```$/, '').trim();

  // --- Inject User Styles for Bilingual Mode ---
  if (bilingualConfig.enabled && targetLanguage !== 'Original' && targetLanguage !== 'Ngôn ngữ gốc') {
    const { targetColor, font, targetStyle } = bilingualConfig;
    const styleBlock = `
      <style>
        .source-text {
          opacity: 0.8;
        }
        .target-text {
          color: ${targetColor};
          font-family: "${font}", sans-serif;
          font-weight: ${targetStyle.bold ? 'bold' : 'normal'};
          font-style: ${targetStyle.italic ? 'italic' : 'normal'};
          text-decoration: ${targetStyle.underline ? 'underline' : 'none'};
          display: inline-block;
          margin-top: 2px;
        }
      </style>
    `;
    text = styleBlock + text;
  }

  // --- Restore Images ---
  if (imageMap.size > 0) {
    const missingImages: string[] = [];

    imageMap.forEach((originalTag, placeholder) => {
      if (text.includes(placeholder)) {
        // Replace exact match
        text = text.split(placeholder).join(originalTag);
      } else {
        // Try loose match (sometimes LLM adds spaces like [[ IMG_0 ]])
        // Escape brackets for regex
        const escaped = placeholder.replace(/\[/g, '\\[').replace(/\]/g, '\\]');
        // Allow optional spaces inside brackets
        const looseRegex = new RegExp(escaped.replace('_', '\\s*?_'), 'g');
        
        if (looseRegex.test(text)) {
           text = text.replace(looseRegex, originalTag);
        } else {
           // If completely missing, save to append later
           missingImages.push(originalTag);
        }
      }
    });

    // Recovery: Append missing images to the end of the document
    if (missingImages.length > 0) {
      text += `
        <div style="margin-top: 40px; border-top: 2px dashed #ccc; padding-top: 20px;">
          <h3>Recovered Images</h3>
          <p>Some images could not be placed in their exact original position but are preserved below:</p>
          ${missingImages.map(img => `<div style="margin-bottom: 20px;">${img}</div>`).join('')}
        </div>
      `;
    }
  }
  
  return text;
};