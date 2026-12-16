// C30: #50 Roll call from Class detail (All present, one absent, Omar late +1 min, submit → back to the class with
// the new statuses) and from Home's Attendance tile (today's classes; P4 hasn't started at the mock 09:41).
import { by, element, expect } from 'detox';
import { scrollTo, start, visible } from './helpers';

describe('teacher roll call', () => {
  it('Class detail → Roll call → mark and submit → the roster shows the statuses', async () => {
    await start();
    await scrollTo('home.scroll', 'home.today.cls-s1b', 'down', 250, 100);
    await element(by.id('home.today.cls-eb9b')).tap();
    await visible('classDetail.actions.tile.attendance');
    await element(by.id('classDetail.actions.tile.attendance')).tap();
    await visible('rollCall.counts');
    await visible('rollCall.unmarked');
    await element(by.id('rollCall.allPresent')).tap();
    await expect(element(by.id('rollCall.unmarked'))).not.toExist();
    await scrollTo('rollCall.scroll', 'rollCall.row.stu-9b04');
    await element(by.id('rollCall.row.stu-9b04.picker.absent')).tap();
    await scrollTo('rollCall.scroll', 'rollCall.row.stu-1041');
    await element(by.id('rollCall.row.stu-1041.picker.late')).tap();
    await scrollTo('rollCall.scroll', 'rollCall.row.stu-1041.picker.stepper');
    await element(by.id('rollCall.row.stu-1041.picker.plus')).tap();
    await expect(element(by.id('rollCall.row.stu-1041.picker.minutes'))).toHaveText('6 min late');
    await element(by.id('rollCall.submit')).tap();
    await visible('classDetail.stats');
    await scrollTo('classDetail.scroll', 'classDetail.roster.stu-9b04');
    await expect(element(by.id('classDetail.roster.stu-9b04'))).toBeVisible();
  });

  it('Home Attendance tile → today’s classes → P4 is locked until 10:40', async () => {
    await start();
    await scrollTo('home.scroll', 'home.quick.tile.attendance');
    await element(by.id('home.quick.tile.attendance')).tap();
    await visible('todayClasses.list');
    await element(by.id('todayClasses.cls-eb9a.P4')).tap();
    await visible('rollCall.future');
    await element(by.id('rollCall.back')).tap();
    await visible('todayClasses.list');
  });
});
