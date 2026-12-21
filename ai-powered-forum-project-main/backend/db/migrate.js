import { db } from './config.js';

const USER_COLUMNS = [
  {
    name: 'avatar_url',
    definition: 'VARCHAR(512) NULL AFTER `password_hash`',
  },
  {
    name: 'bio',
    definition: 'VARCHAR(500) NULL AFTER `avatar_url`',
  },
  {
    name: 'role',
    definition: "ENUM('user', 'admin') NOT NULL DEFAULT 'user' AFTER `bio`",
  },
  {
    name: 'is_active',
    definition: 'TINYINT(1) NOT NULL DEFAULT 1 AFTER `role`',
  },
  {
    name: 'auth_provider',
    definition: "VARCHAR(32) NOT NULL DEFAULT 'local' AFTER `is_active`",
  },
  {
    name: 'provider_id',
    definition: 'VARCHAR(255) NULL AFTER `auth_provider`',
  },
];

const DEFAULT_ROOMS = [
  {
    slug: 'general',
    name: 'General Discussion',
    description: 'Open community chat for introductions, ideas, and daily check-ins.',
  },
  {
    slug: 'technical-help',
    name: 'Technical Help',
    description: 'Quick debugging, code review, and architecture questions.',
  },
  {
    slug: 'study-exams',
    name: 'Study & Exams',
    description: 'Discuss course material, exam prep, and clinical or engineering topics.',
  },
  {
    slug: 'ai-rag',
    name: 'AI & RAG Lab',
    description: 'Share tips on semantic search, PDF knowledge bases, and prompt design.',
  },
];

/**
 * Ensures new user columns, chat tables, default rooms, and optional ADMIN_EMAIL
 * promotion exist without dropping existing data.
 */
export const runStartupMigrations = async () => {
  const dbName = process.env.DB_NAME || 'evangadi_forum';

  const [existingCols] = await db.query(
    `SELECT COLUMN_NAME, IS_NULLABLE
     FROM INFORMATION_SCHEMA.COLUMNS
     WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'users'`,
    [dbName]
  );

  if (existingCols.length > 0) {
    const colMap = new Map(existingCols.map(c => [c.COLUMN_NAME, c]));

    const passwordCol = colMap.get('password_hash');
    if (passwordCol && passwordCol.IS_NULLABLE === 'NO') {
      await db.query(
        'ALTER TABLE `users` MODIFY COLUMN `password_hash` VARCHAR(255) NULL'
      );
    }

    for (const col of USER_COLUMNS) {
      if (!colMap.has(col.name)) {
        await db.query(
          `ALTER TABLE \`users\` ADD COLUMN \`${col.name}\` ${col.definition}`
        );
      }
    }
  }

  await db.query(`
    CREATE TABLE IF NOT EXISTS \`chat_rooms\` (
      \`room_id\` INT AUTO_INCREMENT PRIMARY KEY,
      \`slug\` VARCHAR(100) NOT NULL UNIQUE,
      \`name\` VARCHAR(120) NOT NULL,
      \`description\` VARCHAR(500) NULL,
      \`created_by\` INT NULL,
      \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (\`created_by\`) REFERENCES \`users\`(\`user_id\`) ON DELETE SET NULL,
      INDEX \`idx_chat_rooms_created_at\` (\`created_at\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS \`chat_messages\` (
      \`message_id\` BIGINT AUTO_INCREMENT PRIMARY KEY,
      \`room_id\` INT NOT NULL,
      \`user_id\` INT NOT NULL,
      \`content\` TEXT NOT NULL,
      \`created_at\` TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (\`room_id\`) REFERENCES \`chat_rooms\`(\`room_id\`) ON DELETE CASCADE,
      FOREIGN KEY (\`user_id\`) REFERENCES \`users\`(\`user_id\`) ON DELETE CASCADE,
      INDEX \`idx_chat_messages_room_created\` (\`room_id\`, \`created_at\`)
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
  `);

  const [roomCountRows] = await db.query(
    'SELECT COUNT(*) AS count FROM `chat_rooms`'
  );
  if ((roomCountRows[0]?.count || 0) === 0) {
    for (const room of DEFAULT_ROOMS) {
      await db.query(
        'INSERT IGNORE INTO `chat_rooms` (slug, name, description) VALUES (?, ?, ?)',
        [room.slug, room.name, room.description]
      );
    }
  }

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (adminEmail) {
    await db.query(
      "UPDATE `users` SET role = 'admin' WHERE email = ? AND role != 'admin'",
      [adminEmail]
    );
  }
};
