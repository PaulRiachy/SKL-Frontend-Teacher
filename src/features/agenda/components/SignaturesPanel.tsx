// The homeroom's "Parent signatures" panel on #62 (prototype T `agSigPanel` @2328): "Signed 21/28", a bar, the
// "Remind unsigned parents" button (past days with unsigned parents only), then one row per student (→ #64).
// A day that has not happened yet only says that parents sign in the evening.
import React from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type {
  ClassSignatureItem,
  ClassSignatures,
} from '@skl/shared/api/types/agenda';
import { ListGroup } from '@skl/shared/components/data-display/ListGroup';
import { Card } from '@skl/shared/components/primitives/Card';
import { Button } from '@skl/shared/components/primitives/Button';
import { ProgressBar } from '@skl/shared/components/primitives/ProgressBar';
import { Text } from '@skl/shared/components/primitives/Text';
import {
  InitialsAvatar,
  initialsOf,
} from '@skl/shared/components/navigation/InitialsAvatar';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { formatTime } from '@skl/shared/utils/dates';
import { formatNumber } from '@skl/shared/utils/format';

export interface SignaturesPanelProps {
  signatures: ClassSignatures;
  /** The day is today: parents have not had the evening yet. */
  today: boolean;
  /** A past day: reminders are allowed. */
  canRemind: boolean;
  reminded: boolean;
  reminding: boolean;
  onRemind: () => void;
  onOpen: (item: ClassSignatureItem) => void;
}

export function SignaturesPanel({
  signatures,
  today,
  canRemind,
  reminded,
  reminding,
  onRemind,
  onOpen,
}: SignaturesPanelProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const n = (v: number) => formatNumber(v, language);
  const { signedCount, total, items } = signatures;
  const unsigned = total - signedCount;
  const line =
    unsigned === 0
      ? t('classAgenda.sig.allSigned')
      : today
      ? t('classAgenda.sig.evening')
      : t('classAgenda.sig.unsignedCount', { count: unsigned });
  return (
    <View style={{ gap: theme.space[3] }} testID="classAgenda.signatures">
      <Card>
        <Text variant="title2" weight={800} testID="classAgenda.signedCount">
          {t('classAgenda.sig.signed', {
            signed: n(signedCount),
            total: n(total),
          })}
        </Text>
        <Text
          variant="bodySmall"
          color="textMuted"
          style={{ marginTop: theme.space[1] }}
        >
          {line}
        </Text>
        <View style={{ marginTop: theme.space[3] }}>
          <ProgressBar
            value={total > 0 ? signedCount / total : 0}
            color={unsigned === 0 ? 'success' : 'warning'}
            testID="classAgenda.signedBar"
          />
        </View>
        {canRemind && unsigned > 0 ? (
          <View style={{ marginTop: theme.space[3] }}>
            <Button
              variant={reminded ? 'secondary' : 'primary'}
              icon={reminded ? 'check' : 'bell'}
              label={
                reminded
                  ? t('classAgenda.sig.reminded')
                  : t('classAgenda.sig.remindAll')
              }
              accessibilityHint={t('classAgenda.sig.remindAllHint')}
              disabled={reminded || reminding}
              loading={reminding}
              onPress={onRemind}
              testID="classAgenda.remindAll"
            />
          </View>
        ) : null}
      </Card>
      <ListGroup
        rows={items.map(item => ({
          key: item.studentId,
          title: item.studentName,
          subtitle: item.note ? t('classAgenda.sig.withNote') : undefined,
          leading: (
            <InitialsAvatar
              initials={initialsOf(item.studentName)}
              size={theme.layout.avatar[40]}
              bg="accentSoft"
              fg="accent"
            />
          ),
          value:
            item.signed && item.signedAt
              ? formatTime(item.signedAt)
              : undefined,
          badge: item.signed
            ? undefined
            : {
                label: t('classAgenda.sig.notSigned'),
                tone: 'warning' as const,
              },
          chevron: true,
          onPress: () => onOpen(item),
          accessibilityHint: t('classAgenda.sig.rowHint'),
          testID: `classAgenda.sig.${item.studentId}`,
        }))}
        testID="classAgenda.roster"
      />
    </View>
  );
}
