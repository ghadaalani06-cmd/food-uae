// api/analyze-label.js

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

    const match = image.match(
      /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/
    );

    if (!match) {
      return res.status(400).json({
        error: "Invalid image format."
      });
    }

    const mimeType = match[1];
    const base64Data = match[2];

    const model = "gemini-2.5-flash";

    const prompt = `
You are FoodAI, a nutrition-label extraction assistant.

Read the nutrition label in the image.

Extract the information that is actually visible.

IMPORTANT:
- Do NOT invent values that are not visible.
- If a value cannot be read, return null.
- Preserve the serving size exactly when possible.
- Distinguish between per serving and per 100g when visible.
- Return ONLY valid JSON.
- No markdown.
- No explanation outside JSON.

Language:
${language === "ar" ? "Arabic" : "English"}

Return exactly:

{
  "food": {
    "name": "product name",
    "nameAr": "Arabic product name if visible or inferable",
    "serving": "serving size",
    "nutrition": {
      "calories": null,
      "protein": null,
      "carbs": null,
      "fat": null,
      "fiber": null,
      "sugar": null,
      "sodium": null,
      "potassium": null,
      "calcium": null,
      "iron": null,
      "magnesium": null,
      "vitaminA": null,
      "vitaminC": null,
      "vitaminD": null,
      "vitaminB12": null,
      "folate": null
    }
  }
}

All numeric nutrition values must be numbers or null.

For calories:
- Return kcal.

For protein/carbohydrates/fat/fiber/sugar:
- Return grams.

For sodium/potassium/calcium/magnesium/iron:
- Return milligrams where the label provides them.

For vitamins:
- Return the numeric amount shown on the label.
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
            temperature: 0,

            responseMimeType: "application/json"
          }
        })
      }
    );

    const raw = await response.text();

    if (!response.ok) {
      let message = raw;

      try {
        const errorJson = JSON.parse(raw);

        message =
          errorJson?.error?.message ||
          errorJson?.error ||
          raw;
      } catch {}

      return res.status(response.status).json({
        error: `Gemini label analysis failed: ${message}`
      });
    }

    let gemini;

    try {
      gemini = JSON.parse(raw);
    } catch {
      return res.status(500).json({
        error: "Invalid response from Gemini."
      });
    }

    const text =
      gemini?.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();

    if (!text) {
      return res.status(500).json({
        error: "Gemini returned an empty label analysis."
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
          error: "Gemini returned malformed label JSON."
        });
      }
    }

    return res.status(200).json(result);

  } catch (error) {
    console.error("Label analysis error:", error);

    return res.status(500).json({
      error:
        error.message ||
        "Nutrition label analysis failed."
    });
  }
}
