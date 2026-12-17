// The status pill of a homework (prototype `hwTag` @2005): past due → "{n} to review" (warning), else "{n} missing"
// (danger), else "Returned" (success); due today → "Due today" (warning); later → "Open" (info).
import type { TFunction } from 'i18next';
import type { StatusTone } from '@skl/shared/components/primitives/StatusBadge';
import { beirutDay } from '@skl/shared/utils/dates';

export interface HomeworkCounts {
  /** YYYY-MM-DD. */
  dueDate: string;
  totalStudents: number;
  /** Handed in (marked ones included). */
  submittedCount: number;
  markedCount: number;
}

export type DuePhase = 'past' | 'today' | 'future';

export function duePhase(dueDate: string, now: Date): DuePhase {
  const today = beirutDay(now);
  return dueDate < today ? 'past' : dueDate === today ? 'today' : 'future';
}

export function homeworkTag(t: TFunction, c: HomeworkCounts, now: Date): { label: string; tone: StatusTone } {
  const phase = duePhase(c.dueDate, now);
  if (phase === 'today') {
    return { label: t('homeworkReview.tag.dueToday'), tone: 'warning' };
  }
  if (phase === 'future') {
    return { label: t('homeworkReview.tag.open'), tone: 'info' };
  }
  const toReview = c.submittedCount - c.markedCount;
  const missing = c.totalStudents - c.submittedCount;
  if (toReview > 0) {
    return { label: t('homeworkReview.tag.toReview', { count: toReview }), tone: 'warning' };
  }
  if (missing > 0) {
    return { label: t('homeworkReview.tag.missing', { count: missing }), tone: 'danger' };
  }
  return { label: t('homeworkReview.tag.returned'), tone: 'success' };
}
