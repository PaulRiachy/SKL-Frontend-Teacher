# SKL-Frontend-Teacher — Claude instructions

**Role:** `teacher` (plus homeroom capability) · **Accent:** #5B4BDB (indigo) · **App id:** `lb.edu.alarz.skl.teacher` · **Display name:** Al-Arz Teacher
**Demo user (mock):** Ms. Dana Khoury, Maths, homeroom teacher of EB9 B.
**Prototype:** `../al-arz-school/teacher-app.html`. Built in Phase 5 (cards C29–C38), after Parent.

## Rules
- **Shared code:** edit in `../SKL-Frontend-Shared`, **never** in `./shared` (pinned submodule; link mode resolves the sibling).
- Teacher-only features live here: classes, roll call, gradebook and assessments, report-card checklist and bulletin,
  homework review, class agenda, lesson log, materials admin, conduct admin, announcements, invigilation, exams,
  reports and support. Shared screens (timetable, calendar, messages, news, profile, settings, help) come from shared.
- Homeroom-only actions (agenda signatures and reminders, homeroom bulletin fields) depend on `isHomeroom` from the API.
  Never infer it on the phone.
- The teacher inbox is split into **Messages** and **School news**. Notifications is included.
- Login accepts only users with the `teacher` role (ADR-001).
- Planning docs: `../SKL-Frontend-Shared/docs/`.

## Commands
PowerShell: use `npm.cmd`. Always start Metro yourself first (the run scripts pass `--no-packager`, see the Student Scaffold recipe).
| What | Command |
|---|---|
| Metro (terminal 1) | `npm.cmd start` · after a metro/babel/alias change: `npm.cmd run start:reset` |
| Build + run, mock env (terminal 2) | `npm.cmd run android:mock -- --device emulator-5554` (or `--device RRCWA00ENVP` for the phone) |
| Build + run, hybrid env | `npm.cmd run android:hybrid -- --device <serial>` (phone: `adb reverse tcp:5000 tcp:5000`) |
| Phone needs Metro | `adb -s <serial> reverse tcp:8081 tcp:8081` |
| Type-check (app + shared) | `npm.cmd run typecheck` |
| Lint (app + shared src) | `npm.cmd run lint` · fix: `npm.cmd run lint -- --fix` |
| Unit tests (app + shared) | `npm.cmd test` |
| Shared peers installed? | `npm.cmd run check:peers` |
| Postman collection + environments (→ shared `postman/`) | `npm.cmd run postman:export` |
| Bump the shared submodule | `npm.cmd run shared:sync` (shared must be committed and pushed) |
| Detox: build (emulator, mock env) | `npm.cmd run e2e:build` (x86_64 only; after a native change or a new native lib) |
| Detox: run the flows (emulator) | `npm.cmd start` first (debug loads JS from Metro), then `npm.cmd run e2e:android`. Detox boots `SKL_Pixel7_API36` if it isn't running. One file: `npm.cmd run e2e:android -- e2e/auth.e2e.ts` |
| Detox: one running emulator, never boots another (C28) | `npm.cmd run e2e:build`, `node scripts/detox-stage-apks.js`, then `$env:DETOX_EMU='emulator-5554'; npx.cmd detox test -c android.emu.running <files>`. Run file by file |
| Detox: phone | `npm.cmd run e2e:build:phone` (also copies the APKs to `%TEMP%\skl-detox\`, Detox can't install from a path with spaces) then `npm.cmd run e2e:phone` (`$env:DETOX_ADB_NAME='<serial>'` for another phone). Keep the phone unlocked |
| Demo APK (release, mock data, no Metro) | `npm.cmd run apk:mock` → `android/app/build/outputs/apk/release/app-release.apk`, then `adb -s <serial> install -r <apk>` (replaces the debug build) |
| Storybook mode (terminal 1) | `npm.cmd run storybook` (Metro with `STORYBOOK_ENABLED=true`; stop your normal Metro first, or add `-- --port 8082` and on the emulator set dev menu → Change Bundle Location → `10.0.2.2:8082`) |
| Storybook on the device (terminal 2) | `npm.cmd run android:mock -- --device <serial>` or just reload the installed app. Back to the app: stop it and run `npm.cmd start` (no cache reset needed) |
| Regenerate the stories list | `npm.cmd run storybook:generate` (Metro does it in Storybook mode; `pretypecheck` too) |

`prestart`, `prestorybook`, `pretypecheck`, `prelint`, `pretest` and `postinstall` run `scripts/link-shared.js` (see the Student recipe, step 6).
Test harness details (C09, ADR-014): render tests use `renderWithProviders` from `@skl/shared/test-utils/renderWithProviders`
(RNTL v14: always `await`); Detox flows import `{ by, device, element, expect }` from `detox` and use `e2e/helpers.ts`;
launch args `mockScenario`, `resetDb`, `language` are applied in `index.js` before `initI18n`.

## Scaffold facts (C29, ADR-037)
- A copy of the Parent app's tracked files, renamed: package `lb.edu.alarz.skl.teacher`, registered component `SklTeacher`,
  deep links `skl-teacher://`, display name "Al-Arz Teacher". Same `package-lock.json` (`npm.cmd ci`), so the same versions.
- The `../SKL-Frontend-Shared/node_modules` junction points at the app that ran a script last. Don't run checks in two apps at the same time.
- `src/navigation/TeacherDrawer.tsx` maps the drawer keys; keys without their card yet are placeholders.
  Teacher-only screens live in `src/features/<module>` (C29: `classes` = #48 My classes + #49 Class detail, route `classes.detail`).
- Teacher phase testing (CONVENTIONS): run only the card's Jest files and Detox spec(s); full Detox once at the end of the phase.
