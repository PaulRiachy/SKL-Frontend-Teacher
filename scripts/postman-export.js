// `npm run postman:export`: runs SKL-Frontend-Shared/scripts/postman-export.ts with tsx (API-LAYER §7).
// The shared root comes from shared-path.js (sibling clone in link mode, else the ./shared submodule).
const { spawnSync } = require('child_process');
const path = require('path');
const sharedRoot = require('../shared-path');

const tsx = path.join(__dirname, '..', 'node_modules', 'tsx', 'dist', 'cli.mjs');
const script = path.join(sharedRoot, 'scripts', 'postman-export.ts');
const res = spawnSync(process.execPath, [tsx, script], { stdio: 'inherit' });
process.exit(res.status ?? 1);
