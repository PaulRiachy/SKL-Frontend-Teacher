// #75 Exams (prototype T `exams` @1901): "Create and grade class exams", one row per exam (title · class, type ·
// questions · date, a Draft / Published / Graded tag), a "+" in the header and a "+ Create exam" button under the list.
// A row opens #77 Exam detail. Root of the `exams` drawer key.
import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, type NavigationProp, type ParamListBase } from '@react-navigation/native';
import type { TeacherExamStatus, TeacherExamSummary, TeacherExamsResponse } from '@skl/shared/api/types/exams';
import { ListGroup } from '@skl/shared/components/data-display/ListGroup';
import { Screen } from '@skl/shared/components/layout/Screen';
import type { StatusTone } from '@skl/shared/components/primitives/StatusBadge';
import { Button } from '@skl/shared/components/primitives/Button';
import { useTeacherExams } from '@skl/shared/features/exams/api';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import { formatDay } from '@skl/shared/utils/dates';
import { CreateExamSheet } from '../components/CreateExamSheet';
import { EXAM_DETAIL_ROUTE, type ExamRouteParams } from '../routes';

export const EXAM_STATUS_TONE: Record<TeacherExamStatus, StatusTone> = { draft: 'warning', published: 'info', graded: 'success' };

export function ExamsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const query = useTeacherExams();
  const [creating, setCreating] = useState(false);
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);

  const open = (exam: TeacherExamSummary) => {
    const params: ExamRouteParams = { examId: exam.id };
    navigation.navigate(EXAM_DETAIL_ROUTE.exams, params);
  };
  const meta = (e: TeacherExamSummary) =>
    [t(`examsT.type.${e.type}`), t('examsT.questionsCount', { count: e.questionCount }), e.date ? ltr(formatDay(e.date, language, 'medium')) : t('examsT.noDate')].join(' · ');

  return (
    <>
      <Screen
        testID="exams"
        header={{
          title: t('examsT.title'),
          subtitle: t('examsT.subtitle'),
          actions: [{ icon: 'plus', accessibilityLabel: t('examsT.create'), onPress: () => setCreating(true), testID: 'exams.add' }],
        }}
        query={query}
        isEmpty={(d: TeacherExamsResponse) => d.items.length === 0}
        empty={{
          icon: 'graduation-cap',
          title: t('examsT.emptyTitle'),
          message: t('examsT.emptyBody'),
          actionLabel: t('examsT.create'),
          onAction: () => setCreating(true),
          testID: 'exams.empty',
        }}
        skeleton={{ variant: 'card', count: 3 }}
      >
        {(d: TeacherExamsResponse) => (
          <View style={{ gap: theme.space[4] }}>
            <ListGroup
              testID="exams.list"
              rows={d.items.map(e => ({
                key: e.id,
                testID: `exams.item.${e.id}`,
                icon: 'file-text' as const,
                title: e.title,
                subtitle: `${ltr(e.className)} · ${meta(e)}`,
                badge: { label: t(`examsT.status.${e.status}`), tone: EXAM_STATUS_TONE[e.status] },
                chevron: true,
                onPress: () => open(e),
              }))}
            />
            <Button label={t('examsT.create')} icon="plus" variant="secondary" onPress={() => setCreating(true)} testID="exams.create" />
          </View>
        )}
      </Screen>
      <CreateExamSheet visible={creating} onClose={() => setCreating(false)} />
    </>
  );
}
