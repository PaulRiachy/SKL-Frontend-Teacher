// Homework review, class picker (prototype T `homework` @2010; C33): root of the `homeworkReview` drawer key.
// One card per class the teacher teaches (the same cards as My classes / the gradebook picker). Tap → the class's
// homework in this stack. Another screen may open this key with `{ classId, compose? }` (openDrawerKey): it goes
// straight to that class.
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
import { HOMEWORK_ROUTE, type ClassHomeworkRouteParams } from '../routes';

export function HomeworkPickerScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<{ root: Partial<ClassHomeworkRouteParams> | undefined }, 'root'>>();
  const query = useTeacherClasses('all');
  const asked = route.params?.classId;
  const askedCourse = route.params?.classCourseId;
  const compose = route.params?.compose;

  const open = (classId: string, classCourseId?: string, composeNow?: boolean) => {
    const params: ClassHomeworkRouteParams = { classId, classCourseId, compose: composeNow };
    navigation.navigate(HOMEWORK_ROUTE.homeworkReview, params);
  };

  // Opened for one class: go there once, then clear the params so the same request works again.
  useEffect(() => {
    if (asked) {
      navigation.setParams({ classId: undefined, classCourseId: undefined, compose: undefined });
      navigation.navigate(HOMEWORK_ROUTE.homeworkReview, { classId: asked, classCourseId: askedCourse, compose });
    }
  }, [asked, askedCourse, compose, navigation]);

  return (
    <Screen
      testID="homeworkPicker"
      header={{ title: t('homeworkReview.title'), subtitle: t('homeworkReview.pickerSubtitle') }}
      query={query}
      isEmpty={(d: TeacherClassesResponse) => d.classes.length === 0}
      empty={{ icon: 'layout-grid', title: t('teacherClasses.emptyTitle'), message: t('teacherClasses.emptyBody'), testID: 'homeworkPicker.empty' }}
      skeleton={{ variant: 'card', count: 3 }}
    >
      {(d: TeacherClassesResponse) => (
        <View style={{ gap: theme.space[3] }} testID="homeworkPicker.list">
          {d.classes.map(c => (
            <ClassCard key={c.classCourseId} item={c} onOpen={() => open(c.classId, c.classCourseId)} testID={`homeworkPicker.class.${c.classCourseId}`} />
          ))}
          <Text variant="caption" color="textMuted" align="center">
            {t('homeworkReview.pickerFooter')}
          </Text>
        </View>
      )}
    </Screen>
  );
}
