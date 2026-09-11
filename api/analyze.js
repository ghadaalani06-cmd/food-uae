// api/analyze.js

export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
      return res.status(500).json({
        error: "GEMINI_API_KEY is missing in Vercel environment variables."
      });
    }

    const { image, language = "en" } = req.body || {};

    if (!image) {
      return res.status(400).json({
        error: "Image is required."
      });
    }

    const match = image.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);

    if (!match) {
      return res.status(400).json({
        error: "Invalid image format."
      });
    }

    const mimeType = match[1];
    const base64Data = match[2];

    const model = "gemini-2.5-flash";

    const prompt = `
You are FoodAI, an AI food recognition and nutrition assistant.

Analyze the food shown in the image.

IMPORTANT:
- Identify the most likely food or dish.
- If it appears to be an Arabic or Middle Eastern dish, give the regional name when possible.
- Do NOT invent highly precise nutrition values.
- Nutrition values should be reasonable estimates for the stated serving.
- If nutrition cannot reasonably be determined, return null.
- Return ONLY valid JSON.
- Do not use markdown.
- Do not include explanations outside JSON.

Language:
${language === "ar" ? "Arabic" : "English"}

Return exactly this structure:

{
  "food": {
    "name": "food name in English",
    "nameAr": "food name in Arabic",
    "serving": "estimated serving size",
    "confidence": 0.0,
    "nutrition": {
      "calories": 0,
      "protein": 0,
      "carbs": 0,
      "fat": 0,
      "fiber": 0,
      "sugar": 0,
      "sodium": 0,
      "potassium": 0,
      "calcium": 0,
      "iron": 0,
      "magnesium": 0,
      "vitaminA": 0,
      "vitaminC": 0,
      "vitaminD": 0,
      "vitaminB12": 0,
      "folate": 0
    }
  }
}

Use numeric values where possible.
If a nutrient is unknown, use null.
`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: prompt
                },
                {
                  inline_data: {
                    mime_type: mimeType,
                    data: base64Data
                  }
                }
              ]
            }
          ],

          generationConfig: {
            temperature: 0.1,
            responseMimeType: "application/json"
          }
        })
      }
    );

    const raw = await response.text();

    if (!response.ok) {
      let errorMessage = raw;

      try {
        const errorJson = JSON.parse(raw);

        errorMessage =
          errorJson?.error?.message ||
          errorJson?.error ||
          raw;
      } catch {}

      return res.status(response.status).json({
        error: `Gemini request failed: ${errorMessage}`
      });
    }

    let gemini;

    try {
      gemini = JSON.parse(raw);
    } catch {
      return res.status(500).json({
        error: "Gemini returned invalid JSON."
      });
    }

    const text =
      gemini?.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();

    if (!text) {
      return res.status(500).json({
        error: "Gemini returned an empty response."
      });
    }

    let result;

    try {
      result = JSON.parse(text);
    } catch {
      const cleaned = text
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();

      try {
        result = JSON.parse(cleaned);
      } catch {
        return res.status(500).json({
          error: "Gemini returned malformed JSON."
        });
      }
    }

    return res.status(200).json(result);

  } catch (error) {
    console.error("Food analysis error:", error);

    return res.status(500).json({
      error: error.message || "Food analysis failed."
    });
  }
}
