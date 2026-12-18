// #79 Reports (prototype T `reports` @1916 / repClass @2272). "Attendance by class" (one bar per class), "Grade
// distribution" (five bands, a class chip row: All classes, EB9 B, EB9 A…), "Student performance · {class}" (rank,
// name, "n/20 · mention"; pass mark 10) and "Export report" (a short-lived PDF link, opened outside the app).
// Root of the `reports` drawer key. The numbers come from the server (#109); the mention is its label.
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { errorMessageKey } from '@skl/shared/api/errors';
import type { TeacherReports } from '@skl/shared/api/types/reports';
import { ListGroup } from '@skl/shared/components/data-display/ListGroup';
import { SectionHeader } from '@skl/shared/components/data-display/SectionHeader';
import { Screen } from '@skl/shared/components/layout/Screen';
import { useToast } from '@skl/shared/components/overlays/Toast';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { FilterChips } from '@skl/shared/components/primitives/FilterChips';
import { ProgressBar } from '@skl/shared/components/primitives/ProgressBar';
import type { StatusTone } from '@skl/shared/components/primitives/StatusBadge';
import { Text } from '@skl/shared/components/primitives/Text';
import { useExportReport, useTeacherReports } from '@skl/shared/features/reports/api';
import { useTeacherClasses } from '@skl/shared/features/teacherClasses/api';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { openExternal } from '@skl/shared/services/openExternal';
import { useTheme } from '@skl/shared/theme';
import { formatAverage, formatNumber } from '@skl/shared/utils/format';
import { haptics } from '@skl/shared/utils/haptics';

const ALL = 'all';

/** 12+ green, 10 to under 12 amber, below 10 red (prototype gTag; pass mark 10/20). */
export function averageTone(average: number): StatusTone {
  return average >= 12 ? 'success' : average >= 10 ? 'warning' : 'danger';
}

export function ReportsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const toast = useToast();
  const classes = useTeacherClasses('all');
  const [filter, setFilter] = useState<string>(ALL);
  const classId = filter === ALL ? undefined : filter;
  const query = useTeacherReports(classId);
  const exportReport = useExportReport();
  const ltr = (s: string) => (language === 'ar' ? isoLTR(s) : s);
  const groups = (classes.data?.classes ?? []).filter((c, i, all) => all.findIndex(x => x.classId === c.classId) === i);
  const group = classId ? ltr(groups.find(c => c.classId === classId)?.group ?? '') : t('reportsT.allClasses');

  const doExport = () =>
    exportReport.mutate(
      { classId },
      {
        onSuccess: res => {
          haptics.light();
          openExternal(res.url)
            .then(() => toast.show({ tone: 'success', message: t('reportsT.exported') }))
            .catch(() => toast.show({ tone: 'error', message: t('errors.UNKNOWN') }));
        },
        onError: e => {
          haptics.error();
          toast.show({ tone: 'error', message: t(errorMessageKey(e)) });
        },
      },
    );

  return (
    <Screen
      testID="reports"
      header={{ title: t('reportsT.title'), subtitle: t('reportsT.subtitle') }}
      top={
        <FilterChips
          inset={0}
          testID="reports.classes"
          accessibilityLabel={t('reportsT.classFilter')}
          options={[{ key: ALL, label: t('reportsT.allClasses') }, ...groups.map(c => ({ key: c.classId, label: ltr(c.group) }))]}
          value={filter}
          onChange={setFilter}
        />
      }
      query={query}
      isEmpty={(d: TeacherReports) => d.attendanceByClass.length === 0}
      empty={{ icon: 'chart-column', title: t('reportsT.emptyTitle'), message: t('reportsT.emptyBody'), testID: 'reports.empty' }}
      skeleton={{ variant: 'card', count: 3 }}
    >
      {(d: TeacherReports) => {
        const max = Math.max(1, ...d.gradeDistribution.map(b => b.count));
        const { plotHeight, barMaxWidth, barRadius, minBarPct } = theme.layout.barChart;
        return (
          <View style={{ gap: theme.space[4] }}>
            <View style={{ gap: theme.space[2] }}>
              <SectionHeader title={t('reportsT.attendance')} />
              <Card testID="reports.attendance">
                <View style={{ gap: theme.space[3] }}>
                  {d.attendanceByClass.map(a => (
                    <View key={a.classId} style={[styles.row, { gap: theme.space[3] }]} testID={`reports.attendance.${a.classId}`}>
                      <Text variant="bodySmall" weight={700} style={{ minWidth: theme.layout.numColumn }}>
                        {ltr(a.className)}
                      </Text>
                      <View style={styles.grow}>
                        <ProgressBar value={a.rate / 100} accessibilityLabel={`${ltr(a.className)} ${formatNumber(a.rate, language)}%`} />
                      </View>
                      <Text variant="bodySmall" weight={700} style={{ minWidth: theme.layout.numColumn }}>
                        {`${formatNumber(a.rate, language)}%`}
                      </Text>
                    </View>
                  ))}
                </View>
              </Card>
            </View>

            <View style={{ gap: theme.space[2] }}>
              <SectionHeader title={t('reportsT.distribution')} />
              <Card testID="reports.distribution">
                <View style={[styles.bars, { minHeight: plotHeight + theme.space[7] }]}>
                  {d.gradeDistribution.map(b => (
                    <View
                      key={b.label}
                      accessible
                      accessibilityLabel={`${ltr(b.label)}: ${t('reportsT.studentsCount', { count: b.count })}`}
                      style={[styles.band, { gap: theme.space[1] }]}
                      testID={`reports.band.${b.label}`}
                    >
                      <View
                        style={{
                          width: barMaxWidth,
                          height: Math.max(Math.round(minBarPct * plotHeight), Math.round((b.count / max) * plotHeight)),
                          borderRadius: barRadius,
                          backgroundColor: theme.colors.accent,
                        }}
                      />
                      <Text variant="caption" weight={700}>
                        {ltr(b.label)}
                      </Text>
                      <Text variant="caption" color="textMuted">
                        {formatNumber(b.count, language)}
                      </Text>
                    </View>
                  ))}
                </View>
              </Card>
            </View>

            <View style={{ gap: theme.space[2] }}>
              <SectionHeader title={t('reportsT.performance', { group })} />
              {d.studentPerformance.length === 0 ? (
                <Card testID="reports.noStudents">
                  <Text variant="bodySmall" color="textMuted" align="center">
                    {t('reportsT.noStudents')}
                  </Text>
                </Card>
              ) : (
                <ListGroup
                  testID="reports.students"
                  rows={d.studentPerformance.map(s => ({
                    key: s.studentId,
                    testID: `reports.student.${s.studentId}`,
                    title: s.fullName,
                    value: formatNumber(s.rank, language),
                    badge:
                      s.average === null
                        ? { label: t('reportsT.noAverage'), tone: 'neutral' as const }
                        : {
                            label: `${ltr(`${formatAverage(s.average, language)}/20`)}${s.mention ? ` · ${t(`common.mention.${s.mention}`)}` : ''}`,
                            tone: averageTone(s.average),
                          },
                    accessibilityLabel: `${t('reportsT.rank', { rank: s.rank })}, ${s.fullName}`,
                  }))}
                />
              )}
            </View>

            <Button
              label={t('reportsT.export')}
              icon="external-link"
              variant="outline"
              onPress={doExport}
              loading={exportReport.isPending}
              disabled={exportReport.isPending}
              testID="reports.export"
            />
          </View>
        );
      }}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  grow: { flex: 1 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  band: { flex: 1, alignItems: 'center' },
});
