const { Schema, model } = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new Schema({
  name: { type: String, required: [true, 'Name is required'], trim: true },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email address'],
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters'],
    select: false,
  },
  role: { type: String, enum: ['student', 'admin'], default: 'student' },
  isActive: { type: Boolean, default: true },
  status: { type: String, enum: ['active', 'inactive', 'suspended'], default: 'active' },
  mustChangePassword: { type: Boolean, default: false },
  phone: { type: String, trim: true, default: '' },
  department: { type: String, trim: true, default: '' },
  semester: { type: String, trim: true, default: '' },
  avatarUrl: { type: String, trim: true, default: '' },
  dailyGoalTasks: { type: Number, default: 3, min: 1, max: 50 },
  weeklyGoalHours: { type: Number, default: 10, min: 1, max: 100 },
  notificationPrefs: {
    assignments: { type: Boolean, default: true },
    exams: { type: Boolean, default: true },
    announcements: { type: Boolean, default: true },
    quizzes: { type: Boolean, default: true },
  },
  lastLogin: { type: Date },
}, { timestamps: true });

userSchema.pre('save', async function onSave(next) {
  if (this.isModified('status') && !this.isModified('isActive')) {
    this.isActive = this.status === 'active';
  } else if (this.isModified('isActive') && !this.isModified('status')) {
    this.status = this.isActive ? 'active' : (this.status === 'suspended' ? 'suspended' : 'inactive');
  }
  if (!this.isModified('password')) return next();
  this.password = await bcrypt.hash(this.password, 10);
  next();
});

userSchema.methods.comparePassword = function comparePassword(candidate) {
  return bcrypt.compare(candidate, this.password);
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  const status = this.status || (this.isActive ? 'active' : 'inactive');
  return {
    _id: this._id,
    name: this.name,
    email: this.email,
    role: this.role,
    isActive: Boolean(this.isActive),
    status,
    mustChangePassword: Boolean(this.mustChangePassword),
    phone: this.phone || '',
    department: this.department || '',
    semester: this.semester || '',
    avatarUrl: this.avatarUrl || '',
    dailyGoalTasks: this.dailyGoalTasks || 3,
    weeklyGoalHours: this.weeklyGoalHours || 10,
    notificationPrefs: this.notificationPrefs || {
      assignments: true,
      exams: true,
      announcements: true,
      quizzes: true,
    },
    lastLogin: this.lastLogin,
    createdAt: this.createdAt,
    updatedAt: this.updatedAt,
  };
};

module.exports = model('User', userSchema);
