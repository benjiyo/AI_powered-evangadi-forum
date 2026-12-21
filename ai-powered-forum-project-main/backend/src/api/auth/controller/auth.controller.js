import { StatusCodes } from 'http-status-codes';
import {
  registerService,
  loginService,
  getProfileService,
  updateProfileService,
  updateAvatarService,
  getOAuthProvidersStatus,
  getGoogleAuthUrl,
  handleGoogleCallback,
  getGitHubAuthUrl,
  handleGitHubCallback,
} from '../service/auth.service.js';
import { BadRequestError } from '../../../utils/errors/index.js';

const getBackendBaseUrl = req =>
  (process.env.BACKEND_URL || `${req.protocol}://${req.get('host')}`).replace(
    /\/+$/,
    ''
  );

const getFrontendBaseUrl = () =>
  (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '');

export const registerController = async (req, res, next) => {
  try {
    const { firstName, lastName, email, password } = req.body;
    const newUser = await registerService({
      firstName,
      lastName,
      email,
      password,
    });

    res.status(StatusCodes.CREATED).json({
      success: true,
      message: 'User registered successfully.',
      user: newUser,
    });
  } catch (error) {
    next(error);
  }
};

export const loginController = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const authResult = await loginService({ email, password });

    res.status(StatusCodes.OK).json({
      success: true,
      message: 'Login successful.',
      user: authResult.user,
      token: authResult.token,
    });
  } catch (error) {
    next(error);
  }
};

export const getMeController = async (req, res, next) => {
  try {
    const user = await getProfileService(req.user.id);
    res.status(StatusCodes.OK).json({
      success: true,
      user,
    });
  } catch (error) {
    next(error);
  }
};

export const updateProfileController = async (req, res, next) => {
  try {
    const { firstName, lastName, bio } = req.body;
    const result = await updateProfileService(req.user.id, {
      firstName,
      lastName,
      bio,
    });

    res.status(StatusCodes.OK).json({
      success: true,
      message: 'Profile updated successfully.',
      user: result.user,
      token: result.token,
    });
  } catch (error) {
    next(error);
  }
};

export const uploadAvatarController = async (req, res, next) => {
  try {
    if (!req.file) {
      throw new BadRequestError('Please select an image file to upload.');
    }
    const avatarUrl = `/uploads/avatars/${req.user.id}/${req.file.filename}`;
    const result = await updateAvatarService(req.user.id, avatarUrl);

    res.status(StatusCodes.OK).json({
      success: true,
      message: 'Profile picture updated successfully.',
      user: result.user,
      token: result.token,
    });
  } catch (error) {
    next(error);
  }
};

export const getOAuthProvidersController = (req, res) => {
  res.status(StatusCodes.OK).json({
    success: true,
    providers: getOAuthProvidersStatus(),
  });
};

export const googleAuthStartController = (req, res, next) => {
  try {
    const url = getGoogleAuthUrl(getBackendBaseUrl(req));
    res.redirect(url);
  } catch (error) {
    const frontendUrl = getFrontendBaseUrl();
    res.redirect(
      `${frontendUrl}/auth?oauthError=${encodeURIComponent(error.message)}`
    );
  }
};

export const googleAuthCallbackController = async (req, res) => {
  const frontendUrl = getFrontendBaseUrl();
  try {
    const { code, state, error } = req.query;
    if (error || !code) {
      throw new BadRequestError(error || 'Google login was cancelled.');
    }
    const { token } = await handleGoogleCallback({
      code,
      state,
      backendBaseUrl: getBackendBaseUrl(req),
    });
    res.redirect(`${frontendUrl}/auth?token=${encodeURIComponent(token)}`);
  } catch (err) {
    res.redirect(
      `${frontendUrl}/auth?oauthError=${encodeURIComponent(err.message)}`
    );
  }
};

export const githubAuthStartController = (req, res) => {
  try {
    const url = getGitHubAuthUrl(getBackendBaseUrl(req));
    res.redirect(url);
  } catch (error) {
    const frontendUrl = getFrontendBaseUrl();
    res.redirect(
      `${frontendUrl}/auth?oauthError=${encodeURIComponent(error.message)}`
    );
  }
};

export const githubAuthCallbackController = async (req, res) => {
  const frontendUrl = getFrontendBaseUrl();
  try {
    const { code, state, error } = req.query;
    if (error || !code) {
      throw new BadRequestError(error || 'GitHub login was cancelled.');
    }
    const { token } = await handleGitHubCallback({
      code,
      state,
      backendBaseUrl: getBackendBaseUrl(req),
    });
    res.redirect(`${frontendUrl}/auth?token=${encodeURIComponent(token)}`);
  } catch (err) {
    res.redirect(
      `${frontendUrl}/auth?oauthError=${encodeURIComponent(err.message)}`
    );
  }
};
