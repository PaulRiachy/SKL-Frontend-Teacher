// #74 Swap request (prototype T swapDuty @2476 / sendSwap @2481). C44: a swap is duty for duty, so the sheet asks
// for the colleague, then which of their duties you take in exchange, and a reason (≤ 1000). The colleague answers
// first, then the academic coordinator. A pending request is edited (PUT, which resets both approvals and bumps the
// revision); otherwise a new one is sent (POST). 409 EXAM_CONFLICT shows its message.
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey } from '@skl/shared/api/errors';
import { SWAP_REASON_MAX, type InvigilationDuty } from '@skl/shared/api/types/exams';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { ErrorState } from '@skl/shared/components/feedback/ErrorState';
import { Skeleton } from '@skl/shared/components/feedback/Skeleton';
import { SelectField } from '@skl/shared/components/inputs/SelectField';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { Text } from '@skl/shared/components/primitives/Text';
import { TextArea } from '@skl/shared/components/primitives/TextArea';
import { useMySwaps, useRequestSwap, useSwapCandidates } from '@skl/shared/features/exams/api';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import { formatDay, formatTimeRange } from '@skl/shared/utils/dates';
import { haptics } from '@skl/shared/utils/haptics';

export interface SwapSheetProps {
  duty: InvigilationDuty | null;
  onClose: () => void;
}

export function SwapSheet({ duty, onClose }: SwapSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const candidates = useSwapCandidates(duty?.dutyId);
  const request = useRequestSwap(duty?.dutyId ?? '');
  const mySwaps = useMySwaps();
  // The duty only carries the short form of its swap; the full request (colleague, duty, reason) is in the list.
  const pending = duty?.swap?.status === 'pending' ? (mySwaps.data?.outgoing.find(s => s.id === duty.swap?.id) ?? null) : null;
  const [colleague, setColleague] = useState<string | null>(null);
  const [replacementDuty, setReplacementDuty] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [errors, setErrors] = useState<{ colleague?: string; duty?: string; reason?: string }>({});

  // Fresh values when the sheet opens, and once more when the request being edited arrives (never over typing).
  const seededFor = useRef<string | null>(null);
  useEffect(() => {
    if (!duty) {
      seededFor.current = null;
      return;
    }
    const key = pending?.id ?? '';
    if (seededFor.current !== key) {
      seededFor.current = key;
      setColleague(pending?.replacementTeacherId ?? null);
      setReplacementDuty(pending?.replacementDutyId ?? null);
      setReason(pending?.reason ?? '');
      setErrors({});
    }
  }, [duty, pending]);

  const items = candidates.data?.items ?? [];
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);
  const theirDuties = items.find(c => c.teacherId === colleague)?.duties ?? [];

  const submit = () => {
    const next = {
      colleague: colleague ? undefined : t('invig.swap.needColleague'),
      duty: replacementDuty ? undefined : t('invig.swap.needDuty'),
      reason: reason.trim() ? undefined : t('invig.swap.needReason'),
    };
    setErrors(next);
    if (!colleague || !replacementDuty || !reason.trim()) {
      haptics.error();
      return;
    }
    const name = items.find(c => c.teacherId === colleague)?.name ?? '';
    request.mutate(
      { replacementTeacherId: colleague, replacementDutyId: replacementDuty, reason: reason.trim(), swapId: pending?.id },
      {
        onSuccess: () => {
          haptics.light();
          toast.show({ tone: 'success', message: pending ? t('invig.swap.updated') : t('invig.swap.sent', { name }) });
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
      visible={!!duty}
      onClose={onClose}
      title={t(pending ? 'invig.swap.editTitle' : 'invig.swap.title')}
      variant="full"
      footer={
        <Button
          label={t(pending ? 'invig.swap.save' : 'invig.swap.submit')}
          icon="send-horizontal"
          onPress={submit}
          loading={request.isPending}
          disabled={request.isPending || items.length === 0}
          testID="swapRequest.submit"
        />
      }
      testID="swapRequest"
    >
      <View style={{ gap: theme.space[4] }}>
        {duty ? (
          <Text variant="caption" color="textMuted">
            {[duty.exam, ltr(formatDay(duty.date, language, 'medium')), formatTimeRange(duty.start, duty.end, language), ltr(duty.room)].join(' · ')}
          </Text>
        ) : null}
        {candidates.isLoading ? (
          <Skeleton variant="card" count={2} testID="swapRequest.skeleton" />
        ) : candidates.isError ? (
          <ErrorState error={candidates.error} onRetry={() => candidates.refetch()} retrying={candidates.isFetching} compact testID="swapRequest.error" />
        ) : items.length === 0 ? (
          <EmptyState icon="users" title={t('invig.swap.noCandidates')} testID="swapRequest.noCandidates" />
        ) : (
          <>
            <SelectField
              label={t('invig.swap.with')}
              options={items.map(c => ({ key: c.teacherId, label: c.name }))}
              value={colleague}
              onChange={id => {
                setColleague(id);
                setReplacementDuty(null);
              }}
              error={errors.colleague}
              requirement="required"
              testID="swapRequest.with"
            />
            <SelectField
              label={t('invig.swap.dutyLabel')}
              placeholder={t('invig.swap.dutyPlaceholder')}
              options={theirDuties.map(d => ({
                key: d.dutyId,
                label: [ltr(formatDay(d.date, language, 'medium')), formatTimeRange(d.start, d.end, language), ltr(d.room)].join(' · '),
              }))}
              value={replacementDuty}
              onChange={setReplacementDuty}
              disabled={!colleague}
              error={errors.duty}
              requirement="required"
              testID="swapRequest.duty"
            />
            <TextArea
              label={t('invig.swap.reasonLabel')}
              value={reason}
              onChange={setReason}
              maxLength={SWAP_REASON_MAX}
              placeholder={t('invig.swap.reasonPlaceholder')}
              error={errors.reason}
              requirement="required"
              testID="swapRequest.reason"
            />
            <Card>
              <Text variant="bodySmall" color="textMuted">
                {t('invig.swap.info')}
              </Text>
            </Card>
          </>
        )}
      </View>
    </BottomSheet>
  );
}
