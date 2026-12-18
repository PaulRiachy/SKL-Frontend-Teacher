// #62 Class agenda is a detail screen in two stacks (C34), like #58: `classes` (Class detail → Agenda, back = the
// class) and the `agenda` drawer key, whose root is the class picker. #65 Lesson log is the root of its own
// `lessonLog` key (all the teacher's classes; `{ classId }` filters it). A screen finds its stack from its route name.
export const AGENDA_ROUTE = {
  classes: 'classes.agenda',
  agenda: 'agenda.class',
} as const;

export type AgendaStack = keyof typeof AGENDA_ROUTE;

/** The stack an agenda route belongs to ('agenda' for the drawer root and anything unknown). */
export function agendaStackOf(routeName: string): AgendaStack {
  return routeName.startsWith('classes.') ? 'classes' : 'agenda';
}

export interface ClassAgendaRouteParams {
  classId: string;
  /** Which of the teacher's courses in the class (class + subject, C43). */
  classCourseId?: string;
  /** A school date to open on (YYYY-MM-DD). */
  date?: string;
  /** Open the "Add entry" sheet on arrival. */
  compose?: boolean;
}

export interface LessonLogRouteParams {
  /** Show one class only. */
  classId?: string;
  /** Which of the teacher's courses in the class (class + subject, C43). */
  classCourseId?: string;
}
