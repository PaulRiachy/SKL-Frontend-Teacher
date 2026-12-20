// The live exam detail sends `classId` since C56 (before, only `classCourseId`, C50); the fallback stays for old servers.
import type { TeacherClassRow } from '@skl/shared/api/types/teacherClasses';
import { useTeacherClasses } from '@skl/shared/features/teacherClasses/api';

interface ExamClassRef {
  classId?: string;
  classCourseId?: string;
}

export function resolveExamClassId(exam: ExamClassRef | undefined, classes: Pick<TeacherClassRow, 'classId' | 'classCourseId'>[] | undefined): string | undefined {
  if (!exam) {
    return undefined;
  }
  return exam.classId ?? classes?.find(c => c.classCourseId === exam.classCourseId)?.classId;
}

export function useExamClassId(exam: ExamClassRef | undefined): string | undefined {
  const classes = useTeacherClasses('all');
  return resolveExamClassId(exam, classes.data?.classes);
}
