// #62 Class agenda (prototype T `agenda` @2071; C34). A detail screen in the `classes` and `agenda` stacks
// (routes.ts). The week strip (arrows, one request per week, the weeks either side prefetched), the selected day:
// "Covered in class" (your periods; the homeroom teacher sees every subject), homework given or due, notes for
// parents, remarks, and for the homeroom the parent signatures (→ #64) with "Remind unsigned parents".
// "+" opens #63 Add entry; "Log now" on a lesson without a log opens it on that period.
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  useNavigation,
  useRoute,
  type NavigationProp,
  type ParamListBase,
  type RouteProp,
} from '@react-navigation/native';
import { errorMessageKey } from '@skl/shared/api/errors';
import type {
  ClassAgendaWeek,
  ClassSignatureItem,
} from '@skl/shared/api/types/agenda';
import { ListGroup } from '@skl/shared/components/data-display/ListGroup';
import { useFeatureAvailable } from '@skl/shared/api/availability';
import { endpoints } from '@skl/shared/api/endpoints';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { NotAvailableState } from '@skl/shared/components/feedback/NotAvailableState';
import { ErrorState } from '@skl/shared/components/feedback/ErrorState';
import { Skeleton } from '@skl/shared/components/feedback/Skeleton';
import { WeekStrip } from '@skl/shared/components/inputs/WeekStrip';
import { Screen, type ScreenQuery } from '@skl/shared/components/layout/Screen';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Card } from '@skl/shared/components/primitives/Card';
import { Icon } from '@skl/shared/components/primitives/Icon';
import { StatusBadge } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import {
  useClassAgenda,
  useRemindUnsigned,
} from '@skl/shared/features/agenda/teacherApi';
import { agendaDayFor } from '@skl/shared/features/agenda/screens/AgendaScreen';
import { useTeacherClasses } from '@skl/shared/features/teacherClasses/api';
import { useLastShown } from '@skl/shared/hooks/useLastShown';
import { useNow } from '@skl/shared/hooks/useNow';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import {
  addSchoolDays,
  beirutDay,
  formatDay,
  isSchoolDate,
  weekdayIndex,
  weekOf,
} from '@skl/shared/utils/dates';
import { haptics } from '@skl/shared/utils/haptics';
import { AddEntrySheet } from '../components/AddEntrySheet';
import { EntryRow } from '../components/EntryRow';
import { SignatureSheet } from '../components/SignatureSheet';
import { SignaturesPanel } from '../components/SignaturesPanel';
import { type ClassAgendaRouteParams } from '../routes';

export function ClassAgendaScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route =
    useRoute<RouteProp<{ agenda: ClassAgendaRouteParams }, 'agenda'>>();
  const classId = route.params?.classId;
  const today = beirutDay(useNow());
  const asked = route.params?.date;
  const [selected, setSelected] = useState<string>(() =>
    agendaDayFor(asked && isSchoolDate(asked) ? asked : today),
  );
  const [adding, setAdding] = useState<{ period?: number } | null>(null);
  const [opened, setOpened] = useState<ClassSignatureItem | null>(null);
  const [reminded, setReminded] = useState<Set<string>>(() => new Set());

  const week = weekOf(selected).start;
  const agendaAvailable = useFeatureAvailable(endpoints.agenda.forClass);
  const agenda = useClassAgenda(classId, week);
  const remind = useRemindUnsigned(classId ?? '');
  const classes = useTeacherClasses('all');
  const row = classes.data?.classes.find(c => c.classId === classId);
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);
  const group = row ? ltr(row.group) : '';

  // Opened with a day or "compose": follow it once, then clear the params (back and forth must not reopen the sheet).
  const compose = route.params?.compose;
  useEffect(() => {
    if (asked && isSchoolDate(asked)) {
      setSelected(agendaDayFor(asked));
    }
    if (compose) {
      setAdding({});
    }
    if (asked || compose) {
      navigation.setParams({ date: undefined, compose: undefined });
    }
  }, [asked, compose, navigation]);

  // A week that fails (offline) says so under the arrows: the strip stays, to go back.
  const loaded = agenda.isPlaceholderData ? undefined : agenda.data;
  const lastShown = useLastShown(loaded, classId);
  const shown = agenda.data ?? lastShown;
  const query: ScreenQuery<ClassAgendaWeek> = {
    data: shown,
    error: agenda.error,
    isError: agenda.isError && (!!loaded || !shown),
    isFetching: agenda.isFetching,
    dataUpdatedAt: agenda.dataUpdatedAt,
    refetch: () => agenda.refetch(),
  };

  const moveWeek = (direction: -1 | 1) => {
    const monday = addSchoolDays(week, 7 * direction);
    setSelected(
      weekOf(today).start === monday
        ? agendaDayFor(today)
        : addSchoolDays(monday, weekdayIndex(selected)),
    );
  };

  const subtitle = shown
    ? shown.isHomeroom
      ? t('classAgenda.subtitleHomeroom')
      : row
      ? t('classAgenda.subtitleSubject', { subject: row.subjectName })
      : undefined
    : undefined;
  const header = {
    title: t('classAgenda.title'),
    subtitle,
    leading: 'back' as const,
    actions: classId
      ? [
          {
            icon: 'plus' as const,
            accessibilityLabel: t('classAgenda.add'),
            onPress: () => setAdding({}),
            testID: 'classAgenda.add',
          },
        ]
      : [],
  };

  if (!classId) {
    return (
      <Screen testID="classAgenda" header={{ ...header, actions: [] }}>
        <EmptyState
          icon="layout-grid"
          title={t('classAgenda.missingTitle')}
          message={t('classAgenda.missingBody')}
          testID="classAgenda.missing"
        />
      </Screen>
    );
  }

  // Live build, endpoint missing (API-DRIFT §2a): no week to show, but "Add entry" (#63) still works.
  if (!agendaAvailable) {
    return (
      <>
        <Screen testID="classAgenda" header={header}>
          <NotAvailableState testID="classAgenda.unavailable" />
        </Screen>
        <AddEntrySheet
          visible={!!adding}
          classId={classId}
          group={group}
          classCourseId={route.params?.classCourseId}
          date={selected}
          entries={[]}
          period={adding?.period}
          onClose={() => setAdding(null)}
        />
      </>
    );
  }

  const sendReminder = (date: string) => {
    remind.mutate(
      { date },
      {
        onSuccess: res => {
          if (res.queuedCount === 0) {
            toast.show({ tone: 'info', message: t('errors.NOTHING_TO_REMIND') });
            return;
          }
          haptics.light();
          setReminded(prev => new Set(prev).add(date));
          toast.show({
            tone: 'success',
            message: t('classAgenda.sig.remindedToast', {
              count: res.queuedCount,
            }),
          });
        },
        onError: e => {
          haptics.error();
          toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
        },
      },
    );
  };

  return (
    <>
      <Screen
        testID="classAgenda"
        header={header}
        query={query}
        onRefresh={() => Promise.all([agenda.refetch(), classes.refetch()])}
        skeleton={{ variant: 'card', count: 3 }}
      >
        {(data: ClassAgendaWeek) => {
          // The last week stays while the next loads (or fails); its days must not show as this week's.
          const pending = !loaded;
          const day = pending
            ? undefined
            : data.days.find(d => d.date === selected);
          const statusByDate = pending
            ? {}
            : Object.fromEntries(data.days.map(d => [d.date, d.status]));
          const isToday = selected === today;
          const dayLabel = ltr(formatDay(selected, language, 'medium'));
          const dayTitle = isToday
            ? t('agenda.dayTitleToday', { day: dayLabel })
            : dayLabel;
          const logFor = (period: number) => () => setAdding({ period });

          return (
            <View style={{ gap: theme.space[4] }}>
              <WeekStrip
                testID="classAgenda.week"
                weekOf={week}
                value={selected}
                today={today}
                statusByDate={statusByDate}
                legend={data.isHomeroom}
                onChange={setSelected}
                onPrevWeek={() => moveWeek(-1)}
                onNextWeek={() => moveWeek(1)}
              />
              {!data.isHomeroom ? (
                <View
                  style={[styles.legend, { gap: theme.space[4] }]}
                  testID="classAgenda.legend"
                >
                  {(['signed', 'unsigned', 'upcoming'] as const).map(k => (
                    <View
                      key={k}
                      style={[styles.legendItem, { gap: theme.space[1] }]}
                    >
                      <View
                        style={[
                          {
                            width: theme.layout.weekStrip.dot,
                            height: theme.layout.weekStrip.dot,
                            borderRadius: theme.layout.weekStrip.dot / 2,
                            backgroundColor:
                              theme.colors[
                                k === 'signed'
                                  ? 'success'
                                  : k === 'unsigned'
                                  ? 'warning'
                                  : 'border'
                              ],
                          },
                        ]}
                      />
                      <Text variant="caption" color="textMuted">
                        {t(
                          `classAgenda.legend.${
                            k === 'signed'
                              ? 'logged'
                              : k === 'unsigned'
                              ? 'notLogged'
                              : 'upcoming'
                          }`,
                        )}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
              <Text
                variant="title2"
                weight={800}
                accessibilityRole="header"
                accessibilityLiveRegion="polite"
                testID="classAgenda.dayTitle"
              >
                {dayTitle}
              </Text>
              {pending ? (
                agenda.isError ? (
                  <ErrorState
                    compact
                    error={agenda.error}
                    onRetry={() => {
                      agenda.refetch();
                    }}
                    retrying={agenda.isFetching}
                    testID="classAgenda.weekError"
                  />
                ) : (
                  <Skeleton
                    variant="card"
                    count={2}
                    testID="classAgenda.daySkeleton"
                  />
                )
              ) : !day ? null : (
                <>
                  <View style={{ gap: theme.space[2] }}>
                    <Text
                      variant="overline"
                      color="textMuted"
                      accessibilityRole="header"
                    >
                      {t('agenda.covered')}
                    </Text>
                    {!data.isHomeroom ? (
                      <Text variant="caption" color="textMuted">
                        {t('classAgenda.onlyYours')}
                      </Text>
                    ) : null}
                    <Card testID="classAgenda.entries">
                      {day.entries.length > 0 ? (
                        <View style={{ gap: theme.space[4] }}>
                          {day.entries.map(e => (
                            <EntryRow
                              key={e.period}
                              entry={e}
                              onLog={e.mine ? logFor(e.period) : undefined}
                              testID={`classAgenda.entry.${e.period}`}
                            />
                          ))}
                        </View>
                      ) : (
                        <Text
                          variant="bodySmall"
                          color="textMuted"
                          align="center"
                          testID="classAgenda.noEntries"
                        >
                          {t(
                            day.status === 'upcoming'
                              ? 'classAgenda.nothingYet'
                              : 'classAgenda.noLesson',
                            { group },
                          )}
                        </Text>
                      )}
                    </Card>
                  </View>
                  {day.homework.length > 0 ? (
                    <ListGroup
                      label={t('agenda.homework')}
                      rows={day.homework.map(h => ({
                        key: h.homeworkId,
                        title: h.title,
                        subtitle: [
                          h.subject,
                          h.givenOn === selected
                            ? t('classAgenda.given', {
                                date: ltr(
                                  formatDay(h.givenOn, language, 'medium'),
                                ),
                              })
                            : null,
                        ]
                          .filter(Boolean)
                          .join(' · '),
                        value:
                          h.due === selected
                            ? undefined
                            : t('classAgenda.dueOn', {
                                date: ltr(formatDay(h.due, language, 'medium')),
                              }),
                        badge:
                          h.due === selected
                            ? {
                                label: t('agenda.dueToday'),
                                tone: 'warning' as const,
                              }
                            : undefined,
                        testID: `classAgenda.homework.${h.homeworkId}`,
                      }))}
                      testID="classAgenda.homework"
                    />
                  ) : null}
                  {day.notes.length > 0 ? (
                    <View
                      style={{ gap: theme.space[2] }}
                      testID="classAgenda.notes"
                    >
                      <Text
                        variant="overline"
                        color="textMuted"
                        accessibilityRole="header"
                      >
                        {t('agenda.notes')}
                      </Text>
                      <Card>
                        <View style={{ gap: theme.space[3] }}>
                          {day.notes.map((n, i) => (
                            <View
                              key={`${i}-${n}`}
                              style={[styles.noteRow, { gap: theme.space[2] }]}
                            >
                              <Icon
                                name="megaphone"
                                size={theme.layout.iconSize}
                                color="accent"
                              />
                              <Text
                                variant="bodySmall"
                                weight={600}
                                style={styles.grow}
                              >
                                {n}
                              </Text>
                            </View>
                          ))}
                        </View>
                      </Card>
                    </View>
                  ) : null}
                  {day.remarks.length > 0 ? (
                    <View
                      style={{ gap: theme.space[2] }}
                      testID="classAgenda.remarks"
                    >
                      <Text
                        variant="overline"
                        color="textMuted"
                        accessibilityRole="header"
                      >
                        {t('agenda.remarks')}
                      </Text>
                      {day.remarks.map((r, i) => (
                        <Card
                          key={`${i}-${r.studentName}`}
                          statusBar={
                            r.type === 'positive' ? 'success' : 'warning'
                          }
                        >
                          <View
                            style={[styles.noteRow, { gap: theme.space[2] }]}
                          >
                            <Text
                              variant="bodySmall"
                              weight={800}
                              style={styles.grow}
                            >
                              {t('classAgenda.remarkBy', {
                                student: r.studentName,
                                by: r.by,
                              })}
                            </Text>
                            <StatusBadge
                              label={t(`agenda.remarkType.${r.type}`)}
                              tone={
                                r.type === 'positive' ? 'success' : 'warning'
                              }
                              size="S"
                            />
                          </View>
                          <Text
                            variant="body"
                            style={{ marginTop: theme.space[1] }}
                          >
                            {r.text}
                          </Text>
                        </Card>
                      ))}
                    </View>
                  ) : null}
                  {data.isHomeroom ? (
                    day.signatures ? (
                      <SignaturesPanel
                        signatures={day.signatures}
                        today={isToday}
                        canRemind={selected < today}
                        reminded={reminded.has(selected)}
                        reminding={remind.isPending}
                        onRemind={() => sendReminder(selected)}
                        onOpen={setOpened}
                      />
                    ) : (
                      <View style={{ gap: theme.space[2] }}>
                        <Text
                          variant="overline"
                          color="textMuted"
                          accessibilityRole="header"
                        >
                          {t('classAgenda.sig.title')}
                        </Text>
                        <Card testID="classAgenda.signaturesFuture">
                          <Text
                            variant="bodySmall"
                            color="textMuted"
                            align="center"
                          >
                            {t('classAgenda.sig.future')}
                          </Text>
                        </Card>
                      </View>
                    )
                  ) : (
                    <Card tone="accentSoft" testID="classAgenda.homeroomOnly">
                      <View style={[styles.noteRow, { gap: theme.space[2] }]}>
                        <Icon
                          name="notebook-tabs"
                          size={theme.layout.iconSize}
                          color="accent"
                        />
                        <Text
                          variant="bodySmall"
                          color="textMuted"
                          style={styles.grow}
                        >
                          {t('classAgenda.sig.others', { group })}
                        </Text>
                      </View>
                    </Card>
                  )}
                </>
              )}
            </View>
          );
        }}
      </Screen>
      <AddEntrySheet
        visible={!!adding}
        classId={classId}
        group={group}
        classCourseId={route.params?.classCourseId}
        date={selected}
        entries={shown?.days.find(d => d.date === selected)?.entries ?? []}
        period={adding?.period}
        onClose={() => setAdding(null)}
      />
      <SignatureSheet
        item={opened}
        classId={classId}
        date={selected}
        group={group}
        canRemind={selected < today}
        onClose={() => setOpened(null)}
      />
    </>
  );
}

const styles = StyleSheet.create({
  legend: { flexDirection: 'row', flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center' },
  noteRow: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
});
