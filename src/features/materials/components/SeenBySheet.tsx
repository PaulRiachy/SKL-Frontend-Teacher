// #69 Seen by students (prototype T `openSeen` @937). Counts "Seen n/N" and "Not yet", a bar, then the students
// not yet first and the ones who have seen it with the time they first opened it. Only student views count.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ClassMaterial, MaterialViewStudent } from '@skl/shared/api/types/materials';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { ErrorState } from '@skl/shared/components/feedback/ErrorState';
import { Skeleton } from '@skl/shared/components/feedback/Skeleton';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { ProgressBar } from '@skl/shared/components/primitives/ProgressBar';
import { StatusBadge } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import { useDelayedFlag } from '@skl/shared/hooks/useDelayedFlag';
import { useMaterialViews } from '@skl/shared/features/materials/api';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import { formatDay, formatTime } from '@skl/shared/utils/dates';
import { formatNumber } from '@skl/shared/utils/format';

export interface SeenBySheetProps {
  /** Open when set. */
  material: ClassMaterial | null;
  /** "EB9 B". */
  group: string;
  onClose: () => void;
}

export function SeenBySheet({ material, group, onClose }: SeenBySheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const query = useMaterialViews(material?.id);
  const data = query.data;
  const showSkeleton = useDelayedFlag(!!material && !data && !query.isError);
  const n = (v: number) => formatNumber(v, language);
  const students = data?.students ?? [];
  const notYet = students.filter(s => !s.seen);
  const seen = students.filter(s => s.seen);

  const when = (iso: string | null) => {
    if (!iso) {
      return '';
    }
    const day = formatDay(iso, language, 'dayMonth');
    return isoLTR(`${day}, ${formatTime(iso)}`);
  };

  const row = (s: MaterialViewStudent) => (
    <View
      key={s.studentId}
      style={[styles.row, { gap: theme.space[3], minHeight: theme.layout.listRowMinHeight, paddingVertical: theme.space[2] }]}
      accessible
      accessibilityLabel={[s.name, s.seen ? t('materials.teacher.seen.seen') : t('materials.teacher.seen.notYet')].join(', ')}
      testID={`seenBy.student.${s.studentId}`}
    >
      <View style={styles.grow}>
        <Text variant="body" weight={700}>
          {s.name}
        </Text>
        {s.seen && s.firstSeenAt ? (
          <Text variant="caption" color="textMuted">
            {t('materials.teacher.seen.firstSeen', { when: when(s.firstSeenAt) })}
          </Text>
        ) : null}
      </View>
      <StatusBadge
        label={s.seen ? t('materials.teacher.seen.seen') : t('materials.teacher.seen.notYet')}
        tone={s.seen ? 'success' : 'neutral'}
        size="S"
      />
    </View>
  );

  let body: React.ReactNode;
  if (data) {
    body =
      students.length === 0 ? (
        <EmptyState icon="users" title={t('materials.teacher.seen.emptyTitle')} message={t('materials.teacher.seen.emptyBody')} testID="seenBy.empty" />
      ) : (
        <View style={{ gap: theme.space[4] }}>
          <View style={{ gap: theme.space[2] }}>
            <Text variant="title2" weight={800} testID="seenBy.count">
              {`${n(data.seenCount)}/${n(data.totalStudents)}`}
            </Text>
            <Text variant="caption" color="textMuted">
              {t('materials.teacher.seen.seen')}
            </Text>
            <ProgressBar
              value={data.totalStudents > 0 ? data.seenCount / data.totalStudents : 0}
              accessibilityLabel={t('materials.teacher.seen.progress', { seen: n(data.seenCount), total: n(data.totalStudents) })}
              testID="seenBy.bar"
            />
          </View>
          {notYet.length > 0 ? (
            <View style={{ gap: theme.space[2] }}>
              <Text variant="caption" weight={700} color="textMuted">
                {t('materials.teacher.seen.notYetCount', { count: notYet.length })}
              </Text>
              <Card>{notYet.map(row)}</Card>
            </View>
          ) : null}
          {seen.length > 0 ? (
            <View style={{ gap: theme.space[2] }}>
              <Text variant="caption" weight={700} color="textMuted">
                {t('materials.teacher.seen.seenCount', { count: seen.length })}
              </Text>
              <Card>{seen.map(row)}</Card>
            </View>
          ) : null}
          <Text variant="caption" color="textMuted" align="center">
            {t('materials.teacher.seen.note')}
          </Text>
        </View>
      );
  } else if (query.isError) {
    body = <ErrorState error={query.error} onRetry={() => query.refetch()} retrying={query.isFetching} testID="seenBy.error" />;
  } else {
    body = showSkeleton ? <Skeleton variant="card" count={3} /> : null;
  }

  return (
    <BottomSheet
      visible={!!material}
      onClose={onClose}
      title={material?.title}
      footer={<Button label={t('common.close')} variant="secondary" onPress={onClose} testID="seenBy.done" />}
      testID="seenBy"
    >
      <View style={{ gap: theme.space[3] }}>
        <Text variant="caption" color="textMuted">
          {t('materials.teacher.seen.subtitle', { group })}
        </Text>
        {body}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
});
