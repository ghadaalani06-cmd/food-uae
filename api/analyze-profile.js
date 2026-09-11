// api/analyze-profile.js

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

    const {
      profile,
      language = "en"
    } = req.body || {};

    if (!profile) {
      return res.status(400).json({
        error: "Profile data is required."
      });
    }

    const {
      age,
      sex,
      height,
      weight,
      targetWeight,
      activity,
      goal,
      bmi,
      bmiCategory,
      bmr,
      tdee,
      calorieTarget,
      proteinTarget,
      waterTarget
    } = profile;

    const model = "gemini-2.5-flash";

    const languageInstruction =
      language === "ar"
        ? "Respond completely in Arabic."
        : "Respond completely in English.";

    const prompt = `
You are FoodAI's nutrition analysis assistant.

Analyze the following user's nutrition profile.

${languageInstruction}

USER PROFILE

Age: ${age}
Sex: ${sex}
Height: ${height} cm
Current weight: ${weight} kg
Target weight: ${targetWeight || "Not provided"} kg
Activity multiplier: ${activity}
Goal: ${goal}

CALCULATED DATA

BMI: ${bmi}
BMI category: ${bmiCategory}
BMR: ${bmr} kcal/day
Estimated maintenance calories (TDEE): ${tdee} kcal/day
Current calorie target: ${calorieTarget} kcal/day
Protein target: ${proteinTarget} g/day
Water target: ${waterTarget} L/day

Provide a practical personalized nutrition analysis.

Discuss:

1. BMI interpretation
2. Current calorie target
3. Protein target
4. Hydration target
5. Whether the calorie target appears reasonable
6. Practical meal structure
7. How to use FoodAI's food and meal tracking
8. Three simple actions the user can start with
9. What should be monitored over the next few weeks
10. Important limitations or reasons to consult a qualified healthcare professional

IMPORTANT:
- Do not diagnose medical conditions.
- Do not claim that BMI alone determines health.
- Do not recommend extreme calorie restriction.
- Do not recommend dangerous rapid weight loss.
- Do not invent medical history.
- Do not pretend to be a doctor.
- Use the supplied calculations rather than inventing new personal data.
- Be practical rather than motivational.
- Keep the answer concise enough for an app interface.

Return plain text with clear headings and bullet points.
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
                }
              ]
            }
          ],

          generationConfig: {
            temperature: 0.3,

            maxOutputTokens: 1200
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
        error: `Gemini profile analysis failed: ${message}`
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

    const analysis =
      gemini?.candidates?.[0]?.content?.parts
        ?.map(part => part.text || "")
        .join("")
        .trim();

    if (!analysis) {
      return res.status(500).json({
        error: "Gemini returned an empty profile analysis."
      });
    }

    return res.status(200).json({
      analysis
    });

  } catch (error) {
    console.error(
      "Profile analysis error:",
      error
    );

    return res.status(500).json({
      error:
        error.message ||
        "Profile analysis failed."
    });
  }
}
