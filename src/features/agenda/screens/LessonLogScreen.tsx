// #65 Lesson log (prototype T `lessonlog` @2053; C34): root of the `lessonLog` drawer key. The teacher's lessons of the
// last two weeks across their classes, newest day first: the "N lessons not logged" banner, a card linking to the
// agenda parents sign, then one LessonRow per lesson. "+" and "Log now" open #66. `{ classId }` (Class detail) shows one
// class; "All classes" clears it.
import React, { useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  useNavigation,
  useRoute,
  type NavigationProp,
  type ParamListBase,
  type RouteProp,
} from '@react-navigation/native';
import type {
  LessonLogItem,
  LessonLogResponse,
} from '@skl/shared/api/types/lessonLog';
import { ListRow } from '@skl/shared/components/data-display/ListRow';
import { Callout } from '@skl/shared/components/feedback/Callout';
import { Screen } from '@skl/shared/components/layout/Screen';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { Text } from '@skl/shared/components/primitives/Text';
import { useLessonLog } from '@skl/shared/features/lessonLog/api';
import { useTeacherClasses } from '@skl/shared/features/teacherClasses/api';
import { useDrawerKeys } from '@skl/shared/navigation/drawerKeys';
import { openDrawerKey } from '@skl/shared/navigation/openDrawerKey';
import { useNow } from '@skl/shared/hooks/useNow';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import { addSchoolDays, beirutDay, formatDay } from '@skl/shared/utils/dates';
import { LESSON_LOG_DAYS } from '../components/useRecentChapters';
import { LessonRow } from '../components/LessonRow';
import { LogLessonSheet, type LessonSlot } from '../components/LogLessonSheet';
import type { LessonLogRouteParams } from '../routes';

interface DayGroup {
  date: string;
  items: LessonLogItem[];
}

function groupByDay(items: LessonLogItem[]): DayGroup[] {
  const out: DayGroup[] = [];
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

export function LessonLogScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route =
    useRoute<RouteProp<{ root: LessonLogRouteParams | undefined }, 'root'>>();
  const knownKeys = useDrawerKeys();
  const today = beirutDay(useNow());
  const query = useLessonLog(addSchoolDays(today, -LESSON_LOG_DAYS), today);
  const classes = useTeacherClasses('all');
  // One entry per class (its first subject): the backend's lesson row carries no group or subject.
  const byClass = new Map<string, NonNullable<typeof classes.data>['classes'][number]>();
  for (const c of classes.data?.classes ?? []) {
    if (!byClass.has(c.classId)) {
      byClass.set(c.classId, c);
    }
  }
  const classId = route.params?.classId;
  const [sheet, setSheet] = useState<{ slot: LessonSlot | null } | null>(null);
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);
  const group = classes.data?.classes.find(c => c.classId === classId)?.group;

  const shown = useMemo<LessonLogResponse | undefined>(() => {
    if (!query.data || !classId) {
      return query.data;
    }
    const items = query.data.items.filter(i => i.classId === classId);
    return {
      missingCount: items.filter(i => i.status === 'notLogged').length,
      items,
    };
  }, [query.data, classId]);

  const header = {
    title: t('lessonLog.title'),
    subtitle:
      classId && group
        ? t('lessonLog.showing', { group: ltr(group) })
        : t('lessonLog.subtitle'),
    actions: [
      {
        icon: 'plus' as const,
        accessibilityLabel: t('lessonLog.new'),
        onPress: () => setSheet({ slot: null }),
        testID: 'lessonLog.new',
      },
    ],
  };

  return (
    <>
      <Screen
        testID="lessonLog"
        header={header}
        query={query.data ? { ...query, data: shown } : query}
        onRefresh={() => Promise.all([query.refetch(), classes.refetch()])}
        isEmpty={(d: LessonLogResponse) => d.items.length === 0}
        empty={{
          icon: 'notebook-text',
          title: t('lessonLog.emptyTitle'),
          message: t('lessonLog.emptyBody'),
          testID: 'lessonLog.empty',
        }}
        skeleton={{ variant: 'card', count: 3 }}
      >
        {(d: LessonLogResponse) => (
          <View style={{ gap: theme.space[4] }}>
            {classId ? (
              <Button
                variant="secondary"
                label={t('lessonLog.allClasses')}
                accessibilityHint={t('lessonLog.allClassesHint')}
                onPress={() => navigation.setParams({ classId: undefined })}
                testID="lessonLog.allClasses"
              />
            ) : null}
            {knownKeys.has('agenda') ? (
              <Card testID="lessonLog.agendaCard">
                <ListRow
                  icon="notebook-tabs"
                  title={t('lessonLog.agendaLink')}
                  subtitle={t('lessonLog.agendaLinkBody')}
                  chevron
                  onPress={() =>
                    openDrawerKey(
                      navigation,
                      'agenda',
                      classId ? { classId } : undefined,
                    )
                  }
                  accessibilityHint={t('lessonLog.agendaLinkHint')}
                  testID="lessonLog.agenda"
                />
              </Card>
            ) : null}
            {d.missingCount > 0 ? (
              <Callout
                tone="danger"
                icon="triangle-alert"
                title={t('lessonLog.missingTitle', { count: d.missingCount })}
                text={t('lessonLog.missingBody')}
                announce
                testID="lessonLog.missing"
              />
            ) : null}
            {groupByDay(d.items).map(g => (
              <View
                key={g.date}
                style={{ gap: theme.space[2] }}
                testID={`lessonLog.day.${g.date}`}
              >
                <Text
                  variant="overline"
                  color="textMuted"
                  accessibilityRole="header"
                >
                  {g.date === today
                    ? t('agenda.dayTitleToday', {
                        day: ltr(formatDay(g.date, language, 'medium')),
                      })
                    : ltr(formatDay(g.date, language, 'medium'))}
                </Text>
                {g.items.map(item => (
                  <LessonRow
                    key={`${item.classId}-${item.date}-${item.period}`}
                    item={item}
                    group={byClass.get(item.classId)?.group ?? ''}
                    subject={byClass.get(item.classId)?.subjectName ?? ''}
                    subjectCode={byClass.get(item.classId)?.subjectCode ?? ''}
                    onLog={() =>
                      setSheet({
                        slot: {
                          classId: item.classId,
                          date: item.date,
                          period: item.period,
                          chapter: item.chapter,
                          covered: item.covered,
                        },
                      })
                    }
                    testID={`lessonLog.item.${item.classId}.${item.date}.${item.period}`}
                  />
                ))}
              </View>
            ))}
          </View>
        )}
      </Screen>
      <LogLessonSheet
        visible={!!sheet}
        slot={sheet?.slot ?? null}
        defaultClassId={classId}
        onClose={() => setSheet(null)}
      />
    </>
  );
}
