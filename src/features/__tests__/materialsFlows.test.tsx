// C35 flows through the real AppRoot and teacher drawer on the mock backend: #27 Class materials (drawer picker, tabs,
// seen counts), #67 Post a material (validation, a board photo is uploaded and listed), #68 Manage a material (hide and
// show, move to Revision, rename, delete) and #69 Seen by students.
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



const GROUP = 'cls-eb9b';
const PDF = 'mat-502'; // Exercises 1–6, lesson les-82 (Maths, Mon 16 Nov P2)
const LINK_OR_FILE = 'mat-501';

async function openClassMaterials() {
  await press('drawer.item.materials');
  await waitFor(() => expect(has('materialsPicker.list')).toBe(true), 5000);
  await press(`materialsPicker.class.cc-${GROUP}-M.open`);
  await waitFor(() => expect(has('classMaterials.list')).toBe(true), 5000);
}

it('drawer → picker → EB9 B: the lesson tab lists this teacher’s materials with seen counts', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openClassMaterials();
  expect(textsOf(`classMaterials.item.${PDF}`)).toContain('Exercises 1–6');
  expect(textsOf(`classMaterials.item.${PDF}.seenCount`)).toMatch(/Seen by \d+\/28/);
  expect(has('classMaterials.item.mat-503')).toBe(false); // a French handout: not this teacher’s
});

it('tabs: Revision and Textbooks show their own materials', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openClassMaterials();
  const revision = db.materials.find(m => m.classId === GROUP && m.section === 'revision' && m.subjectCode === 'M')!;
  await press('classMaterials.tabs.revision');
  await waitFor(() => expect(has(`classMaterials.item.${revision.materialId}`)).toBe(true), 5000);
  expect(has(`classMaterials.item.${PDF}`)).toBe(false);
});

it('Seen by students: counts, then the students who have not opened it', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openClassMaterials();
  await press(`classMaterials.item.${PDF}.seen`);
  await waitFor(() => expect(has('seenBy.count')).toBe(true), 5000);
  expect(textsOf('seenBy.count')).toMatch(/\d+\/28/);
  expect(screenText()).toContain('Opening an attachment counts as seen.');
});

it('Manage: hide keeps it in the list but students no longer get it; show brings it back', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openClassMaterials();
  await press(`classMaterials.item.${PDF}.more`);
  await press('manageMaterial.toggleHidden');
  await waitFor(() => expect(screenText()).toContain('Hidden from students'), 5000);
  expect(db.materials.find(m => m.materialId === PDF)?.hidden).toBe(true);
  await waitFor(() => expect(has(`classMaterials.item.${PDF}.hidden`)).toBe(true), 5000);
  await press(`classMaterials.item.${PDF}.more`);
  await press('manageMaterial.toggleHidden');
  await waitFor(() => expect(db.materials.find(m => m.materialId === PDF)?.hidden).toBe(false), 5000);
});

it('Manage: move to Revision, rename, then delete after a confirmation', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openClassMaterials();
  await press(`classMaterials.item.${LINK_OR_FILE}.more`);
  await press('manageMaterial.toRevision');
  await waitFor(() => expect(db.materials.find(m => m.materialId === LINK_OR_FILE)?.section).toBe('revision'), 5000);
  await waitFor(() => expect(has(`classMaterials.item.${LINK_OR_FILE}`)).toBe(false), 5000);

  await press(`classMaterials.item.${PDF}.more`);
  await press('manageMaterial.rename');
  await type('manageMaterial.name', '   ');
  await press('manageMaterial.save');
  await waitFor(() => expect(screenText()).toContain('Enter a title'));
  await type('manageMaterial.name', 'Exercises 1–8');
  await press('manageMaterial.save');
  await waitFor(() => expect(db.materials.find(m => m.materialId === PDF)?.title).toBe('Exercises 1–8'), 5000);

  await waitFor(() => expect(has(`classMaterials.item.${PDF}.more`)).toBe(true), 5000);
  await press(`classMaterials.item.${PDF}.more`);
  await press('manageMaterial.delete');
  await press('manageMaterial.confirmDelete');
  await waitFor(() => expect(db.materials.some(m => m.materialId === PDF)).toBe(false), 5000);
  await waitFor(() => expect(has(`classMaterials.item.${PDF}`)).toBe(false), 5000);
});

it('Post: a title is required; a board photo is uploaded, posted and listed', async () => {
  await signIn(DEMO_LOGINS.teacher);
  await openClassMaterials();
  await press('classMaterials.post');
  await waitFor(() => expect(has('postMaterial.name')).toBe(true), 5000);
  await press('postMaterial.submit');
  await waitFor(() => expect(screenText()).toContain('Take a photo of the board first'));
  await press('postMaterial.dropzone.camera');
  await waitFor(() => expect(textInput('postMaterial.name')).toBe('board-thales'), 5000);
  await type('postMaterial.name', '');
  await press('postMaterial.submit');
  await waitFor(() => expect(screenText()).toContain('Enter a title'));
  await type('postMaterial.name', 'Board — Thales again');
  await press('postMaterial.submit');
  await waitFor(() => expect(screenText()).toContain('Posted to EB9 B'), 5000);
  const created = db.materials.find(m => m.title === 'Board — Thales again');
  expect(created).toMatchObject({ classId: GROUP, section: 'lesson', kind: 'boardPhoto', subjectCode: 'M' });
  expect(db.files.find(f => f.fileId === created!.fileId)).toMatchObject({ purpose: 'material', classIds: [GROUP] });
  await waitFor(() => expect(has(`classMaterials.item.${created!.materialId}`)).toBe(true), 5000);
});

it('empty class materials show the empty state', async () => {
  await signIn(DEMO_LOGINS.teacher);
  setMockScenario('empty');
  await press('drawer.item.materials');
  await waitFor(() => expect(has('materialsPicker.list') || has('materialsPicker.empty')).toBe(true), 5000);
  if (has('materialsPicker.list')) {
    await press(`materialsPicker.class.cc-${GROUP}-M.open`);
  }
  await waitFor(() => expect(has('classMaterials.empty') || has('materialsPicker.empty')).toBe(true), 5000);
});
