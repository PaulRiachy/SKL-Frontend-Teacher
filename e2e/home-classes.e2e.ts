// C29: teacher Home (#04), My classes (#48), Class detail (#49) and the student sheet; the drawer's split inbox
// (Messages, School news, Notifications); the empty scenario.
import { by, element, expect } from 'detox';
import { launch, openFromDrawer, scrollTo, signIn, start, tapChip, visible, DEMO_LOGINS } from './helpers';

describe('teacher home and classes', () => {
  it('Home: KPIs, today’s classes → Class detail → roster → student sheet', async () => {
    await start();
    await visible('home.kpi.classesToday');
    await expect(element(by.id('home.kpi.toGrade'))).toBeVisible();
    // Past the row, so it sits clear of the pinned mini-header when tapped.
    await scrollTo('home.scroll', 'home.today.cls-s1b', 'down', 250, 100);
    await element(by.id('home.today.cls-eb9b')).tap();
    await visible('classDetail.stats');
    await expect(element(by.id('classDetail.title'))).toHaveText('Mathematics EB9 B');
    await scrollTo('classDetail.scroll', 'classDetail.roster.stu-9b03');
    await element(by.id('classDetail.roster.stu-9b03')).tap();
    await visible('classDetail.student.today');
    await element(by.id('classDetail.student.close')).tap();
    await element(by.id('classDetail.back')).tap();
    await visible('myClasses.list');
  });

  it('My classes: grade chip filters, a card opens its class', async () => {
    await start();
    await openFromDrawer('classes');
    await visible('myClasses.class.cc-cls-eb9b-M');
    await expect(element(by.id('myClasses.class.cc-cls-eb9b-M.homeroom'))).toBeVisible();
    await tapChip('myClasses.filter', 'S1');
    await visible('myClasses.class.cc-cls-s1b-M');
    await expect(element(by.id('myClasses.class.cc-cls-eb9b-M'))).not.toExist();
    await element(by.id('myClasses.class.cc-cls-s1b-M.open')).tap();
    await expect(element(by.id('classDetail.title'))).toHaveText('Mathematics S1 B');
  });

  it('the drawer opens Messages, School news and Notifications', async () => {
    await start();
    await openFromDrawer('messages');
    await visible('messages.header');
    await openFromDrawer('news', 'messages');
    await visible('news.header');
    await openFromDrawer('notifications', 'news');
    await visible('notifications.header');
  });

  it('empty scenario: nothing today, My classes shows its empty state', async () => {
    await launch({ scenario: 'empty' });
    await signIn(DEMO_LOGINS.teacher);
    await visible('home.hero.greeting');
    await scrollTo('home.scroll', 'home.today.none');
    await openFromDrawer('classes');
    await visible('myClasses.emptyFilter');
  });
});
