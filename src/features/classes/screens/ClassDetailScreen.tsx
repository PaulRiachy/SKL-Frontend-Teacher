// #49 Class detail (spec-screens #49 / #108, prototype T `class` @1724; C29). Detail route `classes.detail` of the
// `classes` stack, param `classId`. Header "Mathematics EB9 B" / "Room 204 · 28 students", three stats (class avg,
// attendance, assignments), the class actions (each opens its drawer key with the class; a placeholder until its
// card lands; a module this app doesn't have yet is left out), then the roster with today's status (tap → sheet).
import React, { useState } from 'react';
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
  ClassDetail,
  RosterStudent,
} from '@skl/shared/api/types/teacherClasses';
import { ListGroup } from '@skl/shared/components/data-display/ListGroup';
import { SectionHeader } from '@skl/shared/components/data-display/SectionHeader';
import { StatTiles } from '@skl/shared/components/data-display/StatTiles';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { Screen } from '@skl/shared/components/layout/Screen';
import {
  InitialsAvatar,
  initialsOf,
} from '@skl/shared/components/navigation/InitialsAvatar';
import {
  QuickAccessGrid,
  type QuickAccessItem,
} from '@skl/shared/components/navigation/QuickAccessGrid';
import { Text } from '@skl/shared/components/primitives/Text';
import { useClassDetail, useCourse } from '@skl/shared/features/teacherClasses/api';
import type { ClassDetailRouteParams } from '@skl/shared/features/teacherClasses/routes';
import { isoLTR, isoParts } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useDrawerKeys } from '@skl/shared/navigation/drawerKeys';
import { openDrawerKey } from '@skl/shared/navigation/openDrawerKey';
import { useTheme } from '@skl/shared/theme';
import { formatAverage, formatNumber } from '@skl/shared/utils/format';
import { ROLL_CALL_ROUTE } from '../../attendance/routes';
import { GRADEBOOK_ROUTE } from '../../gradebook/routes';
import { AGENDA_ROUTE } from '../../agenda/routes';
import { HOMEWORK_ROUTE } from '../../homework/routes';
import { MATERIALS_ROUTE } from '../../materials/routes';
import { REPORT_CARDS_ROUTE } from '../../reportCards/routes';
import { StudentSheet } from '../components/StudentSheet';
import { attendanceBadge } from '../components/attendanceBadge';

/** Prototype order (qgrid4 @1732). `target` = the drawer key; `params` added to `{ classId, classCourseId }`. */
const ACTIONS: {
  key: string;
  icon: string;
  target: string;
  params?: Record<string, unknown>;
}[] = [
  { key: 'attendance', icon: 'circle-check', target: 'attendance' },
  { key: 'gradebook', icon: 'chart-column', target: 'gradebook' },
  { key: 'homework', icon: 'book', target: 'homeworkReview' },
  {
    key: 'newHomework',
    icon: 'book-plus',
    target: 'homeworkReview',
    params: { compose: true },
  },
  { key: 'agenda', icon: 'notebook-tabs', target: 'agenda' },
  { key: 'lessonLog', icon: 'notebook-text', target: 'lessonLog' },
  {
    key: 'conductNote',
    icon: 'shield-check',
    target: 'conduct',
    params: { compose: true },
  },
  { key: 'materials', icon: 'folder', target: 'materials' },
  { key: 'reportCards', icon: 'file-text', target: 'reportCards' },
  { key: 'announce', icon: 'megaphone', target: 'news', params: { compose: true } },
];

export function ClassDetailScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route =
    useRoute<RouteProp<{ detail: ClassDetailRouteParams }, 'detail'>>();
  const knownKeys = useDrawerKeys();
  const classId = route.params?.classId;
  const { course } = useCourse(classId, route.params?.classCourseId);
  const classCourseId = course?.classCourseId ?? route.params?.classCourseId;
  const query = useClassDetail(classId, undefined, classCourseId);
  const [student, setStudent] = useState<RosterStudent | null>(null);
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);

  const d = query.data;
  const subtitle = d
    ? t('classDetail.subtitle', { room: ltr(d.room), count: d.students.length })
    : undefined;
  const actions: QuickAccessItem[] = ACTIONS.filter(a =>
    knownKeys.has(a.target),
  ).map(a => ({
    key: a.key,
    icon: a.icon,
    label: t(`classDetail.action.${a.key}`),
  }));
  const runAction = (key: string) => {
    const a = ACTIONS.find(x => x.key === key);
    if (a?.key === 'attendance' && classId) {
      // #50 sits in this stack too: back returns to the class (C30).
      navigation.navigate(ROLL_CALL_ROUTE.classes, { classId, classCourseId });
    } else if (a?.key === 'gradebook' && classId) {
      // #51 sits in this stack too: back returns to the class (C31).
      navigation.navigate(GRADEBOOK_ROUTE.classes, { classId, classCourseId });
    } else if ((a?.key === 'homework' || a?.key === 'newHomework') && classId) {
      // #58 sits in this stack too: back returns to the class (C33). "New homework" opens the sheet on arrival.
      navigation.navigate(HOMEWORK_ROUTE.classes, {
        classId,
        classCourseId,
        compose: a.key === 'newHomework' ? true : undefined,
      });
    } else if (a?.key === 'agenda' && classId) {
      // #62 sits in this stack too: back returns to the class (C34).
      navigation.navigate(AGENDA_ROUTE.classes, { classId, classCourseId });
    } else if (a?.key === 'materials' && classId) {
      // #27 sits in this stack too: back returns to the class (C35).
      navigation.navigate(MATERIALS_ROUTE.classes, { classId, classCourseId });
    } else if (a?.key === 'reportCards' && classId) {
      // #56 sits in this stack too: back returns to the class (C32).
      navigation.navigate(REPORT_CARDS_ROUTE.classes, { classId, classCourseId });
    } else if (a && classId) {
      openDrawerKey(navigation, a.target, { classId, classCourseId, ...a.params });
    }
  };

  if (!classId) {
    // A bad link without a class: say so instead of a skeleton that never ends.
    return (
      <Screen
        testID="classDetail"
        header={{ title: t('teacherClasses.title'), leading: 'back' }}
      >
        <EmptyState
          icon="layout-grid"
          title={t('classDetail.missingTitle')}
          message={t('classDetail.missingBody')}
          testID="classDetail.missing"
        />
      </Screen>
    );
  }

  return (
    <>
      <Screen
        testID="classDetail"
        header={{
          title: d
            ? t('classDetail.title', {
                subject: d.subjectName,
                group: ltr(d.group),
              })
            : '',
          subtitle:
            subtitle && language === 'ar' ? isoParts(subtitle, true) : subtitle,
          leading: 'back',
        }}
        query={query}
        skeleton={{ variant: 'card', count: 3 }}
      >
        {(c: ClassDetail) => (
          <View style={{ gap: theme.space[4] }}>
            <StatTiles
              testID="classDetail.stats"
              centered
              items={[
                {
                  key: 'average',
                  value:
                    c.stats.classAvg === null
                      ? '—'
                      : ltr(`${formatAverage(c.stats.classAvg, language)}/20`),
                  label: t('classDetail.stat.average'),
                },
                {
                  key: 'attendance',
                  value: ltr(
                    `${formatNumber(c.stats.attendanceRate, language)}%`,
                  ),
                  label: t('classDetail.stat.attendance'),
                },
                {
                  key: 'assignments',
                  value: formatNumber(c.stats.assignmentsCount, language),
                  label: t('classDetail.stat.assignments'),
                },
              ]}
            />
            {actions.length > 0 ? (
              <>
                <SectionHeader
                  title={t('classDetail.actions')}
                  testID="classDetail.actionsTitle"
                />
                <QuickAccessGrid
                  items={actions}
                  onPress={runAction}
                  columns={4}
                  rowsPerPage={2}
                  testID="classDetail.actions"
                />
              </>
            ) : null}
            <SectionHeader
              title={t('classDetail.students')}
              count={c.students.length}
              testID="classDetail.studentsTitle"
            />
            {c.students.length > 0 ? (
              <ListGroup
                testID="classDetail.roster"
                rows={c.students.map(s => ({
                  key: s.studentId,
                  testID: `classDetail.roster.${s.studentId}`,
                  leading: (
                    <InitialsAvatar
                      initials={initialsOf(s.fullName)}
                      size={theme.layout.avatar[40]}
                      bg="accentSoft"
                      fg="accent"
                    />
                  ),
                  title: s.fullName,
                  subtitle: t('classDetail.rollNumber', {
                    number: formatNumber(s.rollNumber, language),
                  }),
                  badge: attendanceBadge(s.todayAttendance, t),
                  chevron: true,
                  onPress: () => setStudent(s),
                  accessibilityHint: t('classDetail.openStudent', {
                    name: s.fullName,
                  }),
                }))}
              />
            ) : (
              <Text
                variant="bodySmall"
                color="textMuted"
                testID="classDetail.roster.none"
              >
                {t('classDetail.noStudents')}
              </Text>
            )}
          </View>
        )}
      </Screen>
      <StudentSheet
        student={student}
        group={d?.group ?? ''}
        onClose={() => setStudent(null)}
      />
    </>
  );
}
