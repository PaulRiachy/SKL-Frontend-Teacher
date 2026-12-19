// #19 Exam timetable (teacher) and #72 My invigilation (prototype T `examtt` @2095, tabs 'sched' | 'my').
// Exam schedule: one block per day (date + "in n days"), one row per exam (subject, classes · room, time, a "You
// invigilate" tag). My invigilation: the exam-paper task (Not uploaded → "Upload paper & answer key" #73) and one card
// per duty (date tile, exam, time · room, co-invigilator, swap state, "Add to calendar", "Request swap" #74).
// Root of the `examTimetable` drawer key. One Screen serves both tabs (no remount on a switch); the active tab's query
// drives loading / error. The tabs sit in the Screen's `top` slot, so a loading or failed tab never hides the other one (C38).
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  isStudentExamTimetable,
  type ExamTimetable,
  type InvigilationDuty,
  type InvigilationsResponse,
  type PaperTask,
  type SwapRequestsResponse,
  type TeacherExamItem,
} from '@skl/shared/api/types/exams';
import { ListGroup } from '@skl/shared/components/data-display/ListGroup';
import { DateBadge } from '@skl/shared/components/domain/DateBadge';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { Screen, type ScreenQuery } from '@skl/shared/components/layout/Screen';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { SegmentedControl } from '@skl/shared/components/primitives/SegmentedControl';
import { StatusBadge, type StatusTone } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import { useExamTimetable, useInvigilations, useMySwaps } from '@skl/shared/features/exams/api';
import { useNow } from '@skl/shared/hooks/useNow';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { addToDeviceCalendar } from '@skl/shared/services/deviceCalendar';
import { useTheme } from '@skl/shared/theme';
import { beirutDay, daysBetween, formatDay, formatTimeRange } from '@skl/shared/utils/dates';
import { haptics } from '@skl/shared/utils/haptics';
import { SwapRequestsPanel } from '../components/SwapRequestsPanel';
import { SwapSheet } from '../components/SwapSheet';
import { UploadPaperSheet } from '../components/UploadPaperSheet';

type Tab = 'schedule' | 'mine' | 'swaps';

const PAPER_TONE: Record<PaperTask['status'], StatusTone> = { pending: 'warning', awaitingReview: 'info', approved: 'success', rejected: 'danger' };

export function groupByDate(items: TeacherExamItem[]): { date: string; items: TeacherExamItem[] }[] {
  const out: { date: string; items: TeacherExamItem[] }[] = [];
  for (const item of items) {
    const last = out[out.length - 1];
    if (last && last.date === item.date) {
      last.items.push(item);
    } else {
      out.push({ date: item.date, items: [item] });
    }
  }
  return out;
}

export function ExamTimetableTeacherScreen() {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Tab>('schedule');
  const [uploading, setUploading] = useState<PaperTask | null>(null);
  const [swapping, setSwapping] = useState<InvigilationDuty | null>(null);
  const timetable = useExamTimetable(undefined, { asTeacher: true });
  const mine = useInvigilations();
  const swaps = useMySwaps();
  const active = (tab === 'schedule' ? timetable : tab === 'mine' ? mine : swaps) as unknown as ScreenQuery<
    ExamTimetable | InvigilationsResponse | SwapRequestsResponse
  >;
  const incomingIds = new Set((swaps.data?.incoming ?? []).map(x => x.id));
  const tabs = (
    <SegmentedControl<Tab>
      testID="examtt.tabs"
      accessibilityLabel={t('invig.tabsLabel')}
      segments={[
        { key: 'schedule', label: t('invig.tabs.schedule') },
        { key: 'mine', label: t('invig.tabs.mine') },
        { key: 'swaps', label: t('invig.tabs.swaps') },
      ]}
      value={tab}
      onChange={setTab}
    />
  );
  return (
    <>
      <Screen testID="examtt" header={{ title: t('invig.title') }} top={tabs} query={active} skeleton={{ variant: 'card', count: 3 }}>
        {(d: ExamTimetable | InvigilationsResponse | SwapRequestsResponse) =>
          tab === 'schedule' ? (
            <ScheduleBody data={d as ExamTimetable} />
          ) : tab === 'mine' ? (
            <MineBody data={d as InvigilationsResponse} incomingIds={incomingIds} onUpload={setUploading} onSwap={setSwapping} />
          ) : (
            <SwapRequestsPanel data={d as SwapRequestsResponse} duties={mine.data?.duties ?? []} onEdit={setSwapping} />
          )
        }
      </Screen>
      <UploadPaperSheet task={uploading} onClose={() => setUploading(null)} />
      <SwapSheet duty={swapping} onClose={() => setSwapping(null)} />
    </>
  );
}

function useCountdown() {
  const { t } = useTranslation();
  const today = beirutDay(useNow());
  return (date: string): string | undefined => {
    const n = daysBetween(today, date);
    if (n < 0) {
      return undefined;
    }
    return n === 0 ? t('exams.examToday') : n === 1 ? t('exams.inOneDay') : t('exams.inDaysLong', { count: n });
  };
}

function ScheduleBody({ data }: { data: ExamTimetable }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const countdown = useCountdown();
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);
  // A student-shaped answer cannot reach a teacher; treat it as an empty list rather than crash.
  const items = isStudentExamTimetable(data) ? [] : data.items;

  return (
    <View style={{ gap: theme.space[4] }} testID="examtt.schedule">
      {items.length === 0 ? (
        <EmptyState icon="graduation-cap" title={t('invig.emptyTitle')} message={t('invig.emptyBody')} testID="examtt.empty" />
      ) : null}
      {groupByDate(items).map(day => (
        <View key={day.date} style={{ gap: theme.space[2] }} testID={`examtt.day.${day.date}`}>
          <View accessible style={[styles.between, { gap: theme.space[2] }]}>
            <Text variant="caption" weight={700} color="textMuted" style={styles.shrink}>
              {ltr(formatDay(day.date, language, 'medium'))}
            </Text>
            <Text variant="caption" color="textMuted" style={styles.shrink}>
              {countdown(day.date)}
            </Text>
          </View>
          <ListGroup
            rows={day.items.map(e => ({
              key: e.id,
              testID: `examtt.item.${e.id}`,
              icon: 'file-text' as const,
              title: e.subject,
              subtitle: `${formatTimeRange(e.start, e.end, language)} · ${e.classes.map(ltr).join(' & ')} · ${ltr(e.room)}`,
              badge: e.isInvigilator ? { label: t('invig.youInvigilate'), tone: 'info' as const } : undefined,
            }))}
          />
        </View>
      ))}
    </View>
  );
}

interface MineBodyProps {
  data: InvigilationsResponse;
  /** Swap requests made to me: their duty can't be swapped again from here. */
  incomingIds: Set<string>;
  onUpload: (task: PaperTask) => void;
  onSwap: (duty: InvigilationDuty) => void;
}

function MineBody({ data, incomingIds, onUpload, onSwap }: MineBodyProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const countdown = useCountdown();
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);

  const addToCalendar = async (d: InvigilationDuty) => {
    const result = await addToDeviceCalendar([{ title: d.exam, date: d.date, start: d.start, end: d.end, location: d.room }]);
    if (result.status === 'added') {
      haptics.light();
      toast.show({ tone: 'success', message: t('invig.duty.added') });
    } else {
      haptics.error();
      toast.show({ tone: 'error', message: t(result.status === 'denied' ? 'exams.calendarDenied' : 'exams.calendarFailed') });
    }
  };

  const swapLine = (d: InvigilationDuty) => {
    const s = d.swap;
    if (!s) {
      return null;
    }
    const incoming = incomingIds.has(s.id);
    const key = s.status === 'approved' ? 'swapApproved' : s.status === 'rejected' ? 'swapDeclined' : incoming ? 'swapIncoming' : 'swapPending';
    const tone = s.status === 'approved' ? 'success' : s.status === 'rejected' ? 'danger' : 'warning';
    return (
      <View
        style={[styles.swapBar, { backgroundColor: theme.colors[`${tone}Soft`], borderRadius: theme.radius.badge, padding: theme.space[3] }]}
        testID={`examtt.duty.${d.dutyId}.swap`}
      >
        <Text variant="bodySmall" weight={700} style={{ color: theme.colors[`${tone}On`] }}>
          {t(`invig.duty.${key}`)}
        </Text>
      </View>
    );
  };

  return (
    <View style={{ gap: theme.space[4] }} testID="invigilation.list">
      {data.paperTasks.map(task => (
        <Card key={task.examSessionItemId} testID={`invigilation.paper.${task.examSessionItemId}`}>
          <View style={{ gap: theme.space[2] }}>
            <View style={[styles.between, styles.center, { gap: theme.space[2] }]}>
              <Text variant="body" weight={700} style={styles.grow}>
                {task.title}
              </Text>
              <StatusBadge label={t(`invig.paper.status.${task.status}`)} tone={PAPER_TONE[task.status]} />
            </View>
            <Text variant="caption" color="textMuted">
              {task.status === 'pending'
                ? t('invig.paper.dueLine', { reviewer: task.reviewer ?? '—', date: ltr(formatDay(task.dueDate, language, 'medium')) })
                : task.status === 'rejected'
                  ? task.rejectionReason
                    ? t('invig.paper.rejectedLine', { reviewer: task.reviewer ?? '—', reason: task.rejectionReason })
                    : t('invig.paper.rejectedNoReason', { reviewer: task.reviewer ?? '—' })
                  : t('invig.paper.reviewLine', { reviewer: task.reviewer ?? '—' })}
            </Text>
            {task.status === 'pending' || task.status === 'rejected' ? (
              <Button label={t(task.status === 'rejected' ? 'invig.paper.reupload' : 'invig.paper.upload')} icon="paperclip" onPress={() => onUpload(task)} testID={`invigilation.upload.${task.examSessionItemId}`} />
            ) : null}
          </View>
        </Card>
      ))}
      {data.duties.map(duty => (
        <Card key={duty.dutyId} testID={`invigilation.duty.${duty.dutyId}`}>
          <View style={{ gap: theme.space[3] }}>
            <View style={[styles.row, { gap: theme.space[3] }]}>
              <DateBadge date={duty.date} variant="next" testID={`invigilation.duty.${duty.dutyId}.date`} />
              <View style={[styles.grow, { gap: theme.space[1] }]}>
                <Text variant="body" weight={700}>
                  {duty.exam}
                </Text>
                <Text variant="caption" color="textMuted">
                  {`${formatTimeRange(duty.start, duty.end, language)} · ${ltr(duty.room)}`}
                </Text>
                <Text variant="caption" color="textMuted">
                  {countdown(duty.date)}
                </Text>
              </View>
            </View>
            <View style={[styles.between, { gap: theme.space[2] }]}>
              <Text variant="bodySmall" color="textMuted">
                {t('invig.duty.co')}
              </Text>
              <Text variant="bodySmall" weight={700} style={styles.shrink}>
                {duty.coInvigilator ?? t('invig.duty.none')}
              </Text>
            </View>
            {swapLine(duty)}
            <View style={[styles.row, styles.wrap, styles.centerRow, { gap: theme.space[2] }]}>
              <Button
                label={t('invig.duty.addToCalendar')}
                icon="calendar-plus"
                variant="secondary"
                size="S"
                fullWidth={false}
                onPress={() => {
                  addToCalendar(duty).catch(() => haptics.error());
                }}
                testID={`invigilation.calendar.${duty.dutyId}`}
              />
              {duty.swap?.status === 'approved' || (duty.swap?.status === 'pending' && incomingIds.has(duty.swap.id)) ? null : (
                <Button
                  label={t(duty.swap?.status === 'pending' ? 'invig.duty.editSwap' : 'invig.duty.requestSwap')}
                  icon="arrow-left-right"
                  variant="outline"
                  size="S"
                  fullWidth={false}
                  onPress={() => onSwap(duty)}
                  testID={`invigilation.swap.${duty.dutyId}`}
                />
              )}
            </View>
          </View>
        </Card>
      ))}
      {data.duties.length === 0 && data.paperTasks.length === 0 ? (
        <EmptyState icon="clipboard-list" title={t('invig.noDuties')} message={t('invig.noDutiesBody')} testID="invigilation.empty" />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  between: { flexDirection: 'row', justifyContent: 'space-between' },
  center: { alignItems: 'center' },
  grow: { flex: 1 },
  shrink: { flexShrink: 1 },
  wrap: { flexWrap: 'wrap' },
  centerRow: { justifyContent: 'center' },
  swapBar: { alignSelf: 'stretch' },
});
