export default async function handler(req, res) {

  if (req.method !== "POST") {
    return res.status(405).json({
      error: "Method not allowed"
    });
  }

  try {

    const apiKey =
      process.env.GEMINI_API_KEY;

    if (!apiKey) {

      return res.status(500).json({
        error:
          "GEMINI_API_KEY is missing in Vercel."
      });

    }

    const {
      image,
      language = "en"
    } = req.body || {};

    if (!image) {

      return res.status(400).json({
        error: "Image is required."
      });

    }

    const match =
      image.match(
        /^data:(image\/[^;]+);base64,(.+)$/
      );

    if (!match) {

      return res.status(400).json({
        error: "Invalid image format."
      });

    }

    const mimeType =
      match[1];

    const base64Data =
      match[2];

    const model =
      process.env.GEMINI_MODEL ||
      "gemini-2.5-flash";


    const prompt = `You are FoodAI.

Read the nutrition facts label in the image.

Language:
${language === "ar" ? "Arabic" : "English"}

IMPORTANT:
- Extract values from the label.
- Do not invent information.
- Use null when a value is not visible.
- Keep units appropriate to the label.
- Prefer values PER SERVING.
- If the image is too blurry to confidently read the label, set needsBetterPhoto to true.
- Return ONLY valid JSON.
- No markdown.
- No explanation outside JSON.

Return:

{
  "label": {
    "name": "",
    "nameAr": "",
    "servingSize": "",
    "servingsPerContainer": null,
    "confidence": 0.0,
    "needsBetterPhoto": false,
    "nutrition": {
      "calories": null,
      "protein": null,
      "carbs": null,
      "fat": null,
      "fiber": null,
      "sodium": null,
      "potassium": null,
      "calcium": null,
      "iron": null,
      "magnesium": null,
      "vitaminA": null,
      "vitaminC": null,
      "vitaminD": null,
      "vitaminE": null,
      "vitaminK": null,
      "vitaminB1": null,
      "vitaminB2": null,
      "vitaminB3": null,
      "vitaminB6": null,
      "vitaminB12": null,
      "folate": null
    },
    "source": "nutrition label"
  }
}`;

    const url =
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;


    const response =
      await fetch(url, {

        method: "POST",

        headers: {
          "Content-Type": "application/json"
        },

        body: JSON.stringify({

          contents: [

            {
              role: "user",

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

      });


    const data =
      await response.json();


    if (!response.ok) {

      console.error(
        "Gemini label error:",
        JSON.stringify(data)
      );

      return res.status(response.status).json({
        error:
          data?.error?.message ||
          "Gemini label analysis failed."
      });

    }


    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();


    if (!text) {

      return res.status(502).json({
        error:
          "Gemini returned no label analysis."
      });

    }


    let parsed;

    try {

      parsed =
        JSON.parse(text);

    } catch {

      const cleaned =
        text
          .replace(/^```json/i, "")
          .replace(/^```/i, "")
          .replace(/```$/i, "")
          .trim();

      parsed =
        JSON.parse(cleaned);

    }


    return res.status(200).json(parsed);


  } catch (error) {

    console.error(
      "Label API error:",
      error
    );

    return res.status(500).json({
      error:
        error?.message ||
        "Nutrition label analysis failed."
    });

  }

}
