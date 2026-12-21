import jwt from 'jsonwebtoken';
import { safeExecute } from '../../db/config.js';
import {
  ForbiddenError,
  UnauthenticatedError,
} from '../utils/errors/index.js';

const JWT_SECRET = process.env.JWT_SECRET;

if (!JWT_SECRET) {
  throw new Error('JWT_SECRET environment variable is required');
}

export const authenticateUser = (req, res, next) => {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    throw new UnauthenticatedError('Authentication invalid');
  }

  const token = authHeader.split(' ')[1];

  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = {
      id: payload.id,
      firstName: payload.firstName,
      lastName: payload.lastName,
      role: payload.role || 'user',
    };
    next();
  } catch (error) {
    throw new UnauthenticatedError('Authentication invalid');
  }
};

export const requireAdmin = async (req, res, next) => {
  try {
    const rows = await safeExecute(
      'SELECT role, is_active FROM users WHERE user_id = ? LIMIT 1',
      [req.user?.id]
    );
    if (!rows || rows.length === 0 || rows[0].is_active === 0) {
      throw new UnauthenticatedError('Account is inactive or not found');
    }
    if (rows[0].role !== 'admin') {
      throw new ForbiddenError('Administrator access is required');
    }
    req.user.role = 'admin';
    next();
  } catch (err) {
    next(err);
  }
};
