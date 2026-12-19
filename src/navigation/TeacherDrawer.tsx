// Teacher drawer (ARCHITECTURE §4, §7): CMS drawer keys → screens. Routes stay here in code; labels, groups,
// order and badges come from GET /cms/config and GET /badges. A key the CMS sends that is not listed here is hidden.
// Keys without a screen yet are placeholders until their card lands (C30–C38).
// The prototype's "Inbox & announcements" is split into Messages and School news, and Notifications is its own key.
// `attendance` (C30) is not in the CMS sidebar: Home's tile and the class actions open it. #50 Roll call is a
// detail of both the `attendance` and `classes` stacks (back returns to where it was opened).
// #49 Class detail sits in the classes stack; #51 Gradebook and #54 Assessment detail sit in the classes and
// gradebook stacks (C31: the gradebook root is the class picker); #58 Homework review and #60 Homework detail sit in
// the classes and homeworkReview stacks (C33), #62 Class agenda sits in the classes and agenda stacks (C34: the agenda
// root is the class picker; #65 Lesson log is the root of `lessonLog`), with the Material viewer for hand-in files; #33 Profile is the Settings identity card for teachers (spec #33).
// C37: `examTimetable` is #19 + #72 (two tabs), `exams` is #75 with #77 Exam detail and #78 Grading as details, `reports` is #79.
import {
  CHAT_ROUTE,
  CLASS_DETAIL_ROUTE,
  CalendarScreen,
  ChatScreen,
  HelpScreen,
  MaterialViewerScreen,
  MessagesScreen,
  NotificationsScreen,
  SchoolNewsScreen,
  AnnouncementDetailScreen,
  NEWS_DETAIL_ROUTE,
  SettingsScreen,
  TeacherHomeScreen,
  TimetableScreen,
  createPlaceholderScreen,
  createRoleDrawer,
  viewerRouteFor,
  type RoleDrawerScreen,
} from '@skl/shared/index';
import { AGENDA_ROUTE } from '../features/agenda/routes';
import { EXAM_DETAIL_ROUTE, EXAM_GRADING_ROUTE } from '../features/exams/routes';
import { ExamDetailScreen } from '../features/exams/screens/ExamDetailScreen';
import { ExamGradingScreen } from '../features/exams/screens/ExamGradingScreen';
import { ExamTimetableTeacherScreen } from '../features/exams/screens/ExamTimetableScreen';
import { ExamsScreen } from '../features/exams/screens/ExamsScreen';
import { ReportsScreen } from '../features/reports/screens/ReportsScreen';
import { AgendaPickerScreen } from '../features/agenda/screens/AgendaPickerScreen';
import { ClassAgendaScreen } from '../features/agenda/screens/ClassAgendaScreen';
import { LessonLogScreen } from '../features/agenda/screens/LessonLogScreen';
import {
  HOMEWORK_DETAIL_ROUTE,
  HOMEWORK_ROUTE,
} from '../features/homework/routes';
import { MATERIALS_ROUTE } from '../features/materials/routes';
import { ClassMaterialsScreen } from '../features/materials/screens/ClassMaterialsScreen';
import { TeacherConductScreen } from '../features/conduct/screens/TeacherConductScreen';
import { MaterialsPickerScreen } from '../features/materials/screens/MaterialsPickerScreen';
import { ClassHomeworkScreen } from '../features/homework/screens/ClassHomeworkScreen';
import { HomeworkDetailScreen } from '../features/homework/screens/HomeworkDetailScreen';
import { HomeworkPickerScreen } from '../features/homework/screens/HomeworkPickerScreen';
import { ROLL_CALL_ROUTE } from '../features/attendance/routes';
import { RollCallScreen } from '../features/attendance/screens/RollCallScreen';
import { TodayClassesScreen } from '../features/attendance/screens/TodayClassesScreen';
import { ClassDetailScreen } from '../features/classes/screens/ClassDetailScreen';
import {
  ASSESSMENT_ROUTE,
  GRADEBOOK_ROUTE,
} from '../features/gradebook/routes';
import { AssessmentDetailScreen } from '../features/gradebook/screens/AssessmentDetailScreen';
import { ClassGradebookScreen } from '../features/gradebook/screens/ClassGradebookScreen';
import { GradebookPickerScreen } from '../features/gradebook/screens/GradebookPickerScreen';
import { MyClassesScreen } from '../features/classes/screens/MyClassesScreen';
import {
  BULLETIN_ROUTE,
  REPORT_CARDS_ROUTE,
} from '../features/reportCards/routes';
import { BulletinEditorScreen } from '../features/reportCards/screens/BulletinEditorScreen';
import { ClassReportCardsScreen } from '../features/reportCards/screens/ClassReportCardsScreen';
import { ReportCardsPickerScreen } from '../features/reportCards/screens/ReportCardsPickerScreen';

export const TEACHER_DRAWER_KEYS = [
  'home',
  // Teaching
  'classes',
  'attendance',
  'gradebook',
  'reportCards',
  'homeworkReview',
  'agenda',
  'lessonLog',
  'conduct',
  'examTimetable',
  'exams',
  'timetable',
  'materials',
  'reports',
  // Communication
  'messages',
  'news',
  'notifications',
  // School life
  'calendar',
  // Account
  'settings',
  'help',
] as const;

export type TeacherDrawerKey = (typeof TEACHER_DRAWER_KEYS)[number];

const BUILT: Partial<Record<TeacherDrawerKey, RoleDrawerScreen>> = {
  home: TeacherHomeScreen,
  classes: {
    root: MyClassesScreen,
    details: {
      [CLASS_DETAIL_ROUTE]: ClassDetailScreen,
      [ROLL_CALL_ROUTE.classes]: RollCallScreen,
      [GRADEBOOK_ROUTE.classes]: ClassGradebookScreen,
      [ASSESSMENT_ROUTE.classes]: AssessmentDetailScreen,
      [REPORT_CARDS_ROUTE.classes]: ClassReportCardsScreen,
      [BULLETIN_ROUTE.classes]: BulletinEditorScreen,
      [HOMEWORK_ROUTE.classes]: ClassHomeworkScreen,
      [HOMEWORK_DETAIL_ROUTE.classes]: HomeworkDetailScreen,
      [AGENDA_ROUTE.classes]: ClassAgendaScreen,
      [MATERIALS_ROUTE.classes]: ClassMaterialsScreen,
      [viewerRouteFor('classes')]: MaterialViewerScreen,
    },
  },
  attendance: {
    root: TodayClassesScreen,
    details: { [ROLL_CALL_ROUTE.attendance]: RollCallScreen },
  },
  gradebook: {
    root: GradebookPickerScreen,
    details: {
      [GRADEBOOK_ROUTE.gradebook]: ClassGradebookScreen,
      [ASSESSMENT_ROUTE.gradebook]: AssessmentDetailScreen,
    },
  },
  reportCards: {
    root: ReportCardsPickerScreen,
    details: {
      [REPORT_CARDS_ROUTE.reportCards]: ClassReportCardsScreen,
      [BULLETIN_ROUTE.reportCards]: BulletinEditorScreen,
    },
  },
  homeworkReview: {
    root: HomeworkPickerScreen,
    details: {
      [HOMEWORK_ROUTE.homeworkReview]: ClassHomeworkScreen,
      [HOMEWORK_DETAIL_ROUTE.homeworkReview]: HomeworkDetailScreen,
      [viewerRouteFor('homeworkReview')]: MaterialViewerScreen,
    },
  },
  agenda: {
    root: AgendaPickerScreen,
    details: { [AGENDA_ROUTE.agenda]: ClassAgendaScreen },
  },
  materials: {
    root: MaterialsPickerScreen,
    details: {
      [MATERIALS_ROUTE.materials]: ClassMaterialsScreen,
      [viewerRouteFor('materials')]: MaterialViewerScreen,
    },
  },
  examTimetable: ExamTimetableTeacherScreen,
  exams: {
    root: ExamsScreen,
    details: {
      [EXAM_DETAIL_ROUTE.exams]: ExamDetailScreen,
      [EXAM_GRADING_ROUTE.exams]: ExamGradingScreen,
    },
  },
  reports: ReportsScreen,
  lessonLog: LessonLogScreen,
  conduct: TeacherConductScreen,
  timetable: TimetableScreen,
  calendar: CalendarScreen,
  notifications: NotificationsScreen,
  messages: { root: MessagesScreen, details: { [CHAT_ROUTE]: ChatScreen } },
  news: {
    root: SchoolNewsScreen,
    details: { [viewerRouteFor('news')]: MaterialViewerScreen, [NEWS_DETAIL_ROUTE]: AnnouncementDetailScreen },
  },
  settings: SettingsScreen,
  help: HelpScreen,
};

const screens = Object.fromEntries(
  TEACHER_DRAWER_KEYS.map(key => [
    key,
    BUILT[key] ?? createPlaceholderScreen(key),
  ]),
) as Record<TeacherDrawerKey, RoleDrawerScreen>;

export const TeacherDrawer = createRoleDrawer<TeacherDrawerKey>({
  screens,
  initialRouteName: 'home',
});
