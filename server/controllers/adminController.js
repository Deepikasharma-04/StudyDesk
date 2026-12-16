const User = require('../models/User');
const AdminInvitation = require('../models/AdminInvitation');
const Subject = require('../models/Subject');
const Assignment = require('../models/Assignment');
const AssignmentSubmission = require('../models/AssignmentSubmission');
const Task = require('../models/Task');
const Note = require('../models/Note');
const Announcement = require('../models/Announcement');
const Feedback = require('../models/Feedback');
const Quiz = require('../models/Quiz');
const QuizAttempt = require('../models/QuizAttempt');
const Attendance = require('../models/Attendance');
const TimetableEntry = require('../models/TimetableEntry');
const Exam = require('../models/Exam');
const StudySession = require('../models/StudySession');
const CalendarEvent = require('../models/CalendarEvent');
const RevisionPlan = require('../models/RevisionPlan');
const Notification = require('../models/Notification');
const StudyGoal = require('../models/StudyGoal');
const Bookmark = require('../models/Bookmark');
const { isValidEmail, validatePasswordStrength } = require('../utils/validation');
const { notifyUsers, notifyStudents } = require('../utils/notifications');

const ALLOWED_ROLES = ['student', 'admin'];
const ALLOWED_STATUSES = ['active', 'inactive', 'suspended'];

async function guardAdminSafety(targetUser, { nextRole, nextIsActive, nextStatus, currentUserId, isDelete = false }) {
  const isSelf = String(targetUser._id) === String(currentUserId);
  const effectiveActive = nextStatus !== undefined ? nextStatus === 'active' : nextIsActive;
  if (isSelf && (isDelete || effectiveActive === false || (nextRole && nextRole !== 'admin'))) {
    return 'You cannot delete, deactivate, suspend, or demote your own active admin account.';
  }

  const removingActiveAdmin = targetUser.role === 'admin' && targetUser.isActive && (
    isDelete || effectiveActive === false || (nextRole && nextRole !== 'admin')
  );
  if (removingActiveAdmin) {
    const otherActiveAdmins = await User.countDocuments({
      role: 'admin',
      isActive: true,
      _id: { $ne: targetUser._id },
    });
    if (otherActiveAdmins === 0) {
      return 'Cannot delete, deactivate, suspend, or demote the last active administrator.';
    }
  }
  return null;
}

function normalizeDateUTC(dateStr) {
  const d = new Date(dateStr);
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
}

// A. Admin Overview
exports.getDashboard = async (req, res, next) => {
  try {
    const [
      totalStudents,
      activeStudents,
      suspendedStudents,
      totalSubjects,
      totalAssignments,
      totalQuizzes,
      pendingFeedback,
      submissions,
      quizAttempts,
      attendanceRecords,
      recentRegistrations,
      recentAssignments,
      recentFeedback,
      recentSubjects,
      recentSubmissions,
    ] = await Promise.all([
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'student', isActive: true }),
      User.countDocuments({ role: 'student', status: 'suspended' }),
      Subject.countDocuments(),
      Assignment.countDocuments(),
      Quiz.countDocuments(),
      Feedback.countDocuments({ status: 'Pending' }),
      AssignmentSubmission.find().select('status marks submittedAt'),
      QuizAttempt.find().select('percentage submittedAt'),
      Attendance.find().select('status'),
      User.find({ role: 'student' }).select('name email status isActive department semester createdAt').sort('-createdAt').limit(5),
      Assignment.find().populate('subject', 'name code').select('title subject createdAt').sort('-createdAt').limit(4),
      Feedback.find().populate('student', 'name').select('subject student status createdAt').sort('-createdAt').limit(4),
      Subject.find().select('name code updatedAt').sort('-updatedAt').limit(4),
      AssignmentSubmission.find().populate('student', 'name').populate('assignment', 'title').sort('-submittedAt').limit(4),
    ]);

    const inactiveStudents = Math.max(totalStudents - activeStudents - suspendedStudents, 0);
    const submissionStats = {
      total: submissions.length,
      submitted: submissions.filter((s) => s.status === 'Submitted').length,
      reviewed: submissions.filter((s) => s.status === 'Reviewed').length,
      late: submissions.filter((s) => s.status === 'Late').length,
    };

    const avgQuizScore = quizAttempts.length
      ? Math.round(quizAttempts.reduce((sum, a) => sum + (a.percentage || 0), 0) / quizAttempts.length)
      : 0;

    const attPresent = attendanceRecords.filter((a) => a.status === 'Present').length;
    const attAbsent = attendanceRecords.filter((a) => a.status === 'Absent').length;
    const attLeave = attendanceRecords.filter((a) => a.status === 'Leave').length;
    const attendanceStats = {
      total: attendanceRecords.length,
      present: attPresent,
      absent: attAbsent,
      leave: attLeave,
      rate: attendanceRecords.length ? Math.round((attPresent / attendanceRecords.length) * 100) : 0,
    };

    const activities = [
      ...recentRegistrations.map((s) => ({
        id: `student-${s._id}`,
        type: 'student',
        title: 'Student registered',
        detail: `${s.name} (${s.email})`,
        timestamp: s.createdAt,
      })),
      ...recentAssignments.map((a) => ({
        id: `assignment-${a._id}`,
        type: 'assignment',
        title: 'Assignment created',
        detail: a.subject ? `${a.title} · ${a.subject.name}` : a.title,
        timestamp: a.createdAt,
      })),
      ...recentSubmissions.map((sub) => ({
        id: `submission-${sub._id}`,
        type: 'submission',
        title: `Assignment ${sub.status.toLowerCase()}`,
        detail: `${sub.student?.name || 'Student'} — ${sub.assignment?.title || 'Assignment'}`,
        timestamp: sub.submittedAt,
      })),
      ...recentFeedback.map((f) => ({
        id: `feedback-${f._id}`,
        type: 'feedback',
        title: 'Feedback received',
        detail: `${f.subject}${f.student ? ` — ${f.student.name}` : ''}`,
        timestamp: f.createdAt,
      })),
      ...recentSubjects.map((sub) => ({
        id: `subject-${sub._id}`,
        type: 'subject',
        title: 'Subject updated',
        detail: `${sub.name} (${sub.code})`,
        timestamp: sub.updatedAt,
      })),
    ]
      .sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp))
      .slice(0, 12);

    res.json({
      stats: {
        totalStudents,
        activeStudents,
        inactiveStudents,
        suspendedStudents,
        totalSubjects,
        totalAssignments,
        totalQuizzes,
        pendingFeedback,
        avgQuizScore,
        totalQuizAttempts: quizAttempts.length,
      },
      submissionStats,
      attendanceStats,
      recentRegistrations,
      recentActivities: activities,
    });
  } catch (err) {
    next(err);
  }
};

// B. User & Student Management
exports.listUsers = async (req, res, next) => {
  try {
    const { search = '', status = '', role = '' } = req.query;
    const query = {};
    if (role && ALLOWED_ROLES.includes(role)) {
      query.role = role;
    }
    if (search.trim()) {
      const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      query.$or = [{ name: rx }, { email: rx }, { department: rx }];
    }
    if (status === 'active') query.isActive = true;
    if (status === 'inactive') {
      query.isActive = false;
      query.status = { $ne: 'suspended' };
    }
    if (status === 'suspended') query.status = 'suspended';

    const users = await User.find(query).select('-password').sort('-createdAt');
    res.json(users);
  } catch (err) {
    next(err);
  }
};

exports.listStudents = async (req, res, next) => {
  req.query.role = req.query.role || 'student';
  return exports.listUsers(req, res, next);
};

exports.getUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const [taskCount, completedTasks, noteCount, feedbacks, submissions, quizAttempts, attendance, focusSessions] = await Promise.all([
      Task.countDocuments({ user: user._id }),
      Task.countDocuments({ user: user._id, completed: true }),
      Note.countDocuments({ user: user._id }),
      Feedback.find({ student: user._id }).sort('-createdAt'),
      AssignmentSubmission.find({ student: user._id }).populate('assignment', 'title dueDate maxMarks').sort('-submittedAt'),
      QuizAttempt.find({ student: user._id }).populate('quiz', 'title totalMarks').sort('-submittedAt'),
      Attendance.find({ student: user._id }),
      StudySession.find({ user: user._id, type: 'focus' }),
    ]);

    const avgQuizPct = quizAttempts.length
      ? Math.round(quizAttempts.reduce((s, a) => s + (a.percentage || 0), 0) / quizAttempts.length)
      : 0;
    const presentCount = attendance.filter((a) => a.status === 'Present').length;
    const attendancePct = attendance.length ? Math.round((presentCount / attendance.length) * 100) : 0;
    const focusMinutes = focusSessions.reduce((s, f) => s + (f.durationMinutes || 0), 0);

    res.json({
      user,
      student: user,
      summary: {
        taskCount,
        completedTasks,
        noteCount,
        feedbackCount: feedbacks.length,
        submissionCount: submissions.length,
        quizAttemptCount: quizAttempts.length,
        avgQuizPct,
        attendancePct,
        attendanceTotal: attendance.length,
        focusMinutes,
      },
      feedbacks,
      submissions,
      quizAttempts,
    });
  } catch (err) {
    next(err);
  }
};

exports.getStudent = exports.getUser;

exports.createUser = async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      confirmPassword,
      role = 'student',
      isActive = true,
      status,
      mustChangePassword = false,
      phone = '',
      department = '',
      semester = '',
    } = req.body;
    if (!name?.trim() || !email?.trim() || !password) {
      return res.status(400).json({ message: 'Name, email, and password are required.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    const pwErr = validatePasswordStrength(password);
    if (pwErr) {
      return res.status(400).json({ message: pwErr });
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }
    if (!ALLOWED_ROLES.includes(role)) {
      return res.status(400).json({ message: 'Invalid role selected.' });
    }

    const resolvedStatus = ALLOWED_STATUSES.includes(status)
      ? status
      : (isActive ? 'active' : 'inactive');

    const normalizedEmail = email.trim().toLowerCase();
    const exists = await User.findOne({ email: normalizedEmail });
    if (exists) {
      return res.status(400).json({ message: 'An account with this email already exists.' });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role,
      status: resolvedStatus,
      isActive: resolvedStatus === 'active',
      mustChangePassword: Boolean(mustChangePassword),
      phone: String(phone).trim(),
      department: String(department).trim(),
      semester: String(semester).trim(),
    });

    await notifyUsers({
      userIds: [user._id],
      type: 'account',
      title: 'Welcome to StudyDesk',
      message: 'Your account has been created by an administrator.',
      link: '/profile',
    });

    res.status(201).json(user.toSafeJSON());
  } catch (err) {
    next(err);
  }
};

exports.createStudent = async (req, res, next) => {
  req.body.role = 'student';
  return exports.createUser(req, res, next);
};

exports.updateUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const { name, email, role, isActive, status, password, phone, department, semester } = req.body;
    if (role !== undefined && !ALLOWED_ROLES.includes(role)) {
      return res.status(400).json({ message: 'Invalid role selected.' });
    }
    if (status !== undefined && !ALLOWED_STATUSES.includes(status)) {
      return res.status(400).json({ message: 'Invalid status selected.' });
    }

    const safetyErr = await guardAdminSafety(user, {
      nextRole: role,
      nextIsActive: isActive,
      nextStatus: status,
      currentUserId: req.user._id,
    });
    if (safetyErr) return res.status(400).json({ message: safetyErr });

    if (name !== undefined) {
      if (!name.trim()) return res.status(400).json({ message: 'Name cannot be empty.' });
      user.name = name.trim();
    }
    if (email !== undefined) {
      if (!isValidEmail(email)) return res.status(400).json({ message: 'Please enter a valid email address.' });
      const normalizedEmail = email.trim().toLowerCase();
      const conflict = await User.findOne({ email: normalizedEmail, _id: { $ne: user._id } });
      if (conflict) return res.status(400).json({ message: 'That email is already registered.' });
      user.email = normalizedEmail;
    }
    if (role !== undefined) user.role = role;
    if (status !== undefined) {
      user.status = status;
      user.isActive = status === 'active';
    } else if (isActive !== undefined) {
      user.isActive = Boolean(isActive);
      user.status = user.isActive ? 'active' : 'inactive';
    }
    if (phone !== undefined) user.phone = String(phone).trim();
    if (department !== undefined) user.department = String(department).trim();
    if (semester !== undefined) user.semester = String(semester).trim();
    if (password && String(password).trim()) {
      const pwErr = validatePasswordStrength(password);
      if (pwErr) return res.status(400).json({ message: pwErr });
      user.password = password;
    }

    await user.save();
    res.json(user.toSafeJSON());
  } catch (err) {
    next(err);
  }
};

exports.updateStudent = exports.updateUser;

exports.updateUserStatus = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const requestedStatus = req.body.status;
    let nextStatus;
    if (requestedStatus && ALLOWED_STATUSES.includes(requestedStatus)) {
      nextStatus = requestedStatus;
    } else {
      const nextIsActive = req.body.isActive !== undefined ? Boolean(req.body.isActive) : !user.isActive;
      nextStatus = nextIsActive ? 'active' : 'inactive';
    }

    const safetyErr = await guardAdminSafety(user, {
      nextStatus,
      nextIsActive: nextStatus === 'active',
      currentUserId: req.user._id,
    });
    if (safetyErr) return res.status(400).json({ message: safetyErr });

    user.status = nextStatus;
    user.isActive = nextStatus === 'active';
    await user.save();

    const messages = {
      active: 'Account activated successfully.',
      inactive: 'Account deactivated successfully.',
      suspended: 'Account suspended successfully.',
    };
    res.json({
      user: user.toSafeJSON(),
      message: messages[nextStatus] || 'Account status updated.',
    });
  } catch (err) {
    next(err);
  }
};

exports.resetUserPassword = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const newPassword = req.body.newPassword || req.body.password;
    const pwErr = validatePasswordStrength(newPassword);
    if (pwErr) return res.status(400).json({ message: pwErr });

    user.password = newPassword;
    user.mustChangePassword = true;
    await user.save();

    await notifyUsers({
      userIds: [user._id],
      type: 'account',
      title: 'Password reset by admin',
      message: 'A temporary password has been set for your account.',
      link: '/settings',
    });

    res.json({
      user: user.toSafeJSON(),
      message: 'Temporary password set. User will be prompted to change it on next login.',
    });
  } catch (err) {
    next(err);
  }
};

exports.deleteUser = async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const safetyErr = await guardAdminSafety(user, {
      currentUserId: req.user._id,
      isDelete: true,
    });
    if (safetyErr) return res.status(400).json({ message: safetyErr });

    await User.findByIdAndDelete(user._id);
    await Promise.all([
      Task.deleteMany({ user: user._id }),
      Note.deleteMany({ user: user._id }),
      Feedback.deleteMany({ student: user._id }),
      StudySession.deleteMany({ user: user._id }),
      CalendarEvent.deleteMany({ user: user._id }),
      AssignmentSubmission.deleteMany({ student: user._id }),
      QuizAttempt.deleteMany({ student: user._id }),
      Attendance.deleteMany({ student: user._id }),
      RevisionPlan.deleteMany({ user: user._id }),
      Notification.deleteMany({ user: user._id }),
      StudyGoal.deleteMany({ user: user._id }),
      Bookmark.deleteMany({ user: user._id }),
    ]);

    res.json({ message: 'User account deleted.' });
  } catch (err) {
    next(err);
  }
};

exports.deleteStudent = exports.deleteUser;

// C. Subject Management
exports.listSubjects = async (req, res, next) => {
  try {
    const subjects = await Subject.find()
      .populate('assignedStudents', 'name email')
      .sort('-createdAt');
    res.json(subjects);
  } catch (err) {
    next(err);
  }
};

exports.createSubject = async (req, res, next) => {
  try {
    const { name, code, faculty, description, assignedStudents } = req.body;
    if (!name?.trim() || !code?.trim()) {
      return res.status(400).json({ message: 'Subject name and code are required.' });
    }
    const doc = await Subject.create({
      name: name.trim(),
      code: code.trim(),
      faculty: faculty?.trim() || '',
      description: description?.trim() || '',
      assignedStudents: Array.isArray(assignedStudents) ? assignedStudents.filter(Boolean) : [],
      createdBy: req.user._id,
      isShared: true,
    });
    res.status(201).json(await doc.populate('assignedStudents', 'name email'));
  } catch (err) {
    next(err);
  }
};

exports.updateSubject = async (req, res, next) => {
  try {
    const { name, code, faculty, description, assignedStudents } = req.body;
    if (!name?.trim() || !code?.trim()) {
      return res.status(400).json({ message: 'Subject name and code are required.' });
    }
    const updates = {
      name: name.trim(),
      code: code.trim(),
      faculty: faculty?.trim() || '',
      description: description?.trim() || '',
    };
    if (Array.isArray(assignedStudents)) {
      updates.assignedStudents = assignedStudents.filter(Boolean);
    }
    const doc = await Subject.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    ).populate('assignedStudents', 'name email');
    if (!doc) return res.status(404).json({ message: 'Subject not found.' });
    res.json(doc);
  } catch (err) {
    next(err);
  }
};

exports.deleteSubject = async (req, res, next) => {
  try {
    const doc = await Subject.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Subject not found.' });
    res.json({ message: 'Subject deleted.' });
  } catch (err) {
    next(err);
  }
};

// D. Assignment Management & Submissions
exports.listAssignments = async (req, res, next) => {
  try {
    const [items, submissions] = await Promise.all([
      Assignment.find().populate('subject', 'name code').populate('assignedStudents', 'name email').sort('dueDate'),
      AssignmentSubmission.find().select('assignment status'),
    ]);

    const statsMap = {};
    submissions.forEach((s) => {
      const id = String(s.assignment);
      if (!statsMap[id]) statsMap[id] = { total: 0, reviewed: 0 };
      statsMap[id].total += 1;
      if (s.status === 'Reviewed') statsMap[id].reviewed += 1;
    });

    const enriched = items.map((a) => ({
      ...a.toObject(),
      submissionCount: statsMap[String(a._id)]?.total || 0,
      reviewedCount: statsMap[String(a._id)]?.reviewed || 0,
    }));

    res.json(enriched);
  } catch (err) {
    next(err);
  }
};

exports.createAssignment = async (req, res, next) => {
  try {
    const { title, subject, dueDate, priority, status, description, maxMarks, assignedStudents } = req.body;
    if (!title?.trim() || !subject || !dueDate) {
      return res.status(400).json({ message: 'Title, subject, and due date are required.' });
    }
    const targets = Array.isArray(assignedStudents) ? assignedStudents.filter(Boolean) : [];
    const doc = await Assignment.create({
      title: title.trim(),
      subject,
      dueDate,
      priority: priority || 'Medium',
      status: status || 'Pending',
      maxMarks: Math.max(1, Number(maxMarks) || 100),
      assignedStudents: targets,
      description: description?.trim() || '',
      createdBy: req.user._id,
      isShared: true,
    });

    await notifyStudents({
      studentIds: targets.length ? targets : null,
      type: 'assignment',
      title: `New assignment: ${doc.title}`,
      message: `Due on ${new Date(doc.dueDate).toLocaleDateString('en-IN')}.`,
      link: '/assignments',
      relatedId: doc._id,
    });

    res.status(201).json(await doc.populate('subject', 'name code'));
  } catch (err) {
    next(err);
  }
};

exports.updateAssignment = async (req, res, next) => {
  try {
    const { title, subject, dueDate, priority, status, description, maxMarks, assignedStudents } = req.body;
    if (!title?.trim() || !subject || !dueDate) {
      return res.status(400).json({ message: 'Title, subject, and due date are required.' });
    }
    const updates = {
      title: title.trim(),
      subject,
      dueDate,
      priority: priority || 'Medium',
      status: status || 'Pending',
      maxMarks: Math.max(1, Number(maxMarks) || 100),
      description: description?.trim() || '',
    };
    if (Array.isArray(assignedStudents)) {
      updates.assignedStudents = assignedStudents.filter(Boolean);
    }
    const doc = await Assignment.findByIdAndUpdate(
      req.params.id,
      updates,
      { new: true, runValidators: true }
    ).populate('subject', 'name code');
    if (!doc) return res.status(404).json({ message: 'Assignment not found.' });
    res.json(doc);
  } catch (err) {
    next(err);
  }
};

exports.deleteAssignment = async (req, res, next) => {
  try {
    const doc = await Assignment.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Assignment not found.' });
    await AssignmentSubmission.deleteMany({ assignment: doc._id });
    res.json({ message: 'Assignment deleted.' });
  } catch (err) {
    next(err);
  }
};

exports.listAssignmentSubmissions = async (req, res, next) => {
  try {
    const assignment = await Assignment.findById(req.params.id).populate('subject', 'name code');
    if (!assignment) return res.status(404).json({ message: 'Assignment not found.' });

    const submissions = await AssignmentSubmission.find({ assignment: assignment._id })
      .populate('student', 'name email department semester')
      .populate('reviewedBy', 'name')
      .sort('-submittedAt');

    res.json({ assignment, submissions });
  } catch (err) {
    next(err);
  }
};

exports.reviewSubmission = async (req, res, next) => {
  try {
    const sub = await AssignmentSubmission.findById(req.params.subId).populate('assignment', 'title maxMarks');
    if (!sub) return res.status(404).json({ message: 'Submission not found.' });

    const { marks, feedback, status } = req.body;
    if (marks !== undefined && marks !== '' && marks !== null) {
      const numMarks = Number(marks);
      const cap = sub.assignment?.maxMarks || 100;
      if (Number.isNaN(numMarks) || numMarks < 0 || numMarks > cap) {
        return res.status(400).json({ message: `Marks must be between 0 and ${cap}.` });
      }
      sub.marks = numMarks;
    }
    if (feedback !== undefined) sub.feedback = String(feedback).trim();
    sub.status = status && ['Pending', 'Submitted', 'Reviewed', 'Late'].includes(status) ? status : 'Reviewed';
    sub.reviewedBy = req.user._id;
    sub.reviewedAt = new Date();
    await sub.save();

    await notifyUsers({
      userIds: [sub.student],
      type: 'assignment',
      title: `Assignment reviewed: ${sub.assignment?.title || 'Submission'}`,
      message: sub.marks !== null ? `Marks awarded: ${sub.marks}/${sub.assignment?.maxMarks || 100}` : 'Your submission has been reviewed.',
      link: '/assignments',
      relatedId: sub._id,
    });

    const populated = await AssignmentSubmission.findById(sub._id)
      .populate('student', 'name email department semester')
      .populate('reviewedBy', 'name');
    res.json(populated);
  } catch (err) {
    next(err);
  }
};

// E. Announcements Management
exports.listAnnouncements = async (req, res, next) => {
  try {
    const items = await Announcement.find()
      .populate('createdBy', 'name')
      .populate('targetStudents', 'name email')
      .sort('-createdAt');
    res.json(items);
  } catch (err) {
    next(err);
  }
};

exports.createAnnouncement = async (req, res, next) => {
  try {
    const { title, message, priority, targetStudents } = req.body;
    if (!title?.trim() || !message?.trim()) {
      return res.status(400).json({ message: 'Title and message are required.' });
    }
    const targets = Array.isArray(targetStudents) ? targetStudents.filter(Boolean) : [];
    const doc = await Announcement.create({
      title: title.trim(),
      message: message.trim(),
      priority: priority || 'Normal',
      targetStudents: targets,
      createdBy: req.user._id,
    });
    await notifyStudents({
      studentIds: targets.length ? targets : null,
      type: 'announcement',
      title: `Announcement: ${doc.title}`,
      message: doc.message.slice(0, 140),
      link: '/notifications',
      relatedId: doc._id,
    });
    res.status(201).json(await doc.populate('createdBy', 'name'));
  } catch (err) {
    next(err);
  }
};

exports.updateAnnouncement = async (req, res, next) => {
  try {
    const { title, message, priority, targetStudents } = req.body;
    if (!title?.trim() || !message?.trim()) {
      return res.status(400).json({ message: 'Title and message are required.' });
    }
    const targets = Array.isArray(targetStudents) ? targetStudents.filter(Boolean) : [];
    const doc = await Announcement.findByIdAndUpdate(
      req.params.id,
      {
        title: title.trim(),
        message: message.trim(),
        priority: priority || 'Normal',
        targetStudents: targets,
      },
      { new: true, runValidators: true }
    ).populate('createdBy', 'name');
    if (!doc) return res.status(404).json({ message: 'Announcement not found.' });
    res.json(doc);
  } catch (err) {
    next(err);
  }
};

exports.deleteAnnouncement = async (req, res, next) => {
  try {
    const doc = await Announcement.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Announcement not found.' });
    res.json({ message: 'Announcement deleted.' });
  } catch (err) {
    next(err);
  }
};

// F. Feedback Management
exports.listFeedback = async (req, res, next) => {
  try {
    const query = {};
    if (req.query.status && ['Pending', 'Reviewed'].includes(req.query.status)) {
      query.status = req.query.status;
    }
    const items = await Feedback.find(query)
      .populate('student', 'name email')
      .populate('reviewedBy', 'name')
      .sort('-createdAt');
    res.json(items);
  } catch (err) {
    next(err);
  }
};

exports.getFeedback = async (req, res, next) => {
  try {
    const doc = await Feedback.findById(req.params.id)
      .populate('student', 'name email')
      .populate('reviewedBy', 'name');
    if (!doc) return res.status(404).json({ message: 'Feedback not found.' });
    res.json(doc);
  } catch (err) {
    next(err);
  }
};

exports.updateFeedback = async (req, res, next) => {
  try {
    const { status, adminNote } = req.body;
    const doc = await Feedback.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Feedback not found.' });

    if (status && ['Pending', 'Reviewed'].includes(status)) {
      doc.status = status;
      if (status === 'Reviewed') {
        doc.reviewedAt = new Date();
        doc.reviewedBy = req.user._id;
      } else {
        doc.reviewedAt = undefined;
        doc.reviewedBy = undefined;
      }
    }
    if (adminNote !== undefined) {
      doc.adminNote = String(adminNote).trim();
    }
    await doc.save();

    if (doc.status === 'Reviewed') {
      await notifyUsers({
        userIds: [doc.student],
        type: 'feedback',
        title: `Feedback reviewed: ${doc.subject}`,
        message: doc.adminNote ? `Admin note: ${doc.adminNote}` : 'Your feedback has been reviewed.',
        link: '/feedback',
        relatedId: doc._id,
      });
    }

    const populated = await Feedback.findById(doc._id)
      .populate('student', 'name email')
      .populate('reviewedBy', 'name');
    res.json(populated);
  } catch (err) {
    next(err);
  }
};

exports.deleteFeedback = async (req, res, next) => {
  try {
    const doc = await Feedback.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Feedback not found.' });
    res.json({ message: 'Feedback deleted.' });
  } catch (err) {
    next(err);
  }
};

// G. Quiz Management
exports.listQuizzes = async (req, res, next) => {
  try {
    const [quizzes, attempts] = await Promise.all([
      Quiz.find().populate('subject', 'name code').sort('-createdAt'),
      QuizAttempt.find().select('quiz percentage'),
    ]);

    const statMap = {};
    attempts.forEach((a) => {
      const id = String(a.quiz);
      if (!statMap[id]) statMap[id] = { count: 0, totalPct: 0 };
      statMap[id].count += 1;
      statMap[id].totalPct += a.percentage || 0;
    });

    const enriched = quizzes.map((q) => {
      const st = statMap[String(q._id)] || { count: 0, totalPct: 0 };
      return {
        ...q.toObject(),
        attemptCount: st.count,
        avgPercentage: st.count ? Math.round(st.totalPct / st.count) : 0,
      };
    });

    res.json(enriched);
  } catch (err) {
    next(err);
  }
};

function sanitizeQuestions(questions) {
  if (!Array.isArray(questions) || questions.length === 0) {
    return { error: 'At least one question is required.' };
  }
  const clean = [];
  for (let i = 0; i < questions.length; i += 1) {
    const q = questions[i];
    if (!q?.questionText?.trim()) {
      return { error: `Question ${i + 1} text is required.` };
    }
    const opts = Array.isArray(q.options) ? q.options.map((o) => String(o || '').trim()).filter(Boolean) : [];
    if (opts.length < 2) {
      return { error: `Question ${i + 1} must have at least 2 options.` };
    }
    const correctIdx = Number(q.correctOptionIndex);
    if (Number.isNaN(correctIdx) || correctIdx < 0 || correctIdx >= opts.length) {
      return { error: `Question ${i + 1} has an invalid correct answer selection.` };
    }
    clean.push({
      questionText: q.questionText.trim(),
      options: opts,
      correctOptionIndex: correctIdx,
      marks: Math.max(1, Number(q.marks) || 1),
    });
  }
  return { questions: clean };
}

exports.createQuiz = async (req, res, next) => {
  try {
    const {
      title,
      description = '',
      subject,
      durationMinutes = 15,
      passMarks = 0,
      showResultsImmediately = true,
      isPublished = true,
      availableFrom = null,
      availableUntil = null,
      questions,
    } = req.body;

    if (!title?.trim() || !subject) {
      return res.status(400).json({ message: 'Quiz title and subject are required.' });
    }
    const { questions: cleanQuestions, error } = sanitizeQuestions(questions);
    if (error) return res.status(400).json({ message: error });

    const quiz = await Quiz.create({
      title: title.trim(),
      description: String(description).trim(),
      subject,
      durationMinutes: Math.min(Math.max(Number(durationMinutes) || 15, 1), 180),
      passMarks: Math.max(0, Number(passMarks) || 0),
      showResultsImmediately: Boolean(showResultsImmediately),
      isPublished: Boolean(isPublished),
      availableFrom: availableFrom || null,
      availableUntil: availableUntil || null,
      questions: cleanQuestions,
      createdBy: req.user._id,
    });

    if (quiz.isPublished) {
      await notifyStudents({
        type: 'quiz',
        title: `New quiz available: ${quiz.title}`,
        message: `${cleanQuestions.length} questions · ${quiz.durationMinutes} min.`,
        link: '/quizzes',
        relatedId: quiz._id,
      });
    }

    res.status(201).json(await quiz.populate('subject', 'name code'));
  } catch (err) {
    next(err);
  }
};

exports.updateQuiz = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id);
    if (!quiz) return res.status(404).json({ message: 'Quiz not found.' });

    const {
      title,
      description,
      subject,
      durationMinutes,
      passMarks,
      showResultsImmediately,
      isPublished,
      availableFrom,
      availableUntil,
      questions,
    } = req.body;

    if (!title?.trim() || !subject) {
      return res.status(400).json({ message: 'Quiz title and subject are required.' });
    }
    const { questions: cleanQuestions, error } = sanitizeQuestions(questions);
    if (error) return res.status(400).json({ message: error });

    quiz.title = title.trim();
    quiz.description = String(description || '').trim();
    quiz.subject = subject;
    quiz.durationMinutes = Math.min(Math.max(Number(durationMinutes) || 15, 1), 180);
    quiz.passMarks = Math.max(0, Number(passMarks) || 0);
    quiz.showResultsImmediately = Boolean(showResultsImmediately);
    quiz.isPublished = Boolean(isPublished);
    quiz.availableFrom = availableFrom || null;
    quiz.availableUntil = availableUntil || null;
    quiz.questions = cleanQuestions;

    await quiz.save();
    res.json(await quiz.populate('subject', 'name code'));
  } catch (err) {
    next(err);
  }
};

exports.deleteQuiz = async (req, res, next) => {
  try {
    const doc = await Quiz.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Quiz not found.' });
    await QuizAttempt.deleteMany({ quiz: doc._id });
    res.json({ message: 'Quiz deleted.' });
  } catch (err) {
    next(err);
  }
};

exports.getQuizAttempts = async (req, res, next) => {
  try {
    const quiz = await Quiz.findById(req.params.id).populate('subject', 'name code');
    if (!quiz) return res.status(404).json({ message: 'Quiz not found.' });

    const attempts = await QuizAttempt.find({ quiz: quiz._id })
      .populate('student', 'name email department semester')
      .sort('-submittedAt');

    const avgPercentage = attempts.length
      ? Math.round(attempts.reduce((s, a) => s + (a.percentage || 0), 0) / attempts.length)
      : 0;
    const highestPercentage = attempts.length
      ? Math.max(...attempts.map((a) => a.percentage || 0))
      : 0;

    res.json({
      quiz,
      attempts,
      analytics: {
        attemptCount: attempts.length,
        avgPercentage,
        highestPercentage,
      },
    });
  } catch (err) {
    next(err);
  }
};

// H. Attendance Management
exports.listAttendance = async (req, res, next) => {
  try {
    const { subject = '', date = '', student = '' } = req.query;
    const query = {};
    if (subject) query.subject = subject;
    if (student) query.student = student;
    if (date) {
      const start = normalizeDateUTC(date);
      const end = new Date(start.getTime() + 864e5);
      query.date = { $gte: start, $lt: end };
    }

    const records = await Attendance.find(query)
      .populate('student', 'name email department semester')
      .populate('subject', 'name code')
      .sort('-date');
    res.json(records);
  } catch (err) {
    next(err);
  }
};

exports.bulkMarkAttendance = async (req, res, next) => {
  try {
    const { subject, date, records } = req.body;
    if (!subject || !date || !Array.isArray(records) || records.length === 0) {
      return res.status(400).json({ message: 'Subject, date, and attendance records are required.' });
    }
    const day = normalizeDateUTC(date);

    const ops = records
      .filter((r) => r.student && ['Present', 'Absent', 'Leave'].includes(r.status))
      .map((r) => ({
        updateOne: {
          filter: { student: r.student, subject, date: day },
          update: {
            $set: {
              status: r.status,
              remarks: String(r.remarks || '').trim(),
              markedBy: req.user._id,
            },
          },
          upsert: true,
        },
      }));

    if (ops.length === 0) {
      return res.status(400).json({ message: 'No valid attendance entries provided.' });
    }
    await Attendance.bulkWrite(ops);
    res.json({ message: `Saved attendance for ${ops.length} student(s).` });
  } catch (err) {
    next(err);
  }
};

exports.updateAttendance = async (req, res, next) => {
  try {
    const { status, remarks } = req.body;
    if (!['Present', 'Absent', 'Leave'].includes(status)) {
      return res.status(400).json({ message: 'Status must be Present, Absent, or Leave.' });
    }
    const doc = await Attendance.findByIdAndUpdate(
      req.params.id,
      { status, remarks: String(remarks || '').trim(), markedBy: req.user._id },
      { new: true }
    )
      .populate('student', 'name email')
      .populate('subject', 'name code');
    if (!doc) return res.status(404).json({ message: 'Attendance record not found.' });
    res.json(doc);
  } catch (err) {
    next(err);
  }
};

exports.deleteAttendance = async (req, res, next) => {
  try {
    const doc = await Attendance.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Attendance record not found.' });
    res.json({ message: 'Attendance record deleted.' });
  } catch (err) {
    next(err);
  }
};

exports.getAttendanceReport = async (req, res, next) => {
  try {
    const threshold = Number(req.query.threshold) || 75;
    const [students, records] = await Promise.all([
      User.find({ role: 'student' }).select('name email department semester isActive').sort('name'),
      Attendance.find(req.query.subject ? { subject: req.query.subject } : {}),
    ]);

    const byStudent = new Map();
    records.forEach((r) => {
      const id = String(r.student);
      if (!byStudent.has(id)) {
        byStudent.set(id, { total: 0, present: 0, absent: 0, leave: 0 });
      }
      const st = byStudent.get(id);
      st.total += 1;
      if (r.status === 'Present') st.present += 1;
      if (r.status === 'Absent') st.absent += 1;
      if (r.status === 'Leave') st.leave += 1;
    });

    const report = students.map((s) => {
      const st = byStudent.get(String(s._id)) || { total: 0, present: 0, absent: 0, leave: 0 };
      const percentage = st.total ? Math.round((st.present / st.total) * 100) : null;
      return {
        student: s,
        ...st,
        percentage,
        isLow: percentage !== null && percentage < threshold,
      };
    });

    const lowAttendance = report.filter((r) => r.isLow);
    res.json({ threshold, report, lowAttendance });
  } catch (err) {
    next(err);
  }
};

// I. Timetable & Exam Management
const DAY_ORDER = { Monday: 1, Tuesday: 2, Wednesday: 3, Thursday: 4, Friday: 5, Saturday: 6, Sunday: 7 };

exports.listTimetable = async (req, res, next) => {
  try {
    const items = await TimetableEntry.find({ isShared: true }).populate('subject', 'name code faculty').lean();
    items.sort((a, b) => {
      const d = (DAY_ORDER[a.dayOfWeek] || 9) - (DAY_ORDER[b.dayOfWeek] || 9);
      return d !== 0 ? d : String(a.startTime).localeCompare(String(b.startTime));
    });
    res.json(items);
  } catch (err) {
    next(err);
  }
};

exports.createTimetableEntry = async (req, res, next) => {
  try {
    const { subject, title, teacher, dayOfWeek, startTime, endTime, classroom, entryType } = req.body;
    if (!dayOfWeek || !startTime || !endTime || (!subject && !title?.trim())) {
      return res.status(400).json({ message: 'Subject (or title), day, start time, and end time are required.' });
    }
    const doc = await TimetableEntry.create({
      subject: subject || null,
      title: String(title || '').trim(),
      teacher: String(teacher || '').trim(),
      dayOfWeek,
      startTime: String(startTime).trim(),
      endTime: String(endTime).trim(),
      classroom: String(classroom || '').trim(),
      entryType: entryType || 'class',
      isShared: true,
      user: null,
      createdBy: req.user._id,
    });
    res.status(201).json(await doc.populate('subject', 'name code faculty'));
  } catch (err) {
    next(err);
  }
};

exports.updateTimetableEntry = async (req, res, next) => {
  try {
    const { subject, title, teacher, dayOfWeek, startTime, endTime, classroom, entryType } = req.body;
    if (!dayOfWeek || !startTime || !endTime) {
      return res.status(400).json({ message: 'Day, start time, and end time are required.' });
    }
    const doc = await TimetableEntry.findByIdAndUpdate(
      req.params.id,
      {
        subject: subject || null,
        title: String(title || '').trim(),
        teacher: String(teacher || '').trim(),
        dayOfWeek,
        startTime: String(startTime).trim(),
        endTime: String(endTime).trim(),
        classroom: String(classroom || '').trim(),
        entryType: entryType || 'class',
      },
      { new: true, runValidators: true }
    ).populate('subject', 'name code faculty');
    if (!doc) return res.status(404).json({ message: 'Timetable entry not found.' });
    res.json(doc);
  } catch (err) {
    next(err);
  }
};

exports.deleteTimetableEntry = async (req, res, next) => {
  try {
    const doc = await TimetableEntry.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Timetable entry not found.' });
    res.json({ message: 'Timetable entry deleted.' });
  } catch (err) {
    next(err);
  }
};

exports.listExams = async (req, res, next) => {
  try {
    const items = await Exam.find().populate('subject', 'name code').sort('examDate');
    res.json(items);
  } catch (err) {
    next(err);
  }
};

exports.createExam = async (req, res, next) => {
  try {
    const { title, subject, examDate, startTime, durationMinutes, room, syllabus, totalMarks } = req.body;
    if (!title?.trim() || !subject || !examDate) {
      return res.status(400).json({ message: 'Exam title, subject, and date are required.' });
    }
    const doc = await Exam.create({
      title: title.trim(),
      subject,
      examDate,
      startTime: startTime || '10:00',
      durationMinutes: Math.max(15, Number(durationMinutes) || 120),
      room: String(room || '').trim(),
      syllabus: String(syllabus || '').trim(),
      totalMarks: Math.max(1, Number(totalMarks) || 100),
      isShared: true,
      createdBy: req.user._id,
    });

    await notifyStudents({
      type: 'exam',
      title: `Exam scheduled: ${doc.title}`,
      message: `Date: ${new Date(doc.examDate).toLocaleDateString('en-IN')} at ${doc.startTime}.`,
      link: '/exams',
      relatedId: doc._id,
    });

    res.status(201).json(await doc.populate('subject', 'name code'));
  } catch (err) {
    next(err);
  }
};

exports.updateExam = async (req, res, next) => {
  try {
    const { title, subject, examDate, startTime, durationMinutes, room, syllabus, totalMarks } = req.body;
    if (!title?.trim() || !subject || !examDate) {
      return res.status(400).json({ message: 'Exam title, subject, and date are required.' });
    }
    const doc = await Exam.findByIdAndUpdate(
      req.params.id,
      {
        title: title.trim(),
        subject,
        examDate,
        startTime: startTime || '10:00',
        durationMinutes: Math.max(15, Number(durationMinutes) || 120),
        room: String(room || '').trim(),
        syllabus: String(syllabus || '').trim(),
        totalMarks: Math.max(1, Number(totalMarks) || 100),
      },
      { new: true, runValidators: true }
    ).populate('subject', 'name code');
    if (!doc) return res.status(404).json({ message: 'Exam not found.' });
    res.json(doc);
  } catch (err) {
    next(err);
  }
};

exports.deleteExam = async (req, res, next) => {
  try {
    const doc = await Exam.findByIdAndDelete(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Exam not found.' });
    res.json({ message: 'Exam deleted.' });
  } catch (err) {
    next(err);
  }
};

// J. Student Performance Reports
exports.getPerformanceReports = async (req, res, next) => {
  try {
    const [students, submissions, attempts, attendance, tasks, sessions, totalAssignments] = await Promise.all([
      User.find({ role: 'student' }).select('name email status isActive department semester lastLogin').sort('name'),
      AssignmentSubmission.find().select('student status marks'),
      QuizAttempt.find().select('student percentage'),
      Attendance.find().select('student status'),
      Task.find({ user: { $ne: null } }).select('user completed'),
      StudySession.find({ type: 'focus' }).select('user durationMinutes'),
      Assignment.countDocuments(),
    ]);

    const subMap = new Map();
    submissions.forEach((s) => {
      const k = String(s.student);
      if (!subMap.has(k)) subMap.set(k, { count: 0, reviewed: 0, marksSum: 0, marksCount: 0 });
      const row = subMap.get(k);
      row.count += 1;
      if (s.status === 'Reviewed') row.reviewed += 1;
      if (typeof s.marks === 'number') {
        row.marksSum += s.marks;
        row.marksCount += 1;
      }
    });

    const quizMap = new Map();
    attempts.forEach((a) => {
      const k = String(a.student);
      if (!quizMap.has(k)) quizMap.set(k, { count: 0, pctSum: 0 });
      const row = quizMap.get(k);
      row.count += 1;
      row.pctSum += a.percentage || 0;
    });

    const attMap = new Map();
    attendance.forEach((a) => {
      const k = String(a.student);
      if (!attMap.has(k)) attMap.set(k, { total: 0, present: 0 });
      const row = attMap.get(k);
      row.total += 1;
      if (a.status === 'Present') row.present += 1;
    });

    const taskMap = new Map();
    tasks.forEach((t) => {
      const k = String(t.user);
      if (!taskMap.has(k)) taskMap.set(k, { total: 0, completed: 0 });
      const row = taskMap.get(k);
      row.total += 1;
      if (t.completed) row.completed += 1;
    });

    const focusMap = new Map();
    sessions.forEach((f) => {
      const k = String(f.user);
      focusMap.set(k, (focusMap.get(k) || 0) + (f.durationMinutes || 0));
    });

    const rows = students.map((student) => {
      const id = String(student._id);
      const sub = subMap.get(id) || { count: 0, reviewed: 0, marksSum: 0, marksCount: 0 };
      const qz = quizMap.get(id) || { count: 0, pctSum: 0 };
      const att = attMap.get(id) || { total: 0, present: 0 };
      const tk = taskMap.get(id) || { total: 0, completed: 0 };
      const focusMins = focusMap.get(id) || 0;

      return {
        student,
        assignmentsSubmitted: sub.count,
        assignmentsTotal: totalAssignments,
        avgAssignmentMarks: sub.marksCount ? Math.round(sub.marksSum / sub.marksCount) : null,
        quizAttempts: qz.count,
        avgQuizPct: qz.count ? Math.round(qz.pctSum / qz.count) : null,
        attendanceTotal: att.total,
        attendancePct: att.total ? Math.round((att.present / att.total) * 100) : null,
        tasksCompleted: tk.completed,
        tasksTotal: tk.total,
        studyHours: Number((focusMins / 60).toFixed(1)),
      };
    });

    res.json({ students: rows });
  } catch (err) {
    next(err);
  }
};

// K. Admin Invitations (single-use, expiring codes)
exports.listAdminInvitations = async (req, res, next) => {
  try {
    const items = await AdminInvitation.find()
      .populate('createdBy', 'name email')
      .populate('usedBy', 'name email')
      .sort('-createdAt')
      .limit(50);
    res.json(items);
  } catch (err) {
    next(err);
  }
};

exports.createAdminInvitation = async (req, res, next) => {
  try {
    const hours = Math.min(Math.max(Number(req.body.expiresInHours) || 24, 1), 720);
    const email = String(req.body.email || '').trim().toLowerCase();
    if (email && !isValidEmail(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }

    const rawCode = AdminInvitation.generateRawCode();
    const codeHash = AdminInvitation.hashCode(rawCode);
    const expiresAt = new Date(Date.now() + hours * 3600 * 1000);

    const doc = await AdminInvitation.create({
      codeHash,
      codeHint: rawCode.slice(-4),
      email,
      createdBy: req.user._id,
      expiresAt,
    });

    res.status(201).json({
      invitation: doc,
      rawCode, // Returned once upon creation; only codeHash is persisted
    });
  } catch (err) {
    next(err);
  }
};

exports.revokeAdminInvitation = async (req, res, next) => {
  try {
    const doc = await AdminInvitation.findById(req.params.id);
    if (!doc) return res.status(404).json({ message: 'Invitation not found.' });
    if (doc.usedAt) {
      return res.status(400).json({ message: 'Used invitation cannot be revoked.' });
    }
    doc.isRevoked = true;
    await doc.save();
    res.json({ message: 'Invitation revoked.', invitation: doc });
  } catch (err) {
    next(err);
  }
};
