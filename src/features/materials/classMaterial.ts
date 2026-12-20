// A teacher's class material as the student-side `MaterialItem` (C35), so the shared MaterialRow, LinkSheet and
// viewer helpers work as they are. `isNew` is false: "new" is per viewer and a teacher has none.
import type { ClassMaterial, MaterialCategory, MaterialItem, MaterialSection } from '@skl/shared/api/types/materials';

export function toMaterialItem(m: ClassMaterial): MaterialItem {
  return {
    materialId: m.id,
    fileId: m.fileId,
    title: m.title,
    kind: m.kind,
    category: null,
    contentType: null,
    sizeBytes: null,
    pages: null,
    durationSec: null,
    url: m.url,
    isNew: false,
  };
}

/** The backend answers 500 to a revision post with no category (C50, seen live): a revision item is a study resource. Other sections need none. */
export function categoryForNewMaterial(section: MaterialSection): { category: MaterialCategory } | Record<string, never> {
  return section === 'revision' ? { category: 'studyResource' } : {};
}

export interface LessonShelf {
  key: string;
  date: string | null;
  period: number | null;
  items: ClassMaterial[];
}

/** Lesson materials grouped by day and period, newest first (the server sends them in that order). */
export function groupByLesson(items: ClassMaterial[]): LessonShelf[] {
  const shelves: LessonShelf[] = [];
  for (const m of items.filter(x => x.section === 'lesson')) {
    const key = `${m.date ?? ''}|${m.period ?? 0}`;
    const shelf = shelves.find(s => s.key === key);
    if (shelf) {
      shelf.items.push(m);
    } else {
      shelves.push({ key, date: m.date ?? null, period: m.period ?? null, items: [m] });
    }
  }
  return shelves;
}
