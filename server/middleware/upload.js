const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const multer = require('multer');

const BASE_UPLOAD_DIR = process.env.VERCEL
  ? path.join(os.tmpdir(), 'studydesk-uploads')
  : path.join(__dirname, '..', 'uploads');

function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const DOC_EXTS = new Set(['.pdf', '.doc', '.docx', '.ppt', '.pptx', '.txt', '.md', '.csv', '.png', '.jpg', '.jpeg', '.webp']);
const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp']);

function makeUploader(folder, { allowedExts = DOC_EXTS, maxSizeMb = 10 } = {}) {
  const destDir = path.join(BASE_UPLOAD_DIR, folder);
  ensureDir(destDir);

  const storage = multer.diskStorage({
    destination(req, file, cb) {
      ensureDir(destDir);
      cb(null, destDir);
    },
    filename(req, file, cb) {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${ext}`;
      cb(null, safeName);
    },
  });

  return multer({
    storage,
    limits: { fileSize: maxSizeMb * 1024 * 1024 },
    fileFilter(req, file, cb) {
      const ext = path.extname(file.originalname || '').toLowerCase();
      if (!allowedExts.has(ext)) {
        const err = new Error(`Unsupported file type (${ext || 'unknown'}). Allowed: ${Array.from(allowedExts).join(', ')}`);
        err.statusCode = 400;
        return cb(err);
      }
      cb(null, true);
    },
  });
}

function getUploadPath(folder, fileName) {
  const cleanName = path.basename(String(fileName || ''));
  if (!cleanName) return null;
  return path.join(BASE_UPLOAD_DIR, folder, cleanName);
}

function removeUploadedFile(folder, fileName) {
  const fullPath = getUploadPath(folder, fileName);
  if (fullPath && fs.existsSync(fullPath)) {
    try {
      fs.unlinkSync(fullPath);
    } catch {
      // ignore cleanup error
    }
  }
}

module.exports = {
  BASE_UPLOAD_DIR,
  getUploadPath,
  removeUploadedFile,
  uploadMaterial: makeUploader('materials', { allowedExts: DOC_EXTS, maxSizeMb: 10 }),
  uploadSubmission: makeUploader('submissions', { allowedExts: DOC_EXTS, maxSizeMb: 10 }),
  uploadAvatar: makeUploader('avatars', { allowedExts: IMAGE_EXTS, maxSizeMb: 2 }),
};
