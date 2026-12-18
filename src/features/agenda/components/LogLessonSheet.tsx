// #66 Log lesson (prototype T `logLesson` @2454, `saveLesson` @2466; C34). From a row ("Log now" / an existing lesson)
// the class, day and period are fixed; from "+" the teacher picks them. Chapter and "what was covered" are required
// (#78 upsert); chips quick-fill the chapter from the class's recent ones; the optional "Homework given" with
// "Also add to homework list" then creates a homework due in 3 school days (#33). Server field errors land on their field.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey, isAppError } from '@skl/shared/api/errors';
import { HOMEWORK_TITLE_MAX } from '@skl/shared/api/types/homework';
import {
  LESSON_CHAPTER_MAX,
  LESSON_COVERED_MAX,
} from '@skl/shared/api/types/lessonLog';
import { SelectField } from '@skl/shared/components/inputs/SelectField';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { FilterChips } from '@skl/shared/components/primitives/FilterChips';
import { Text } from '@skl/shared/components/primitives/Text';
import { TextArea } from '@skl/shared/components/primitives/TextArea';
import { TextField } from '@skl/shared/components/primitives/TextField';
import { Toggle } from '@skl/shared/components/primitives/Toggle';
import { useCreateHomework } from '@skl/shared/features/homework/api';
import { useSaveLesson } from '@skl/shared/features/lessonLog/api';
import { useTeacherClasses } from '@skl/shared/features/teacherClasses/api';
import { useNow } from '@skl/shared/hooks/useNow';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import {
  addSchoolDays,
  beirutDay,
  formatDay,
  weekdayIndex,
} from '@skl/shared/utils/dates';
import { haptics } from '@skl/shared/utils/haptics';
import { nextSchoolDays } from '../../homework/components/NewHomeworkSheet';
import { useRecentChapters } from './useRecentChapters';

const PERIODS = [1, 2, 3, 4, 5, 6, 7];
const DATE_CHOICES = 8;
const HOMEWORK_DUE_IN = 3;
const HOMEWORK_MAX_MARK = 10;

export interface LessonSlot {
  classId: string;
  date: string;
  period: number;
  chapter?: string | null;
  covered?: string | null;
}

export interface LogLessonSheetProps {
  visible: boolean;
  /** A slot from a row: class, day and period are fixed. Null = a new entry (the teacher picks them). */
  slot: LessonSlot | null;
  /** The class chosen first for a new entry (the screen's filter). */
  defaultClassId?: string;
  onClose: () => void;
}

type Field = 'chapter' | 'covered';

/** The last school days up to today, newest first. */
function recentSchoolDays(today: string, count: number): string[] {
  const out: string[] = [];
  for (let d = today; out.length < count; d = addSchoolDays(d, -1)) {
    if (weekdayIndex(d) < 5) {
      out.push(d);
    }
  }
  return out;
}

export function LogLessonSheet({
  visible,
  slot,
  defaultClassId,
  onClose,
}: LogLessonSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const now = useNow();
  const today = beirutDay(now);
  const save = useSaveLesson();
  const createHomework = useCreateHomework();
  const classes = useTeacherClasses('all');
  const days = useMemo(() => recentSchoolDays(today, DATE_CHOICES), [today]);

  const [classId, setClassId] = useState<string | null>(null);
  const [date, setDate] = useState<string | null>(null);
  const [period, setPeriod] = useState<string | null>(null);
  const [chapter, setChapter] = useState('');
  const [covered, setCovered] = useState('');
  const [homework, setHomework] = useState('');
  const [addHomework, setAddHomework] = useState(false);
  const [courseKey, setCourseKey] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const [busy, setBusy] = useState(false);
  const chapters = useRecentChapters(classId ?? undefined, visible);

  // Fresh values each time the sheet opens, not on a refetch while it is open (that would wipe the typing).
  const wasVisible = useRef(false);
  useEffect(() => {
    const opened = visible && !wasVisible.current;
    wasVisible.current = visible;
    if (opened) {
      setClassId(
        slot?.classId ??
          defaultClassId ??
          classes.data?.classes[0]?.classId ??
          null,
      );
      setDate(slot?.date ?? days[0] ?? null);
      setPeriod(slot ? String(slot.period) : '2');
      setChapter(slot?.chapter ?? '');
      setCovered(slot?.covered ?? '');
      setHomework('');
      setAddHomework(false);
      setCourseKey(null);
      setErrors({});
    }
  }, [visible, slot, defaultClassId, classes.data, days]);

  const dayLabel = (d: string) => {
    const s = formatDay(d, language, 'medium');
    return language === 'ar' ? isoLTR(s) : s;
  };
  const classCourses = (classes.data?.classes ?? []).filter(c => c.classId === classId);
  const hwCourse = classCourses.find(c => c.classCourseId === courseKey) ?? classCourses[0];
  const classOptions = (classes.data?.classes ?? []).filter((c, i, all) => all.findIndex(x => x.classId === c.classId) === i).map(c => ({
    key: c.classId,
    label: language === 'ar' ? isoLTR(c.group) : c.group,
  }));
  const fixed = !!slot;

  const submit = async () => {
    const next: Partial<Record<Field, string>> = {};
    if (!chapter.trim()) {
      next.chapter = t('lessonLog.sheet.chapterRequired');
    }
    if (!covered.trim()) {
      next.covered = t('lessonLog.sheet.coveredRequired');
    }
    setErrors(next);
    if (Object.keys(next).length || !classId || !date || !period) {
      haptics.error();
      if (!Object.keys(next).length) {
        // The class list has not loaded yet: say so instead of doing nothing.
        toast.show({ tone: 'error', message: t('errors.UNKNOWN') });
      }
      return;
    }
    setBusy(true);
    try {
      await save.mutateAsync({
        classId,
        date,
        period: Number(period),
        chapter: chapter.trim(),
        covered: covered.trim(),
      });
    } catch (e) {
      setBusy(false);
      haptics.error();
      const fields = isAppError(e) && e.status === 422 ? e.errors : undefined;
      if (fields && (fields.chapter || fields.covered)) {
        setErrors({
          chapter: fields.chapter?.[0],
          covered: fields.covered?.[0],
        });
      } else {
        toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
      }
      return;
    }
    let homeworkAdded = false;
    let homeworkFailed = false;
    if (addHomework && homework.trim()) {
      try {
        await createHomework.mutateAsync({
          classId,
          subjectId: hwCourse?.subjectId ?? '',
          title: homework.trim(),
          instructions: chapter.trim(),
          dueDate: nextSchoolDays(now, HOMEWORK_DUE_IN)[HOMEWORK_DUE_IN - 1],
          maxMark: HOMEWORK_MAX_MARK,
        });
        homeworkAdded = true;
      } catch {
        homeworkFailed = true;
      }
    }
    setBusy(false);
    haptics.light();
    toast.show({
      tone: homeworkFailed ? 'error' : 'success',
      message: t(
        homeworkFailed
          ? 'lessonLog.sheet.homeworkFailed'
          : homeworkAdded
          ? 'lessonLog.sheet.savedHomework'
          : 'lessonLog.sheet.saved',
      ),
    });
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t(slot ? 'lessonLog.sheet.title' : 'lessonLog.sheet.newTitle')}
      variant="full"
      footer={
        <Button
          label={t('lessonLog.sheet.save')}
          onPress={submit}
          loading={busy}
          disabled={busy}
          testID="logLesson.submit"
        />
      }
      testID="logLesson"
    >
      <View style={{ gap: theme.space[4] }}>
        <Text variant="caption" color="textMuted">
          {t('lessonLog.sheet.subtitle')}
        </Text>
        <SelectField
          label={t('lessonLog.sheet.class')}
          options={classOptions}
          value={classId}
          onChange={setClassId}
          readOnly={fixed}
          testID="logLesson.class"
        />
        <View style={[styles.row, { gap: theme.space[3] }]}>
          <View style={styles.date}>
            <SelectField
              label={t('lessonLog.sheet.date')}
              options={(fixed && date && !days.includes(date)
                ? [date, ...days]
                : days
              ).map(d => ({ key: d, label: dayLabel(d) }))}
              value={date}
              onChange={setDate}
              readOnly={fixed}
              testID="logLesson.date"
            />
          </View>
          <View style={styles.period}>
            <SelectField
              label={t('lessonLog.sheet.period')}
              options={PERIODS.map(p => ({
                key: String(p),
                label: t('lessonLog.sheet.periodOption', { period: p }),
              }))}
              value={period}
              onChange={setPeriod}
              readOnly={fixed}
              testID="logLesson.period"
            />
          </View>
        </View>
        <TextField
          label={t('lessonLog.sheet.chapter')}
          value={chapter}
          onChange={setChapter}
          placeholder={t('lessonLog.sheet.chapterPlaceholder')}
          error={errors.chapter}
          maxLength={LESSON_CHAPTER_MAX}
          requirement="required"
          testID="logLesson.chapter"
        />
        {chapters.length > 0 ? (
          <FilterChips
            options={chapters.map(c => ({ key: c, label: c }))}
            value=""
            onChange={setChapter}
            accessibilityLabel={t('lessonLog.sheet.chapter')}
            testID="logLesson.chapters"
          />
        ) : null}
        <TextArea
          label={t('lessonLog.sheet.covered')}
          value={covered}
          onChange={setCovered}
          placeholder={t('lessonLog.sheet.coveredPlaceholder')}
          error={errors.covered}
          maxLength={LESSON_COVERED_MAX}
          requirement="required"
          testID="logLesson.covered"
        />
        <TextField
          label={t('lessonLog.sheet.homework')}
          value={homework}
          onChange={setHomework}
          placeholder={t('lessonLog.sheet.homeworkPlaceholder')}
          maxLength={HOMEWORK_TITLE_MAX}
          testID="logLesson.homework"
        />
        <View style={[styles.row, styles.center, { gap: theme.space[3] }]}>
          <View style={styles.grow}>
            <Text variant="body" weight={700}>
              {t('lessonLog.sheet.addHomework')}
            </Text>
            <Text variant="caption" color="textMuted">
              {t('lessonLog.sheet.addHomeworkHint')}
            </Text>
          </View>
          <Toggle
            value={addHomework && !!homework.trim()}
            onChange={setAddHomework}
            disabled={!homework.trim()}
            accessibilityLabel={t('lessonLog.sheet.addHomework')}
            testID="logLesson.addHomework"
          />
        </View>
        {addHomework && classCourses.length > 1 ? (
          <SelectField
            label={t('lessonLog.sheet.subject')}
            options={classCourses.map(c => ({ key: c.classCourseId, label: c.subjectName }))}
            value={hwCourse?.classCourseId ?? null}
            onChange={setCourseKey}
            testID="logLesson.subject"
          />
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  center: { alignItems: 'center' },
  grow: { flex: 1 },
  date: { flex: 3 },
  period: { flex: 2 },
});
