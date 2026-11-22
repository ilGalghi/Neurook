#!/usr/bin/env node
/**
 * Opens the Android project in Android Studio.
 * Capacitor's default Linux path points to a fixed snap revision, which breaks
 * after every snap update: find the installation instead (env var first).
 */
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';

const candidates = [
    process.env.CAPACITOR_ANDROID_STUDIO_PATH,
    '/snap/bin/android-studio',                       // snap (stable launcher)
    '/snap/android-studio/current/bin/studio.sh',
    `${homedir()}/android-studio/bin/studio.sh`,     // tarball in home
    '/opt/android-studio/bin/studio.sh',
    '/usr/local/android-studio/bin/studio.sh',
    `${homedir()}/.local/share/JetBrains/Toolbox/scripts/studio`, // JetBrains Toolbox
].filter(Boolean);

const studio = process.platform === 'linux' ? candidates.find(p => existsSync(p)) : undefined;
if (process.platform === 'linux' && !studio) {
    console.warn('Android Studio not found; set CAPACITOR_ANDROID_STUDIO_PATH to its studio.sh');
}

const result = spawnSync('npx', ['cap', 'open', 'android'], {
    stdio: 'inherit',
    env: studio ? { ...process.env, CAPACITOR_ANDROID_STUDIO_PATH: studio } : process.env,
});
process.exit(result.status ?? 1);
