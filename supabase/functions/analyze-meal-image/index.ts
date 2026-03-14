import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { z } from "https://esm.sh/zod@3";

const VisionResponseSchema = z.array(
  z.object({
    food_name: z.string().min(1).max(100),
    quantity_in_grams: z.number().int().min(1).max(5000),
  })
).min(1).max(20);

const VISION_PROMPT = `You are an expert culinary vision AI. Analyze the provided image of a meal.

Step 1: Identify all distinct edible components visible in the image.
Step 2: Estimate the realistic portion size in grams based on visual volume and typical density. Be conservative with estimates.
Step 3: Consider hidden ingredients that are commonly present but not clearly visible (oils, butter, sauces) and include them with conservative estimates.

Return ONLY a valid JSON array of objects. Each object must exactly contain:
- "food_name": string (in English, normalized for database lookup, lowercase)
- "quantity_in_grams": integer (realistic estimate)

Do NOT include any text, explanation, or markdown outside the JSON array.
Do NOT estimate calories, protein, or any nutritional values.
Do NOT wrap the response in code blocks.`;

async function callGemini(imageBase64: string): Promise<string> {
  const apiKey = Deno.env.get("GEMINI_API_KEY");
  if (!apiKey) throw new Error("GEMINI_API_KEY not configured");

  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [
            { text: VISION_PROMPT },
            { inlineData: { mimeType: "image/jpeg", data: imageBase64 } },
          ],
        }],
        generationConfig: { temperature: 0.2, maxOutputTokens: 1000 },
      }),
    }
  );

  if (!response.ok) {
    throw new Error(`Gemini API error: ${response.status}`);
  }

  const data = await response.json();
  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}

async function callOpenAI(imageBase64: string): Promise<string> {
  const apiKey = Deno.env.get("OPENAI_API_KEY");
  if (!apiKey) throw new Error("OPENAI_API_KEY not configured");

  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: "gpt-4o-mini",
      messages: [
        { role: "system", content: VISION_PROMPT },
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: { url: `data:image/jpeg;base64,${imageBase64}`, detail: "low" },
            },
            { type: "text", text: "Analyze this meal and identify all food components with estimated weights." },
          ],
        },
      ],
      max_tokens: 1000,
      temperature: 0.2,
    }),
  });

  if (!response.ok) {
    throw new Error(`OpenAI API error: ${response.status}`);
  }

  const data = await response.json();
  return data.choices?.[0]?.message?.content ?? "";
}

function extractJSON(text: string): string {
  // Try to extract JSON array from text (may have markdown fences)
  const match = text.match(/\[[\s\S]*\]/);
  return match ? match[0] : text;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "POST",
        "Access-Control-Allow-Headers": "authorization, content-type, x-client-info, apikey",
      },
    });
  }

  try {
    // Auth
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401 });
    }

    // Parse input
    const { imageBase64 } = await req.json();
    if (!imageBase64 || typeof imageBase64 !== "string") {
      return new Response(JSON.stringify({ error: "imageBase64 is required" }), { status: 400 });
    }

    let provider: "gemini" | "openai" = "gemini";
    let responseText: string;

    // Try Gemini first, fallback to OpenAI
    try {
      responseText = await callGemini(imageBase64);
    } catch (geminiError) {
      console.warn("Gemini failed, falling back to OpenAI:", geminiError);
      provider = "openai";
      responseText = await callOpenAI(imageBase64);
    }

    // Parse and validate
    const jsonText = extractJSON(responseText);
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      // If Gemini JSON failed, try OpenAI
      if (provider === "gemini") {
        console.warn("Gemini JSON parse failed, trying OpenAI");
        provider = "openai";
        responseText = await callOpenAI(imageBase64);
        parsed = JSON.parse(extractJSON(responseText));
      } else {
        throw new Error("AI response is not valid JSON");
      }
    }

    const validated = VisionResponseSchema.parse(parsed);

    return new Response(
      JSON.stringify({ ingredients: validated, provider }),
      { headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("analyze-meal-image error:", message);
    return new Response(
      JSON.stringify({ error: "Mahlzeit konnte nicht analysiert werden", details: message }),
      { status: 502, headers: { "Content-Type": "application/json", "Access-Control-Allow-Origin": "*" } }
    );
  }
});
