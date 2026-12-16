#!/usr/bin/env node
// npm run check:peers (ARCHITECTURE §2)
// Shared has no node_modules: its package.json lists the peerDependencies every app must install.
// This checks that the versions installed in this app satisfy them.
const fs = require('fs');
const path = require('path');
const semver = require('semver');
const sharedRoot = require('../shared-path');

const appRoot = path.resolve(__dirname, '..');
const sharedPkgPath = path.join(sharedRoot, 'package.json');

if (!fs.existsSync(sharedPkgPath)) {
  console.error(`check-peers: ${sharedPkgPath} not found (is the shared submodule initialised?)`);
  process.exit(1);
}

const peers = JSON.parse(fs.readFileSync(sharedPkgPath, 'utf8')).peerDependencies || {};
const problems = [];

for (const [name, range] of Object.entries(peers)) {
  const pkgJson = path.join(appRoot, 'node_modules', ...name.split('/'), 'package.json');
  if (!fs.existsSync(pkgJson)) {
    problems.push(`  ✗ ${name}: not installed (needs ${range})`);
    continue;
  }
  const installed = JSON.parse(fs.readFileSync(pkgJson, 'utf8')).version;
  if (!semver.satisfies(installed, range, { includePrerelease: true })) {
    problems.push(`  ✗ ${name}: ${installed} installed, shared needs ${range}`);
  }
}

const total = Object.keys(peers).length;
if (problems.length) {
  console.error(`check-peers: ${problems.length} of ${total} peers do not match\n${problems.join('\n')}`);
  process.exit(1);
}
console.log(`check-peers: all ${total} shared peers satisfied (${path.relative(appRoot, sharedRoot) || '.'})`);
