import { safeExecute } from '../../../../db/config.js';
import {
  BadRequestError,
  NotFoundError,
} from '../../../utils/errors/index.js';

const slugify = text =>
  text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);

export const listChatRoomsService = async () => {
  const sql = `
    SELECT
      r.room_id AS id,
      r.slug,
      r.name,
      r.description,
      r.created_at AS createdAt,
      COALESCE(m.messageCount, 0) AS messageCount,
      m.lastMessageAt
    FROM chat_rooms r
    LEFT JOIN (
      SELECT
        room_id,
        COUNT(*) AS messageCount,
        MAX(created_at) AS lastMessageAt
      FROM chat_messages
      GROUP BY room_id
    ) m ON r.room_id = m.room_id
    ORDER BY r.room_id ASC
  `;
  const rows = await safeExecute(sql, []);
  return rows.map(r => ({
    id: r.id,
    slug: r.slug,
    name: r.name,
    description: r.description || '',
    createdAt: r.createdAt,
    messageCount: Number(r.messageCount) || 0,
    lastMessageAt: r.lastMessageAt || null,
  }));
};

export const createChatRoomService = async ({ name, description, userId }) => {
  const cleanName = (name || '').trim();
  if (cleanName.length < 3 || cleanName.length > 120) {
    throw new BadRequestError('Topic name must be between 3 and 120 characters.');
  }
  const baseSlug = slugify(cleanName) || 'topic';
  const slug = `${baseSlug}-${Date.now().toString(36).slice(-4)}`;

  const result = await safeExecute(
    'INSERT INTO chat_rooms (slug, name, description, created_by) VALUES (?, ?, ?, ?)',
    [slug, cleanName, (description || '').trim().slice(0, 500) || null, userId]
  );

  const rows = await safeExecute(
    'SELECT room_id AS id, slug, name, description, created_at AS createdAt FROM chat_rooms WHERE room_id = ? LIMIT 1',
    [result.insertId]
  );
  return {
    ...rows[0],
    messageCount: 0,
    lastMessageAt: null,
  };
};

export const getRoomMessagesService = async roomId => {
  const roomRows = await safeExecute(
    'SELECT room_id AS id, slug, name, description FROM chat_rooms WHERE room_id = ? LIMIT 1',
    [roomId]
  );
  if (!roomRows || roomRows.length === 0) {
    throw new NotFoundError('Chat topic not found.');
  }

  const sql = `
    SELECT
      cm.message_id AS id,
      cm.room_id AS roomId,
      cm.content,
      cm.created_at AS createdAt,
      u.user_id AS senderId,
      u.first_name AS senderFirstName,
      u.last_name AS senderLastName,
      u.avatar_url AS senderAvatarUrl,
      u.role AS senderRole
    FROM chat_messages cm
    JOIN users u ON cm.user_id = u.user_id
    WHERE cm.room_id = ?
    ORDER BY cm.created_at ASC, cm.message_id ASC
    LIMIT 200
  `;
  const rows = await safeExecute(sql, [roomId]);

  return {
    room: roomRows[0],
    messages: rows.map(m => ({
      id: m.id,
      roomId: m.roomId,
      content: m.content,
      createdAt: m.createdAt,
      sender: {
        id: m.senderId,
        firstName: m.senderFirstName,
        lastName: m.senderLastName,
        avatarUrl: m.senderAvatarUrl || null,
        role: m.senderRole || 'user',
      },
    })),
  };
};

export const postRoomMessageService = async ({ roomId, userId, content }) => {
  const cleanContent = (content || '').trim();
  if (!cleanContent) {
    throw new BadRequestError('Message cannot be empty.');
  }
  if (cleanContent.length > 2000) {
    throw new BadRequestError('Message cannot exceed 2000 characters.');
  }

  const roomRows = await safeExecute(
    'SELECT room_id FROM chat_rooms WHERE room_id = ? LIMIT 1',
    [roomId]
  );
  if (!roomRows || roomRows.length === 0) {
    throw new NotFoundError('Chat topic not found.');
  }

  const result = await safeExecute(
    'INSERT INTO chat_messages (room_id, user_id, content) VALUES (?, ?, ?)',
    [roomId, userId, cleanContent]
  );

  const rows = await safeExecute(
    `SELECT
      cm.message_id AS id,
      cm.room_id AS roomId,
      cm.content,
      cm.created_at AS createdAt,
      u.user_id AS senderId,
      u.first_name AS senderFirstName,
      u.last_name AS senderLastName,
      u.avatar_url AS senderAvatarUrl,
      u.role AS senderRole
     FROM chat_messages cm
     JOIN users u ON cm.user_id = u.user_id
     WHERE cm.message_id = ?
     LIMIT 1`,
    [result.insertId]
  );
  const m = rows[0];
  return {
    id: m.id,
    roomId: m.roomId,
    content: m.content,
    createdAt: m.createdAt,
    sender: {
      id: m.senderId,
      firstName: m.senderFirstName,
      lastName: m.senderLastName,
      avatarUrl: m.senderAvatarUrl || null,
      role: m.senderRole || 'user',
    },
  };
};
