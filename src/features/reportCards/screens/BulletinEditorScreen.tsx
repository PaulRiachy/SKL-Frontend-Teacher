// #57 Bulletin editor (prototype T `reportcard` @1962, `rcAdd` @2407, `rcSave` @2408; spec #54/#55; C32, ADR-040).
// A detail screen in the `classes` and `reportCards` stacks (routes.ts). From the top: the student card with the
// status tag, the Results table (mark and class average; PE is shown but not counted), the general average with
// rank, attendance/conduct/effort, the caller's subject comment with the four quick-comment chips, then the
// homeroom block: the homeroom teacher writes the general comment, conduct and effort (spec #54: the prototype shows
// conduct/effort read-only, the spec lets the homeroom set them), everyone else sees "Written by the homeroom
// teacher". Save draft (PATCH) and Submit (confirm, PATCH then POST) lock the card; Preview PDF opens the draft PDF
// (watermarked until the coordinator approves). A 409 refetches the card and shows it locked.
import React, { useState } from 'react';
import { Alert, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from '@react-navigation/native';
import { errorMessageKey, isAppError } from '@skl/shared/api/errors';
import { REPORT_COMMENT_MAX, type ReportCard, type UpdateCommentsRequest } from '@skl/shared/api/types/reportCards';
import { StatusBadge, toneColors } from '@skl/shared/components/primitives/StatusBadge';
import { SubjectAvatar } from '@skl/shared/components/primitives/SubjectAvatar';
import { Callout } from '@skl/shared/components/feedback/Callout';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { Screen } from '@skl/shared/components/layout/Screen';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { SelectField } from '@skl/shared/components/inputs/SelectField';
import { Card } from '@skl/shared/components/primitives/Card';
import { KeyValueCard } from '@skl/shared/components/data-display/KeyValueCard';
import { ScoreRing } from '@skl/shared/components/data-display/ScoreRing';
import { SectionHeader } from '@skl/shared/components/data-display/SectionHeader';
import { toneFor20 } from '@skl/shared/components/domain/ExamRow';
import { Text } from '@skl/shared/components/primitives/Text';
import { TextArea } from '@skl/shared/components/primitives/TextArea';
import { useCourse } from '@skl/shared/features/teacherClasses/api';
import { useReportCard, useReportCardPdf, useSubmitReportCard, useUpdateComments } from '@skl/shared/features/reportCards/api';
import { useLargeText, useTextWidth } from '@skl/shared/hooks/useLargeText';
import { isoLTR, isoParts } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { openExternal } from '@skl/shared/services/openExternal';
import { useTheme } from '@skl/shared/theme';
import { MENTIONS, formatAverage, mentionKey, mentionWire, parseMention, type Mention } from '@skl/shared/utils/format';
import { haptics } from '@skl/shared/utils/haptics';
import { QuickComments } from '../components/QuickComments';
import { STATUS_TONE, statusKey } from '../components/statusTone';
import type { BulletinRouteParams } from '../routes';

interface Form {
  subjectComment: string;
  /** The caller's OTHER subjects of this class (a two-subject teacher): subjectId → comment. */
  others: Record<string, string>;
  homeroomComment: string;
  conduct: Mention | null;
  effort: Mention | null;
}

export function BulletinEditorScreen() {
  const { t } = useTranslation();
  const { language } = useLanguage();
  const route = useRoute<RouteProp<{ bulletin: BulletinRouteParams }, 'bulletin'>>();
  const reportCardId = route.params?.reportCardId;
  const query = useReportCard(reportCardId);
  // Which of the teacher's subjects this editor writes (C43): the course they came from, if they can still edit it.
  const { course } = useCourse(route.params?.classId, route.params?.classCourseId);
  const card = query.data;
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);
  const subtitleText = card ? `${card.student.fullName} · ${ltr(card.class)}` : undefined;
  const header = {
    title: t('reportCardsTeacher.editor.title'),
    subtitle: subtitleText && language === 'ar' ? isoParts(subtitleText, true) : subtitleText,
    leading: 'back' as const,
  };

  if (!reportCardId) {
    return (
      <Screen testID="bulletin" header={header}>
        <EmptyState icon="file-text" title={t('reportCardsTeacher.missingTitle')} message={t('reportCardsTeacher.missingBody')} testID="bulletin.missing" />
      </Screen>
    );
  }

  return (
    <Screen
      testID="bulletin"
      header={header}
      query={query}
      onRefresh={() => query.refetch()}
      skeleton={{ variant: 'card', count: 3 }}
    >
      {(d: ReportCard) => <BulletinForm key={d.id} card={d} courseSubjectId={course?.subjectId} />}
    </Screen>
  );
}

function BulletinForm({ card, courseSubjectId }: { card: ReportCard; courseSubjectId?: string }) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const editable = card.editableSubjectIds ?? [];
  const subjectId = courseSubjectId && editable.includes(courseSubjectId) ? courseSubjectId : (editable[0] ?? courseSubjectId);
  const ownSubject = card.subjects.find(s => s.subjectId === subjectId);
  const otherIds = editable.filter(id => id !== subjectId);
  const status = card.status;
  const isHomeroom = card.isHomeroom === true;
  const update = useUpdateComments(card.id);
  const submit = useSubmitReportCard(card.id);
  const pdf = useReportCardPdf();
  const [form, setForm] = useState<Form>({
    subjectComment: ownSubject?.comment ?? card.subjectComment ?? '',
    others: Object.fromEntries(otherIds.map(id => [id, card.subjects.find(s => s.subjectId === id)?.comment ?? ''])),
    homeroomComment: card.homeroomComment ?? card.homeroom.comment ?? '',
    conduct: parseMention(card.conduct),
    effort: parseMention(card.effort),
  });
  const [flagged, setFlagged] = useState<Record<string, boolean>>({});
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);
  const large = useLargeText();
  const numWidth = useTextWidth(theme.layout.numColumn);
  const avg = (n: number | null | undefined) => (n == null ? '–' : formatAverage(n, language));
  const hairline = { borderTopWidth: theme.layout.hairline, borderTopColor: theme.colors.border };

  if (!status || !subjectId || !ownSubject) {
    // A teacher always gets the flat teacher fields; anything else is not this screen's card.
    return <EmptyState icon="file-text" title={t('reportCardsTeacher.missingTitle')} message={t('reportCardsTeacher.missingBody')} testID="bulletin.missing" />;
  }

  // A submitted or approved (released) card is frozen even though the backend still lists editable subjects on it.
  const locked = editable.length === 0 || status === 'submitted' || status === 'approved';
  const busy = update.isPending || submit.isPending;
  const firstName = card.student.fullName.split(' ')[0];
  const set = (patch: Partial<Form>) => {
    setForm(f => ({ ...f, ...patch }));
    setFlagged({});
  };

  const body = (): UpdateCommentsRequest => ({
    subjectId,
    subjectComment: form.subjectComment.trim(),
    ...(isHomeroom
      ? {
          homeroomComment: form.homeroomComment.trim(),
          ...(form.conduct ? { conduct: mentionWire(form.conduct) ?? undefined } : {}),
          ...(form.effort ? { effort: mentionWire(form.effort) ?? undefined } : {}),
        }
      : {}),
  });

  const fail = (e: unknown) => {
    haptics.error();
    if (isAppError(e) && e.errors) {
      setFlagged(Object.fromEntries(Object.keys(e.errors).map(k => [k, true])));
    }
    toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
  };

  // One PATCH per subject she teaches in this class (the first also carries the homeroom fields).
  const save = (then?: () => void) =>
    (async () => {
      await update.mutateAsync(body());
      for (const id of otherIds) {
        await update.mutateAsync({ subjectId: id, subjectComment: (form.others[id] ?? '').trim() });
      }
    })().then(() => {
      if (then) {
        then();
      } else {
        haptics.light();
        toast.show({ tone: 'success', message: t('reportCardsTeacher.editor.savedToast') });
      }
    }, fail);

  const send = () =>
    submit.mutate(undefined, {
      onSuccess: () => {
        haptics.light();
        toast.show({ tone: 'success', message: t('reportCardsTeacher.editor.submittedToast') });
        navigation.goBack();
      },
      onError: fail,
    });

  const missingComments = (): string | null => {
    const otherMissing = otherIds.find(id => !(form.others[id] ?? '').trim());
    if (!form.subjectComment.trim() || otherMissing || (isHomeroom && !form.homeroomComment.trim())) {
      setFlagged({
        subjectComment: !form.subjectComment.trim(),
        ...(otherMissing ? { [`other.${otherMissing}`]: true } : {}),
        homeroomComment: isHomeroom && !form.homeroomComment.trim(),
      });
      return isHomeroom ? t('reportCardsTeacher.editor.needBoth') : t('reportCardsTeacher.editor.needOne', { subject: ownSubject.name });
    }
    if (isHomeroom && (!form.conduct || !form.effort)) {
      setFlagged({ conduct: !form.conduct, effort: !form.effort });
      return t('reportCardsTeacher.editor.needConduct');
    }
    return null;
  };

  const confirmSubmit = () => {
    const problem = missingComments();
    if (problem) {
      haptics.error();
      toast.show({ tone: 'error', message: problem });
      return;
    }
    Alert.alert(
      t('reportCardsTeacher.editor.confirmTitle'),
      t('reportCardsTeacher.editor.confirmBody'),
      [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('reportCardsTeacher.editor.confirmAction'), onPress: () => save(send) },
      ],
      { cancelable: true },
    );
  };

  const preview = async () => {
    toast.show({ tone: 'info', message: t('reportCardsTeacher.editor.previewOpening') });
    try {
      const link = await pdf.mutateAsync(card.id);
      await openExternal(link.url);
    } catch (e) {
      haptics.error();
      toast.show({ tone: 'error', message: isAppError(e) ? t(errorMessageKey(e)) : t('reportCardsTeacher.editor.previewFailed') });
    }
  };

  const mentionOptions = MENTIONS.map(m => ({ key: m, label: t(mentionKey(m)) }));

  return (
    <View style={{ gap: theme.space[4] }}>
      <Card testID="bulletin.student">
        <View style={{ gap: theme.space[2] }}>
          <View style={[styles.between, { gap: theme.space[2] }]}>
            <Text variant="body" weight={700} style={styles.shrink}>
              {card.student.fullName}
            </Text>
            <StatusBadge label={t(statusKey(status))} tone={STATUS_TONE[status]} testID="bulletin.status" />
          </View>
          <Text variant="caption" color="textMuted">
            {`${t('reportCardsTeacher.editor.studentId')}: ${ltr(card.student.studentNo)}`}
          </Text>
          <Text variant="caption" color="textMuted">
            {`${t('reportCardsTeacher.editor.class')}: ${ltr(card.class)} · ${t('reportCardsTeacher.editor.homeroomTeacher')}: ${card.homeroom.name}`}
          </Text>
        </View>
      </Card>

      <SectionHeader title={t('reportCardsTeacher.editor.results')} testID="bulletin.resultsHeader" />
      <Card style={[styles.flush, { paddingVertical: theme.space[1] }]} testID="bulletin.results">
        {/* Large text: each subject names its two marks on a second line, so the column heads go. */}
        {large ? null : (
          <View
            style={[styles.subjectRow, { paddingHorizontal: theme.space[4], paddingVertical: theme.space[2], gap: theme.space[3] }]}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            testID="bulletin.results.header"
          >
            <Text variant="overline" color="textMuted" style={styles.flex}>
              {t('reportCardsTeacher.editor.subjectTeacher')}
            </Text>
            <View style={[styles.num, { minWidth: numWidth }]}>
              <Text variant="overline" color="textMuted">
                {t('reportCardsTeacher.editor.mark')}
              </Text>
            </View>
            <View style={[styles.num, { minWidth: numWidth }]}>
              <Text variant="overline" color="textMuted">
                {t('reportCardsTeacher.editor.classAvg')}
              </Text>
            </View>
          </View>
        )}
        {card.subjects.map((s, i) => {
          const own = s.subjectId === subjectId;
          return (
            <View
              key={s.subjectId ?? `${s.name}-${i}`}
              accessible
              accessibilityLabel={`${s.name}, ${s.teacher}, ${t('reportCardsTeacher.editor.mark')} ${avg(s.mark)}, ${t('reportCardsTeacher.editor.classAvg')} ${avg(s.classAverage)}`}
              style={[styles.subjectRow, { paddingHorizontal: theme.space[4], paddingVertical: theme.space[3], gap: theme.space[3] }, hairline]}
              testID={`bulletin.subject.${s.subjectId ?? i}`}
            >
              <SubjectAvatar code={s.name.slice(0, 2)} size={32} />
              <View style={styles.flex}>
                <Text variant="body" weight={own ? 800 : 700} color={own ? 'accent' : 'text'}>
                  {s.name}
                </Text>
                <Text variant="caption" color="textMuted">
                  {s.counted === false ? `${s.teacher} · ${t('reportCardsTeacher.editor.notCounted')}` : s.teacher}
                </Text>
                {large ? (
                  <View style={[styles.subjectRow, styles.wrap, { columnGap: theme.space[3], marginTop: theme.space[1] }]}>
                    <Text variant="body" weight={800} tabular color={(s.mark == null ? toneColors.neutral : toneColors[toneFor20(s.mark)]).fg}>
                      {`${t('reportCardsTeacher.editor.mark')} ${avg(s.mark)}`}
                    </Text>
                    <Text variant="bodySmall" color="textMuted" tabular>
                      {`${t('reportCardsTeacher.editor.classAvg')} ${avg(s.classAverage)}`}
                    </Text>
                  </View>
                ) : null}
              </View>
              {large ? null : (
                <>
                  <View style={[styles.num, { minWidth: numWidth }]}>
                    <Text variant="body" weight={800} tabular color={(s.mark == null ? toneColors.neutral : toneColors[toneFor20(s.mark)]).fg}>
                      {avg(s.mark)}
                    </Text>
                  </View>
                  <View style={[styles.num, { minWidth: numWidth }]}>
                    <Text variant="bodySmall" color="textMuted" tabular>
                      {avg(s.classAverage)}
                    </Text>
                  </View>
                </>
              )}
            </View>
          );
        })}
      </Card>

      <Card testID="bulletin.average">
        <ScoreRing
          testID="bulletin.ring"
          size="S"
          value={card.generalAverage}
          mention={card.mention}
          rank={card.rank ?? undefined}
          classSize={card.classSize ?? undefined}
        />
      </Card>
      <KeyValueCard
        testID="bulletin.facts"
        rows={[
          { key: 'attendance', label: t('reportCardsTeacher.editor.attendance'), value: card.attendance },
          { key: 'conduct', label: t('reportCardsTeacher.editor.conduct'), value: form.conduct ? t(mentionKey(form.conduct)) : (card.conduct ?? '–') },
          { key: 'effort', label: t('reportCardsTeacher.editor.effort'), value: form.effort ? t(mentionKey(form.effort)) : (card.effort ?? '–') },
        ]}
      />

      <View style={{ gap: theme.space[3] }}>
        <TextArea
          label={t('reportCardsTeacher.editor.subjectCommentLabel', {
            subject: ownSubject.name,
            teacher: ownSubject.teacher ?? '',
          })}
          value={form.subjectComment}
          onChange={v => set({ subjectComment: v })}
          maxLength={REPORT_COMMENT_MAX}
          placeholder={t('reportCardsTeacher.editor.subjectCommentPlaceholder', { name: firstName, subject: ownSubject.name })}
          readOnly={locked}
          error={flagged.subjectComment ? t('common.required') : undefined}
          testID="bulletin.subjectComment"
        />
        {locked ? null : <QuickComments value={form.subjectComment} onChange={v => set({ subjectComment: v })} testID="bulletin.quick.subject" />}
      </View>

      {otherIds.map(id => {
        const other = card.subjects.find(x => x.subjectId === id);
        return (
          <View key={id} style={{ gap: theme.space[3] }}>
            <TextArea
              label={t('reportCardsTeacher.editor.subjectCommentLabel', { subject: other?.name ?? '', teacher: other?.teacher ?? '' })}
              value={form.others[id] ?? ''}
              onChange={v => set({ others: { ...form.others, [id]: v } })}
              maxLength={REPORT_COMMENT_MAX}
              placeholder={t('reportCardsTeacher.editor.subjectCommentPlaceholder', { name: firstName, subject: other?.name ?? '' })}
              error={flagged[`other.${id}`] ? t('common.required') : undefined}
              testID={`bulletin.subjectComment.${id}`}
            />
            <QuickComments value={form.others[id] ?? ''} onChange={v => set({ others: { ...form.others, [id]: v } })} testID={`bulletin.quick.subject.${id}`} />
          </View>
        );
      })}

      {isHomeroom ? (
        <View style={{ gap: theme.space[3] }}>
          <TextArea
            label={t('reportCardsTeacher.editor.homeroomCommentLabel', { teacher: card.homeroom.name })}
            value={form.homeroomComment}
            onChange={v => set({ homeroomComment: v })}
            maxLength={REPORT_COMMENT_MAX}
            placeholder={t('reportCardsTeacher.editor.homeroomCommentPlaceholder')}
            readOnly={locked}
            error={flagged.homeroomComment ? t('common.required') : undefined}
            testID="bulletin.homeroomComment"
          />
          {locked ? null : (
            <>
              <QuickComments value={form.homeroomComment} onChange={v => set({ homeroomComment: v })} testID="bulletin.quick.homeroom" />
              <View style={[styles.pair, { gap: theme.space[3] }]}>
                <View style={styles.half}>
                  <SelectField
                    label={t('reportCardsTeacher.editor.conduct')}
                    options={mentionOptions}
                    value={form.conduct}
                    onChange={m => set({ conduct: m })}
                    error={flagged.conduct ? t('common.required') : undefined}
                    testID="bulletin.conduct"
                  />
                </View>
                <View style={styles.half}>
                  <SelectField
                    label={t('reportCardsTeacher.editor.effort')}
                    options={mentionOptions}
                    value={form.effort}
                    onChange={m => set({ effort: m })}
                    error={flagged.effort ? t('common.required') : undefined}
                    testID="bulletin.effort"
                  />
                </View>
              </View>
            </>
          )}
        </View>
      ) : (
        <Card testID="bulletin.homeroomOnly">
          <Text variant="caption" color="textMuted">
            {t('reportCardsTeacher.editor.homeroomOnly', { group: ltr(card.class) })}
          </Text>
        </Card>
      )}

      {locked ? (
        <Callout
          tone="success"
          icon="lock"
          title={
            status === 'approved'
              ? t('reportCardsTeacher.editor.lockedApproved', { name: card.coordinator })
              : t('reportCardsTeacher.editor.lockedSubmitted', { name: card.coordinator })
          }
          testID="bulletin.locked"
        />
      ) : (
        <View style={{ gap: theme.space[2] }}>
          <Button
            label={t('reportCardsTeacher.editor.save')}
            variant="secondary"
            onPress={() => save()}
            loading={update.isPending && !submit.isPending}
            disabled={busy}
            testID="bulletin.save"
          />
          <Button
            label={t('reportCardsTeacher.editor.submit')}
            icon="send-horizontal"
            onPress={confirmSubmit}
            loading={busy}
            disabled={busy}
            testID="bulletin.submit"
          />
        </View>
      )}
      <Button
        label={t('reportCardsTeacher.editor.preview')}
        variant="outline"
        icon="file-text"
        onPress={preview}
        loading={pdf.isPending}
        disabled={pdf.isPending}
        testID="bulletin.preview"
      />
      {status === 'approved' ? null : (
        <Text variant="caption" color="textMuted" align="center">
          {t('reportCardsTeacher.editor.draftNote')}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row' },
  half: { flex: 1 },
  flush: { paddingHorizontal: 0 },
  flex: { flex: 1 },
  num: { alignItems: 'flex-end' },
  wrap: { flexWrap: 'wrap' },
  between: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  subjectRow: { flexDirection: 'row', alignItems: 'center' },
  shrink: { flexShrink: 1 },
  end: { alignItems: 'flex-end' },
});
