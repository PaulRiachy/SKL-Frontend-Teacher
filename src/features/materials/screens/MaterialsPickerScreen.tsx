// Class materials, class picker (prototype T `materials` @1908 chips; C35): root of the `materials` drawer key.
// One card per class the teacher teaches (the same cards as My classes). Tap → the class's materials in this stack.
// Another screen may open this key with `{ classId, compose? }` (openDrawerKey): it goes straight to that class.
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
import { MATERIALS_ROUTE, type ClassMaterialsRouteParams } from '../routes';

export function MaterialsPickerScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<{ root: Partial<ClassMaterialsRouteParams> | undefined }, 'root'>>();
  const query = useTeacherClasses('all');
  const asked = route.params?.classId;
  const askedCourse = route.params?.classCourseId;
  const compose = route.params?.compose;

  const open = (classId: string, classCourseId?: string, composeNow?: boolean) => {
    const params: ClassMaterialsRouteParams = { classId, classCourseId, compose: composeNow };
    navigation.navigate(MATERIALS_ROUTE.materials, params);
  };

  // Opened for one class: go there once, then clear the params so the same request works again.
  useEffect(() => {
    if (asked) {
      navigation.setParams({ classId: undefined, classCourseId: undefined, compose: undefined });
      navigation.navigate(MATERIALS_ROUTE.materials, { classId: asked, classCourseId: askedCourse, compose });
    }
  }, [asked, askedCourse, compose, navigation]);

  return (
    <Screen
      testID="materialsPicker"
      header={{ title: t('materials.title'), subtitle: t('materials.teacher.pickerSubtitle') }}
      query={query}
      isEmpty={(d: TeacherClassesResponse) => d.classes.length === 0}
      empty={{ icon: 'layout-grid', title: t('teacherClasses.emptyTitle'), message: t('teacherClasses.emptyBody'), testID: 'materialsPicker.empty' }}
      skeleton={{ variant: 'card', count: 3 }}
    >
      {(d: TeacherClassesResponse) => (
        <View style={{ gap: theme.space[3] }} testID="materialsPicker.list">
          {d.classes.map(c => (
            <ClassCard key={c.classCourseId} item={c} onOpen={() => open(c.classId, c.classCourseId)} testID={`materialsPicker.class.${c.classCourseId}`} />
          ))}
          <Text variant="caption" color="textMuted" align="center">
            {t('materials.teacher.pickerFooter')}
          </Text>
        </View>
      )}
    </Screen>
  );
}
