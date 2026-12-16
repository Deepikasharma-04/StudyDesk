require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Subject = require('./models/Subject');
const Assignment = require('./models/Assignment');
const Task = require('./models/Task');
const Note = require('./models/Note');
const Announcement = require('./models/Announcement');
const Feedback = require('./models/Feedback');

const d = (days) => new Date(Date.now() + days * 864e5);

(async () => {
  if (!process.env.MONGO_URI) {
    console.error('MONGO_URI is missing in server/.env');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGO_URI);

  const admin = await User.findOne({ role: 'admin' }).sort('createdAt');
  const student = await User.findOne({ role: 'student' }).sort('createdAt');

  // 1. Starter Subjects (only insert missing codes)
  const starterSubjects = [
    { name: 'Data Structures', code: 'MCA101', faculty: 'Dr. R. Sharma', description: 'Trees, graphs, hashing, and algorithm complexity', createdBy: admin?._id || null, isShared: true },
    { name: 'Database Management', code: 'MCA102', faculty: 'Prof. S. Verma', description: 'SQL queries, normalization, indexing, and MongoDB', createdBy: admin?._id || null, isShared: true },
    { name: 'Web Technologies', code: 'MCA103', faculty: 'Dr. A. Khan', description: 'React, Node.js, Express, and REST API design', createdBy: admin?._id || null, isShared: true },
    { name: 'Operating Systems', code: 'MCA104', faculty: 'Prof. M. Patel', description: 'Processes, CPU scheduling, deadlocks, and memory', createdBy: admin?._id || null, isShared: true },
  ];

  for (const s of starterSubjects) {
    await Subject.findOneAndUpdate({ code: s.code }, { $setOnInsert: s }, { upsert: true, new: true });
  }

  const subjects = await Subject.find();
  const byCode = Object.fromEntries(subjects.map((s) => [s.code, s]));

  // 2. Starter Assignments (only if empty)
  if ((await Assignment.countDocuments()) === 0 && byCode.MCA101 && byCode.MCA102 && byCode.MCA103 && byCode.MCA104) {
    await Assignment.insertMany([
      {
        title: 'AVL Tree Implementation',
        subject: byCode.MCA101._id,
        dueDate: d(3),
        priority: 'High',
        status: 'In Progress',
        description: 'Implement insertion, deletion, and LL/RR/LR/RL rotations in C++ or JS.',
        createdBy: admin?._id || null,
        isShared: true,
      },
      {
        title: 'ER Diagram for Library System',
        subject: byCode.MCA102._id,
        dueDate: d(6),
        priority: 'Medium',
        status: 'Pending',
        description: 'Design entities, relationships, cardinality, and convert to relational tables.',
        createdBy: admin?._id || null,
        isShared: true,
      },
      {
        title: 'React + Express Mini Project',
        subject: byCode.MCA103._id,
        dueDate: d(-1),
        priority: 'High',
        status: 'Pending',
        description: 'Build a small REST-backed frontend module with form validation.',
        createdBy: admin?._id || null,
        isShared: true,
      },
      {
        title: 'SQL Joins & Subqueries Worksheet',
        subject: byCode.MCA102._id,
        dueDate: d(-4),
        priority: 'Low',
        status: 'Completed',
        description: 'Practice INNER, LEFT, and correlated nested queries.',
        createdBy: admin?._id || null,
        isShared: true,
      },
      {
        title: 'CPU Scheduling Simulation',
        subject: byCode.MCA104._id,
        dueDate: d(9),
        priority: 'Medium',
        status: 'Pending',
        description: 'Compare FCFS, SJF, and Round Robin average waiting times.',
        createdBy: admin?._id || null,
        isShared: true,
      },
    ]);
  }

  // 3. Starter Tasks (additive if fewer than 3)
  if ((await Task.countDocuments()) < 3) {
    await Task.insertMany([
      { title: 'Revise BFS and DFS graph traversal', dueDate: d(0), priority: 'High', completed: false, user: null },
      { title: 'Review Express JWT middleware flow', dueDate: d(1), priority: 'Medium', completed: false, user: null },
      { title: 'Organize week 4 lecture notes', dueDate: d(2), priority: 'Low', completed: false, user: null },
      { title: 'Submit database lab record', dueDate: d(-1), priority: 'Low', completed: true, user: null },
    ]);
  }

  // 4. Starter Notes (additive if fewer than 2)
  if ((await Note.countDocuments()) < 2 && byCode.MCA101 && byCode.MCA102 && byCode.MCA103) {
    await Note.insertMany([
      {
        title: 'Normal Forms Quick Summary',
        content: '1NF: atomic values, no repeating groups. 2NF: no partial dependency on a composite key. 3NF: no transitive dependency between non-key attributes.',
        subject: byCode.MCA102._id,
        user: null,
      },
      {
        title: 'Big-O Time Complexities',
        content: 'Binary Search: O(log n). Merge Sort: O(n log n). Hash Table lookup (avg): O(1). BFS/DFS on adjacency list: O(V + E).',
        subject: byCode.MCA101._id,
        user: null,
      },
      {
        title: 'React Hooks Checklist',
        content: 'useState for local UI state, useEffect for data fetching & cleanup, useMemo for derived filtered lists, useCallback for stable handlers.',
        subject: byCode.MCA103._id,
        user: null,
      },
    ]);
  }

  // 5. Starter Announcements (only if empty)
  if ((await Announcement.countDocuments()) === 0) {
    await Announcement.insertMany([
      {
        title: 'Mid-Semester Project Review',
        message: 'Bring your React + Express project repository and database schema diagram for Friday lab evaluation.',
        priority: 'Important',
        createdBy: admin?._id,
      },
      {
        title: 'Practical Exam Timetable Published',
        message: 'Check upcoming assignment deadlines in StudyDesk and complete pending lab submissions on time.',
        priority: 'Urgent',
        createdBy: admin?._id,
      },
      {
        title: 'Welcome to StudyDesk Student Portal',
        message: 'Use Focus Timer for 25-minute study sprints, organize notes by subject, and share suggestions via Feedback.',
        priority: 'Normal',
        createdBy: admin?._id,
      },
    ]);
  }

  // 6. Starter Feedback (only if empty and a student exists)
  if ((await Feedback.countDocuments()) === 0 && student) {
    await Feedback.create({
      student: student._id,
      subject: 'Extra lab practice hours',
      category: 'Course Content',
      message: 'Could we schedule an extra doubt-clearing session for Data Structures trees before the practical?',
      status: 'Pending',
    });
  }

  console.log('Starter coursework data added safely.');
  process.exit(0);
})();
