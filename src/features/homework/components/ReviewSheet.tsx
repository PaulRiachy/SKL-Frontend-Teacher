// #61 Review a submission (prototype T `hwSub` @2417, `hwQuick` @2429, `hwReturn` @2430, `hwRemind` @2433; C33).
// Opened from a student row of #60. Handed in: the student and "On time / Late", the hand-in's files (→ the Material
// viewer), earlier hand-ins sent back for redo (history, #35), "Mark /{max}",
// feedback with three general quick comments (Well done, Please redo, Show all your steps), "Return to student" (#36; "Update & return" once marked) and "Ask to redo"
// (#37, needs a reason; the hand-in moves to the history and the student hands in again). Not handed in: "Missing —
// no submission" / "Not submitted yet", "Remind student & parent" (#38 for this student). Marks take "12,5" or "12.5".
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey } from '@skl/shared/api/errors';
import { HOMEWORK_FEEDBACK_MAX, type HomeworkStudentRow, type StudentSubmission } from '@skl/shared/api/types/homework';
import { Callout } from '@skl/shared/components/feedback/Callout';
import { Skeleton } from '@skl/shared/components/feedback/Skeleton';
import { InitialsAvatar, initialsOf } from '@skl/shared/components/navigation/InitialsAvatar';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Icon } from '@skl/shared/components/primitives/Icon';
import { StatusBadge } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import { TextArea } from '@skl/shared/components/primitives/TextArea';
import { TextField } from '@skl/shared/components/primitives/TextField';
import { usePressFeedback } from '@skl/shared/components/primitives/usePressFeedback';
import { useRemindHomework, useRequestRedo, useReviewSubmission, useStudentSubmission } from '@skl/shared/features/homework/api';
import { kindForContentType, type ViewerItem } from '@skl/shared/features/materials/viewerRoute';
import { useDelayedFlag } from '@skl/shared/hooks/useDelayedFlag';
import { useNow } from '@skl/shared/hooks/useNow';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import { formatDay } from '@skl/shared/utils/dates';
import { formatNumber } from '@skl/shared/utils/format';
import { haptics } from '@skl/shared/utils/haptics';
import { duePhase } from './homeworkTag';
import { parseDecimal } from '../../gradebook/components/AssessmentSheet';

/** General quick comments only (no specifics such as a named exercise). */
const QUICK_COMMENTS = ['well', 'redo', 'steps'] as const;

export interface ReviewSheetProps {
  homeworkId: string;
  /** The homework's title (the backend's hand-in has no header, C43). */
  title: string;
  /** null = closed. */
  student: HomeworkStudentRow | null;
  /** YYYY-MM-DD, for the "not handed in" card. */
  dueDate: string;
  onClose: () => void;
  /** Close the sheet and open these files in the viewer. */
  onOpenFiles: (items: ViewerItem[], index: number) => void;
}

export function ReviewSheet({ homeworkId, title, student, dueDate, onClose, onOpenFiles }: ReviewSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const now = useNow();
  const pressFeedback = usePressFeedback();
  const visible = !!student;
  const query = useStudentSubmission(homeworkId, student?.studentId, visible);
  const sub = query.data;
  const showSkeleton = useDelayedFlag(visible && query.isPending);
  const review = useReviewSubmission(sub?.submissionId ?? '');
  const redo = useRequestRedo(sub?.submissionId ?? '');
  const remind = useRemindHomework(homeworkId);

  const [mark, setMark] = useState('');
  const [feedback, setFeedback] = useState('');
  const [reason, setReason] = useState('');
  const [redoing, setRedoing] = useState(false);
  const [error, setError] = useState<string | undefined>();

  // Fill the form once per hand-in (not on a background refetch: that would wipe the teacher's typing).
  const filledFor = useRef<string | null>(null);
  useEffect(() => {
    if (!visible) {
      filledFor.current = null;
      setRedoing(false);
      return;
    }
    const key = sub ? `${student?.studentId ?? ''}|${sub.submissionId ?? ''}` : null;
    if (sub && key !== filledFor.current) {
      filledFor.current = key;
      setMark(sub.mark == null ? '' : formatNumber(sub.mark, 'en'));
      setFeedback(sub.feedback ?? '');
      setReason('');
      setRedoing(false);
      setError(undefined);
    }
  }, [visible, sub, student?.studentId]);

  const firstName = (student?.fullName ?? '').split(' ')[0] ?? '';
  const max = sub?.maxMark ?? 0;
  const handedIn = !!sub && (sub.status === 'submitted' || sub.status === 'marked') && !!sub.submissionId;
  const dayText = (d: string) => {
    const s = formatDay(d, language, 'medium');
    return language === 'ar' ? isoLTR(s) : s;
  };
  const busy = review.isPending || redo.isPending || remind.isPending;

  const onFail = (e: unknown) => {
    haptics.error();
    toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
  };

  const submitMark = () => {
    const value = parseDecimal(mark);
    if (mark.trim() === '' || Number.isNaN(value)) {
      setError(t('homeworkReview.review.markRequired'));
      haptics.error();
      return;
    }
    if (value < 0 || value > max) {
      setError(t('homeworkReview.review.markRange', { max: formatNumber(max, language) }));
      haptics.error();
      return;
    }
    setError(undefined);
    review.mutate(
      { mark: value, feedback: feedback.trim() },
      {
        onSuccess: () => {
          haptics.light();
          toast.show({ tone: 'success', message: t('homeworkReview.review.returned', { name: firstName }) });
          onClose();
        },
        onError: onFail,
      },
    );
  };

  const sendBack = () => {
    if (!reason.trim()) {
      setError(t('homeworkReview.review.redoRequired'));
      haptics.error();
      return;
    }
    setError(undefined);
    redo.mutate(
      { reason: reason.trim() },
      {
        onSuccess: () => {
          haptics.light();
          toast.show({ tone: 'success', message: t('homeworkReview.review.redoSent', { name: firstName }) });
          onClose();
        },
        onError: onFail,
      },
    );
  };

  const remindOne = () => {
    if (!student) {
      return;
    }
    remind.mutate(
      { studentIds: [student.studentId], notifyStudent: true, notifyParent: true },
      {
        onSuccess: () => {
          haptics.light();
          toast.show({ tone: 'success', message: t('homeworkReview.review.reminded', { name: firstName }) });
          onClose();
        },
        onError: onFail,
      },
    );
  };

  const openFile = (s: StudentSubmission, index: number) =>
    onOpenFiles(
      s.files.map(f => ({ fileId: f.fileId, title: f.name, kind: kindForContentType(f.contentType) })),
      index,
    );

  let footer: React.ReactNode;
  if (!sub) {
    footer = undefined;
  } else if (!handedIn) {
    footer = (
      <View style={{ gap: theme.space[2] }}>
        <Button label={t('homeworkReview.review.remindOne')} icon="bell-ring" onPress={remindOne} loading={remind.isPending} disabled={busy} testID="reviewSheet.remind" />
        <Button label={t('homeworkReview.review.close')} variant="secondary" onPress={onClose} testID="reviewSheet.dismiss" />
      </View>
    );
  } else if (redoing) {
    footer = (
      <View style={{ gap: theme.space[2] }}>
        <Button label={t('homeworkReview.review.redoSend')} icon="rotate-ccw" onPress={sendBack} loading={redo.isPending} disabled={busy} testID="reviewSheet.redoSend" />
        <Button label={t('homeworkReview.review.redoBack')} variant="secondary" onPress={() => { setRedoing(false); setError(undefined); }} disabled={busy} testID="reviewSheet.redoBack" />
      </View>
    );
  } else {
    footer = (
      <View style={{ gap: theme.space[2] }}>
        <Button
          label={t(sub.status === 'marked' ? 'homeworkReview.review.update' : 'homeworkReview.review.return')}
          onPress={submitMark}
          loading={review.isPending}
          disabled={busy}
          testID="reviewSheet.return"
        />
        <Button label={t('homeworkReview.review.redo')} variant="secondary" icon="rotate-ccw" onPress={() => { setRedoing(true); setError(undefined); }} disabled={busy} testID="reviewSheet.redo" />
      </View>
    );
  }

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('homeworkReview.review.title')}
      variant="full"
      footer={footer}
      testID="reviewSheet"
    >
      {student ? (
        <View style={{ gap: theme.space[4] }}>
          <View style={[styles.row, { gap: theme.space[3] }]}>
            <InitialsAvatar initials={initialsOf(student.fullName)} size={theme.layout.avatar[48]} bg="accentSoft" fg="accent" />
            <View style={styles.grow}>
              <Text variant="title2" testID="reviewSheet.name">
                {student.fullName}
              </Text>
              {sub ? (
                <Text variant="caption" color="textMuted">
                  {title}
                </Text>
              ) : null}
            </View>
            {handedIn && sub ? (
              <StatusBadge
                label={t(sub.late ? 'homeworkReview.review.late' : 'homeworkReview.review.onTime')}
                tone={sub.late ? 'warning' : 'success'}
                testID="reviewSheet.tag"
              />
            ) : null}
          </View>

          {query.isError ? (
            <Callout
              tone="danger"
              icon="circle-alert"
              title={t(errorMessageKey(query.error))}
              action={<Button label={t('common.retry')} variant="secondary" size="S" fullWidth={false} onPress={() => query.refetch()} testID="reviewSheet.retry" />}
              testID="reviewSheet.error"
            />
          ) : !sub ? (
            showSkeleton ? <Skeleton variant="card" count={2} testID="reviewSheet.skeleton" /> : null
          ) : !handedIn ? (
            <View style={[styles.center, { gap: theme.space[2], padding: theme.space[4] }]} testID="reviewSheet.notHandedIn">
              <Icon name="inbox" size={theme.layout.iconButtonIcon * 2} color="textMuted" />
              <Text variant="body" weight={800}>
                {t(duePhase(dueDate, now) === 'past' ? 'homeworkReview.review.missingTitle' : 'homeworkReview.review.notYetTitle')}
              </Text>
              <Text variant="caption" color="textMuted">
                {t('homeworkReview.review.dueFor', { date: dayText(dueDate) })}
              </Text>
            </View>
          ) : redoing ? (
            <TextArea
              label={t('homeworkReview.review.redoReason')}
              value={reason}
              onChange={setReason}
              placeholder={t('homeworkReview.review.redoPlaceholder')}
              maxLength={HOMEWORK_FEEDBACK_MAX}
              error={error}
              requirement="required"
              testID="reviewSheet.reason"
            />
          ) : (
            <>
              <View style={{ gap: theme.space[2] }} testID="reviewSheet.files">
                <Text variant="bodySmall" weight={700}>
                  {t('homeworkReview.review.files')}
                </Text>
                {sub.files.map((f, i) => (
                  <Pressable
                    key={f.fileId}
                    onPress={() => openFile(sub, i)}
                    accessibilityRole="button"
                    accessibilityLabel={t('homeworkReview.review.file', { name: f.name })}
                    testID={`reviewSheet.file.${f.fileId}`}
                    style={({ pressed }) => [styles.file, { gap: theme.space[3], padding: theme.space[3], borderRadius: theme.radius.input, backgroundColor: theme.colors.accentSoft }, pressFeedback(pressed)]}
                  >
                    <Icon name={f.contentType.startsWith('image/') ? 'image' : 'file-text'} size={theme.layout.iconButtonIcon} color="accent" />
                    <Text variant="bodySmall" weight={700} numberOfLines={1} style={styles.grow}>
                      {f.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {sub.history.length > 0 ? (
                <View style={{ gap: theme.space[1] }} testID="reviewSheet.history">
                  <Text variant="bodySmall" weight={700}>
                    {t('homeworkReview.review.history')}
                  </Text>
                  {sub.history.map(h => (
                    <Text key={h.submissionId} variant="caption" color="textMuted">
                      {t('homeworkReview.review.historyLine', { date: dayText(h.submittedAt), reason: h.redoReason ?? '' })}
                    </Text>
                  ))}
                </View>
              ) : null}
                <TextField
                  label={t('homeworkReview.review.mark', { max: formatNumber(max, language) })}
                  value={mark}
                  onChange={v => {
                    setMark(v);
                    setError(undefined);
                  }}
                  keyboardType="decimal-pad"
                  placeholder={t('homeworkReview.review.markPlaceholder', { max: formatNumber(max, language) })}
                  error={error}
                  testID="reviewSheet.mark"
                />
              <TextArea
                label={t('homeworkReview.review.feedback')}
                value={feedback}
                onChange={setFeedback}
                placeholder={t('homeworkReview.review.feedbackPlaceholder', { name: firstName })}
                maxLength={HOMEWORK_FEEDBACK_MAX}
                testID="reviewSheet.feedback"
              />
              <View accessible accessibilityRole="toolbar" accessibilityLabel={t('homeworkReview.review.quickLabel')} style={[styles.wrap, { gap: theme.space[2] }]}>
                {QUICK_COMMENTS.map(k => (
                  <Button
                    key={k}
                    label={t(`homeworkReview.review.quick.${k}`)}
                    variant="secondary"
                    size="S"
                    fullWidth={false}
                    onPress={() => setFeedback(t(`homeworkReview.review.quick.${k}`))}
                    testID={`reviewSheet.quick.${k}`}
                  />
                ))}
              </View>
            </>
          )}
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  center: { alignItems: 'center' },
  file: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
});
