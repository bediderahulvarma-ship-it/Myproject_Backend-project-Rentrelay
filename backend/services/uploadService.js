const fs = require('fs');
const fsp = require('fs/promises');
const path = require('path');
const crypto = require('crypto');
const multer = require('multer');
const ApiError = require('../utils/ApiError');

const UPLOADS_ROOT = path.resolve(__dirname, '..', 'uploads');
const ALLOWED_FOLDERS = new Set(['equipment', 'handovers', 'damage-reports']);
const ALLOWED_EXTENSIONS = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

/**
 * Ensure the controlled upload directories exist asynchronously.
 */
async function ensureUploadDirectories() {
  await fsp.mkdir(UPLOADS_ROOT, { recursive: true });
  for (const folder of ALLOWED_FOLDERS) {
    await fsp.mkdir(path.join(UPLOADS_ROOT, folder), { recursive: true });
  }
}

/**
 * Resolve a safe destination directory inside UPLOADS_ROOT.
 */
function resolveSafeUploadFolder(folder) {
  if (!ALLOWED_FOLDERS.has(folder)) {
    throw new ApiError(400, 'Invalid upload destination.');
  }
  return path.join(UPLOADS_ROOT, folder);
}

/**
 * Verify image signature using file Buffer magic bytes (JPEG, PNG, WEBP).
 */
function isValidImageBuffer(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return false;
  }

  // JPEG: FF D8 FF
  const isJpeg = buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  const isPng =
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  // WEBP: "RIFF" .... "WEBP"
  const isWebp =
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  return isJpeg || isPng || isWebp;
}

/**
 * Create a Multer upload middleware bound to a specific controlled subfolder.
 */
function createImageUploader(folder, maxFiles = 5) {
  const targetDir = resolveSafeUploadFolder(folder);
  fs.mkdirSync(targetDir, { recursive: true });

  const storage = multer.diskStorage({
    destination(_req, _file, cb) {
      cb(null, targetDir);
    },
    filename(_req, file, cb) {
      const ext = path.extname(file.originalname || '').toLowerCase();
      const safeExt = ALLOWED_EXTENSIONS.has(ext) ? ext : '.jpg';
      const uniqueName = `${Date.now()}-${crypto.randomUUID()}${safeExt}`;
      cb(null, uniqueName);
    },
  });

  const fileFilter = (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED_MIME_TYPES.has(file.mimetype) || !ALLOWED_EXTENSIONS.has(ext)) {
      return cb(new ApiError(400, 'Only JPG, JPEG, PNG, and WEBP image files are allowed.'));
    }
    return cb(null, true);
  };

  return multer({
    storage,
    fileFilter,
    limits: {
      fileSize: MAX_FILE_SIZE_BYTES,
      files: maxFiles,
    },
  });
}

/**
 * Validate uploaded files on disk using Buffer magic bytes and return public URL paths.
 * Deletes any invalid files asynchronously.
 */
async function finalizeUploadedImages(files, folder) {
  if (!files || files.length === 0) {
    return [];
  }

  const targetDir = resolveSafeUploadFolder(folder);
  const validUrls = [];

  for (const file of files) {
    const safeFileName = path.basename(file.filename);
    const absolutePath = path.resolve(targetDir, safeFileName);

    // Prevent directory traversal outside the controlled target directory
    if (!absolutePath.startsWith(targetDir + path.sep)) {
      throw new ApiError(400, 'Invalid uploaded file path.');
    }

    const handle = await fsp.open(absolutePath, 'r');
    const headerBuffer = Buffer.alloc(16);
    try {
      await handle.read(headerBuffer, 0, 16, 0);
    } finally {
      await handle.close();
    }

    if (!isValidImageBuffer(headerBuffer)) {
      await safeDeleteFiles(files);
      throw new ApiError(400, 'Uploaded file content does not match a valid image format.');
    }

    validUrls.push(`/uploads/${folder}/${safeFileName}`);
  }

  return validUrls;
}

/**
 * Safely delete uploaded files by Multer file objects or stored /uploads/... URLs.
 */
async function safeDeleteFiles(fileOrUrlList = []) {
  for (const item of fileOrUrlList) {
    try {
      let targetPath = null;
      if (typeof item === 'string' && item.startsWith('/uploads/')) {
        const relative = item.replace(/^\/uploads\//, '');
        const resolved = path.resolve(UPLOADS_ROOT, relative);
        if (resolved.startsWith(UPLOADS_ROOT + path.sep)) {
          targetPath = resolved;
        }
      } else if (item && item.path) {
        const resolved = path.resolve(item.path);
        if (resolved.startsWith(UPLOADS_ROOT + path.sep)) {
          targetPath = resolved;
        }
      }

      if (targetPath) {
        await fsp.unlink(targetPath).catch((err) => {
          if (err.code !== 'ENOENT') {
            console.warn('[UploadService] Could not remove file:', err.message);
          }
        });
      }
    } catch (err) {
      console.warn('[UploadService] Cleanup warning:', err.message);
    }
  }
}

module.exports = {
  UPLOADS_ROOT,
  ensureUploadDirectories,
  createImageUploader,
  finalizeUploadedImages,
  safeDeleteFiles,
};
