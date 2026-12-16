// Used for the app AND for the shared src (scripts/lint.js lints both with this file).
const HEX_COLOR = '/^#([0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/';

module.exports = {
  root: true,
  extends: '@react-native',
  // Unanchored on purpose: works both from the app root and from scripts/lint.js (cwd = parent folder).
  ignorePatterns: ['node_modules/', 'shared/', 'android/', 'ios/', 'coverage/', 'vendor/', 'e2e/artifacts/', 'storybook.requires.ts'],
  rules: {
    // CONVENTIONS "Tokens only": no raw hex colours outside theme/.
    'no-restricted-syntax': [
      'error',
      {
        selector: `Literal[value=${HEX_COLOR}]`,
        message: 'Raw hex colour: use a theme token (theme.colors.*).',
      },
      {
        selector: `TemplateElement[value.raw=${HEX_COLOR}]`,
        message: 'Raw hex colour: use a theme token (theme.colors.*).',
      },
    ],
  },
  overrides: [
    {
      files: ['**/theme/**'],
      rules: { 'no-restricted-syntax': 'off' },
    },
    {
      // Mock seed = server data (subject colours, CMS accent, avatar colours), not UI styling (C07).
      files: ['**/mocks/seed/**'],
      rules: { 'no-restricted-syntax': 'off' },
    },
  ],
};
