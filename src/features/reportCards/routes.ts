// #56 Report-card checklist and #57 Bulletin editor are detail screens in two stacks (C32), like #51/#54:
// `classes` (My classes / Class detail → checklist, back = the class) and the `reportCards` drawer key, whose root is
// the class picker. A screen finds its own stack from its route name (`<stack>.<screen>`).
export const REPORT_CARDS_ROUTE = {
  classes: 'classes.reportCards',
  reportCards: 'reportCards.class',
} as const;

export const BULLETIN_ROUTE = {
  classes: 'classes.bulletin',
  reportCards: 'reportCards.bulletin',
} as const;

export type ReportCardsStack = keyof typeof REPORT_CARDS_ROUTE;

/** The stack a report-card route belongs to ('reportCards' for the drawer root and anything unknown). */
export function stackOf(routeName: string): ReportCardsStack {
  return routeName.startsWith('classes.') ? 'classes' : 'reportCards';
}

export interface ReportCardsRouteParams {
  classId: string;
  /** Which of the teacher's courses in the class (class + subject, C43). */
  classCourseId?: string;
}

export interface BulletinRouteParams {
  reportCardId: string;
  classId: string;
  /** Which of the teacher's courses in the class (class + subject, C43). */
  classCourseId?: string;
}
