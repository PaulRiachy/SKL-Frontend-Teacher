#!/usr/bin/env node
// Detox on an attached phone (C09): Detox runs `adb install <apk>` for attached devices and splits that
// command on spaces, so the APKs must sit in a folder with no spaces ("School Project", "Frontend Repos"
// break it). The emulator path pushes the APK first and is not affected. Called by `e2e:build:phone`.
const fs = require('fs');
const path = require('path');
const { stagedApkDir } = require('./detox-paths');

const appRoot = path.resolve(__dirname, '..');
const out = path.join(appRoot, 'android', 'app', 'build', 'outputs', 'apk');
const files = [
  path.join(out, 'debug', 'app-debug.apk'),
  path.join(out, 'androidTest', 'debug', 'app-debug-androidTest.apk'),
];

const dir = stagedApkDir();
if (/\s/.test(dir)) {
  console.error(`detox-stage-apks: ${dir} contains a space; set SKL_DETOX_APK_DIR to a folder without spaces`);
  process.exit(1);
}
fs.mkdirSync(dir, { recursive: true });
for (const f of files) {
  fs.copyFileSync(f, path.join(dir, path.basename(f)));
}
console.log(`detox-stage-apks: copied ${files.length} APKs to ${dir}`);
