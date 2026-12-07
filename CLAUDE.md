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
_Filled in C29 by following the scaffold recipe in `../SKL-Frontend-Student/CLAUDE.md`._
