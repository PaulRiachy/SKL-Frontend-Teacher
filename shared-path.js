// Resolves the root of @skl/shared (ARCHITECTURE §2, ADR-002).
// Local link mode: the sibling canonical clone ../SKL-Frontend-Shared, so shared edits show up live.
// Fresh clone / CI: the pinned ./shared submodule.
const fs = require('fs');
const path = require('path');

const sibling = path.resolve(__dirname, '../SKL-Frontend-Shared');
const submodule = path.resolve(__dirname, 'shared');

// Exports a plain path string. Link mode = the result lies outside the app folder.
module.exports = fs.existsSync(path.join(sibling, 'src')) ? sibling : submodule;
