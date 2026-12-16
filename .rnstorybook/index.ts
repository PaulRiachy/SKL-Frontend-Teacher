// Storybook RN mode (C09). metro.config.js resolves index.js's `./App` to this file when
// STORYBOOK_ENABLED=true (`npm.cmd run storybook`); otherwise nothing here is bundled.
// Keep this import first: it sets up polyfills that must run before any other Storybook package loads.
import { view } from './storybook.requires';
import { createMMKV } from 'react-native-mmkv';

// The last opened story is remembered in its own MMKV store (no AsyncStorage in this stack).
const storage = createMMKV({ id: 'skl.storybook' });

const StorybookUIRoot = view.getStorybookUI({
  storage: {
    getItem: key => storage.getString(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
  },
});

export default StorybookUIRoot;
