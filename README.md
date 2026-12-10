# FoodAI | فود AI

FoodAI is a bilingual (English and Arabic) food and nutrition companion. It brings AI-assisted food recognition, packaged-food lookups, nutrition tracking, personal goals and practical meal planning into one responsive web app.

**Live app:** https://food-uae-six.vercel.app  
**Repository:** https://github.com/ghadaalani06-cmd/food-uae

## Features

- **AI food photo scanner** — take or upload a meal photo, identify likely foods and view estimated calories, macronutrients, ingredients and serving details.
- **Barcode scanner** — look up packaged products using their barcode.
- **Nutrition-label reader** — extract visible nutrition facts from a label photo with AI-assisted analysis and OCR support.
- **Food database** — search the Open Food Facts catalogue and add matching foods to your meal log.
- **Nutrition dashboard** — review daily calories, protein, water and BMI, track progress against goals, and see a seven-day nutrition report.
- **Personal profile and goals** — calculate estimated BMI, BMR and daily energy needs, then use AI-suggested or custom calorie, protein and hydration targets.
- **Meal history** — save meals from scans, revisit nutrition details and manage logged meals.
- **Personalized insights** — get meal suggestions informed by profile goals and recent food logs.
- **Budget-friendly meal planner** — explore practical meal ideas, set a grocery budget in AED, select recipes and combine ingredients into a shopping list.
- **AI recipe makeover** — adapt a recipe for balanced eating, lower calories, higher protein, lower carbohydrates, vegetarian preferences or lower sodium.
- **Bilingual recipe book** — generate a print-ready collection of 150 healthy and easy recipe ideas in English and Arabic.
- **English and Arabic interface** — includes Arabic right-to-left layout support.

## Technology

- HTML, CSS and vanilla JavaScript for the application interface.
- Vercel serverless functions for backend API routes.
- Supabase Authentication for account sign-in and session management.
- Google Gemini API for food, nutrition-label, profile and recipe analysis.
- Hugging Face Transformers.js for in-browser food image classification.
- Tesseract.js for browser-based OCR support.
- Open Food Facts for packaged-food and barcode product data.

The main application is served from `index.html`. Backend AI endpoints are implemented as serverless functions in `api/`. Browser libraries are loaded from public CDNs.

## Requirements

- A Supabase project with Authentication configured.
- A Google Gemini API key.
- Node.js and the Vercel CLI for local development.
- A modern browser with JavaScript enabled. Some image and barcode capabilities depend on browser support and device permissions.

## Local development

1. Clone the repository:

   ```bash
   git clone https://github.com/ghadaalani06-cmd/food-uae.git
   cd food-uae
   ```

2. Install the Vercel CLI if it is not already installed:

   ```bash
   npm install --global vercel
   ```

3. Create a local `.env` file and add your Gemini API key:

   ```env
   GEMINI_API_KEY=your_google_gemini_api_key
   ```

   Optionally choose a Gemini model:

   ```env
   GEMINI_MODEL=gemini-2.5-flash
   ```

   The API code defaults to `gemini-2.5-flash` when `GEMINI_MODEL` is not set.

4. Configure the Supabase project URL and publishable key in the Supabase configuration section near the end of `index.html`. The values currently in the repository identify its configured Supabase project; use your own project's values when deploying your own instance.

5. In the Supabase dashboard, enable the authentication methods you intend to use and add your local development URL and deployed app URL to the allowed site/redirect URL settings.

6. Start the local Vercel development server:

   ```bash
   vercel dev
   ```

   Open the local URL printed by the CLI. Running the HTML file directly from disk will not provide the serverless `/api/*` endpoints.

> Keep `GEMINI_API_KEY` private. Store it in local environment configuration or Vercel environment variables; never place it in frontend JavaScript or commit it to the repository. The Supabase publishable key is intended for client-side use, but access must still be controlled through the Supabase project's authentication and security configuration.

## Deployment on Vercel

1. Import this GitHub repository into Vercel.
2. Add `GEMINI_API_KEY` in **Project Settings → Environment Variables** for the environments you want to use.
3. Optionally add `GEMINI_MODEL` to override the default model.
4. Confirm that the Supabase project is active and its allowed site/redirect URLs include the deployed domain.
5. Deploy. Vercel serves `index.html` and exposes the JavaScript files in `api/` as serverless functions.

## API endpoints

All endpoints accept POST requests and return JSON.

| Endpoint | Purpose |
| --- | --- |
| `/api/analyze` | Analyze a food photo and return food identification and estimated nutrition. |
| `/api/analyze-label` | Read nutrition information from a product-label image. |
| `/api/analyze-profile` | Generate general nutrition and wellness guidance from calculated profile targets. |
| `/api/healthier-recipe` | Create an adapted recipe based on the selected nutrition preference. |

The AI endpoints require `GEMINI_API_KEY`. They return an error if the key is missing or the upstream analysis cannot be completed.

## Data and nutrition notes

- Supabase is used for authentication. FoodAI profile and meal-tracking data are persisted in browser storage and scoped to the signed-in account on that device; they are not a cross-device cloud meal database.
- Food database and barcode product information are retrieved from Open Food Facts.
- Food-photo analysis, AI-generated recipe nutrition and other model-derived values are estimates, not laboratory measurements.
- Nutrition-label extraction depends on image quality and the legibility of the printed label. Check serving sizes and packaging for important values.
- FoodAI is an informational tool. It does not diagnose or treat medical conditions; seek qualified professional guidance for individual medical or dietary needs.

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


## Supabase cloud sync (required for multiple devices)

FoodAI signs users in with Supabase Auth. User nutrition data is synchronized through the `public.foodai_user_data` table so the same account can see the same saved information on desktop and mobile.

### One-time database setup

1. Open your Supabase project: https://supabase.com/dashboard/project/ixamlnbwiloljjausfhi
2. Open **SQL Editor** and create a new query.
3. Copy and run the SQL from [`supabase/schema.sql`](supabase/schema.sql).
4. Reload FoodAI and sign in on the device that already contains your saved data. It will upload that device's existing profile, meals, profile analysis and meal-planner selections to the cloud.
5. Sign in with the same account on your other device. The app loads the account's cloud data automatically.

The table uses Supabase Row Level Security. Each authenticated user can read and modify only the row whose `user_id` matches their own Supabase Auth ID. Never disable RLS or expose a service-role key in the browser.

### Data included in cloud sync

- Profile details and nutrition goals
- Saved meals and meal history
- Saved AI profile analysis
- Meal planner selections

Changes are uploaded shortly after saving. When the app regains focus or becomes visible again, it also refreshes from Supabase. The language preference remains local to each device.

**Important:** Existing browser data is not automatically available in Supabase until the database setup above is completed and the user signs in again on the device holding that data. Keep that original browser data until you have confirmed it appears on the other device.
