// #76 Create exam (prototype T createExam @2275 / addExam @2284). Title, class, question type (MCQ | Essay | Mixed),
// number of questions, an optional date and the optional exam document and answer key (PDF, uploaded first as purposes
// examPaper / answerKey). "Multiple-choice questions are auto-graded; essay questions are graded manually." Always saved
// as a draft: publishing needs the document and, except for an essay, the answer key (#77). Server field errors (422)
// land on their field.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey, isAppError } from '@skl/shared/api/errors';
import type { LocalFile } from '@skl/shared/api/files';
import { EXAM_QUESTIONS_MAX, EXAM_TITLE_MAX, type TeacherExamType } from '@skl/shared/api/types/exams';
import { SelectField } from '@skl/shared/components/inputs/SelectField';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { SegmentedControl } from '@skl/shared/components/primitives/SegmentedControl';
import { Text } from '@skl/shared/components/primitives/Text';
import { TextField } from '@skl/shared/components/primitives/TextField';
import { useCmsConfig } from '@skl/shared/features/config/api';
import { useCreateExam } from '@skl/shared/features/exams/api';
import { useTeacherClasses } from '@skl/shared/features/teacherClasses/api';
import { useRole } from '@skl/shared/hooks/useRole';
import { useNow } from '@skl/shared/hooks/useNow';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import { addSchoolDays, beirutDay, formatDay, weekdayIndex } from '@skl/shared/utils/dates';
import { haptics } from '@skl/shared/utils/haptics';
import { PdfField } from './PdfField';

const TYPES: TeacherExamType[] = ['mcq', 'essay', 'mixed'];
const NO_DATE = 'none';
const DAY_CHOICES = 40;
/** EXAM_QUESTIONS_MAX (200) has three digits. */
const QUESTIONS_DIGITS = String(EXAM_QUESTIONS_MAX).length;

type Field = 'title' | 'classId' | 'questions' | 'paper' | 'key';
type Errors = Partial<Record<Field, string>>;

/** Today and the school days after it (Mon–Fri): the dates an exam can be set to. */
export function examDays(now: Date, count: number): string[] {
  const out: string[] = [];
  let day = beirutDay(now);
  while (out.length < count) {
    if (weekdayIndex(day) < 5) {
      out.push(day);
    }
    day = addSchoolDays(day, 1);
  }
  return out;
}

export interface CreateExamSheetProps {
  visible: boolean;
  onClose: () => void;
  /** Called after a successful create. */
  onCreated?: () => void;
}

export function CreateExamSheet({ visible, onClose, onCreated }: CreateExamSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const role = useRole();
  const now = useNow();
  const classes = useTeacherClasses('all');
  const termId = useCmsConfig(role, language).data?.academicConfig.activeTermId;
  const create = useCreateExam();
  const days = useMemo(() => examDays(now, DAY_CHOICES), [now]);

  const [title, setTitle] = useState('');
  const [classId, setClassId] = useState<string | null>(null);
  const [type, setType] = useState<TeacherExamType>('mcq');
  const [questions, setQuestions] = useState('10');
  const [date, setDate] = useState<string>(NO_DATE);
  const [paper, setPaper] = useState<LocalFile | null>(null);
  const [answerKey, setAnswerKey] = useState<LocalFile | null>(null);
  const [errors, setErrors] = useState<Errors>({});

  // Fresh values each time the sheet opens (not on a refetch while it is open: that would wipe the typing).
  const wasVisible = useRef(false);
  useEffect(() => {
    const opened = visible && !wasVisible.current;
    wasVisible.current = visible;
    if (opened) {
      setTitle('');
      setClassId(classes.data?.classes[0]?.classCourseId ?? null);
      setType('mcq');
      setQuestions('10');
      setDate(NO_DATE);
      setPaper(null);
      setAnswerKey(null);
      setErrors({});
    }
  }, [visible, classes.data]);

  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);

  const submit = () => {
    const next: Errors = {};
    const name = title.trim();
    const count = Number(questions);
    if (!name) {
      next.title = t('examsT.sheet.needTitle');
    }
    if (!classId) {
      next.classId = t('examsT.sheet.needClass');
    }
    if (!Number.isInteger(count) || count < 1 || count > EXAM_QUESTIONS_MAX) {
      next.questions = t('examsT.sheet.needQuestions');
    }
    setErrors(next);
    if (Object.keys(next).length || !classId || !termId) {
      haptics.error();
      return;
    }
    create.mutate(
      { classId: (classes.data?.classes ?? []).find(c => c.classCourseId === classId)?.classId ?? classId, title: name, type, questionCount: count, termId, ...(date !== NO_DATE ? { date } : {}), paper, answerKey },
      {
        onSuccess: () => {
          haptics.light();
          toast.show({ tone: 'success', message: t('examsT.sheet.created') });
          onCreated?.();
          onClose();
        },
        onError: e => {
          haptics.error();
          const fields = isAppError(e) && e.status === 422 ? e.errors : undefined;
          if (fields && (fields.title || fields.questionCount || fields.classId)) {
            setErrors({
              title: fields.title ? t('examsT.sheet.needTitle') : undefined,
              questions: fields.questionCount ? t('examsT.sheet.needQuestions') : undefined,
              classId: fields.classId ? t('examsT.sheet.needClass') : undefined,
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
      title={t('examsT.sheet.title')}
      variant="full"
      footer={
        <Button
          label={t('examsT.sheet.submit')}
          icon="plus"
          onPress={submit}
          loading={create.isPending}
          disabled={create.isPending || !termId}
          testID="createExam.submit"
        />
      }
      testID="createExam"
    >
      <View style={{ gap: theme.space[4] }}>
        <TextField
          label={t('examsT.sheet.titleLabel')}
          value={title}
          onChange={setTitle}
          placeholder={t('examsT.sheet.titlePlaceholder')}
          maxLength={EXAM_TITLE_MAX}
          error={errors.title}
          requirement="required"
          testID="createExam.name"
        />
        <SelectField
          label={t('examsT.sheet.classLabel')}
          options={(classes.data?.classes ?? []).map(c => ({ key: c.classCourseId, label: `${ltr(c.group)} · ${c.subjectName}` }))}
          value={classId}
          onChange={setClassId}
          error={errors.classId}
          requirement="required"
          testID="createExam.class"
        />
        <View style={{ gap: theme.space[2] }}>
          <Text variant="bodySmall" weight={700}>
            {t('examsT.sheet.typeLabel')}
          </Text>
          <SegmentedControl
            kind="radio"
            segments={TYPES.map(k => ({ key: k, label: t(`examsT.type.${k}`) }))}
            value={type}
            onChange={setType}
            accessibilityLabel={t('examsT.sheet.typeLabel')}
            testID="createExam.type"
          />
        </View>
        <TextField
          label={t('examsT.sheet.questionsLabel')}
          value={questions}
          onChange={v => setQuestions(v.replace(/\D/g, '').slice(0, QUESTIONS_DIGITS))}
          keyboardType="number-pad"
          error={errors.questions}
          requirement="required"
          testID="createExam.questions"
        />
        <SelectField
          label={t('examsT.sheet.dateLabel')}
          options={[
            { key: NO_DATE, label: t('examsT.noDate') },
            ...days.map(d => ({ key: d, label: ltr(formatDay(d, language, 'medium')) })),
          ]}
          value={date}
          onChange={setDate}
          testID="createExam.date"
        />
        <PdfField
          label={t('examsT.sheet.paperLabel')}
          prompt={t('examsT.sheet.paperPrompt')}
          purpose="examPaper"
          file={paper}
          onChange={setPaper}
          disabled={create.isPending}
          uploading={create.isPending && !!paper}
          testID="createExam.paper"
        />
        <PdfField
          label={t('examsT.sheet.keyLabel')}
          prompt={t('examsT.sheet.keyPrompt')}
          purpose="answerKey"
          file={answerKey}
          onChange={setAnswerKey}
          disabled={create.isPending}
          uploading={create.isPending && !!answerKey}
          testID="createExam.key"
        />
        <Card>
          <Text variant="bodySmall" color="textMuted">
            {t('examsT.sheet.info')}
          </Text>
        </Card>
      </View>
    </BottomSheet>
  );
}
