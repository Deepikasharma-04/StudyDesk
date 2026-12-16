# StudyDesk – Student Learning and Management System

A full-stack MERN Student Learning and Management System built with **React + Vite + Bootstrap**, **Node.js + Express.js**, and **MongoDB (Mongoose)**.

## Key Features

### Student Dashboard
- **Overview:** Personalized welcome, task/assignment/exam/study-hour summary cards, 7-day study activity bar chart, today's schedule, study goal progress, quick shortcuts, announcements, and recent activity.
- **My Tasks:** Full CRUD with priority (`Low`, `Medium`, `High`), due dates, reminders, categories, subject links, search/filter tabs (`All`, `Upcoming`, `Overdue`, `Completed`), and PDF/CSV export.
- **Study Calendar:** Interactive monthly and weekly calendar merging personal study sessions, assignment deadlines, exam dates, and scheduled classes.
- **Focus Timer:** Pomodoro study timer (25m focus, 5m short break, 15m long break) with customizable durations, subject tagging, and MongoDB session persistence.
- **My Notes:** Digital notes with subject organization, tags, pin-to-top, bookmarks, reader modal, search, and `.txt` export.
- **Study Materials Library:** Upload PDF/document files (validated by extension & size) or save external learning links, filter by subject/type, download files, bookmark resources, and delete personal uploads.
- **My Quizzes:** Take timed MCQ quizzes with question navigation, auto-submission on timer expiry, server-side grading, immediate score & answer review (when permitted), quiz history, and PDF/CSV result export.
- **Assignments:** View assigned coursework, filter by status/subject, submit work with file attachments, view submission status (`Pending`, `Submitted`, `Reviewed`, `Late`), marks, and teacher feedback.
- **Attendance Tracker:** Overall percentage donut, present/absent/leave counts, monthly bar chart, subject-wise breakdown, and filterable attendance history.
- **Timetable:** Daily and weekly class schedules with upcoming classes today plus personal study session management.
- **Exams & Revision Plans:** Upcoming exam countdowns, syllabus details, and interactive revision topic checklists with automatic progress tracking.
- **Analytics & Reports:** Study hours, 7-day activity chart, quiz trend chart, completion donuts, subject-wise performance table, printable view, and downloadable PDF/CSV progress reports.
- **Achievements & Goals:** Daily/weekly study goals, streak tracking, achievement badges, and personal milestones.
- **Bookmarks & Notifications:** Unified bookmarks (notes, materials, custom links) and notification center with unread counts and mark-as-read controls.
- **Profile & Settings:** Profile editing, avatar upload, password change, notification preferences, study goal targets, light/dark mode, and secure logout.

### Admin Dashboard
- **Admin Overview:** Student counts (total, active, inactive, suspended), subject/assignment/quiz metrics, submission and attendance breakdown charts, average quiz score, recent registrations, and recent platform activities.
- **Student Management & Create Account:** Dedicated account creation form with duplicate email prevention and strong password validation, search/filter, edit, activate/deactivate/suspend, password reset, delete with confirmation, and individual student performance summaries.
- **Subjects & Courses:** Create/edit/delete subjects, assign students, and manage course materials per subject.
- **Assignments & Grading:** Create/edit/delete assignments with max marks, view student submissions, download submitted files, and record marks and feedback.
- **Quiz Management:** Create/edit/delete MCQ quizzes with custom durations, availability windows, immediate-review toggles, and attempt analytics.
- **Attendance Management:** Bulk mark attendance per subject & date, edit/delete records, generate reports, and identify low-attendance students (`<75%`).
- **Timetable & Exam Scheduling:** Manage weekly class/lab schedules and examination timetables.
- **Announcements & Feedback:** Broadcast announcements (all students or targeted recipients) and review/respond to student feedback.
- **Performance Reports:** Cross-platform student performance summaries with CSV/PDF export and print support.

## Project Structure
```text
client/   React (Vite) frontend
server/   Express + Mongoose API & file upload handlers
docs/     Static GitHub Pages demo
```

## Environment Variables
Copy `server/.env.example` to `server/.env` and `client/.env.example` to `client/.env`:

**`server/.env`**
- `MONGO_URI` – MongoDB connection string
- `CLIENT_URL` – Allowed CORS origin(s), e.g. `http://localhost:5173`
- `PORT` – API port (default `5000`)
- `JWT_SECRET` – Secret key for signing JWT auth tokens
- `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` – Used by `npm run seed` / `npm run create-admin`
- `ADMIN_SETUP_KEY` – Optional one-time key for `POST /api/auth/setup-admin`

**`client/.env`**
- `VITE_API_URL` – Backend base URL (default `http://localhost:5000`)

## Installation & Run Commands

### 1. Backend
```bash
cd server
npm install
npm run seed          # optional: populates sample admin, student, subjects, quizzes, timetable, exams, etc.
npm run create-invite # optional: generates a single-use, expiring Admin Invitation Code for /admin/register
npm run dev           # starts Express API on http://localhost:5000
```
Production start:
```bash
cd server
npm start
```

### Admin Registration & Invitation Codes
New administrator accounts can be created at `/admin/register` using a single-use, expiring invitation code (hashed with SHA-256 in MongoDB):
- **Via CLI:** `cd server && npm run create-invite` (supports optional `--hours=24` and `--email=admin@example.com`).
- **Via Admin Panel:** Signed-in admins can generate, copy, and revoke invitation codes under **Admin → Create Account → Admin Registration Invitations**.

### 2. Frontend
```bash
cd client
npm install
npm run dev        # starts Vite dev server on http://localhost:5173
```
Production build:
```bash
cd client
npm run build
```

## Main API Endpoints
- **Auth:** `/api/auth/register`, `/api/auth/login`, `/api/auth/admin-register`, `/api/auth/admin-login`, `/api/auth/me`, `/api/auth/profile`, `/api/auth/avatar`, `/api/auth/change-password`
- **Student Resources:** `/api/subjects`, `/api/assignments`, `/api/assignments/:id/submit`, `/api/tasks`, `/api/notes`, `/api/calendar`, `/api/focus`, `/api/materials`, `/api/quizzes`, `/api/timetable`, `/api/attendance/my`, `/api/exams`, `/api/notifications`, `/api/analytics/student`, `/api/analytics/goals`, `/api/bookmarks`, `/api/feedback`, `/api/announcements`
- **Admin Endpoints (`/api/admin/*`, admin role required):** `/dashboard`, `/invitations`, `/users`, `/students`, `/subjects`, `/assignments`, `/assignments/:id/submissions`, `/submissions/:subId/review`, `/quizzes`, `/attendance`, `/timetable`, `/exams`, `/announcements`, `/feedback`, `/reports/performance`
