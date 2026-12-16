#!/usr/bin/env node
// Link mode helper (ARCHITECTURE §2). Runs before start / typecheck / lint / test and after npm install.
//
// Files in ../SKL-Frontend-Shared have no node_modules above them, so TypeScript, ESLint, Jest and the
// editor cannot resolve 'react-native' etc. from them (react-native exposes its types only through
// "exports", which tsconfig "paths" ignore). This makes ../SKL-Frontend-Shared/node_modules a
// directory JUNCTION to this app's node_modules (gitignored in shared, no admin rights needed).
// Realpaths stay identical, so there is still ONE React. Metro ignores the junction (blockList) and
// resolves from the app via nodeModulesPaths.
//
// In submodule mode (fresh clone / CI) ./shared already sits under the app's node_modules: nothing to do.
const fs = require('fs');
const path = require('path');
const sharedRoot = require('../shared-path');

const appRoot = path.resolve(__dirname, '..');
const isLinkMode = path.relative(appRoot, sharedRoot).startsWith('..');
const appModules = path.join(appRoot, 'node_modules');
const link = path.join(sharedRoot, 'node_modules');

if (!isLinkMode) {
  process.exit(0);
}
if (!fs.existsSync(appModules)) {
  console.warn('link-shared: run npm install first.');
  process.exit(0);
}

let current = null;
try {
  current = fs.realpathSync(link);
} catch {
  current = null; // missing or dangling
}

if (current && path.resolve(current) === path.resolve(fs.realpathSync(appModules))) {
  process.exit(0);
}

let stat = null;
try {
  stat = fs.lstatSync(link);
} catch {
  stat = null;
}
if (stat) {
  if (!stat.isSymbolicLink()) {
    console.error(`link-shared: ${link} is a real folder. Shared must have no node_modules: delete it.`);
    process.exit(1);
  }
  fs.unlinkSync(link); // only removes the junction itself, never its target
}

fs.symlinkSync(appModules, link, 'junction');
console.log(`link-shared: ${path.relative(process.cwd(), link)} -> ${appModules}`);
