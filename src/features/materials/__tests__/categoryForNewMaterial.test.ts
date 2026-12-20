import { categoryForNewMaterial } from '../classMaterial';

describe('categoryForNewMaterial (C50)', () => {
  it('gives a revision post the study-resource category the backend needs', () => {
    expect(categoryForNewMaterial('revision')).toEqual({ category: 'studyResource' });
  });

  it('adds nothing for lesson and textbook posts', () => {
    expect(categoryForNewMaterial('lesson')).toEqual({});
    expect(categoryForNewMaterial('textbook')).toEqual({});
  });
});
