// Today's status on the roster (#49): present ok · late warning · excused info · absent danger · not taken neutral.
import type { TFunction } from 'i18next';
import type { RosterAttendance } from '@skl/shared/api/types/teacherClasses';
import type { StatusTone } from '@skl/shared/components/primitives/StatusBadge';

const TONE: Record<RosterAttendance, StatusTone> = { present: 'success', late: 'warning', excused: 'info', absent: 'danger' };

export function attendanceBadge(status: RosterAttendance | null | undefined, t: TFunction): { label: string; tone: StatusTone } {
  if (!status || !TONE[status]) {
    return { label: t('classDetail.notTaken'), tone: 'neutral' };
  }
  return { label: t(`common.attendance.${status}`), tone: TONE[status] };
}
