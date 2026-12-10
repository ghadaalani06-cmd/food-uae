# FoodAI UAE — mobile app

Expo SDK 58 / React Native companion for the existing FoodAI website. The website at the repository root is intentionally untouched.

## Requirements

- Node.js 22.13 or newer (required by Expo SDK 58)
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

The dependency versions target Expo SDK 58 (React Native 0.88 and React 19.3). Run the install-fix and doctor checks after installing, and resolve any reported compatibility issues before building.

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

Use EAS Build after configuring your Expo account. SDK 58 builds require a compatible current Expo build image:

```bash
npx eas-cli build --platform android
npx eas-cli build --platform ios
```
