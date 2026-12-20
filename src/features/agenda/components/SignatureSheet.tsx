// #64 Signature detail (prototype T `agSigSheet` @2349): the student and the day, the parent's signature image
// with who signed and when, and the note to the teacher. Not signed: "Not signed yet" and, for a past day, "Remind
// this parent". No request of its own (the row already carries the signature); the reminder is #76 for one student.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey } from '@skl/shared/api/errors';
import type { ClassSignatureItem } from '@skl/shared/api/types/agenda';
import { SignatureImage } from '@skl/shared/components/domain/AgendaDayCard';
import { Callout } from '@skl/shared/components/feedback/Callout';
import {
  InitialsAvatar,
  initialsOf,
} from '@skl/shared/components/navigation/InitialsAvatar';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { Text } from '@skl/shared/components/primitives/Text';
import { useSignaturePicture } from '@skl/shared/features/agenda/api';
import { useRemindUnsigned } from '@skl/shared/features/agenda/teacherApi';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import { formatDay, formatTime } from '@skl/shared/utils/dates';
import { haptics } from '@skl/shared/utils/haptics';

export interface SignatureSheetProps {
  /** Open when set. */
  item: ClassSignatureItem | null;
  classId: string;
  date: string;
  group: string;
  /** Reminders are for past days. */
  canRemind: boolean;
  onClose: () => void;
}

export function SignatureSheet({
  item,
  classId,
  date,
  group,
  canRemind,
  onClose,
}: SignatureSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const remind = useRemindUnsigned(classId);
  const picture = useSignaturePicture(
    item?.signed ? item.imageFileId ?? undefined : undefined,
  );
  const day = formatDay(date, language, 'medium');
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);

  const sendReminder = () => {
    if (!item) {
      return;
    }
    remind.mutate(
      { date, studentIds: [item.studentId] },
      {
        onSuccess: res => {
          if (res.queuedCount === 0) {
            toast.show({ tone: 'info', message: t('errors.NOTHING_TO_REMIND') });
            onClose();
            return;
          }
          haptics.light();
          toast.show({
            tone: 'success',
            message: t('classAgenda.sig.remindedOne', {
              name: item.studentName,
            }),
          });
          onClose();
        },
        onError: e => {
          haptics.error();
          toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
        },
      },
    );
  };

  return (
    <BottomSheet
      visible={!!item}
      onClose={onClose}
      title={t('classAgenda.sig.sheetTitle')}
      footer={
        <Button
          variant="secondary"
          label={t('common.close')}
          onPress={onClose}
          testID="signatureSheet.done"
        />
      }
      testID="signatureSheet"
    >
      {item ? (
        <View style={{ gap: theme.space[4] }}>
          <View style={[styles.head, { gap: theme.space[3] }]}>
            <InitialsAvatar
              initials={initialsOf(item.studentName)}
              size={theme.layout.avatar[48]}
              bg="accentSoft"
              fg="accent"
            />
            <View style={styles.grow}>
              <Text variant="title2" weight={800} testID="signatureSheet.name">
                {item.studentName}
              </Text>
              <Text variant="caption" color="textMuted">
                {`${group} · ${ltr(day)}`}
              </Text>
            </View>
          </View>
          {item.signed && item.signedAt ? (
            <>
              <SignatureImage
                signer={item.studentName}
                uri={picture.uri}
                error={picture.error}
                onRetry={picture.retry}
                height={theme.layout.signaturePad.height}
                testID="signatureSheet"
              />
              <Text
                variant="bodySmall"
                color="textMuted"
                align="center"
                testID="signatureSheet.signedAt"
              >
                {t('classAgenda.sig.signedAt', {
                  day: ltr(formatDay(item.signedAt, language, 'medium')),
                  time: formatTime(item.signedAt),
                })}
              </Text>
              {item.note ? (
                <Card testID="signatureSheet.note">
                  <Text variant="caption" weight={700} color="textMuted">
                    {t('classAgenda.sig.noteToTeacher')}
                  </Text>
                  <Text variant="body" style={{ marginTop: theme.space[1] }}>
                    {item.note}
                  </Text>
                </Card>
              ) : null}
            </>
          ) : (
            <View style={{ gap: theme.space[3] }}>
              <Callout
                tone="warning"
                icon="clock"
                title={t('classAgenda.sig.notSignedYet')}
                testID="signatureSheet.unsigned"
              />
              {canRemind ? (
                <Button
                  icon="bell"
                  label={t('classAgenda.sig.remindOne')}
                  onPress={sendReminder}
                  loading={remind.isPending}
                  disabled={remind.isPending}
                  testID="signatureSheet.remind"
                />
              ) : null}
            </View>
          )}
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
});
