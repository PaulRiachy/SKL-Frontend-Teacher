// C34 flows through the real AppRoot and teacher drawer on the mock backend: #62 Class agenda (drawer picker, week,
// signatures, remind), #64 Signature detail, #63 Add entry (only the filled parts are sent), #65 Lesson log and #66 Log lesson.
import { TextInput } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import { db } from '@skl/shared/mocks/db';
import { setMockScenario } from '@skl/shared/mocks/scenarios';
import {
  setupMockBackend,
  waitFor,
} from '@skl/shared/mocks/__testutils__/mockApi';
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
  class PresentedModal extends ReactActual.Component<
    MockSheetProps,
    { open: boolean }
  > {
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
      return ReactActual.createElement(
        ReactActual.Fragment,
        null,
        this.props.children,
        footer ? footer({ animatedFooterPosition: { value: 0 } }) : null,
      );
    }
  }
  return {
    ...base,
    BottomSheetModal: PresentedModal,
    BottomSheetFooter: ({ children }: Pick<MockSheetProps, 'children'>) =>
      children,
  };
});

jest.setTimeout(30_000);
setupMockBackend();

const keychain = Keychain as unknown as typeof Keychain & {
  __reset: () => void;
};

let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
const all = (id: string) => renderer!.root.findAll(n => n.props.testID === id);
const has = (id: string) => all(id).length > 0;
const leaves = (n: ReactTestRenderer.ReactTestInstance): string[] =>
  n.children.flatMap(c => (typeof c === 'string' ? [c] : leaves(c)));
const clean = (s: string) => s.replace(/[⁦-⁩‏]/g, '');
const textsOf = (id: string): string =>
  has(id) ? clean(leaves(all(id)[0]).join(' | ')) : '';
const screenText = () => clean(leaves(renderer!.root).join(' | '));
const pressable = (id: string) =>
  all(id).find(
    n => typeof n.type !== 'string' && typeof n.props.onPress === 'function',
  );

async function press(id: string) {
  await waitFor(() => expect(pressable(id)).toBeDefined(), 5000);
  await act(async () => {
    pressable(id)!.props.onPress();
  });
}
async function type(id: string, text: string) {
  await waitFor(() =>
    expect(
      renderer!.root.findAllByType(TextInput).some(i => i.props.testID === id),
    ).toBe(true),
  );
  await act(async () => {
    renderer!.root
      .findAllByType(TextInput)
      .find(i => i.props.testID === id)!
      .props.onChangeText(text);
  });
}
async function signIn(email: string) {
  await act(async () => {
    renderer = ReactTestRenderer.create(
      <AppRoot role="teacher" drawer={TeacherDrawer} />,
    );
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

const OMAR = 'stu-1041';

async function openClassAgenda() {
  await press('drawer.item.agenda');
  await waitFor(() => expect(has('agendaPicker.list')).toBe(true), 5000);
  await press('agendaPicker.class.cc-cls-eb9b-M.open');
  await waitFor(() => expect(has('classAgenda.entries')).toBe(true), 5000);
}

it('drawer → picker → EB9 B: today with its periods, "Later today", and the signatures of the homeroom', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openClassAgenda();
  expect(textsOf('classAgenda.dayTitle')).toContain('Today');
  expect(textsOf('classAgenda.entry.2')).toContain('Mathematics');
  expect(textsOf('classAgenda.entry.2')).toContain('You');
  expect(textsOf('classAgenda.entry.2.topic')).toContain('Thales');
  expect(textsOf('classAgenda.entry.3')).toContain('Later today');
  expect(textsOf('classAgenda.signedCount')).toContain('Signed');
  expect(has('classAgenda.remindAll')).toBe(false); // today: parents sign this evening
});

it('a past day: open a signature (#64), then remind the unsigned parents (#76)', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openClassAgenda();
  await press('classAgenda.week.prev');
  await waitFor(
    () => expect(has('classAgenda.week.2026-11-13')).toBe(true),
    5000,
  );
  await press('classAgenda.week.2026-11-13');
  await waitFor(() => expect(has('classAgenda.remindAll')).toBe(true), 5000);
  await press(`classAgenda.sig.${OMAR}`);
  await waitFor(() => expect(has('signatureSheet.unsigned')).toBe(true), 5000);
  expect(textsOf('signatureSheet.name')).toContain('Omar');
  await press('signatureSheet.remind');
  await waitFor(
    () => expect(screenText()).toContain('Reminder sent to Omar'),
    5000,
  );
  expect(db.agendaReminders['cls-eb9b|2026-11-13']).toBe(1);
  await press('classAgenda.remindAll');
  await waitFor(
    () => expect(textsOf('classAgenda.remindAll')).toContain('Reminder sent'),
    5000,
  );
  expect(db.agendaReminders['cls-eb9b|2026-11-13']).toBe(2);
});

it('a signed day shows the signature sheet with the parent’s note', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openClassAgenda();
  await press('classAgenda.week.prev');
  await waitFor(
    () => expect(has('classAgenda.week.2026-11-10')).toBe(true),
    5000,
  );
  await press('classAgenda.week.2026-11-10');
  await waitFor(() => expect(has(`classAgenda.sig.${OMAR}`)).toBe(true), 5000);
  await press(`classAgenda.sig.${OMAR}`);
  await waitFor(() => expect(has('signatureSheet.note')).toBe(true), 5000);
  expect(textsOf('signatureSheet.note')).toContain(
    'Omar will hand in the map tomorrow',
  );
});

it('Add entry: nothing filled is refused; a note alone calls only the note endpoint and shows for the parents', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openClassAgenda();
  await press('classAgenda.add');
  await waitFor(() => expect(has('addEntry.submit')).toBe(true), 5000);
  // The period's own topic is prefilled: clear it, so nothing is filled.
  await type('addEntry.topic', '');
  await press('addEntry.submit');
  await waitFor(() =>
    expect(screenText()).toContain('Add a topic, homework or a note'),
  );
  const lessons = Object.keys(db.lessonLog).length;
  await type('addEntry.note', 'Bring a calculator');
  await press('addEntry.submit');
  await waitFor(() => expect(screenText()).toContain('Agenda updated'), 5000);
  expect(db.agendaNotes['cls-eb9b']['2026-11-16']).toContain(
    'Bring a calculator',
  );
  expect(Object.keys(db.lessonLog).length).toBe(lessons);
});

it('Add entry (C43): the lesson, homework and parent note go in ONE createEntry call', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openClassAgenda();
  await press('classAgenda.add');
  await waitFor(() => expect(has('addEntry.submit')).toBe(true), 5000);
  const lessons = Object.keys(db.lessonLog).length;
  const homework = db.homework.length;
  await type('addEntry.topic', 'Quadratics');
  await type('addEntry.covered', 'Completing the square');
  await type('addEntry.hwTitle', 'Exercise 4');
  await type('addEntry.note', 'Bring a calculator');
  await press('addEntry.submit');
  await waitFor(() => expect(screenText()).toContain('Agenda updated'), 5000);
  expect(Object.keys(db.lessonLog).length).toBe(lessons + 1);
  expect(db.homework.length).toBe(homework + 1);
  expect(db.homework.find(h => h.title === 'Exercise 4')).toMatchObject({ classId: 'cls-eb9b', subjectCode: 'M' });
  expect(db.agendaNotes['cls-eb9b']['2026-11-16']).toContain('Bring a calculator');
});

it('lesson log: the missing banner, "Log now" opens #66, saving needs both fields and clears the banner', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.lessonLog');
  await waitFor(() => expect(has('lessonLog.missing')).toBe(true), 5000);
  const banner = textsOf('lessonLog.missing');
  expect(banner).toMatch(/not logged/);
  const log = renderer!.root.findAll(
    n =>
      typeof n.props.testID === 'string' &&
      /^lessonLog\.item\..*\.log$/.test(n.props.testID),
  )[0];
  expect(log).toBeDefined();
  await act(async () => {
    log.props.onPress();
  });
  await waitFor(() => expect(has('logLesson.submit')).toBe(true), 5000);
  await press('logLesson.submit');
  await waitFor(() =>
    expect(screenText()).toContain('Add the chapter or topic'),
  );
  expect(screenText()).toContain('Add what was covered');
  await type('logLesson.chapter', 'Ch.5 Vectors');
  await type('logLesson.covered', 'Definitions and examples.');
  await press('logLesson.submit');
  await waitFor(() => expect(screenText()).toContain('Lesson logged'), 5000);
  expect(
    Object.values(db.lessonLog).some(l => l.chapter === 'Ch.5 Vectors'),
  ).toBe(true);
  await waitFor(
    () => expect(textsOf('lessonLog.missing')).not.toBe(banner),
    5000,
  );
});
