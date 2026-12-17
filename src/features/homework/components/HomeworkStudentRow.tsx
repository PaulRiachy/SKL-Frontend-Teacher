// One student on #60 (prototype T `hwreview` @2034): 40 px initials avatar, the name (600) over a status line
// ("Submitted on time" / "Submitted late" in warning / "Missing" in danger once past due / "Not submitted yet"), and at
// the end the mark pill once returned, "Review" when handed in but not marked, "Missing" past due, else "—".
// The whole row is the button (opens #61) and reads as one.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { HomeworkStudentRow as Row } from '@skl/shared/api/types/homework';
import { ScorePill, scoreLabel } from '@skl/shared/components/domain/ScorePill';
import { InitialsAvatar, initialsOf } from '@skl/shared/components/navigation/InitialsAvatar';
import { StatusBadge } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import { usePressFeedback } from '@skl/shared/components/primitives/usePressFeedback';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';

export interface HomeworkStudentRowProps {
  row: Row;
  maxMark: number;
  /** The due date has passed (a student with no hand-in is then "Missing"). */
  past: boolean;
  onPress: () => void;
  testID: string;
}

export function HomeworkStudentRow({ row, maxMark, past, onPress, testID }: HomeworkStudentRowProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const pressFeedback = usePressFeedback();
  const handedIn = row.status === 'submitted' || row.status === 'marked';
  const line = handedIn
    ? { text: t(row.late ? 'homeworkReview.detail.line.late' : 'homeworkReview.detail.line.onTime'), color: row.late ? ('warningOn' as const) : ('textMuted' as const) }
    : past
      ? { text: t('homeworkReview.detail.line.missing'), color: 'dangerOn' as const }
      : { text: t('homeworkReview.detail.line.notYet'), color: 'textMuted' as const };
  const marked = row.status === 'marked' && row.mark !== null;
  const end = marked ? (
    <ScorePill score={row.mark} maxScore={maxMark} testID={`${testID}.mark`} />
  ) : handedIn ? (
    <StatusBadge label={t('homeworkReview.detail.tagReview')} tone="info" size="S" testID={`${testID}.review`} />
  ) : past ? (
    <StatusBadge label={t('homeworkReview.detail.tagMissing')} tone="danger" size="S" testID={`${testID}.missing`} />
  ) : (
    <StatusBadge label={t('homeworkReview.detail.tagNone')} tone="neutral" size="S" testID={`${testID}.none`} />
  );
  const a11y = [row.fullName, line.text, marked ? scoreLabel(t, language, row.mark, maxMark) : undefined].filter(Boolean).join(', ');

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint={t('homeworkReview.detail.openStudent', { name: row.fullName })}
      style={({ pressed }) => [
        styles.row,
        { gap: theme.space[3], paddingVertical: theme.space[2], minHeight: theme.layout.listRowMinHeight },
        pressFeedback(pressed),
      ]}
    >
      <InitialsAvatar initials={initialsOf(row.fullName)} size={theme.layout.avatar[40]} bg="accentSoft" fg="accent" />
      <View style={styles.name}>
        <Text variant="body" weight={600}>
          {row.fullName}
        </Text>
        <Text variant="caption" color={line.color} weight={line.color === 'textMuted' ? undefined : 700}>
          {line.text}
        </Text>
      </View>
      {end}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  name: { flex: 1 },
});
