import express from 'express';
import { authenticateUser } from '../../../middleware/authentication.js';
import { createAnswerController } from '../controller/answer.controller.js';
import { createAnswerValidation } from '../validations/answer.validation.js';

const router = express.Router();

router.post(
  '/',
  authenticateUser,
  createAnswerValidation,
  createAnswerController
);

export default router;
