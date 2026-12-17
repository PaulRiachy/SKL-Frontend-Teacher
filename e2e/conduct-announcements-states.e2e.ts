// C36 states: the `empty` scenario on Conduct notes and School news (both tabs), and the `errors` scenario (every GET
// answers 500): Conduct notes shows its ErrorState with Try again, School news keeps its tabs and shows the error in the list.
import { by, element, waitFor } from 'detox';
import { launch, openFromDrawer, start, visible } from './helpers';

/** Two retries with backoff come before the error. */
const ERROR_TIMEOUT = 30000;
const toastGone = () => waitFor(element(by.id('toast'))).not.toBeVisible().withTimeout(10000);

describe('teacher conduct and announcements: states', () => {
  // The Arabic case switches the stored language and layout direction: put them back for the next spec.
  afterAll(async () => {
    await launch({ language: 'en' });
  });

  it('empty scenario: conduct notes and both news tabs', async () => {
    await start({ scenario: 'empty' });
    await toastGone();
    await openFromDrawer('conduct');
    await waitFor(element(by.id('conduct.empty'))).toExist().withTimeout(15000);
    await openFromDrawer('news', 'conduct');
    await waitFor(element(by.id('news.empty'))).toExist().withTimeout(15000);
    await element(by.id('news.tabs.mine')).tap();
    await waitFor(element(by.text('Nothing sent yet'))).toBeVisible().withTimeout(15000);
    await visible('news.tabs');
  });

  it('errors scenario: conduct error with retry; news keeps its tabs', async () => {
    await start();
    await launch({ scenario: 'errors', resetDb: false });
    await visible('home.hero.menu', 60000);
    await openFromDrawer('conduct');
    await visible('conduct.error', ERROR_TIMEOUT);
    await visible('conduct.error.retry');
    await openFromDrawer('news', 'conduct');
    await visible('news.error', ERROR_TIMEOUT);
    await visible('news.tabs');
    await element(by.id('news.tabs.mine')).tap();
    await visible('news.error', ERROR_TIMEOUT);
    await element(by.id('news.tabs.all')).tap();
    await visible('news.error', ERROR_TIMEOUT);
  });

  it('Arabic (RTL): the conduct and news screens use the Arabic strings', async () => {
    await start({ language: 'ar' });
    await openFromDrawer('conduct');
    await waitFor(element(by.text('ملاحظات السلوك')).atIndex(0)).toExist().withTimeout(15000);
    await visible('conduct.new');
    await openFromDrawer('news', 'conduct');
    await visible('news.tabs');
    await waitFor(element(by.text('أرسلتُها'))).toExist().withTimeout(15000);
    await element(by.id('news.new')).tap();
    await waitFor(element(by.text('إعلان جديد')).atIndex(0)).toExist().withTimeout(15000);
  });
});
