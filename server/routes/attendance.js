const express = require('express');
const Attendance = require('../models/Attendance');
const { protect } = require('../middleware/auth');

const router = express.Router();
router.use(protect);

router.get('/my', async (req, res, next) => {
  try {
    const { subject = '', month = '' } = req.query;
    const query = { student: req.user._id };
    if (subject) query.subject = subject;
    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const start = new Date(`${month}-01T00:00:00.000Z`);
      const end = new Date(start);
      end.setUTCMonth(end.getUTCMonth() + 1);
      query.date = { $gte: start, $lt: end };
    }

    const records = await Attendance.find(query)
      .populate('subject', 'name code faculty')
      .sort('-date');

    const total = records.length;
    const present = records.filter((r) => r.status === 'Present').length;
    const absent = records.filter((r) => r.status === 'Absent').length;
    const leave = records.filter((r) => r.status === 'Leave').length;
    const percentage = total ? Math.round((present / total) * 100) : 0;

    // Subject-wise summary (across all records for this student)
    const allRecords = subject || month
      ? await Attendance.find({ student: req.user._id }).populate('subject', 'name code').sort('-date')
      : records;

    const bySubjectMap = new Map();
    const byMonthMap = new Map();

    allRecords.forEach((r) => {
      const subId = String(r.subject?._id || r.subject || 'other');
      if (!bySubjectMap.has(subId)) {
        bySubjectMap.set(subId, {
          subjectId: subId,
          name: r.subject?.name || 'General',
          code: r.subject?.code || '',
          total: 0,
          present: 0,
          absent: 0,
          leave: 0,
        });
      }
      const subStat = bySubjectMap.get(subId);
      subStat.total += 1;
      if (r.status === 'Present') subStat.present += 1;
      if (r.status === 'Absent') subStat.absent += 1;
      if (r.status === 'Leave') subStat.leave += 1;

      const mKey = new Date(r.date).toISOString().slice(0, 7);
      if (!byMonthMap.has(mKey)) {
        byMonthMap.set(mKey, { month: mKey, total: 0, present: 0, absent: 0, leave: 0 });
      }
      const mStat = byMonthMap.get(mKey);
      mStat.total += 1;
      if (r.status === 'Present') mStat.present += 1;
      if (r.status === 'Absent') mStat.absent += 1;
      if (r.status === 'Leave') mStat.leave += 1;
    });

    const subjectStats = Array.from(bySubjectMap.values()).map((s) => ({
      ...s,
      percentage: s.total ? Math.round((s.present / s.total) * 100) : 0,
    }));

    const monthlyStats = Array.from(byMonthMap.values())
      .sort((a, b) => b.month.localeCompare(a.month))
      .map((m) => ({
        ...m,
        percentage: m.total ? Math.round((m.present / m.total) * 100) : 0,
      }));

    res.json({
      summary: { total, present, absent, leave, percentage },
      subjectStats,
      monthlyStats,
      records,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
