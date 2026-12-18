// #63 Add agenda entry (prototype T `agAdd` @2360, `agSave` @2382; C34). One sheet, four optional parts: the lesson
// (period, topic, what was covered), homework (title + due date), a note for parents, and "Notify parents".
// C43: ONE call, `agenda.createEntry` (POST /classes/{id}/agenda/entries), carries every filled-in part (lesson,
// homework, parent note, student remark), so it is saved all-or-nothing and a retry is replayed (Idempotency-Key).
// The remark is a Positive/Concern note for one student; it is parent-notified when "Notify parents" is on or the
// tone is Concern. A note for ONE student's parents (P21) is the separate `agenda.addNote` with `studentId`.
// A teacher with two subjects in the class picks the Subject (it follows the chosen period).
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey } from '@skl/shared/api/errors';
import type { ClassAgendaEntry } from '@skl/shared/api/types/agenda';
import { AGENDA_NOTE_MAX } from '@skl/shared/api/types/agenda';
import { CONDUCT_TEXT_MAX } from '@skl/shared/api/types/conduct';
import { HOMEWORK_TITLE_MAX } from '@skl/shared/api/types/homework';
import {
  LESSON_CHAPTER_MAX,
  LESSON_COVERED_MAX,
} from '@skl/shared/api/types/lessonLog';
import { Callout } from '@skl/shared/components/feedback/Callout';
import { SelectField } from '@skl/shared/components/inputs/SelectField';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { SegmentedControl } from '@skl/shared/components/primitives/SegmentedControl';
import { Text } from '@skl/shared/components/primitives/Text';
import { TextArea } from '@skl/shared/components/primitives/TextArea';
import { TextField } from '@skl/shared/components/primitives/TextField';
import { Toggle } from '@skl/shared/components/primitives/Toggle';
import { useAddAgendaNote, useCreateAgendaEntry } from '@skl/shared/features/agenda/teacherApi';
import { useClassDetail, useCourse } from '@skl/shared/features/teacherClasses/api';
import { useNow } from '@skl/shared/hooks/useNow';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import { beirutDay, formatDay } from '@skl/shared/utils/dates';
import { haptics } from '@skl/shared/utils/haptics';
import { nextSchoolDays } from '../../homework/components/NewHomeworkSheet';

const DUE_CHOICES = 10;
/** The second offered day is chosen first (prototype `agAdd`). */
const DEFAULT_DUE_INDEX = 1;

export interface AddEntrySheetProps {
  visible: boolean;
  classId: string;
  /** "EB9 B". */
  group: string;
  /** The course the teacher came from (subject of a two-subject class). */
  classCourseId?: string;
  /** The day being edited (YYYY-MM-DD). */
  date: string;
  /** The caller's own lessons of that day that ended (the periods they can log). */
  entries: ClassAgendaEntry[];
  /** Open on this period (from "Log now"). */
  period?: number;
  onClose: () => void;
}

type Tone = 'positive' | 'concern';

export function AddEntrySheet({
  visible,
  classId,
  group,
  classCourseId,
  date,
  entries,
  period,
  onClose,
}: AddEntrySheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const now = useNow();
  const today = beirutDay(now);
  const createEntry = useCreateAgendaEntry(classId);
  const addNote = useAddAgendaNote(classId);
  const { courses, course: openedCourse } = useCourse(classId, classCourseId);
  const roster = useClassDetail(visible ? classId : undefined, undefined, openedCourse?.classCourseId);
  const dueDays = useMemo(() => nextSchoolDays(now, DUE_CHOICES), [now]);

  const lessons = useMemo(
    () => entries.filter(e => e.mine && !e.laterToday),
    [entries],
  );
  const [periodKey, setPeriodKey] = useState<string | null>(null);
  const [topic, setTopic] = useState('');
  const [covered, setCovered] = useState('');
  const [hwTitle, setHwTitle] = useState('');
  const [due, setDue] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [noteStudent, setNoteStudent] = useState<string | null>(null);
  const [courseKey, setCourseKey] = useState<string | null>(null);
  const [notify, setNotify] = useState(true);
  const [remarkStudent, setRemarkStudent] = useState<string | null>(null);
  const [tone, setTone] = useState<Tone>('positive');
  const [remark, setRemark] = useState('');
  const [busy, setBusy] = useState(false);
  /** A retry after a failed save must not write the student note twice. */
  const noteDone = useRef(false);

  // Fresh values each time the sheet opens, not on a refetch while it is open (that would wipe the typing).
  const wasVisible = useRef(false);
  useEffect(() => {
    const opened = visible && !wasVisible.current;
    wasVisible.current = visible;
    if (opened) {
      const first =
        lessons.find(e => e.period === period) ??
        lessons.find(e => e.status === 'notLogged') ??
        lessons[0];
      setPeriodKey(first ? String(first.period) : null);
      setTopic(first?.topic ?? '');
      setCovered('');
      setHwTitle('');
      setDue(dueDays[DEFAULT_DUE_INDEX] ?? null);
      setNote('');
      setNoteStudent(null);
      setCourseKey(courseOfEntry(first) ?? openedCourse?.classCourseId ?? courses[0]?.classCourseId ?? null);
      setNotify(true);
      setRemarkStudent(null);
      setTone('positive');
      setRemark('');
      noteDone.current = false;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, lessons, period, dueDays]);

  const label = (d: string) => {
    const s = formatDay(d, language, 'medium');
    return language === 'ar' ? isoLTR(s) : s;
  };

  /** The course whose subject is taught in that period (two-subject classes). */
  function courseOfEntry(e?: ClassAgendaEntry): string | undefined {
    return e?.subjectCode ? courses.find(c => c.subjectCode === e.subjectCode)?.classCourseId : undefined;
  }

  const pickPeriod = (key: string) => {
    setPeriodKey(key);
    const found = courseOfEntry(lessons.find(e => String(e.period) === key));
    if (found) {
      setCourseKey(found);
    }
    // The period's existing topic, or empty (prototype `agPrefill`).
    setTopic(lessons.find(e => String(e.period) === key)?.topic ?? '');
  };

  const submit = async () => {
    const wantLesson = !!periodKey && !!topic.trim();
    const wantHomework = !!hwTitle.trim() && !!due;
    const wantNote = !!note.trim();
    const wantRemark = !!remarkStudent && !!remark.trim();
    if (remarkStudent && !remark.trim()) {
      haptics.error();
      toast.show({ tone: 'error', message: t('classAgenda.addSheet.needRemark') });
      return;
    }
    if (!wantLesson && !wantHomework && !wantNote && !wantRemark) {
      haptics.error();
      toast.show({ tone: 'error', message: t('classAgenda.addSheet.empty') });
      return;
    }
    const separateNote = wantNote && !!noteStudent;
    setBusy(true);
    try {
      if (separateNote && !noteDone.current) {
        await addNote.mutateAsync({
          date,
          text: note.trim(),
          notifyParents: notify,
          studentId: noteStudent ?? undefined,
          classCourseId: courseKey ?? undefined,
        });
        noteDone.current = true;
      }
      if (wantLesson || wantHomework || (wantNote && !separateNote) || wantRemark) {
        await createEntry.mutateAsync({
          date,
          notifyParents: notify,
          classCourseId: courseKey,
          ...(wantLesson
            ? { period: Number(periodKey), chapter: topic.trim(), covered: covered.trim() || topic.trim() }
            : {}),
          ...(wantHomework && due ? { homework: { title: hwTitle.trim(), dueDate: due } } : {}),
          ...(wantNote && !separateNote ? { parentNote: note.trim() } : {}),
          ...(wantRemark && remarkStudent ? { remark: { studentId: remarkStudent, type: tone, text: remark.trim() } } : {}),
        });
      }
      haptics.light();
      toast.show({
        tone: 'success',
        message: t(
          notify
            ? 'classAgenda.addSheet.savedNotified'
            : 'classAgenda.addSheet.saved',
        ),
      });
      onClose();
    } catch (e) {
      haptics.error();
      const message =
        noteDone.current
          ? `${t('classAgenda.addSheet.partial')} ${t(errorMessageKey(e))}`
          : t(errorMessageKey(e));
      toast.show({ tone: 'error', message });
    } finally {
      setBusy(false);
    }
  };

  const past = date <= today;
  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('classAgenda.addSheet.title')}
      variant="full"
      footer={
        <Button
          label={t('classAgenda.addSheet.save')}
          onPress={submit}
          loading={busy}
          disabled={busy}
          testID="addEntry.submit"
        />
      }
      testID="addEntry"
    >
      <View style={{ gap: theme.space[4] }}>
        <Text variant="caption" color="textMuted">
          {t('classAgenda.addSheet.subtitle', { group, date: label(date) })}
        </Text>
        {courses.length > 1 ? (
          <SelectField
            label={t('classAgenda.addSheet.subject')}
            options={courses.map(c => ({ key: c.classCourseId, label: c.subjectName }))}
            value={courseKey}
            onChange={setCourseKey}
            testID="addEntry.subject"
          />
        ) : null}
        {lessons.length > 0 ? (
          <>
            <SelectField
              label={t('classAgenda.addSheet.period')}
              options={lessons.map(e => ({
                key: String(e.period),
                label: t('classAgenda.addSheet.periodOption', {
                  period: e.period,
                  subject: e.subject,
                }),
              }))}
              value={periodKey}
              onChange={pickPeriod}
              testID="addEntry.period"
            />
            <TextField
              label={t('classAgenda.addSheet.topic')}
              value={topic}
              onChange={setTopic}
              placeholder={t('classAgenda.addSheet.topicPlaceholder')}
              maxLength={LESSON_CHAPTER_MAX}
              testID="addEntry.topic"
            />
            <TextArea
              label={t('classAgenda.addSheet.covered')}
              value={covered}
              onChange={setCovered}
              placeholder={t('classAgenda.addSheet.coveredPlaceholder')}
              maxLength={LESSON_COVERED_MAX}
              testID="addEntry.covered"
            />
          </>
        ) : (
          <Callout
            tone="info"
            title={t(
              past
                ? 'classAgenda.addSheet.noLessonPast'
                : 'classAgenda.addSheet.noLessonFuture',
            )}
            testID="addEntry.noLesson"
          />
        )}
        <Text variant="overline" color="textMuted" accessibilityRole="header">
          {t('classAgenda.addSheet.homework')}
        </Text>
        <View style={[styles.row, { gap: theme.space[3] }]}>
          <View style={styles.title}>
            <TextField
              label={t('classAgenda.addSheet.hwTitle')}
              value={hwTitle}
              onChange={setHwTitle}
              placeholder={t('classAgenda.addSheet.hwPlaceholder')}
              maxLength={HOMEWORK_TITLE_MAX}
              testID="addEntry.hwTitle"
            />
          </View>
          <View style={styles.due}>
            <SelectField
              label={t('classAgenda.addSheet.hwDue')}
              options={dueDays.map(d => ({ key: d, label: label(d) }))}
              value={due}
              onChange={setDue}
              testID="addEntry.hwDue"
            />
          </View>
        </View>
        <TextArea
          label={t('classAgenda.addSheet.note')}
          value={note}
          onChange={setNote}
          placeholder={t('classAgenda.addSheet.notePlaceholder')}
          maxLength={AGENDA_NOTE_MAX}
          testID="addEntry.note"
        />
        {note.trim() ? (
          <SelectField
            label={t('classAgenda.addSheet.noteFor')}
            options={[
              { key: '', label: t('classAgenda.addSheet.noteWholeClass') },
              ...(roster.data?.students ?? []).map(s => ({ key: s.studentId, label: s.fullName })),
            ]}
            value={noteStudent ?? ''}
            onChange={k => setNoteStudent(k || null)}
            testID="addEntry.noteStudent"
          />
        ) : null}
        <Text variant="overline" color="textMuted" accessibilityRole="header">
          {t('classAgenda.addSheet.remark')}
        </Text>
        <SelectField
          label={t('classAgenda.addSheet.remarkStudent')}
          options={[
            { key: '', label: t('classAgenda.addSheet.remarkNone') },
            ...(roster.data?.students ?? []).map(s => ({ key: s.studentId, label: s.fullName })),
          ]}
          value={remarkStudent ?? ''}
          onChange={k => setRemarkStudent(k || null)}
          testID="addEntry.remarkStudent"
        />
        {remarkStudent ? (
          <>
            <SegmentedControl
              kind="radio"
              segments={[
                { key: 'positive', label: t('classAgenda.addSheet.tonePositive') },
                { key: 'concern', label: t('classAgenda.addSheet.toneConcern') },
              ]}
              value={tone}
              onChange={setTone}
              accessibilityLabel={t('classAgenda.addSheet.remark')}
              testID="addEntry.remarkTone"
            />
            <TextArea
              label={t('classAgenda.addSheet.remark')}
              value={remark}
              onChange={setRemark}
              placeholder={t('classAgenda.addSheet.remarkPlaceholder')}
              maxLength={CONDUCT_TEXT_MAX}
              testID="addEntry.remarkText"
            />
          </>
        ) : null}
        <View style={[styles.row, styles.center, { gap: theme.space[3] }]}>
          <View style={styles.title}>
            <Text variant="body" weight={700}>
              {t('classAgenda.addSheet.notify')}
            </Text>
            <Text variant="caption" color="textMuted">
              {t('classAgenda.addSheet.notifyHint')}
            </Text>
          </View>
          <Toggle
            value={notify}
            onChange={setNotify}
            accessibilityLabel={t('classAgenda.addSheet.notify')}
            testID="addEntry.notify"
          />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  center: { alignItems: 'center' },
  title: { flex: 3 },
  due: { flex: 2 },
});
