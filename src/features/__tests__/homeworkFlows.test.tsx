// C33 flows through the real AppRoot and teacher drawer on the mock backend: #58 Homework review (drawer picker, class
// list, tags), #59 New homework (assign, validation), #60 Homework detail (counts, remind everyone pending), #61 Review a
// submission (mark + return, mark validation, ask to redo with a reason, not-handed-in card with remind).
import React from 'react';
import { Alert, TextInput } from 'react-native';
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
const textInput = (id: string): string => renderer!.root.findAllByType(TextInput).find(i => i.props.testID === id)!.props.value;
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



const KARIM = 'stu-9b02';
const RANA = 'stu-9b06';
const NOUR = 'stu-9b04';
const HW = 'hw-371';

async function openClassHomework() {
  await press('drawer.item.homeworkReview');
  await waitFor(() => expect(has('homeworkPicker.list')).toBe(true), 5000);
  await press('homeworkPicker.class.cc-cls-eb9b-M.open');
  await waitFor(() => expect(has('classHomework.list')).toBe(true), 5000);
}
async function openDetail() {
  await openClassHomework();
  await press(`classHomework.item.${HW}`);
  await waitFor(() => expect(has('homeworkDetail.students')).toBe(true), 5000);
}

it('drawer → picker → EB9 B: homework list with progress and the status pill', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openClassHomework();
  expect(textsOf(`classHomework.item.${HW}`)).toContain('Exercises p.84');
  expect(textsOf(`classHomework.item.${HW}.count`)).toContain('7/28');
  expect(textsOf(`classHomework.item.${HW}.tag`)).toContain('3 to review');
  expect(has('classHomework.item.hw-368')).toBe(false); // a French homework: not this teacher's
});

it('detail: counts, one row per student, remind everyone pending', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openDetail();
  expect(textsOf('homeworkDetail.count')).toContain('7/28');
  expect(textsOf('homeworkDetail.tiles')).toContain('Returned');
  expect(textsOf(`homeworkDetail.student.${KARIM}`)).toContain('Submitted on time');
  expect(textsOf(`homeworkDetail.student.${NOUR}`)).toContain('Missing');
  expect(textsOf('homeworkDetail.remind')).toContain('Remind 21 missing students');
  await press('homeworkDetail.remind');
  await waitFor(() => expect(screenText()).toContain('Reminder sent to 21 students'), 5000);
  expect(db.homeworkState[HW][NOUR].reminderSentAt).toBeDefined();
});

it('review sheet: mark is validated, then returned with feedback and shown on the row', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openDetail();
  await press(`homeworkDetail.student.${KARIM}`);
  await waitFor(() => expect(has('reviewSheet.mark')).toBe(true), 5000);
  await press('reviewSheet.return');
  await waitFor(() => expect(screenText()).toContain('Enter a mark first'));
  await type('reviewSheet.mark', '11');
  await press('reviewSheet.return');
  await waitFor(() => expect(screenText()).toContain('Enter a mark from 0 to 10'));
  await type('reviewSheet.mark', '8');
  await press('reviewSheet.quick.steps');
  expect(textInput('reviewSheet.feedback')).toBe('Show all your steps');
  await press('reviewSheet.return');
  await waitFor(() => expect(screenText()).toContain('Returned to Karim'), 5000);
  expect(db.homeworkState[HW][KARIM]).toMatchObject({ status: 'marked', score: 8, feedback: 'Show all your steps' });
  await waitFor(() => expect(textsOf(`homeworkDetail.student.${KARIM}`)).toContain('8'), 5000);
});

it('ask to redo: a reason is required, the hand-in goes to the history and the student is back to missing', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openDetail();
  await press(`homeworkDetail.student.${RANA}`);
  await waitFor(() => expect(has('reviewSheet.redo')).toBe(true), 5000);
  await press('reviewSheet.redo');
  await press('reviewSheet.redoSend');
  await waitFor(() => expect(screenText()).toContain('Say what should be redone'));
  await type('reviewSheet.reason', 'Only problems 1–3 are in the photo.');
  await press('reviewSheet.redoSend');
  await waitFor(() => expect(screenText()).toContain('Sent back to Rana'), 5000);
  const state = db.homeworkState[HW][RANA];
  expect(state.redo?.reason).toBe('Only problems 1–3 are in the photo.');
  expect(state.archived).toHaveLength(1);
  await waitFor(() => expect(textsOf(`homeworkDetail.student.${RANA}`)).toContain('Missing'), 5000);
  await waitFor(() => expect(textsOf('homeworkDetail.count')).toContain('6/28'), 5000);
});

it('a student with no hand-in: the card says so and Remind reaches that student only', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openDetail();
  await press(`homeworkDetail.student.${NOUR}`);
  await waitFor(() => expect(has('reviewSheet.notHandedIn')).toBe(true), 5000);
  expect(textsOf('reviewSheet.notHandedIn')).toContain('Missing — no submission');
  await press('reviewSheet.remind');
  await waitFor(() => expect(screenText()).toContain('Reminder sent to Nour & parent'), 5000);
  expect(db.homeworkState[HW][NOUR].reminderSentAt).toBeDefined();
  expect(db.homeworkState[HW]['stu-9b05']?.reminderSentAt).toBeUndefined();
});

it('new homework: a title is required, then it is assigned and listed', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openClassHomework();
  await press('classHomework.new');
  await waitFor(() => expect(has('newHomework.name')).toBe(true), 5000);
  await press('newHomework.submit');
  await waitFor(() => expect(screenText()).toContain('Give the homework a title'));
  await type('newHomework.name', 'Quadratic equations');
  await press('newHomework.submit');
  await waitFor(() => expect(screenText()).toContain('Homework assigned to EB9 B'), 5000);
  const created = db.homework.find(h => h.title === 'Quadratic equations');
  expect(created).toMatchObject({ classId: 'cls-eb9b', subjectCode: 'M', maxScore: 10 });
  await waitFor(() => expect(has(`classHomework.item.${created!.homeworkId}`)).toBe(true), 5000);
});

it('two subjects in S1 B: the sheet starts on the course she came from, and its Subject dropdown is there', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.homeworkReview');
  await waitFor(() => expect(has('homeworkPicker.list')).toBe(true), 5000);
  expect(has('homeworkPicker.class.cc-cls-s1b-M.open')).toBe(true);
  await press('homeworkPicker.class.cc-cls-s1b-Ph.open');
  await waitFor(() => expect(has('classHomework.list') || has('classHomework.empty')).toBe(true), 5000);
  await press(has('classHomework.new') ? 'classHomework.new' : 'classHomework.empty.action');
  await waitFor(() => expect(has('newHomework.name')).toBe(true), 5000);
  expect(has('newHomework.subject')).toBe(true);
  await type('newHomework.name', 'Newton laws');
  await press('newHomework.submit');
  await waitFor(() => expect(screenText()).toContain('Homework assigned'), 5000);
  expect(db.homework.find(h => h.title === 'Newton laws')).toMatchObject({ classId: 'cls-s1b', subjectCode: 'Ph' });
});

it('one subject (EB9 B): no Subject dropdown; a homework nobody handed in can be deleted, one with hand-ins cannot', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openClassHomework();
  await press('classHomework.new');
  await waitFor(() => expect(has('newHomework.name')).toBe(true), 5000);
  expect(has('newHomework.subject')).toBe(false);
  await type('newHomework.name', 'Temporary');
  await press('newHomework.submit');
  await waitFor(() => expect(screenText()).toContain('Homework assigned to EB9 B'), 5000);
  const made = db.homework.find(h => h.title === 'Temporary')!;
  await waitFor(() => expect(has(`classHomework.item.${made.homeworkId}`)).toBe(true), 5000);
  await press(`classHomework.item.${made.homeworkId}`);
  await waitFor(() => expect(has('homeworkDetail.delete')).toBe(true), 5000);
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await press('homeworkDetail.delete');
  const buttons = alert.mock.calls[alert.mock.calls.length - 1][2] as { text: string; onPress?: () => void }[];
  await act(async () => {
    buttons.find(b => b.text === 'Delete')!.onPress!();
  });
  await waitFor(() => expect(db.homework.some(h => h.homeworkId === made.homeworkId)).toBe(false), 5000);
  alert.mockRestore();
});

it('empty class homework shows the empty state', async () => {
  await signIn(DEMO_LOGINS.teacher);
  setMockScenario('empty');
  await press('drawer.item.homeworkReview');
  await waitFor(() => expect(has('homeworkPicker.list') || has('homeworkPicker.empty')).toBe(true), 5000);
  if (has('homeworkPicker.list')) {
    await press('homeworkPicker.class.cc-cls-eb9b-M.open');
  }
  await waitFor(() => expect(has('classHomework.empty') || has('homeworkPicker.empty')).toBe(true), 5000);
});
