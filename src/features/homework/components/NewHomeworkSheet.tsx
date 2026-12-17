// #59 New homework (prototype T `newAssignment` @2214, `addHomework` @2220; C33). Title, due date (a dropdown of the
// next school days, default the third), "Out of" (default 10) and instructions. The class is fixed (the screen's
// class: "Mathematics · EB9 B" under the title). Checks before sending: a title, a due date, a mark of 1–100.
// Server field errors (422) land on their field. "Assign to class" (#33), then a toast.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey, isAppError } from '@skl/shared/api/errors';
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
  /** "Mathematics · EB9 B". */
  subtitle: string;
  /** The class name for the toast ("EB9 B"). */
  group: string;
  onClose: () => void;
}

type Field = 'title' | 'dueDate' | 'maxMark';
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

export function NewHomeworkSheet({ visible, classId, subtitle, group, onClose }: NewHomeworkSheetProps) {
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
    }
  }, [visible, days]);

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
    setErrors(next);
    if (Object.keys(next).length || !due) {
      haptics.error();
      return;
    }
    create.mutate(
      { classId, title: name, instructions: instructions.trim(), dueDate: due, maxMark },
      {
        onSuccess: () => {
          haptics.light();
          toast.show({ tone: 'success', message: t('homeworkReview.sheet.assigned', { group }) });
          onClose();
        },
        onError: e => {
          haptics.error();
          const fields = isAppError(e) && e.status === 422 ? e.errors : undefined;
          if (fields && (fields.title || fields.dueDate || fields.maxMark)) {
            setErrors({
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
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  due: { flex: 3 },
  max: { flex: 2 },
});
