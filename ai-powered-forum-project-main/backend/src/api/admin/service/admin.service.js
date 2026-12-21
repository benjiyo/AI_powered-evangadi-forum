import { safeExecute } from '../../../../db/config.js';
import {
  BadRequestError,
  NotFoundError,
} from '../../../utils/errors/index.js';

export const getAdminStatsService = async () => {
  const [userStats] = await safeExecute(
    `SELECT
      COUNT(*) AS totalUsers,
      SUM(CASE WHEN role = 'admin' THEN 1 ELSE 0 END) AS totalAdmins,
      SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) AS activeUsers,
      SUM(CASE WHEN is_active = 0 THEN 1 ELSE 0 END) AS suspendedUsers
     FROM users`,
    []
  );
  const [questionStats] = await safeExecute(
    'SELECT COUNT(*) AS totalQuestions FROM questions',
    []
  );
  const [answerStats] = await safeExecute(
    'SELECT COUNT(*) AS totalAnswers FROM answers',
    []
  );
  const [docStats] = await safeExecute(
    'SELECT COUNT(*) AS totalDocuments FROM documents',
    []
  );
  const [chatStats] = await safeExecute(
    'SELECT COUNT(*) AS totalChatMessages FROM chat_messages',
    []
  );

  return {
    totalUsers: Number(userStats?.totalUsers) || 0,
    totalAdmins: Number(userStats?.totalAdmins) || 0,
    activeUsers: Number(userStats?.activeUsers) || 0,
    suspendedUsers: Number(userStats?.suspendedUsers) || 0,
    totalQuestions: Number(questionStats?.totalQuestions) || 0,
    totalAnswers: Number(answerStats?.totalAnswers) || 0,
    totalDocuments: Number(docStats?.totalDocuments) || 0,
    totalChatMessages: Number(chatStats?.totalChatMessages) || 0,
  };
};

export const listAdminUsersService = async ({ search } = {}) => {
  let whereSql = '';
  const params = [];
  if (search && search.trim()) {
    const term = `%${search.trim()}%`;
    whereSql =
      'WHERE u.first_name LIKE ? OR u.last_name LIKE ? OR u.email LIKE ?';
    params.push(term, term, term);
  }

  const sql = `
    SELECT
      u.user_id AS id,
      u.first_name AS firstName,
      u.last_name AS lastName,
      u.email,
      u.avatar_url AS avatarUrl,
      u.role,
      u.is_active AS isActive,
      u.auth_provider AS authProvider,
      u.created_at AS createdAt,
      COALESCE(q.questionCount, 0) AS questionCount,
      COALESCE(a.answerCount, 0) AS answerCount,
      COALESCE(d.documentCount, 0) AS documentCount
    FROM users u
    LEFT JOIN (
      SELECT user_id, COUNT(*) AS questionCount FROM questions GROUP BY user_id
    ) q ON u.user_id = q.user_id
    LEFT JOIN (
      SELECT user_id, COUNT(*) AS answerCount FROM answers GROUP BY user_id
    ) a ON u.user_id = a.user_id
    LEFT JOIN (
      SELECT user_id, COUNT(*) AS documentCount FROM documents GROUP BY user_id
    ) d ON u.user_id = d.user_id
    ${whereSql}
    ORDER BY u.created_at DESC
    LIMIT 200
  `;
  const rows = await safeExecute(sql, params);
  return rows.map(r => ({
    id: r.id,
    firstName: r.firstName,
    lastName: r.lastName,
    email: r.email,
    avatarUrl: r.avatarUrl || null,
    role: r.role || 'user',
    isActive: r.isActive !== 0,
    authProvider: r.authProvider || 'local',
    createdAt: r.createdAt,
    questionCount: Number(r.questionCount) || 0,
    answerCount: Number(r.answerCount) || 0,
    documentCount: Number(r.documentCount) || 0,
  }));
};

export const updateAdminUserService = async ({
  targetUserId,
  actingAdminId,
  role,
  isActive,
}) => {
  const rows = await safeExecute(
    'SELECT user_id, role, is_active FROM users WHERE user_id = ? LIMIT 1',
    [targetUserId]
  );
  if (!rows || rows.length === 0) {
    throw new NotFoundError('User not found.');
  }

  if (Number(targetUserId) === Number(actingAdminId)) {
    if (role && role !== 'admin') {
      throw new BadRequestError('You cannot demote your own admin account.');
    }
    if (isActive === false) {
      throw new BadRequestError('You cannot suspend your own account.');
    }
  }

  const updates = [];
  const params = [];

  if (role !== undefined) {
    if (!['user', 'admin'].includes(role)) {
      throw new BadRequestError("Role must be 'user' or 'admin'.");
    }
    updates.push('role = ?');
    params.push(role);
  }

  if (isActive !== undefined) {
    updates.push('is_active = ?');
    params.push(isActive ? 1 : 0);
  }

  if (updates.length === 0) {
    throw new BadRequestError('No valid fields provided for update.');
  }

  params.push(targetUserId);
  await safeExecute(
    `UPDATE users SET ${updates.join(', ')} WHERE user_id = ?`,
    params
  );

  const [updated] = await listAdminUsersService({});
  const found = (await listAdminUsersService({})).find(
    u => Number(u.id) === Number(targetUserId)
  );
  return found || updated;
};

export const deleteAdminUserService = async ({
  targetUserId,
  actingAdminId,
}) => {
  if (Number(targetUserId) === Number(actingAdminId)) {
    throw new BadRequestError('You cannot delete your own account.');
  }
  const rows = await safeExecute(
    'SELECT user_id FROM users WHERE user_id = ? LIMIT 1',
    [targetUserId]
  );
  if (!rows || rows.length === 0) {
    throw new NotFoundError('User not found.');
  }
  await safeExecute('DELETE FROM users WHERE user_id = ?', [targetUserId]);
  return { deletedUserId: Number(targetUserId) };
};
