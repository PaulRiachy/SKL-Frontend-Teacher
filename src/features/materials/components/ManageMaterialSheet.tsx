// #68 Manage a material (prototype T `attMenu` @950): Hide from / Show to students, Move to Revision (lesson
// material only), Rename, Delete. Rename and Delete go on in the same sheet (a title field; a confirmation).
// Server field errors (422 title) land on the field; any other failure is a toast.
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey, isAppError } from '@skl/shared/api/errors';
import { MATERIAL_TITLE_MAX, type ClassMaterial } from '@skl/shared/api/types/materials';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Text } from '@skl/shared/components/primitives/Text';
import { TextField } from '@skl/shared/components/primitives/TextField';
import { useRemoveMaterial, useUpdateMaterial } from '@skl/shared/features/materials/api';
import { useTheme } from '@skl/shared/theme';
import { haptics } from '@skl/shared/utils/haptics';

export interface ManageMaterialSheetProps {
  /** Open when set. */
  material: ClassMaterial | null;
  /** "EB9 B". */
  group: string;
  onClose: () => void;
}

type Mode = 'menu' | 'rename' | 'delete';

export function ManageMaterialSheet({ material, group, onClose }: ManageMaterialSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const toast = useToast();
  const id = material?.id ?? '';
  const update = useUpdateMaterial(id);
  const remove = useRemoveMaterial(id);
  const [mode, setMode] = useState<Mode>('menu');
  const [title, setTitle] = useState('');
  const [error, setError] = useState<string | undefined>();
  const busy = update.isPending || remove.isPending;

  // The menu again each time the sheet opens (not on a refetch while it is open).
  const openedFor = useRef<string | null>(null);
  useEffect(() => {
    if (material && openedFor.current !== material.id) {
      setMode('menu');
      setTitle(material.title);
      setError(undefined);
    }
    openedFor.current = material?.id ?? null;
  }, [material]);

  const fail = (e: unknown) => {
    haptics.error();
    toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
  };
  const done = (message: string) => {
    haptics.light();
    toast.show({ tone: 'success', message });
    onClose();
  };

  const toggleHidden = () => {
    if (!material) {
      return;
    }
    const hide = !material.hidden;
    update.mutate(
      { hidden: hide },
      { onSuccess: () => done(t(hide ? 'materials.teacher.manage.hiddenToast' : 'materials.teacher.manage.shownToast')), onError: fail },
    );
  };
  const toRevision = () =>
    update.mutate({ section: 'revision' }, { onSuccess: () => done(t('materials.teacher.manage.movedToast')), onError: fail });
  const saveName = () => {
    const name = title.trim();
    if (!name) {
      setError(t('materials.teacher.postSheet.needTitle'));
      haptics.error();
      return;
    }
    setError(undefined);
    update.mutate(
      { title: name },
      {
        onSuccess: () => done(t('materials.teacher.manage.renamedToast')),
        onError: e => {
          const field = isAppError(e) && e.status === 422 ? e.errors?.title?.[0] : undefined;
          if (field) {
            setError(t('materials.teacher.postSheet.needTitle'));
            haptics.error();
          } else {
            fail(e);
          }
        },
      },
    );
  };
  const confirmDelete = () =>
    remove.mutate(undefined, { onSuccess: () => done(t('materials.teacher.manage.deletedToast')), onError: fail });

  let content: React.ReactNode = null;
  let footer: React.ReactNode;
  if (mode === 'rename') {
    content = (
      <TextField
        label={t('materials.teacher.manage.titleLabel')}
        value={title}
        onChange={setTitle}
        error={error}
        maxLength={MATERIAL_TITLE_MAX}
        requirement="required"
        testID="manageMaterial.name"
      />
    );
    footer = (
      <View style={{ gap: theme.space[2] }}>
        <Button label={t('common.save')} onPress={saveName} loading={busy} disabled={busy} testID="manageMaterial.save" />
        <Button label={t('common.cancel')} variant="secondary" onPress={() => setMode('menu')} testID="manageMaterial.cancel" />
      </View>
    );
  } else if (mode === 'delete') {
    content = (
      <View style={{ gap: theme.space[2] }}>
        <Text variant="body" weight={800}>
          {material?.title}
        </Text>
        <Text variant="body" color="textMuted">
          {t('materials.teacher.manage.deleteBody')}
        </Text>
      </View>
    );
    footer = (
      <View style={{ gap: theme.space[2] }}>
        <Button
          label={t('materials.teacher.manage.delete')}
          variant="destructive"
          icon="trash-2"
          onPress={confirmDelete}
          loading={busy}
          disabled={busy}
          testID="manageMaterial.confirmDelete"
        />
        <Button label={t('common.cancel')} variant="secondary" onPress={() => setMode('menu')} testID="manageMaterial.cancel" />
      </View>
    );
  } else {
    content = (
      <View style={{ gap: theme.space[2] }}>
        <Button
          label={t(material?.hidden ? 'materials.teacher.manage.show' : 'materials.teacher.manage.hide')}
          icon={material?.hidden ? 'eye' : 'eye-off'}
          variant="outline"
          onPress={toggleHidden}
          loading={update.isPending}
          disabled={busy}
          testID="manageMaterial.toggleHidden"
        />
        {material?.section === 'lesson' ? (
          <Button
            label={t('materials.teacher.manage.toRevision')}
            icon="folder"
            variant="outline"
            onPress={toRevision}
            disabled={busy}
            testID="manageMaterial.toRevision"
          />
        ) : null}
        <Button
          label={t('materials.teacher.manage.rename')}
          icon="pencil"
          variant="outline"
          onPress={() => setMode('rename')}
          disabled={busy}
          testID="manageMaterial.rename"
        />
        <Button
          label={t('materials.teacher.manage.delete')}
          icon="trash-2"
          variant="destructive"
          onPress={() => setMode('delete')}
          disabled={busy}
          testID="manageMaterial.delete"
        />
      </View>
    );
    // Always a footer: gorhom adds one only when the sheet opens with it, and Delete switches to a footer with buttons.
    footer = <Button label={t('common.close')} variant="secondary" onPress={onClose} testID="manageMaterial.done" />;
  }

  const sheetTitle =
    mode === 'rename'
      ? t('materials.teacher.manage.renameTitle')
      : mode === 'delete'
        ? t('materials.teacher.manage.deleteTitle')
        : material?.title;

  return (
    <BottomSheet
      visible={!!material}
      onClose={onClose}
      title={sheetTitle}
      variant={mode === 'rename' ? 'full' : 'auto'}
      footer={footer}
      testID="manageMaterial"
    >
      <View style={{ gap: theme.space[3] }}>
        {mode === 'menu' ? (
          <Text variant="caption" color="textMuted">
            {group}
          </Text>
        ) : null}
        {content}
      </View>
    </BottomSheet>
  );
}
