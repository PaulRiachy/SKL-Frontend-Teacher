// Root of the hidden `attendance` drawer key (C30): Home's Attendance tile opens it. Today's classes from #16
// (`todaysClasses`, with "attendance done"), tap → #50 Roll call (`attendance.rollCall`). The prototype tile
// opens My classes; a list of today's lessons with their roll-call state is one tap shorter (ADR-038).
// Opened with a classId (openDrawerKey('attendance', { classId })), it goes straight to that class's roll call.
import React, { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from '@react-navigation/native';
import { useFeatureAvailable } from '@skl/shared/api/availability';
import { endpoints } from '@skl/shared/api/endpoints';
import type { TeacherHome } from '@skl/shared/api/types/home';
import { ListGroup } from '@skl/shared/components/data-display/ListGroup';
import { NotAvailableState } from '@skl/shared/components/feedback/NotAvailableState';
import { Screen } from '@skl/shared/components/layout/Screen';
import { SubjectAvatar } from '@skl/shared/components/primitives/SubjectAvatar';
import { useTeacherHome } from '@skl/shared/features/home/api';
import { useTeacherClasses } from '@skl/shared/features/teacherClasses/api';
import { isoLTR, isoParts } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { formatTime } from '@skl/shared/utils/dates';
import { ROLL_CALL_ROUTE, type RollCallRouteParams } from '../routes';

export function TodayClassesScreen() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<{ root: Partial<RollCallRouteParams> | undefined }, 'root'>>();
  const available = useFeatureAvailable(endpoints.home.teacher);
  const home = useTeacherHome();
  const classes = useTeacherClasses('today');
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);

  const forwardTo = route.params?.classId;
  useEffect(() => {
    if (forwardTo) {
      navigation.navigate(ROLL_CALL_ROUTE.attendance, { ...route.params } as RollCallRouteParams);
      navigation.setParams({ classId: undefined, period: undefined, date: undefined });
    }
  }, [forwardTo, navigation, route.params]);

  // Today's classes come with the teacher Home, which the backend does not have yet (API-DRIFT §2a).
  if (!available) {
    return (
      <Screen testID="todayClasses" header={{ title: t('rollCall.pickTitle'), subtitle: t('rollCall.pickSubtitle') }}>
        <NotAvailableState testID="todayClasses.unavailable" />
      </Screen>
    );
  }

  return (
    <Screen
      testID="todayClasses"
      header={{ title: t('rollCall.pickTitle'), subtitle: t('rollCall.pickSubtitle') }}
      query={home}
      isEmpty={(h: TeacherHome) => h.todaysClasses.length === 0}
      empty={{ icon: 'calendar-days', title: t('rollCall.noClassesTitle'), message: t('rollCall.noClassesBody'), testID: 'todayClasses.empty' }}
      onRefresh={() => Promise.all([home.refetch(), classes.refetch()])}
      skeleton={{ variant: 'list', count: 3 }}
    >
      {(h: TeacherHome) => (
        <ListGroup
          testID="todayClasses.list"
          rows={h.todaysClasses.map(c => {
            const code = classes.data?.classes.find(r => r.classId === c.classId)?.subjectCode;
            const name = t('home.teacher.classLine', { subject: c.subject, group: ltr(c.group) });
            const meta = t('home.teacher.classMeta', { room: ltr(c.room ?? '–'), time: ltr(formatTime(c.time)), period: ltr(c.period) });
            return {
              key: `${c.classId}-${c.period}`,
              testID: `todayClasses.${c.classId}.${c.period}`,
              leading: code ? <SubjectAvatar code={code} /> : undefined,
              title: name,
              subtitle: language === 'ar' ? isoParts(meta, true) : meta,
              badge: c.attendanceSubmitted
                ? { label: t('rollCall.taken'), tone: 'success' as const }
                : { label: t('rollCall.notTaken'), tone: 'warning' as const },
              chevron: true,
              onPress: () => navigation.navigate(ROLL_CALL_ROUTE.attendance, { classId: c.classId, time: c.time } satisfies RollCallRouteParams),
              accessibilityHint: t('rollCall.pickHint', { name }),
            };
          })}
        />
      )}
    </Screen>
  );
}
