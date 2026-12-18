// C38: the `empty` scenario on every Teacher section whose own flow has no empty case: every list comes back empty and the
// screen says so. Conduct and School news have theirs in conduct-announcements-states.
import { by, element, waitFor } from 'detox';
import { openFromDrawer, start } from './helpers';

const toastGone = () => waitFor(element(by.id('toast'))).not.toBeVisible().withTimeout(10000);

async function walk(steps: readonly (readonly [key: string, screen: string, id: string])[]) {
  await start({ scenario: 'empty' });
  await toastGone();
  let from = 'home';
  for (const [key, screen, id] of steps) {
    await openFromDrawer(key, from);
    await waitFor(element(by.id(id))).toExist().withTimeout(15000);
    from = screen;
  }
}

describe('empty scenario', () => {
  it('classes and roll call', async () => {
    await walk([
      ['classes', 'myClasses', 'myClasses.emptyFilter'],
      ['gradebook', 'gradebookPicker', 'gradebookPicker.empty'],
      ['reportCards', 'reportCardsPicker', 'reportCardsPicker.empty'],
    ]);
  });

  it('teaching', async () => {
    await walk([
      ['homeworkReview', 'homeworkPicker', 'homeworkPicker.empty'],
      ['agenda', 'agendaPicker', 'agendaPicker.empty'],
      ['materials', 'materialsPicker', 'materialsPicker.empty'],
      ['lessonLog', 'lessonLog', 'lessonLog.empty'],
    ]);
  });

  it('exams, reports and the shared screens', async () => {
    await walk([
      ['exams', 'exams', 'exams.empty'],
      ['examTimetable', 'examtt', 'examtt.empty'],
      ['reports', 'reports', 'reports.empty'],
      ['timetable', 'timetable', 'timetable.empty'],
      ['calendar', 'calendar', 'calendar.empty'],
      ['messages', 'messages', 'messages.empty'],
      ['notifications', 'notifications', 'notifications.empty'],
    ]);
  });
});
