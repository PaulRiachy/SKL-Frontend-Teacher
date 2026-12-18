// C34: #62 Class agenda from the drawer (class picker → EB9 B, today's periods, the previous week's unsigned day),
// #64 Signature detail, #65 Lesson log with its missing banner and #66 Log lesson (required fields, then saved).
import { by, element, waitFor } from 'detox';
import { openFromDrawer, scrollTo, start, visible } from './helpers';

const OMAR = 'stu-1041';

describe('teacher agenda and lesson log', () => {
  it('picker → EB9 B → previous week → an unsigned day → signature sheet', async () => {
    await start();
    await openFromDrawer('agenda');
    await visible('agendaPicker.class.cc-cls-eb9b-M.open');
    await element(by.id('agendaPicker.class.cc-cls-eb9b-M.open')).tap();
    await visible('classAgenda.entry.2');
    await element(by.id('classAgenda.week.prev')).tap();
    await visible('classAgenda.week.2026-11-13');
    await element(by.id('classAgenda.week.2026-11-13')).tap();
    await scrollTo(
      'classAgenda.scroll',
      `classAgenda.sig.${OMAR}`,
      'down',
      250,
      100,
    );
    await element(by.id(`classAgenda.sig.${OMAR}`)).tap();
    await visible('signatureSheet.remind');
    await element(by.id('signatureSheet.done')).tap();
  });

  it('lesson log: the missing banner, new entry, both fields required, then saved', async () => {
    await start();
    await openFromDrawer('lessonLog');
    await visible('lessonLog.missing');
    await element(by.id('lessonLog.new')).tap();
    await visible('logLesson.submit');
    await element(by.id('logLesson.submit')).tap();
    await visible('logLesson.chapter.error');
    await element(by.id('logLesson.chapter')).replaceText('Ch.5 Vectors');
    await element(by.id('logLesson.covered')).replaceText(
      'Definitions and examples.',
    );
    await element(by.id('logLesson.submit')).tap();
    await waitFor(element(by.text('Lesson logged ✓')))
      .toBeVisible()
      .withTimeout(15000);
  });
});
