// Storybook RN mode (C09): stories come from the shared src (link mode: ../SKL-Frontend-Shared, otherwise
// the ./shared submodule, via shared-path.js) and from this app's src. Metro regenerates
// storybook.requires.ts from this file when it starts in Storybook mode (`npm.cmd run storybook`).
// Loaded as ESM by Storybook, from the app root (Metro / npm scripts run there).
import path from 'path';
import type { StorybookConfig } from '@storybook/react-native';
import sharedRoot from '../shared-path.js';

const configDir = path.resolve(process.cwd(), '.rnstorybook');
const posix = (p: string) => p.split(path.sep).join('/');

const main: StorybookConfig = {
  stories: [
    { directory: posix(path.relative(configDir, path.join(sharedRoot, 'src'))), files: '**/*.stories.tsx', titlePrefix: 'Shared' },
    { directory: '../src', files: '**/*.stories.tsx', titlePrefix: 'Teacher' },
  ],
};

export default main;
