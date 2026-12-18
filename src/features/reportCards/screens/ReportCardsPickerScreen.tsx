// #56 Report cards, class picker (C32): root of the `reportCards` drawer key. One card per class the teacher
// teaches (cached with My classes). Tap → that class's checklist in this stack. Another screen may open this key
// with `{ classId }` (openDrawerKey): it goes straight to the checklist.
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from '@react-navigation/native';
import type { TeacherClassesResponse } from '@skl/shared/api/types/teacherClasses';
import { Screen } from '@skl/shared/components/layout/Screen';
import { Text } from '@skl/shared/components/primitives/Text';
import { useTeacherClasses } from '@skl/shared/features/teacherClasses/api';
import { useTheme } from '@skl/shared/theme';
import { ClassCard } from '../../classes/components/ClassCard';
import { REPORT_CARDS_ROUTE, type ReportCardsRouteParams } from '../routes';

export function ReportCardsPickerScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<{ root: Partial<ReportCardsRouteParams> | undefined }, 'root'>>();
  const query = useTeacherClasses('all');
  const asked = route.params?.classId;
  const askedCourse = route.params?.classCourseId;

  const open = (classId: string, classCourseId?: string) => {
    const params: ReportCardsRouteParams = { classId, classCourseId };
    navigation.navigate(REPORT_CARDS_ROUTE.reportCards, params);
  };

  // Opened for one class: go there once, then clear the param so the same request works again.
  useEffect(() => {
    if (asked) {
      navigation.setParams({ classId: undefined, classCourseId: undefined });
      navigation.navigate(REPORT_CARDS_ROUTE.reportCards, { classId: asked, classCourseId: askedCourse });
    }
  }, [asked, askedCourse, navigation]);

  return (
    <Screen
      testID="reportCardsPicker"
      header={{ title: t('reportCardsTeacher.title'), subtitle: t('reportCardsTeacher.pickerSubtitle') }}
      query={query}
      isEmpty={(d: TeacherClassesResponse) => d.classes.length === 0}
      empty={{ icon: 'layout-grid', title: t('teacherClasses.emptyTitle'), message: t('teacherClasses.emptyBody'), testID: 'reportCardsPicker.empty' }}
      skeleton={{ variant: 'card', count: 3 }}
    >
      {(d: TeacherClassesResponse) => (
        <View style={{ gap: theme.space[3] }} testID="reportCardsPicker.list">
          {d.classes.map(c => (
            <ClassCard key={c.classCourseId} item={c} onOpen={() => open(c.classId, c.classCourseId)} testID={`reportCardsPicker.class.${c.classCourseId}`} />
          ))}
          <Text variant="caption" color="textMuted" align="center">
            {t('reportCardsTeacher.pickerFooter')}
          </Text>
        </View>
      )}
    </Screen>
  );
}
