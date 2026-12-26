import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Nested Flow',
  slug: 'nested-flow',
  scheme: 'nestedflow',
  version: '1.2.1',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'automatic',
  ios: { bundleIdentifier: 'dev.workers.skrally.nestedflow', supportsTablet: true },
  android: {
    package: 'dev.workers.skrally.nestedflow',
    versionCode: 5,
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
