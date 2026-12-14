# Hydro – Android Water Tracker

An offline-first hydration tracker built with Capacitor 7.

## Default configuration
- Daily target: 2,500 ml
- Quick-add buttons: 100 / 200 / 250 / 500 ml, plus custom quantity
- Reminder interval: every 90 minutes
- Reminder window: 09:00–23:00
- Native Android local notifications
- Local persistence with Capacitor Preferences
- 7-day intake overview

## Build an APK without Android Studio (recommended)

This repository includes a GitHub Actions workflow at `.github/workflows/build-apk.yml`. GitHub's hosted runner installs the build tools and compiles the APK in the cloud.

1. Create a free GitHub account and a new **public** repository named `hydro-android`.
2. Extract this ZIP on your computer.
3. Upload the **contents** of the `hydro-android` folder to the repository (so `package.json`, `www/`, and `.github/` are at the repository root). Commit the files to `main`.
4. Open the repository's **Actions** tab. Select **Build Hydro Android APK** and click **Run workflow** if it has not started automatically after the upload.
5. Wait for the workflow to finish successfully.
6. Open the completed workflow run, scroll to **Artifacts**, and download `Hydro-debug-apk`.
7. Extract the downloaded artifact ZIP. It contains `app-debug.apk`. Transfer it to your Android phone and install it. If Android asks, allow installation from that source.

The APK artifact is retained by GitHub for 14 days. Re-run the workflow whenever you want a fresh build.

## Build locally (optional)

Requirements: Node.js 20+, Android Studio/Android SDK, and a supported JDK.

```bash
npm install
npx cap add android
npx cap sync android
cd android
./gradlew assembleDebug
```

APK output: `android/app/build/outputs/apk/debug/app-debug.apk`.

## Notification behavior and limitations

The app schedules up to 30 days of reminders on-device and refreshes that schedule when the app starts or returns to the foreground. Already-scheduled notifications can arrive while the app is closed. If the app remains closed beyond the pre-scheduled window, reminders pause until it is opened again. Android notification permission must be granted. Battery optimization and manufacturer-specific background restrictions can affect delivery. This starter implementation should be tested on the target phone, including after reboot and time-zone changes.

## Data and privacy

No account, analytics, backend, or network connection is needed for normal tracking and reminders. Intake history and preferences stay in local app storage. Uninstalling the app removes its local data.
