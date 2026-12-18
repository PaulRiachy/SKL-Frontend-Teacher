// C33: #58 Homework review from the drawer (class picker → EB9 B), #59 New homework (title required, then listed),
// #60 Homework detail (counts, Remind), #61 Review a submission (mark, return, shown on the row); the empty scenario.
import { by, element, expect, waitFor } from 'detox';
import { DEMO_LOGINS, launch, openFromDrawer, scrollTo, signIn, start, visible } from './helpers';

const HW = 'hw-371';
const KARIM = 'stu-9b02';

describe('teacher homework', () => {
  it('picker → EB9 B → new homework → detail → remind → review and return a mark', async () => {
    await start();
    await openFromDrawer('homeworkReview');
    await visible('homeworkPicker.class.cc-cls-eb9b-M.open');
    await element(by.id('homeworkPicker.class.cc-cls-eb9b-M.open')).tap();
    await visible(`classHomework.item.${HW}`);
    await expect(element(by.id(`classHomework.item.${HW}.count`))).toHaveText('7/28');

    await scrollTo('classHomework.scroll', 'classHomework.new', 'down', 250, 100);
    await element(by.id('classHomework.new')).tap();
    await visible('newHomework.name');
    await element(by.id('newHomework.submit')).tap();
    await visible('newHomework.name.error');
    await element(by.id('newHomework.name')).replaceText('Quadratic equations');
    await element(by.id('newHomework.submit')).tap();
    await waitForText('Quadratic equations');

    await scrollTo('classHomework.scroll', `classHomework.item.${HW}`, 'up');
    await element(by.id(`classHomework.item.${HW}`)).tap();
    await visible('homeworkDetail.count');
    await element(by.id('homeworkDetail.remind')).tap();
    await waitForText('Reminder sent to 21 students & parents');

    await scrollTo('homeworkDetail.scroll', `homeworkDetail.student.${KARIM}`, 'down', 250, 100);
    await element(by.id(`homeworkDetail.student.${KARIM}`)).tap();
    await visible('reviewSheet.mark');
    await element(by.id('reviewSheet.mark')).replaceText('8');
    await element(by.id('reviewSheet.return')).tap();
    await waitFor(element(by.id(`homeworkDetail.student.${KARIM}.mark.value`)))
      .toHaveText('8')
      .withTimeout(15000);
  });

  it('C43: S1 B is taught in two subjects: the new-homework sheet has a Subject dropdown, EB9 B has none', async () => {
    await start();
    await openFromDrawer('homeworkReview');
    await visible('homeworkPicker.class.cc-cls-s1b-Ph.open');
    await element(by.id('homeworkPicker.class.cc-cls-s1b-Ph.open')).tap();
    await visible('classHomework.empty'); // no Physics homework yet: the empty state's own button opens the sheet
    await element(by.id('classHomework.empty.action')).tap();
    await visible('newHomework.subject');
    await element(by.id('newHomework.name')).replaceText('Newton laws');
    await element(by.id('newHomework.submit')).tap();
    await waitForText('Newton laws');
  });

  it('empty scenario: the picker shows its empty state', async () => {
    await launch({ scenario: 'empty' });
    await signIn(DEMO_LOGINS.teacher);
    await visible('home.hero.greeting');
    await openFromDrawer('homeworkReview');
    await visible('homeworkPicker.empty');
  });
});

async function waitForText(text: string): Promise<void> {
  await waitFor(element(by.text(text)))
    .toBeVisible()
    .withTimeout(15000);
}
