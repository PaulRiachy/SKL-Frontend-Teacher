// One PDF attachment (the exam paper, the answer key). Picks through the shared picker, checks type and size before the
// upload (api/files validateUpload), and shows the file with a remove button. Used by #73 Upload paper and #76 Create exam.
import React, { useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey } from '@skl/shared/api/errors';
import { validateUpload, type LocalFile } from '@skl/shared/api/files';
import { AttachmentDropzone, type AttachmentSource } from '@skl/shared/components/inputs/AttachmentDropzone';
import { Text } from '@skl/shared/components/primitives/Text';
import { PickerError, pickAttachment } from '@skl/shared/services/attachmentPicker';
import { useTheme } from '@skl/shared/theme';

export interface PdfFieldProps {
  label: string;
  prompt: string;
  purpose: 'examPaper' | 'answerKey';
  file: LocalFile | null;
  onChange: (file: LocalFile | null) => void;
  /** A message from the form (nothing attached yet). */
  error?: string;
  disabled?: boolean;
  uploading?: boolean;
  testID: string;
}

export function PdfField({ label, prompt, purpose, file, onChange, error, disabled, uploading, testID }: PdfFieldProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [pickError, setPickError] = useState<string | undefined>();

  const onPick = async (source: AttachmentSource) => {
    setPickError(undefined);
    try {
      const [picked] = await pickAttachment(source, ['pdf'], 1);
      if (!picked) {
        return;
      }
      const invalid = validateUpload(picked, purpose);
      if (invalid) {
        setPickError(t(errorMessageKey(invalid)));
        return;
      }
      onChange(picked);
    } catch (e) {
      setPickError(t(e instanceof PickerError && e.reason === 'cameraUnavailable' ? 'attachments.cameraDenied' : 'attachments.pickFailed'));
    }
  };

  return (
    <View style={{ gap: theme.space[2] }}>
      <Text variant="bodySmall" weight={700}>
        {label}
      </Text>
      <AttachmentDropzone
        accept={['pdf']}
        files={file ? [file] : []}
        onPick={onPick}
        onRemove={() => onChange(null)}
        uploading={uploading ? { uploaded: 0, total: 1 } : undefined}
        error={pickError ?? error}
        prompt={prompt}
        disabled={disabled}
        testID={testID}
      />
    </View>
  );
}
