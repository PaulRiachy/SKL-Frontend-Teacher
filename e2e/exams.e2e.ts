// C37 + C44: #19/#72 the exam timetable tabs, #74 Swap request (colleague + their duty + reason), the Swaps tab
// (accept a colleague's request), #75 Exams → #76 Create exam, #77 Exam
// detail (a draft with documents publishes), #78 Grading ("not ready"), #79 Reports (class chip) and #38 Contact support.
import { by, element, waitFor } from 'detox';
import { openFromDrawer, scrollTo, start, visible } from './helpers';

async function waitForText(text: string): Promise<void> {
  await waitFor(element(by.text(text)))
    .toBeVisible()
    .withTimeout(15000);
}

describe('teacher exams, invigilation, reports and support', () => {
  it('exam timetable: schedule marks my exam; My invigilation → request a swap', async () => {
    await start();
    await openFromDrawer('examTimetable');
    await visible('examtt.schedule');
    await visible('examtt.item.ex-meb9');
    await element(by.id('examtt.tabs.mine')).tap();
    await visible('invigilation.duty.duty-1');
    await element(by.id('invigilation.swap.duty-1')).tap();
    await visible('swapRequest.with');
    await element(by.id('swapRequest.submit')).tap();
    await waitForText('Pick a colleague');
    await element(by.id('swapRequest.with')).tap();
    await visible('swapRequest.with.option.u-302');
    await element(by.id('swapRequest.with.option.u-302')).tap();
    await element(by.id('swapRequest.submit')).tap();
    await waitForText('Pick the duty you take in exchange');
    await element(by.id('swapRequest.duty')).tap();
    await visible('swapRequest.duty.option.duty-5');
    await element(by.id('swapRequest.duty.option.duty-5')).tap();
    await element(by.id('swapRequest.reason')).replaceText('Medical appointment');
    await element(by.id('swapRequest.submit')).tap();
    await visible('examtt.duty.duty-1.swap');
  });

  it('swaps tab: accept the colleague\'s request, the coordinator decides next', async () => {
    await start();
    await openFromDrawer('examTimetable');
    await element(by.id('examtt.tabs.swaps')).tap();
    await visible('swaps.swap-in-1');
    await element(by.id('swaps.swap-in-1.accept')).tap();
    await waitForText('You accepted. The coordinator decides next.');
    await waitFor(element(by.id('swaps.swap-in-1.accept')))
      .not.toExist()
      .withTimeout(10000);
  });

  it('exams: create a draft, publish the 1st term exam, grading says not ready', async () => {
    await start();
    await openFromDrawer('exams');
    await visible('exams.list');
    await element(by.id('exams.add')).tap();
    await visible('createExam.name');
    await element(by.id('createExam.submit')).tap();
    await waitForText('Enter a title for the exam');
    await element(by.id('createExam.name')).replaceText('Chapter 5 quiz');
    await element(by.id('createExam.submit')).tap();
    await waitForText('Exam created (draft)');
    await visible('exams.list');

    await element(by.id('exams.item.texam-3')).tap();
    await visible('examDetail.publish');
    await element(by.id('examDetail.publish')).tap();
    await visible('examDetail.grade');
    await element(by.id('examDetail.grade')).tap();
    await visible('examGrading.notReady');
  });

  it('reports: one class, then export', async () => {
    await start({ stubExternal: true });
    await openFromDrawer('reports');
    await visible('reports.attendance');
    await element(by.id('reports.classes.cls-eb9b')).tap();
    await waitFor(element(by.id('reports.attendance.cls-eb9a')))
      .not.toExist()
      .withTimeout(10000);
    await scrollTo('reports.scroll', 'reports.export', 'down', 250, 100);
    await element(by.id('reports.export')).tap();
    await waitForText('Report ready (PDF)');
  });

  it('help: contact support needs a subject', async () => {
    await start();
    await openFromDrawer('help');
    await visible('help.contactSupport');
    await element(by.id('help.contactSupport')).tap();
    await visible('contactSupport.submit');
    await element(by.id('contactSupport.submit')).tap();
    await waitForText('Enter a subject');
    await element(by.id('contactSupport.subject')).replaceText('Roll call will not save');
    await element(by.id('contactSupport.text')).replaceText('It spins forever.');
    await element(by.id('contactSupport.submit')).tap();
    await waitForText('Request sent. The support team will reply by email.');
  });

  it('empty scenario: no exams shows the empty state', async () => {
    await start({ scenario: 'empty' });
    await openFromDrawer('exams');
    await visible('exams.empty');
  });
});
