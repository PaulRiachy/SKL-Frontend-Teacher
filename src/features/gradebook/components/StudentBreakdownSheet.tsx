// #52 Student term breakdown (prototype T `studentGrade` @2196; C31): built from the #41 gradebook, no request.
// Header: initials avatar, the name, "{class} · {term} average", the term average /20 over the API's mention.
// One row per assessment (drafts too, "· draft"): title, "{type} · {weight}%", the mark "17/20" or "—"
// ("Absent" when absent). Footnote on how the average is made, then Close.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { GradebookAssessment, GradebookStudent } from '@skl/shared/api/types/grades';
import { toneFor20 } from '@skl/shared/components/domain/ExamRow';
import { InitialsAvatar, initialsOf } from '@skl/shared/components/navigation/InitialsAvatar';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { StatusBadge } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { formatAverage, formatMark, formatNumber, mentionKey } from '@skl/shared/utils/format';

export interface StudentBreakdownSheetProps {
  student: GradebookStudent | null;
  assessments: GradebookAssessment[];
  group: string;
  term: string;
  onClose: () => void;
}

export function StudentBreakdownSheet({ student, assessments, group, term, onClose }: StudentBreakdownSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);
  const avg = student?.termAvg ?? null;
  const mention = student?.mention ? t(mentionKey(student.mention)) : null;

  return (
    <BottomSheet
      visible={!!student}
      onClose={onClose}
      testID="breakdownSheet"
      footer={<Button label={t('common.close')} variant="secondary" onPress={onClose} testID="breakdownSheet.done" />}
    >
      {student ? (
        <View style={{ gap: theme.space[4] }}>
          <View style={[styles.head, { gap: theme.space[3] }]}>
            <InitialsAvatar initials={initialsOf(student.fullName)} size={theme.layout.avatar[48]} bg="accentSoft" fg="accent" />
            <View style={styles.grow}>
              <Text variant="title2" weight={800} accessibilityRole="header">
                {student.fullName}
              </Text>
              <Text variant="caption" color="textMuted">
                {t('gradebook.breakdown.subtitle', { group: ltr(group), term })}
              </Text>
            </View>
            <View
              style={[styles.end, { gap: theme.space[1] }]}
              accessible
              accessibilityLabel={
                avg === null
                  ? t('grades.noMarkYet')
                  : [t('grades.outOf20Value', { value: formatAverage(avg, language) }), mention].filter(Boolean).join(', ')
              }
              testID="breakdownSheet.average"
            >
              <Text variant="title1" weight={800}>
                {avg === null ? '—' : formatAverage(avg, language)}
                {avg === null ? null : (
                  <Text variant="caption" color="textMuted">
                    {t('grades.outOf20Short')}
                  </Text>
                )}
              </Text>
              {mention && avg !== null ? <StatusBadge label={mention} tone={toneFor20(avg)} size="S" /> : null}
            </View>
          </View>
          <Card testID="breakdownSheet.list">
            {assessments.map((a, i) => {
              const b = student.breakdown.find(x => x.assessmentId === a.id);
              const type = t(`gradebook.type.${a.type}`);
              const weight = formatNumber(a.weightPct, language);
              const meta = t(a.status === 'draft' ? 'gradebook.breakdown.itemMetaDraft' : 'gradebook.breakdown.itemMeta', { type, weight });
              const value = b?.isAbsent
                ? t('gradebook.absent')
                : b?.score === null || b?.score === undefined
                  ? '—'
                  : formatMark(b.score, language, b.maxScore);
              return (
                <View
                  key={a.id}
                  accessible
                  accessibilityLabel={[a.title, meta, b?.isAbsent || b?.score == null ? (b?.isAbsent ? t('gradebook.absent') : t('gradebook.notMarked')) : t('gradebook.scoreOutOf', { score: formatNumber(b.score, language), max: formatNumber(b.maxScore, language) })].join(', ')}
                  testID={`breakdownSheet.item.${a.id}`}
                  style={[
                    styles.item,
                    { gap: theme.space[3], paddingVertical: theme.space[3] },
                    i > 0 ? { borderTopWidth: theme.layout.hairline, borderTopColor: theme.colors.border } : null,
                  ]}
                >
                  <View style={styles.grow}>
                    <Text variant="body" weight={700}>
                      {a.title}
                    </Text>
                    <Text variant="caption" color="textMuted">
                      {meta}
                    </Text>
                  </View>
                  <Text variant="body" weight={700} color={b?.isAbsent || b?.score == null ? 'textMuted' : 'text'}>
                    {value}
                  </Text>
                </View>
              );
            })}
          </Card>
          <Text variant="caption" color="textMuted">
            {t('gradebook.breakdown.footnote')}
          </Text>
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  end: { alignItems: 'flex-end' },
  item: { flexDirection: 'row', alignItems: 'center' },
});
