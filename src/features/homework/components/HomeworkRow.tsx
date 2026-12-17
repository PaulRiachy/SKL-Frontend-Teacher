// One homework card on #58 (prototype T `homework` @2014): subject tile, title, "Due Thu 12 Nov", the status pill,
// a progress bar with "7/8", and "7 submitted · 4 returned · 1 missing" (missing only once it is past due).
// The whole card opens #60.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ClassHomeworkItem } from '@skl/shared/api/types/homework';
import { Card } from '@skl/shared/components/primitives/Card';
import { ProgressBar } from '@skl/shared/components/primitives/ProgressBar';
import { StatusBadge } from '@skl/shared/components/primitives/StatusBadge';
import { SubjectAvatar } from '@skl/shared/components/primitives/SubjectAvatar';
import { Text } from '@skl/shared/components/primitives/Text';
import { useNow } from '@skl/shared/hooks/useNow';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import { formatDay } from '@skl/shared/utils/dates';
import { formatNumber } from '@skl/shared/utils/format';
import { duePhase, homeworkTag } from './homeworkTag';

export interface HomeworkRowProps {
  item: ClassHomeworkItem;
  subjectCode: string;
  onPress: () => void;
  testID: string;
}

export function HomeworkRow({ item, subjectCode, onPress, testID }: HomeworkRowProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const now = useNow();
  const tag = homeworkTag(t, item, now);
  const past = duePhase(item.dueDate, now) === 'past';
  const missing = item.totalStudents - item.submittedCount;
  const share = item.totalStudents > 0 ? item.submittedCount / item.totalStudents : 0;
  const n = (v: number) => formatNumber(v, language);
  const ratio = `${n(item.submittedCount)}/${n(item.totalStudents)}`;
  const due = formatDay(item.dueDate, language, 'medium');
  const dueLine = t('homeworkReview.dueLine', { date: language === 'ar' ? isoLTR(due) : due });
  const summary = [
    t('homeworkReview.summary.submitted', { count: item.submittedCount }),
    t('homeworkReview.summary.returned', { count: item.markedCount }),
    ...(past && missing > 0 ? [t('homeworkReview.summary.missing', { count: missing })] : []),
  ].join(' · ');

  return (
    <Card
      onPress={onPress}
      accessibilityLabel={[item.title, dueLine, tag.label, t('homeworkReview.countA11y', { done: n(item.submittedCount), total: n(item.totalStudents) })].join(', ')}
      accessibilityHint={t('homeworkReview.openHint')}
      testID={testID}
    >
      <View style={[styles.row, { gap: theme.space[3] }]}>
        <SubjectAvatar code={subjectCode} size={theme.layout.avatar[40]} />
        <View style={styles.grow}>
          <Text variant="body" weight={800} testID={`${testID}.title`}>
            {item.title}
          </Text>
          <Text variant="caption" color="textMuted" style={{ marginTop: theme.space[1] }}>
            {dueLine}
          </Text>
        </View>
        <StatusBadge label={tag.label} tone={tag.tone} testID={`${testID}.tag`} />
      </View>
      <View style={[styles.row, { gap: theme.space[3], marginTop: theme.space[3] }]}>
        <View style={styles.grow}>
          <ProgressBar value={share} testID={`${testID}.progress`} />
        </View>
        <Text variant="bodySmall" weight={800} testID={`${testID}.count`}>
          {ratio}
        </Text>
      </View>
      <Text variant="caption" color="textMuted" style={{ marginTop: theme.space[2] }}>
        {summary}
      </Text>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
});
