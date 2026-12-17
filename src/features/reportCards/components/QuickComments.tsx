// The four quick comments of the prototype (`QC`, rcAdd @2407) as a wrapped group of chips under a comment box.
// Choosing one SETS the box to that sentence (it replaces what was there, it no longer appends); the chip whose
// sentence is in the box shows as selected, and tapping it again empties the box. Wrapped, not a scrolling row, so
// every option is visible at once (also in Arabic and at large text).
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Text } from '@skl/shared/components/primitives/Text';
import { usePressFeedback } from '@skl/shared/components/primitives/usePressFeedback';
import { useTheme } from '@skl/shared/theme';

export const QUICK_KEYS = ['excellent', 'regular', 'progress', 'participate'] as const;
export type QuickKey = (typeof QUICK_KEYS)[number];

/** The box text for a chip: the sentence with a full stop (prototype). */
export const quickText = (sentence: string) => `${sentence}.`;

/** Same sentence, ignoring surrounding spaces and a trailing full stop. */
const normal = (s: string) => s.trim().replace(/[.\s]+$/, '');

export interface QuickCommentsProps {
  /** The current text of the box. */
  value: string;
  onChange: (text: string) => void;
  disabled?: boolean;
  testID: string;
}

export function QuickComments({ value, onChange, disabled = false, testID }: QuickCommentsProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const pressFeedback = usePressFeedback();
  const slop = (theme.layout.minTouch - theme.layout.chipHeight) / 2;

  return (
    <View style={{ gap: theme.space[2] }} testID={testID}>
      <Text variant="caption" color="textMuted" weight={600}>
        {t('reportCardsTeacher.editor.quickLabel')}
      </Text>
      <View style={[styles.wrap, { gap: theme.space[2] }]} accessibilityRole="radiogroup" accessibilityLabel={t('reportCardsTeacher.editor.quickLabel')}>
        {QUICK_KEYS.map(key => {
          const sentence = t(`reportCardsTeacher.quick.${key}`);
          const selected = normal(value) === sentence;
          return (
            <Pressable
              key={key}
              testID={`${testID}.${key}`}
              disabled={disabled}
              accessibilityRole="radio"
              accessibilityLabel={sentence}
              accessibilityHint={t(selected ? 'reportCardsTeacher.editor.quickClearHint' : 'reportCardsTeacher.editor.quickSetHint')}
              accessibilityState={{ checked: selected, selected, disabled }}
              hitSlop={{ top: slop, bottom: slop }}
              onPress={() => onChange(selected ? '' : quickText(sentence))}
              style={({ pressed }) => [
                styles.chip,
                {
                  minHeight: theme.layout.chipHeight,
                  paddingHorizontal: theme.space[3],
                  paddingVertical: theme.space[1],
                  borderRadius: theme.radius.pill,
                  borderWidth: theme.layout.hairline,
                  borderColor: selected ? theme.colors.accent : theme.colors.border,
                  backgroundColor: selected ? theme.colors.accent : theme.colors.surface,
                },
                pressFeedback(pressed),
              ]}
            >
              <Text variant="bodySmall" weight={selected ? 700 : 600} color={selected ? 'onAccent' : 'text'}>
                {sentence}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { alignItems: 'center', justifyContent: 'center' },
});
