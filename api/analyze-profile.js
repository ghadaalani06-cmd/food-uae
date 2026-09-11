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
      profile,
      language = "en"
    } = req.body || {};


    if (!profile) {

      return res.status(400).json({
        error:
          "Profile is required."
      });

    }


    const model =
      process.env.GEMINI_MODEL ||
      "gemini-2.5-flash";


    const prompt = `You are FoodAI's nutrition profile assistant.

Analyze the following calculated user profile.

PROFILE:

Age: ${profile.age}
Sex: ${profile.sex}
Height: ${profile.height} cm
Current weight: ${profile.weight} kg
Target weight: ${profile.targetWeight ?? "not provided"} kg
BMI: ${profile.bmi}
BMR: ${profile.bmr} kcal
TDEE: ${profile.tdee} kcal
Goal: ${profile.goal}
Estimated calorie target: ${profile.calories} kcal/day
Protein target: ${profile.protein} g/day
Water target: ${profile.water} ml/day

Language:
${language === "ar" ? "Arabic" : "English"}

Provide concise, practical general wellness guidance.

Discuss:
1. What the calculated numbers mean.
2. Whether the calorie target represents a moderate approach.
3. Protein and hydration.
4. Practical food tracking suggestions.
5. A realistic consistency strategy.

Do not diagnose medical conditions.
Do not prescribe medication.
Do not claim certainty.
Do not provide dangerous extreme dieting advice.

Return plain text only.`;

    const url =
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;


    const response =
      await fetch(url, {

        method:"POST",

        headers:{
          "Content-Type":
            "application/json"
        },

        body:JSON.stringify({

          contents:[

            {
              role:"user",

              parts:[
                {
                  text:prompt
                }
              ]

            }

          ],

          generationConfig:{
            temperature:0.3
          }

        })

      });


    const data =
      await response.json();


    if(!response.ok){

      console.error(
        "Gemini profile error:",
        JSON.stringify(data)
      );

      return res.status(response.status).json({
        error:
          data?.error?.message ||
          "Gemini profile analysis failed."
      });

    }


    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map(part=>part.text || "")
        .join("")
        .trim();


    if(!text){

      return res.status(502).json({
        error:
          "Gemini returned no profile analysis."
      });

    }


    return res.status(200).json({
      analysis:text
    });


  }catch(error){

    console.error(
      "Profile API error:",
      error
    );

    return res.status(500).json({
      error:
        error?.message ||
        "Profile analysis failed."
    });

  }

}
