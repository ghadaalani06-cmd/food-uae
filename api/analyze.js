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

    const body = req.body || {};

    const {
      image,
      text,
      language = "en",
      task = "food"
    } = body;

    /*
      -------------------------------------------------------
      Determine request type
      -------------------------------------------------------
    */

    const hasImage =
      typeof image === "string" &&
      image.length > 0;

    const hasText =
      typeof text === "string" &&
      text.trim().length > 0;

    if (!hasImage && !hasText) {
      return res.status(400).json({
        error: "Please provide a food image or food description."
      });
    }

    /*
      -------------------------------------------------------
      Model
      -------------------------------------------------------

      You can override this in Vercel:

      GEMINI_MODEL=gemini-3.8-flash

      The current Gemini documentation uses generateContent
      and supports multimodal text/image requests.
    */

    const model =
      process.env.GEMINI_MODEL ||
      "gemini-3.8-flash";

    /*
      -------------------------------------------------------
      Language instructions
      -------------------------------------------------------
    */

    const outputLanguage =
      language === "ar"
        ? "Arabic"
        : "English";

    /*
      -------------------------------------------------------
      Food analysis prompt
      -------------------------------------------------------
    */

    const prompt = `
You are FoodAI, an AI food and nutrition analysis assistant.

The user's preferred output language is ${outputLanguage}.

TASK:
${task === "voice_food"
  ? "Analyze the food described by the user in their spoken/transcribed message."
  : "Analyze the food visible in the supplied image."
}

IMPORTANT NUTRITION RULES:

1. Identify the food as accurately as possible.
2. If several foods are mentioned or visible, identify the main meal and list the components.
3. Estimate a realistic serving size.
4. Estimate nutrition only when reasonably possible.
5. NEVER invent precise nutrition values when the information is insufficient.
6. Use null when a nutrient cannot reasonably be estimated.
7. The result is an estimate, not a medical diagnosis.
8. Do not claim that AI-estimated nutrition is laboratory-verified.
9. For packaged foods, prefer the actual nutrition label if supplied rather than guessing.
10. For traditional Arab foods, consider regional preparation differences.
11. If the user speaks Arabic, understand Gulf, Egyptian, Levantine, Iraqi, Maghrebi and common colloquial food terms where possible.
12. Recognize Arab foods by both Arabic and English names.
13. If the input does not describe or show food, set isFood to false.

Return ONLY valid JSON.

JSON structure:

{
  "isFood": true,
  "name": "English food name",
  "nameAr": "Arabic food name",
  "serving": "estimated serving",
  "confidence": 0.0,
  "components": [
    {
      "name": "component name",
      "nameAr": "Arabic component name"
    }
  ],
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
    "vitaminB12": null,
    "folate": null
  },
  "source": "AI estimate",
  "notes": "short explanation of uncertainty",
  "databaseSearchTerms": [
    "English search term",
    "Arabic search term"
  ]
}

NUTRIENT UNITS:

calories = kcal
protein = grams
carbs = grams
fat = grams
fiber = grams
sodium = mg
potassium = mg
calcium = mg
iron = mg
magnesium = mg
vitaminA = micrograms
vitaminC = mg
vitaminD = micrograms
vitaminB12 = micrograms
folate = micrograms

Do not return markdown.
Do not wrap JSON in code fences.
`;


    /*
      -------------------------------------------------------
      Build Gemini request
      -------------------------------------------------------
    */

    const parts = [
      {
        text:
          hasText
            ? `${prompt}\n\nUSER FOOD DESCRIPTION:\n${text.trim()}`
            : prompt
      }
    ];

    /*
      -------------------------------------------------------
      Add image when supplied
      -------------------------------------------------------
    */

    if (hasImage) {

      let mimeType = "image/jpeg";
      let base64Data = image;

      /*
        Expected browser value:

        data:image/jpeg;base64,AAAA...

        Strip the data URL prefix.
      */

      const match =
        image.match(
          /^data:([^;]+);base64,(.+)$/s
        );

      if (match) {

        mimeType = match[1];
        base64Data = match[2];

      } else {

        /*
          If caller supplied raw base64,
          keep JPEG as fallback.
        */

        base64Data =
          image.replace(
            /^data:[^,]+,/,
            ""
          );
      }

      parts.push({
        inline_data: {
          mime_type: mimeType,
          data: base64Data
        }
      });
    }


    /*
      -------------------------------------------------------
      Gemini API request
      -------------------------------------------------------
    */

    const url =
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

    const geminiResponse =
      await fetch(url, {
        method: "POST",

        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey
        },

        body: JSON.stringify({

          contents: [
            {
              role: "user",
              parts
            }
          ],

          generationConfig: {

            temperature: 0.1,

            responseMimeType:
              "application/json"
          }

        })
      });


    const geminiData =
      await geminiResponse.json();


    /*
      -------------------------------------------------------
      Gemini error
      -------------------------------------------------------
    */

    if (!geminiResponse.ok) {

      console.error(
        "Gemini API error:",
        JSON.stringify(
          geminiData,
          null,
          2
        )
      );

      const message =
        geminiData?.error?.message ||
        "Gemini food analysis failed.";

      return res.status(
        geminiResponse.status
      ).json({
        error: message,
        details: geminiData?.error || null
      });
    }


    /*
      -------------------------------------------------------
      Extract Gemini text
      -------------------------------------------------------
    */

    const textOutput =
      geminiData
        ?.candidates?.[0]
        ?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();


    if (!textOutput) {

      return res.status(502).json({
        error:
          "Gemini returned an empty food analysis."
      });
    }


    /*
      -------------------------------------------------------
      Parse JSON
      -------------------------------------------------------
    */

    let parsed;

    try {

      parsed =
        JSON.parse(textOutput);

    } catch {

      /*
        Fallback if Gemini unexpectedly
        returns ```json ... ```
      */

      const cleaned =
        textOutput
          .replace(/^```json\s*/i, "")
          .replace(/^```\s*/i, "")
          .replace(/```$/i, "")
          .trim();

      try {

        parsed =
          JSON.parse(cleaned);

      } catch (parseError) {

        console.error(
          "Gemini returned invalid JSON:",
          textOutput
        );

        return res.status(502).json({
          error:
            "Gemini returned an invalid food analysis.",
          raw:
            textOutput.substring(0, 1000)
        });
      }
    }


    /*
      -------------------------------------------------------
      Normalize result
      -------------------------------------------------------
    */

    const nutrition =
      parsed?.nutrition || {};


    const result = {

      isFood:
        parsed?.isFood !== false,

      name:
        parsed?.name ||
        "Food",

      nameAr:
        parsed?.nameAr ||
        "",

      serving:
        parsed?.serving ||
        "",

      confidence:
        typeof parsed?.confidence === "number"
          ? parsed.confidence
          : null,

      components:
        Array.isArray(parsed?.components)
          ? parsed.components
          : [],

      nutrition: {

        calories:
          numberOrNull(
            nutrition.calories
          ),

        protein:
          numberOrNull(
            nutrition.protein
          ),

        carbs:
          numberOrNull(
            nutrition.carbs
          ),

        fat:
          numberOrNull(
            nutrition.fat
          ),

        fiber:
          numberOrNull(
            nutrition.fiber
          ),

        sodium:
          numberOrNull(
            nutrition.sodium
          ),

        potassium:
          numberOrNull(
            nutrition.potassium
          ),

        calcium:
          numberOrNull(
            nutrition.calcium
          ),

        iron:
          numberOrNull(
            nutrition.iron
          ),

        magnesium:
          numberOrNull(
            nutrition.magnesium
          ),

        vitaminA:
          numberOrNull(
            nutrition.vitaminA
          ),

        vitaminC:
          numberOrNull(
            nutrition.vitaminC
          ),

        vitaminD:
          numberOrNull(
            nutrition.vitaminD
          ),

        vitaminB12:
          numberOrNull(
            nutrition.vitaminB12
          ),

        folate:
          numberOrNull(
            nutrition.folate
          )
      },

      source:
        parsed?.source ||
        "AI estimate",

      notes:
        parsed?.notes ||
        "",

      databaseSearchTerms:
        Array.isArray(
          parsed?.databaseSearchTerms
        )
          ? parsed.databaseSearchTerms
          : []
    };


    /*
      -------------------------------------------------------
      Return result
      -------------------------------------------------------
    */

    return res.status(200).json({
      food: result
    });

  } catch (error) {

    console.error(
      "FoodAI analyze error:",
      error
    );

    return res.status(500).json({
      error:
        error?.message ||
        "Unexpected food analysis error."
    });
  }
}


/* =========================================================
   NUMBER HELPER
========================================================= */

function numberOrNull(value) {

  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return null;
  }

  const number =
    Number(value);

  return Number.isFinite(number)
    ? number
    : null;
}
