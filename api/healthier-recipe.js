export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: "GEMINI_API_KEY is missing in Vercel environment variables." });
    }

    const { recipe, goal = "balanced", language = "en" } = req.body || {};
    if (typeof recipe !== "string" || !recipe.trim()) {
      return res.status(400).json({ error: "Enter a recipe name or recipe details." });
    }
    if (recipe.length > 5000) {
      return res.status(400).json({ error: "Recipe input must be 5,000 characters or fewer." });
    }

    const goals = {
      balanced: "Make the recipe more balanced: include vegetables or fruit where suitable, use whole grains where appropriate, and moderate added salt, added sugar and saturated fat.",
      lower_calorie: "Reduce energy moderately without extreme restriction. Use sensible portions, vegetables and lighter cooking methods; preserve adequate protein and satisfying ingredients.",
      higher_protein: "Increase protein using suitable foods such as beans, lentils, eggs, fish, lean poultry, tofu or plain Greek yogurt.",
      lower_carb: "Offer a moderately lower-carbohydrate version by adjusting portions and replacing some refined starch with non-starchy vegetables. Do not describe it as zero-carb or prescribe a therapeutic diet.",
      vegetarian: "Make the recipe vegetarian. Do not include meat, poultry, fish or seafood; use suitable plant proteins, eggs or dairy if appropriate.",
      lower_sodium: "Reduce sodium by using less salt and salty sauces, choosing lower-sodium ingredients, and adding flavour with herbs, spices, garlic, citrus or vinegar."
    };
    const selectedGoal = goals[goal] || goals.balanced;
    const outputLanguage = language === "ar" ? "Arabic" : "English";
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

    const prompt = `You are FoodAI, a practical recipe adaptation assistant.
Write the result in ${outputLanguage}.
The user entered a recipe name or recipe text:
${recipe.trim()}

Create an original, practical adapted recipe following this goal:
${selectedGoal}

Rules:
- If only a dish name is provided, create a reasonable, recognizable version; do not claim to have retrieved or verified a specific published recipe.
- If recipe details are provided, adapt those details while keeping the dish recognizable.
- Keep the recipe enjoyable, realistic, affordable where practical, and suitable for home cooking.
- Give ingredient quantities and clear numbered cooking steps.
- Explain the main substitutions and why they help.
- Provide approximate nutrition per serving only when reasonably estimable; use null for unknown values. Never invent precision.
- Do not promise weight loss or claim a recipe treats a medical condition.
- Do not recommend extreme calorie restriction, skipping meals, or unsafe dietary practices.
- Mention that nutrition estimates vary with brands, portions and preparation.
- Return ONLY valid JSON, no markdown.

JSON shape:
{
  "title": "Recipe title",
  "description": "Short description",
  "servings": "2",
  "ingredients": [{"item":"ingredient","amount":"quantity"}],
  "method": ["Step one","Step two"],
  "changes": ["Original ingredient or method -> adapted option: reason"],
  "nutrition": {
    "calories": "approximate kcal per serving or null",
    "protein": "approximate grams per serving or null",
    "carbs": "approximate grams per serving or null",
    "fat": "approximate grams per serving or null",
    "fiber": "approximate grams per serving or null"
  }
}`;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.4, responseMimeType: "application/json" }
      })
    });
    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini recipe makeover error:", JSON.stringify(data));
      return res.status(response.status).json({
        error: data?.error?.message || "Recipe makeover failed."
      });
    }

    const output = data?.candidates?.[0]?.content?.parts?.map(part => part.text || "").join("").trim();
    if (!output) return res.status(502).json({ error: "Gemini returned an empty recipe." });

    let parsed;
    try {
      parsed = JSON.parse(output);
    } catch {
      const cleaned = output.replace(/^\`\`\`json\s*/i, "").replace(/^\`\`\`\s*/i, "").replace(/\`\`\`$/i, "").trim();
      try { parsed = JSON.parse(cleaned); }
      catch { return res.status(502).json({ error: "Gemini returned an invalid recipe format." }); }
    }

    const nutrition = parsed.nutrition && typeof parsed.nutrition === "object" ? parsed.nutrition : {};
    const numeric = value => {
      if (value === null || value === undefined || value === "") return null;
      const match = String(value).replace(/,/g, "").match(/-?\\d+(?:\\.\\d+)?/);
      return match ? Number(match[0]) : null;
    };
    const kcal = numeric(nutrition.calories);
    const protein = numeric(nutrition.protein);
    const carbs = numeric(nutrition.carbs);
    const fat = numeric(nutrition.fat);
    const warnings = [];
    if (kcal !== null && (kcal < 20 || kcal > 1500)) warnings.push("calories_out_of_range");
    if (protein !== null && (protein < 0 || protein > 150)) warnings.push("protein_out_of_range");
    if (carbs !== null && (carbs < 0 || carbs > 250)) warnings.push("carbs_out_of_range");
    if (fat !== null && (fat < 0 || fat > 120)) warnings.push("fat_out_of_range");
    if (kcal !== null && protein !== null && carbs !== null && fat !== null) {
      const macroKcal = protein * 4 + carbs * 4 + fat * 9;
      if (Math.abs(kcal - macroKcal) > Math.max(100, kcal * 0.3)) warnings.push("calorie_macro_mismatch");
    }

    return res.status(200).json({
      title: typeof parsed.title === "string" ? parsed.title : "Healthier recipe",
      description: typeof parsed.description === "string" ? parsed.description : "",
      servings: typeof parsed.servings === "string" || typeof parsed.servings === "number" ? parsed.servings : "",
      ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients : [],
      method: Array.isArray(parsed.method) ? parsed.method : [],
      changes: Array.isArray(parsed.changes) ? parsed.changes : [],
      nutrition,
      nutritionCheck: { passed: warnings.length === 0, warnings },
      nutritionDisclaimer: "AI-generated estimates are not verified measurements. Confirm portions and ingredients against food labels or a trusted nutrition database."
    });
  } catch (error) {
    console.error("Healthier recipe API error:", error);
    return res.status(500).json({ error: error?.message || "Recipe makeover failed." });
  }
}
