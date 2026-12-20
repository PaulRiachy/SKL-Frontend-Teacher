import { resolveExamClassId } from '../examClass';

const classes = [
  { classId: 'c-eb6', classCourseId: 'cc-1' },
  { classId: 'c-eb9', classCourseId: 'cc-2' },
];

describe('resolveExamClassId (C50)', () => {
  it('uses the classId the mock sends', () => {
    expect(resolveExamClassId({ classId: 'c-eb9' }, classes)).toBe('c-eb9');
  });

  it('finds the class through the classCourseId the live backend sends', () => {
    expect(resolveExamClassId({ classCourseId: 'cc-1' }, classes)).toBe('c-eb6');
  });

  it('answers undefined until the class list is there, or for an unknown course', () => {
    expect(resolveExamClassId({ classCourseId: 'cc-1' }, undefined)).toBeUndefined();
    expect(resolveExamClassId({ classCourseId: 'cc-9' }, classes)).toBeUndefined();
    expect(resolveExamClassId(undefined, classes)).toBeUndefined();
  });
});
