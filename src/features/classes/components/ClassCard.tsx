// One class on #48 My classes (prototype T `classes` @1704 + the gradebook list `grades` @1772, merged by the
// CHANGED spec #107): subject chip, "Mathematics · EB9 B", room and next lesson, class average with the API's
// mention, "28 students · 3 assessments", the Homeroom tag (from `isHomeroom`, never inferred), then Attendance
// and Gradebook. Tapping the row opens #49 Class detail.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { TeacherClassRow } from '@skl/shared/api/types/teacherClasses';
import { ProgressRow } from '@skl/shared/components/data-display/ProgressRow';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { StatusBadge } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import { isoLTR, isoParts } from '@skl/shared/i18n/isoLTR';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { useTheme } from '@skl/shared/theme';
import { formatTime } from '@skl/shared/utils/dates';

export interface ClassCardProps {
  item: TeacherClassRow;
  onOpen: () => void;
  /** Undefined while the module has no screen in this app. */
  onAttendance?: () => void;
  onGradebook?: () => void;
  /** Default `myClasses.class.<classCourseId>` (the gradebook picker uses its own prefix). */
  testID?: string;
}

export function ClassCard({ item, onOpen, onAttendance, onGradebook, testID }: ClassCardProps) {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);
  const id = testID ?? `myClasses.class.${item.classCourseId}`;

  const where = t('teacherClasses.meta', { group: ltr(item.group), room: ltr(item.room) });
  const next =
    item.nextTime && item.nextPeriod ? t('teacherClasses.next', { time: ltr(formatTime(item.nextTime)), period: ltr(item.nextPeriod) }) : null;
  const meta = [where, next].filter((s): s is string => !!s).join(' · ');
  const counts = t('teacherClasses.gradebookLine', {
    students: t('home.teacher.students', { count: item.studentsCount }),
    assessments: t('teacherClasses.assessments', { count: item.publishedAssessments }),
  });

  return (
    <Card style={styles.flush} testID={id}>
      <ProgressRow
        code={item.subjectCode}
        title={item.subjectName}
        meta={language === 'ar' ? isoParts(meta, true) : meta}
        value={item.classAvg}
        mention={item.mention}
        stackMeta
        onPress={onOpen}
        accessibilityHint={t('teacherClasses.open', { subject: item.subjectName, group: item.group })}
        testID={`${id}.open`}
      />
      <View
        style={{
          gap: theme.space[3],
          paddingHorizontal: theme.space[4],
          paddingBottom: theme.space[4],
        }}
      >
        <View style={[styles.wrap, { gap: theme.space[2] }]}>
          {item.isHomeroom ? <StatusBadge label={t('teacherClasses.homeroom')} tone="info" testID={`${id}.homeroom`} /> : null}
          <Text variant="caption" color="textMuted" testID={`${id}.counts`}>
            {language === 'ar' ? isoParts(counts, true) : counts}
          </Text>
        </View>
        {onAttendance || onGradebook ? (
          <View style={[styles.row, { gap: theme.space[2] }]}>
            {onAttendance ? (
              <View style={styles.half}>
                <Button
                  variant="secondary"
                  size="S"
                  icon="circle-check"
                  label={t('teacherClasses.attendance')}
                  onPress={onAttendance}
                  accessibilityLabel={t('teacherClasses.attendanceFor', { group: item.group })}
                  testID={`${id}.attendance`}
                  fullWidth
                />
              </View>
            ) : null}
            {onGradebook ? (
              <View style={styles.half}>
                <Button
                  variant="secondary"
                  size="S"
                  icon="chart-column"
                  label={t('teacherClasses.gradebook')}
                  onPress={onGradebook}
                  accessibilityLabel={t('teacherClasses.gradebookFor', { group: item.group })}
                  testID={`${id}.gradebook`}
                  fullWidth
                />
              </View>
            ) : null}
          </View>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  flush: { paddingHorizontal: 0, paddingVertical: 0 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  row: { flexDirection: 'row' },
  half: { flex: 1 },
});
