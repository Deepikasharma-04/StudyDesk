const Notification = require('../models/Notification');
const User = require('../models/User');

const PREF_KEY = {
  assignment: 'assignments',
  exam: 'exams',
  announcement: 'announcements',
  quiz: 'quizzes',
};

async function notifyUsers({ userIds = [], type = 'announcement', title, message, link = '', relatedId = '' }) {
  try {
    const uniqueIds = [...new Set(userIds.filter(Boolean).map(String))];
    if (uniqueIds.length === 0) return;

    const prefKey = PREF_KEY[type];
    let targetIds = uniqueIds;
    if (prefKey) {
      const users = await User.find({ _id: { $in: uniqueIds }, isActive: true }).select('notificationPrefs');
      targetIds = users
        .filter((u) => !u.notificationPrefs || u.notificationPrefs[prefKey] !== false)
        .map((u) => u._id);
    }

    if (targetIds.length === 0) return;
    const docs = targetIds.map((userId) => ({
      user: userId,
      type,
      title,
      message,
      link,
      relatedId: relatedId ? String(relatedId) : '',
    }));
    await Notification.insertMany(docs, { ordered: false });
  } catch (err) {
    console.warn('Notification dispatch warning:', err.message);
  }
}

async function notifyStudents({ studentIds = null, type = 'announcement', title, message, link = '', relatedId = '' }) {
  try {
    let ids = studentIds;
    if (!Array.isArray(ids) || ids.length === 0) {
      const students = await User.find({ role: 'student', isActive: true }).select('_id');
      ids = students.map((s) => s._id);
    }
    await notifyUsers({ userIds: ids, type, title, message, link, relatedId });
  } catch (err) {
    console.warn('Notify students warning:', err.message);
  }
}

module.exports = { notifyUsers, notifyStudents };
