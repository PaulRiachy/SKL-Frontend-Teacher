// #50 Roll call (spec-screens #50, §6l #69 GET / #70 PUT; prototype T `attendance` @1746; C30, ADR-038).
// Detail route of the `classes` and `attendance` stacks, params { classId, date?, period? }. Header "Attendance" /
// "Mathematics EB9 B · P2 · Mon 16 Nov". The period comes from today's teacher timetable (#17, the lessons of this
// class); with two lessons today a segmented control picks one. Then: the counts row + "All present", one
// RollCallRow per student (P/L/A/E, a minutes stepper for late) and a sticky "Submit · notify parents".
// A period that hasn't started can't be saved (422 ATTENDANCE_FUTURE_PERIOD): a callout says when it opens, the rows are
// locked. Already submitted: an info callout and "Update". Saving toasts the parent alerts sent and goes back.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from '@react-navigation/native';
import { errorMessageKey } from '@skl/shared/api/errors';
import type { RollCallResponse, RollCallStatus } from '@skl/shared/api/types/attendance';
import { MINUTES_LATE_DEFAULT } from '@skl/shared/api/types/attendance';
import type { ClassDetail } from '@skl/shared/api/types/teacherClasses';
import type { TimetableLesson } from '@skl/shared/api/types/timetable';
import { Card } from '@skl/shared/components/primitives/Card';
import { Callout } from '@skl/shared/components/feedback/Callout';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { Screen, type ScreenQuery } from '@skl/shared/components/layout/Screen';
import { AttendanceCounts } from '@skl/shared/components/domain/AttendanceCounts';
import { RollCallRow, type RollCallRowState } from '@skl/shared/components/domain/RollCallRow';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { SegmentedControl } from '@skl/shared/components/primitives/SegmentedControl';
import { Text } from '@skl/shared/components/primitives/Text';
import { useRollCall, useSaveRollCall } from '@skl/shared/features/attendance/api';
import { useClassDetail } from '@skl/shared/features/teacherClasses/api';
import { useTimetableWeek } from '@skl/shared/features/timetable/api';
import { useNow } from '@skl/shared/hooks/useNow';
import { isoLTR, isoParts } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { beirutDay, formatDay, formatTime, weekOf } from '@skl/shared/utils/dates';
import type { RollCallRouteParams } from '../routes';

interface Mark {
  status: RollCallStatus | null;
  minutesLate: number | null;
}

type Marks = Record<string, Mark>;

type Loaded =
  | { kind: 'noLesson'; detail: ClassDetail }
  | { kind: 'roll'; detail: ClassDetail; roll: RollCallResponse };

function marksOf(roll: RollCallResponse): Marks {
  return Object.fromEntries(roll.entries.map(e => [e.studentId, { status: e.status ?? null, minutesLate: e.minutesLate ?? null }]));
}

function sameMark(a: Mark | undefined, b: Mark | undefined): boolean {
  if (!a || !b) {
    return a === b;
  }
  return a.status === b.status && (a.status !== 'late' || (a.minutesLate ?? MINUTES_LATE_DEFAULT) === (b.minutesLate ?? MINUTES_LATE_DEFAULT));
}

export function RollCallScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<{ rollCall: RollCallRouteParams }, 'rollCall'>>();
  const classId = route.params?.classId;
  const now = useNow();
  const today = beirutDay(now);
  const date = route.params?.date ?? today;
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);

  const detail = useClassDetail(classId, undefined, route.params?.classCourseId);
  const week = useTimetableWeek(undefined, weekOf(date).start, { asTeacher: true });
  const group = detail.data?.group;
  const lessons = useMemo(
    () =>
      (week.data?.days.find(d => d.date === date)?.periods ?? []).filter(
        (p): p is TimetableLesson => p.type === 'period' && !!group && p.className === group,
      ),
    [week.data, date, group],
  );

  const nowTime = formatTime(now);
  const started = (start: string) => date < today || (date === today && formatTime(start) <= nowTime);
  const defaultPeriod = useMemo(() => {
    const byTime = route.params?.time ? lessons.find(l => formatTime(l.start) === formatTime(route.params!.time!)) : undefined;
    if (byTime) {
      return byTime.period;
    }
    const begun = lessons.filter(l => started(l.start));
    return (begun[begun.length - 1] ?? lessons[0])?.period;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lessons, date, today, nowTime, route.params?.time]);
  const [picked, setPicked] = useState<number | undefined>(route.params?.period);
  const period = picked ?? defaultPeriod;
  const lesson = lessons.find(l => l.period === period);

  const roll = useRollCall(classId, date, period);
  const save = useSaveRollCall();

  // Local marks: start from the server; a refetch doesn't overwrite edits that aren't saved yet.
  const [server, setServer] = useState<Marks>({});
  const [draft, setDraft] = useState<Marks>({});
  const dirtyRef = useRef(false);
  const rollKey = `${classId}|${date}|${period}`;
  const lastKey = useRef(rollKey);
  useEffect(() => {
    if (!roll.data) {
      return;
    }
    const fresh = marksOf(roll.data);
    setServer(fresh);
    if (!dirtyRef.current || lastKey.current !== rollKey) {
      setDraft(fresh);
      dirtyRef.current = false;
    }
    lastKey.current = rollKey;
  }, [roll.data, rollKey]);

  const setMark = (studentId: string, next: Partial<Mark>) => {
    dirtyRef.current = true;
    setDraft(d => {
      const prev = d[studentId] ?? { status: null, minutesLate: null };
      const merged = { ...prev, ...next };
      if (merged.status === 'late' && merged.minutesLate === null) {
        merged.minutesLate = MINUTES_LATE_DEFAULT;
      }
      return { ...d, [studentId]: merged };
    });
  };

  const noPeriod = !!detail.data && !!week.data && period === undefined;
  const query: ScreenQuery<Loaded> = {
    data: detail.data
      ? noPeriod
        ? { kind: 'noLesson', detail: detail.data }
        : roll.data
          ? { kind: 'roll', detail: detail.data, roll: roll.data }
          : undefined
      : undefined,
    error: detail.error ?? (period === undefined ? week.error : roll.error),
    isError: detail.isError || (period === undefined ? week.isError : roll.isError),
    isFetching: detail.isFetching || week.isFetching || roll.isFetching,
    dataUpdatedAt: Math.max(detail.dataUpdatedAt, week.dataUpdatedAt, roll.dataUpdatedAt),
    refetch: () => Promise.all([detail.refetch(), week.refetch(), period ? roll.refetch() : undefined]),
  };

  if (!classId) {
    return (
      <Screen testID="rollCall" header={{ title: t('rollCall.title'), leading: 'back' }}>
        <EmptyState icon="layout-grid" title={t('rollCall.missingTitle')} message={t('rollCall.missingBody')} testID="rollCall.missing" />
      </Screen>
    );
  }

  const d = detail.data;
  const subtitleText =
    d && period
      ? t('rollCall.subtitle', {
          subject: d.subjectName,
          group: ltr(d.group),
          period: t('rollCall.period', { number: ltr(String(period)) }),
          date: formatDay(date, language, 'medium'),
        })
      : d
        ? `${d.subjectName} ${ltr(d.group)}`
        : undefined;
  const future = !!lesson && !started(lesson.start);
  const entries = roll.data?.entries ?? [];
  const already = roll.data?.alreadySubmitted ?? false;
  const unmarked = entries.filter(e => !draft[e.studentId]?.status).length;
  const changed = (id: string) => !sameMark(draft[id], server[id]);
  const dirty = entries.some(e => changed(e.studentId));
  const counts = { present: 0, late: 0, absent: 0, excused: 0 };
  for (const e of entries) {
    const s = draft[e.studentId]?.status;
    if (s) {
      counts[s] += 1;
    }
  }
  const canSubmit = !!roll.data && entries.length > 0 && unmarked === 0 && !future && (dirty || !already) && !save.isPending;

  const markAll = () => {
    dirtyRef.current = true;
    setDraft(prev => Object.fromEntries(entries.map(e => [e.studentId, { status: 'present' as const, minutesLate: prev[e.studentId]?.minutesLate ?? null }])));
    toast.show({ message: t('rollCall.allMarked'), tone: 'success' });
  };

  const submit = () => {
    if (!classId || !period || !canSubmit) {
      return;
    }
    const body = entries.map(e => {
      const m = draft[e.studentId];
      const status = m.status as RollCallStatus;
      return status === 'late'
        ? { studentId: e.studentId, status, minutesLate: m.minutesLate ?? MINUTES_LATE_DEFAULT }
        : { studentId: e.studentId, status };
    });
    save.mutate(
      { classId, date, period, entries: body },
      {
        onSuccess: res => {
          // The server says how many parent alerts it raised (ADR-038); without it, a neutral message.
          const alerts = res.alertsSent ?? 0;
          dirtyRef.current = false;
          toast.show({
            message: alerts > 0 ? t('rollCall.alertsSent', { count: alerts }) : t('rollCall.submitted'),
            tone: 'success',
          });
          if (navigation.canGoBack()) {
            navigation.goBack();
          }
        },
        onError: e => toast.show({ message: t(errorMessageKey(e)), tone: 'error' }),
      },
    );
  };

  const rowState = (id: string): RollCallRowState =>
    changed(id) ? 'changed' : already && server[id]?.status ? 'saved' : 'default';

  const footer =
    roll.data && entries.length > 0 ? (
      <View style={{ gap: theme.space[2] }}>
        {unmarked > 0 && !future ? (
          <Text variant="caption" color="textMuted" align="center" testID="rollCall.unmarked">
            {t('rollCall.unmarked', { count: unmarked })}
          </Text>
        ) : null}
        <Button
          label={already ? t('rollCall.update') : t('rollCall.submit')}
          onPress={submit}
          disabled={!canSubmit}
          loading={save.isPending}
          accessibilityLabel={already ? t('rollCall.update') : t('rollCall.submit')}
          testID="rollCall.submit"
        />
      </View>
    ) : undefined;

  return (
    <Screen
      testID="rollCall"
      header={{
        title: t('rollCall.title'),
        subtitle: subtitleText && language === 'ar' ? isoParts(subtitleText, true) : subtitleText,
        leading: 'back',
      }}
      query={query}
      skeleton={{ variant: 'list', count: 8 }}
      footer={footer}
    >
      {(data: Loaded) =>
        data.kind === 'noLesson' ? (
          <EmptyState icon="calendar-days" title={t('rollCall.noLessonTitle')} message={t('rollCall.noLessonBody')} testID="rollCall.noLesson" />
        ) : (
          <View style={{ gap: theme.space[4] }}>
            {lessons.length > 1 ? (
              <SegmentedControl
                testID="rollCall.periods"
                accessibilityLabel={t('rollCall.periods')}
                segments={lessons.map(l => ({
                  key: String(l.period),
                  label: t('rollCall.periodTime', { number: ltr(String(l.period)), time: ltr(formatTime(l.start)) }),
                }))}
                value={String(period)}
                onChange={k => setPicked(Number(k))}
              />
            ) : null}
            {future && lesson ? (
              <Callout
                tone="warning"
                icon="clock"
                title={t('rollCall.futureTitle')}
                text={t('rollCall.futureBody', { time: ltr(formatTime(lesson.start)) })}
                testID="rollCall.future"
              />
            ) : null}
            {already && !future ? (
              <Callout tone="info" title={t('rollCall.alreadyTitle')} text={t('rollCall.alreadyBody')} testID="rollCall.already" />
            ) : null}
            {data.roll.entries.length === 0 ? (
              <EmptyState icon="users" title={t('rollCall.emptyTitle')} message={t('rollCall.emptyBody')} testID="rollCall.empty" />
            ) : (
              <>
                <View style={{ gap: theme.space[2] }}>
                  <AttendanceCounts counts={counts} testID="rollCall.counts" />
                  <Button
                    label={t('rollCall.allPresent')}
                    variant="secondary"
                    size="S"
                    fullWidth={false}
                    icon="circle-check"
                    disabled={future}
                    onPress={markAll}
                    accessibilityLabel={t('rollCall.allPresent')}
                    testID="rollCall.allPresent"
                  />
                </View>
                <Card testID="rollCall.list">
                  {data.roll.entries.map(e => (
                    <RollCallRow
                      key={e.studentId}
                      testID={`rollCall.row.${e.studentId}`}
                      student={e}
                      value={draft[e.studentId]?.status ?? null}
                      minutesLate={draft[e.studentId]?.minutesLate}
                      onChange={status => setMark(e.studentId, { status })}
                      onMinutesLateChange={minutesLate => setMark(e.studentId, { minutesLate })}
                      state={rowState(e.studentId)}
                      disabled={future || save.isPending}
                    />
                  ))}
                </Card>
              </>
            )}
          </View>
        )
      }
    </Screen>
  );
}
