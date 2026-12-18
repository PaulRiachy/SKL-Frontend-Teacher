/**
 * @format
 */

import { AppRegistry } from 'react-native';
import { applyDirectionOnBoot, apiMode, applyLaunchArgs, initI18n, installMocks, registerPushBackground } from '@skl/shared/index';
import App from './App';
import { name as appName } from './app.json';
import { APP_ROLE } from './src/config';

// C09: Detox launch args (mockScenario, resetDb, language) first: they set the language override
// and wipe the session before anything reads them. Ignored in live builds.
applyLaunchArgs(APP_ROLE);

// C05: language before the first render (MMKV override → device → en), then fix the layout
// direction (restarts once if it does not match the language).
initI18n();
applyDirectionOnBoot();

// C07: the in-process mock backend answers every endpoint that isn't live (API-LAYER §3–4).
if (apiMode() !== 'live') {
  installMocks();
}

// C39: pushes and notification taps while the app is in the background or closed.
registerPushBackground(APP_ROLE);

AppRegistry.registerComponent(appName, () => App);
