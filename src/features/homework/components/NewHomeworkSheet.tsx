// #59 New homework (prototype T `newAssignment` @2214, `addHomework` @2220; C33). Title, due date (a dropdown of the
// next school days, default the third), "Out of" (default 10) and instructions. The class is fixed (the screen's
// class: "Mathematics · EB9 B" under the title). Checks before sending: a title, a due date, a mark of 1–100.
// Server field errors (422) land on their field. "Assign to class" (#33), then a toast.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey, isAppError } from '@skl/shared/api/errors';
import { validateUpload, type LocalFile } from '@skl/shared/api/files';
import type { TeacherClassRow } from '@skl/shared/api/types/teacherClasses';
import { AttachmentDropzone, type AttachmentSource } from '@skl/shared/components/inputs/AttachmentDropzone';
import { HOMEWORK_MAX_MARK_CAP, HOMEWORK_TITLE_MAX } from '@skl/shared/api/types/homework';
import { SelectField } from '@skl/shared/components/inputs/SelectField';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Text } from '@skl/shared/components/primitives/Text';
import { TextArea } from '@skl/shared/components/primitives/TextArea';
import { TextField } from '@skl/shared/components/primitives/TextField';
import { useCreateHomework } from '@skl/shared/features/homework/api';
import { useNow } from '@skl/shared/hooks/useNow';
import { PickerError, pickAttachment } from '@skl/shared/services/attachmentPicker';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import { addSchoolDays, beirutDay, formatDay, weekdayIndex } from '@skl/shared/utils/dates';
import { haptics } from '@skl/shared/utils/haptics';
import { parseDecimal } from '../../gradebook/components/AssessmentSheet';

const DEFAULT_MAX = '10';
const DUE_CHOICES = 10;
/** Which of the offered days is chosen first (the prototype's third: Thu when today is Mon). */
const DEFAULT_DUE_INDEX = 2;
const INSTRUCTIONS_MAX = 500;

export interface NewHomeworkSheetProps {
  visible: boolean;
  classId: string;
  /** The teacher's courses in this class (one per subject, C43). More than one adds a Subject dropdown. */
  courses: TeacherClassRow[];
  /** The course the teacher came from: the Subject dropdown starts on it. */
  courseId?: string;
  /** "Mathematics · EB9 B". */
  subtitle: string;
  /** The class name for the toast ("EB9 B"). */
  group: string;
  onClose: () => void;
}

type Field = 'title' | 'dueDate' | 'maxMark' | 'subject';
const MAX_FILES = 5;
type Errors = Partial<Record<Field, string>>;

/** The next school days (Mon–Fri) after today, YYYY-MM-DD. */
export function nextSchoolDays(now: Date, count: number): string[] {
  const out: string[] = [];
  let day = beirutDay(now);
  while (out.length < count) {
    day = addSchoolDays(day, 1);
    if (weekdayIndex(day) < 5) {
      out.push(day);
    }
  }
  return out;
}

export function NewHomeworkSheet({ visible, classId, courses, courseId, subtitle, group, onClose }: NewHomeworkSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const now = useNow();
  const days = useMemo(() => nextSchoolDays(now, DUE_CHOICES), [now]);
  const create = useCreateHomework();

  const [title, setTitle] = useState('');
  const [due, setDue] = useState<string | null>(null);
  const [max, setMax] = useState(DEFAULT_MAX);
  const [instructions, setInstructions] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [course, setCourse] = useState<string | null>(null);
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [fileError, setFileError] = useState<string | undefined>();

  // Fresh values each time the sheet opens, not on a refetch while it is open (that would wipe the typing).
  const wasVisible = useRef(false);
  useEffect(() => {
    const opened = visible && !wasVisible.current;
    wasVisible.current = visible;
    if (opened) {
      setTitle('');
      setDue(days[DEFAULT_DUE_INDEX] ?? null);
      setMax(DEFAULT_MAX);
      setInstructions('');
      setErrors({});
      setFiles([]);
      setFileError(undefined);
      setCourse(courseId ?? courses[0]?.classCourseId ?? null);
    }
  }, [visible, days, courseId, courses]);

  const chosen = courses.find(c => c.classCourseId === course) ?? courses[0];

  const onPick = async (source: AttachmentSource) => {
    setFileError(undefined);
    try {
      const picked = await pickAttachment(source, ['image', 'pdf'], MAX_FILES - files.length);
      const next = [...files];
      for (const f of picked) {
        const invalid = validateUpload(f, 'homework');
        if (invalid) {
          setFileError(t(errorMessageKey(invalid)));
          continue;
        }
        next.push(f);
      }
      setFiles(next.slice(0, MAX_FILES));
    } catch (e) {
      setFileError(t(e instanceof PickerError && e.reason === 'cameraUnavailable' ? 'attachments.cameraDenied' : 'attachments.pickFailed'));
    }
  };

  const dueLabel = (d: string) => {
    const s = formatDay(d, language, 'medium');
    return language === 'ar' ? isoLTR(s) : s;
  };

  const submit = () => {
    const next: Errors = {};
    const name = title.trim();
    const maxMark = parseDecimal(max);
    if (!name) {
      next.title = t('homeworkReview.sheet.nameRequired');
    }
    if (!due) {
      next.dueDate = t('homeworkReview.sheet.dueRequired');
    }
    if (!(maxMark >= 1) || maxMark > HOMEWORK_MAX_MARK_CAP) {
      next.maxMark = t('homeworkReview.sheet.maxInvalid');
    }
    if (!chosen?.subjectId) {
      next.subject = t('homeworkReview.sheet.subject');
    }
    setErrors(next);
    if (Object.keys(next).length || !due || !chosen?.subjectId) {
      haptics.error();
      return;
    }
    create.mutate(
      { classId, subjectId: chosen.subjectId, title: name, instructions: instructions.trim(), dueDate: due, maxMark, files },
      {
        onSuccess: () => {
          haptics.light();
          toast.show({ tone: 'success', message: t('homeworkReview.sheet.assigned', { group }) });
          onClose();
        },
        onError: e => {
          haptics.error();
          const fields = isAppError(e) && e.status === 422 ? e.errors : undefined;
          if (fields && (fields.title || fields.dueDate || fields.maxMark || fields.subjectId)) {
            setErrors({
              subject: fields.subjectId?.[0],
              title: fields.title?.[0],
              dueDate: fields.dueDate?.[0],
              maxMark: fields.maxMark?.[0],
            });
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
      title={t('homeworkReview.sheet.newTitle')}
      variant="full"
      footer={
        <Button
          label={t('homeworkReview.sheet.assign')}
          onPress={submit}
          loading={create.isPending}
          disabled={create.isPending}
          testID="newHomework.submit"
        />
      }
      testID="newHomework"
    >
      <View style={{ gap: theme.space[4] }}>
        <Text variant="caption" color="textMuted">
          {subtitle}
        </Text>
        {courses.length > 1 ? (
          <SelectField
            label={t('homeworkReview.sheet.subject')}
            options={courses.map(c => ({ key: c.classCourseId, label: c.subjectName }))}
            value={chosen?.classCourseId ?? null}
            onChange={setCourse}
            error={errors.subject}
            testID="newHomework.subject"
          />
        ) : null}
        <TextField
          label={t('homeworkReview.sheet.name')}
          value={title}
          onChange={setTitle}
          placeholder={t('homeworkReview.sheet.namePlaceholder')}
          error={errors.title}
          maxLength={HOMEWORK_TITLE_MAX}
          requirement="required"
          testID="newHomework.name"
        />
        <View style={[styles.row, { gap: theme.space[3] }]}>
          <View style={styles.due}>
            <SelectField
              label={t('homeworkReview.sheet.due')}
              options={days.map(d => ({ key: d, label: dueLabel(d) }))}
              value={due}
              onChange={setDue}
              error={errors.dueDate}
              testID="newHomework.due"
            />
          </View>
          <View style={styles.max}>
            <TextField
              label={t('homeworkReview.sheet.outOf')}
              value={max}
              onChange={setMax}
              keyboardType="decimal-pad"
              error={errors.maxMark}
              testID="newHomework.max"
            />
          </View>
        </View>
        <TextArea
          label={t('homeworkReview.sheet.instructions')}
          value={instructions}
          onChange={setInstructions}
          placeholder={t('homeworkReview.sheet.instructionsPlaceholder')}
          maxLength={INSTRUCTIONS_MAX}
          testID="newHomework.instructions"
        />
        <View style={{ gap: theme.space[2] }}>
          <Text variant="caption" color="textMuted">
            {t('homeworkReview.sheet.attach')}
          </Text>
          <AttachmentDropzone
            accept={['image', 'pdf']}
            maxFiles={MAX_FILES}
            files={files}
            onPick={onPick}
            onRemove={i => setFiles(f => f.filter((_, idx) => idx !== i))}
            uploading={create.isPending && files.length ? { uploaded: 0, total: files.length } : undefined}
            error={fileError}
            prompt={t('homeworkReview.sheet.attachPrompt')}
            disabled={create.isPending}
            testID="newHomework.dropzone"
          />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  due: { flex: 3 },
  max: { flex: 2 },
});
