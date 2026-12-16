// C30 flows through the real AppRoot and teacher drawer on the mock backend (mock now: Mon 16 Nov 09:41):
// #50 Roll call from #49 Class detail (mark, late minutes, submit, back, already submitted) and from Home's
// Attendance tile (today's classes, a period that hasn't started).
import React from 'react';
import { TextInput } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import { setMockScenario } from '@skl/shared/mocks/scenarios';
import { setupMockBackend, waitFor } from '@skl/shared/mocks/__testutils__/mockApi';
import { DEMO_LOGINS } from '@skl/shared/mocks/seed/people';
import { AppRoot } from '@skl/shared/navigation/AppRoot';
import { userStorage } from '@skl/shared/store/mmkv';
import { db } from '@skl/shared/mocks/db';
import { TeacherDrawer } from '../../navigation/TeacherDrawer';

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
beforeEach(() => {
  keychain.__reset();
  userStorage.clearAll();
});

afterEach(async () => {
  setMockScenario(null);
  await act(async () => renderer?.unmount());
  renderer = undefined;
});


const OMAR = 'stu-1041';

async function layoutGrid(id: string) {
  // The grid lays out its pages once it knows its width (no layout pass in Jest).
  await act(async () => {
    all(id).find(n => typeof n.props.onLayout === 'function')!.props.onLayout({ nativeEvent: { layout: { width: 360, height: 200, x: 0, y: 0 } } });
  });
}
async function openRollCallFromClass() {
  await signIn(DEMO_LOGINS.teacher);
  await press('home.today.cls-eb9b');
  await waitFor(() => expect(has('classDetail.actions')).toBe(true), 5000);
  await layoutGrid('classDetail.actions');
  await press('classDetail.actions.tile.attendance');
  await waitFor(() => expect(has('rollCall.list')).toBe(true), 5000);
}

it('Class detail → Roll call: P2 of today, all unmarked, submit locked until everyone is marked', async () => {
  await openRollCallFromClass();
  expect(textsOf('rollCall.header')).toContain('Attendance');
  expect(textsOf('rollCall.header')).toContain('Mathematics EB9 B · P2 · Mon 16 Nov');
  expect(textsOf('rollCall.unmarked')).toContain('28 students not marked yet');
  expect(pressable('rollCall.submit')?.props.disabled ?? all('rollCall.submit')[0].props.accessibilityState?.disabled).toBeTruthy();
  expect(textsOf('rollCall.counts')).toContain('Present | 0');
});

it('All present, one absent, Omar late 6 min → submit alerts the parents and goes back to the class', async () => {
  await openRollCallFromClass();
  await press('rollCall.allPresent');
  await waitFor(() => expect(textsOf('rollCall.counts')).toContain('Present | 28'));
  expect(has('rollCall.unmarked')).toBe(false);
  await press('rollCall.row.stu-9b04.picker.absent');
  await press(`rollCall.row.${OMAR}.picker.late`);
  await waitFor(() => expect(textsOf(`rollCall.row.${OMAR}.picker.minutes`)).toContain('5 min late'));
  await press(`rollCall.row.${OMAR}.picker.plus`);
  await waitFor(() => expect(textsOf(`rollCall.row.${OMAR}.picker.minutes`)).toContain('6 min late'));
  expect(has(`rollCall.row.${OMAR}.changed`)).toBe(true);
  const parentNotes = db.notifications.filter(n => n.userId === 'u-201').length;
  await press('rollCall.submit');
  await waitFor(() => expect(has('classDetail.roster')).toBe(true), 5000);
  await waitFor(() => expect(textsOf('classDetail.roster.stu-9b04')).toContain('Absent'));
  await waitFor(() => expect(textsOf(`classDetail.roster.${OMAR}`)).toContain('Late'));
  expect(db.notifications.filter(n => n.userId === 'u-201').length).toBe(parentNotes + 1);
  const saved = db.rollCalls['cls-eb9b|2026-11-16|2'];
  expect(saved[OMAR]).toEqual({ status: 'late', minutesLate: 6 });

  // Opened again: already submitted, rows saved, the button reads Update and stays locked until a change.
  await layoutGrid('classDetail.actions');
  await press('classDetail.actions.tile.attendance');
  await waitFor(() => expect(has('rollCall.already')).toBe(true), 5000);
  expect(textsOf('rollCall.submit')).toContain('Update · notify parents');
  expect(has(`rollCall.row.${OMAR}.saved`)).toBe(true);
});

it('Home Attendance tile → today’s classes; a lesson that hasn’t started is locked (P4 at 10:40)', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await waitFor(() => expect(has('home.quick')).toBe(true), 5000);
  await layoutGrid('home.quick');
  await press('home.quick.tile.attendance');
  await waitFor(() => expect(has('todayClasses.list')).toBe(true), 5000);
  expect(textsOf('todayClasses.cls-eb9b.P2')).toContain('Not taken');
  await press('todayClasses.cls-eb9a.P4');
  await waitFor(() => expect(has('rollCall.future')).toBe(true), 5000);
  expect(textsOf('rollCall.future')).toContain('It starts at 10:40');
  expect(textsOf('rollCall.header')).toContain('EB9 A · P4');
  expect(has('rollCall.unmarked')).toBe(false);
});
