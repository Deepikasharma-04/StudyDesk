const express = require('express');
const { protect, authorize } = require('../middleware/auth');
const admin = require('../controllers/adminController');

const router = express.Router();

// Every route under /api/admin requires a valid JWT AND admin role
router.use(protect, authorize('admin'));

router.get('/dashboard', admin.getDashboard);

// Complete User Management endpoints (students & admins)
router.route('/users')
  .get(admin.listUsers)
  .post(admin.createUser);

router.route('/users/:id')
  .get(admin.getUser)
  .put(admin.updateUser)
  .delete(admin.deleteUser);

router.patch('/users/:id/status', admin.updateUserStatus);
router.patch('/users/:id/reset-password', admin.resetUserPassword);

// Backward-compatible Student Management endpoints
router.route('/students')
  .get(admin.listStudents)
  .post(admin.createStudent);

router.route('/students/:id')
  .get(admin.getStudent)
  .put(admin.updateStudent)
  .delete(admin.deleteStudent);

router.route('/subjects')
  .get(admin.listSubjects)
  .post(admin.createSubject);

router.route('/subjects/:id')
  .put(admin.updateSubject)
  .delete(admin.deleteSubject);

router.route('/assignments')
  .get(admin.listAssignments)
  .post(admin.createAssignment);

router.route('/assignments/:id')
  .put(admin.updateAssignment)
  .delete(admin.deleteAssignment);

router.get('/assignments/:id/submissions', admin.listAssignmentSubmissions);
router.patch('/submissions/:subId/review', admin.reviewSubmission);

router.route('/announcements')
  .get(admin.listAnnouncements)
  .post(admin.createAnnouncement);

router.route('/announcements/:id')
  .put(admin.updateAnnouncement)
  .delete(admin.deleteAnnouncement);

router.route('/feedback')
  .get(admin.listFeedback);

router.route('/feedback/:id')
  .get(admin.getFeedback)
  .put(admin.updateFeedback)
  .delete(admin.deleteFeedback);

// Quizzes
router.route('/quizzes')
  .get(admin.listQuizzes)
  .post(admin.createQuiz);

router.route('/quizzes/:id')
  .put(admin.updateQuiz)
  .delete(admin.deleteQuiz);

router.get('/quizzes/:id/attempts', admin.getQuizAttempts);

// Attendance
router.get('/attendance', admin.listAttendance);
router.post('/attendance/bulk', admin.bulkMarkAttendance);
router.get('/attendance/report', admin.getAttendanceReport);
router.route('/attendance/:id')
  .put(admin.updateAttendance)
  .delete(admin.deleteAttendance);

// Timetable & Exams
router.route('/timetable')
  .get(admin.listTimetable)
  .post(admin.createTimetableEntry);

router.route('/timetable/:id')
  .put(admin.updateTimetableEntry)
  .delete(admin.deleteTimetableEntry);

router.route('/exams')
  .get(admin.listExams)
  .post(admin.createExam);

router.route('/exams/:id')
  .put(admin.updateExam)
  .delete(admin.deleteExam);

// Performance Reports
router.get('/reports/performance', admin.getPerformanceReports);

// Admin Invitations
router.route('/invitations')
  .get(admin.listAdminInvitations)
  .post(admin.createAdminInvitation);
router.delete('/invitations/:id', admin.revokeAdminInvitation);

module.exports = router;
