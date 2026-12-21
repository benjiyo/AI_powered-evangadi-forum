import express from 'express';
import {
  registerController,
  loginController,
  getMeController,
  updateProfileController,
  uploadAvatarController,
  getOAuthProvidersController,
  googleAuthStartController,
  googleAuthCallbackController,
  githubAuthStartController,
  githubAuthCallbackController,
} from '../controller/auth.controller.js';
import {
  registerValidation,
  loginValidation,
  updateProfileValidation,
} from '../validations/auth.validation.js';
import { authenticateUser } from '../../../middleware/authentication.js';
import {
  uploadAvatarMulter,
  handleAvatarMulterError,
} from '../config/avatar.upload.config.js';

const router = express.Router();

router.post('/register', registerValidation, registerController);
router.post('/login', loginValidation, loginController);

// OAuth 2.0 routes
router.get('/oauth/providers', getOAuthProvidersController);
router.get('/oauth/google', googleAuthStartController);
router.get('/oauth/google/callback', googleAuthCallbackController);
router.get('/oauth/github', githubAuthStartController);
router.get('/oauth/github/callback', githubAuthCallbackController);

// Authenticated profile routes
router.get('/me', authenticateUser, getMeController);
router.patch(
  '/profile',
  authenticateUser,
  updateProfileValidation,
  updateProfileController
);
router.post(
  '/profile/avatar',
  authenticateUser,
  uploadAvatarMulter.single('avatar'),
  handleAvatarMulterError,
  uploadAvatarController
);

export default router;
