import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.vfxfootball.app',
  appName: 'VFX Football',
  // Bundle the compiled game directly inside the native app (no remote website wrapper).
  webDir: 'dist',
  backgroundColor: '#080b0e',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor',
  },
  android: {
    backgroundColor: '#080b0e',
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    backgroundColor: '#080b0e',
    contentInset: 'never',
  },
};

export default config;
