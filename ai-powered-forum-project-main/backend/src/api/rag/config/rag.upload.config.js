import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { BadRequestError } from '../../../utils/errors/index.js';

const uploadDir = process.env.RAG_UPLOAD_DIR || path.join(process.cwd(), 'uploads', 'rag');

if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const userDir = path.join(uploadDir, String(req.user?.id || 'anonymous'));
    if (!fs.existsSync(userDir)) {
      fs.mkdirSync(userDir, { recursive: true });
    }
    cb(null, userDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    const sanitizedName = file.originalname.replace(/[^a-zA-Z0-9.-]/g, '_');
    cb(null, `${uniqueSuffix}-${sanitizedName}`);
  },
});

const fileFilter = (req, file, cb) => {
  if (
    file.mimetype === 'application/pdf' ||
    file.originalname.toLowerCase().endsWith('.pdf')
  ) {
    cb(null, true);
  } else {
    cb(new BadRequestError('Only PDF files are allowed.'), false);
  }
};

const maxMb = parseInt(process.env.RAG_MAX_UPLOAD_MB, 10) || 10;

export const uploadRagMulter = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: maxMb * 1024 * 1024,
  },
});

export const handleMulterError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return next(new BadRequestError(`File size exceeds limit of ${maxMb}MB`));
    }
    return next(new BadRequestError(`File upload error: ${err.message}`));
  }
  next(err);
};
