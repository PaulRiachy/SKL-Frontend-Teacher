// C32: #56 Report-card checklist from the drawer (class picker → EB9 B), #57 Bulletin editor: Omar's saved comment,
// then Lina (draft): validation toast, both comments + conduct + effort, confirm, back on the checklist as
// "Submitted"; the empty scenario: no classes in the picker.
import { by, element, expect, waitFor } from 'detox';
import en from '@skl/shared/i18n/en.json';
import { DEMO_LOGINS, launch, openFromDrawer, scrollTo, signIn, start, visible } from './helpers';

const OMAR = 'stu-1041';
const LINA = 'stu-9b03';
const t = en.reportCardsTeacher;

describe('teacher report cards', () => {
  it('picker → EB9 B → Omar (saved) → Lina: validate, fill, submit', async () => {
    await start();
    await openFromDrawer('reportCards');
    await visible('reportCardsPicker.class.cc-cls-eb9b-M.open');
    await element(by.id('reportCardsPicker.class.cc-cls-eb9b-M.open')).tap();
    await visible('reportCards.summary');
    await expect(element(by.id('reportCards.approved'))).toHaveText('3/28 approved');

    await scrollTo('reportCards.scroll', `reportCards.student.${OMAR}`, 'down');
    await element(by.id(`reportCards.student.${OMAR}`)).tap();
    await visible('bulletin.student');
    await scrollTo('bulletin.scroll', 'bulletin.save', 'down', 300, 100);
    await element(by.id('bulletin.save')).tap();
    await waitForText(t.editor.savedToast);
    await element(by.id('bulletin.back')).tap();

    // Back keeps the list where it was (near Omar): Lina is above.
    await scrollTo('reportCards.scroll', `reportCards.student.${LINA}`, 'up');
    await element(by.id(`reportCards.student.${LINA}`)).tap();
    await visible('bulletin.student');
    await scrollTo('bulletin.scroll', 'bulletin.submit', 'down', 300, 100);
    await element(by.id('bulletin.submit')).tap();
    await waitForText(t.editor.needBoth);

    await scrollTo('bulletin.scroll', 'bulletin.subjectComment', 'up', 300);
    await element(by.id('bulletin.subjectComment')).replaceText('Good progress this term.');
    await scrollTo('bulletin.scroll', 'bulletin.homeroomComment', 'down', 300);
    await element(by.id('bulletin.homeroomComment')).replaceText('Keep it up.');
    await scrollTo('bulletin.scroll', 'bulletin.conduct', 'down', 300);
    await element(by.id('bulletin.conduct')).tap();
    await visible('bulletin.conduct.option.good');
    await element(by.id('bulletin.conduct.option.good')).tap();
    await element(by.id('bulletin.effort')).tap();
    await visible('bulletin.effort.option.veryGood');
    await element(by.id('bulletin.effort.option.veryGood')).tap();
    await scrollTo('bulletin.scroll', 'bulletin.submit', 'down', 300, 100);
    await element(by.id('bulletin.submit')).tap();
    await waitForText(t.editor.confirmTitle);
    await element(by.text(t.editor.confirmAction)).tap();

    await scrollTo('reportCards.scroll', `reportCards.student.${LINA}`, 'up');
    await waitFor(element(by.text(t.statusSubmitted).withAncestor(by.id(`reportCards.student.${LINA}`))))
      .toBeVisible()
      .withTimeout(15000);
  });

  it('empty scenario: the picker shows its empty state', async () => {
    await launch({ scenario: 'empty' });
    await signIn(DEMO_LOGINS.teacher);
    await visible('home.hero.greeting');
    await openFromDrawer('reportCards');
    await visible('reportCardsPicker.empty');
  });
});

async function waitForText(text: string): Promise<void> {
  await waitFor(element(by.text(text)))
    .toBeVisible()
    .withTimeout(15000);
}
