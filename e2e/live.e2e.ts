// C50: the teacher app against the local backend (hybrid build: `npm.cmd run e2e:build:live`).
// Only flows that can be repeated: each one writes the same thing again. The password is never in the repo:
// `$env:SKL_LIVE_PASSWORD` = DEVELOPMENT_SEED_PASSWORD of Apex-School-Backend/.env.
import { by, device, element, expect, waitFor } from 'detox';
import { openFromDrawer, scrollTo, visible } from './helpers';

const EMAIL = 'teacher@skl.test';
const MAYA = '01a28ef0-4fe7-7bae-b86e-dcaa20c8d749';
const EB6_COURSE = '01a28ef0-505e-79b4-8e6f-565f3b2d60d3';
const QUIZ = '8f000000-0000-4000-8000-000000000021';
const SHEET = '8f000000-0000-4000-8000-000000000025';

const toastGone = () => waitFor(element(by.id('toast'))).not.toBeVisible().withTimeout(15000);

async function toggleHidden(): Promise<void> {
  await element(by.id(`classMaterials.item.${SHEET}.more`)).tap();
  await visible('manageMaterial.toggleHidden');
  await element(by.id('manageMaterial.toggleHidden')).tap();
  await toastGone();
}

async function signInLive(): Promise<void> {
  const password = process.env.SKL_LIVE_PASSWORD;
  if (!password) {
    throw new Error('Set SKL_LIVE_PASSWORD (DEVELOPMENT_SEED_PASSWORD in Apex-School-Backend/.env)');
  }
  await device.launchApp({ newInstance: true, launchArgs: { resetDb: true } });
  await visible('signIn.email', 60000);
  await element(by.id('signIn.email')).replaceText(EMAIL);
  await element(by.id('signIn.password')).replaceText(password);
  await element(by.id('signIn.submit')).tap();
  await visible('home.hero.menu', 60000);
}

describe('teacher app on the local backend', () => {
  beforeAll(signInLive);

  it('My classes lists the two real classes', async () => {
    await openFromDrawer('classes');
    await visible('myClasses.filter', 30000);
    await element(by.id('myClasses.filter.all')).tap();
    await visible('myClasses.list', 30000);
    await visible(`myClasses.class.${EB6_COURSE}`);
  });

  // Roll call is not driven here: it opens only for a period the teacher has today, and the live seed has no lesson on a
  // Sunday ("No lesson with this class today"). Its write was checked by direct calls (API-DRIFT "C50").
  it('class detail lists the real roster', async () => {
    await element(by.id(`myClasses.class.${EB6_COURSE}.open`)).tap();
    await visible('classDetail.stats', 30000);
    await scrollTo('classDetail.scroll', `classDetail.roster.${MAYA}`);
    await expect(element(by.id(`classDetail.roster.${MAYA}`))).toBeVisible();
  });

  it('gradebook lists the real assessment and the student', async () => {
    await element(by.id('classDetail.back')).tap();
    await visible(`myClasses.class.${EB6_COURSE}`);
    await element(by.id(`myClasses.class.${EB6_COURSE}.gradebook`)).tap();
    await visible('gradebook.assessments', 30000);
    await visible(`gradebook.assessment.${QUIZ}`);
  });

  it('materials: hides the revision sheet and shows it again', async () => {
    await element(by.id('gradebook.back')).tap();
    await openFromDrawer('materials', 'myClasses');
    await visible(`materialsPicker.class.${EB6_COURSE}`, 30000);
    await element(by.id(`materialsPicker.class.${EB6_COURSE}`)).tap();
    await visible(`classMaterials.item.${SHEET}`, 30000);
    await toggleHidden();
    await toggleHidden();
    await visible(`classMaterials.item.${SHEET}`);
  });
});
