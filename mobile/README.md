# FoodAI UAE — mobile app

Expo / React Native companion for the existing FoodAI website. The website at the repository root is intentionally untouched.

## Run locally

```bash
cd mobile
cp .env.example .env
npm install
npx expo start
```

Set the Supabase URL and publishable key in `.env`. The current FoodAI Supabase project values are documented in the website's configuration; use the same project so accounts can sign in across devices. Never add a Gemini secret or Supabase service-role key to this app.

## Features

- Supabase email/password authentication
- Food photo analysis through the existing Vercel `/api/analyze` endpoint
- Barcode lookup through Open Food Facts
- Daily calories and protein overview
- Meal history and personal nutrition targets
- English / Arabic interface foundations
- Account data sync to the existing `foodai_user_data` table

The Supabase table must be created using `../supabase/schema.sql` before cloud sync can work. AI food analysis requires the existing Vercel `GEMINI_API_KEY` environment variable.

## Build

Use EAS Build after configuring your Expo account:

```bash
npx eas-cli build --platform android
npx eas-cli build --platform ios
```
