// Roster student sheet on #49 Class detail (prototype T `studentProfileT` @2291; C29). Shows what #108 gives: name,
// class and roll number, today's status. The prototype's guardian, term average and conduct cards need teacher
// endpoints that come with later cards (conduct C35, messaging pickers C33): not shown yet (ADR-037).
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { RosterStudent } from '@skl/shared/api/types/teacherClasses';
import { KeyValueCard } from '@skl/shared/components/data-display/KeyValueCard';
import { InitialsAvatar, initialsOf } from '@skl/shared/components/navigation/InitialsAvatar';
import { BottomSheet } from '@skl/shared/components/overlays/BottomSheet';
import { Text } from '@skl/shared/components/primitives/Text';
import { isoLTR, isoParts } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { formatNumber } from '@skl/shared/utils/format';
import { attendanceBadge } from './attendanceBadge';

export interface StudentSheetProps {
  student: RosterStudent | null;
  group: string;
  onClose: () => void;
}

export function StudentSheet({ student, group, onClose }: StudentSheetProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const line = student
    ? t('classDetail.sheetLine', {
        group: language === 'ar' ? isoLTR(group) : group,
        number: formatNumber(student.rollNumber, language),
      })
    : '';
  return (
    <BottomSheet visible={!!student} onClose={onClose} title={student?.fullName} testID="classDetail.student">
      {student ? (
        <View style={{ gap: theme.space[4], paddingBottom: theme.space[4] }}>
          <View style={[styles.center, { gap: theme.space[2] }]}>
            <InitialsAvatar initials={initialsOf(student.fullName)} size={theme.layout.avatar[48]} bg="accentSoft" fg="accent" />
            <Text variant="bodySmall" color="textMuted" align="center" testID="classDetail.student.line">
              {language === 'ar' ? isoParts(line, true) : line}
            </Text>
          </View>
          <KeyValueCard
            rows={[{ key: 'today', label: t('classDetail.today'), badge: attendanceBadge(student.todayAttendance, t) }]}
            testID="classDetail.student.today"
          />
        </View>
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center' },
});
