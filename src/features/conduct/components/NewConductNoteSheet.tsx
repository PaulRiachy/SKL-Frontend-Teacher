// #71 New conduct note (prototype T `newConduct` @2437, `cdPickType` @2446, `saveConduct` @2447; C36, ADR-044).
// Top to bottom: the student (the prototype's one grouped list is a class and a student here, so a long roster
// stays readable), the type (Positive, Concern, Warning, Detention), the category (one list, whatever the type),
// the note and "Notify parent" (off for Positive, on for the others; picking a type sets it again, then the
// teacher can flip it). The only prototype check is "write a short note first"; the server's 422 field errors
// land on their field and a student outside the teacher's classes gives 403.
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey, isAppError } from '@skl/shared/api/errors';
import { CONDUCT_TEXT_MAX, CONDUCT_TYPES, defaultNotifyParent, type ConductNoteType } from '@skl/shared/api/types/conduct';
import { ErrorState } from '@skl/shared/components/feedback/ErrorState';
import { SelectField } from '@skl/shared/components/inputs/SelectField';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Text } from '@skl/shared/components/primitives/Text';
import { TextArea } from '@skl/shared/components/primitives/TextArea';
import { Toggle } from '@skl/shared/components/primitives/Toggle';
import { useCreateConductNote } from '@skl/shared/features/conduct/api';
import { useClassDetail, useTeacherClasses } from '@skl/shared/features/teacherClasses/api';
import { useTheme } from '@skl/shared/theme';
import { haptics } from '@skl/shared/utils/haptics';

/** The prototype's `CD_CATS`: one list for every type. The server stores the English label (ADR-044). */
export const CONDUCT_CATEGORIES = [
  { key: 'participation', value: 'Participation' },
  { key: 'homework', value: 'Homework' },
  { key: 'behaviour', value: 'Behaviour' },
  { key: 'punctuality', value: 'Punctuality' },
  { key: 'uniform', value: 'Uniform' },
  { key: 'phoneUse', value: 'Phone use' },
] as const;

type Field = 'student' | 'category' | 'text';
type Errors = Partial<Record<Field, string>>;

export interface NewConductNoteSheetProps {
  visible: boolean;
  /** The class to start on (the screen's class filter, or the class the student sheet came from). */
  defaultClassId?: string;
  /** A student chosen already (from a student's profile). */
  defaultStudentId?: string;
  onClose: () => void;
}

export function NewConductNoteSheet({ visible, defaultClassId, defaultStudentId, onClose }: NewConductNoteSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const toast = useToast();
  const create = useCreateConductNote();
  const classes = useTeacherClasses('all');

  const [classId, setClassId] = useState<string | null>(null);
  const [studentId, setStudentId] = useState<string | null>(null);
  const [type, setType] = useState<ConductNoteType>('positive');
  const [category, setCategory] = useState<string | null>(CONDUCT_CATEGORIES[0].key);
  const [text, setText] = useState('');
  const [notify, setNotify] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const detail = useClassDetail(visible ? (classId ?? undefined) : undefined);

  // Fresh values each time the sheet opens, not on a refetch while it is open (that would wipe the typing).
  const wasVisible = useRef(false);
  useEffect(() => {
    const opened = visible && !wasVisible.current;
    wasVisible.current = visible;
    if (opened) {
      setClassId(defaultClassId ?? classes.data?.classes[0]?.classId ?? null);
      setStudentId(defaultStudentId ?? null);
      setType('positive');
      setCategory(CONDUCT_CATEGORIES[0].key);
      setText('');
      setNotify(defaultNotifyParent('positive'));
      setErrors({});
    }
  }, [visible, defaultClassId, defaultStudentId, classes.data]);

  const seen = new Set<string>();
  const classOptions = (classes.data?.classes ?? [])
    .filter(c => !seen.has(c.classId) && !!seen.add(c.classId))
    .map(c => ({ key: c.classId, label: c.group }));
  const studentOptions = (detail.data?.students ?? []).map(s => ({ key: s.studentId, label: s.fullName }));

  const pickType = (next: ConductNoteType) => {
    setType(next);
    // The prototype's cdPickType: the switch follows the type; a manual flip after it stays.
    setNotify(defaultNotifyParent(next));
  };

  const submit = () => {
    const next: Errors = {};
    const note = text.trim();
    if (!studentId) {
      next.student = t('newConduct.needStudent');
    }
    if (!note) {
      next.text = t('newConduct.needText');
    }
    setErrors(next);
    if (Object.keys(next).length || !studentId) {
      haptics.error();
      return;
    }
    const value = CONDUCT_CATEGORIES.find(c => c.key === category)?.value ?? CONDUCT_CATEGORIES[0].value;
    create.mutate(
      { studentId, type, category: value, text: note, notifyParent: notify },
      {
        onSuccess: () => {
          haptics.light();
          toast.show({ tone: 'success', message: t(notify ? 'newConduct.savedNotified' : 'newConduct.saved') });
          onClose();
        },
        onError: e => {
          haptics.error();
          const fields = isAppError(e) && e.status === 422 ? e.errors : undefined;
          if (fields && (fields.studentId || fields.category || fields.text || fields.type)) {
            const mapped: Errors = {
              student: fields.studentId ? t('newConduct.needStudent') : undefined,
              text: fields.text ? t('newConduct.needText') : undefined,
            };
            setErrors(mapped);
            if (!mapped.student && !mapped.text) {
              // Only the type or category failed: no field shows it, so say it.
              toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
            }
          } else {
            toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
          }
        },
      },
    );
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('newConduct.title')}
      variant="full"
      footer={
        <Button
          label={t('newConduct.save')}
          icon="check"
          onPress={submit}
          loading={create.isPending}
          disabled={create.isPending}
          testID="newConduct.submit"
        />
      }
      testID="newConductSheet"
    >
      <View style={{ gap: theme.space[4] }}>
        {classes.isError ? (
          <ErrorState compact error={classes.error} onRetry={() => classes.refetch()} retrying={classes.isFetching} testID="newConduct.error" />
        ) : detail.isError ? (
          <ErrorState compact error={detail.error} onRetry={() => detail.refetch()} retrying={detail.isFetching} testID="newConduct.rosterError" />
        ) : null}
        {classOptions.length === 0 && !classes.isLoading && !classes.isError ? (
          <Text variant="caption" color="textMuted" testID="newConduct.noClasses">
            {t('newConduct.noClasses')}
          </Text>
        ) : null}
        <SelectField
          label={t('newConduct.class')}
          options={classOptions}
          value={classId}
          onChange={id => {
            setClassId(id);
            setStudentId(null);
          }}
          disabled={create.isPending}
          testID="newConduct.class"
        />
        <SelectField
          label={t('newConduct.student')}
          options={studentOptions}
          value={studentId}
          onChange={id => {
            setStudentId(id);
            setErrors(e => ({ ...e, student: undefined }));
          }}
          error={errors.student}
          requirement="required"
          disabled={create.isPending || !classId}
          testID="newConduct.student"
        />
        <SelectField
          label={t('newConduct.type')}
          options={CONDUCT_TYPES.map(k => ({ key: k, label: t(`conduct.type.${k}`) }))}
          value={type}
          onChange={pickType}
          disabled={create.isPending}
          testID="newConduct.type"
        />
        <SelectField
          label={t('newConduct.category')}
          options={CONDUCT_CATEGORIES.map(c => ({ key: c.key, label: t(`newConduct.categories.${c.key}`) }))}
          value={category}
          onChange={setCategory}
          disabled={create.isPending}
          testID="newConduct.category"
        />
        <TextArea
          label={t('newConduct.note')}
          value={text}
          onChange={v => {
            setText(v);
            setErrors(e => ({ ...e, text: undefined }));
          }}
          placeholder={t('newConduct.notePlaceholder')}
          maxLength={CONDUCT_TEXT_MAX}
          error={errors.text}
          requirement="required"
          disabled={create.isPending}
          testID="newConduct.text"
        />
        <View style={[styles.row, { gap: theme.space[3] }]}>
          <View style={styles.fill}>
            <Text variant="body" weight={700}>
              {t('newConduct.notify')}
            </Text>
            <Text variant="caption" color="textMuted">
              {t('newConduct.notifyHint')}
            </Text>
          </View>
          <Toggle value={notify} onChange={setNotify} accessibilityLabel={t('newConduct.notify')} disabled={create.isPending} testID="newConduct.notify" />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  fill: { flex: 1 },
});
