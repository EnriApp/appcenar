import { validationResult } from 'express-validator';
import {
  extractSingleFile,
  getUploadedFileUrl,
  removeUploadedFileIfLocal,
} from './uploadMiddleware.js';

export function handleValidationErrors(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    const uploadedFile = extractSingleFile(req);
    if (uploadedFile) {
      removeUploadedFileIfLocal(getUploadedFileUrl(uploadedFile));
    }
    res.status(400).json({
      message: errors.array()[0]?.msg || 'Validation error.',
      errors: errors.array().map((err) => ({
        field: 'path' in err ? err.path : undefined,
        message: err.msg,
      })),
    });
    return;
  }
  next();
}
