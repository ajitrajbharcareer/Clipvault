/// <reference types="@capacitor-firebase/authentication" />

import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.ajitrajbhar.clipvault',
  appName: 'ClipVault',
  webDir: 'www/browser',
  bundledWebRuntime: false,
  plugins: {
    FirebaseAuthentication: {
      providers: ['google.com']
    }
  }
};

export default config;
