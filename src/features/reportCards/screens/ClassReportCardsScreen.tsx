// #56 Report-card checklist (prototype T `reportcards` @1945, `openReportCards` @2398; C32). A detail screen in the
// `classes` and `reportCards` stacks (routes.ts). Class chips (prototype) switch the class; the summary card shows
// "n/total approved", "Comments due … · issued …" and a progress bar; four tiles count draft / commented / submitted /
// approved; one row per student (roster order) opens #57. Mention, rank and average come from the API.
import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from '@react-navigation/native';
import type { ClassReportCards } from '@skl/shared/api/types/reportCards';
import { StatTiles } from '@skl/shared/components/data-display/StatTiles';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { Screen } from '@skl/shared/components/layout/Screen';
import { Card } from '@skl/shared/components/primitives/Card';
import { FilterChips } from '@skl/shared/components/primitives/FilterChips';
import { ProgressBar } from '@skl/shared/components/primitives/ProgressBar';
import { Text } from '@skl/shared/components/primitives/Text';
import { useClassReportCards } from '@skl/shared/features/reportCards/api';
import { useTeacherClasses } from '@skl/shared/features/teacherClasses/api';
import { isoLTR, isoParts } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { formatDay } from '@skl/shared/utils/dates';
import { formatNumber } from '@skl/shared/utils/format';
import { ReportCardRow } from '../components/ReportCardRow';
import { BULLETIN_ROUTE, stackOf, type BulletinRouteParams, type ReportCardsRouteParams } from '../routes';

export function ClassReportCardsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<{ checklist: ReportCardsRouteParams }, 'checklist'>>();
  const classId = route.params?.classId;
  const stack = stackOf(route.name);
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);

  const query = useClassReportCards(classId);
  const classes = useTeacherClasses('all');

  const subtitleText = query.data?.term;
  const subtitle = subtitleText && language === 'ar' ? isoParts(subtitleText, true) : subtitleText;
  const header = { title: t('reportCardsTeacher.title'), subtitle, leading: 'back' as const };

  if (!classId) {
    return (
      <Screen testID="reportCards" header={header}>
        <EmptyState icon="file-text" title={t('reportCardsTeacher.missingTitle')} message={t('reportCardsTeacher.missingBody')} testID="reportCards.missing" />
      </Screen>
    );
  }

  // One chip per course (class + subject): S1 B appears twice for a two-subject teacher, so the key is the course.
  const rows = classes.data?.classes ?? [];
  const chips = rows.map(c => ({
    key: c.classCourseId,
    label:
      (c.isHomeroom ? t('reportCardsTeacher.homeroomChip', { group: ltr(c.group) }) : ltr(c.group)) +
      (rows.filter(r => r.classId === c.classId).length > 1 ? ` · ${c.subjectName}` : ''),
  }));
  const activeCourse = route.params?.classCourseId ?? rows.find(r => r.classId === classId)?.classCourseId;

  const open = (reportCardId: string) => {
    const params: BulletinRouteParams = { reportCardId, classId, classCourseId: route.params?.classCourseId };
    navigation.navigate(BULLETIN_ROUTE[stack], params);
  };

  return (
    <Screen
      testID="reportCards"
      header={header}
      query={query}
      onRefresh={() => Promise.all([query.refetch(), classes.refetch()])}
      isEmpty={(d: ClassReportCards) => d.students.length === 0}
      empty={{ icon: 'file-text', title: t('reportCardsTeacher.emptyTitle'), message: t('reportCardsTeacher.emptyBody'), testID: 'reportCards.empty' }}
      skeleton={{ variant: 'list', count: 6 }}
    >
      {(d: ClassReportCards) => {
        const due = d.commentsDueAt ? formatDay(d.commentsDueAt, language) : null;
        const release = d.releaseAt ? formatDay(d.releaseAt, language) : null;
        const fraction = d.summary.total === 0 ? 0 : d.summary.approved / d.summary.total;
        return (
          <View style={{ gap: theme.space[4] }}>
            {chips.length > 1 ? (
              <FilterChips
                options={chips}
                value={activeCourse ?? ''}
                onChange={id =>
                  navigation.setParams({ classId: rows.find(r => r.classCourseId === id)?.classId, classCourseId: id } as Partial<ReportCardsRouteParams>)
                }
                accessibilityLabel={t('reportCardsTeacher.classChipsLabel')}
                testID="reportCards.classes"
              />
            ) : null}
            <Card testID="reportCards.summary">
              <View style={{ gap: theme.space[2] }}>
                <Text variant="body" weight={700} testID="reportCards.approved">
                  {t('reportCardsTeacher.approvedOf', {
                    approved: formatNumber(d.summary.approved, language),
                    total: formatNumber(d.summary.total, language),
                  })}
                </Text>
                {due && release ? (
                  <Text variant="caption" color="textMuted">
                    {t('reportCardsTeacher.dates', { due, release })}
                  </Text>
                ) : null}
                <ProgressBar
                  value={fraction}
                  color="success"
                  accessibilityLabel={t('reportCardsTeacher.progressLabel', {
                    approved: formatNumber(d.summary.approved, language),
                    total: formatNumber(d.summary.total, language),
                  })}
                  testID="reportCards.progress"
                />
              </View>
            </Card>
            {/* Two rows of two: "Commented" doesn't fit a quarter-width tile. */}
            <View style={{ gap: theme.space[2] }} testID="reportCards.tiles">
              <StatTiles
                testID="reportCards.tiles.progress"
                compact
                centered
                items={[
                  { key: 'draft', value: formatNumber(d.summary.draft, language), label: t('reportCardsTeacher.tileDraft') },
                  { key: 'commented', value: formatNumber(d.summary.commented, language), label: t('reportCardsTeacher.tileCommented') },
                ]}
              />
              <StatTiles
                testID="reportCards.tiles.done"
                compact
                centered
                items={[
                  { key: 'submitted', value: formatNumber(d.summary.submitted, language), label: t('reportCardsTeacher.tileSubmitted') },
                  { key: 'approved', value: formatNumber(d.summary.approved, language), label: t('reportCardsTeacher.tileApproved'), tone: 'success' },
                ]}
              />
            </View>
            <Card testID="reportCards.students">
              {d.students.map(s => (
                <ReportCardRow key={s.reportCardId} item={s} onPress={() => open(s.reportCardId)} testID={`reportCards.student.${s.studentId}`} />
              ))}
            </Card>
          </View>
        );
      }}
    </Screen>
  );
}

