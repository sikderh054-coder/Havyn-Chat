import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.havyn.chat',
  appName: 'Havyn Chat',
  webDir: 'dist',
  plugins: {
    SplashScreen: {
      launchShowDuration: 200,
    },
  },
};

export default config;
