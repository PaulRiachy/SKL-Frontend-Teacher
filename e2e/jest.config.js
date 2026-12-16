/**
 * Jest config for the Detox flows (C09). Unit tests use ../jest.config.js and ignore this folder.
 * TypeScript goes through the app's babel.config.js (so `@skl/shared/...` resolves as in the app).
 *
 * @type {import('@jest/types').Config.InitialOptions}
 */
module.exports = {
  rootDir: '..',
  testMatch: ['<rootDir>/e2e/**/*.e2e.ts'],
  testTimeout: 180000,
  maxWorkers: 1,
  globalSetup: 'detox/runners/jest/globalSetup',
  globalTeardown: 'detox/runners/jest/globalTeardown',
  reporters: ['detox/runners/jest/reporter'],
  testEnvironment: 'detox/runners/jest/testEnvironment',
  verbose: true,
};
