import { param, query, body } from 'express-validator';
import { validationErrorHandler } from '../../../middleware/validation-handler.js';

export const documentIdParamValidation = [
  param('documentId')
    .isInt({ min: 1 })
    .withMessage('Document ID must be a positive integer'),
  validationErrorHandler,
];

export const searchInDocumentValidation = [
  param('documentId')
    .isInt({ min: 1 })
    .withMessage('Document ID must be a positive integer'),
  query('query')
    .trim()
    .notEmpty()
    .withMessage('Query is required'),
  query('k')
    .optional()
    .isInt({ min: 1, max: 20 })
    .withMessage('k must be an integer between 1 and 20'),
  validationErrorHandler,
];

export const queryDocumentValidation = [
  param('documentId')
    .isInt({ min: 1 })
    .withMessage('Document ID must be a positive integer'),
  body('query')
    .trim()
    .notEmpty()
    .withMessage('Query is required'),
  validationErrorHandler,
];

export const queryAllDocumentsValidation = [
  body('query')
    .trim()
    .notEmpty()
    .withMessage('Query is required'),
  body('k')
    .optional()
    .isInt({ min: 1, max: 12 })
    .withMessage('k must be an integer between 1 and 12'),
  validationErrorHandler,
];
