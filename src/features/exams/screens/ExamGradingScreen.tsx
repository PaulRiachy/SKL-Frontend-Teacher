// #78 Exam grading (prototype T gradeExam @2290 is a toast only; there is no screen there). Students' answers have no
// data source yet (open item O-1), so this shows a "not ready" state and points to the gradebook. A published MCQ can still
// be auto-graded (#66: the server flips the status). Detail route `exams.grading` of the `exams` key.
import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from '@react-navigation/native';
import { errorMessageKey } from '@skl/shared/api/errors';
import type { TeacherExamDetail } from '@skl/shared/api/types/exams';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { ErrorState } from '@skl/shared/components/feedback/ErrorState';
import { Screen } from '@skl/shared/components/layout/Screen';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { Text } from '@skl/shared/components/primitives/Text';
import { useAutoGradeExam, useExamSubmissions, useTeacherExam } from '@skl/shared/features/exams/api';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { openDrawerKey } from '@skl/shared/navigation/openDrawerKey';
import { useTheme } from '@skl/shared/theme';
import { haptics } from '@skl/shared/utils/haptics';
import { useExamClassId } from '../examClass';
import type { ExamRouteParams } from '../routes';

export function ExamGradingScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<{ grading: ExamRouteParams }, 'grading'>>();
  const examId = route.params?.examId;
  const query = useTeacherExam(examId);
  const examClassId = useExamClassId(query.data);
  const submissions = useExamSubmissions(examId);
  const autoGrade = useAutoGradeExam(examId ?? '');

  const exam = query.data;
  const header = {
    title: t('examsT.grading.title'),
    subtitle: exam ? `${exam.title} · ${language === 'ar' ? isoLTR(exam.className) : exam.className}` : undefined,
    leading: 'back' as const,
  };

  const run = () =>
    autoGrade.mutate(undefined, {
      onSuccess: () => {
        haptics.light();
        toast.show({ tone: 'success', message: t('examsT.grading.autoGraded') });
      },
      onError: e => {
        haptics.error();
        toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
      },
    });

  return (
    <Screen testID="examGrading" header={header} query={query} skeleton={{ variant: 'card', count: 2 }}>
      {(e: TeacherExamDetail) => (
        <View style={{ gap: theme.space[4] }}>
          {e.status === 'graded' ? (
            <Card testID="examGrading.graded">
              <Text variant="bodySmall" color="textMuted">
                {t('examsT.grading.alreadyGraded')}
              </Text>
            </Card>
          ) : (
            <EmptyState
              icon="clipboard-list"
              title={t('examsT.grading.notReadyTitle')}
              message={t('examsT.grading.notReadyBody')}
              testID="examGrading.notReady"
            />
          )}
          {e.type === 'mcq' && e.status === 'published' && submissions.isError ? (
            <ErrorState
              compact
              error={submissions.error}
              onRetry={() => {
                submissions.refetch();
              }}
              retrying={submissions.isFetching}
              testID="examGrading.submissions.error"
            />
          ) : null}
          {e.type === 'mcq' && e.status === 'published' && submissions.isSuccess && submissions.data.submissions.length === 0 ? (
            <Button
              label={t('examsT.grading.autoGrade')}
              icon="check"
              variant="secondary"
              onPress={run}
              loading={autoGrade.isPending}
              disabled={autoGrade.isPending}
              testID="examGrading.autoGrade"
            />
          ) : null}
          <Button
            label={t('examsT.grading.openGradebook')}
            icon="chart-column"
            onPress={() => openDrawerKey(navigation, 'gradebook', { classId: examClassId })}
            testID="examGrading.gradebook"
          />
        </View>
      )}
    </Screen>
  );
}
