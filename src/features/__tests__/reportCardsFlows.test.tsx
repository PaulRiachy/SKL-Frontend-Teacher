// C32 flows through the real AppRoot and teacher drawer on the mock backend: #56 Report-card checklist (drawer
// picker, summary, statuses), #57 Bulletin editor (homeroom: both comments + conduct/effort, validation toast, submit
// with confirm; a subject teacher sees "written by the homeroom teacher" and submits with one comment).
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
/** Runs the button of the last Alert whose text is `label`. */
async function answerAlert(spy: jest.SpyInstance, label: string) {
  const buttons = spy.mock.calls[spy.mock.calls.length - 1][2] as { text: string; onPress?: () => void }[];
  await act(async () => {
    buttons.find(b => b.text === label)!.onPress!();
  });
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


const OMAR = 'stu-1041';
const LINA = 'stu-9b03';

async function openChecklist(classId: string) {
  await press('drawer.item.reportCards');
  await waitFor(() => expect(has('reportCardsPicker.list')).toBe(true), 5000);
  await press(`reportCardsPicker.class.cc-${classId}-M.open`);
  await waitFor(() => expect(has('reportCards.students')).toBe(true), 5000);
}

it('drawer → picker → EB9 B: summary, tiles and per-student status', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openChecklist('cls-eb9b');
  expect(textsOf('reportCards.approved')).toContain('3/28 approved');
  expect(textsOf('reportCards.summary')).toContain('Comments due');
  expect(textsOf(`reportCards.student.${OMAR}`)).toContain('Omar Haddad');
  expect(textsOf(`reportCards.student.${OMAR}`)).toContain('15.6');
  expect(textsOf(`reportCards.student.${OMAR}`)).toContain('Comment added');
  expect(textsOf(`reportCards.student.${LINA}`)).toContain('Draft');
});

it('homeroom: validation first, then both comments + conduct + effort, confirm, submitted', async () => {
  const alertSpy = jest.spyOn(Alert, 'alert');
  await signIn(DEMO_LOGINS.teacher);
  await openChecklist('cls-eb9b');
  await press(`reportCards.student.${LINA}`);
  await waitFor(() => expect(has('bulletin.subjectComment')).toBe(true), 5000);
  expect(has('bulletin.homeroomComment')).toBe(true);

  await press('bulletin.submit');
  await waitFor(() => expect(screenText()).toContain('Add both comments before submitting'));
  expect(alertSpy).not.toHaveBeenCalled();

  await type('bulletin.subjectComment', 'Good progress this term.');
  await type('bulletin.homeroomComment', 'Keep it up.');
  // Quick comments replace the box (they do not append) and mark the chosen sentence.
  await press('bulletin.quick.homeroom.excellent');
  expect(textInput('bulletin.homeroomComment')).toBe('Excellent work, keep it up.');
  await press('bulletin.quick.homeroom.regular');
  expect(textInput('bulletin.homeroomComment')).toBe('Must work more regularly.');
  await press('bulletin.quick.homeroom.regular');
  expect(textInput('bulletin.homeroomComment')).toBe('');
  await type('bulletin.homeroomComment', 'Keep it up.');
  // Conduct and effort are dropdowns.
  await press('bulletin.conduct');
  await press('bulletin.conduct.option.good');
  await press('bulletin.effort');
  await press('bulletin.effort.option.veryGood');
  expect(textsOf('bulletin.conduct.value')).toContain('Good');
  expect(textsOf('bulletin.effort.value')).toContain('Very good');
  await press('bulletin.save');
  await waitFor(() => expect(screenText()).toContain('Draft saved'));
  expect(textsOf('bulletin.status')).toContain('Comment added');

  await press('bulletin.submit');
  await waitFor(() => expect(alertSpy).toHaveBeenCalled());
  await answerAlert(alertSpy, 'Submit now');
  await waitFor(() => expect(has('reportCards.students')).toBe(true), 5000);
  await waitFor(() => expect(textsOf(`reportCards.student.${LINA}`)).toContain('Submitted'), 5000);
  expect(textsOf('reportCards.tiles')).toContain('Submitted');
});

it('subject teacher (EB9 A): no homeroom fields, one comment is enough', async () => {
  const alertSpy = jest.spyOn(Alert, 'alert');
  await signIn(DEMO_LOGINS.teacher);
  await openChecklist('cls-eb9a');
  const first = db.rosters['cls-eb9a'][0].studentId;
  await press(`reportCards.student.${first}`);
  await waitFor(() => expect(has('bulletin.subjectComment')).toBe(true), 5000);
  expect(has('bulletin.homeroomOnly')).toBe(true);
  expect(has('bulletin.homeroomComment')).toBe(false);
  await type('bulletin.subjectComment', 'Needs to participate more.');
  await press('bulletin.submit');
  await waitFor(() => expect(alertSpy).toHaveBeenCalled());
  await answerAlert(alertSpy, 'Submit now');
  await waitFor(() => expect(textsOf(`reportCards.student.${first}`)).toContain('Submitted'), 5000);
});

it('two subjects (S1 B): a comment box per subject; submitting needs both, then goes through', async () => {
  const alertSpy = jest.spyOn(Alert, 'alert');
  await signIn(DEMO_LOGINS.teacher);
  await openChecklist('cls-s1b');
  const first = db.rosters['cls-s1b'][0].studentId;
  await press(`reportCards.student.${first}`);
  await waitFor(() => expect(has('bulletin.subjectComment.subj-Ph') || has('bulletin.subjectComment.subj-M')).toBe(true), 5000);
  const other = has('bulletin.subjectComment.subj-Ph') ? 'subj-Ph' : 'subj-M';
  await type('bulletin.subjectComment', 'Solid work in this subject.');
  await press('bulletin.submit');
  await waitFor(() => expect(screenText()).toContain('comment first'), 5000); // the second subject is still empty
  expect(alertSpy).not.toHaveBeenCalled();
  await type(`bulletin.subjectComment.${other}`, 'Keep practising the lab reports.');
  await press('bulletin.submit');
  await waitFor(() => expect(alertSpy).toHaveBeenCalled());
  await answerAlert(alertSpy, 'Submit now');
  await waitFor(() => expect(textsOf(`reportCards.student.${first}`)).toContain('Submitted'), 5000);
});

it('an approved card is locked: read-only, no Save or Submit', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openChecklist('cls-eb9b');
  await press('reportCards.student.stu-9b01');
  await waitFor(() => expect(has('bulletin.locked')).toBe(true), 5000);
  expect(textsOf('bulletin.locked')).toContain('Approved by');
  expect(has('bulletin.save')).toBe(false);
  expect(has('bulletin.submit')).toBe(false);
  expect(has('bulletin.preview')).toBe(true);
});
