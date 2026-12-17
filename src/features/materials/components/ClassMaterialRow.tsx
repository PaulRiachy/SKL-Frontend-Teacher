// One material on #27 (prototype T `cmRow` @901): the shared MaterialRow (type tile, title, meta), "⋯" for #68, and
// under it either "Seen by 22/28" with a bar (→ #69) or, when hidden, the "Hidden" tag and "Not visible to students".
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { ClassMaterial } from '@skl/shared/api/types/materials';
import { MaterialRow } from '@skl/shared/components/domain/MaterialRow';
import { IconButton } from '@skl/shared/components/primitives/IconButton';
import { ProgressBar } from '@skl/shared/components/primitives/ProgressBar';
import { StatusBadge } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { formatNumber } from '@skl/shared/utils/format';
import { toMaterialItem } from '../classMaterial';

export interface ClassMaterialRowProps {
  material: ClassMaterial;
  onOpen: () => void;
  onManage: () => void;
  onSeen: () => void;
  testID: string;
}

export function ClassMaterialRow({ material: m, onOpen, onManage, onSeen, testID }: ClassMaterialRowProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const n = (v: number) => formatNumber(v, language);
  const seenLabel = t('materials.teacher.seenBy', { seen: n(m.seenCount), total: n(m.totalStudents) });
  const share = m.totalStudents > 0 ? m.seenCount / m.totalStudents : 0;

  return (
    <View testID={testID}>
      <View style={[styles.row, { gap: theme.space[1] }]}>
        <View style={styles.grow}>
          <MaterialRow material={toMaterialItem(m)} onOpen={onOpen} hidden={m.hidden} testID={`${testID}.open`} />
        </View>
        <IconButton
          icon="ellipsis"
          variant="plain"
          onPress={onManage}
          accessibilityLabel={t('materials.teacher.moreFor', { title: m.title })}
          testID={`${testID}.more`}
        />
      </View>
      {m.hidden ? (
        <View style={[styles.row, { gap: theme.space[2], paddingBottom: theme.space[2] }]} testID={`${testID}.hidden`}>
          <StatusBadge label={t('materials.teacher.hidden')} tone="neutral" size="S" />
          <Text variant="caption" color="textMuted" style={styles.grow}>
            {t('materials.teacher.hiddenNote')}
          </Text>
        </View>
      ) : (
        <Pressable
          onPress={onSeen}
          accessibilityRole="button"
          accessibilityLabel={`${seenLabel}, ${m.title}`}
          accessibilityHint={t('materials.teacher.seenHint')}
          testID={`${testID}.seen`}
          style={[styles.row, { gap: theme.space[3], minHeight: theme.layout.minTouch }]}
        >
          <View style={styles.grow}>
            <ProgressBar value={share} testID={`${testID}.seenBar`} />
          </View>
          <Text variant="caption" weight={700} color="textMuted" testID={`${testID}.seenCount`}>
            {seenLabel}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
});
