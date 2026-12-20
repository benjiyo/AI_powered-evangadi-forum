import fs from 'fs';
import mysql from 'mysql2/promise';

async function initDb() {
  const conn = await mysql.createConnection({
    host: '127.0.0.1',
    user: 'root',
    password: '',
    multipleStatements: true,
  });

  console.log('Connected to MySQL server.');

  await conn.query('CREATE DATABASE IF NOT EXISTS `evangadi_forum` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;');
  console.log('Database evangadi_forum ensured.');

  await conn.changeUser({ database: 'evangadi_forum' });

  const schemaSql = fs.readFileSync('./db/schema.sql', 'utf8');
  await conn.query(schemaSql);
  console.log('Executed schema.sql successfully!');

  const [tables] = await conn.query('SHOW TABLES;');
  console.log('Tables in evangadi_forum:', tables.map(t => Object.values(t)[0]));

  await conn.end();
}

initDb().catch(err => {
  console.error('Database initialization failed:', err);
  process.exit(1);
});
