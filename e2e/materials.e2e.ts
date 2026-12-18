// C35: #27 Class materials from the drawer (class picker → EB9 B), #67 Post a material (a link: title and URL checked,
// then listed), #69 Seen by students, #68 Manage (hide, then delete); the empty scenario.
import { by, element, waitFor } from 'detox';
import { DEMO_LOGINS, launch, openFromDrawer, scrollTo, signIn, start, visible } from './helpers';

const PDF = 'mat-502';
const BOARD = 'mat-501';

describe('teacher materials', () => {
  it('picker → EB9 B → post a link → seen by → hide → delete', async () => {
    await start();
    await openFromDrawer('materials');
    await visible('materialsPicker.class.cc-cls-eb9b-M.open');
    await element(by.id('materialsPicker.class.cc-cls-eb9b-M.open')).tap();
    await visible(`classMaterials.item.${BOARD}`);

    await element(by.id('classMaterials.post')).tap();
    await visible('postMaterial.kind');
    await element(by.id('postMaterial.kind')).tap();
    await visible('postMaterial.kind.option.link');
    await element(by.id('postMaterial.kind.option.link')).tap();
    await visible('postMaterial.submit');
    await element(by.id('postMaterial.submit')).tap();
    await visible('postMaterial.url.error');
    await element(by.id('postMaterial.url')).replaceText('https://www.crdp.org');
    await element(by.id('postMaterial.name')).replaceText('CRDP resources');
    await element(by.id('postMaterial.submit')).tap();
    await waitForText('Posted to EB9 B · students & parents notified ✓');

    await scrollTo('classMaterials.scroll', `classMaterials.item.${BOARD}.seen`, 'down', 250, 100);
    await element(by.id(`classMaterials.item.${BOARD}.seen`)).tap();
    await visible('seenBy.count');
    await element(by.id('seenBy.close')).tap();
    await waitFor(element(by.id('seenBy.count')))
      .not.toBeVisible()
      .withTimeout(10000);

    await scrollTo('classMaterials.scroll', `classMaterials.item.${PDF}.more`, 'down', 250, 100);
    await element(by.id(`classMaterials.item.${PDF}.more`)).tap();
    await visible('manageMaterial.toggleHidden');
    await element(by.id('manageMaterial.toggleHidden')).tap();
    await visible(`classMaterials.item.${PDF}.hidden`);

    await element(by.id(`classMaterials.item.${PDF}.more`)).tap();
    await visible('manageMaterial.delete');
    await element(by.id('manageMaterial.delete')).tap();
    await visible('manageMaterial.confirmDelete');
    await element(by.id('manageMaterial.confirmDelete')).tap();
    await waitFor(element(by.id(`classMaterials.item.${PDF}`)))
      .not.toExist()
      .withTimeout(15000);
  });

  it('post sheet: a dropdown opened inside the sheet picks a value and closes again', async () => {
    await start();
    await openFromDrawer('materials');
    await visible('materialsPicker.class.cc-cls-eb9b-M.open');
    await element(by.id('materialsPicker.class.cc-cls-eb9b-M.open')).tap();
    await visible('classMaterials.post');
    await element(by.id('classMaterials.post')).tap();
    await visible('postMaterial.period');
    await element(by.id('postMaterial.period')).tap();
    await visible('postMaterial.period.option.3');
    await element(by.id('postMaterial.period.option.3')).tap();
    await waitFor(element(by.id('postMaterial.period.value')))
      .toHaveText('Period 3')
      .withTimeout(10000);
    await visible('postMaterial.submit');
  });

  it('empty scenario: the picker shows its empty state', async () => {
    await launch({ scenario: 'empty' });
    await signIn(DEMO_LOGINS.teacher);
    await visible('home.hero.greeting');
    await openFromDrawer('materials');
    await visible('materialsPicker.empty');
  });
});

async function waitForText(text: string): Promise<void> {
  await waitFor(element(by.text(text)))
    .toBeVisible()
    .withTimeout(15000);
}
