require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');

(async () => {
  try {
    if (!process.env.MONGO_URI) {
      console.error('Error: MONGO_URI is missing in server/.env');
      process.exit(1);
    }

    const name = (process.env.ADMIN_NAME || 'StudyDesk Admin').trim();
    const email = (process.env.ADMIN_EMAIL || 'admin@studydesk.com').trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD || 'Admin@123';

    if (password.length < 6) {
      console.error('Error: ADMIN_PASSWORD must be at least 6 characters.');
      process.exit(1);
    }

    await mongoose.connect(process.env.MONGO_URI);

    const existing = await User.findOne({ email });
    if (existing) {
      if (existing.role !== 'admin') {
        console.error(`Error: Email "${email}" already belongs to a non-admin account.`);
        process.exit(1);
      }
      console.log(`Admin account already exists for ${email}. No changes made.`);
      process.exit(0);
    }

    await User.create({ name, email, password, role: 'admin', isActive: true });
    console.log(`Admin account created successfully: ${email}`);
    process.exit(0);
  } catch (err) {
    console.error('Failed to create admin:', err.message);
    process.exit(1);
  }
})();
