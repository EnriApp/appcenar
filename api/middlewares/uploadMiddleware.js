import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { env } from '../config/env.js';

if (!fs.existsSync(env.uploadsDir)) {
  fs.mkdirSync(env.uploadsDir, { recursive: true });
}

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, env.uploadsDir);
  },
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '.png').toLowerCase() || '.png';
    const safeExt = ['.jpg', '.jpeg', '.png', '.webp', '.gif'].includes(ext) ? ext : '.png';
    const uniqueName = `${Date.now()}-${crypto.randomBytes(6).toString('hex')}${safeExt}`;
    cb(null, uniqueName);
  },
});

export const uploadImage = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024,
  },
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      cb(new Error('Only image files (jpeg, png, webp, gif) are allowed.'));
      return;
    }
    cb(null, true);
  },
});

export function extractSingleFile(req) {
  if (req.file) return req.file;
  if (Array.isArray(req.files) && req.files.length > 0) {
    return req.files[0];
  }
  if (req.files && !Array.isArray(req.files)) {
    const firstKey = Object.keys(req.files)[0];
    if (firstKey && req.files[firstKey]?.length > 0) {
      return req.files[firstKey][0];
    }
  }
  return undefined;
}

export function getUploadedFileUrl(file) {
  if (!file) return '';
  return `/uploads/${file.filename}`;
}

export function removeUploadedFileIfLocal(fileUrl) {
  if (!fileUrl || !fileUrl.startsWith('/uploads/')) return;
  const fileName = path.basename(fileUrl);
  const resolved = path.resolve(env.uploadsDir, fileName);
  if (!resolved.startsWith(env.uploadsDir + path.sep)) return;
  if (fs.existsSync(resolved)) {
    try {
      fs.unlinkSync(resolved);
    } catch {
      // Ignore file removal failure
    }
  }
}
