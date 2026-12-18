// #55 Edit a score (prototype T `editScore` @2200, `quickScore` @2205, `saveScore` @2206; C31, ADR-039). The student's
// name, "{title} · out of {max}", the score field (decimals allowed: the spec's example is 17.5, the prototype
// truncated; "12,5" works too), quick chips for the maximum and 80 % of it (they only fill the field), an Absent
// switch (absent ≠ 0: the score is left out of the average, spec #55), optional feedback, "Save score & feedback".
// Empty score + not absent = not marked. Out of range is checked here and by the server (422); a 409
// SCORE_CONFLICT refetches (the hook) and says so.
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey, isAppError } from '@skl/shared/api/errors';
import { SCORE_FEEDBACK_MAX, type AssessmentDetail, type AssessmentScore } from '@skl/shared/api/types/grades';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Text } from '@skl/shared/components/primitives/Text';
import { TextArea } from '@skl/shared/components/primitives/TextArea';
import { TextField } from '@skl/shared/components/primitives/TextField';
import { Toggle } from '@skl/shared/components/primitives/Toggle';
import { useSetScore } from '@skl/shared/features/gradebook/api';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { formatNumber } from '@skl/shared/utils/format';
import { haptics } from '@skl/shared/utils/haptics';
import { parseDecimal } from './AssessmentSheet';

const QUICK_SHARE = 0.8;

export interface ScoreSheetProps {
  assessment: AssessmentDetail;
  /** The row being edited; null = closed. */
  row: AssessmentScore | null;
  onClose: () => void;
}

export function ScoreSheet({ assessment, row, onClose }: ScoreSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const save = useSetScore(assessment.id);
  const [score, setScore] = useState('');
  const [absent, setAbsent] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState<string | undefined>();
  const max = assessment.maxScore;
  const maxText = formatNumber(max, language);

  useEffect(() => {
    if (row) {
      setScore(row.score == null ? '' : formatNumber(row.score, language));
      setAbsent(row.isAbsent);
      setFeedback(row.feedback ?? '');
      setError(undefined);
    }
  }, [row, language]);

  const quick = [max, Math.round(max * QUICK_SHARE)].filter((v, i, all) => all.indexOf(v) === i);

  const submit = () => {
    if (!row) {
      return;
    }
    let value: number | null = null;
    if (!absent && score.trim()) {
      value = parseDecimal(score);
      if (!(value >= 0 && value <= max)) {
        haptics.error();
        setError(t('gradebook.score.invalid', { max: maxText }));
        return;
      }
    }
    save.mutate(
      { studentId: row.studentId, score: absent ? null : value, isAbsent: absent, feedback, editToken: row.editToken },
      {
        onSuccess: () => {
          haptics.light();
          toast.show({ tone: 'success', message: t('gradebook.score.saved') });
          onClose();
        },
        onError: e => {
          haptics.error();
          toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
          // Someone else saved first (409 SCORE_CONFLICT): the hook refetches; close so the sheet reopens on the new score.
          if (isAppError(e) && e.code === 'SCORE_CONFLICT') {
            onClose();
          }
        },
      },
    );
  };

  return (
    <BottomSheet
      visible={!!row}
      onClose={onClose}
      title={row?.fullName}
      variant="full"
      testID="scoreSheet"
      footer={
        <Button label={t('gradebook.score.save')} onPress={submit} loading={save.isPending} disabled={save.isPending} testID="scoreSheet.save" />
      }
    >
      <View style={{ gap: theme.space[4] }}>
        <Text variant="caption" color="textMuted">
          {t('gradebook.score.subtitle', { title: assessment.title, max: maxText })}
        </Text>
        <TextField
          label={t('gradebook.score.label')}
          value={absent ? '' : score}
          onChange={text => {
            setScore(text);
            setError(undefined);
          }}
          placeholder={t('gradebook.score.placeholder', { max: maxText })}
          keyboardType="decimal-pad"
          error={error}
          disabled={absent}
          testID="scoreSheet.score"
        />
        <View style={[styles.row, { gap: theme.space[2] }]}>
          {quick.map(v => {
            const label = formatNumber(v, language);
            return (
              <Button
                key={v}
                label={label}
                variant="secondary"
                size="S"
                fullWidth={false}
                disabled={absent}
                onPress={() => {
                  setScore(label);
                  setError(undefined);
                }}
                accessibilityLabel={t('gradebook.score.quickA11y', { value: label })}
                testID={`scoreSheet.quick.${v}`}
              />
            );
          })}
        </View>
        <View style={[styles.row, styles.between, { gap: theme.space[3] }]}>
          <View style={styles.grow}>
            <Text variant="body" weight={600}>
              {t('gradebook.score.absent')}
            </Text>
            <Text variant="caption" color="textMuted">
              {t('gradebook.score.absentHint')}
            </Text>
          </View>
          <Toggle
            value={absent}
            onChange={next => {
              setAbsent(next);
              setError(undefined);
            }}
            accessibilityLabel={t('gradebook.score.absent')}
            accessibilityHint={t('gradebook.score.absentHint')}
            testID="scoreSheet.absent"
          />
        </View>
        <TextArea
          label={t('gradebook.score.feedback')}
          value={feedback}
          onChange={setFeedback}
          maxLength={SCORE_FEEDBACK_MAX}
          placeholder={t('gradebook.score.feedbackPlaceholder')}
          requirement="optional"
          testID="scoreSheet.feedback"
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  between: { flexWrap: 'nowrap' },
  grow: { flex: 1 },
});
