// One lesson on #65 (prototype T `lessonlog` @2053): subject chip, "EB9 B · P2", Logged / Missing, the chapter,
// what was covered, "Reviewed ✓" and the material count; a missing one has "Log now" (→ #66 on that slot).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { LessonLogItem } from '@skl/shared/api/types/lessonLog';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { StatusBadge } from '@skl/shared/components/primitives/StatusBadge';
import { SubjectAvatar } from '@skl/shared/components/primitives/SubjectAvatar';
import { Text } from '@skl/shared/components/primitives/Text';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';

export interface LessonRowProps {
  item: LessonLogItem;
  onLog: () => void;
  testID: string;
}

export function LessonRow({ item, onLog, testID }: LessonRowProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const logged = item.status === 'logged';
  const group = language === 'ar' ? isoLTR(item.group) : item.group;
  const title = t('lessonLog.rowLine', { group, period: item.period });
  return (
    <Card
      statusBar={logged ? undefined : 'danger'}
      accessibilityLabel={[
        title,
        item.subject,
        logged ? t('lessonLog.tag.logged') : t('lessonLog.tag.missing'),
        item.chapter,
      ]
        .filter(Boolean)
        .join(', ')}
      testID={testID}
    >
      <View style={[styles.row, { gap: theme.space[3] }]}>
        <SubjectAvatar
          code={item.subjectCode ?? ''}
          size={theme.layout.avatar[40]}
        />
        <View style={styles.grow}>
          <View style={[styles.row, styles.between, { gap: theme.space[2] }]}>
            <Text
              variant="body"
              weight={800}
              style={styles.grow}
              testID={`${testID}.title`}
            >
              {title}
            </Text>
            <StatusBadge
              label={
                logged ? t('lessonLog.tag.logged') : t('lessonLog.tag.missing')
              }
              tone={logged ? 'success' : 'danger'}
              size="S"
              testID={`${testID}.tag`}
            />
          </View>
          {item.chapter ? (
            <Text
              variant="bodySmall"
              weight={700}
              color="accent"
              style={{ marginTop: theme.space[1] }}
              testID={`${testID}.chapter`}
            >
              {item.chapter}
            </Text>
          ) : null}
          {logged ? (
            <>
              {item.covered ? (
                <Text
                  variant="bodySmall"
                  color="textMuted"
                  style={{ marginTop: theme.space[1] }}
                >
                  {`${t('lessonLog.covered')}: ${item.covered}`}
                </Text>
              ) : null}
              <View
                style={[
                  styles.row,
                  styles.wrap,
                  { gap: theme.space[2], marginTop: theme.space[2] },
                ]}
              >
                {item.reviewed ? (
                  <StatusBadge
                    label={t('lessonLog.reviewed')}
                    tone="info"
                    size="S"
                  />
                ) : null}
                {item.materialsCount > 0 ? (
                  <StatusBadge
                    label={t('lessonLog.materials', {
                      count: item.materialsCount,
                    })}
                    tone="neutral"
                    size="S"
                  />
                ) : null}
              </View>
            </>
          ) : (
            <View style={{ marginTop: theme.space[3] }}>
              <Button
                variant="secondary"
                size="S"
                fullWidth={false}
                label={t('lessonLog.logNow')}
                accessibilityHint={t('lessonLog.logNowHint')}
                onPress={onLog}
                testID={`${testID}.log`}
              />
            </View>
          )}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  between: { alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  grow: { flex: 1 },
});
