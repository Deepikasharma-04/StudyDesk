const express = require('express');
const { protect } = require('../middleware/auth');
const crud = require('../controllers/crud')(require('../models/Task'), 'subject', { mode: 'private' });
const r = express.Router();
r.use(protect, crud);
module.exports = r;
