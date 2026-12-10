# FoodAI UAE — mobile app

Expo SDK 58 / React Native companion for the FoodAI web app. The native app follows the website's purple visual identity and brings its main nutrition workflows to iOS and Android. The website at the repository root is intentionally untouched.

## Requirements

- Node.js 22.13 or newer
- npm
- An Expo account for cloud builds

## Run locally

```bash
cd mobile
cp .env.example .env
npm install
npx expo install --fix
npx expo-doctor
npx expo start
```

Set the Supabase URL and publishable key in `.env`. Use the same Supabase project as the website so accounts can sign in across devices. Never add a Gemini secret or Supabase service-role key to this app.

## Mobile feature set

- Supabase email/password authentication and account data sync
- Nutrition dashboard with calorie, protein, carbohydrate, fat and hydration progress
- Daily water tracking
- AI food photo scanner using the existing Vercel `/api/analyze` endpoint
- Nutrition-label photo reader using `/api/analyze-label`
- Live camera barcode scanning, manual barcode lookup and searchable Open Food Facts database
- Editable nutrition estimates and meal logging
- Personal profile with BMI, BMR, estimated daily energy needs, calorie/protein/hydration targets
- AI profile insights using `/api/analyze-profile`
- Meal history and seven-day nutrition report
- AED budget meal planner with selectable recipes and a combined shopping list
- AI recipe makeover using `/api/healthier-recipe` (balanced, lower-calorie, higher-protein, lower-carb, vegetarian and lower-sodium goals)
- Bilingual cookbook with 150 recipe ideas in English and Arabic
- English and Arabic interface with right-to-left text alignment

## Data and backend

The mobile app reuses the existing Vercel API endpoints and Supabase project. AI features require the Vercel `GEMINI_API_KEY` environment variable. The Supabase table must be created using `../supabase/schema.sql` before cloud sync works. Mobile sync reads and preserves the other keys in the user's existing `foodai_user_data.data` JSON object.

Food-photo and recipe nutrition values are estimates. Food database and barcode information come from Open Food Facts. BMI, BMR and energy estimates are general informational calculations, not medical advice.

## Build

Configure your Expo account and EAS Build:

```bash
npx eas-cli build --platform android
npx eas-cli build --platform ios
```

Run `npx expo-doctor` and test on physical Android and iOS devices before distributing. Camera and photo permissions must be accepted on the device.
