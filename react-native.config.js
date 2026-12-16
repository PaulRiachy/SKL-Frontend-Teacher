// Fonts live in the shared repo (assets/fonts). `npx react-native-asset` copies them into
// android/app/src/main/assets/fonts (and the iOS project later). Re-run it when fonts change.
const path = require('path');
const sharedRoot = require('./shared-path');

module.exports = {
  assets: [path.join(sharedRoot, 'assets', 'fonts')],
};
