# DailyDone Together

A shared household task list for Pogi and Ganda with individual and shared tasks, daily progress, collectibles, Together Points and real-life reward redemptions.

## Preview

Serve the repository root over localhost, for example with `python -m http.server 8000`. Select Pogi (PIN `1234`) or Ganda (PIN `5678`). Preview tasks and rewards remain in the browser. Keep an export of any preview data you want to retain. Cloud mode uses separate, authenticated household data.

The root app includes the usual dashboard and five appearance styles, a focus display, quick task presets, notes, and original profile emblems. Appearance, display names, notes and the optional four-digit profile lock are device preferences. Cloud sign-in uses each person's Supabase account.

## Cloud setup and testing

See [deployment and validation](docs/cloud-deployment.md). The original `DailyDone-v1.5/` folder is a historical copy. Use the repository root to build the current app.
