# FoodAI | فود AI

FoodAI is a bilingual (English and Arabic) food and nutrition companion. It brings food scanning, nutrition tracking, personal goals and practical meal planning into one web app.

**Live app:** https://food-uae-six.vercel.app  
**Repository:** https://github.com/ghadaalani06-cmd/food-uae

## What it includes

- **AI food photo analysis** — upload or take a meal photo to identify foods and estimate nutrition, ingredients and serving details.
- **Barcode scanning** — look up packaged foods using a barcode.
- **Nutrition-label reader** — upload a product label and extract the visible nutrition facts.
- **Food database** — search foods and add items to your food log.
- **Nutrition dashboard** — review daily calories, protein, water and BMI, plus progress toward goals.
- **Personal profile and goals** — calculate estimated BMI, BMR, TDEE and suggested daily nutrition targets from profile details.
- **Meal history** — revisit logged meals and their nutrition information.
- **Personalized insights** — see meal suggestions and a seven-day nutrition report based on logged data.
- **Meal planner** — explore meal ideas, work with a food budget and prepare a shopping list.
- **AI recipe makeover** — adapt a recipe for preferences such as balanced eating, higher protein, vegetarian meals or lower sodium.
- **Bilingual recipe collection** — browse healthy recipe ideas and generate a print-ready PDF.
- **English and Arabic interface** — includes right-to-left layout support for Arabic.

## Tech stack

- HTML, CSS and vanilla JavaScript
- Vercel serverless functions (Node.js)
- Supabase Authentication
- Google Gemini API for AI-powered food, label, profile and recipe analysis

The app is intentionally lightweight: the main interface is served from `index.html`, while server-side AI requests live in `api/`.

## Run locally

1. Clone the repository:

   ```bash
   git clone https://github.com/ghadaalani06-cmd/food-uae.git
   cd food-uae
   ```

2. Install the Vercel CLI if it is not already installed:

   ```bash
   npm install --global vercel
   ```

3. Add the required environment variable to a local `.env` file or configure it in your Vercel project:

   ```env
   GEMINI_API_KEY=your_google_gemini_api_key
   ```

   Optional model override:

   ```env
   GEMINI_MODEL=gemini-2.5-flash
   ```

4. Start the local Vercel development server:

   ```bash
   vercel dev
   ```

   Open the local URL printed by Vercel.

> Do not commit API keys or other private credentials. The Gemini key is read by server-side functions and should only be stored in environment variables.

## Deployment

1. Import the GitHub repository into Vercel.
2. Add `GEMINI_API_KEY` under **Project Settings → Environment Variables** for the environments you use.
3. Optionally set `GEMINI_MODEL` to select a supported Gemini model.
4. Deploy. Vercel serves `index.html` and exposes the functions in `api/` automatically.

The Supabase project URL and publishable key are configured in the frontend. Make sure the corresponding Supabase project is active and that its Authentication settings allow your app's deployed URL and local development URL. Configure the desired email/password sign-in and redirect settings in the Supabase dashboard.

## API endpoints

All endpoints accept POST requests and return JSON.

| Endpoint | Purpose |
| --- | --- |
| `/api/analyze` | Analyze a food photo and return food identification and estimated nutrition. |
| `/api/analyze-label` | Read nutrition information from a product-label image. |
| `/api/analyze-profile` | Generate general nutrition and wellness guidance from calculated profile targets. |
| `/api/healthier-recipe` | Create an adapted recipe based on the selected nutrition preference. |

The AI endpoints require `GEMINI_API_KEY`. They return an error if the key is missing or the upstream analysis cannot be completed.

## Notes on nutrition information

Food-photo analysis and AI-generated recipe values are estimates, not laboratory measurements. Nutrition-label extraction reflects what is legible in the supplied image. Check serving sizes and product packaging, and use professional guidance for individual medical or dietary needs. FoodAI is an informational tool and does not diagnose or treat medical conditions.

## Project structure

```text
food-uae/
├── api/
│   ├── analyze.js
│   ├── analyze-label.js
│   ├── analyze-profile.js
│   └── healthier-recipe.js
├── index.html
└── README.md
```

## Contributing

Issues and pull requests are welcome. For a proposed change, include a clear description of the user-facing impact and steps to test it.

## License

No license is currently specified in this repository. All rights reserved unless the repository owner adds a license.
