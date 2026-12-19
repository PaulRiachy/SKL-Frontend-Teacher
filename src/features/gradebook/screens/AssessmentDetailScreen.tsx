// #54 Assessment detail (prototype T `assess` @1804, `togglePublish` @2195; C31, ADR-039). A detail screen in the
// `classes` and `gradebook` stacks. Header: the title, "{class} · {type} · {weight}% of term", edit (#53).
// Stats card: class average in raw points "/{max}", "{graded}/{total} graded", Published/Draft, a bar
// (average / max). "Tap a score to enter or edit it", then the roster: StudentAverageRow + ScorePill → #55.
// "Publish to students & parents" asks first (it sends "Grades posted" pushes; the prototype didn't ask);
// "Unpublish" moves it back to draft. "Export grades" fetches the #48 CSV link and opens it outside the app.
import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from '@react-navigation/native';
import { useFeatureAvailable } from '@skl/shared/api/availability';
import { endpoints } from '@skl/shared/api/endpoints';
import { errorMessageKey, isAppError } from '@skl/shared/api/errors';
import type { AssessmentDetail, AssessmentScore } from '@skl/shared/api/types/grades';
import { ScorePill, scoreLabel } from '@skl/shared/components/domain/ScorePill';
import { StudentAverageRow } from '@skl/shared/components/domain/StudentAverageRow';
import { Callout } from '@skl/shared/components/feedback/Callout';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { Screen } from '@skl/shared/components/layout/Screen';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { ProgressBar } from '@skl/shared/components/primitives/ProgressBar';
import { StatusBadge } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import { useAssessment, useClassGradebook, useExportAssessment, usePublishAssessment } from '@skl/shared/features/gradebook/api';
import { useCourse } from '@skl/shared/features/teacherClasses/api';
import { LRI, PDI, isoLTR, isoParts } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { saveAndOpenText } from '@skl/shared/services/exportFile';
import { useTheme } from '@skl/shared/theme';
import { formatAverage, formatNumber } from '@skl/shared/utils/format';
import { haptics } from '@skl/shared/utils/haptics';
import { AssessmentSheet } from '../components/AssessmentSheet';
import { ScoreSheet } from '../components/ScoreSheet';
import type { AssessmentRouteParams } from '../routes';

export function AssessmentDetailScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<{ assessment: AssessmentRouteParams }, 'assessment'>>();
  const id = route.params?.assessmentId;
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);

  const query = useAssessment(id);
  const a = query.data;
  const { course: classRow } = useCourse(route.params?.classId, route.params?.classCourseId);
  const gradebook = useClassGradebook(route.params?.classId, classRow?.classCourseId ?? route.params?.classCourseId, a?.termId);
  const group = classRow?.group ?? '';
  // Unknown (still loading, or failed) counts as locked: never offer a change the server may refuse.
  const locked = gradebook.data ? gradebook.data.isTermLocked : true;
  const publish = usePublishAssessment(id ?? '');
  const exporter = useExportAssessment();

  const [editing, setEditing] = useState(false);
  // Edit and delete both live in the edit sheet; the backend has neither endpoint yet (API-DRIFT §2a).
  const canEdit = useFeatureAvailable(endpoints.gradebook.updateAssessment, endpoints.gradebook.deleteAssessment);
  const [row, setRow] = useState<AssessmentScore | null>(null);

  const subtitleText = a
    ? t('gradebook.detail.subtitle', {
        group: ltr(group),
        type: t(`gradebook.type.${a.type}`),
        weight: formatNumber(a.weightPct, language),
      })
    : undefined;
  const header = {
    title: a?.title ?? t('gradebook.title'),
    subtitle: subtitleText && language === 'ar' ? isoParts(subtitleText, true) : subtitleText,
    leading: 'back' as const,
    actions:
      a && !locked && canEdit
        ? [{ icon: 'pencil' as const, onPress: () => setEditing(true), accessibilityLabel: t('gradebook.detail.edit'), testID: 'assessment.edit' }]
        : [],
  };

  if (!id) {
    return (
      <Screen testID="assessment" header={header}>
        <EmptyState icon="clipboard-list" title={t('gradebook.detail.missingTitle')} message={t('gradebook.detail.missingBody')} testID="assessment.missing" />
      </Screen>
    );
  }

  const setPublished = (next: boolean) =>
    publish.mutate(next, {
      onSuccess: () => {
        haptics.light();
        toast.show({ tone: 'success', message: t(next ? 'gradebook.detail.publishedToast' : 'gradebook.detail.unpublishedToast') });
      },
      onError: e => {
        haptics.error();
        toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
      },
    });

  const confirmPublish = () =>
    Alert.alert(
      t('gradebook.detail.publishTitle'),
      t('gradebook.detail.publishBody'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('gradebook.detail.publishConfirm'), onPress: () => setPublished(true) },
      ],
      { cancelable: true },
    );

  const exportCsv = async () => {
    try {
      const file = await exporter.mutateAsync({ id, fileName: `${group}_${a?.title ?? 'assessment'}` });
      await saveAndOpenText(file.name, file.text);
      haptics.light();
      toast.show({ tone: 'success', message: t('gradebook.detail.exportedToast') });
    } catch (e) {
      haptics.error();
      toast.show({ tone: 'error', message: isAppError(e) ? t(errorMessageKey(e)) : t('gradebook.detail.exportFailed') });
    }
  };

  const weightUsed = (gradebook.data?.assessments ?? []).filter(x => x.id !== id).reduce((s, x) => s + x.weightPct, 0);

  const footer = a ? (
    <View style={{ gap: theme.space[2] }}>
      {locked ? null : a.status === 'published' ? (
        <Button
          label={t('gradebook.detail.unpublish')}
          variant="secondary"
          onPress={() => setPublished(false)}
          loading={publish.isPending}
          disabled={publish.isPending}
          testID="assessment.unpublish"
        />
      ) : (
        <Button
          label={t('gradebook.detail.publish')}
          icon="send-horizontal"
          onPress={confirmPublish}
          loading={publish.isPending}
          disabled={publish.isPending}
          testID="assessment.publish"
        />
      )}
      <Button
        label={t('gradebook.detail.export')}
        variant="outline"
        icon="download"
        onPress={exportCsv}
        loading={exporter.isPending}
        disabled={exporter.isPending}
        testID="assessment.export"
      />
    </View>
  ) : undefined;

  return (
    <>
      <Screen
        testID="assessment"
        header={header}
        query={query}
        onRefresh={() => Promise.all([query.refetch(), gradebook.refetch()])}
        skeleton={{ variant: 'list', count: 8 }}
        footer={footer}
      >
        {(d: AssessmentDetail) => {
          const maxText = formatNumber(d.maxScore, language);
          const avgText = d.classAverage == null ? '—' : formatAverage(d.classAverage, language);
          return (
            <View style={{ gap: theme.space[4] }}>
              <Card testID="assessment.stats">
                <View style={{ gap: theme.space[3] }}>
                  <View style={[styles.row, { gap: theme.space[3] }]}>
                    <View
                      style={styles.grow}
                      accessible
                      accessibilityLabel={
                        d.classAverage == null
                          ? `${t('gradebook.detail.classAverage')}, ${t('gradebook.notGraded')}`
                          : t('gradebook.detail.averageA11y', { value: avgText, max: maxText })
                      }
                    >
                      <Text variant="overline" color="textMuted">
                        {t('gradebook.detail.classAverage')}
                      </Text>
                      <Text variant="title1" weight={800} testID="assessment.average">
                        {/* One LTR run in Arabic: "14.3/20" must not flip to "20/14.3" (as formatMark). */}
                        {language === 'ar' ? LRI : ''}
                        {avgText}
                        <Text variant="body" color="textMuted">
                          {`/${maxText}`}
                          {language === 'ar' ? PDI : ''}
                        </Text>
                      </Text>
                    </View>
                    <View style={[styles.end, { gap: theme.space[1] }]}>
                      <Text variant="bodySmall" weight={700} testID="assessment.graded">
                        {t('gradebook.detail.gradedCount', {
                          graded: formatNumber(d.gradedCount, language),
                          total: formatNumber(d.totalStudents, language),
                        })}
                      </Text>
                      <StatusBadge
                        label={t(d.status === 'published' ? 'gradebook.published' : 'gradebook.draft')}
                        tone={d.status === 'published' ? 'success' : 'warning'}
                        size="S"
                        testID="assessment.status"
                      />
                    </View>
                  </View>
                  <ProgressBar value={d.classAverage == null || d.maxScore <= 0 ? 0 : d.classAverage / d.maxScore} />
                </View>
              </Card>
              {locked ? (
                <Callout tone="warning" icon="lock" title={t('gradebook.lockedTitle')} text={t('gradebook.lockedBody')} testID="assessment.locked" />
              ) : (
                <Text variant="caption" color="textMuted">
                  {t('gradebook.detail.hint', { max: maxText })}
                </Text>
              )}
              {d.scores.length === 0 ? (
                <EmptyState icon="users" title={t('gradebook.emptyStudentsTitle')} message={t('gradebook.emptyStudentsBody')} testID="assessment.empty" />
              ) : (
                <Card testID="assessment.scores">
                  {d.scores.map(s => (
                    <StudentAverageRow
                      key={s.studentId}
                      fullName={s.fullName}
                      trailing={<ScorePill score={s.score} maxScore={d.maxScore} isAbsent={s.isAbsent} testID={`assessment.score.${s.studentId}.pill`} />}
                      trailingLabel={scoreLabel(t, language, s.score, d.maxScore, s.isAbsent)}
                      onPress={locked ? undefined : () => setRow(s)}
                      accessibilityHint={locked ? undefined : t('gradebook.editScoreHint')}
                      testID={`assessment.score.${s.studentId}`}
                    />
                  ))}
                </Card>
              )}
            </View>
          );
        }}
      </Screen>
      {a ? (
        <>
          <AssessmentSheet
            visible={editing}
            mode={{ kind: 'edit', assessment: a }}
            subtitle={classRow ? t('gradebook.sheet.subtitle', { subject: classRow.subjectName, group: ltr(group) }) : ltr(group)}
            weightUsed={weightUsed}
            onClose={() => setEditing(false)}
            onDeleted={() => navigation.goBack()}
          />
          <ScoreSheet assessment={a} row={row} onClose={() => setRow(null)} />
        </>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  end: { alignItems: 'flex-end' },
});
