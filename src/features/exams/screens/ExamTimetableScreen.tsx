// #19 Exam timetable (teacher) and #72 My invigilation (prototype T `examtt` @2095, tabs 'sched' | 'my').
// Exam schedule: one block per day (date + "in n days"), one row per exam (subject, classes · room, time, a "You
// invigilate" tag). My invigilation: the exam-paper task (Not uploaded → "Upload paper & answer key" #73) and one card
// per duty (date tile, exam, time · room, co-invigilator, swap state, "Add to calendar", "Request swap" #74).
// Root of the `examTimetable` drawer key. One Screen serves both tabs (no remount on a switch); the active tab's query
// drives loading / error. The empty states sit under the tabs, so an empty tab never hides the other one.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  isStudentExamTimetable,
  type ExamTimetable,
  type InvigilationDuty,
  type InvigilationsResponse,
  type PaperTask,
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
import { useExamTimetable, useInvigilations } from '@skl/shared/features/exams/api';
import { useNow } from '@skl/shared/hooks/useNow';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { addToDeviceCalendar } from '@skl/shared/services/deviceCalendar';
import { useTheme } from '@skl/shared/theme';
import { beirutDay, daysBetween, formatDay, formatTimeRange } from '@skl/shared/utils/dates';
import { haptics } from '@skl/shared/utils/haptics';
import { SwapSheet } from '../components/SwapSheet';
import { UploadPaperSheet } from '../components/UploadPaperSheet';

type Tab = 'schedule' | 'mine';

const PAPER_TONE: Record<PaperTask['status'], StatusTone> = { toUpload: 'warning', awaitingReview: 'info', approved: 'success' };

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
  const active = (tab === 'schedule' ? timetable : mine) as unknown as ScreenQuery<ExamTimetable | InvigilationsResponse>;
  const tabs = (
    <SegmentedControl<Tab>
      testID="examtt.tabs"
      accessibilityLabel={t('invig.tabsLabel')}
      segments={[
        { key: 'schedule', label: t('invig.tabs.schedule') },
        { key: 'mine', label: t('invig.tabs.mine') },
      ]}
      value={tab}
      onChange={setTab}
    />
  );
  return (
    <>
      <Screen testID="examtt" header={{ title: t('invig.title') }} query={active} skeleton={{ variant: 'card', count: 3 }}>
        {(d: ExamTimetable | InvigilationsResponse) =>
          tab === 'schedule' ? (
            <ScheduleBody tabs={tabs} data={d as ExamTimetable} />
          ) : (
            <MineBody tabs={tabs} data={d as InvigilationsResponse} onUpload={setUploading} onSwap={setSwapping} />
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

function ScheduleBody({ tabs, data }: { tabs: React.ReactNode; data: ExamTimetable }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const countdown = useCountdown();
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);
  // A student-shaped answer cannot reach a teacher; treat it as an empty list rather than crash.
  const items = isStudentExamTimetable(data) ? [] : data.items;

  return (
    <View style={{ gap: theme.space[4] }} testID="examtt.schedule">
      {tabs}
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
  tabs: React.ReactNode;
  data: InvigilationsResponse;
  onUpload: (task: PaperTask) => void;
  onSwap: (duty: InvigilationDuty) => void;
}

function MineBody({ tabs, data, onUpload, onSwap }: MineBodyProps) {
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
    const key = s.status === 'approved' ? 'swapApproved' : s.status === 'declined' ? 'swapDeclined' : 'swapPending';
    const tone = s.status === 'approved' ? 'success' : s.status === 'declined' ? 'danger' : 'warning';
    return (
      <View
        style={[styles.swapBar, { backgroundColor: theme.colors[`${tone}Soft`], borderRadius: theme.radius.badge, padding: theme.space[3] }]}
        testID={`examtt.duty.${d.dutyId}.swap`}
      >
        <Text variant="bodySmall" weight={700} style={{ color: theme.colors[`${tone}On`] }}>
          {t(`invig.duty.${key}`, { name: s.replacementName })}
        </Text>
      </View>
    );
  };

  return (
    <View style={{ gap: theme.space[4] }} testID="invigilation.list">
      {tabs}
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
              {task.status === 'toUpload'
                ? t('invig.paper.dueLine', { reviewer: task.reviewer ?? '—', date: ltr(formatDay(task.dueDate, language, 'medium')) })
                : t('invig.paper.reviewLine', { reviewer: task.reviewer ?? '—' })}
            </Text>
            {task.status === 'toUpload' ? (
              <Button label={t('invig.paper.upload')} icon="paperclip" onPress={() => onUpload(task)} testID={`invigilation.upload.${task.examSessionItemId}`} />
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
              {duty.swap?.status === 'approved' ? null : (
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
