# Android Packaging Guide (Capacitor + PWA)

MindQuest — The Secret Hunt ships as an installable Progressive Web App (PWA) on Android out of the box and includes a Capacitor configuration (`../capacitor.config.ts`) for native Android APK/AAB packaging.

## Option 1: Install Directly on Android via PWA
1. Open the deployed MindQuest URL in Chrome on Android.
2. Tap **Install App** inside MindQuest (or open Chrome's menu and select **Install app** / **Add to Home screen**).
3. Launch MindQuest from your home screen in standalone full-screen mode.

## Option 2: Build a Native Android APK with Capacitor
1. Build the production web bundle:
   ```bash
   npm run build
   ```
2. Install Capacitor dependencies and initialize Android on a machine with Android Studio & JDK 17+:
   ```bash
   npm install @capacitor/core @capacitor/cli @capacitor/android
   npx cap add android
   npx cap sync android
   ```
3. Point `server.url` in `capacitor.config.ts` to your deployed MindQuest HTTPS backend URL so the mobile app communicates with the secure server-authoritative API.
4. Open Android Studio or run Gradle:
   ```bash
   npx cap open android
   # Or build debug APK directly:
   cd android && ./gradlew assembleDebug
   ```
5. Required Android permissions: `android.permission.INTERNET` only (no camera, contacts, or location permissions needed).
