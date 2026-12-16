// App identity (ARCHITECTURE §4). Environment values (API mode, base URL) come from react-native-config (.env.*).
export const APP_ROLE = 'teacher' as const;
export type AppRole = typeof APP_ROLE;

/** Shown in Settings. Keep equal to `versionName` in android/app/build.gradle. */
export const APP_VERSION = '1.0';

export const APP_ID = 'lb.edu.alarz.skl.teacher';
