# Tasakara

Tasakara is a production-ready cross-platform planner built with **React Native (Expo)** and **React Web** from one shared codebase.

It includes:
- Firebase Authentication (login/signup)
- Realtime synchronized tasks and reminders
- Pomodoro timer with session tracking
- AI assistant that converts natural-language commands into structured tasks
- Responsive UI for Android phones, tablets, iPads, and desktop browsers

## Tech Stack

- React Native + Expo SDK 54
- React Native Web (via Expo Web)
- Firebase Auth + Firebase Realtime Database
- React Navigation
- Expo Notifications + Haptics
- Groq + OpenRouter chatbot providers with local free fallback parser (`chrono-node`)

## Key Product Features

- Auth with email/password validation and persistent session handling
- Per-user isolated Firebase data (`users/{uid}/...`)
- Task CRUD with:
  - `title`
  - `date`
  - `time`
  - `priority`
- Reminder scheduling and reminders storage
- Animated pomodoro focus timer with customizable durations
- Pomodoro session history synced in real time
- AI assistant command support:
  - Example: `Add task tomorrow at 3PM`
  - If cloud APIs fail, automatic fallback to local free parser

## Project Structure

```text
src/
  components/
  config/
  context/
  hooks/
  navigation/
  screens/
  services/
  theme/
  types/
  utils/
  __tests__/
database.rules.json
firebase.json
```

## Existing Config and Keys

This project intentionally uses your provided files:
- `firebase auth.txt`
- `ai chatbot api.txt`
- `logo 800x800 px.png`

Usage in the app:
- `src/config/firebase.ts` uses the provided Firebase config.
- `src/config/chatbot.ts` reads chatbot keys from Expo public env vars.
- `assets/logo.png` is used for app UI + splash + Android icon + web favicon.

Create a local `.env` (not committed) from `.env.example`, then copy chatbot keys from `ai chatbot api.txt`.

## Firebase Security Rules

Rules are included in:
- `database.rules.json`

They enforce:
- authenticated access only
- user-level data isolation (`auth.uid === $uid`)
- strict validation for tasks/reminders/pomodoro/settings fields

Deploy rules with Firebase CLI:

```bash
firebase deploy --only database
```

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create env file:

```bash
# PowerShell
Copy-Item .env.example .env

# macOS/Linux
cp .env.example .env
```

3. Fill `.env` with keys from `ai chatbot api.txt`.

4. Start development server:

```bash
npm run start
```

5. Run Android:

```bash
npm run android
```

6. Run Web:

```bash
npm run web
```

## Testing

Type checking:

```bash
npm run typecheck
```

Unit tests:

```bash
npm test
```

Current coverage focus:
- validation rules
- date/time helpers
- chatbot fallback parser behavior

## Notes

- Chatbot flow tries providers in this order:
  1. Groq
  2. OpenRouter
  3. Local free parser fallback
- This guarantees task parsing remains functional even when cloud APIs fail.
