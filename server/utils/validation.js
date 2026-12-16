const EMAIL_REGEX = /^\S+@\S+\.\S+$/;

function isValidEmail(email) {
  return EMAIL_REGEX.test(String(email || '').trim());
}

function validatePasswordStrength(password) {
  const value = String(password || '');
  if (value.length < 6) {
    return 'Password must be at least 6 characters long.';
  }
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    return 'Password must contain at least one letter and one number.';
  }
  return null;
}

module.exports = { isValidEmail, validatePasswordStrength };
