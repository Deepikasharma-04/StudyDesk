import { lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import MainLayout from './layouts/MainLayout.jsx';
import AdminLayout from './layouts/AdminLayout.jsx';
import { GuestRoute, ProtectedRoute } from './components/ProtectedRoute.jsx';

const Login = lazy(() => import('./pages/Login.jsx'));
const Register = lazy(() => import('./pages/Register.jsx'));
const ForceChangePassword = lazy(() => import('./pages/ForceChangePassword.jsx'));
const AdminLogin = lazy(() => import('./pages/admin/AdminLogin.jsx'));
const AdminRegister = lazy(() => import('./pages/admin/AdminRegister.jsx'));

const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));
const Subjects = lazy(() => import('./pages/Subjects.jsx'));
const SubjectDetail = lazy(() => import('./pages/SubjectDetail.jsx'));
const Assignments = lazy(() => import('./pages/Assignments.jsx'));
const Tasks = lazy(() => import('./pages/Tasks.jsx'));
const Notes = lazy(() => import('./pages/Notes.jsx'));
const StudentFeedback = lazy(() => import('./pages/StudentFeedback.jsx'));
const CalendarPage = lazy(() => import('./pages/CalendarPage.jsx'));
const FocusTimerPage = lazy(() => import('./pages/FocusTimerPage.jsx'));
const MaterialsPage = lazy(() => import('./pages/MaterialsPage.jsx'));
const QuizzesPage = lazy(() => import('./pages/QuizzesPage.jsx'));
const AttendancePage = lazy(() => import('./pages/AttendancePage.jsx'));
const TimetablePage = lazy(() => import('./pages/TimetablePage.jsx'));
const ExamsPage = lazy(() => import('./pages/ExamsPage.jsx'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage.jsx'));
const AchievementsPage = lazy(() => import('./pages/AchievementsPage.jsx'));
const BookmarksPage = lazy(() => import('./pages/BookmarksPage.jsx'));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage.jsx'));
const ProfilePage = lazy(() => import('./pages/ProfilePage.jsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'));

const AdminDashboard = lazy(() => import('./pages/admin/AdminDashboard.jsx'));
const AdminStudents = lazy(() => import('./pages/admin/AdminStudents.jsx'));
const AdminCreateAccount = lazy(() => import('./pages/admin/AdminCreateAccount.jsx'));
const AdminSubjects = lazy(() => import('./pages/admin/AdminSubjects.jsx'));
const AdminAssignments = lazy(() => import('./pages/admin/AdminAssignments.jsx'));
const AdminQuizzes = lazy(() => import('./pages/admin/AdminQuizzes.jsx'));
const AdminAttendance = lazy(() => import('./pages/admin/AdminAttendance.jsx'));
const AdminTimetable = lazy(() => import('./pages/admin/AdminTimetable.jsx'));
const AdminAnnouncements = lazy(() => import('./pages/admin/AdminAnnouncements.jsx'));
const AdminReports = lazy(() => import('./pages/admin/AdminReports.jsx'));
const AdminFeedback = lazy(() => import('./pages/admin/AdminFeedback.jsx'));

export default function App() {
  return (
    <Suspense fallback={<div className="p-4 text-secondary">Loading…</div>}>
      <Routes>
        <Route path="/login" element={<GuestRoute><Login /></GuestRoute>} />
        <Route path="/register" element={<GuestRoute><Register /></GuestRoute>} />
        <Route path="/admin/login" element={<GuestRoute><AdminLogin /></GuestRoute>} />
        <Route path="/admin/register" element={<GuestRoute><AdminRegister /></GuestRoute>} />
        <Route path="/change-password" element={<ProtectedRoute allowTempPassword><ForceChangePassword /></ProtectedRoute>} />

        <Route path="/admin" element={<ProtectedRoute role="admin"><AdminLayout /></ProtectedRoute>}>
          <Route index element={<AdminDashboard />} />
          <Route path="students" element={<AdminStudents />} />
          <Route path="users" element={<AdminStudents />} />
          <Route path="create-account" element={<AdminCreateAccount />} />
          <Route path="subjects" element={<AdminSubjects />} />
          <Route path="assignments" element={<AdminAssignments />} />
          <Route path="quizzes" element={<AdminQuizzes />} />
          <Route path="attendance" element={<AdminAttendance />} />
          <Route path="timetable" element={<AdminTimetable />} />
          <Route path="announcements" element={<AdminAnnouncements />} />
          <Route path="reports" element={<AdminReports />} />
          <Route path="feedback" element={<AdminFeedback />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<p className="p-4">Page not found.</p>} />
        </Route>

        <Route path="/" element={<ProtectedRoute role="student"><MainLayout /></ProtectedRoute>}>
          <Route index element={<Dashboard />} />
          <Route path="tasks" element={<Tasks />} />
          <Route path="calendar" element={<CalendarPage />} />
          <Route path="focus" element={<FocusTimerPage />} />
          <Route path="notes" element={<Notes />} />
          <Route path="materials" element={<MaterialsPage />} />
          <Route path="subjects" element={<Subjects />} />
          <Route path="subjects/:id" element={<SubjectDetail />} />
          <Route path="quizzes" element={<QuizzesPage />} />
          <Route path="assignments" element={<Assignments />} />
          <Route path="attendance" element={<AttendancePage />} />
          <Route path="timetable" element={<TimetablePage />} />
          <Route path="exams" element={<ExamsPage />} />
          <Route path="analytics" element={<AnalyticsPage />} />
          <Route path="achievements" element={<AchievementsPage />} />
          <Route path="bookmarks" element={<BookmarksPage />} />
          <Route path="notifications" element={<NotificationsPage />} />
          <Route path="feedback" element={<StudentFeedback />} />
          <Route path="profile" element={<ProfilePage />} />
          <Route path="settings" element={<SettingsPage />} />
          <Route path="*" element={<p className="p-4">Page not found.</p>} />
        </Route>
      </Routes>
    </Suspense>
  );
}
