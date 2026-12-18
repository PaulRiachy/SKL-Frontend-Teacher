// C31 flows through the real AppRoot and teacher drawer on the mock backend: #51 Gradebook (drawer picker and from
// My classes; both tabs), #52 breakdown sheet, #53 new / edit / delete, #54 Assessment detail (publish,
// unpublish, export), #55 score sheet (decimal score, absent), a locked term.
import { savedExports } from '@skl/shared/services/exportFile';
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

async function openFromMyClasses() {
  await press('home.today.all');
  await waitFor(() => expect(has('myClasses.list')).toBe(true), 5000);
  await press('myClasses.class.cc-cls-eb9b-M.gradebook');
  await waitFor(() => expect(has('gradebook.assessments')).toBe(true), 5000);
}

it('drawer → class picker → EB9 B: hero, assessments, students and the breakdown sheet', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.gradebook');
  await waitFor(() => expect(has('gradebookPicker.list')).toBe(true), 5000);
  expect(textsOf('gradebookPicker.header')).toContain('Select a class to grade');
  await press('gradebookPicker.class.cc-cls-eb9b-M.open');
  await waitFor(() => expect(has('gradebook.hero')).toBe(true), 5000);
  expect(textsOf('gradebook.header')).toContain('Mathematics · EB9 B · 1st term');
  expect(textsOf('gradebook.hero')).toContain('13.9');
  expect(textsOf('gradebook.hero')).toContain('Good');
  expect(textsOf('gradebook.hero')).toContain('28 students · pass mark 10/20');
  expect(textsOf('gradebook.hero')).toContain('3/4 published');
  expect(textsOf('gradebook.assessment.asm-88')).toContain('Quiz · out of 20 · 15% weight');
  expect(textsOf('gradebook.assessment.asm-88')).toContain('14.0');
  expect(textsOf('gradebook.assessment.asm-99')).toContain('Not graded');
  expect(textsOf('gradebook.assessment.asm-99')).toContain('Draft');

  await act(async () => {
    all('gradebook.tabs').find(n => typeof n.props.onChange === 'function')!.props.onChange('students');
  });
  await waitFor(() => expect(has('gradebook.students')).toBe(true));
  expect(textsOf(`gradebook.student.${OMAR}`)).toContain('17.9');
  expect(textsOf(`gradebook.student.${OMAR}`)).toContain('Excellent');
  await press(`gradebook.student.${OMAR}`);
  await waitFor(() => expect(has('breakdownSheet.list')).toBe(true));
  expect(textsOf('breakdownSheet.average')).toContain('17.9');
  expect(textsOf('breakdownSheet.item.asm-71')).toContain('35/40');
  expect(textsOf('breakdownSheet.item.asm-99')).toContain('Exam · 40% · draft');
  expect(textsOf('breakdownSheet.item.asm-99')).toContain('—');
});

it('New assessment: the weight must fit what is left; a draft is created and listed', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openFromMyClasses();
  await press('gradebook.new');
  await waitFor(() => expect(has('assessmentSheet.name')).toBe(true));
  await press('assessmentSheet.submit');
  expect(textsOf('assessmentSheet')).toContain('Enter a name.');
  await type('assessmentSheet.name', 'Quiz — Pythagoras');
  await type('assessmentSheet.weight', '20');
  await press('assessmentSheet.submit');
  expect(textsOf('assessmentSheet')).toContain('Only 10% of the term is left.');
  await type('assessmentSheet.weight', '10');
  await press('assessmentSheet.submit');
  await waitFor(() => expect(screenText()).toContain('Assessment created (draft)'), 5000);
  const created = db.gradebooks[0].assessments.find(a => a.title === 'Quiz — Pythagoras')!;
  await waitFor(() => expect(textsOf(`gradebook.assessment.${created.id}`)).toContain('Not graded'), 5000);
  expect(textsOf('gradebook.hero')).toContain('3/5 published');
});

it('Assessment detail: a decimal score and an absence update the pills and the averages; unpublish', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openFromMyClasses();
  await press('gradebook.assessment.asm-88');
  await waitFor(() => expect(has('assessment.scores')).toBe(true), 5000);
  expect(textsOf('assessment.header')).toContain('EB9 B · Quiz · 15% of term');
  expect(textsOf('assessment.average')).toContain('14.0');
  expect(textsOf('assessment.graded')).toContain('27/28 graded');
  expect(textsOf(`assessment.score.${OMAR}.pill.value`)).toContain('18');

  await press(`assessment.score.${OMAR}`);
  await waitFor(() => expect(has('scoreSheet.score')).toBe(true));
  await type('scoreSheet.score', '21');
  await press('scoreSheet.save');
  expect(textsOf('scoreSheet')).toContain('Enter a number from 0 to 20.');
  await type('scoreSheet.score', '17,5');
  await press('scoreSheet.save');
  await waitFor(() => expect(textsOf(`assessment.score.${OMAR}.pill.value`)).toContain('17.5'), 5000);
  expect(db.gradebooks[0].scores['asm-88'][OMAR].score).toBe(17.5);

  // Tala Aoun: absent (not 0).
  const tala = db.rosters['cls-eb9b'].find(r => r.fullName === 'Tala Aoun')!.studentId;
  await press(`assessment.score.${tala}`);
  await waitFor(() => expect(has('scoreSheet.absent')).toBe(true));
  await act(async () => {
    all('scoreSheet.absent').find(n => typeof n.props.onChange === 'function')!.props.onChange(true);
  });
  await press('scoreSheet.save');
  await waitFor(() => expect(textsOf(`assessment.score.${tala}.pill.value`)).toContain('Abs.'), 5000);
  expect(textsOf('assessment.graded')).toContain('26/28 graded');

  await press('assessment.unpublish');
  await waitFor(() => expect(textsOf('assessment.status')).toContain('Draft'), 5000);
  await press('assessment.export');
  await waitFor(() => expect(savedExports().some(f => f.path.includes('EB9_B_Quiz') && f.path.endsWith('.csv'))).toBe(true), 5000);
  await waitFor(() => expect(screenText()).toContain('Grades exported (CSV)'));
});

it('Publish asks first and needs a score; a draft can be edited and deleted', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await signIn(DEMO_LOGINS.teacher);
  await openFromMyClasses();
  await press('gradebook.assessment.asm-99');
  await waitFor(() => expect(has('assessment.scores')).toBe(true), 5000);
  await press('assessment.publish');
  expect(alert).toHaveBeenCalledWith('Publish these marks?', expect.any(String), expect.any(Array), expect.anything());
  await answerAlert(alert, 'Publish');
  await waitFor(() => expect(screenText()).toContain('Enter at least one score before publishing.'), 5000);

  await press('assessment.edit');
  await waitFor(() => expect(has('assessmentSheet.delete')).toBe(true));
  await type('assessmentSheet.name', '1st term exam (written)');
  await press('assessmentSheet.submit');
  await waitFor(() => expect(textsOf('assessment.header')).toContain('1st term exam (written)'), 5000);

  await press('assessment.edit');
  await press('assessmentSheet.delete');
  await answerAlert(alert, 'Delete');
  await waitFor(() => expect(has('gradebook.assessments')).toBe(true), 5000);
  await waitFor(() => expect(has('gradebook.assessment.asm-99')).toBe(false), 5000);
});

it('a locked term: the gradebook says so and offers no changes', async () => {
  db.terms[0].isLocked = true;
  await signIn(DEMO_LOGINS.teacher);
  await openFromMyClasses();
  expect(has('gradebook.locked')).toBe(true);
  expect(has('gradebook.new')).toBe(false);
  await press('gradebook.assessment.asm-88');
  await waitFor(() => expect(has('assessment.locked')).toBe(true), 5000);
  expect(has('assessment.unpublish')).toBe(false);
  expect(has('assessment.edit')).toBe(false);
  expect(pressable(`assessment.score.${OMAR}`)?.props.disabled ?? true).toBeTruthy();
});
