const path = require('path');
const sharedRoot = require('./shared-path');

const isLinkMode = path.relative(__dirname, sharedRoot).startsWith('..');

const sharedSrc = path.join(sharedRoot, 'src');

module.exports = {
  preset: '@react-native/jest-preset',
  // Shared tests run through the app (shared has no node_modules).
  roots: ['<rootDir>', sharedSrc],
  // Code under the sibling clone must still find react / react-native etc. in this app.
  modulePaths: ['<rootDir>/node_modules'],
  moduleNameMapper: {
    '^@skl/shared/(.*)$': `${sharedSrc}/$1`,
    // lucide's package exports give Jest the .mjs build, which it does not transform: use the CJS build.
    '^lucide-react-native/icons/(.*)$': '<rootDir>/node_modules/lucide-react-native/dist/cjs/icons/$1.js',
  },
  // In link mode the ./shared submodule is a stale copy: don't pick up its files twice.
  modulePathIgnorePatterns: isLinkMode ? ['<rootDir>/shared/'] : [],
  setupFiles: ['<rootDir>/jest.setup.js'],
  // C09: per-test resets (I18nManager.isRTL). RNTL v14 matchers load with any import of the library.
  setupFilesAfterEnv: ['<rootDir>/jest.setupAfterEnv.js'],
  // C09: Detox flows run under e2e/jest.config.js; Storybook files are not tests.
  testPathIgnorePatterns: ['/node_modules/', '<rootDir>/e2e/', '<rootDir>/.rnstorybook/'],
  // Reanimated 4 / worklets (C08: drawer, bottom sheet): their resolver picks the web (non-native)
  // builds under Jest, which need no native module.
  resolver: 'react-native-reanimated/jest/resolver',
  // Native libs that ship untranspiled ESM/Flow code.
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?|@react-navigation|react-native-.*|nitro-core|lucide-react-native|@gorhom|@tanstack)/)',
  ],
};
