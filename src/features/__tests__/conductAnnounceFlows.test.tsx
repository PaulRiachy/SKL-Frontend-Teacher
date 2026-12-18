// C36 flows through the real AppRoot and teacher drawer on the mock backend: #70 Conduct notes (the teacher's own notes
// and staff notes about homeroom students, chips), #71 New conduct note (student, type, notify default, saved note
// reaches the db), #10 School news "Sent by me" (scheduled posts tagged) and #11 New announcement (validation, audience,
// publish now and schedule).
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
    { uri: 'file:///board.jpg', name: 'board-thales.jpg', type: 'image/jpeg', sizeBytes: 400_000 },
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
const GROUP = 'cls-eb9b';
const TEACHER = 'u-301';

async function openConduct() {
  await press('drawer.item.conduct');
  await waitFor(() => expect(has('conduct.list')).toBe(true), 5000);
}
async function pickOption(select: string, key: string) {
  await press(select);
  await press(`${select}.option.${key}`);
}

it('Conduct notes: own notes and staff notes about homeroom students, with student and class on each; chips filter', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openConduct();
  expect(textsOf('conduct.student.cn-820')).toContain('Rana Saad'); // the backend row has no class, so no class is shown while all classes are listed
  expect(has('conduct.note.cn-805')).toBe(true); // Mr. Nehme's note about Omar (homeroom EB9 B)
  expect(has('conduct.note.cn-811')).toBe(false); // an EB6 A note: not this teacher's class
  await press('conduct.chips.positive');
  await waitFor(() => expect(has('conduct.note.cn-821')).toBe(false), 5000);
  expect(has('conduct.note.cn-820')).toBe(true);
  await press('conduct.chips.warning');
  await waitFor(() => expect(has('conduct.note.cn-822')).toBe(true), 5000);
  expect(has('conduct.note.cn-820')).toBe(false);
});

it('New conduct note: the student and the text are required; a concern notifies the parent by default', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openConduct();
  await press('conduct.new');
  await waitFor(() => expect(has('newConduct.submit')).toBe(true), 5000);
  await press('newConduct.submit');
  await waitFor(() => expect(screenText()).toContain('Choose a student'));
  expect(has('newConduct.student.error')).toBe(true);
  expect(screenText()).toContain('Write a short note first');
  await pickOption('newConduct.student', 'stu-9b06');
  await pickOption('newConduct.type', 'concern');
  await type('newConduct.text', 'Talked through the whole explanation.');
  await press('newConduct.submit');
  await waitFor(() => expect(screenText()).toContain('Note saved · parent notified'), 5000);
  const note = db.conductNotes.find(n => n.text === 'Talked through the whole explanation.');
  expect(note).toMatchObject({ studentId: 'stu-9b06', type: 'concern', category: 'Participation', byUserId: TEACHER, parentNotified: true });
  await waitFor(() => expect(has(`conduct.note.${note!.id}`)).toBe(true), 5000);
});

it('New conduct note: a positive note does not notify the parent by default', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openConduct();
  await press('conduct.new');
  await pickOption('newConduct.student', 'stu-9b06');
  await type('newConduct.text', 'Helped a classmate with the proof.');
  await press('newConduct.submit');
  await waitFor(() => expect(screenText()).toContain('Note saved ✓'), 5000);
  expect(db.conductNotes.find(n => n.text === 'Helped a classmate with the proof.')).toMatchObject({ type: 'positive', parentNotified: false });
});

it('School news: "Sent by me" lists own posts and tags a scheduled one', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.news');
  await waitFor(() => expect(has('news.tabs')).toBe(true), 5000);
  await press('news.tabs.mine');
  // The old list stays on screen while this one loads: wait for the school's own post to go.
  await waitFor(() => expect(has('news.card.ann-30')).toBe(false), 5000);
  expect(has('news.card.ann-40.scheduled')).toBe(true);
  expect(has('news.card.ann-31')).toBe(true);
});

it('New announcement: title, message and a class are required; publish reaches Sent by me', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.news');
  await waitFor(() => expect(has('news.new')).toBe(true), 5000);
  await press('news.new');
  await waitFor(() => expect(has('announce.submit')).toBe(true), 5000);
  await press('announce.submit');
  await waitFor(() => expect(screenText()).toContain('Write a title'));
  expect(screenText()).toContain('Write the message');
  expect(screenText()).toContain('Choose at least one class');
  await type('announce.title', 'Quiz moved to Friday');
  await type('announce.body', 'The geometry quiz is on Friday, P2.');
  await press(`announce.class.${GROUP}`);
  await press('announce.submit');
  await waitFor(() => expect(screenText()).toContain('Announcement published · recipients: 56'), 5000);
  const post = db.announcements.find(a => a.title === 'Quiz moved to Friday');
  expect(post).toMatchObject({ byUserId: TEACHER, classId: GROUP, status: 'published', toStudents: true, toParents: true });
  await press('news.tabs.mine');
  await waitFor(() => expect(has(`news.card.${post!.id}`)).toBe(true), 5000);
});

it('New announcement: scheduling keeps it hidden from students and tags it', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.news');
  await waitFor(() => expect(has('news.new')).toBe(true), 5000);
  await press('news.new');
  await type('announce.title', 'Revision sheet');
  await type('announce.body', 'Posted Thursday morning.');
  await press(`announce.class.${GROUP}`);
  await press('announce.students'); // students off: parents only
  await press('announce.schedule');
  await press('announce.submit');
  await waitFor(() => expect(screenText()).toContain('Announcement scheduled · recipients: 28'), 5000);
  const post = db.announcements.find(a => a.title === 'Revision sheet');
  expect(post).toMatchObject({ status: 'scheduled', toStudents: false, toParents: true });
  expect(Date.parse(post!.at)).toBeGreaterThan(Date.parse('2026-11-16T07:41:00Z')); // after the mock clock
  await press('news.tabs.mine');
  await waitFor(() => expect(has(`news.card.${post!.id}.scheduled`)).toBe(true), 5000);
});

it('empty scenario: Conduct notes and both School news tabs say so', async () => {
  await signIn(DEMO_LOGINS.teacher);
  setMockScenario('empty');
  await press('drawer.item.conduct');
  await waitFor(() => expect(has('conduct.empty')).toBe(true), 5000);
  await press('drawer.item.news');
  await waitFor(() => expect(has('news.empty')).toBe(true), 5000);
  expect(screenText()).toContain('No announcements yet');
  await press('news.tabs.mine');
  await waitFor(() => expect(screenText()).toContain('Nothing sent yet'), 5000);
  expect(has('news.tabs')).toBe(true); // the tabs stay
});

it('a refused publish shows the error, keeps the sheet and what was typed', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('drawer.item.news');
  await waitFor(() => expect(has('news.new')).toBe(true), 5000);
  await press('news.new');
  await type('announce.title', 'Quiz moved');
  await type('announce.body', 'On Friday.');
  await press(`announce.class.${GROUP}`);
  setMockScenario('errors');
  await press('announce.submit');
  await waitFor(() => expect(screenText()).toContain("You don't teach this class."), 8000);
  expect(has('announce.submit')).toBe(true);
  expect(db.announcements.some(a => a.title === 'Quiz moved')).toBe(false);
});

it('a refused conduct note shows the error and keeps the sheet', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openConduct();
  await press('conduct.new');
  await pickOption('newConduct.student', 'stu-9b06');
  await type('newConduct.text', 'Kept talking.');
  setMockScenario('errors');
  await press('newConduct.submit');
  await waitFor(() => expect(screenText()).toContain("You don't teach this class."), 8000);
  expect(has('newConduct.submit')).toBe(true);
  expect(db.conductNotes.some(n => n.text === 'Kept talking.')).toBe(false);
});
