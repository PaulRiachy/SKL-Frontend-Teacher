// Detox helpers (C09). Every flow starts from a fresh install state through launch args
// (shared dev/launchArgs.ts): `resetDb` wipes the mock db, the Keychain session and the device prefs.
import { by, device, element, waitFor } from 'detox';
import en from '@skl/shared/i18n/en.json';
import type { MockScenario } from '@skl/shared/utils/env';
import { DEMO_LOGINS } from '@skl/shared/mocks/seed/people';

export { DEMO_LOGINS };

/** Mock latency is 200–600 ms; the first boot from Metro is slower. */
const TIMEOUT = 15000;

export interface LaunchOptions {
  scenario?: MockScenario;
  language?: 'en' | 'ar' | 'fr';
  /** Default true: start signed out on a fresh mock db. */
  resetDb?: boolean;
  /** C16: the attachment picker returns a fixed PDF without the system UI. */
  stubPicker?: boolean;
  /** C17: links (report-card PDF) are recorded instead of leaving the app. */
  stubExternal?: boolean;
  /** C18: "Save offline" records a fake copy without blob-util or the network. */
  stubDownload?: boolean;
  /** C21: the fingerprint/face prompt is skipped and answers this. */
  stubBiometrics?: 'ok' | 'cancel';
}

export async function launch({
  scenario = 'default',
  language,
  resetDb = true,
  stubPicker,
  stubExternal,
  stubDownload,
  stubBiometrics,
}: LaunchOptions = {}): Promise<void> {
  const launchArgs: Record<string, string | boolean> = { mockScenario: scenario, resetDb };
  if (stubPicker) {
    launchArgs.stubPicker = true;
  }
  if (stubExternal) {
    launchArgs.stubExternal = true;
  }
  if (stubDownload) {
    launchArgs.stubDownload = true;
  }
  if (stubBiometrics) {
    launchArgs.stubBiometrics = stubBiometrics;
  }
  if (language) {
    launchArgs.language = language;
  }
  for (let attempt = 1; ; attempt++) {
    try {
      await device.launchApp({ newInstance: true, launchArgs });
      return;
    } catch (e) {
      // A direction change (to or from Arabic) restarts the app at boot (rtl.ts), which Detox sees as a
      // disconnect. The direction is stored by then, so the same launch comes up on a later attempt.
      if (!String(e).includes('disconnected') || attempt >= 3) {
        throw e;
      }
      console.log(`launch: app restarted for its layout direction (attempt ${attempt}), relaunching`);
    }
  }
}

export async function visible(testID: string, timeout = TIMEOUT): Promise<void> {
  await waitFor(element(by.id(testID)))
    .toBeVisible()
    .withTimeout(timeout);
}

/** Shown once Home (C13) is up after sign-in. */
export const HOME_READY = 'home.hero.greeting';

/** Opens the app on a deep link (the reset-password link, C13), from a fresh state. */
export async function launchUrl(url: string): Promise<void> {
  await device.launchApp({ newInstance: true, url, launchArgs: { mockScenario: 'default', resetDb: true } });
}

export async function signIn(email: string, password = 'secret123'): Promise<void> {
  await visible('signIn.email', 60000); // the first launch waits for Metro's bundle
  await element(by.id('signIn.email')).replaceText(email);
  await element(by.id('signIn.password')).replaceText(password);
  await element(by.id('signIn.submit')).tap();
}

/**
 * Opens the drawer from the header menu button of the current drawer screen. Waits until the previous
 * close has finished (a tap during it is lost) and retries the tap once.
 */
export async function openDrawer(routeKey: string): Promise<void> {
  await waitFor(element(by.id('drawer.logout')))
    .not.toBeVisible()
    .withTimeout(TIMEOUT);
  // Home has no ScreenHeader: its menu button sits in the hero (C13).
  const menu = routeKey === 'home' ? 'home.hero.menu' : `${routeKey}.menu`;
  await visible(menu);
  for (let attempt = 0; ; attempt++) {
    await element(by.id(menu)).tap();
    try {
      await visible('drawer.logout', 5000);
      return;
    } catch (e) {
      if (attempt >= 1) {
        throw e;
      }
    }
  }
}

/** Drawer → Log out → confirm in the native alert. */
export async function logout(): Promise<void> {
  // No wait for the "Signed in ✓" toast: opening the drawer puts it away (C22).
  await element(by.id('drawer.logout')).tap();
  // The native alert can take a moment on a phone: wait for it instead of expecting it at once.
  await waitFor(element(by.text(en.drawer.logoutTitle)))
    .toBeVisible()
    .withTimeout(5000);
  // The alert is its own window, so the drawer row with the same label isn't matched.
  await element(by.text(en.drawer.logout)).tap();
  await visible('signIn.email');
}

/** Signs the teacher in on a fresh state and waits for Home. */
export async function start(options: LaunchOptions = {}): Promise<void> {
  await launch(options);
  await signIn(DEMO_LOGINS.teacher);
  await visible(HOME_READY);
}

/** A tap while a list still glides only stops it (Android): wait for the end of the glide. */
const settle = () => new Promise(r => setTimeout(r, 600));

/**
 * Scrolls the list/ScrollView `scrollId` until `id` is visible, then lets it come to rest, so a tap lands.
 * `percent`: how much of it must show (Detox asks for 75 by default; 100 for a row cut by the edge).
 */
export async function scrollTo(
  scrollId: string,
  id: string,
  direction: 'down' | 'up' = 'down',
  step = 250,
  percent = 75,
): Promise<void> {
  // Detox drags from the edge of the list. In a sheet that is its sticky footer, which doesn't scroll: start higher.
  const inSheet = scrollId.endsWith('Sheet');
  const list = waitFor(element(by.id(id)))
    .toBeVisible(percent)
    .whileElement(by.id(scrollId));
  await (inSheet ? list.scroll(step, direction, 0.5, 0.6) : list.scroll(step, direction));
  await settle();
}

/**
 * Taps a chip of a horizontal row, scrolling the row to it first when needed: on small phones and at large text
 * the last chips sit past the edge. `direction: 'left'` for one before the current position.
 */
export async function tapChip(rowId: string, key: string, direction: 'right' | 'left' = 'right'): Promise<void> {
  const chip = element(by.id(`${rowId}.${key}`));
  // From the middle of the row: a swipe that starts at the screen edge opens the drawer.
  await waitFor(chip).toBeVisible(100).whileElement(by.id(rowId)).scroll(120, direction, 0.5, 0.5);
  await settle();
  await chip.tap();
}

/** Drawer → an item (lower rows sit below the fold). `from`: the testID prefix of the screen we are on. */
export async function openFromDrawer(key: string, from = 'home'): Promise<void> {
  await openDrawer(from);
  // Not 100: at the end of the list, rounding can leave a pixel of the last row uncounted.
  await scrollTo('drawer.list', `drawer.item.${key}`, 'down', 200, 95);
  await element(by.id(`drawer.item.${key}`)).tap();
}
