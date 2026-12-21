// #60 Homework detail, titled "Homework review" (prototype T `hwreview` @2023, `openHwReview` @2401; C33). A detail
// screen in the `classes` and `homeworkReview` stacks. Summary card: "DUE THU 12 NOV", "7/8 submitted", the status
// pill, a progress bar, four tiles (On time · Late · Missing / Not yet · Returned) and the instructions. "Remind {n}
// missing students & parents" (#38, everyone pending; hidden when nobody is pending). One row per student → the #61
// sheet. Opening a hand-in's file goes to the Material viewer of this stack (`<stack>.viewer`).
import React, { useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from '@react-navigation/native';
import { errorMessageKey } from '@skl/shared/api/errors';
import type { HomeworkStudentRow as Row, TeacherHomeworkDetail } from '@skl/shared/api/types/homework';
import { StatTiles } from '@skl/shared/components/data-display/StatTiles';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { Screen } from '@skl/shared/components/layout/Screen';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { ProgressBar } from '@skl/shared/components/primitives/ProgressBar';
import { StatusBadge } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import { useDeleteHomework, useRemindHomework, useTeacherHomework } from '@skl/shared/features/homework/api';
import { kindForContentType, openViewer, type ViewerItem } from '@skl/shared/features/materials/viewerRoute';
import { useCourse } from '@skl/shared/features/teacherClasses/api';
import { useNow } from '@skl/shared/hooks/useNow';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR, isoParts } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import { formatDay } from '@skl/shared/utils/dates';
import { formatNumber } from '@skl/shared/utils/format';
import { haptics } from '@skl/shared/utils/haptics';
import { HomeworkStudentRow } from '../components/HomeworkStudentRow';
import { ReviewSheet } from '../components/ReviewSheet';
import { duePhase, homeworkTag } from '../components/homeworkTag';
import { stackOf, type HomeworkDetailRouteParams } from '../routes';

export function HomeworkDetailScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const now = useNow();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<{ detail: HomeworkDetailRouteParams }, 'detail'>>();
  const homeworkId = route.params?.homeworkId;
  const classId = route.params?.classId;
  const stack = stackOf(route.name);
  const query = useTeacherHomework(homeworkId);
  const { course } = useCourse(classId, route.params?.classCourseId);
  const remind = useRemindHomework(homeworkId ?? '');
  const remove = useDeleteHomework(homeworkId ?? '');
  const [student, setStudent] = useState<Row | null>(null);

  const group = course?.group ?? '';
  const d = query.data;
  const subtitleText = d ? t('homeworkReview.detail.subtitle', { title: d.title, group: language === 'ar' ? isoLTR(group) : group }) : undefined;
  const header = {
    title: t('homeworkReview.detail.title'),
    subtitle: subtitleText && language === 'ar' ? isoParts(subtitleText, true) : subtitleText,
    leading: 'back' as const,
  };

  if (!homeworkId) {
    return (
      <Screen testID="homeworkDetail" header={header}>
        <EmptyState icon="book" title={t('homeworkReview.detail.missingTitle')} message={t('homeworkReview.detail.missingBody')} testID="homeworkDetail.missing" />
      </Screen>
    );
  }

  const sendReminders = () => {
    remind.mutate(
      { notifyStudent: true, notifyParent: true },
      {
        onSuccess: res => {
          haptics.light();
          toast.show({ tone: 'success', message: t('homeworkReview.detail.reminded', { count: res.studentCount }) });
        },
        onError: e => {
          haptics.error();
          toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
        },
      },
    );
  };

  const confirmDelete = () =>
    Alert.alert(
      t('homeworkReview.deleteTitle'),
      t('homeworkReview.deleteBody'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('homeworkReview.deleteConfirm'),
          style: 'destructive',
          onPress: () =>
            remove.mutate(undefined, {
              onSuccess: () => {
                haptics.light();
                toast.show({ tone: 'success', message: t('homeworkReview.deletedToast') });
                navigation.goBack();
              },
              onError: e => {
                haptics.error();
                toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
              },
            }),
        },
      ],
      { cancelable: true },
    );

  const openFiles = (items: ViewerItem[], index: number) => {
    setStudent(null);
    openViewer(navigation, stack === 'classes' ? 'classes' : 'homeworkReview', items, index);
  };

  return (
    <>
      <Screen
        testID="homeworkDetail"
        header={header}
        query={query}
        onRefresh={() => query.refetch()}
        skeleton={{ variant: 'card', count: 3 }}
      >
        {(h: TeacherHomeworkDetail) => {
          const past = duePhase(h.dueDate, now) === 'past';
          const tag = homeworkTag(t, h, now);
          const n = (v: number) => formatNumber(v, language);
          const due = formatDay(h.dueDate, language, 'medium');
          const dueText = t('homeworkReview.detail.due', { date: language === 'ar' ? isoLTR(due) : due });
          const share = h.totalStudents > 0 ? h.submittedCount / h.totalStudents : 0;
          return (
            <View style={{ gap: theme.space[4] }}>
              <Card testID="homeworkDetail.summary">
                <View style={styles.top}>
                  <View style={styles.grow}>
                    <Text variant="caption" weight={700} color="textMuted">
                      {dueText}
                    </Text>
                    <Text variant="title1" testID="homeworkDetail.count">
                      {`${n(h.submittedCount)}/${n(h.totalStudents)} `}
                      <Text variant="body" color="textMuted">
                        {t('homeworkReview.detail.submittedOf')}
                      </Text>
                    </Text>
                  </View>
                  <StatusBadge label={tag.label} tone={tag.tone} testID="homeworkDetail.tag" />
                </View>
                <View style={{ marginTop: theme.space[3] }}>
                  <ProgressBar value={share} accessibilityLabel={t('homeworkReview.countA11y', { done: n(h.submittedCount), total: n(h.totalStudents) })} testID="homeworkDetail.progress" />
                </View>
                <View style={{ marginTop: theme.space[3] }}>
                  <StatTiles
                    compact
                    items={[
                      { key: 'onTime', value: n(h.submittedCount - h.lateCount), label: t('homeworkReview.detail.onTime'), tone: 'success' },
                      { key: 'late', value: n(h.lateCount), label: t('homeworkReview.detail.late'), tone: 'warning' },
                      {
                        key: 'missing',
                        value: n(h.notSubmittedCount),
                        label: t(past ? 'homeworkReview.detail.missing' : 'homeworkReview.detail.notYet'),
                        tone: past && h.notSubmittedCount > 0 ? 'danger' : undefined,
                      },
                      { key: 'returned', value: n(h.markedCount), label: t('homeworkReview.detail.returned') },
                    ]}
                    testID="homeworkDetail.tiles"
                  />
                </View>
                {h.instructions ? (
                  <Text variant="bodySmall" color="textMuted" style={{ marginTop: theme.space[3] }} testID="homeworkDetail.instructions">
                    {h.instructions}
                  </Text>
                ) : null}
              </Card>
              {h.attachments && h.attachments.length > 0 ? (
                <Card testID="homeworkDetail.attachments">
                  {h.attachments.map((f, i) => (
                    <Pressable
                      key={f.fileId}
                      accessibilityRole="button"
                      accessibilityLabel={f.name}
                      onPress={() =>
                        openFiles(
                          (h.attachments ?? []).map(a => ({ fileId: a.fileId, title: a.name, kind: kindForContentType(a.contentType) })),
                          i,
                        )
                      }
                      testID={`homeworkDetail.attachment.${f.fileId}`}
                      style={[styles.link, { minHeight: theme.layout.minTouch }]}
                    >
                      <Text variant="bodySmall" weight={700} color="accent">
                        {f.name}
                      </Text>
                    </Pressable>
                  ))}
                </Card>
              ) : null}
              {h.notSubmittedCount > 0 ? (
                <Button
                  label={t('homeworkReview.detail.remind', { count: h.notSubmittedCount })}
                  variant="secondary"
                  icon="bell-ring"
                  onPress={sendReminders}
                  loading={remind.isPending}
                  disabled={remind.isPending}
                  testID="homeworkDetail.remind"
                />
              ) : null}
              {h.students.length === 0 ? (
                <EmptyState
                  icon="users"
                  title={t('homeworkReview.detail.studentsEmptyTitle')}
                  message={t('homeworkReview.detail.studentsEmptyBody')}
                  testID="homeworkDetail.empty"
                />
              ) : (
                <Card testID="homeworkDetail.students">
                  {h.students.map(s => (
                    <HomeworkStudentRow
                      key={s.studentId}
                      row={s}
                      maxMark={h.maxMark}
                      past={past}
                      onPress={() => setStudent(s)}
                      testID={`homeworkDetail.student.${s.studentId}`}
                    />
                  ))}
                </Card>
              )}
              {h.submittedCount === 0 ? (
                <Button
                  label={t('homeworkReview.delete')}
                  variant="outline"
                  icon="trash-2"
                  onPress={confirmDelete}
                  loading={remove.isPending}
                  disabled={remove.isPending}
                  testID="homeworkDetail.delete"
                />
              ) : null}
            </View>
          );
        }}
      </Screen>
      <ReviewSheet
        homeworkId={homeworkId}
        title={d?.title ?? ''}
        student={student}
        dueDate={d?.dueDate ?? ''}
        onClose={() => setStudent(null)}
        onOpenFiles={openFiles}
      />
    </>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'flex-start' },
  grow: { flex: 1 },
  link: { justifyContent: 'center' },
});
