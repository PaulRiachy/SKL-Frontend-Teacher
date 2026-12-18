// C31: #51 Gradebook from the drawer (class picker → EB9 B), #53 New assessment (the weight must fit what is left,
// then a draft), #54 Assessment detail → #55 a decimal score for Omar, unpublish and publish again (confirm);
// the empty scenario: no classes in the picker.
import { by, element, expect, waitFor } from 'detox';
import en from '@skl/shared/i18n/en.json';
import { DEMO_LOGINS, launch, openFromDrawer, scrollTo, signIn, start, visible } from './helpers';

const OMAR = 'stu-1041';

describe('teacher gradebook', () => {
  it('picker → EB9 B → new draft (weight check) → a score → unpublish and publish', async () => {
    await start();
    await openFromDrawer('gradebook');
    await visible('gradebookPicker.class.cc-cls-eb9b-M.open');
    await element(by.id('gradebookPicker.class.cc-cls-eb9b-M.open')).tap();
    await visible('gradebook.hero');
    await expect(element(by.id('gradebook.assessment.asm-99.status'))).toExist();

    await scrollTo('gradebook.scroll', 'gradebook.new', 'down', 250, 100);
    await element(by.id('gradebook.new')).tap();
    await visible('assessmentSheet.name');
    await element(by.id('assessmentSheet.name')).replaceText('Quiz — Pythagoras');
    await element(by.id('assessmentSheet.weight')).replaceText('20');
    await element(by.id('assessmentSheet.submit')).tap();
    await visible('assessmentSheet.weight.error');
    await element(by.id('assessmentSheet.weight')).replaceText('10');
    await element(by.id('assessmentSheet.submit')).tap();
    await waitForText('Quiz — Pythagoras');

    await scrollTo('gradebook.scroll', 'gradebook.assessment.asm-88', 'up');
    await element(by.id('gradebook.assessment.asm-88')).tap();
    await visible('assessment.stats');
    await scrollTo('assessment.scroll', `assessment.score.${OMAR}`, 'down', 250, 100);
    await element(by.id(`assessment.score.${OMAR}`)).tap();
    await visible('scoreSheet.score');
    await element(by.id('scoreSheet.score')).replaceText('17.5');
    await element(by.id('scoreSheet.save')).tap();
    await waitFor(element(by.id(`assessment.score.${OMAR}.pill.value`)))
      .toHaveText('17.5')
      .withTimeout(15000);

    await visible('assessment.unpublish');
    await element(by.id('assessment.unpublish')).tap();
    await visible('assessment.publish');
    await element(by.id('assessment.publish')).tap();
    await waitForText(en.gradebook.detail.publishTitle);
    await element(by.text(en.gradebook.detail.publishConfirm)).tap();
    await visible('assessment.unpublish');
  });

  it('empty scenario: the picker shows its empty state', async () => {
    await launch({ scenario: 'empty' });
    await signIn(DEMO_LOGINS.teacher);
    await visible('home.hero.greeting');
    await openFromDrawer('gradebook');
    await visible('gradebookPicker.empty');
  });
});

async function waitForText(text: string): Promise<void> {
  await waitFor(element(by.text(text)))
    .toBeVisible()
    .withTimeout(15000);
}
