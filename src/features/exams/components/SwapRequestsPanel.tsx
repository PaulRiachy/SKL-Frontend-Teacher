// C44 Swaps tab of the exam timetable: the requests colleagues made to me (accept / refuse, sending the revision I saw)
// and the ones I made (edit, cancel), newest first. A swap is duty for duty; the response carries ids and both duties,
// not names. Accepting leaves the request pending: the academic coordinator decides next (in the CMS).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey } from '@skl/shared/api/errors';
import type { InvigilationDuty, SwapDuty, SwapRequest, SwapRequestsResponse, SwapStatus } from '@skl/shared/api/types/exams';
import { SectionHeader } from '@skl/shared/components/data-display/SectionHeader';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { StatusBadge, type StatusTone } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import { useCancelSwap, useDecideSwap } from '@skl/shared/features/exams/api';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import { formatDay, formatTimeRange } from '@skl/shared/utils/dates';
import { haptics } from '@skl/shared/utils/haptics';

const TONE: Record<SwapStatus, StatusTone> = { pending: 'warning', approved: 'success', rejected: 'danger', cancelled: 'neutral' };

export interface SwapRequestsPanelProps {
  data: SwapRequestsResponse;
  /** My duties (to open the edit sheet on the right one). */
  duties: InvigilationDuty[];
  onEdit: (duty: InvigilationDuty) => void;
}

export function SwapRequestsPanel({ data, duties, onEdit }: SwapRequestsPanelProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  return (
    <View style={{ gap: theme.space[4] }} testID="swaps.list">
      <View style={{ gap: theme.space[2] }}>
        <SectionHeader title={t('invig.swaps.incoming')} />
        {data.incoming.length === 0 ? (
          <EmptyState icon="arrow-left-right" title={t('invig.swaps.emptyIncoming')} testID="swaps.incoming.empty" />
        ) : (
          data.incoming.map(s => <SwapCard key={s.id} swap={s} incoming duties={duties} onEdit={onEdit} />)
        )}
      </View>
      <View style={{ gap: theme.space[2] }}>
        <SectionHeader title={t('invig.swaps.outgoing')} />
        {data.outgoing.length === 0 ? (
          <EmptyState icon="arrow-left-right" title={t('invig.swaps.emptyOutgoing')} testID="swaps.outgoing.empty" />
        ) : (
          data.outgoing.map(s => <SwapCard key={s.id} swap={s} incoming={false} duties={duties} onEdit={onEdit} />)
        )}
      </View>
    </View>
  );
}

interface SwapCardProps {
  swap: SwapRequest;
  incoming: boolean;
  duties: InvigilationDuty[];
  onEdit: (duty: InvigilationDuty) => void;
}

function SwapCard({ swap, incoming, duties, onEdit }: SwapCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const decide = useDecideSwap(swap.id);
  const cancel = useCancelSwap(swap.id);
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);
  const line = (d: SwapDuty) => [ltr(formatDay(d.date, language, 'medium')), formatTimeRange(d.start, d.end, language), ltr(d.room)].join(' · ');
  const open = swap.status === 'pending' && (!incoming || swap.colleagueApproval === 'pending');
  const busy = decide.isPending || cancel.isPending;
  const own = duties.find(d => d.dutyId === swap.dutyId);

  const fail = (e: unknown) => {
    haptics.error();
    toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
  };
  const answer = (approved: boolean) =>
    decide.mutate(
      { approved, revision: swap.revision },
      {
        onSuccess: () => {
          haptics.light();
          toast.show({ tone: 'success', message: t(approved ? 'invig.swaps.accepted' : 'invig.swaps.refused') });
        },
        onError: fail,
      },
    );

  return (
    <Card testID={`swaps.${swap.id}`}>
      <View style={{ gap: theme.space[2] }}>
        <View style={[styles.between, { gap: theme.space[2] }]}>
          <StatusBadge label={t(`invig.swaps.status.${swap.status}`)} tone={TONE[swap.status]} testID={`swaps.${swap.id}.status`} />
          <Text variant="caption" color="textMuted">
            {t('invig.swaps.colleague', { state: t(`invig.swaps.approval.${swap.colleagueApproval}`) })} ·{' '}
            {t('invig.swaps.coordinator', { state: t(`invig.swaps.approval.${swap.coordinatorApproval}`) })}
          </Text>
        </View>
        <Text variant="bodySmall" weight={700}>
          {t(incoming ? 'invig.swaps.offers' : 'invig.swaps.give', { duty: line(swap.duty) })}
        </Text>
        <Text variant="bodySmall" weight={700}>
          {t(incoming ? 'invig.swaps.wants' : 'invig.swaps.take', { duty: line(swap.replacementDuty) })}
        </Text>
        <Text variant="caption" color="textMuted">
          {t('invig.swaps.reason', { reason: swap.reason })}
        </Text>
        {open ? (
          <View style={[styles.row, { gap: theme.space[2] }]}>
            {incoming ? (
              <>
                <Button
                  label={t('invig.swaps.accept')}
                  icon="check"
                  size="S"
                  fullWidth={false}
                  onPress={() => answer(true)}
                  disabled={busy}
                  loading={decide.isPending}
                  testID={`swaps.${swap.id}.accept`}
                />
                <Button
                  label={t('invig.swaps.refuse')}
                  icon="x"
                  variant="outline"
                  size="S"
                  fullWidth={false}
                  onPress={() => answer(false)}
                  disabled={busy}
                  testID={`swaps.${swap.id}.refuse`}
                />
              </>
            ) : (
              <>
                {own ? (
                  <Button
                    label={t('invig.swaps.edit')}
                    icon="pencil"
                    variant="secondary"
                    size="S"
                    fullWidth={false}
                    onPress={() => onEdit(own)}
                    disabled={busy}
                    testID={`swaps.${swap.id}.edit`}
                  />
                ) : null}
                <Button
                  label={t('invig.swaps.cancel')}
                  icon="x"
                  variant="outline"
                  size="S"
                  fullWidth={false}
                  onPress={() =>
                    cancel.mutate(undefined, {
                      onSuccess: () => {
                        haptics.light();
                        toast.show({ tone: 'success', message: t('invig.swaps.cancelled') });
                      },
                      onError: fail,
                    })
                  }
                  disabled={busy}
                  loading={cancel.isPending}
                  testID={`swaps.${swap.id}.cancel`}
                />
              </>
            )}
          </View>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  between: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap' },
});
