#!/usr/bin/env node
/**
 * Builds the signed release AAB for the Play Store.
 *
 *   npm run android:release
 *
 * Steps: check versions, `npm run build`, `npx cap sync android`, then
 * `npx cap build android` with the signing options from capacitor.config.ts.
 * The keystore password is read from NEUROOK_KEYSTORE_PASS or asked (hidden,
 * so it doesn't end up in the shell history); it is never written to disk.
 * Gradle needs JDK 21: JAVA_HOME is set to ~/.jdks/jbr-21* when it isn't
 * already set.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { homedir } from 'node:os';
import { join } from 'node:path';

const keystore = process.env.NEUROOK_KEYSTORE ?? join(homedir(), 'keystores', 'neurook-upload.jks');
if (!existsSync(keystore)) {
    console.error(`Keystore not found: ${keystore} (set NEUROOK_KEYSTORE)`);
    process.exit(1);
}

// versionName in android/ must match package.json (android/ is generated, so it is easy to forget).
const pkgVersion = JSON.parse(readFileSync('package.json', 'utf8')).version;
const gradle = readFileSync('android/app/build.gradle', 'utf8');
const versionName = gradle.match(/versionName\s+"([^"]+)"/)?.[1];
const versionCode = gradle.match(/versionCode\s+(\d+)/)?.[1];
if (versionName !== pkgVersion) {
    console.error(`android/app/build.gradle has versionName "${versionName}" but package.json is "${pkgVersion}": update versionName and versionCode first.`);
    process.exit(1);
}
console.log(`Release ${versionName} (versionCode ${versionCode}) — make sure versionCode is higher than the last upload.`);

function askHidden(prompt) {
    return new Promise((resolve) => {
        const { stdin, stdout } = process;
        stdout.write(prompt);
        stdin.setRawMode?.(true);
        stdin.resume();
        stdin.setEncoding('utf8');
        let value = '';
        const onData = (ch) => {
            if (ch === '\r' || ch === '\n' || ch === '\u0004') {
                stdin.setRawMode?.(false);
                stdin.pause();
                stdin.off('data', onData);
                stdout.write('\n');
                resolve(value);
            } else if (ch === '\u0003') {
                stdout.write('\n');
                process.exit(130);
            } else if (ch === '\u007f' || ch === '\b') {
                value = value.slice(0, -1);
            } else {
                value += ch;
            }
        };
        stdin.on('data', onData);
    });
}

const password = process.env.NEUROOK_KEYSTORE_PASS ?? await askHidden('Keystore password: ');

const env = { ...process.env };
if (!env.JAVA_HOME) {
    const jdks = join(homedir(), '.jdks');
    const jbr = existsSync(jdks) && readdirSync(jdks).filter(d => d.startsWith('jbr-21')).sort().pop();
    if (jbr) env.JAVA_HOME = join(jdks, jbr);
    else console.warn('JAVA_HOME not set and no ~/.jdks/jbr-21*: Gradle may fail with a newer JDK.');
}

function run(cmd, args) {
    const result = spawnSync(cmd, args, { stdio: 'inherit', env });
    if (result.status !== 0) process.exit(result.status ?? 1);
}

run('npm', ['run', 'build']);
run('npx', ['cap', 'sync', 'android']);
// PKCS12 keystores use the same password for the store and the key.
// Local binary, not npx: npx logs the full command line, password included.
run(join('node_modules', '.bin', 'cap'), ['build', 'android', '--keystorepass', password, '--keystorealiaspass', password]);

console.log('\nAAB: android/app/build/outputs/bundle/release/app-release-signed.aab');
