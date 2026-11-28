import type { CapacitorConfig } from '@capacitor/cli';
import { homedir } from 'node:os';

const config: CapacitorConfig = {
  appId: 'com.ilgalghi.neurook',
  appName: 'Neurook',
  webDir: 'dist',
  android: {
    // Release signing for `npx cap build android` (see scripts/android-release.mjs).
    // Upload key only: Play App Signing holds the app signing key. The keystore
    // lives outside the repo; passwords are never stored here.
    buildOptions: {
      keystorePath: process.env.NEUROOK_KEYSTORE ?? `${homedir()}/keystores/neurook-upload.jks`,
      keystoreAlias: 'upload',
      releaseType: 'AAB',
      signingType: 'jarsigner',
    },
  },
};

export default config;
