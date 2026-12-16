#!/usr/bin/env node
// Lints the app and the shared src (ARCHITECTURE §2) with the app's .eslintrc.js.
// ESLint 8 skips files outside its cwd, so the cwd is the common parent of the app and the shared root.
// Usage: npm run lint [-- --fix]
const path = require('path');
const { ESLint } = require('eslint');
const sharedRoot = require('../shared-path');

const appRoot = path.resolve(__dirname, '..');
const fix = process.argv.includes('--fix');

async function main() {
  const eslint = new ESLint({
    cwd: path.dirname(appRoot),
    useEslintrc: false,
    overrideConfigFile: path.join(appRoot, '.eslintrc.js'),
    resolvePluginsRelativeTo: appRoot,
    extensions: ['.js', '.jsx', '.ts', '.tsx'],
    fix,
  });
  const targets = [appRoot, path.join(sharedRoot, 'src')];
  const results = await eslint.lintFiles(targets);
  if (fix) {
    await ESLint.outputFixes(results);
  }
  const formatter = await eslint.loadFormatter('stylish');
  const output = formatter.format(results);
  if (output) {
    console.log(output);
  }
  const errors = results.reduce((n, r) => n + r.errorCount, 0);
  const warnings = results.reduce((n, r) => n + r.warningCount, 0);
  console.log(`lint: ${results.length} files, ${errors} errors, ${warnings} warnings`);
  process.exitCode = errors > 0 ? 1 : 0;
}

main().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
