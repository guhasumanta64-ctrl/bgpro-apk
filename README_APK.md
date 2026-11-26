# BGpro Accounting Software — Android APK Build Guide

This package bundles `BGproApp.jsx` with **Capacitor** and **Vite** so you can compile a native Android `.apk` (or `.aab` for Google Play).

## Step-by-Step Instructions to Generate `app-debug.apk` or Signed `.apk`

1. **Install Node.js (LTS)** and **Android Studio** (with Android SDK & Gradle installed).
2. **Extract this ZIP** and open a terminal inside the extracted folder.
3. **Install dependencies:**
   ```bash
   npm install
   ```
4. **Build the web bundle (`dist/`):**
   ```bash
   npm run build
   ```
5. **Initialize & add Android platform:**
   ```bash
   npx cap init "BGpro Accounting" "com.bgpro.accounting" --web-dir=dist
   npx cap add android
   npx cap sync android
   ```
6. **Build the `.apk` file:**
   - **Via Android Studio:** Run `npx cap open android`, wait for Gradle sync, then choose **Build → Build Bundle(s) / APK(s) → Build APK(s)**. Your APK will be created at:
     `android/app/build/outputs/apk/debug/app-debug.apk`
   - **Via Command Line (inside `android/`):**
     - Debug APK: `./gradlew assembleDebug` (or `gradlew.bat assembleDebug` on Windows)
     - Release APK: `./gradlew assembleRelease`
