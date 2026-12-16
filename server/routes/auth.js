const express = require('express');
const { protect } = require('../middleware/auth');
const { uploadAvatar } = require('../middleware/upload');
const auth = require('../controllers/authController');

const router = express.Router();

router.post('/register', auth.registerStudent);
router.post('/login', auth.loginStudent);
router.post('/admin-login', auth.loginAdmin);
router.post('/admin-register', auth.registerAdmin);
router.post('/setup-admin', auth.setupFirstAdmin);
router.get('/me', protect, auth.getMe);
router.put('/profile', protect, auth.updateProfile);
router.post('/avatar', protect, uploadAvatar.single('avatar'), auth.uploadAvatar);
router.get('/avatar/:filename', auth.serveAvatar);
router.put('/change-password', protect, auth.changePassword);

module.exports = router;
