#!/usr/bin/env node
// npm run shared:sync (ARCHITECTURE §2, ADR-002)
// 1. checks that the canonical clone ../SKL-Frontend-Shared is clean and pushed,
// 2. moves the ./shared submodule to origin's latest commit,
// 3. stages the pointer bump (you commit it yourself).
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const appRoot = path.resolve(__dirname, '..');
const canonical = path.resolve(appRoot, '../SKL-Frontend-Shared');

function git(cwd, ...args) {
  return execFileSync('git', ['-C', cwd, ...args], { encoding: 'utf8' }).trim();
}

function fail(msg) {
  console.error(`shared:sync: ${msg}`);
  process.exit(1);
}

if (fs.existsSync(path.join(canonical, '.git'))) {
  const dirty = git(canonical, 'status', '--porcelain');
  if (dirty) {
    fail(`../SKL-Frontend-Shared has uncommitted changes. Commit and push them first:\n${dirty}`);
  }
  git(canonical, 'fetch', '--quiet');
  const unpushed = git(canonical, 'rev-list', '--count', '@{u}..HEAD');
  if (unpushed !== '0') {
    fail(`../SKL-Frontend-Shared has ${unpushed} unpushed commit(s). Push them first.`);
  }
} else {
  console.warn('shared:sync: no canonical clone next to the app; syncing the submodule from origin only.');
}

const before = git(appRoot, 'rev-parse', 'HEAD:shared');
execFileSync('git', ['-C', appRoot, 'submodule', 'update', '--init', '--remote', 'shared'], {
  stdio: 'inherit',
});
const after = git(path.join(appRoot, 'shared'), 'rev-parse', 'HEAD');
git(appRoot, 'add', 'shared');

if (before === after) {
  console.log(`shared:sync: already up to date (${after.slice(0, 7)}).`);
} else {
  console.log(
    `shared:sync: shared ${before.slice(0, 7)} -> ${after.slice(0, 7)} staged. ` +
      `Commit it, e.g. "chore: bump shared to ${after.slice(0, 7)}".`,
  );
}
