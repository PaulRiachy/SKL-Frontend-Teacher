// #48 My classes (spec-screens #48 / #107, prototype T `classes` @1704; C29). Root of the `classes` drawer key.
// Chips: Today · All classes · one per grade code the teacher teaches (the server filters: today | all | {gradeCode}).
// Each card merges the old gradebook list (class average + mention, published assessments). Tap → #49 Class detail.
// Route param `filter` (Home's "Students" KPI opens All classes).
import React, { useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from '@react-navigation/native';
import type { TeacherClassesResponse } from '@skl/shared/api/types/teacherClasses';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { Screen } from '@skl/shared/components/layout/Screen';
import { FilterChips } from '@skl/shared/components/primitives/FilterChips';
import { useTeacherClasses } from '@skl/shared/features/teacherClasses/api';
import { CLASS_DETAIL_ROUTE, type ClassDetailRouteParams } from '@skl/shared/features/teacherClasses/routes';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useDrawerKeys } from '@skl/shared/navigation/drawerKeys';
import { openDrawerKey } from '@skl/shared/navigation/openDrawerKey';
import { useTheme } from '@skl/shared/theme';
import { GRADEBOOK_ROUTE } from '../../gradebook/routes';
import { ClassCard } from '../components/ClassCard';

export interface MyClassesRouteParams {
  filter?: string;
}

export function MyClassesScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<{ root: MyClassesRouteParams | undefined }, 'root'>>();
  const knownKeys = useDrawerKeys();
  const asked = route.params?.filter;
  const [filter, setFilter] = useState<string>(asked ?? 'today');
  // Apply the asked filter once, then clear it so the same request works again later (Home's KPI).
  useEffect(() => {
    if (asked) {
      setFilter(asked);
      navigation.setParams({ filter: undefined });
    }
  }, [asked, navigation]);

  const query = useTeacherClasses(filter);
  // Grade chips come from the full list (cached; Home asks for it too).
  const all = useTeacherClasses('all');
  const grades = useMemo(() => [...new Set((all.data?.classes ?? []).map(c => c.gradeCode))], [all.data]);
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);
  const options = [
    { key: 'today', label: t('teacherClasses.filterToday') },
    { key: 'all', label: t('teacherClasses.filterAll') },
    ...grades.map(g => ({ key: g, label: ltr(g) })),
  ];

  const openClass = (classId: string, classCourseId: string) => {
    const params: ClassDetailRouteParams = { classId, classCourseId };
    navigation.navigate(CLASS_DETAIL_ROUTE, params);
  };
  const withClass = (key: string, classId: string, classCourseId: string) =>
    knownKeys.has(key) ? () => openDrawerKey(navigation, key, { classId, classCourseId }) : undefined;

  const data = query.data;
  const subtitle = data ? t('teacherClasses.subtitle', { term: ltr(data.termLabel), count: data.totalAssigned }) : undefined;

  return (
    <Screen
      testID="myClasses"
      header={{ title: t('teacherClasses.title'), subtitle }}
      query={query}
      onRefresh={() => Promise.all([query.refetch(), all.refetch()])}
      skeleton={{ variant: 'card', count: 3 }}
    >
      {(d: TeacherClassesResponse) => (
        <View style={{ gap: theme.space[4] }}>
          <FilterChips
            options={options}
            value={filter}
            onChange={setFilter}
            accessibilityLabel={t('teacherClasses.filterLabel')}
            testID="myClasses.filter"
          />
          {d.classes.length === 0 ? (
            filter === 'all' ? (
              <EmptyState icon="layout-grid" title={t('teacherClasses.emptyTitle')} message={t('teacherClasses.emptyBody')} testID="myClasses.empty" />
            ) : (
              <EmptyState
                icon="calendar"
                title={filter === 'today' ? t('teacherClasses.emptyTodayTitle') : t('teacherClasses.emptyGradeTitle', { grade: ltr(filter) })}
                message={t('teacherClasses.emptyTodayBody')}
                actionLabel={t('teacherClasses.filterAll')}
                onAction={() => setFilter('all')}
                testID="myClasses.emptyFilter"
              />
            )
          ) : (
            <View style={{ gap: theme.space[3] }} testID="myClasses.list">
              {d.classes.map(c => (
                <ClassCard
                  key={c.classCourseId}
                  item={c}
                  onOpen={() => openClass(c.classId, c.classCourseId)}
                  onAttendance={withClass('attendance', c.classId, c.classCourseId)}
                  onGradebook={() => navigation.navigate(GRADEBOOK_ROUTE.classes, { classId: c.classId, classCourseId: c.classCourseId })}
                />
              ))}
            </View>
          )}
        </View>
      )}
    </Screen>
  );
}
