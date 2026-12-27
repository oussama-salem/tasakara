# Tasakara

Tasakara combines an Expo SDK 54 Android app with a separate React 19 web interface. Both use Firebase Authentication and Realtime Database, an account-specific offline queue and the same task, Gym, cycle and Focus services. There is also a separate device-only mode. The AI assistant is excluded from both interfaces.

## React website

Run `npm ci`, `npm run build:website` and `npm run website`. Open [the local website](http://127.0.0.1:4190/). For development use `npm run web`. See the [web edition notes](docs/release/WEBSITE.md) for sign-in, device-specific preferences, testing and delivery details.

## Android

See the [build instructions](docs/release/BUILD_INSTRUCTIONS.md), [test record](docs/release/TEST_RESULTS.md) and [release report](docs/release/FINAL_REPORT.md). Build with tools/android.ps1 so the generated native project receives the signing configuration and native notification deadline checks. Keep signing material and service account credentials outside this repository.

The Firebase web configuration identifies the project. Authorization depends on Authentication and Realtime Database rules. The candidate database.rules.json was tested locally. Deploying it requires a separate review. See [Firebase's API key guidance](https://firebase.google.com/docs/projects/api-keys).
