// #53 New / edit assessment (prototype T `newAssessment` @2207 / `addAssessment` @2212; C31, ADR-039). Name,
// type, "Out of" and "Weight %" (defaults 20 and 10). The type is the spec enum (FilterChips), not the
// prototype's free text. Checks before sending: a name, a maximum above 0, a weight of 1–100 that fits in what is
// left of the term (100 − the other assessments). Server answers land on their field: ASSESSMENT_TITLE_EXISTS (name),
// MAX_BELOW_SCORE (out of), ASSESSMENT_WEIGHT_BUDGET_EXCEEDED (weight); anything else is a toast. "Create as draft" (#42).
// Edit (#44) sends only the changed fields; a draft can be deleted (#45) after a confirm. An assessment made from
// an exam is read-only here (edited in Exams).
import React, { useEffect, useRef, useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey, isAppError } from '@skl/shared/api/errors';
import {
  ASSESSMENT_TITLE_MAX,
  ASSESSMENT_TYPES,
  type AssessmentDetail,
  type AssessmentType,
  type UpdateAssessmentRequest,
} from '@skl/shared/api/types/grades';
import { Callout } from '@skl/shared/components/feedback/Callout';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { FilterChips } from '@skl/shared/components/primitives/FilterChips';
import { Text } from '@skl/shared/components/primitives/Text';
import { TextField } from '@skl/shared/components/primitives/TextField';
import { useCreateAssessment, useDeleteAssessment, useUpdateAssessment } from '@skl/shared/features/gradebook/api';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { formatNumber } from '@skl/shared/utils/format';
import { haptics } from '@skl/shared/utils/haptics';

const DEFAULT_MAX = 20;
const DEFAULT_WEIGHT = 10;

export type AssessmentSheetMode =
  | { kind: 'create'; classId: string; classCourseId: string; termId: string }
  | { kind: 'edit'; assessment: AssessmentDetail };

export interface AssessmentSheetProps {
  visible: boolean;
  mode: AssessmentSheetMode;
  /** "Mathematics · EB9 B". */
  subtitle: string;
  /** Sum of the OTHER assessments' weights this term. */
  weightUsed: number;
  onClose: () => void;
  /** After a delete: the caller leaves the deleted assessment's screen. */
  onDeleted?: () => void;
}

type Field = 'title' | 'maxScore' | 'weightPct';
type Errors = Partial<Record<Field, string>>;

/** "12,5" (French keyboards) and "12.5" both read as 12.5; anything else is NaN. */
export function parseDecimal(text: string): number {
  const s = text.trim().replace(',', '.');
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
}

export function AssessmentSheet({ visible, mode, subtitle, weightUsed, onClose, onDeleted }: AssessmentSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const editing = mode.kind === 'edit' ? mode.assessment : null;
  const readOnly = editing?.source === 'exam';

  const [title, setTitle] = useState('');
  const [type, setType] = useState<AssessmentType>('quiz');
  const [max, setMax] = useState(String(DEFAULT_MAX));
  const [weight, setWeight] = useState(String(DEFAULT_WEIGHT));
  const [errors, setErrors] = useState<Errors>({});

  // Fresh values each time the sheet opens, not on a background refetch while it is open (that would wipe the
  // teacher's typing).
  const wasVisible = useRef(false);
  useEffect(() => {
    const opened = visible && !wasVisible.current;
    wasVisible.current = visible;
    if (opened) {
      setTitle(editing?.title ?? '');
      setType(editing?.type ?? 'quiz');
      setMax(formatNumber(editing?.maxScore ?? DEFAULT_MAX, 'en'));
      setWeight(formatNumber(editing?.weightPct ?? DEFAULT_WEIGHT, 'en'));
      setErrors({});
    }
  }, [visible, editing]);

  const create = useCreateAssessment(mode.kind === 'create' ? mode.classId : '');
  const update = useUpdateAssessment(editing?.id ?? '');
  const remove = useDeleteAssessment(editing?.id ?? '');
  const busy = create.isPending || update.isPending || remove.isPending;
  const left = Math.max(0, 100 - weightUsed);

  const validate = (): { title: string; maxScore: number; weightPct: number } | null => {
    const next: Errors = {};
    const name = title.trim();
    const maxScore = parseDecimal(max);
    const weightPct = parseDecimal(weight);
    if (!name) {
      next.title = t('gradebook.sheet.nameRequired');
    }
    if (!(maxScore > 0)) {
      next.maxScore = t('gradebook.sheet.maxInvalid');
    }
    if (!(weightPct >= 1) || weightPct > 100) {
      next.weightPct = t('gradebook.sheet.weightInvalid');
    } else if (weightPct > left) {
      next.weightPct = t('gradebook.sheet.weightTooHigh', { left: formatNumber(left, language) });
    }
    setErrors(next);
    return Object.keys(next).length ? null : { title: name, maxScore, weightPct };
  };

  const onServerError = (e: unknown) => {
    haptics.error();
    const code = isAppError(e) ? e.code : undefined;
    const field: Field | undefined =
      code === 'ASSESSMENT_TITLE_EXISTS' ? 'title' : code === 'MAX_BELOW_SCORE' ? 'maxScore' : code === 'ASSESSMENT_WEIGHT_BUDGET_EXCEEDED' ? 'weightPct' : undefined;
    if (field) {
      setErrors({ [field]: t(errorMessageKey(e)) });
    } else {
      toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
    }
  };

  const submit = () => {
    const v = validate();
    if (!v) {
      haptics.error();
      return;
    }
    if (mode.kind === 'create') {
      create.mutate(
        { ...v, type, termId: mode.termId, classCourseId: mode.classCourseId },
        {
          onSuccess: () => {
            haptics.light();
            toast.show({ tone: 'success', message: t('gradebook.sheet.created') });
            onClose();
          },
          onError: onServerError,
        },
      );
      return;
    }
    if (!editing) {
      return;
    }
    const body: UpdateAssessmentRequest = {};
    if (v.title !== editing.title) {
      body.title = v.title;
    }
    if (type !== editing.type) {
      body.type = type;
    }
    if (v.maxScore !== editing.maxScore) {
      body.maxScore = v.maxScore;
    }
    if (v.weightPct !== editing.weightPct) {
      body.weightPct = v.weightPct;
    }
    if (Object.keys(body).length === 0) {
      onClose();
      return;
    }
    update.mutate(body, {
      onSuccess: () => {
        haptics.light();
        toast.show({ tone: 'success', message: t('gradebook.sheet.saved') });
        onClose();
      },
      onError: onServerError,
    });
  };

  const confirmDelete = () => {
    if (!editing) {
      return;
    }
    Alert.alert(
      t('gradebook.sheet.deleteTitle'),
      t('gradebook.sheet.deleteBody', { title: editing.title }),
      [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('gradebook.sheet.deleteConfirm'),
          style: 'destructive',
          onPress: () =>
            remove.mutate(undefined, {
              onSuccess: () => {
                haptics.light();
                toast.show({ tone: 'success', message: t('gradebook.sheet.deleted') });
                onClose();
                onDeleted?.();
              },
              onError: onServerError,
            }),
        },
      ],
      { cancelable: true },
    );
  };

  const footer = (
    <View style={{ gap: theme.space[2] }}>
      {readOnly ? null : (
        <Button
          label={editing ? t('gradebook.sheet.save') : t('gradebook.sheet.create')}
          onPress={submit}
          loading={create.isPending || update.isPending}
          disabled={busy}
          testID="assessmentSheet.submit"
        />
      )}
      {editing?.status === 'draft' && !readOnly ? (
        <Button
          label={t('gradebook.sheet.delete')}
          variant="destructive"
          icon="trash-2"
          onPress={confirmDelete}
          loading={remove.isPending}
          disabled={busy}
          testID="assessmentSheet.delete"
        />
      ) : null}
    </View>
  );

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={editing ? t('gradebook.sheet.editTitle') : t('gradebook.sheet.newTitle')}
      variant="full"
      footer={footer}
      testID="assessmentSheet"
    >
      <View style={{ gap: theme.space[4] }}>
        <Text variant="caption" color="textMuted">
          {subtitle}
        </Text>
        {readOnly ? <Callout tone="info" title={t('gradebook.sheet.fromExam')} testID="assessmentSheet.fromExam" /> : null}
        <TextField
          label={t('gradebook.sheet.name')}
          value={title}
          onChange={setTitle}
          placeholder={t('gradebook.sheet.namePlaceholder')}
          error={errors.title}
          maxLength={ASSESSMENT_TITLE_MAX}
          readOnly={readOnly}
          requirement="required"
          testID="assessmentSheet.name"
        />
        <View style={{ gap: theme.space[2] }}>
          <Text variant="bodySmall" weight={700}>
            {t('gradebook.sheet.type')}
          </Text>
          <FilterChips
            options={ASSESSMENT_TYPES.map(k => ({ key: k, label: t(`gradebook.type.${k}`) }))}
            value={type}
            onChange={k => !readOnly && setType(k)}
            accessibilityLabel={t('gradebook.sheet.type')}
            inset={0}
            testID="assessmentSheet.type"
          />
        </View>
        <View style={[styles.row, { gap: theme.space[3] }]}>
          <View style={styles.grow}>
            <TextField
              label={t('gradebook.sheet.outOf')}
              value={max}
              onChange={setMax}
              keyboardType="decimal-pad"
              error={errors.maxScore}
              readOnly={readOnly}
              testID="assessmentSheet.max"
            />
          </View>
          <View style={styles.grow}>
            <TextField
              label={t('gradebook.sheet.weight')}
              value={weight}
              onChange={setWeight}
              keyboardType="decimal-pad"
              error={errors.weightPct}
              helper={errors.weightPct ? undefined : t('gradebook.sheet.weightHelper', { left: formatNumber(left, language) })}
              readOnly={readOnly}
              testID="assessmentSheet.weight"
            />
          </View>
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  grow: { flex: 1 },
});
