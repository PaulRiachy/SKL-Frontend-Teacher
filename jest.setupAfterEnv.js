/* eslint-env jest */
// Runs after the test framework (C09): per-test resets for globals that tests may patch.
const { I18nManager } = require('react-native');

// renderWithProviders({ rtl }) / setRTLForTests patch I18nManager.isRTL: never leak RTL into the next test.
afterEach(() => {
  Object.defineProperty(I18nManager, 'isRTL', { value: false, configurable: true });
});

// React Native's Jest window has `fontScale: 2`, so every test would render the large-text layouts (C22).
// Start at 100%; a large-text test calls `setFontScale(2)` (shared/src/test-utils/fontScale).
beforeEach(() => {
  const { Dimensions } = require('react-native');
  const { window, screen } = { window: Dimensions.get('window'), screen: Dimensions.get('screen') };
  Dimensions.set({ window: { ...window, fontScale: 1 }, screen: { ...screen, fontScale: 1 } });
});
