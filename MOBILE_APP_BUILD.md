# VFX Football — Native App Build Guide (Capacitor)

This project is configured with **Capacitor** (`capacitor.config.ts`) to bundle all compiled game files (`dist/`) **directly inside the native app** (`webDir: 'dist'`). It is **not** a remote website-loading wrapper — offline matches, Career Mode, Training, Custom Kits, and all 18 3D stadiums run locally inside the installed app with no internet required.

## Option 1: Build an Android `.apk` Automatically on GitHub (No PC Required)

1. Push/sync this project to your **GitHub** repository using the GitHub button in AI Studio.
2. Open your repository on GitHub and go to the **Actions** tab.
3. Click **Build Android APK (Capacitor)** (it runs automatically on push to `main`, or click **Run workflow** manually).
4. *(Optional, for online multiplayer / AI Coach / Admin)*: Paste your published backend URL into `api_base_url` when running the workflow (or set a repository variable named `VITE_API_BASE_URL` under **Settings → Secrets and variables → Actions → Variables**).
5. When the workflow finishes with a green check, download **VFX-Football-APK** from the **Artifacts** section, unzip it on your Android phone, and install `app-debug.apk`.

## Option 2: Build Locally with Android Studio / Xcode

```bash
npm install
npm install @capacitor/android   # and/or @capacitor/ios on macOS
npm run build
npx cap add android              # once
npx cap sync
npx cap open android             # builds APK/AAB in Android Studio
```

To connect the native APK to your hosted multiplayer/AI server, build with:

```bash
VITE_API_BASE_URL=https://YOUR-PUBLISHED-APP-URL npm run build && npx cap sync
```

## Notes

- **App ID**: `com.vfxfootball.app`
- **App Name**: `VFX Football`
- **Orientation**: Locked to landscape (`sensorLandscape`) in the GitHub APK workflow.
- **Launcher Icon**: Generated automatically from `public/pwa-512x512.png` and `public/pwa-maskable-512x512.png`.
