require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');

const app = express();
const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin) return callback(null, true);
    if (allowedOrigins.length === 0 || allowedOrigins.includes('*') || allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    if (process.env.NODE_ENV !== 'production' && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
      return callback(null, true);
    }
    return callback(new Error('Not allowed by CORS'));
  },
}));
app.use(express.json({ limit: '5mb' }));
app.use(async (req, res, next) => { try { await connectDB(); next(); } catch (e) { next(e); } });

app.get('/', (req, res) => res.json({ status: 'StudyDesk API running' }));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api/announcements', require('./routes/announcements'));
app.use('/api/feedback', require('./routes/feedback'));
[
  'subjects',
  'assignments',
  'tasks',
  'notes',
  'calendar',
  'focus',
  'materials',
  'quizzes',
  'timetable',
  'attendance',
  'exams',
  'notifications',
  'analytics',
  'bookmarks',
].forEach((n) => app.use('/api/' + n, require('./routes/' + n)));
app.use(require('./middleware/error'));

// On Vercel or when imported for tests, export app; when run directly, listen on a port.
if (require.main === module && !process.env.VERCEL) {
  app.listen(process.env.PORT || 5000, () => console.log('API on port ' + (process.env.PORT || 5000)));
}
module.exports = app;
