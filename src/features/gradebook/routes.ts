// #51 Gradebook and #54 Assessment detail are detail screens in two stacks (C31), like #50 Roll call:
// `classes` (My classes / Class detail → Gradebook, back = the class) and the `gradebook` drawer key, whose root
// is the class picker. A screen finds its own stack from its route name (`<stack>.<screen>`).
export const GRADEBOOK_ROUTE = {
  classes: 'classes.gradebook',
  gradebook: 'gradebook.class',
} as const;

export const ASSESSMENT_ROUTE = {
  classes: 'classes.assessment',
  gradebook: 'gradebook.assessment',
} as const;

export type GradebookStack = keyof typeof GRADEBOOK_ROUTE;

/** The stack a gradebook route belongs to ('gradebook' for the drawer root and anything unknown). */
export function stackOf(routeName: string): GradebookStack {
  return routeName.startsWith('classes.') ? 'classes' : 'gradebook';
}

export interface GradebookRouteParams {
  classId: string;
  /** Which of the teacher's courses in the class (class + subject, C43). */
  classCourseId?: string;
  /** Default: the active term. */
  termId?: string;
}

export interface AssessmentRouteParams {
  assessmentId: string;
  classId: string;
  /** Which of the teacher's courses in the class (class + subject, C43). */
  classCourseId?: string;
}
