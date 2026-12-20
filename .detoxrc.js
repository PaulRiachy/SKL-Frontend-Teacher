/**
 * Detox (C09). Android only (iOS needs macOS). Debug builds load JS from Metro: run `npm.cmd start` first.
 * The build bakes in `.env.mock` (API_MODE=mock), so every flow runs on the in-process mock backend.
 * Launch args (dev/launchArgs.ts in shared): mockScenario, resetDb, language. See e2e/helpers.ts.
 *
 *   npm.cmd run e2e:build          then  npm.cmd run e2e:android      (emulator SKL_Pixel7_API36)
 *   npm.cmd run e2e:build:phone    then  npm.cmd run e2e:phone        (attached phone, DETOX_ADB_NAME or RRCWA00ENVP)
 *
 * @type {Detox.DetoxConfig}
 */
const gradle = (arch, envFile = '.env.mock') =>
  // '.\gradlew.bat': cmd may not search the current folder (NoDefaultCurrentDirectoryInExePath).
  // ':app:' only: a root assembleAndroidTest also builds every library's own androidTest (keychain's fails).
  `cd android && set ENVFILE=${envFile}&& .\\gradlew.bat :app:assembleDebug :app:assembleAndroidTest ` +
  `-DtestBuildType=debug -PreactNativeArchitectures=${arch}`;

const path = require('path');
const { stagedApkDir } = require('./scripts/detox-paths');

const debugApk = {
  binaryPath: 'android/app/build/outputs/apk/debug/app-debug.apk',
  testBinaryPath: 'android/app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk',
  // Metro on the host, reachable from the device.
  reversePorts: [8081],
};

// Attached phones: Detox's local `adb install` splits the APK path on spaces, so the phone build copies
// the APKs to a folder without spaces (scripts/detox-stage-apks.js). The emulator pushes them first: unaffected.
const stagedApk = {
  ...debugApk,
  binaryPath: path.join(stagedApkDir(), 'app-debug.apk'),
  testBinaryPath: path.join(stagedApkDir(), 'app-debug-androidTest.apk'),
};

module.exports = {
  testRunner: {
    args: { $0: 'jest', config: 'e2e/jest.config.js' },
    jest: { setupTimeout: 240000 },
  },
  apps: {
    'android.debug.emu': { type: 'android.apk', ...debugApk, build: gradle('x86_64') },
    // The x86_64 debug APKs, copied to a path without spaces (adb install on an attached device can't take one).
    'android.debug.emu.staged': {
      type: 'android.apk',
      ...stagedApk,
      build: `${gradle('x86_64')} && cd .. && node scripts/detox-stage-apks.js`,
    },
    // C50: the same APK with `.env.hybrid` (live teacher entries on the local backend). Overwrites the mock APKs.
    'android.debug.emu.hybrid': {
      type: 'android.apk',
      ...stagedApk,
      build: `${gradle('x86_64', '.env.hybrid')} && cd .. && node scripts/detox-stage-apks.js`,
    },
    'android.debug.phone': {
      type: 'android.apk',
      ...stagedApk,
      build: `${gradle('arm64-v8a')} && cd .. && node scripts/detox-stage-apks.js`,
    },
  },
  devices: {
    emulator: { type: 'android.emulator', device: { avdName: 'SKL_Pixel7_API36' } },
    attached: { type: 'android.attached', device: { adbName: process.env.DETOX_ADB_NAME || 'RRCWA00ENVP' } },
    // C28: an emulator that is already running (DETOX_EMU, default emulator-5554). Detox never boots another one.
    runningEmulator: { type: 'android.attached', device: { adbName: process.env.DETOX_EMU || 'emulator-5554' } },
  },
  configurations: {
    'android.emu.debug': { device: 'emulator', app: 'android.debug.emu' },
    'android.att.debug': { device: 'attached', app: 'android.debug.phone' },
    // `npm.cmd run e2e:build`, then `node scripts/detox-stage-apks.js`, then
    // `$env:DETOX_EMU='emulator-5554'; npx.cmd detox test -c android.emu.running`.
    'android.emu.running': { device: 'runningEmulator', app: 'android.debug.emu.staged' },
    'android.emu.running.hybrid': { device: 'runningEmulator', app: 'android.debug.emu.hybrid' },
  },
  behavior: {
    // e2e files import { by, device, element, expect } from 'detox' (no globals: Jest's expect stays intact).
    init: { exposeGlobals: false },
  },
  artifacts: {
    rootDir: 'e2e/artifacts',
    // Failing tests keep a screenshot + log; device.takeScreenshot() calls are always kept.
    plugins: { screenshot: { shouldTakeAutomaticSnapshots: true, keepOnlyFailedTestsArtifacts: true }, log: 'failing' },
  },
};
