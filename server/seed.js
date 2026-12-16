require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Subject = require('./models/Subject');
const Assignment = require('./models/Assignment');
const Task = require('./models/Task');
const Note = require('./models/Note');
const Announcement = require('./models/Announcement');
const Feedback = require('./models/Feedback');
const Quiz = require('./models/Quiz');
const TimetableEntry = require('./models/TimetableEntry');
const Exam = require('./models/Exam');
const Attendance = require('./models/Attendance');
const StudySession = require('./models/StudySession');
const Material = require('./models/Material');
const StudyGoal = require('./models/StudyGoal');

const d = (n) => new Date(Date.now() + n * 864e5);

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  await Promise.all([
    User, Subject, Assignment, Task, Note, Announcement, Feedback,
    Quiz, TimetableEntry, Exam, Attendance, StudySession, Material, StudyGoal,
  ].map((m) => m.deleteMany()));

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@studydesk.com').trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD || 'Admin@123';
  const admin = await User.create({
    name: (process.env.ADMIN_NAME || 'StudyDesk Admin').trim(),
    email: adminEmail,
    password: adminPassword,
    role: 'admin',
    isActive: true,
    department: 'Administration',
  });

  const student = await User.create({
    name: 'Aarav Sharma',
    email: 'student@studydesk.com',
    password: 'Student@123',
    role: 'student',
    isActive: true,
    department: 'Computer Applications (MCA)',
    semester: 'Semester 2',
    phone: '+91 98765 43210',
  });

  const [a, b, c] = await Subject.insertMany([
    { name: 'Data Structures', code: 'MCA101', faculty: 'Dr. R. Sharma', description: 'Trees, graphs, hashing', createdBy: admin._id, isShared: true },
    { name: 'Database Management', code: 'MCA102', faculty: 'Prof. S. Verma', description: 'SQL, normalization, MongoDB', createdBy: admin._id, isShared: true },
    { name: 'Web Technologies', code: 'MCA103', faculty: 'Dr. A. Khan', description: 'React, Node, Express', createdBy: admin._id, isShared: true },
  ]);

  await Assignment.insertMany([
    { title: 'AVL tree implementation', subject: a._id, dueDate: d(3), priority: 'High', status: 'In Progress', maxMarks: 100, createdBy: admin._id, isShared: true },
    { title: 'ER diagram for library system', subject: b._id, dueDate: d(6), priority: 'Medium', maxMarks: 50, createdBy: admin._id, isShared: true },
    { title: 'React mini project', subject: c._id, dueDate: d(-2), priority: 'High', maxMarks: 100, createdBy: admin._id, isShared: true },
    { title: 'SQL joins worksheet', subject: b._id, dueDate: d(-5), priority: 'Low', status: 'Completed', maxMarks: 25, createdBy: admin._id, isShared: true },
  ]);

  await Task.insertMany([
    { title: 'Revise graph traversal', dueDate: d(0), priority: 'High', category: 'Revision', subject: a._id, user: student._id },
    { title: 'Read Express middleware docs', dueDate: d(1), priority: 'Medium', category: 'Reading', subject: c._id, user: student._id },
    { title: 'Submit lab record', completed: true, completedAt: new Date(), category: 'Lab', subject: b._id, user: student._id },
  ]);

  await Note.insertMany([
    { title: 'Normal forms summary', content: '1NF removes repeating groups; 2NF removes partial dependency; 3NF removes transitive dependency.', subject: b._id, tags: ['dbms', 'normalization'], pinned: true, bookmarked: true, user: student._id },
    { title: 'Graph BFS vs DFS', content: 'BFS uses a queue and finds shortest unweighted paths. DFS uses recursion/stack and is ideal for topological sorting.', subject: a._id, tags: ['dsa', 'graphs'], user: student._id },
  ]);

  await Announcement.insertMany([
    { title: 'Mid-semester project review', message: 'Please submit your React mini project progress before Friday.', priority: 'Important', createdBy: admin._id },
    { title: 'Welcome to StudyDesk', message: 'Check your upcoming assignment deadlines and use the Feedback section to share suggestions.', priority: 'Normal', createdBy: admin._id },
  ]);

  await Feedback.insertMany([
    { student: student._id, subject: 'Lab schedule update', category: 'General', message: 'Could we get extra lab hours before the Data Structures practical?', status: 'Pending' },
  ]);

  await Quiz.create({
    title: 'Data Structures Quick Check',
    description: 'Assess your grasp of trees, graphs, and asymptotic complexity.',
    subject: a._id,
    durationMinutes: 10,
    passMarks: 2,
    showResultsImmediately: true,
    isPublished: true,
    createdBy: admin._id,
    questions: [
      { questionText: 'What is the average-case search time in a balanced BST (AVL tree)?', options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'], correctOptionIndex: 1, marks: 1 },
      { questionText: 'Which data structure is used by Breadth-First Search (BFS)?', options: ['Stack', 'Queue', 'Priority Queue', 'Hash Set'], correctOptionIndex: 1, marks: 1 },
      { questionText: 'In-order traversal of a Binary Search Tree produces elements in:', options: ['Random order', 'Reverse order', 'Sorted ascending order', 'Level order'], correctOptionIndex: 2, marks: 1 },
    ],
  });

  await TimetableEntry.insertMany([
    { subject: a._id, teacher: 'Dr. R. Sharma', dayOfWeek: 'Monday', startTime: '09:00', endTime: '10:30', classroom: 'Room 204', entryType: 'class', isShared: true, createdBy: admin._id },
    { subject: b._id, teacher: 'Prof. S. Verma', dayOfWeek: 'Tuesday', startTime: '11:00', endTime: '12:30', classroom: 'Lab 2', entryType: 'lab', isShared: true, createdBy: admin._id },
    { subject: c._id, teacher: 'Dr. A. Khan', dayOfWeek: 'Wednesday', startTime: '14:00', endTime: '15:30', classroom: 'Room 301', entryType: 'class', isShared: true, createdBy: admin._id },
    { subject: a._id, teacher: 'Dr. R. Sharma', dayOfWeek: 'Thursday', startTime: '10:00', endTime: '11:30', classroom: 'Lab 1', entryType: 'lab', isShared: true, createdBy: admin._id },
    { subject: c._id, teacher: 'Dr. A. Khan', dayOfWeek: 'Friday', startTime: '09:30', endTime: '11:00', classroom: 'Room 301', entryType: 'class', isShared: true, createdBy: admin._id },
  ]);

  await Exam.insertMany([
    { title: 'Data Structures Mid-Term', subject: a._id, examDate: d(10), startTime: '10:00', durationMinutes: 120, room: 'Hall A', syllabus: 'Trees, AVL, Heaps, Graphs', totalMarks: 100, isShared: true, createdBy: admin._id },
    { title: 'DBMS Practical Assessment', subject: b._id, examDate: d(16), startTime: '14:00', durationMinutes: 90, room: 'DBMS Lab', syllabus: 'SQL Joins, Normalization, Indexing', totalMarks: 50, isShared: true, createdBy: admin._id },
  ]);

  await Attendance.insertMany([
    { student: student._id, subject: a._id, date: new Date(d(-4).setUTCHours(0, 0, 0, 0)), status: 'Present', markedBy: admin._id },
    { student: student._id, subject: a._id, date: new Date(d(-2).setUTCHours(0, 0, 0, 0)), status: 'Present', markedBy: admin._id },
    { student: student._id, subject: b._id, date: new Date(d(-3).setUTCHours(0, 0, 0, 0)), status: 'Present', markedBy: admin._id },
    { student: student._id, subject: c._id, date: new Date(d(-1).setUTCHours(0, 0, 0, 0)), status: 'Absent', remarks: 'Medical', markedBy: admin._id },
  ]);

  await StudySession.insertMany([
    { user: student._id, type: 'focus', durationMinutes: 25, subject: a._id, completedAt: d(-2) },
    { user: student._id, type: 'focus', durationMinutes: 25, subject: b._id, completedAt: d(-1) },
    { user: student._id, type: 'focus', durationMinutes: 50, subject: c._id, completedAt: new Date() },
  ]);

  await Material.insertMany([
    { title: 'MDN React & Hooks Guide', description: 'Official documentation reference for React components and hooks.', kind: 'link', url: 'https://react.dev/learn', subject: c._id, uploadedBy: admin._id, isShared: true },
    { title: 'VisuAlgo Graph & Tree Visualizations', description: 'Interactive visualizations for AVL trees and BFS/DFS.', kind: 'link', url: 'https://visualgo.net/en', subject: a._id, uploadedBy: admin._id, isShared: true },
  ]);

  await StudyGoal.insertMany([
    { user: student._id, title: 'Complete 3 Data Structures revision topics', targetType: 'custom', targetValue: 3, currentValue: 1, period: 'weekly', dueDate: d(5) },
  ]);

  console.log('Seeded database.');
  console.log(`Admin: ${adminEmail} / ${adminPassword}`);
  console.log('Student: student@studydesk.com / Student@123');
  process.exit();
})();
