// One period on #62 (prototype T `agRowHtml` @2316): period, subject chip, subject + "You", the teacher, the topic,
// "Later today" / "Not logged" tags, and "Log now" for your own lesson that ended without a log.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ClassAgendaEntry } from '@skl/shared/api/types/agenda';
import { Button } from '@skl/shared/components/primitives/Button';
import { StatusBadge } from '@skl/shared/components/primitives/StatusBadge';
import { SubjectAvatar } from '@skl/shared/components/primitives/SubjectAvatar';
import { Text } from '@skl/shared/components/primitives/Text';
import { useTheme } from '@skl/shared/theme';

export interface EntryRowProps {
  entry: ClassAgendaEntry;
  /** Opens #66 for this period. Only given for the teacher's own lessons. */
  onLog?: () => void;
  testID: string;
}

export function EntryRow({ entry, onLog, testID }: EntryRowProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const later = !!entry.laterToday;
  const missing = entry.status === 'notLogged' && !later;
  const period = t('agenda.period', { n: entry.period });
  const caption = [entry.teacher, entry.mine ? t('classAgenda.you') : null]
    .filter(Boolean)
    .join(' · ');
  return (
    <View
      accessible
      accessibilityLabel={[
        period,
        entry.subject,
        caption,
        entry.topic,
        later
          ? t('agenda.laterToday')
          : missing
          ? t('classAgenda.notLogged')
          : null,
      ]
        .filter(Boolean)
        .join(', ')}
      style={[
        styles.row,
        {
          gap: theme.space[3],
          opacity: later ? theme.layout.disabledOpacity : 1,
        },
      ]}
      testID={testID}
    >
      <View style={styles.avatar}>
        <SubjectAvatar
          code={entry.subjectCode ?? ''}
          size={theme.layout.avatar[40]}
        />
        <Text variant="caption" color="textMuted" weight={800} align="center">
          {period}
        </Text>
      </View>
      <View style={styles.grow}>
        <View style={[styles.row, { gap: theme.space[2] }]}>
          <Text variant="body" weight={800} style={styles.grow}>
            {entry.subject}
          </Text>
          {later ? (
            <StatusBadge
              label={t('agenda.laterToday')}
              tone="neutral"
              size="S"
              testID={`${testID}.later`}
            />
          ) : null}
          {missing ? (
            <StatusBadge
              label={t('classAgenda.notLogged')}
              tone="danger"
              size="S"
              testID={`${testID}.missing`}
            />
          ) : null}
        </View>
        <Text variant="caption" color="textMuted">
          {caption}
        </Text>
        {entry.topic ? (
          <Text
            variant="bodySmall"
            weight={700}
            style={{ marginTop: theme.space[1] }}
            testID={`${testID}.topic`}
          >
            {entry.topic}
          </Text>
        ) : null}
        {missing && onLog ? (
          <View style={{ marginTop: theme.space[2] }}>
            <Button
              variant="secondary"
              size="S"
              fullWidth={false}
              label={t('classAgenda.logNow')}
              accessibilityHint={t('classAgenda.logNowHint')}
              onPress={onLog}
              testID={`${testID}.log`}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  grow: { flex: 1 },
  avatar: { alignItems: 'center' },
});
