import express from 'express';
import { authenticateUser } from '../../../middleware/authentication.js';
import {
  uploadRagMulter,
  handleMulterError,
} from '../config/rag.upload.config.js';
import {
  createDocumentController,
  listDocumentsController,
  getDocumentMetaController,
  getDocumentFileController,
  deleteDocumentController,
  searchInDocumentController,
  queryDocumentController,
  queryAllDocumentsController,
} from '../controller/rag.controller.js';
import {
  documentIdParamValidation,
  searchInDocumentValidation,
  queryDocumentValidation,
  queryAllDocumentsValidation,
} from '../validations/rag.validation.js';

const router = express.Router();

// Cross-document RAG query (must come before :documentId routes)
router.post(
  '/documents/query-all',
  authenticateUser,
  queryAllDocumentsValidation,
  queryAllDocumentsController
);

// Specific sub-paths on /documents/:documentId first
router.get(
  '/documents/:documentId/file',
  authenticateUser,
  documentIdParamValidation,
  getDocumentFileController
);

router.get(
  '/documents/:documentId/search',
  authenticateUser,
  searchInDocumentValidation,
  searchInDocumentController
);

router.post(
  '/documents/:documentId/query',
  authenticateUser,
  queryDocumentValidation,
  queryDocumentController
);

router.get(
  '/documents/:documentId',
  authenticateUser,
  documentIdParamValidation,
  getDocumentMetaController
);

router.delete(
  '/documents/:documentId',
  authenticateUser,
  documentIdParamValidation,
  deleteDocumentController
);

router.get('/documents', authenticateUser, listDocumentsController);

router.post(
  '/documents',
  authenticateUser,
  uploadRagMulter.single('file'),
  handleMulterError,
  createDocumentController
);

export default router;
