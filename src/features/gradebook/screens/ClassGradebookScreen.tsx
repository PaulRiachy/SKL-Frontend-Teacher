// #51 Gradebook for one class (prototype T `gradebook` @1787, `gbTab` @2180, `gbList` @2181; C31). A detail screen
// in the `classes` and `gradebook` stacks (routes.ts). "{subject} · {class} · {term}" under the title; the accent
// hero: class term average /20, the API's mention, "{n} students · pass mark 10/20", "{published}/{total}
// published". Tabs (one #41 response): Assessments (AssessmentRow → #54) and Students (StudentAverageRow → #52
// sheet). "New assessment" opens #53. A locked term says so and hides the changes.
import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from '@react-navigation/native';
import type { ClassGradebook, GradebookStudent } from '@skl/shared/api/types/grades';
import { HeroCard } from '@skl/shared/components/data-display/HeroCard';
import { AssessmentRow } from '@skl/shared/components/domain/AssessmentRow';
import { StudentAverageRow } from '@skl/shared/components/domain/StudentAverageRow';
import { Callout } from '@skl/shared/components/feedback/Callout';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { Screen } from '@skl/shared/components/layout/Screen';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { SegmentedControl } from '@skl/shared/components/primitives/SegmentedControl';
import { useCmsConfig } from '@skl/shared/features/config/api';
import { useClassGradebook } from '@skl/shared/features/gradebook/api';
import { useCourse } from '@skl/shared/features/teacherClasses/api';
import { useRole } from '@skl/shared/hooks/useRole';
import { isoLTR, isoParts } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { formatAverage, formatNumber, mentionKey } from '@skl/shared/utils/format';
import { AssessmentSheet } from '../components/AssessmentSheet';
import { StudentBreakdownSheet } from '../components/StudentBreakdownSheet';
import { ASSESSMENT_ROUTE, stackOf, type AssessmentRouteParams, type GradebookRouteParams } from '../routes';

type Tab = 'assessments' | 'students';

export function ClassGradebookScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const role = useRole();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<{ gradebook: GradebookRouteParams }, 'gradebook'>>();
  const classId = route.params?.classId;
  const { course } = useCourse(classId, route.params?.classCourseId);
  const classCourseId = course?.classCourseId ?? route.params?.classCourseId;
  const stack = stackOf(route.name);
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);

  const query = useClassGradebook(classId, classCourseId, route.params?.termId);
  const academic = useCmsConfig(role, language).data?.academicConfig;
  const termId = route.params?.termId ?? academic?.activeTermId;
  const term = academic?.terms?.find(x => x.termId === termId)?.label ?? '';
  const row = course;
  const group = row?.group ?? '';

  const [tab, setTab] = useState<Tab>('assessments');
  const [creating, setCreating] = useState(false);
  const [student, setStudent] = useState<GradebookStudent | null>(null);

  const subtitleText = row ? t('gradebook.subtitle', { subject: row.subjectName, group: ltr(group), term }) : undefined;
  const subtitle = subtitleText && language === 'ar' ? isoParts(subtitleText, true) : subtitleText;
  const header = { title: t('gradebook.title'), subtitle, leading: 'back' as const };

  if (!classId) {
    return (
      <Screen testID="gradebook" header={header}>
        <EmptyState icon="layout-grid" title={t('gradebook.missingTitle')} message={t('gradebook.missingBody')} testID="gradebook.missing" />
      </Screen>
    );
  }

  const openAssessment = (assessmentId: string) => {
    const params: AssessmentRouteParams = { assessmentId, classId, classCourseId };
    navigation.navigate(ASSESSMENT_ROUTE[stack], params);
  };

  const weightUsed = (query.data?.assessments ?? []).reduce((sum, a) => sum + a.weightPct, 0);

  return (
    <>
    <Screen
      testID="gradebook"
      header={header}
      query={query}
      onRefresh={() => Promise.all([query.refetch()])}
      skeleton={{ variant: 'list', count: 6 }}
    >
      {(d: ClassGradebook) => (
          <View style={{ gap: theme.space[4] }}>
            <HeroCard
              eyebrow={t('gradebook.heroEyebrow')}
              title={d.mention ? t(mentionKey(d.mention)) : t('gradebook.noAverage')}
              caption={t('gradebook.studentsLine', { count: d.students.length })}
              value={d.classAvg == null ? '—' : formatAverage(d.classAvg, language)}
              valueCaption={t('gradebook.outOf20')}
              chips={[
                {
                  key: 'published',
                  tone: 'neutral',
                  label: t('gradebook.publishedChip', {
                    published: formatNumber(d.publishedCount, language),
                    total: formatNumber(d.totalCount, language),
                  }),
                },
              ]}
              testID="gradebook.hero"
            />
            {d.isTermLocked ? (
              <Callout tone="warning" icon="lock" title={t('gradebook.lockedTitle')} text={t('gradebook.lockedBody')} testID="gradebook.locked" />
            ) : null}
            <SegmentedControl<Tab>
              segments={[
                { key: 'assessments', label: t('gradebook.tabAssessments') },
                { key: 'students', label: t('gradebook.tabStudents') },
              ]}
              value={tab}
              onChange={setTab}
              accessibilityLabel={t('gradebook.tabsLabel')}
              testID="gradebook.tabs"
            />
            {tab === 'assessments' ? (
              d.assessments.length === 0 ? (
                <EmptyState
                  icon="clipboard-list"
                  title={t('gradebook.emptyAssessmentsTitle')}
                  message={t('gradebook.emptyAssessmentsBody')}
                  testID="gradebook.emptyAssessments"
                />
              ) : (
                <View style={{ gap: theme.space[3] }} testID="gradebook.assessments">
                  {d.assessments.map(a => (
                    <AssessmentRow
                      key={a.id}
                      title={a.title}
                      type={a.type}
                      maxScore={a.maxScore}
                      weightPct={a.weightPct}
                      status={a.status}
                      avg={a.avg}
                      onPress={() => openAssessment(a.id)}
                      accessibilityHint={t('gradebook.openAssessmentHint')}
                      testID={`gradebook.assessment.${a.id}`}
                    />
                  ))}
                </View>
              )
            ) : d.students.length === 0 ? (
              <EmptyState icon="users" title={t('gradebook.emptyStudentsTitle')} message={t('gradebook.emptyStudentsBody')} testID="gradebook.emptyStudents" />
            ) : (
              <Card testID="gradebook.students">
                {d.students.map(s => (
                  <StudentAverageRow
                    key={s.studentId}
                    fullName={s.fullName}
                    average={s.termAvg}
                    mention={s.mention}
                    onPress={() => setStudent(s)}
                    accessibilityHint={t('gradebook.openStudentHint')}
                    testID={`gradebook.student.${s.studentId}`}
                  />
                ))}
              </Card>
            )}
            {d.isTermLocked || !termId ? null : (
              <Button
                label={t('gradebook.newAssessment')}
                variant="secondary"
                icon="plus"
                onPress={() => setCreating(true)}
                testID="gradebook.new"
              />
            )}
          </View>
      )}
    </Screen>
    <AssessmentSheet
      visible={creating}
      mode={{ kind: 'create', classId, classCourseId: classCourseId ?? '', termId: termId ?? '' }}
      subtitle={row ? t('gradebook.sheet.subtitle', { subject: row.subjectName, group: ltr(group) }) : ''}
      weightUsed={weightUsed}
      onClose={() => setCreating(false)}
    />
    <StudentBreakdownSheet
      student={student}
      assessments={query.data?.assessments ?? []}
      group={group}
      term={term}
      onClose={() => setStudent(null)}
    />
    </>
  );
}
