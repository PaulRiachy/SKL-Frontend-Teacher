// #70 Conduct notes, teacher (prototype T `conduct` @2039, `cdSetFilter` @2436; C36, ADR-044).
// Header "Conduct notes" with "N positive · M concerns · incl. homeroom" and a "+" (opens #71). Chips filter on
// the phone (All, Positive, Concerns; the prototype folds Warning and Detention into Concern, here they have
// their own chip as on the student screen). The prototype has no class filter: a class dropdown narrows the
// list through `classId`. Each note is the shared ConductNoteCard under a "student · class" line; a note's
// "To acknowledge / Acknowledged / Reply sent" state is the parent's. Newest first, the server's order.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from '@react-navigation/native';
import { conductCounts, type ConductClassNotes, type TeacherConductNote } from '@skl/shared/api/types/conduct';
import { SelectField } from '@skl/shared/components/inputs/SelectField';
import { ConductNoteCard } from '@skl/shared/components/domain/ConductNoteCard';
import { Screen } from '@skl/shared/components/layout/Screen';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { FilterChips, type FilterChipOption } from '@skl/shared/components/primitives/FilterChips';
import { Text } from '@skl/shared/components/primitives/Text';
import { conductFilterOf, useConductForClass, type ConductFilter } from '@skl/shared/features/conduct/api';
import { useTeacherClasses } from '@skl/shared/features/teacherClasses/api';
import { useTheme } from '@skl/shared/theme';
import { NewConductNoteSheet } from '../components/NewConductNoteSheet';

const ALL = 'all';

export function TeacherConductScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const [classId, setClassId] = useState<string>(ALL);
  const [filter, setFilter] = useState<ConductFilter>('all');
  const [composing, setComposing] = useState(false);
  // "Conduct note" on a class (#49) arrives with { classId, compose }: filter to the class and open the sheet, once.
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<{ conduct: { classId?: string; compose?: boolean } | undefined }, 'conduct'>>();
  const compose = route.params?.compose;
  const paramClassId = route.params?.classId;
  useEffect(() => {
    if (paramClassId || compose) {
      if (paramClassId) {
        setClassId(paramClassId);
      }
      if (compose) {
        setComposing(true);
      }
      navigation.setParams({ compose: undefined, classId: undefined });
    }
  }, [compose, paramClassId, navigation]);
  const classes = useTeacherClasses('all');
  const query = useConductForClass(classId === ALL ? undefined : classId);

  const seen = new Set<string>();
  const classOptions = [
    { key: ALL, label: t('conductTeacher.allClasses') },
    ...(classes.data?.classes ?? [])
      .filter(c => !seen.has(c.classId) && !!seen.add(c.classId))
      .map(c => ({ key: c.classId, label: c.group })),
  ];

  // The backend's note row has no class, so the "student · class" line shows the class only when one is chosen.
  const selectedGroup = classId === ALL ? '' : classOptions.find(o => o.key === classId)?.label ?? '';
  const summary = query.data
    ? t('conductTeacher.summary', {
        positive: conductCounts(query.data.items).positive,
        other: conductCounts(query.data.items).concern + conductCounts(query.data.items).warning,
      })
    : undefined;

  return (
    <>
      <Screen
        testID="conduct"
        header={{
          title: t('conductTeacher.title'),
          subtitle: summary,
          actions: [{ icon: 'plus', accessibilityLabel: t('conductTeacher.new'), onPress: () => setComposing(true), testID: 'conduct.new' }],
        }}
        top={
          <SelectField
            label={t('conductTeacher.classLabel')}
            options={classOptions}
            value={classId}
            onChange={setClassId}
            testID="conduct.class"
          />
        }
        query={query}
        isEmpty={(d: ConductClassNotes) => d.items.length === 0 && classId === ALL}
        empty={{
          icon: 'star',
          title: t('conductTeacher.emptyTitle'),
          message: t('conductTeacher.emptyBody'),
          actionLabel: t('conductTeacher.add'),
          onAction: () => setComposing(true),
          testID: 'conduct.empty',
        }}
        skeleton={{ variant: 'card', count: 3 }}
      >
        {(d: ConductClassNotes) => {
          const chips: FilterChipOption<ConductFilter>[] = [
            { key: 'all', label: t('conduct.filter.all'), count: d.items.length },
            { key: 'positive', label: t('conduct.filter.positive') },
            { key: 'concern', label: t('conduct.filter.concern') },
            { key: 'warning', label: t('conduct.filter.warning') },
          ];
          const visible: TeacherConductNote[] = filter === 'all' ? d.items : d.items.filter(n => conductFilterOf(n.type) === filter);
          return (
            <View style={{ gap: theme.space[4] }}>
              <View style={{ marginHorizontal: -theme.space.screenPadding }}>
                <FilterChips
                  options={chips}
                  value={filter}
                  onChange={setFilter}
                  accessibilityLabel={t('conductTeacher.filterLabel')}
                  testID="conduct.chips"
                />
              </View>
              <View style={{ gap: theme.space[3] }} testID="conduct.list">
                {visible.length === 0 ? (
                  <Card testID="conduct.noMatch">
                    <Text variant="body" color="textMuted" align="center">
                      {t(d.items.length === 0 ? 'conductTeacher.noneForClass' : 'conductTeacher.noMatch')}
                    </Text>
                  </Card>
                ) : (
                  visible.map(note => (
                    <View key={note.id} style={{ gap: theme.space[1] }}>
                      <Text variant="bodySmall" weight={700} testID={`conduct.student.${note.id}`}>
                        {selectedGroup ? t('conductTeacher.about', { student: note.studentName, group: selectedGroup }) : note.studentName}
                      </Text>
                      <ConductNoteCard note={note} testID={`conduct.note.${note.id}`} />
                    </View>
                  ))
                )}
              </View>
              <Button
                variant="secondary"
                label={t('conductTeacher.add')}
                icon="plus"
                onPress={() => setComposing(true)}
                testID="conduct.add"
              />
            </View>
          );
        }}
      </Screen>
      <NewConductNoteSheet visible={composing} defaultClassId={classId === ALL ? undefined : classId} onClose={() => setComposing(false)} />
    </>
  );
}
