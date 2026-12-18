// Agenda, class picker (prototype T `agenda` @2071; C34): root of the `agenda` drawer key. One card per class the
// teacher teaches (the same cards as My classes). Tap → the class's agenda in this stack. Another screen may open
// this key with `{ classId, compose? }` (openDrawerKey): it goes straight to that class.
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  useNavigation,
  useRoute,
  type NavigationProp,
  type ParamListBase,
  type RouteProp,
} from '@react-navigation/native';
import type { TeacherClassesResponse } from '@skl/shared/api/types/teacherClasses';
import { Screen } from '@skl/shared/components/layout/Screen';
import { Text } from '@skl/shared/components/primitives/Text';
import { useTeacherClasses } from '@skl/shared/features/teacherClasses/api';
import { useTheme } from '@skl/shared/theme';
import { ClassCard } from '../../classes/components/ClassCard';
import { AGENDA_ROUTE, type ClassAgendaRouteParams } from '../routes';

export function AgendaPickerScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route =
    useRoute<
      RouteProp<{ root: Partial<ClassAgendaRouteParams> | undefined }, 'root'>
    >();
  const query = useTeacherClasses('all');
  const asked = route.params?.classId;
  const askedCourse = route.params?.classCourseId;
  const compose = route.params?.compose;
  const date = route.params?.date;

  // Opened for one class: go there once, then clear the params so the same request works again.
  useEffect(() => {
    if (asked) {
      navigation.setParams({
        classId: undefined,
        classCourseId: undefined,
        compose: undefined,
        date: undefined,
      });
      navigation.navigate(AGENDA_ROUTE.agenda, {
        classId: asked,
        classCourseId: askedCourse,
        compose,
        date,
      });
    }
  }, [asked, askedCourse, compose, date, navigation]);

  return (
    <Screen
      testID="agendaPicker"
      header={{
        title: t('classAgenda.title'),
        subtitle: t('classAgenda.pickerSubtitle'),
      }}
      query={query}
      isEmpty={(d: TeacherClassesResponse) => d.classes.length === 0}
      empty={{
        icon: 'layout-grid',
        title: t('teacherClasses.emptyTitle'),
        message: t('teacherClasses.emptyBody'),
        testID: 'agendaPicker.empty',
      }}
      skeleton={{ variant: 'card', count: 3 }}
    >
      {(d: TeacherClassesResponse) => (
        <View style={{ gap: theme.space[3] }} testID="agendaPicker.list">
          {d.classes.map(c => (
            <ClassCard
              key={c.classCourseId}
              item={c}
              onOpen={() =>
                navigation.navigate(AGENDA_ROUTE.agenda, {
                  classId: c.classId,
                  classCourseId: c.classCourseId,
                } satisfies ClassAgendaRouteParams)
              }
              testID={`agendaPicker.class.${c.classCourseId}`}
            />
          ))}
          <Text variant="caption" color="textMuted" align="center">
            {t('classAgenda.pickerFooter')}
          </Text>
        </View>
      )}
    </Screen>
  );
}
