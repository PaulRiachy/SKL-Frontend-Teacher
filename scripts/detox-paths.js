// Where e2e:build:phone stages the APKs (see detox-stage-apks.js). Shared by .detoxrc.js and the script.
const os = require('os');
const path = require('path');
const { name } = require('../package.json');

exports.stagedApkDir = () => process.env.SKL_DETOX_APK_DIR || path.join(os.tmpdir(), 'skl-detox', name);
