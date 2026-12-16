const User = require('../models/User');
const AdminInvitation = require('../models/AdminInvitation');
const { signToken } = require('../middleware/auth');
const { isValidEmail, validatePasswordStrength } = require('../utils/validation');
const { getUploadPath, removeUploadedFile } = require('../middleware/upload');
const path = require('path');
const fs = require('fs');

// Public registration is strictly for Student accounts only.
exports.registerStudent = async (req, res, next) => {
  try {
    const { name, email, password, confirmPassword } = req.body;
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

    const normalizedEmail = email.trim().toLowerCase();
    const exists = await User.findOne({ email: normalizedEmail });
    if (exists) {
      return res.status(400).json({ message: 'An account with this email already exists.' });
    }

    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: 'student', // Never trust client-supplied role on public registration
      isActive: true,
      mustChangePassword: false,
      lastLogin: new Date(),
    });

    const token = signToken(user);
    res.status(201).json({ token, user: user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
};

async function authenticateUser(email, password) {
  if (!email?.trim() || !password) {
    return { error: { status: 400, message: 'Email and password are required.' } };
  }
  const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
  if (!user) {
    return { error: { status: 401, message: 'Invalid email or password.' } };
  }
  const valid = await user.comparePassword(password);
  if (!valid) {
    return { error: { status: 401, message: 'Invalid email or password.' } };
  }
  if (user.status === 'suspended') {
    return { error: { status: 403, message: 'Your account has been suspended. Please contact an administrator.' } };
  }
  if (!user.isActive) {
    return { error: { status: 403, message: 'Your account is deactivated. Please contact an administrator.' } };
  }
  return { user };
}

exports.loginStudent = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const { user, error } = await authenticateUser(email, password);
    if (error) return res.status(error.status).json({ message: error.message });

    if (user.role !== 'student') {
      return res.status(403).json({ message: 'Please sign in through the Admin Login portal.' });
    }

    user.lastLogin = new Date();
    await user.save();

    res.json({ token: signToken(user), user: user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
};

exports.loginAdmin = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const { user, error } = await authenticateUser(email, password);
    if (error) return res.status(error.status).json({ message: error.message });

    if (user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied. Admin account required.' });
    }

    user.lastLogin = new Date();
    await user.save();

    res.json({ token: signToken(user), user: user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
};

// Environment-protected one-time setup for the very first admin (useful on hosted deployments).
exports.setupFirstAdmin = async (req, res, next) => {
  try {
    const expectedKey = process.env.ADMIN_SETUP_KEY;
    if (!expectedKey) {
      return res.status(403).json({ message: 'Admin setup endpoint is disabled.' });
    }
    const { setupKey, name, email, password } = req.body;
    if (!setupKey || setupKey !== expectedKey) {
      return res.status(403).json({ message: 'Invalid setup key.' });
    }

    const adminExists = await User.exists({ role: 'admin' });
    if (adminExists) {
      return res.status(403).json({ message: 'An admin account already exists.' });
    }
    if (!name?.trim() || !isValidEmail(email)) {
      return res.status(400).json({ message: 'Valid name and email are required.' });
    }
    const pwErr = validatePasswordStrength(password);
    if (pwErr) {
      return res.status(400).json({ message: pwErr });
    }

    const admin = await User.create({
      name: name.trim(),
      email: email.trim().toLowerCase(),
      password,
      role: 'admin',
      isActive: true,
    });

    res.status(201).json({ message: 'First admin account created.', user: admin.toSafeJSON() });
  } catch (err) {
    next(err);
  }
};

exports.registerAdmin = async (req, res, next) => {
  try {
    const { name, email, password, confirmPassword } = req.body;
    if (!name?.trim() || !email?.trim() || !password || !confirmPassword) {
      return res.status(400).json({ message: 'Full name, email, password, and confirm password are required.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    const pwErr = validatePasswordStrength(password);
    if (pwErr) {
      return res.status(400).json({ message: pwErr });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ message: 'Passwords do not match.' });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const exists = await User.findOne({ email: normalizedEmail });
    if (exists) {
      return res.status(400).json({ message: 'An account with this email already exists.' });
    }

    const admin = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password,
      role: 'admin',
      isActive: true,
      status: 'active',
      mustChangePassword: false,
    });

    res.status(201).json({
      message: 'Admin account created successfully. You can now sign in.',
      user: admin.toSafeJSON(),
    });
  } catch (err) {
    next(err);
  }
};

exports.getMe = async (req, res) => {
  res.json({ user: req.user.toSafeJSON ? req.user.toSafeJSON() : req.user });
};

exports.updateProfile = async (req, res, next) => {
  try {
    const {
      name,
      email,
      phone,
      department,
      semester,
      avatarUrl,
      dailyGoalTasks,
      weeklyGoalHours,
      notificationPrefs,
    } = req.body;
    if (!name?.trim() || !email?.trim()) {
      return res.status(400).json({ message: 'Name and email are required.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ message: 'Please enter a valid email address.' });
    }
    const normalizedEmail = email.trim().toLowerCase();
    const conflict = await User.findOne({ email: normalizedEmail, _id: { $ne: req.user._id } });
    if (conflict) {
      return res.status(400).json({ message: 'That email is already in use.' });
    }

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    user.name = name.trim();
    user.email = normalizedEmail;
    if (phone !== undefined) user.phone = String(phone).trim();
    if (department !== undefined) user.department = String(department).trim();
    if (semester !== undefined) user.semester = String(semester).trim();
    if (avatarUrl !== undefined) user.avatarUrl = String(avatarUrl).trim();
    if (dailyGoalTasks !== undefined) {
      const n = Number(dailyGoalTasks);
      if (!Number.isNaN(n) && n >= 1 && n <= 50) user.dailyGoalTasks = Math.round(n);
    }
    if (weeklyGoalHours !== undefined) {
      const h = Number(weeklyGoalHours);
      if (!Number.isNaN(h) && h >= 1 && h <= 100) user.weeklyGoalHours = Math.round(h);
    }
    if (notificationPrefs && typeof notificationPrefs === 'object') {
      user.notificationPrefs = {
        assignments: notificationPrefs.assignments !== undefined ? Boolean(notificationPrefs.assignments) : (user.notificationPrefs?.assignments ?? true),
        exams: notificationPrefs.exams !== undefined ? Boolean(notificationPrefs.exams) : (user.notificationPrefs?.exams ?? true),
        announcements: notificationPrefs.announcements !== undefined ? Boolean(notificationPrefs.announcements) : (user.notificationPrefs?.announcements ?? true),
        quizzes: notificationPrefs.quizzes !== undefined ? Boolean(notificationPrefs.quizzes) : (user.notificationPrefs?.quizzes ?? true),
      };
    }
    await user.save();

    res.json({ user: user.toSafeJSON(), message: 'Profile updated successfully.' });
  } catch (err) {
    next(err);
  }
};

exports.uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please select an image file to upload.' });
    }
    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    if (user.avatarUrl && user.avatarUrl.startsWith('/api/auth/avatar/')) {
      const oldName = path.basename(user.avatarUrl);
      removeUploadedFile('avatars', oldName);
    }
    user.avatarUrl = `/api/auth/avatar/${req.file.filename}`;
    await user.save();
    res.json({ user: user.toSafeJSON(), message: 'Profile photo updated.' });
  } catch (err) {
    next(err);
  }
};

exports.serveAvatar = async (req, res, next) => {
  try {
    const filePath = getUploadPath('avatars', req.params.filename);
    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ message: 'Avatar not found.' });
    }
    res.sendFile(filePath);
  } catch (err) {
    next(err);
  }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current and new passwords are required.' });
    }
    const pwErr = validatePasswordStrength(newPassword);
    if (pwErr) {
      return res.status(400).json({ message: pwErr });
    }

    const user = await User.findById(req.user._id).select('+password');
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const matches = await user.comparePassword(currentPassword);
    if (!matches) {
      return res.status(400).json({ message: 'Current password is incorrect.' });
    }

    user.password = newPassword;
    user.mustChangePassword = false;
    await user.save();

    res.json({ message: 'Password updated successfully.', user: user.toSafeJSON() });
  } catch (err) {
    next(err);
  }
};
