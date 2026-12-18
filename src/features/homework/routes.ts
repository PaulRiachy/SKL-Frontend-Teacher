// #58 Homework review (the class list) and #60 Homework detail are detail screens in two stacks (C33), like #51:
// `classes` (My classes / Class detail → Homework, back = the class) and the `homeworkReview` drawer key, whose
// root is the class picker. A screen finds its own stack from its route name (`<stack>.<screen>`).
export const HOMEWORK_ROUTE = {
  classes: 'classes.homework',
  homeworkReview: 'homeworkReview.class',
} as const;

export const HOMEWORK_DETAIL_ROUTE = {
  classes: 'classes.homeworkDetail',
  homeworkReview: 'homeworkReview.detail',
} as const;

export type HomeworkStack = keyof typeof HOMEWORK_ROUTE;

/** The stack a homework route belongs to ('homeworkReview' for the drawer root and anything unknown). */
export function stackOf(routeName: string): HomeworkStack {
  return routeName.startsWith('classes.') ? 'classes' : 'homeworkReview';
}

export interface ClassHomeworkRouteParams {
  classId: string;
  /** Which of the teacher's courses in the class (class + subject, C43). */
  classCourseId?: string;
  /** Open the "New homework" sheet on arrival (Class detail's "New homework" tile). */
  compose?: boolean;
}

export interface HomeworkDetailRouteParams {
  homeworkId: string;
  classId: string;
  /** Which of the teacher's courses in the class (class + subject, C43). */
  classCourseId?: string;
}
