const { protect } = require('../middleware/auth');
const router = require('../controllers/crud')(require('../models/Subject'), null, { mode: 'shared' });
const express = require('express');
const r = express.Router();
r.use(protect, router);
module.exports = r;
