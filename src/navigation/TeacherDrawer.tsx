// Teacher drawer (ARCHITECTURE §4, §7): CMS drawer keys → screens. Routes stay here in code; labels, groups,
// order and badges come from GET /cms/config and GET /badges. A key the CMS sends that is not listed here is hidden.
// Keys without a screen yet are placeholders until their card lands (C30–C38).
// The prototype's "Inbox & announcements" is split into Messages and School news, and Notifications is its own key.
// `attendance` (C30) is not in the CMS sidebar: Home's tile and the class actions open it. #50 Roll call is a
// detail of both the `attendance` and `classes` stacks (back returns to where it was opened).
// #49 Class detail sits in the classes stack; #33 Profile is the Settings identity card for teachers (spec #33).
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
  SettingsScreen,
  TeacherHomeScreen,
  TimetableScreen,
  createPlaceholderScreen,
  createRoleDrawer,
  viewerRouteFor,
  type RoleDrawerScreen,
} from '@skl/shared/index';
import { ROLL_CALL_ROUTE } from '../features/attendance/routes';
import { RollCallScreen } from '../features/attendance/screens/RollCallScreen';
import { TodayClassesScreen } from '../features/attendance/screens/TodayClassesScreen';
import { ClassDetailScreen } from '../features/classes/screens/ClassDetailScreen';
import { MyClassesScreen } from '../features/classes/screens/MyClassesScreen';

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
  classes: { root: MyClassesScreen, details: { [CLASS_DETAIL_ROUTE]: ClassDetailScreen, [ROLL_CALL_ROUTE.classes]: RollCallScreen } },
  attendance: { root: TodayClassesScreen, details: { [ROLL_CALL_ROUTE.attendance]: RollCallScreen } },
  timetable: TimetableScreen,
  calendar: CalendarScreen,
  notifications: NotificationsScreen,
  messages: { root: MessagesScreen, details: { [CHAT_ROUTE]: ChatScreen } },
  news: { root: SchoolNewsScreen, details: { [viewerRouteFor('news')]: MaterialViewerScreen } },
  settings: SettingsScreen,
  help: HelpScreen,
};

const screens = Object.fromEntries(
  TEACHER_DRAWER_KEYS.map(key => [key, BUILT[key] ?? createPlaceholderScreen(key)]),
) as Record<TeacherDrawerKey, RoleDrawerScreen>;

export const TeacherDrawer = createRoleDrawer<TeacherDrawerKey>({ screens, initialRouteName: 'home' });
