// #27 Class materials, teacher variant (prototype T `materials` @1908; C35). A detail screen in the `classes` and
// `materials` stacks (routes.ts). Header "Class materials" with "{subject} · {class}"; the tabs By lesson / Revision /
// Textbooks filter the one list on the phone; "Post to class" opens #67. A row opens the viewer (#28) or the link
// sheet, "⋯" opens #68 and "Seen by n/N" opens #69. Hidden materials stay in the list, dimmed and tagged.
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { useNavigation, useRoute, type NavigationProp, type ParamListBase, type RouteProp } from '@react-navigation/native';
import type { ClassMaterial, ClassMaterialsResponse, MaterialSection } from '@skl/shared/api/types/materials';
import { EmptyState } from '@skl/shared/components/feedback/EmptyState';
import { Screen } from '@skl/shared/components/layout/Screen';
import { Button } from '@skl/shared/components/primitives/Button';
import { Card } from '@skl/shared/components/primitives/Card';
import { FilterChips } from '@skl/shared/components/primitives/FilterChips';
import { Text } from '@skl/shared/components/primitives/Text';
import { useClassMaterials } from '@skl/shared/features/materials/api';
import { LinkSheet } from '@skl/shared/features/materials/components/LinkSheet';
import { openViewer, toViewerItem, type ViewerItem } from '@skl/shared/features/materials/viewerRoute';
import { useTeacherClasses } from '@skl/shared/features/teacherClasses/api';
import { useLanguage } from '@skl/shared/i18n/I18nProvider';
import { isoLTR } from '@skl/shared/i18n/isoLTR';
import { useTheme } from '@skl/shared/theme';
import { formatDay } from '@skl/shared/utils/dates';
import { ClassMaterialRow } from '../components/ClassMaterialRow';
import { ManageMaterialSheet } from '../components/ManageMaterialSheet';
import { PostMaterialSheet } from '../components/PostMaterialSheet';
import { SeenBySheet } from '../components/SeenBySheet';
import { groupByLesson, toMaterialItem } from '../classMaterial';
import { stackOf, type ClassMaterialsRouteParams } from '../routes';

type Tab = 'lessons' | 'revision' | 'textbooks';
const TAB_SECTION: Record<Tab, MaterialSection> = { lessons: 'lesson', revision: 'revision', textbooks: 'textbook' };

export function ClassMaterialsScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { language } = useLanguage();
  const navigation = useNavigation<NavigationProp<ParamListBase>>();
  const route = useRoute<RouteProp<{ materials: ClassMaterialsRouteParams }, 'materials'>>();
  const classId = route.params?.classId;
  const stack = stackOf(route.name);
  const query = useClassMaterials(classId);
  const classes = useTeacherClasses('all');
  const row = classes.data?.classes.find(c => c.classId === classId);
  const group = row ? (language === 'ar' ? isoLTR(row.group) : row.group) : '';
  const subtitle = row ? t('materials.teacher.classSubtitle', { subject: row.subjectName, group }) : undefined;

  const [tab, setTab] = useState<Tab>('lessons');
  const [composing, setComposing] = useState(false);
  const [managing, setManaging] = useState<ClassMaterial | null>(null);
  const [seenFor, setSeenFor] = useState<ClassMaterial | null>(null);
  const [linkFor, setLinkFor] = useState<ClassMaterial | null>(null);

  // Opened with "compose": open the sheet once, then clear the param (back and forth must not reopen it).
  const compose = route.params?.compose;
  useEffect(() => {
    if (compose && classId) {
      setComposing(true);
      navigation.setParams({ compose: undefined });
    }
  }, [compose, classId, navigation]);

  // The managed / seen rows follow the list: a rename or a hide shows in the open sheet's title at once.
  const items = query.data?.items ?? [];
  const live = (m: ClassMaterial | null) => (m ? items.find(i => i.id === m.id) ?? null : null);

  const header = { title: t('materials.title'), subtitle, leading: 'back' as const };

  if (!classId) {
    return (
      <Screen testID="classMaterials" header={header}>
        <EmptyState icon="layout-grid" title={t('materials.teacher.missingTitle')} message={t('materials.teacher.missingBody')} testID="classMaterials.missing" />
      </Screen>
    );
  }

  /** The viewer plays this list in order: the files of what is on screen (hidden ones too: the teacher can preview them). */
  const open = (m: ClassMaterial, list: ClassMaterial[]) => {
    if (m.kind === 'link') {
      setLinkFor(m);
      return;
    }
    const viewerItems = list.flatMap(x => {
      const v: ViewerItem | undefined = toViewerItem(toMaterialItem(x));
      // Teacher previews are never recorded as views (spec #80): no materialId.
      return v ? [{ ...v, materialId: undefined, preview: true }] : [];
    });
    const at = viewerItems.findIndex(v => v.fileId === m.fileId);
    openViewer(navigation, stack === 'classes' ? 'classes' : 'materials', viewerItems, Math.max(0, at));
  };

  const rowFor = (m: ClassMaterial, list: ClassMaterial[]) => (
    <ClassMaterialRow
      key={m.id}
      material={m}
      onOpen={() => open(m, list)}
      onManage={() => setManaging(m)}
      onSeen={() => setSeenFor(m)}
      testID={`classMaterials.item.${m.id}`}
    />
  );

  const postButton = (
    <Button
      label={t('materials.teacher.post')}
      icon="paperclip"
      accessibilityHint={t('materials.teacher.postHint')}
      onPress={() => setComposing(true)}
      testID="classMaterials.post"
    />
  );

  const dayTitle = (date: string | null, period: number | null) => {
    const d = date ? formatDay(date, language, 'medium') : '';
    const label = t('materials.teacher.dayHeader', { date: d, period: period ?? '' });
    return language === 'ar' ? isoLTR(label) : label;
  };

  const body = (d: ClassMaterialsResponse) => {
    const section = TAB_SECTION[tab];
    const mine = d.items.filter(m => m.section === section);
    let list: React.ReactNode;
    if (mine.length === 0) {
      list = <EmptyState icon="folder" title={t('materials.teacher.emptyTab')} message={t('materials.teacher.emptyBody')} testID="classMaterials.emptyTab" />;
    } else if (tab === 'lessons') {
      list = groupByLesson(d.items).map(shelf => (
        <View key={shelf.key} style={{ gap: theme.space[2] }} testID={`classMaterials.lesson.${shelf.key}`}>
          <Text variant="caption" weight={700} color="textMuted">
            {dayTitle(shelf.date, shelf.period)}
          </Text>
          <Card>{shelf.items.map(m => rowFor(m, mine))}</Card>
        </View>
      ));
    } else {
      list = (
        <View style={{ gap: theme.space[2] }}>
          <Text variant="caption" color="textMuted">
            {t(tab === 'revision' ? 'materials.teacher.revisionNote' : 'materials.teacher.textbooksNote')}
          </Text>
          <Card>{mine.map(m => rowFor(m, mine))}</Card>
        </View>
      );
    }
    return (
      <View style={{ gap: theme.space[4] }} testID="classMaterials.list">
        <FilterChips<Tab>
          options={[
            { key: 'lessons', label: t('materials.tabs.lessons') },
            { key: 'revision', label: t('materials.tabs.revision') },
            { key: 'textbooks', label: t('materials.tabs.textbooks') },
          ]}
          value={tab}
          onChange={setTab}
          accessibilityLabel={t('materials.tabsLabel')}
          inset={0}
          testID="classMaterials.tabs"
        />
        {postButton}
        {list}
      </View>
    );
  };

  return (
    <>
      <Screen
        testID="classMaterials"
        header={header}
        query={query}
        onRefresh={() => Promise.all([query.refetch(), classes.refetch()])}
        isEmpty={(d: ClassMaterialsResponse) => d.items.length === 0}
        empty={{
          icon: 'folder',
          title: t('materials.teacher.emptyTitle', { group }),
          message: t('materials.teacher.emptyBody'),
          actionLabel: t('materials.teacher.post'),
          onAction: () => setComposing(true),
          testID: 'classMaterials.empty',
        }}
        skeleton={{ variant: 'list', count: 5 }}
      >
        {body}
      </Screen>
      <PostMaterialSheet visible={composing} classId={classId} subtitle={subtitle ?? ''} group={group} onClose={() => setComposing(false)} />
      <ManageMaterialSheet material={live(managing)} group={group} onClose={() => setManaging(null)} />
      <SeenBySheet material={live(seenFor)} group={group} onClose={() => setSeenFor(null)} />
      <LinkSheet item={linkFor ? toMaterialItem(linkFor) : null} onClose={() => setLinkFor(null)} onOpened={() => undefined} />
    </>
  );
}
