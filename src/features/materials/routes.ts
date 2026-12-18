// #27 Class materials is a detail screen in two stacks (C35), like #58: `classes` (My classes / Class detail →
// Materials, back = the class) and the `materials` drawer key, whose root is the class picker. A screen finds its
// own stack from its route name (`<stack>.<screen>`). The Material viewer (#28) is `<stack>.viewer`.
export const MATERIALS_ROUTE = {
  classes: 'classes.materials',
  materials: 'materials.class',
} as const;

export type MaterialsStack = keyof typeof MATERIALS_ROUTE;

/** The stack a materials route belongs to ('materials' for the drawer root and anything unknown). */
export function stackOf(routeName: string): MaterialsStack {
  return routeName.startsWith('classes.') ? 'classes' : 'materials';
}

export interface ClassMaterialsRouteParams {
  classId: string;
  /** Which of the teacher's courses in the class (class + subject, C43). */
  classCourseId?: string;
  /** Open the "Post to class" sheet on arrival (a "Post a material" shortcut). */
  compose?: boolean;
}
