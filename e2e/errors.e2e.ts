// C38: the `errors` scenario on every Teacher section. Sign in normally, then relaunch on the same session with every GET
// answering 500: the drawer comes from the saved CMS config, each section shows an ErrorState with Try again, and the app
// stays usable. The Exam timetable tabs and the Reports class chips sit in the Screen's `top` slot and stay visible.
// Conduct and School news have theirs in conduct-announcements-states.
import { by, element } from 'detox';
import { launch, openFromDrawer, start, visible } from './helpers';

/** Two retries with backoff come before the error; the emulator can need more than 30 s (C28). */
const ERROR_TIMEOUT = 45000;

async function walk(keys: readonly (readonly [key: string, screen: string])[]) {
  await start();
  await launch({ scenario: 'errors', resetDb: false });
  let from = 'home';
  for (const [key, screen] of keys) {
    await openFromDrawer(key, from);
    await visible(`${screen}.error`, ERROR_TIMEOUT);
    await visible(`${screen}.error.retry`);
    from = screen;
  }
  return from;
}

describe('errors scenario', () => {
  it('Home keeps its hero and offers a retry', async () => {
    await start();
    await launch({ scenario: 'errors', resetDb: false });
    await visible('home.hero.menu', 60000);
    await visible('home.error', ERROR_TIMEOUT);
    await element(by.id('home.error.retry')).tap();
    await visible('home.error', ERROR_TIMEOUT);
  });

  it('classes and roll call', async () => {
    await walk([
      ['classes', 'myClasses'],
      ['gradebook', 'gradebookPicker'],
      ['reportCards', 'reportCardsPicker'],
    ]);
  });

  it('teaching', async () => {
    await walk([
      ['homeworkReview', 'homeworkPicker'],
      ['agenda', 'agendaPicker'],
      ['materials', 'materialsPicker'],
      ['lessonLog', 'lessonLog'],
    ]);
  });

  it('exams and reports keep their tabs and chips', async () => {
    await walk([['exams', 'exams']]);
    await openFromDrawer('examTimetable', 'exams');
    await visible('examtt.error', ERROR_TIMEOUT);
    await visible('examtt.tabs');
    await element(by.id('examtt.tabs.mine')).tap();
    await visible('examtt.error', ERROR_TIMEOUT);
    await visible('examtt.tabs');
    await openFromDrawer('reports', 'examtt');
    await visible('reports.error', ERROR_TIMEOUT);
    await visible('reports.classes');
  });

  it('shared screens and help', async () => {
    const last = await walk([
      ['timetable', 'timetable'],
      ['calendar', 'calendar'],
      ['messages', 'messages'],
      ['notifications', 'notifications'],
      ['help', 'help'],
    ]);
    // Settings lives on the device: only the notification switches fail.
    await openFromDrawer('settings', last);
    await visible('settings.notifyError', ERROR_TIMEOUT);
  });
});
