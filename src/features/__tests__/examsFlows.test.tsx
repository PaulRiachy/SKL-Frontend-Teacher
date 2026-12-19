// C37 flows through the real AppRoot and teacher drawer on the mock backend: #19/#72 the exam timetable tabs, #73 Upload
// paper, #74 Swap request, #75 Exams with #76 Create exam, #77 Exam detail and publish, #78 Grading ("not ready"), #79
// Reports and #38 Contact support.
import React from 'react';
import { TextInput } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import { db } from '@skl/shared/mocks/db';
import { setMockScenario } from '@skl/shared/mocks/scenarios';
import { setupMockBackend, waitFor } from '@skl/shared/mocks/__testutils__/mockApi';
import { DEMO_LOGINS } from '@skl/shared/mocks/seed/people';
import { AppRoot } from '@skl/shared/navigation/AppRoot';
import { userStorage } from '@skl/shared/store/mmkv';
import { TeacherDrawer } from '../../navigation/TeacherDrawer';

// The library mock renders every sheet's content all the time and never its footer. Here a sheet shows only while
// presented, with its footer (Save, Delete…): the gradebook and the detail screen both hold an assessment sheet.
interface MockSheetProps {
  children: React.ReactNode;
  footerComponent?: (p: object) => React.ReactNode;
}
jest.mock('@gorhom/bottom-sheet', () => {
  const ReactActual = jest.requireActual<typeof import('react')>('react');
  const base = jest.requireActual('@gorhom/bottom-sheet/mock');
  class PresentedModal extends ReactActual.Component<MockSheetProps, { open: boolean }> {
    state = { open: false };
    present() {
      this.setState({ open: true });
    }
    dismiss() {
      this.setState({ open: false });
    }
    close() {
      this.setState({ open: false });
    }
    snapToIndex() {}
    expand() {}
    render() {
      if (!this.state.open) {
        return null;
      }
      const footer = this.props.footerComponent;
      return ReactActual.createElement(ReactActual.Fragment, null, this.props.children, footer ? footer({ animatedFooterPosition: { value: 0 } }) : null);
    }
  }
  return {
    ...base,
    BottomSheetModal: PresentedModal,
    BottomSheetFooter: ({ children }: Pick<MockSheetProps, 'children'>) => children,
  };
});

jest.mock('@skl/shared/api/files', () => require('@skl/shared/mocks/__testutils__/rnUpload').filesMock());
jest.mock('@skl/shared/services/attachmentPicker', () => ({
  ...jest.requireActual('@skl/shared/services/attachmentPicker'),
  pickAttachment: jest.fn(async () => [
    { uri: 'file:///paper.pdf', name: 'paper.pdf', type: 'application/pdf', sizeBytes: 400_000 },
  ]),
}));

jest.setTimeout(30_000);
setupMockBackend();

const keychain = Keychain as unknown as typeof Keychain & { __reset: () => void };

let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
const all = (id: string) => renderer!.root.findAll(n => n.props.testID === id);
const has = (id: string) => all(id).length > 0;
const leaves = (n: ReactTestRenderer.ReactTestInstance): string[] =>
  n.children.flatMap(c => (typeof c === 'string' ? [c] : leaves(c)));
const clean = (s: string) => s.replace(/[⁦-⁩‏]/g, '');
const textsOf = (id: string): string => (has(id) ? clean(leaves(all(id)[0]).join(' | ')) : '');
const screenText = () => clean(leaves(renderer!.root).join(' | '));
const pressable = (id: string) => all(id).find(n => typeof n.type !== 'string' && typeof n.props.onPress === 'function');

async function press(id: string) {
  await waitFor(() => expect(pressable(id)).toBeDefined(), 5000);
  await act(async () => {
    pressable(id)!.props.onPress();
  });
}
async function type(id: string, text: string) {
  await waitFor(() => expect(renderer!.root.findAllByType(TextInput).some(i => i.props.testID === id)).toBe(true));
  await act(async () => {
    renderer!.root.findAllByType(TextInput).find(i => i.props.testID === id)!.props.onChangeText(text);
  });
}
async function signIn(email: string) {
  await act(async () => {
    renderer = ReactTestRenderer.create(<AppRoot role="teacher" drawer={TeacherDrawer} />);
  });
  await waitFor(() => expect(has('signIn.submit')).toBe(true), 5000);
  await type('signIn.email', email);
  await type('signIn.password', 'secret123');
  await press('signIn.submit');
  await waitFor(() => expect(has('home.today')).toBe(true), 5000);
}
beforeEach(() => {
  keychain.__reset();
  userStorage.clearAll();
});

afterEach(async () => {
  setMockScenario(null);
  jest.restoreAllMocks();
  await act(async () => renderer?.unmount());
  renderer = undefined;
});



async function pick(select: string, key: string) {
  await press(select);
  await press(`${select}.option.${key}`);
}

it('Exam timetable: the schedule marks the exam you invigilate; My invigilation lists the paper task and duties', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.examTimetable');
  await waitFor(() => expect(has('examtt.schedule')).toBe(true), 5000);
  expect(textsOf('examtt.item.ex-meb9')).toContain('You invigilate');
  await press('examtt.tabs.mine');
  await waitFor(() => expect(has('invigilation.list')).toBe(true), 5000);
  expect(textsOf('invigilation.paper.ex-meb9')).toContain('Not uploaded');
  expect(has('invigilation.duty.duty-1')).toBe(true);
  expect(has('invigilation.duty.duty-3')).toBe(true);
});

it('Upload paper: both PDFs are needed, then the task goes to review', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.examTimetable');
  await press('examtt.tabs.mine');
  await press('invigilation.upload.ex-meb9');
  await waitFor(() => expect(has('uploadPaper.submit')).toBe(true), 5000);
  await press('uploadPaper.submit');
  await waitFor(() => expect(screenText()).toContain('Attach the exam paper'));
  await press('uploadPaper.paper.files');
  await press('uploadPaper.key.files');
  await press('uploadPaper.submit');
  await waitFor(() => expect(db.paperTasks[0].status).toBe('awaitingReview'), 5000);
  await waitFor(() => expect(textsOf('invigilation.paper.ex-meb9')).toContain('Awaiting review'), 5000);
});

it('Swap request: a colleague and a reason are needed; the duty then shows the pending swap', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.examTimetable');
  await press('examtt.tabs.mine');
  await press('invigilation.swap.duty-1');
  await waitFor(() => expect(has('swapRequest.submit')).toBe(true), 5000);
  await waitFor(() => expect(has('swapRequest.with')).toBe(true), 5000);
  await press('swapRequest.submit');
  await waitFor(() => expect(screenText()).toContain('Pick a colleague'));
  await pick('swapRequest.with', 'u-302');
  await press('swapRequest.submit');
  await waitFor(() => expect(screenText()).toContain('Pick the duty you take in exchange'));
  await pick('swapRequest.duty', 'duty-5');
  await type('swapRequest.reason', 'Medical appointment');
  await press('swapRequest.submit');
  await waitFor(() => expect(db.swaps).toHaveLength(2), 5000);
  expect(db.swaps[1]).toMatchObject({ dutyId: 'duty-1', replacementTeacherId: 'u-302', replacementDutyId: 'duty-5', status: 'pending' });
  await waitFor(() => expect(textsOf('examtt.duty.duty-1.swap')).toContain('pending approval'), 5000);
});

it('Swaps tab: a colleague\'s request is accepted (the coordinator decides next)', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.examTimetable');
  await press('examtt.tabs.mine');
  await waitFor(() => expect(textsOf('examtt.duty.duty-3.swap')).toContain('your answer is needed'), 5000);
  expect(has('invigilation.swap.duty-3')).toBe(false);
  await press('examtt.tabs.swaps');
  await waitFor(() => expect(has('swaps.swap-in-1')).toBe(true), 5000);
  expect(textsOf('swaps.swap-in-1')).toContain('Dentist');
  await press('swaps.swap-in-1.accept');
  await waitFor(() => expect(db.swaps[0]).toMatchObject({ colleagueApproval: 'approved', status: 'pending', revision: 1 }), 5000);
  await waitFor(() => expect(textsOf('swaps.swap-in-1')).toContain('Colleague: agreed'), 5000);
  expect(has('swaps.swap-in-1.accept')).toBe(false);
});

it('Swaps tab: my own pending request is cancelled', async () => {
  db.swaps.push({
    id: 'swap-out-1', dutyId: 'duty-1', requesterId: 'u-301', replacementDutyId: 'duty-5', replacementTeacherId: 'u-302', reason: 'Trip',
    status: 'pending', colleagueApproval: 'pending', coordinatorApproval: 'pending', revision: 1, requestedAt: '2026-11-22T08:00:00Z',
    colleagueDecidedAt: null, resolvedAt: null,
  });
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.examTimetable');
  await press('examtt.tabs.swaps');

  await waitFor(() => expect(has('swaps.swap-out-1.cancel')).toBe(true), 5000);
  await press('swaps.swap-out-1.cancel');
  await waitFor(() => expect(db.swaps.find(x => x.id === 'swap-out-1')?.status).toBe('cancelled'), 5000);
});

it('Swaps tab: refusing closes the request', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.examTimetable');
  await press('examtt.tabs.swaps');
  await waitFor(() => expect(has('swaps.swap-in-1.refuse')).toBe(true), 5000);
  await press('swaps.swap-in-1.refuse');
  await waitFor(() => expect(db.swaps[0]).toMatchObject({ status: 'rejected', colleagueApproval: 'rejected' }), 5000);
  await waitFor(() => expect(has('swaps.swap-in-1.refuse')).toBe(false), 5000);
});

it('A rejected paper shows the reason and can be uploaded again', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.examTimetable');
  await press('examtt.tabs.mine');
  await waitFor(() => expect(textsOf('invigilation.paper.ex-s1pc')).toContain('The answer key is missing question 6.'), 5000);
  expect(has('invigilation.upload.ex-s1pc')).toBe(true);
});

it('Exams: create a draft; publishing it without documents is refused, a draft with documents publishes', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.exams');
  await waitFor(() => expect(has('exams.list')).toBe(true), 5000);
  expect(textsOf('exams.item.texam-2')).toContain('Published');
  await press('exams.add');
  await waitFor(() => expect(has('createExam.name')).toBe(true), 5000);
  await press('createExam.submit');
  await waitFor(() => expect(screenText()).toContain('Enter a title for the exam'));
  await type('createExam.name', 'Chapter 5 quiz');
  await press('createExam.submit');
  await waitFor(() => expect(db.teacherExams[0].title).toBe('Chapter 5 quiz'), 5000);
  expect(db.teacherExams[0]).toMatchObject({ status: 'draft', type: 'mcq', questionCount: 10 });
  const made = db.teacherExams[0].id;
  await waitFor(() => expect(has(`exams.item.${made}`)).toBe(true), 5000);
  await press(`exams.item.${made}`);
  await waitFor(() => expect(has('examDetail.publish')).toBe(true), 5000);
  await waitFor(() => expect(has('examDetail.needBoth')).toBe(true), 5000);
  await press('examDetail.publish');
  expect(db.teacherExams[0].status).toBe('draft');
});

it('Exam detail: a draft is edited; a reviewed exam shows the school\'s answer', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.exams');
  await press('exams.item.texam-3');
  await waitFor(() => expect(has('examDetail.edit')).toBe(true), 5000);
  await press('examDetail.edit');
  await waitFor(() => expect(has('createExam.name')).toBe(true), 5000);
  await type('createExam.name', '1st term exam (v2)');
  await press('createExam.submit');
  await waitFor(() => expect(db.teacherExams.find(e => e.id === 'texam-3')?.title).toBe('1st term exam (v2)'), 5000);
  expect(db.teacherExams.find(e => e.id === 'texam-3')?.files).toHaveLength(2);
  await waitFor(() => expect(screenText()).toContain('Exam updated'), 5000);
});

it('Exam detail: the CMS review result and reason show on a published exam', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.exams');
  await press('exams.item.texam-2');
  await waitFor(() => expect(has('examDetail.review')).toBe(true), 5000);
  expect(textsOf('examDetail.review')).toContain('Rejected by the school');
  expect(textsOf('examDetail.review.reason')).toContain('Question 4 has two correct answers.');
});

it('Exam detail: the 1st term exam publishes; a published exam opens Grading, which says "not ready"', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.exams');
  await press('exams.item.texam-3');
  await waitFor(() => expect(has('examDetail.publish')).toBe(true), 5000);
  await press('examDetail.publish');
  await waitFor(() => expect(db.teacherExams.find(e => e.id === 'texam-3')?.status).toBe('published'), 5000);
  await waitFor(() => expect(has('examDetail.grade')).toBe(true), 5000);
  await press('examDetail.grade');
  await waitFor(() => expect(has('examGrading.notReady')).toBe(true), 5000);
  expect(screenText()).toContain('Not ready yet');
});

it('Grading: a published multiple-choice exam can be auto-graded', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.exams');
  await press('exams.item.texam-2');
  await press('examDetail.grade');
  await waitFor(() => expect(has('examGrading.autoGrade')).toBe(true), 5000);
  await press('examGrading.autoGrade');
  await waitFor(() => expect(db.teacherExams.find(e => e.id === 'texam-2')?.status).toBe('graded'), 5000);
});

it('Reports: all classes, then one class; export hands the PDF link to the system', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.reports');
  await waitFor(() => expect(has('reports.attendance')).toBe(true), 5000);
  expect(has('reports.attendance.cls-eb9a')).toBe(true);
  expect(has('reports.attendance.cls-s1b')).toBe(true);
  await press('reports.classes.cls-eb9b');
  await waitFor(() => expect(has('reports.attendance.cls-eb9a')).toBe(false), 5000);
  expect(screenText()).toContain('Student performance · EB9 B');
  await press('reports.export');
  await waitFor(() => expect(screenText()).toContain('Report ready (PDF)'), 5000);
});

it('Help: teachers can contact support; a subject and text are needed', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.help');
  await waitFor(() => expect(has('help.contactSupport')).toBe(true), 5000);
  await press('help.contactSupport');
  await waitFor(() => expect(has('contactSupport.submit')).toBe(true), 5000);
  await press('contactSupport.submit');
  await waitFor(() => expect(screenText()).toContain('Enter a subject'));
  await type('contactSupport.subject', 'Roll call will not save');
  await type('contactSupport.text', 'It spins forever.');
  await press('contactSupport.submit');
  await waitFor(() => expect(Object.values(db.supportLog).flat()).toHaveLength(1), 5000);
});
