// #77 Exam detail and publish (prototype T openExamT @2285 / publishExam @2289, a sheet there; a screen here, route
// `exams.detail`). Title with "{class} · {type} · {n} questions", a card (Format, Grading, Status, Date, Answer key), the
// attached documents and one primary action by status: Draft → "Publish to {class}", Published → "Grade submissions"
// (#78), Graded → "View results in gradebook" (the exam is an assessment there, spec #6k). 409 / 422 show their message.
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
import { useFeatureAvailable } from '@skl/shared/api/availability';
import { endpoints } from '@skl/shared/api/endpoints';
import { errorMessageKey } from '@skl/shared/api/errors';
import type { TeacherExamDetail } from '@skl/shared/api/types/exams';
import { KeyValueCard } from '@skl/shared/components/data-display/KeyValueCard';
import { ListGroup } from '@skl/shared/components/data-display/ListGroup';
import { SectionHeader } from '@skl/shared/components/data-display/SectionHeader';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { Screen } from '@skl/shared/components/layout/Screen';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { StatusBadge } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import { usePublishExam, useTeacherExam } from '@skl/shared/features/exams/api';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { openDrawerKey } from '@skl/shared/navigation/openDrawerKey';
import { useTheme } from '@skl/shared/theme';
import { formatDay } from '@skl/shared/utils/dates';
import { haptics } from '@skl/shared/utils/haptics';
import { CreateExamSheet } from '../components/CreateExamSheet';
import { useExamClassId } from '../examClass';
import { EXAM_GRADING_ROUTE, type ExamRouteParams } from '../routes';
import { EXAM_STATUS_TONE } from './ExamsScreen';

export function ExamDetailScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  // #78 Grading needs submissions and auto-grade, which the backend does not have (API-DRIFT §2b): no entry then.
  const canGrade = useFeatureAvailable(endpoints.exams.submissions, endpoints.exams.autoGrade);
  const route = useRoute<RouteProp<{ detail: ExamRouteParams }, 'detail'>>();
  const examId = route.params?.examId;
  const query = useTeacherExam(examId);
  const examClassId = useExamClassId(query.data);
  const [editing, setEditing] = useState(false);
  const publish = usePublishExam(examId ?? '');
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);

  const exam = query.data;
  const group = exam ? ltr(exam.className) : '';
  const header = {
    title: exam?.title ?? t('examsT.title'),
    subtitle: exam
      ? t('examsT.detail.subtitle', {
          group,
          type: t(`examsT.type.${exam.type}`),
          questions: t('examsT.questionsCount', { count: exam.questionCount }),
        })
      : undefined,
    leading: 'back' as const,
  };

  if (!examId) {
    return (
      <Screen testID="examDetail" header={header}>
        <EmptyState
          icon="file-text"
          title={t('examsT.detail.missingTitle')}
          message={t('examsT.detail.missingBody')}
          testID="examDetail.missing"
        />
      </Screen>
    );
  }

  const doPublish = (e: TeacherExamDetail) =>
    publish.mutate(undefined, {
      onSuccess: () => {
        haptics.light();
        toast.show({
          tone: 'success',
          message: t('examsT.detail.published', { group: ltr(e.className) }),
        });
      },
      onError: err => {
        haptics.error();
        toast.show({ tone: 'error', message: t(errorMessageKey(err)) });
      },
    });

  const action = (e: TeacherExamDetail) => {
    if (e.status === 'draft') {
      const complete = e.files.length >= 2;
      return (
        <View style={{ gap: theme.space[2] }}>
          {complete ? null : (
            <Text
              variant="bodySmall"
              color="textMuted"
              testID="examDetail.needBoth"
            >
              {t('examsT.detail.needBoth')}
            </Text>
          )}
          <Button
            label={t('examsT.detail.publish', { group: ltr(e.className) })}
            icon="send-horizontal"
            onPress={() => doPublish(e)}
            loading={publish.isPending}
            disabled={publish.isPending || !complete}
            testID="examDetail.publish"
          />
          <Button
            label={t('examsT.detail.edit')}
            icon="pencil"
            variant="secondary"
            onPress={() => setEditing(true)}
            testID="examDetail.edit"
          />
        </View>
      );
    }
    if (e.status === 'published') {
      if (!canGrade) {
        return null;
      }
      return (
        <Button
          label={t('examsT.detail.gradeSubmissions')}
          icon="clipboard-check"
          onPress={() =>
            navigation.navigate(EXAM_GRADING_ROUTE.exams, {
              examId: e.id,
            } satisfies ExamRouteParams)
          }
          testID="examDetail.grade"
        />
      );
    }
    return (
      <Button
        label={t('examsT.detail.viewResults')}
        icon="chart-column"
        variant="secondary"
        onPress={() =>
          openDrawerKey(navigation, 'gradebook', { classId: examClassId })
        }
        testID="examDetail.results"
      />
    );
  };

  return (
    <>
      <Screen
        testID="examDetail"
        header={header}
        query={query}
        skeleton={{ variant: 'card', count: 2 }}
      >
        {(e: TeacherExamDetail) => (
          <View style={{ gap: theme.space[4] }}>
            {e.reviewedAt ? <ReviewCard exam={e} ltr={ltr} /> : null}
            <KeyValueCard
              testID="examDetail.facts"
              rows={[
                {
                  key: 'format',
                  label: t('examsT.detail.format'),
                  value: t(`examsT.type.${e.type}`),
                },
                {
                  key: 'grading',
                  label: t('examsT.detail.grading'),
                  value: t(`examsT.detail.gradingMode.${e.gradingMode}`),
                },
                {
                  key: 'status',
                  label: t('examsT.detail.statusLabel'),
                  badge: {
                    label: t(`examsT.status.${e.status}`),
                    tone: EXAM_STATUS_TONE[e.status],
                  },
                },
                {
                  key: 'date',
                  label: t('examsT.detail.date'),
                  value: e.date
                    ? ltr(formatDay(e.date, language, 'medium'))
                    : t('examsT.noDate'),
                  tabular: true,
                },
                {
                  key: 'answerKey',
                  label: t('examsT.detail.answerKey'),
                  badge: {
                    label: t(
                      e.files.length >= 2
                        ? 'examsT.detail.attached'
                        : 'examsT.detail.missing',
                    ),
                    tone: e.files.length >= 2 ? 'success' : 'warning',
                  },
                },
              ]}
            />
            <View style={{ gap: theme.space[2] }}>
              <SectionHeader title={t('examsT.detail.documents')} />
              {e.files.length === 0 ? (
                <Card testID="examDetail.noFiles">
                  <Text variant="bodySmall" color="textMuted">
                    {t('examsT.detail.noDocuments')}
                  </Text>
                </Card>
              ) : (
                <ListGroup
                  testID="examDetail.files"
                  rows={e.files.map((f, i) => ({
                    key: f.fileId,
                    testID: `examDetail.file.${f.fileId}`,
                    icon: 'file-text' as const,
                    title: ltr(
                      f.name ??
                        t(
                          i === 0
                            ? 'examsT.sheet.paperLabel'
                            : 'examsT.detail.answerKey',
                        ),
                    ),
                  }))}
                />
              )}
            </View>
            {action(e)}
          </View>
        )}
      </Screen>
      {query.data ? (
        <CreateExamSheet
          visible={editing}
          onClose={() => setEditing(false)}
          exam={query.data}
        />
      ) : null}
    </>
  );
}

/** The CMS reviews published exams (C44): the result and, when refused, the reason. */
function ReviewCard({
  exam,
  ltr,
}: {
  exam: TeacherExamDetail;
  ltr: (s: string) => string;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const approved = exam.reviewApproved !== false;
  const date = ltr(
    formatDay((exam.reviewedAt ?? '').slice(0, 10), language, 'medium'),
  );
  return (
    <Card testID="examDetail.review">
      <View style={{ gap: theme.space[2] }}>
        <StatusBadge
          label={t(
            approved
              ? 'examsT.detail.reviewApproved'
              : 'examsT.detail.reviewRejected',
            { date },
          )}
          tone={approved ? 'success' : 'danger'}
        />
        {!approved && exam.rejectionReason ? (
          <Text variant="bodySmall" testID="examDetail.review.reason">
            {t('examsT.detail.reviewReason', { reason: exam.rejectionReason })}
          </Text>
        ) : null}
      </View>
    </Card>
  );
}
