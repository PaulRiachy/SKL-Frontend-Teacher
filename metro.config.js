const { getDefaultConfig, mergeConfig } = require('@react-native/metro-config');
const { withStorybook } = require('@storybook/react-native/metro/withStorybook');
const path = require('path');
const sharedRoot = require('./shared-path');

const appModules = path.resolve(__dirname, 'node_modules');

// C09 Storybook mode: `npm.cmd run storybook` sets STORYBOOK_ENABLED=true. Then index.js's `./App`
// resolves to .rnstorybook/index.ts. Resolution is not part of Metro's transform cache, so switching
// modes needs no --reset-cache. When false, withStorybook drops every Storybook module from the bundle.
const storybookEnabled = process.env.STORYBOOK_ENABLED === 'true';
const storybookConfigPath = path.resolve(__dirname, '.rnstorybook');
const entryFile = path.resolve(__dirname, 'index.js');

/**
 * Metro configuration (ARCHITECTURE §2: local link mode).
 * Shared has no node_modules, so every package is resolved from the app: ONE copy of React.
 *
 * @type {import('@react-native/metro-config').MetroConfig}
 */
const config = {
  watchFolders: [sharedRoot],
  resolver: {
    nodeModulesPaths: [appModules],
    extraNodeModules: {
      react: path.join(appModules, 'react'),
      'react-native': path.join(appModules, 'react-native'),
    },
    blockList: [
      /SKL-Frontend-Shared[\\/]node_modules[\\/].*/,
      /[\\/]shared[\\/]node_modules[\\/].*/,
    ],
    resolveRequest: (context, moduleName, platform) => {
      if (storybookEnabled && moduleName === './App' && path.resolve(context.originModulePath) === entryFile) {
        return { type: 'sourceFile', filePath: path.join(storybookConfigPath, 'index.ts') };
      }
      return context.resolveRequest(context, moduleName, platform);
    },
  },
};

module.exports = withStorybook(mergeConfig(getDefaultConfig(__dirname), config), {
  enabled: storybookEnabled,
  configPath: storybookConfigPath,
});
