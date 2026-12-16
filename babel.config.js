const path = require('path');
const sharedRoot = require('./shared-path');

module.exports = {
  presets: ['module:@react-native/babel-preset'],
  plugins: [
    [
      'module-resolver',
      {
        // module-resolver's default extensions have no .ts/.tsx: without this, '@skl/shared/...' does not resolve.
        extensions: ['.ts', '.tsx', '.js', '.jsx', '.json'],
        alias: { '@skl/shared': path.join(sharedRoot, 'src') },
      },
    ],
    // MUST stay last (Reanimated 4 / worklets).
    'react-native-worklets/plugin',
  ],
};
