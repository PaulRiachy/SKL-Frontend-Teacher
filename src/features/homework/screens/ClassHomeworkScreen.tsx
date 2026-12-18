// #58 Homework review: one class's homework (prototype T `homework` @2010; C33). A detail screen in the `classes`
// and `homeworkReview` stacks (routes.ts). Header "Homework" with "{subject} · {class}"; one HomeworkRow per
// homework, newest due date first, → #60. "New homework" (button) opens #59. Class detail's "New homework" tile
// arrives with `compose: true`: the sheet opens once.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from '@react-navigation/native';
import type { ClassHomeworkList } from '@skl/shared/api/types/homework';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { Screen } from '@skl/shared/components/layout/Screen';
import { Button } from '@skl/shared/components/primitives/Button';
import { Text } from '@skl/shared/components/primitives/Text';
import { useClassHomework } from '@skl/shared/features/homework/api';
import { useCourse } from '@skl/shared/features/teacherClasses/api';
import { apiMode } from '@skl/shared/utils/env';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import { HomeworkRow } from '../components/HomeworkRow';
import { NewHomeworkSheet } from '../components/NewHomeworkSheet';
import { HOMEWORK_DETAIL_ROUTE, stackOf, type ClassHomeworkRouteParams, type HomeworkDetailRouteParams } from '../routes';

export function ClassHomeworkScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<{ homework: ClassHomeworkRouteParams }, 'homework'>>();
  const classId = route.params?.classId;
  const stack = stackOf(route.name);
  const query = useClassHomework(classId);
  const { course: row, courses, query: classes } = useCourse(classId, route.params?.classCourseId);
  const group = row ? (language === 'ar' ? isoLTR(row.group) : row.group) : '';
  const subtitle = row ? t('homeworkReview.classSubtitle', { subject: row.subjectName, group }) : undefined;
  const [composing, setComposing] = useState(false);

  // Opened with "compose": open the sheet once, then clear the param (back and forth must not reopen it).
  const compose = route.params?.compose;
  useEffect(() => {
    if (compose && classId) {
      setComposing(true);
      navigation.setParams({ compose: undefined });
    }
  }, [compose, classId, navigation]);

  const header = { title: t('homeworkReview.title'), subtitle, leading: 'back' as const };

  if (!classId) {
    return (
      <Screen testID="classHomework" header={header}>
        <EmptyState icon="layout-grid" title={t('homeworkReview.missingTitle')} message={t('homeworkReview.missingBody')} testID="classHomework.missing" />
      </Screen>
    );
  }

  const open = (homeworkId: string) => {
    const params: HomeworkDetailRouteParams = { homeworkId, classId, classCourseId: row?.classCourseId };
    navigation.navigate(HOMEWORK_DETAIL_ROUTE[stack], params);
  };

  // Live builds: the backend does not send `subjectId` to teachers yet (Q3, ADR-052), so creating is switched off.
  const creationOff = apiMode() !== 'mock' && !row?.subjectId;
  const newButton = creationOff ? (
    <View testID="classHomework.liveOff" accessibilityLabel={t('homeworkReview.liveOff')} accessible>
      <Text variant="caption" color="textMuted" align="center">
        {`${t('homeworkReview.liveOff')}. ${t('homeworkReview.liveOffBody')}`}
      </Text>
    </View>
  ) : (
    <Button
      label={t('homeworkReview.new')}
      icon="plus"
      accessibilityHint={t('homeworkReview.newHint')}
      onPress={() => setComposing(true)}
      testID="classHomework.new"
    />
  );

  return (
    <>
      <Screen
        testID="classHomework"
        header={header}
        query={query}
        onRefresh={() => Promise.all([query.refetch(), classes.refetch()])}
        isEmpty={(d: ClassHomeworkList) => d.items.length === 0}
        empty={{
          icon: 'book',
          title: t('homeworkReview.emptyTitle', { group }),
          message: t('homeworkReview.emptyBody'),
          actionLabel: creationOff ? undefined : t('homeworkReview.new'),
          onAction: creationOff ? undefined : () => setComposing(true),
          testID: 'classHomework.empty',
        }}
        skeleton={{ variant: 'card', count: 3 }}
      >
        {(d: ClassHomeworkList) => (
          <View style={{ gap: theme.space[3] }} testID="classHomework.list">
            {d.items
              .filter(item => !item.subjectId || !row?.subjectId || item.subjectId === row.subjectId)
              .map(item => (
              <HomeworkRow
                key={item.id}
                item={item}
                subjectCode={row?.subjectCode ?? ''}
                onPress={() => open(item.id)}
                testID={`classHomework.item.${item.id}`}
              />
            ))}
            {newButton}
          </View>
        )}
      </Screen>
      <NewHomeworkSheet
        visible={composing}
        classId={classId}
        courses={courses}
        courseId={row?.classCourseId}
        subtitle={subtitle ?? ''}
        group={group}
        onClose={() => setComposing(false)}
      />
    </>
  );
}
