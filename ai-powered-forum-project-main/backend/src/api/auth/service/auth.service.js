import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { safeExecute } from '../../../../db/config.js';
import {
  BadRequestError,
  NotFoundError,
  ServiceUnavailableError,
  UnauthenticatedError,
} from '../../../utils/errors/index.js';

const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '1d';

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is required');
}

const normalizeEmail = email => email.trim().toLowerCase();

const formatUser = row => ({
  id: row.user_id,
  firstName: row.first_name,
  lastName: row.last_name,
  email: row.email,
  avatarUrl: row.avatar_url || null,
  bio: row.bio || '',
  role: row.role || 'user',
  isActive: row.is_active !== 0,
  authProvider: row.auth_provider || 'local',
  createdAt: row.created_at || null,
});

const signAuthToken = user => {
  const payload = {
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    role: user.role || 'user',
  };
  return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN });
};

const shouldAutoPromoteAdmin = email => {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  return Boolean(adminEmail && normalizeEmail(email) === adminEmail);
};

/**
 * Checks if a user exists by email.
 */
export const checkUserExists = async email => {
  const normalizedEmail = normalizeEmail(email);
  const sql = 'SELECT user_id FROM users WHERE email = ? LIMIT 1';
  const rows = await safeExecute(sql, [normalizedEmail]);
  return rows.length > 0;
};

/**
 * Registers a new user in the database.
 */
export const registerService = async ({
  firstName,
  lastName,
  email,
  password,
}) => {
  const normalizedEmail = normalizeEmail(email);
  const userExists = await checkUserExists(normalizedEmail);
  if (userExists) {
    throw new BadRequestError('User already exists with this email.');
  }

  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(password, salt);
  const role = shouldAutoPromoteAdmin(normalizedEmail) ? 'admin' : 'user';

  const sql =
    'INSERT INTO users (first_name, last_name, email, password_hash, role, auth_provider) VALUES (?, ?, ?, ?, ?, ?)';
  let result;
  try {
    result = await safeExecute(sql, [
      firstName,
      lastName,
      normalizedEmail,
      hashedPassword,
      role,
      'local',
    ]);
  } catch (error) {
    if (error?.code === 'ER_DUP_ENTRY') {
      throw new BadRequestError('User already exists with this email.');
    }
    throw error;
  }

  return {
    id: result.insertId,
    firstName,
    lastName,
    email: normalizedEmail,
    avatarUrl: null,
    bio: '',
    role,
    isActive: true,
    authProvider: 'local',
  };
};

/**
 * Authenticates a user with email & password and generates a JWT token.
 */
export const loginService = async ({ email, password }) => {
  const normalizedEmail = normalizeEmail(email);
  const sql = `
    SELECT user_id, first_name, last_name, email, password_hash, avatar_url, bio, role, is_active, auth_provider, created_at
    FROM users
    WHERE email = ?
    LIMIT 1
  `;
  const rows = await safeExecute(sql, [normalizedEmail]);

  if (rows.length === 0) {
    throw new UnauthenticatedError('Invalid email or password');
  }

  const row = rows[0];
  if (row.is_active === 0) {
    throw new UnauthenticatedError(
      'This account has been suspended by an administrator.'
    );
  }

  if (!row.password_hash) {
    throw new UnauthenticatedError(
      `This account uses ${row.auth_provider || 'social'} sign-in. Please continue with ${row.auth_provider || 'your social provider'}.`
    );
  }

  const isMatch = await bcrypt.compare(password, row.password_hash);
  if (!isMatch) {
    throw new UnauthenticatedError('Invalid email or password');
  }

  const user = formatUser(row);
  const token = signAuthToken(user);

  return { user, token };
};

/**
 * Fetches the current user's profile.
 */
export const getProfileService = async userId => {
  const rows = await safeExecute(
    `SELECT user_id, first_name, last_name, email, avatar_url, bio, role, is_active, auth_provider, created_at
     FROM users WHERE user_id = ? LIMIT 1`,
    [userId]
  );
  if (!rows || rows.length === 0) {
    throw new NotFoundError('User not found');
  }
  return formatUser(rows[0]);
};

/**
 * Updates firstName, lastName, and bio for the current user.
 */
export const updateProfileService = async (
  userId,
  { firstName, lastName, bio }
) => {
  await safeExecute(
    'UPDATE users SET first_name = ?, last_name = ?, bio = ? WHERE user_id = ?',
    [firstName.trim(), lastName.trim(), bio ? bio.trim() : null, userId]
  );
  const user = await getProfileService(userId);
  const token = signAuthToken(user);
  return { user, token };
};

/**
 * Updates the user's avatar URL.
 */
export const updateAvatarService = async (userId, avatarUrl) => {
  await safeExecute('UPDATE users SET avatar_url = ? WHERE user_id = ?', [
    avatarUrl,
    userId,
  ]);
  const user = await getProfileService(userId);
  const token = signAuthToken(user);
  return { user, token };
};

// ---------------------------------------------------------------------------
// OAuth 2.0 (Google & GitHub)
// ---------------------------------------------------------------------------

export const getOAuthProvidersStatus = () => ({
  google: Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
  ),
  github: Boolean(
    process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET
  ),
});

const createOAuthState = provider =>
  jwt.sign(
    { provider, nonce: crypto.randomBytes(12).toString('hex') },
    JWT_SECRET,
    { expiresIn: '10m' }
  );

export const verifyOAuthState = (state, expectedProvider) => {
  if (!state) {
    throw new BadRequestError('Missing OAuth state parameter.');
  }
  try {
    const decoded = jwt.verify(state, JWT_SECRET);
    if (decoded.provider !== expectedProvider) {
      throw new BadRequestError('OAuth provider state mismatch.');
    }
  } catch {
    throw new BadRequestError('Invalid or expired OAuth state. Please try again.');
  }
};

const upsertOAuthUser = async ({
  provider,
  providerId,
  email,
  firstName,
  lastName,
  avatarUrl,
}) => {
  const normalizedEmail = normalizeEmail(email);

  let rows = await safeExecute(
    `SELECT user_id, first_name, last_name, email, avatar_url, bio, role, is_active, auth_provider, provider_id, created_at
     FROM users
     WHERE (auth_provider = ? AND provider_id = ?) OR email = ?
     LIMIT 1`,
    [provider, String(providerId), normalizedEmail]
  );

  if (rows.length > 0) {
    const existing = rows[0];
    if (existing.is_active === 0) {
      throw new UnauthenticatedError(
        'This account has been suspended by an administrator.'
      );
    }

    const nextAvatar = existing.avatar_url || avatarUrl || null;
    await safeExecute(
      `UPDATE users
       SET avatar_url = COALESCE(avatar_url, ?),
           provider_id = COALESCE(provider_id, ?)
       WHERE user_id = ?`,
      [nextAvatar, String(providerId), existing.user_id]
    );

    const user = await getProfileService(existing.user_id);
    const token = signAuthToken(user);
    return { user, token };
  }

  const safeFirst = (firstName || 'Forum').trim().slice(0, 50) || 'Forum';
  const safeLast = (lastName || 'Member').trim().slice(0, 50) || 'Member';
  const role = shouldAutoPromoteAdmin(normalizedEmail) ? 'admin' : 'user';

  const insertResult = await safeExecute(
    `INSERT INTO users (first_name, last_name, email, password_hash, avatar_url, role, auth_provider, provider_id)
     VALUES (?, ?, ?, NULL, ?, ?, ?, ?)`,
    [
      safeFirst,
      safeLast,
      normalizedEmail,
      avatarUrl || null,
      role,
      provider,
      String(providerId),
    ]
  );

  const user = await getProfileService(insertResult.insertId);
  const token = signAuthToken(user);
  return { user, token };
};

export const getGoogleAuthUrl = backendBaseUrl => {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new ServiceUnavailableError(
      'Google login is not configured on this server (missing GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).'
    );
  }
  const redirectUri = `${backendBaseUrl}/api/auth/oauth/google/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    access_type: 'online',
    prompt: 'select_account',
    state: createOAuthState('google'),
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
};

export const handleGoogleCallback = async ({ code, state, backendBaseUrl }) => {
  verifyOAuthState(state, 'google');
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new ServiceUnavailableError('Google login is not configured.');
  }

  const redirectUri = `${backendBaseUrl}/api/auth/oauth/google/callback`;
  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: 'authorization_code',
    }),
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new UnauthenticatedError(
      tokenData.error_description || 'Failed to exchange Google authorization code.'
    );
  }

  const userRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  const profile = await userRes.json();
  if (!userRes.ok || !profile.email) {
    throw new UnauthenticatedError('Failed to fetch Google user profile.');
  }

  const nameParts = (profile.name || '').trim().split(/\s+/);
  return upsertOAuthUser({
    provider: 'google',
    providerId: profile.sub,
    email: profile.email,
    firstName: profile.given_name || nameParts[0] || 'Google',
    lastName:
      profile.family_name || nameParts.slice(1).join(' ') || 'User',
    avatarUrl: profile.picture || null,
  });
};

export const getGitHubAuthUrl = backendBaseUrl => {
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new ServiceUnavailableError(
      'GitHub login is not configured on this server (missing GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET).'
    );
  }
  const redirectUri = `${backendBaseUrl}/api/auth/oauth/github/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    scope: 'read:user user:email',
    state: createOAuthState('github'),
  });
  return `https://github.com/login/oauth/authorize?${params.toString()}`;
};

export const handleGitHubCallback = async ({ code, state, backendBaseUrl }) => {
  verifyOAuthState(state, 'github');
  const clientId = process.env.GITHUB_CLIENT_ID;
  const clientSecret = process.env.GITHUB_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    throw new ServiceUnavailableError('GitHub login is not configured.');
  }

  const redirectUri = `${backendBaseUrl}/api/auth/oauth/github/callback`;
  const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      client_id: clientId,
      client_secret: clientSecret,
      code,
      redirect_uri: redirectUri,
    }),
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new UnauthenticatedError(
      tokenData.error_description || 'Failed to exchange GitHub authorization code.'
    );
  }

  const headers = {
    Authorization: `Bearer ${tokenData.access_token}`,
    Accept: 'application/vnd.github+json',
    'User-Agent': 'evangadi-forum-app',
  };

  const userRes = await fetch('https://api.github.com/user', { headers });
  const profile = await userRes.json();
  if (!userRes.ok || !profile.id) {
    throw new UnauthenticatedError('Failed to fetch GitHub user profile.');
  }

  let primaryEmail = profile.email;
  if (!primaryEmail) {
    const emailRes = await fetch('https://api.github.com/user/emails', {
      headers,
    });
    if (emailRes.ok) {
      const emails = await emailRes.json();
      const found =
        emails.find(e => e.primary && e.verified) ||
        emails.find(e => e.verified) ||
        emails[0];
      primaryEmail = found?.email;
    }
  }

  if (!primaryEmail) {
    throw new UnauthenticatedError(
      'GitHub account has no accessible email address.'
    );
  }

  const nameParts = (profile.name || profile.login || 'GitHub User')
    .trim()
    .split(/\s+/);

  return upsertOAuthUser({
    provider: 'github',
    providerId: profile.id,
    email: primaryEmail,
    firstName: nameParts[0] || profile.login || 'GitHub',
    lastName: nameParts.slice(1).join(' ') || 'User',
    avatarUrl: profile.avatar_url || null,
  });
};
