// #50 Roll call is a detail screen in two stacks (C30): `classes` (from #49 Class detail, back = the class) and
// the hidden `attendance` drawer key (Home's Attendance tile → today's classes → roll call).
export const ROLL_CALL_ROUTE = {
  classes: 'classes.rollCall',
  attendance: 'attendance.rollCall',
} as const;

export interface RollCallRouteParams {
  classId: string;
  /** Which of the teacher's courses in the class (class + subject, C43). */
  classCourseId?: string;
  /** 'YYYY-MM-DD', default today (Beirut). */
  date?: string;
  /** Bell number; default the class's lesson that started last today (else its first). */
  period?: number;
  /** Lesson start 'HH:mm' (today's classes list): picks that lesson when no period is given. */
  time?: string;
}
