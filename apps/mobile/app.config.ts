import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Nested Flow',
  slug: 'nested-flow',
  scheme: 'nestedflow',
  version: '1.4.2',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: { bundleIdentifier: 'dev.pages.nestedflow', supportsTablet: true },
  android: {
    // Phones that have a build from before 1.3 only take an update with its old ID: see docs/MOBILE.md.
    package: process.env.APP_ID ?? 'dev.pages.nestedflow',
    versionCode: 14,
    allowBackup: false,
    // The template asks for these; the app uses none of them.
    blockedPermissions: [
      'android.permission.SYSTEM_ALERT_WINDOW',
      'android.permission.READ_EXTERNAL_STORAGE',
      'android.permission.WRITE_EXTERNAL_STORAGE',
      'android.permission.VIBRATE',
    ],
    adaptiveIcon: { foregroundImage: './assets/adaptive.png', backgroundColor: '#1045D9' },
  },
  plugins: [
    'expo-secure-store',
    [
      'expo-image-picker',
      {
        cameraPermission: 'To read the total, day and shop off a bill you photograph.',
        photosPermission: 'To read the total, day and shop off a photo of a bill.',
        microphonePermission: false,
      },
    ],
    [
      'expo-splash-screen',
      { image: './assets/adaptive.png', backgroundColor: '#1045D9', imageWidth: 220 },
    ],
  ],
};

export default config;
