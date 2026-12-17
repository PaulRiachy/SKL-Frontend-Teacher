// #63 Add agenda entry (prototype T `agAdd` @2360, `agSave` @2382; C34). One sheet, four optional parts: the lesson
// (period, topic, what was covered), homework (title + due date), a note for parents, and "Notify parents".
// It calls only the endpoints for the parts that are filled in (spec #75): `lessonLog.save` (#78), `homework.create`
// (#33) and `agenda.addNote` (#75), one after the other. A part that went through is not sent again on a retry.
// The prototype's student remark is a conduct note (C36): a student, Positive or Concern, and the text; it goes
// to `conduct.create` (#89) and is parent-notified when "Notify parents" is on or the tone is Concern.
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
import { useAddAgendaNote } from '@skl/shared/features/agenda/teacherApi';
import { useCreateConductNote } from '@skl/shared/features/conduct/api';
import { useCreateHomework } from '@skl/shared/features/homework/api';
import { useSaveLesson } from '@skl/shared/features/lessonLog/api';
import { useClassDetail } from '@skl/shared/features/teacherClasses/api';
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
const DEFAULT_MAX_MARK = 10;

export interface AddEntrySheetProps {
  visible: boolean;
  classId: string;
  /** "EB9 B". */
  group: string;
  /** The day being edited (YYYY-MM-DD). */
  date: string;
  /** The caller's own lessons of that day that ended (the periods they can log). */
  entries: ClassAgendaEntry[];
  /** Open on this period (from "Log now"). */
  period?: number;
  onClose: () => void;
}

type Part = 'lesson' | 'homework' | 'note' | 'remark';
type Tone = 'positive' | 'concern';

export function AddEntrySheet({
  visible,
  classId,
  group,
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
  const saveLesson = useSaveLesson();
  const createHomework = useCreateHomework();
  const addNote = useAddAgendaNote(classId);
  const createConduct = useCreateConductNote();
  const roster = useClassDetail(visible ? classId : undefined);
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
  const [notify, setNotify] = useState(true);
  const [remarkStudent, setRemarkStudent] = useState<string | null>(null);
  const [tone, setTone] = useState<Tone>('positive');
  const [remark, setRemark] = useState('');
  const [busy, setBusy] = useState(false);
  const done = useRef(new Set<Part>());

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
      setNotify(true);
      setRemarkStudent(null);
      setTone('positive');
      setRemark('');
      done.current = new Set();
    }
  }, [visible, lessons, period, dueDays]);

  const label = (d: string) => {
    const s = formatDay(d, language, 'medium');
    return language === 'ar' ? isoLTR(s) : s;
  };

  const pickPeriod = (key: string) => {
    setPeriodKey(key);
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
    setBusy(true);
    try {
      if (wantLesson && !done.current.has('lesson')) {
        await saveLesson.mutateAsync({
          classId,
          date,
          period: Number(periodKey),
          chapter: topic.trim(),
          covered: covered.trim() || topic.trim(),
        });
        done.current.add('lesson');
      }
      if (wantHomework && due && !done.current.has('homework')) {
        await createHomework.mutateAsync({
          classId,
          title: hwTitle.trim(),
          instructions: '',
          dueDate: due,
          maxMark: DEFAULT_MAX_MARK,
        });
        done.current.add('homework');
      }
      if (wantNote && !done.current.has('note')) {
        await addNote.mutateAsync({
          date,
          text: note.trim(),
          notifyParents: notify,
        });
        done.current.add('note');
      }
      if (wantRemark && remarkStudent && !done.current.has('remark')) {
        // The prototype files it as Participation (positive) or Behaviour (concern).
        await createConduct.mutateAsync({
          studentId: remarkStudent,
          type: tone,
          category: tone === 'positive' ? 'Participation' : 'Behaviour',
          text: remark.trim(),
          notifyParent: notify || tone !== 'positive',
        });
        done.current.add('remark');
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
        done.current.size > 0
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
