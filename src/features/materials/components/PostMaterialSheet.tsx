// #67 Post a material (prototype T `openPost` @979, `cmPostGo` @1006). Top to bottom: the attachment type (board
// photo, PDF, slides, video, link), the file (or the URL), a title, "Where should it appear?" (Lesson, Revision,
// Textbook; Lesson also asks for the day and period) and "Notify students & parents" (on). Files go up first
// (purpose=material, video up to 200 MB, slides as PDF), then POST /materials sends the fileId.
// Checks in the prototype's order: the file, then the title. Server field errors (422) land on their field.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey, isAppError } from '@skl/shared/api/errors';
import { validateUpload, type LocalFile } from '@skl/shared/api/files';
import { MATERIAL_TITLE_MAX, type MaterialKind, type MaterialSection } from '@skl/shared/api/types/materials';
import { AttachmentDropzone, type AttachmentSource } from '@skl/shared/components/inputs/AttachmentDropzone';
import { SelectField } from '@skl/shared/components/inputs/SelectField';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { SegmentedControl } from '@skl/shared/components/primitives/SegmentedControl';
import { Text } from '@skl/shared/components/primitives/Text';
import { TextField } from '@skl/shared/components/primitives/TextField';
import { Toggle } from '@skl/shared/components/primitives/Toggle';
import { useCreateMaterial } from '@skl/shared/features/materials/api';
import { useNow } from '@skl/shared/hooks/useNow';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { PickerError, pickAttachment, type PickKind } from '@skl/shared/services/attachmentPicker';
import { useTheme } from '@skl/shared/theme';
import { addSchoolDays, beirutDay, formatDay, weekdayIndex } from '@skl/shared/utils/dates';
import { haptics } from '@skl/shared/utils/haptics';
import { categoryForNewMaterial } from '../classMaterial';

const KINDS: MaterialKind[] = ['boardPhoto', 'pdf', 'slides', 'video', 'link'];
const SECTIONS: MaterialSection[] = ['lesson', 'revision', 'textbook'];
const DAY_CHOICES = 10;
/** The prototype's bell times map to P1–P7 (`CM_PERIOD`). */
const PERIODS = [1, 2, 3, 4, 5, 6, 7];

export interface PostMaterialSheetProps {
  visible: boolean;
  classId: string;
  /** "Mathematics · EB9 B" under the title. */
  subtitle: string;
  /** "EB9 B" for the toast. */
  group: string;
  onClose: () => void;
}

type Field = 'title' | 'url' | 'file' | 'date';
type Errors = Partial<Record<Field, string>>;

/** Today and the school days before it (Mon–Fri), newest first: the days a lesson can be posted to. */
export function lessonDays(now: Date, count: number): string[] {
  const out: string[] = [];
  let day = beirutDay(now);
  while (out.length < count) {
    if (weekdayIndex(day) < 5) {
      out.push(day);
    }
    day = addSchoolDays(day, -1);
  }
  return out;
}

const pickKinds = (kind: MaterialKind): PickKind[] => (kind === 'boardPhoto' ? ['image'] : kind === 'video' ? ['video'] : ['pdf']);
const stripExtension = (name: string) => name.replace(/\.[^.]+$/, '');

export function PostMaterialSheet({ visible, classId, subtitle, group, onClose }: PostMaterialSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const now = useNow();
  const days = useMemo(() => lessonDays(now, DAY_CHOICES), [now]);
  const create = useCreateMaterial();

  const [kind, setKind] = useState<MaterialKind>('boardPhoto');
  const [file, setFile] = useState<LocalFile | null>(null);
  const [url, setUrl] = useState('');
  const [title, setTitle] = useState('');
  const [section, setSection] = useState<MaterialSection>('lesson');
  const [date, setDate] = useState<string | null>(null);
  const [period, setPeriod] = useState('1');
  const [notify, setNotify] = useState(true);
  const [errors, setErrors] = useState<Errors>({});
  const [fileError, setFileError] = useState<string | undefined>();

  // Fresh values each time the sheet opens, not on a refetch while it is open (that would wipe the typing).
  const wasVisible = useRef(false);
  useEffect(() => {
    const opened = visible && !wasVisible.current;
    wasVisible.current = visible;
    if (opened) {
      setKind('boardPhoto');
      setFile(null);
      setUrl('');
      setTitle('');
      setSection('lesson');
      setDate(days[0] ?? null);
      setPeriod('1');
      setNotify(true);
      setErrors({});
      setFileError(undefined);
    }
  }, [visible, days]);

  const dayLabel = (d: string) => {
    const s = formatDay(d, language, 'medium');
    return language === 'ar' ? isoLTR(s) : s;
  };
  const isLink = kind === 'link';

  const changeKind = (next: MaterialKind) => {
    setKind(next);
    setFile(null);
    setFileError(undefined);
    setErrors(e => ({ ...e, file: undefined, url: undefined }));
  };

  const onPick = async (source: AttachmentSource) => {
    setFileError(undefined);
    try {
      const [picked] = await pickAttachment(source, pickKinds(kind), 1);
      if (!picked) {
        return;
      }
      const invalid = validateUpload(picked, 'material');
      if (invalid) {
        setFileError(t(errorMessageKey(invalid)));
        return;
      }
      setFile(picked);
      setErrors(e => ({ ...e, file: undefined }));
      setTitle(prev => prev || stripExtension(picked.name).slice(0, MATERIAL_TITLE_MAX));
    } catch (e) {
      setFileError(t(e instanceof PickerError && e.reason === 'cameraUnavailable' ? 'attachments.cameraDenied' : 'attachments.pickFailed'));
    }
  };

  const submit = () => {
    const next: Errors = {};
    const name = title.trim();
    const link = url.trim();
    if (isLink) {
      if (!/^https?:\/\/\S+$/i.test(link)) {
        next.url = t('materials.teacher.postSheet.needUrl');
      }
    } else if (!file) {
      next.file = t(kind === 'boardPhoto' ? 'materials.teacher.postSheet.needBoard' : 'materials.teacher.postSheet.needFile');
    }
    if (!name) {
      next.title = t('materials.teacher.postSheet.needTitle');
    }
    if (section === 'lesson' && !date) {
      next.date = t('materials.teacher.postSheet.needDate');
    }
    setErrors(next);
    if (Object.keys(next).length) {
      haptics.error();
      return;
    }
    create.mutate(
      {
        classId,
        date: date ?? days[0] ?? beirutDay(now),
        period: Number(period),
        section,
        ...categoryForNewMaterial(section),
        kind,
        title: name,
        ...(isLink ? { url: link } : { file: file ?? undefined }),
        notify,
      },
      {
        onSuccess: () => {
          haptics.light();
          toast.show({ tone: 'success', message: t(notify ? 'materials.teacher.postSheet.postedNotified' : 'materials.teacher.postSheet.posted', { group }) });
          onClose();
        },
        onError: e => {
          haptics.error();
          const fields = isAppError(e) && e.status === 422 ? e.errors : undefined;
          if (fields && (fields.title || fields.url || fields.fileId || fields.date)) {
            setErrors({
              title: fields.title ? t('materials.teacher.postSheet.needTitle') : undefined,
              url: fields.url ? t('materials.teacher.postSheet.needUrl') : undefined,
              file: fields.fileId ? t('materials.teacher.postSheet.needFile') : undefined,
              date: fields.date ? t('materials.teacher.postSheet.needDate') : undefined,
            });
          } else {
            toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
          }
        },
      },
    );
  };

  const note =
    kind === 'video' ? t('materials.teacher.postSheet.videoNote') : kind === 'slides' ? t('materials.teacher.postSheet.slidesNote') : undefined;

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('materials.teacher.postSheet.title')}
      variant="full"
      footer={
        <Button
          label={create.isPending ? t('materials.teacher.postSheet.uploading') : t('materials.teacher.postSheet.submit')}
          icon="paperclip"
          onPress={submit}
          loading={create.isPending}
          disabled={create.isPending}
          testID="postMaterial.submit"
        />
      }
      testID="postMaterial"
    >
      <View style={{ gap: theme.space[4] }}>
        <Text variant="caption" color="textMuted">
          {`${subtitle} · ${t('materials.teacher.postSheet.subtitle')}`}
        </Text>
        <SelectField
          label={t('materials.teacher.postSheet.attachment')}
          options={KINDS.map(k => ({ key: k, label: t(`materials.kind.${k}`) }))}
          value={kind}
          onChange={changeKind}
          disabled={create.isPending}
          testID="postMaterial.kind"
        />
        {isLink ? (
          <TextField
            label={t('materials.teacher.postSheet.urlLabel')}
            value={url}
            onChange={setUrl}
            placeholder={t('materials.teacher.postSheet.urlPlaceholder')}
            keyboardType="url"
            autoCapitalize="none"
            error={errors.url}
            requirement="required"
            testID="postMaterial.url"
          />
        ) : (
          <View style={{ gap: theme.space[2] }}>
            <AttachmentDropzone
              accept={kind === 'boardPhoto' ? ['image'] : ['pdf']}
              files={file ? [file] : []}
              onPick={onPick}
              onRemove={() => setFile(null)}
              uploading={create.isPending ? { uploaded: 0, total: 1 } : undefined}
              error={fileError ?? errors.file}
              prompt={t(kind === 'boardPhoto' ? 'materials.teacher.postSheet.pickBoard' : 'materials.teacher.postSheet.pickFile')}
              disabled={create.isPending}
              testID="postMaterial.dropzone"
            />
            {note ? (
              <Text variant="caption" color="textMuted">
                {note}
              </Text>
            ) : null}
          </View>
        )}
        <TextField
          label={t('materials.teacher.postSheet.titleLabel')}
          value={title}
          onChange={setTitle}
          placeholder={t('materials.teacher.postSheet.titlePlaceholder')}
          maxLength={MATERIAL_TITLE_MAX}
          error={errors.title}
          requirement="required"
          testID="postMaterial.name"
        />
        <View style={{ gap: theme.space[2] }}>
          <Text variant="bodySmall" weight={700}>
            {t('materials.teacher.postSheet.where')}
          </Text>
          <SegmentedControl
            kind="radio"
            segments={SECTIONS.map(s => ({ key: s, label: t(`materials.teacher.section.${s}`) }))}
            value={section}
            onChange={setSection}
            accessibilityLabel={t('materials.teacher.postSheet.where')}
            testID="postMaterial.section"
          />
        </View>
        {section === 'lesson' ? (
          <View style={styles.row}>
            <View style={styles.day}>
              <SelectField
                label={t('materials.teacher.postSheet.dateLabel')}
                options={days.map(d => ({ key: d, label: dayLabel(d) }))}
                value={date}
                onChange={setDate}
                error={errors.date}
                testID="postMaterial.date"
              />
            </View>
            <View style={[styles.period, { marginStart: theme.space[3] }]}>
              <SelectField
                label={t('materials.teacher.postSheet.periodLabel')}
                options={PERIODS.map(p => ({ key: String(p), label: t('materials.teacher.postSheet.periodOption', { period: p }) }))}
                value={period}
                onChange={setPeriod}
                testID="postMaterial.period"
              />
            </View>
          </View>
        ) : null}
        <View style={[styles.row, styles.center, { gap: theme.space[3] }]}>
          <View style={styles.day}>
            <Text variant="body" weight={700}>
              {t('materials.teacher.postSheet.notify')}
            </Text>
            <Text variant="caption" color="textMuted">
              {t('materials.teacher.postSheet.notifyHint')}
            </Text>
          </View>
          <Toggle
            value={notify}
            onChange={setNotify}
            accessibilityLabel={t('materials.teacher.postSheet.notify')}
            testID="postMaterial.notify"
          />
        </View>
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  center: { alignItems: 'center' },
  day: { flex: 3 },
  period: { flex: 2 },
});
