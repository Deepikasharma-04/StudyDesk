require('dotenv').config();
const mongoose = require('mongoose');
const AdminInvitation = require('./models/AdminInvitation');

function getArg(name) {
  const prefix = `--${name}=`;
  const hit = process.argv.find((a) => a.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : '';
}

(async () => {
  try {
    if (!process.env.MONGO_URI) {
      console.error('Error: MONGO_URI is missing in server/.env');
      process.exit(1);
    }
    const hours = Math.min(Math.max(Number(getArg('hours')) || 24, 1), 720);
    const email = getArg('email').trim().toLowerCase();

    await mongoose.connect(process.env.MONGO_URI);

    const rawCode = AdminInvitation.generateRawCode();
    const codeHash = AdminInvitation.hashCode(rawCode);
    const expiresAt = new Date(Date.now() + hours * 3600 * 1000);

    await AdminInvitation.create({
      codeHash,
      codeHint: rawCode.slice(-4),
      email,
      expiresAt,
    });

    console.log('Single-use Admin Invitation Code generated:');
    console.log(`Code:       ${rawCode}`);
    if (email) console.log(`Restricted: ${email}`);
    console.log(`Expires:    ${expiresAt.toISOString()} (${hours}h)`);
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error('Failed to generate admin invitation:', err.message);
    process.exit(1);
  }
})();
