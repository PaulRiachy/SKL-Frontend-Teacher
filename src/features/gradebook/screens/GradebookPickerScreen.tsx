// #51 Gradebook, class picker (prototype T `grades` @1772; C31): root of the `gradebook` drawer key. "Select a
// class to grade", one card per class the teacher teaches (#107 `all`, cached with My classes: class average,
// mention, published count), "Tap a class to open its gradebook". Tap → the class's gradebook in this stack.
// Another screen may open this key with `{ classId }` (openDrawerKey): it goes straight to that class's gradebook.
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
import { GRADEBOOK_ROUTE, type GradebookRouteParams } from '../routes';

export function GradebookPickerScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<{ root: Partial<GradebookRouteParams> | undefined }, 'root'>>();
  const query = useTeacherClasses('all');
  const asked = route.params?.classId;
  const askedCourse = route.params?.classCourseId;

  const open = (classId: string, classCourseId?: string) => {
    const params: GradebookRouteParams = { classId, classCourseId };
    navigation.navigate(GRADEBOOK_ROUTE.gradebook, params);
  };

  // Opened for one class: go there once, then clear the param so the same request works again.
  useEffect(() => {
    if (asked) {
      navigation.setParams({ classId: undefined, classCourseId: undefined });
      navigation.navigate(GRADEBOOK_ROUTE.gradebook, { classId: asked, classCourseId: askedCourse });
    }
  }, [asked, askedCourse, navigation]);

  return (
    <Screen
      testID="gradebookPicker"
      header={{ title: t('gradebook.title'), subtitle: t('gradebook.pickerSubtitle') }}
      query={query}
      isEmpty={(d: TeacherClassesResponse) => d.classes.length === 0}
      empty={{ icon: 'layout-grid', title: t('teacherClasses.emptyTitle'), message: t('teacherClasses.emptyBody'), testID: 'gradebookPicker.empty' }}
      skeleton={{ variant: 'card', count: 3 }}
    >
      {(d: TeacherClassesResponse) => (
        <View style={{ gap: theme.space[3] }} testID="gradebookPicker.list">
          {d.classes.map(c => (
            <ClassCard key={c.classCourseId} item={c} onOpen={() => open(c.classId, c.classCourseId)} testID={`gradebookPicker.class.${c.classCourseId}`} />
          ))}
          <Text variant="caption" color="textMuted" align="center">
            {t('gradebook.pickerFooter')}
          </Text>
        </View>
      )}
    </Screen>
  );
}
