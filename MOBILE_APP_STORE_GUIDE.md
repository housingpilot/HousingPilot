# HousingPilot — Mobile App, Google Play Store & Apple App Store Publishing Guide

HousingPilot ships as an installable **Progressive Web App (PWA)** out of the box and includes production **Capacitor** configuration (`capacitor.config.ts`) to compile native **Google Play Store (`.aab`)** and **Apple App Store (`.ipa`)** binaries from the exact same TypeScript/React codebase.

---

## 1. Instant Mobile Installation (PWA — Android, iOS & Desktop)

Your deployed HousingPilot web app includes:
- Web App Manifest generated via `vite-plugin-pwa` (`display: standalone`, `#0A192F` midnight navy theme)
- Real PNG icons in `/public/`: `pwa-192x192.png`, `pwa-512x512.png`, `pwa-maskable-512x512.png`, and `apple-touch-icon.png`
- Workbox service worker for offline shell caching and instant home-screen launch
- Mobile thumb-zone bottom tab bar (`Home`, `Gate`, `Help`, `Pay`, `Hub`)

Users can tap **Install App** directly in the top bar or inside **Mobile App & Stores**.

---

## 2. Publishing to Google Play Store (Android `.aab`)

### Option A: Capacitor Native Android Build (Recommended for Push Notifications & Native Plugins)

1. **Install Capacitor & Android platform:**
   ```bash
   npm install @capacitor/core @capacitor/android @capacitor/push-notifications @capacitor/status-bar @capacitor/splash-screen
   npm install -D @capacitor/cli
   ```
2. **Build the production web bundle & add Android:**
   ```bash
   npm run build
   npx cap add android
   npx cap sync android
   ```
3. **Add Firebase Push Notifications (optional):**
   - Register Android package `com.housingpilot.app` in Firebase Console.
   - Download `google-services.json` and place it at `android/app/google-services.json`.
4. **Open in Android Studio & generate signed App Bundle:**
   ```bash
   npx cap open android
   ```
   - In Android Studio: **Build → Generate Signed Bundle / APK → Android App Bundle (`.aab`)**.
   - Upload the `.aab` file to **Google Play Console** (Internal Testing → Production).

### Option B: Trusted Web Activity (TWA) via Bubblewrap (Fastest Web-to-Play Wrapper)

```bash
npm install -g @bubblewrap/cli
bubblewrap init --manifest=https://YOUR_PRODUCTION_DOMAIN/manifest.webmanifest
bubblewrap build
```
Host the generated SHA-256 certificate fingerprint at `https://YOUR_PRODUCTION_DOMAIN/.well-known/assetlinks.json` so Android launches HousingPilot full-screen without a browser bar.

---

## 3. Publishing to Apple App Store (iOS `.ipa`)

> Requires macOS with **Xcode 15+** and an active **Apple Developer Program** membership ($99/year).

1. **Install Capacitor iOS platform:**
   ```bash
   npm install @capacitor/ios
   npm run build
   npx cap add ios
   npx cap sync ios
   ```
2. **Add Firebase Push Notifications (optional):**
   - Register iOS bundle ID `com.housingpilot.app` in Firebase Console.
   - Download `GoogleService-Info.plist` and add it to `ios/App/App/` in Xcode.
   - Upload your Apple Push Notification (APNs) `.p8` key to Firebase Console → Cloud Messaging.
3. **Open in Xcode, configure signing, and archive:**
   ```bash
   npx cap open ios
   ```
   - Select your Apple Developer Team under **Signing & Capabilities**.
   - Enable **Push Notifications** and **Background Modes → Remote notifications** if using FCM.
   - Choose **Product → Archive** → **Distribute App → App Store Connect** (TestFlight & App Store Review).

---

## 4. App Store Review Checklist

- **Bundle / Package ID**: `com.housingpilot.app` (editable in `capacitor.config.ts`).
- **Privacy Policy & Support URL**: Required by both Play Console and App Store Connect.
- **Reviewer Test Account**: Provide a dedicated non-production resident/guard test login in App Store Connect & Play Console App Access instructions.
- **In-App Account Deletion**: Required by Apple App Store Guideline 5.1.1(v) and Google Play Data Safety rules if public sign-up is enabled.
