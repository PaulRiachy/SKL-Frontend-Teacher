// C29 flows through the real AppRoot and the real teacher drawer on the mock backend: Home (#04 teacher: KPIs, today's
// classes, needs attention), My classes (#48: filters, gradebook columns, homeroom tag), Class detail (#49: stats,
// actions, roster, student sheet), the empty scenario and a student refused by the role gate.
import React from 'react';
import { TextInput } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import { setMockScenario } from '@skl/shared/mocks/scenarios';
import { setupMockBackend, waitFor } from '@skl/shared/mocks/__testutils__/mockApi';
import { DEMO_LOGINS } from '@skl/shared/mocks/seed/people';
import { AppRoot } from '@skl/shared/navigation/AppRoot';
import { userStorage } from '@skl/shared/store/mmkv';
import { TEACHER_DRAWER_KEYS, TeacherDrawer } from '../../navigation/TeacherDrawer';

jest.mock('@gorhom/bottom-sheet', () => ({
  ...require('@gorhom/bottom-sheet/mock'),
  BottomSheetFooter: ({ children }: { children: React.ReactNode }) => children,
}));

jest.setTimeout(30_000);
setupMockBackend();

const keychain = Keychain as unknown as typeof Keychain & { __reset: () => void };

let renderer: ReactTestRenderer.ReactTestRenderer | undefined;
const all = (id: string) => renderer!.root.findAll(n => n.props.testID === id);
const has = (id: string) => all(id).length > 0;
const leaves = (n: ReactTestRenderer.ReactTestInstance): string[] =>
  n.children.flatMap(c => (typeof c === 'string' ? [c] : leaves(c)));
const textsOf = (id: string): string => (has(id) ? leaves(all(id)[0]).join(' | ').replace(/[⁦-⁩‏]/g, '') : '');
const pressable = (id: string) => all(id).find(n => typeof n.type !== 'string' && typeof n.props.onPress === 'function');

async function press(id: string) {
  await waitFor(() => expect(pressable(id)).toBeDefined());
  await act(async () => {
    pressable(id)!.props.onPress();
  });
}
async function type(id: string, text: string) {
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
}
async function openClasses() {
  await press('home.today.all');
  await waitFor(() => expect(has('myClasses.list')).toBe(true), 5000);
}

beforeEach(() => {
  keychain.__reset();
  userStorage.clearAll();
});

afterEach(async () => {
  setMockScenario(null);
  await act(async () => renderer?.unmount());
  renderer = undefined;
});

it('the drawer keeps Messages, School news and Notifications apart', () => {
  expect(TEACHER_DRAWER_KEYS).toEqual(expect.arrayContaining(['messages', 'news', 'notifications', 'classes', 'settings', 'help']));
  expect(TEACHER_DRAWER_KEYS).not.toContain('inbox');
});

it('Home: greeting, four KPIs, today’s classes and needs attention', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await waitFor(() => expect(has('home.today')).toBe(true), 5000);
  expect(textsOf('home.hero.greeting')).toContain('Hello, Ms. Khoury');
  await waitFor(() => expect(textsOf('home.hero.identity')).toContain('Mathematics · Physics & Chemistry · Homeroom EB9 B'));
  expect(textsOf('home.kpi.classesToday')).toContain('3');
  expect(textsOf('home.kpi.students')).toContain('78');
  expect(textsOf('home.kpi.toGrade')).toContain('28');
  expect(textsOf('home.kpi.newMessages')).toContain('2');
  expect(textsOf('home.today.cls-eb9b')).toContain('Mathematics · EB9 B');
  expect(textsOf('home.today.cls-eb9b')).toContain('Room 204 · 08:40 · P2');
  expect(textsOf('home.today.cls-eb9b')).toContain('28 students');
  expect(textsOf('home.attention.lessonLogMissing')).toContain('Lesson log missing · EB9 B P2');
});

it('Home → a class of today opens Class detail with stats, actions and the roster; a student opens the sheet', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await press('home.today.cls-eb9b');
  await waitFor(() => expect(has('classDetail.roster')).toBe(true), 5000);
  expect(textsOf('classDetail.header')).toContain('Mathematics EB9 B');
  expect(textsOf('classDetail.header')).toContain('Room 204 · 28 students');
  expect(textsOf('classDetail.stats')).toContain('13.9/20');
  expect(textsOf('classDetail.stats')).toContain('96%');
  // The grid lays out its pages once it knows its width (no layout pass in Jest).
  await act(async () => {
    all('classDetail.actions').find(n => typeof n.props.onLayout === 'function')!.props.onLayout({ nativeEvent: { layout: { width: 360, height: 200, x: 0, y: 0 } } });
  });
  await waitFor(() => expect(has('classDetail.actions.tile.gradebook')).toBe(true));
  // Roll call has its key since C30; "Announce" opens School news with the sheet since C36.
  expect(has('classDetail.actions.tile.attendance')).toBe(true);
  expect(has('classDetail.actions.tile.announce')).toBe(true);
  expect(textsOf('classDetail.roster.stu-9b04')).toContain('Absent');
  expect(textsOf('classDetail.roster.stu-1041')).toContain('Omar Haddad');

  await press('classDetail.roster.stu-9b03');
  await waitFor(() => expect(textsOf('classDetail.student.today')).toContain('Late'));
  expect(textsOf('classDetail.student.line')).toMatch(/EB9 B · No\. \d+/);
});

it('My classes: Today shows the classes (one row per class and subject) with gradebook columns; a grade chip filters', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openClasses();
  expect(textsOf('myClasses.header')).toContain('1st term 2026-2027 · 4 classes assigned');
  expect(textsOf('myClasses.class.cc-cls-eb9b-M')).toContain('Mathematics');
  expect(textsOf('myClasses.class.cc-cls-eb9b-M')).toContain('13.9');
  expect(textsOf('myClasses.class.cc-cls-eb9b-M')).toContain('Good');
  expect(textsOf('myClasses.class.cc-cls-eb9b-M.counts')).toContain('28 students · 3 assessments');
  expect(has('myClasses.class.cc-cls-eb9b-M.homeroom')).toBe(true);
  expect(has('myClasses.class.cc-cls-eb9a-M.homeroom')).toBe(false);

  await press('myClasses.filter.S1');
  await waitFor(() => expect(has('myClasses.class.cc-cls-eb9b-M')).toBe(false));
  expect(has('myClasses.class.cc-cls-s1b-M')).toBe(true);

  await press('myClasses.class.cc-cls-s1b-M.open');
  await waitFor(() => expect(textsOf('classDetail.header')).toContain('Mathematics S1 B'), 5000);
});

it('empty scenario: Home says there is nothing today, My classes shows its empty state', async () => {
  setMockScenario('empty');
  await signIn(DEMO_LOGINS.teacher);
  await waitFor(() => expect(has('home.today.none')).toBe(true), 5000);
  expect(has('home.attention.none')).toBe(true);
  await press('home.today.all');
  await waitFor(() => expect(has('myClasses.emptyFilter')).toBe(true), 5000);
  await press('myClasses.filter.all');
  await waitFor(() => expect(has('myClasses.empty')).toBe(true));
});

it('a student account is refused', async () => {
  await signIn(DEMO_LOGINS.student);
  await waitFor(() => expect(has('signIn.error')).toBe(true), 5000);
});
