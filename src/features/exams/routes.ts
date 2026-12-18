// #77 Exam detail and #78 Grading are detail screens of the `exams` drawer key (C37). The exam timetable (#19, #72)
// and Reports (#79) are single screens. Opened from #75 with `{ examId }`; back returns to the list.
export const EXAM_DETAIL_ROUTE = { exams: 'exams.detail' } as const;
export const EXAM_GRADING_ROUTE = { exams: 'exams.grading' } as const;

export interface ExamRouteParams {
  examId: string;
}
