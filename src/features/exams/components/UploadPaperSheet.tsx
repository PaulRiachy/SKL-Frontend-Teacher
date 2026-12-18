// #73 Upload exam paper (prototype T uploadPaper @2475 is a direct action; here a sheet, because the spec uploads two
// PDFs: the paper and the answer key, purposes examPaper / answerKey, then POST /exam-timetable/{itemId}/paper).
// Both are required. 409 ALREADY_SUBMITTED shows its message.
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey } from '@skl/shared/api/errors';
import type { LocalFile } from '@skl/shared/api/files';
import type { PaperTask } from '@skl/shared/api/types/exams';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { Text } from '@skl/shared/components/primitives/Text';
import { useUploadPaper } from '@skl/shared/features/exams/api';
import { useTheme } from '@skl/shared/theme';
import { haptics } from '@skl/shared/utils/haptics';
import { PdfField } from './PdfField';

export interface UploadPaperSheetProps {
  task: PaperTask | null;
  onClose: () => void;
}

export function UploadPaperSheet({ task, onClose }: UploadPaperSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const toast = useToast();
  const upload = useUploadPaper(task?.examSessionItemId ?? '');
  const [paper, setPaper] = useState<LocalFile | null>(null);
  const [answerKey, setAnswerKey] = useState<LocalFile | null>(null);
  const [errors, setErrors] = useState<{ paper?: string; key?: string }>({});
  const reviewer = task?.reviewer ?? '—';

  const wasOpen = useRef(false);
  useEffect(() => {
    const opened = !!task && !wasOpen.current;
    wasOpen.current = !!task;
    if (opened) {
      setPaper(null);
      setAnswerKey(null);
      setErrors({});
    }
  }, [task]);

  const submit = () => {
    const next = { paper: paper ? undefined : t('invig.upload.needPaper'), key: answerKey ? undefined : t('invig.upload.needKey') };
    setErrors(next);
    if (!paper || !answerKey) {
      haptics.error();
      return;
    }
    upload.mutate(
      { paper, answerKey },
      {
        onSuccess: () => {
          haptics.light();
          toast.show({ tone: 'success', message: t('invig.upload.sent', { reviewer }) });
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
      visible={!!task}
      onClose={onClose}
      title={t('invig.upload.title')}
      variant="full"
      footer={
        <Button
          label={t('invig.upload.submit')}
          icon="send-horizontal"
          onPress={submit}
          loading={upload.isPending}
          disabled={upload.isPending}
          testID="uploadPaper.submit"
        />
      }
      testID="uploadPaper"
    >
      <View style={{ gap: theme.space[4] }}>
        {task ? (
          <Text variant="caption" color="textMuted">
            {task.title}
          </Text>
        ) : null}
        <PdfField
          label={t('invig.upload.paperLabel')}
          prompt={t('invig.upload.paperPrompt')}
          purpose="examPaper"
          file={paper}
          onChange={setPaper}
          error={errors.paper}
          disabled={upload.isPending}
          uploading={upload.isPending}
          testID="uploadPaper.paper"
        />
        <PdfField
          label={t('invig.upload.keyLabel')}
          prompt={t('invig.upload.keyPrompt')}
          purpose="answerKey"
          file={answerKey}
          onChange={setAnswerKey}
          error={errors.key}
          disabled={upload.isPending}
          uploading={upload.isPending}
          testID="uploadPaper.key"
        />
        <Card>
          <Text variant="bodySmall" color="textMuted">
            {t('invig.upload.info', { reviewer })}
          </Text>
        </Card>
      </View>
    </BottomSheet>
  );
}
