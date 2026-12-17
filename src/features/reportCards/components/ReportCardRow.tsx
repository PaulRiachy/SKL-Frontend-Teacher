// A student row on #56 (prototype `.list-item` @1951): 38 px initials avatar, name (700), "Rank n/size · mention",
// the status tag, and at the end the average (800, danger under 10) over "/20". The whole row is the button.
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ClassReportCardRow } from '@skl/shared/api/types/reportCards';
import { InitialsAvatar, initialsOf } from '@skl/shared/components/navigation/InitialsAvatar';
import { StatusBadge } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import { usePressFeedback } from '@skl/shared/components/primitives/usePressFeedback';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { formatAverage, formatNumber, mentionKey } from '@skl/shared/utils/format';
import { STATUS_TONE, statusKey } from './statusTone';

export interface ReportCardRowProps {
  item: ClassReportCardRow;
  onPress: () => void;
  testID: string;
}

export function ReportCardRow({ item, onPress, testID }: ReportCardRowProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const pressFeedback = usePressFeedback();
  const avg = item.generalAvg === null ? null : formatAverage(item.generalAvg, language);
  const mention = item.mention ? t(mentionKey(item.mention)) : null;
  const rank =
    item.rank === null || item.classSize === null
      ? null
      : t('reportCardsTeacher.rowSub', {
          rank: formatNumber(item.rank, language),
          size: formatNumber(item.classSize, language),
          mention: mention ?? '',
        });
  const status = t(statusKey(item.status));
  const a11y = [item.fullName, avg === null ? t('reportCardsTeacher.rowNoMark') : t('grades.outOf20Value', { value: avg }), rank, status]
    .filter(Boolean)
    .join(', ');

  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint={t('reportCardsTeacher.openHint')}
      style={({ pressed }) => [
        styles.row,
        { gap: theme.space[3], paddingVertical: theme.space[3], minHeight: theme.layout.listRowMinHeight },
        pressFeedback(pressed),
      ]}
    >
      <InitialsAvatar initials={initialsOf(item.fullName)} size={theme.layout.avatar[40]} bg="accentSoft" fg="accent" />
      <View style={[styles.main, { gap: theme.space[1] }]}>
        <Text variant="body" weight={700}>
          {item.fullName}
        </Text>
        {rank ? (
          <Text variant="caption" color="textMuted">
            {rank}
          </Text>
        ) : null}
        <View style={styles.badge}>
          <StatusBadge label={status} tone={STATUS_TONE[item.status]} size="S" testID={`${testID}.status`} />
        </View>
      </View>
      <View style={styles.end}>
        <Text variant="body" weight={800} color={item.generalAvg !== null && item.generalAvg < 10 ? 'danger' : 'text'}>
          {avg ?? '—'}
        </Text>
        <Text variant="caption" color="textMuted">
          {t('reportCardsTeacher.outOf20')}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  main: { flexGrow: 1, flexShrink: 1 },
  badge: { alignSelf: 'flex-start' },
  end: { alignItems: 'flex-end' },
});
