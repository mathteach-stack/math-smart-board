/**
 * Optional Capacitor (Android) configuration for «تخته هوشمند ریاضی».
 *
 * This file is a starting point for packaging the built PWA (dist/) as an
 * Android app. Capacitor is NOT installed by default. To build an APK:
 *
 *   npm install @capacitor/core @capacitor/cli @capacitor/android
 *   npx cap add android
 *   npm run build && npx cap sync android
 *   npx cap open android        (or: cd android && ./gradlew assembleDebug)
 *
 * Screen rotation: the web manifest uses orientation "any" and the Android
 * activity keeps the default orientation (unspecified), so the app rotates
 * between portrait and landscape only when the phone's rotation lock allows it.
 * Do not set android:screenOrientation="portrait" in AndroidManifest.xml.
 *
 * The app works fully offline: the service worker and IndexedDB keep the
 * app shell, saved projects, templates, animation presets and library PDFs
 * on the device. No server is required. The optional AI server is only
 * used when the user enables it explicitly.
 */
const config = {
  appId: 'ir.mathteach.smartboard',
  appName: 'تخته هوشمند ریاضی',
  webDir: 'dist',
  bundledWebRuntime: false,
  android: {
    allowMixedContent: false,
    backgroundColor: '#eef2fb',
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
