// C36: #70 Conduct notes from the drawer → #71 New conduct note (a concern for Aya Hassan: the parent-notified default,
// then listed), #10 School news "Sent by me" → #11 New announcement (validation, then published and listed).
import { by, element, expect as detoxExpect, waitFor } from 'detox';
import { openFromDrawer, start, visible } from './helpers';

async function waitForText(text: string) {
  await waitFor(element(by.text(text)))
    .toBeVisible()
    .withTimeout(15000);
}

describe('teacher conduct and announcements', () => {
  it('conduct list → new concern for Aya Hassan (first in the roster, no scrolling in the picker) → listed with student and class', async () => {
    await start();
    await openFromDrawer('conduct');
    await visible('conduct.list');
    await visible('conduct.student.cn-820');
    await element(by.id('conduct.new')).tap();
    await visible('newConduct.submit');
    await element(by.id('newConduct.submit')).tap();
    await visible('newConduct.student.error');
    await element(by.id('newConduct.student')).tap();
    await visible('newConduct.student.option.stu-9b01');
    await element(by.id('newConduct.student.option.stu-9b01')).tap();
    await element(by.id('newConduct.type')).tap();
    await element(by.id('newConduct.type.option.concern')).tap();
    await element(by.id('newConduct.text')).replaceText('Talked through the whole explanation.');
    await element(by.id('newConduct.submit')).tap();
    await waitForText('Note saved · parent notified');
    await waitFor(element(by.text('Talked through the whole explanation.')))
      .toExist()
      .withTimeout(15000);
  });

  it('school news → Sent by me → new announcement (validated) → published and listed', async () => {
    await start();
    await openFromDrawer('news');
    await visible('news.tabs');
    await element(by.id('news.tabs.mine')).tap();
    await visible('news.card.ann-40.scheduled');
    await element(by.id('news.new')).tap();
    await visible('announce.submit');
    await element(by.id('announce.submit')).tap();
    await visible('announce.classesError');
    await element(by.id('announce.title')).replaceText('Quiz moved to Friday');
    await element(by.id('announce.body')).replaceText('The geometry quiz is on Friday, P2.');
    await element(by.id('announce.class.cls-eb9b')).tap();
    await element(by.id('announce.submit')).tap();
    await waitForText('Announcement published · recipients: 56');
    await waitFor(element(by.text('Quiz moved to Friday')))
      .toExist()
      .withTimeout(15000);
    await detoxExpect(element(by.id('news.tabs'))).toExist();
  });
});
