module.exports = (err, req, res, next) => {
  if (err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: 'Uploaded file exceeds the maximum allowed size.' });
  }
  if (err.name === 'MulterError') {
    return res.status(400).json({ message: err.message || 'File upload error.' });
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'record';
    return res.status(400).json({ message: `A record with this ${field} already exists.` });
  }
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    return res.status(401).json({ message: 'Invalid or expired authentication token.' });
  }
  const bad = err.name === 'ValidationError' || err.name === 'CastError';
  const msg = err.name === 'ValidationError'
    ? Object.values(err.errors).map((e) => e.message).join(', ')
    : err.message;
  res.status(err.statusCode || (bad ? 400 : 500)).json({ message: msg });
};
