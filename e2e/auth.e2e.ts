// Auth shell of the teacher app (C29, from the Parent flow): sign in → home → drawer → another screen → log out, plus the role gate and
// the `errors` scenario (auth is exempt, so sign-in still works and the CMS menu shows its retry).
import { by, device, element, expect } from 'detox';
import { DEMO_LOGINS, launch, launchUrl, logout, openDrawer, signIn, start, visible } from './helpers';

describe('auth shell', () => {
  it('signs in, moves through the drawer and logs out', async () => {
    await start();

    await openDrawer('home');
    await element(by.id('drawer.item.timetable')).tap();
    await visible('timetable.header');

    await openDrawer('timetable');
    await logout();
    await expect(element(by.id('signIn.submit'))).toBeVisible();
  });

  it('keeps the session across an app restart', async () => {
    await start();

    await launch({ resetDb: false });
    await visible('home.hero.greeting');
  });

  it('refuses a student account in the teacher app', async () => {
    await launch();
    await signIn(DEMO_LOGINS.student);
    await visible('signIn.error');
    await expect(element(by.id('home.hero.greeting'))).not.toExist();
  });

  it('Arabic: the shell runs in RTL and the drawer opens', async () => {
    // The language arg restarts the app once into RTL (rtl.ts), before the sign-in screen.
    await start({ language: 'ar' });
    await device.takeScreenshot('ar-home');
    // C13: in Arabic the language sheet keeps English and French rows left-to-right.
    await element(by.id('home.hero.language')).tap();
    await visible('home.languageSheet.en');
    await device.takeScreenshot('ar-language');
    await element(by.id('home.languageSheet.close')).tap();
    await openDrawer('home');
    await device.takeScreenshot('ar-drawer');
  });

  it('errors scenario: sign-in works, the menu offers a retry', async () => {
    await launch({ scenario: 'errors' });
    await signIn(DEMO_LOGINS.teacher);
    await visible('home.hero.menu');
    await element(by.id('home.hero.menu')).tap();
    await visible('drawer.retry');
  });

  // ---- C13: #01 validation and errors, #02 forgot / reset ------------------------------------------

  it('checks the fields before sending, then shows the server error', async () => {
    await launch();
    await signIn('not-an-email', '123');
    await visible('signIn.email.error');
    await visible('signIn.password.error');
    await expect(element(by.id('signIn.error'))).not.toExist();

    await signIn(DEMO_LOGINS.locked);
    await visible('signIn.error');
  });

  it('forgot password: the sheet sends the link and confirms', async () => {
    await launch();
    await visible('signIn.email', 60000);
    await element(by.id('signIn.email')).replaceText(DEMO_LOGINS.teacher);
    await element(by.id('signIn.forgot')).tap();
    await visible('forgot.submit');
    await element(by.id('forgot.submit')).tap();
    await visible('forgot.sent');
    await element(by.id('forgot.back')).tap();
    await visible('signIn.submit');
  });

  it('the emailed link opens the reset form; a new password signs in', async () => {
    await launchUrl(`skl-teacher://reset-password?email=${encodeURIComponent(DEMO_LOGINS.teacher)}&token=CfDJ8N-e2e`);
    await visible('reset.password', 60000);
    await element(by.id('reset.password')).replaceText('newpass123');
    await element(by.id('reset.confirm')).replaceText('newpass123');
    await element(by.id('reset.submit')).tap();
    await visible('signIn.submit');
    await signIn(DEMO_LOGINS.teacher, 'newpass123');
    await visible('home.hero.greeting');
  });
});
