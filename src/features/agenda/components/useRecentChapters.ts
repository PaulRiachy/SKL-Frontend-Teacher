// The chapters a class had logged in the last two weeks (newest first): the quick-fill chips of #63 and #66.
// They come from the lesson log (#77), the same list #65 shows, so no request of their own.
import { useMemo } from 'react';
import { useLessonLog } from '@skl/shared/features/lessonLog/api';
import { useNow } from '@skl/shared/hooks/useNow';
import { addSchoolDays, beirutDay } from '@skl/shared/utils/dates';

export const LESSON_LOG_DAYS = 14;
const MAX_CHIPS = 3;

export function useRecentChapters(
  classId: string | undefined,
  enabled = true,
): string[] {
  const today = beirutDay(useNow());
  const log = useLessonLog(
    addSchoolDays(today, -LESSON_LOG_DAYS),
    today,
    enabled,
  );
  return useMemo(() => {
    const seen = new Set<string>();
    for (const item of log.data?.items ?? []) {
      if (
        item.classId === classId &&
        item.status === 'logged' &&
        item.chapter
      ) {
        seen.add(item.chapter);
      }
      if (seen.size >= MAX_CHIPS) {
        break;
      }
    }
    return [...seen];
  }, [log.data, classId]);
}
