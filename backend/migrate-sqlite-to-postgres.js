const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { Pool } = require('pg');

const databaseConfig = process.env.DATABASE_URL
  ? { connectionString: process.env.DATABASE_URL }
  : {
      host: process.env.DB_HOST,
      port: Number(process.env.DB_PORT || 5432),
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      database: process.env.DB_NAME
    };
if (!databaseConfig.connectionString && (!databaseConfig.host || !databaseConfig.user || !databaseConfig.database)) {
  throw new Error('请在 .env 中配置 DATABASE_URL，或配置 DB_HOST、DB_PORT、DB_USER、DB_PASSWORD 和 DB_NAME。');
}

const sqlite = new DatabaseSync(path.join(__dirname, 'data', 'employees.sqlite'), { readOnly: true });
const postgres = new Pool(databaseConfig);

async function migrate() {
  const rows = sqlite.prepare('SELECT * FROM employees').all();
  const client = await postgres.connect();
  try {
    await client.query('BEGIN');
    await client.query(`CREATE TABLE IF NOT EXISTS employees (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      title TEXT NOT NULL DEFAULT '',
      gender TEXT NOT NULL DEFAULT '未知',
      current_site TEXT NOT NULL DEFAULT '',
      department TEXT NOT NULL DEFAULT '',
      group_key TEXT NOT NULL DEFAULT 'dev1',
      english_role TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      photo TEXT NOT NULL DEFAULT '',
      details JSONB NOT NULL DEFAULT '["","","","","","","",""]'::jsonb,
      skills JSONB NOT NULL DEFAULT '[]'::jsonb,
      name_ja TEXT NOT NULL DEFAULT '',
      title_ja TEXT NOT NULL DEFAULT '',
      bio_ja TEXT NOT NULL DEFAULT '',
      details_ja JSONB NOT NULL DEFAULT '["","","","","","","",""]'::jsonb,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`);
    await client.query("ALTER TABLE employees ADD COLUMN IF NOT EXISTS current_site TEXT NOT NULL DEFAULT ''");

    for (const row of rows) {
      await client.query(`INSERT INTO employees
        (id, name, title, department, group_key, english_role, bio, photo, details, skills, name_ja, title_ja, bio_ja, details_ja, created_at, updated_at)
        VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10::jsonb,$11,$12,$13,$14::jsonb,$15,$16)
        ON CONFLICT (id) DO NOTHING`, [
        row.id, row.name, row.title, row.department, row.group_key, row.english_role, row.bio, row.photo,
        row.details, row.skills, row.name_ja || '', row.title_ja || '', row.bio_ja || '',
        row.details_ja || '["","","","","","","",""]', row.created_at, row.updated_at
      ]);
    }
    await client.query('COMMIT');
    console.log(`已迁移 ${rows.length} 条 SQLite 员工资料（PostgreSQL 中同 ID 的记录已保留）。`);
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    sqlite.close();
    await postgres.end();
  }
}

migrate().catch(async (error) => {
  console.error('SQLite 到 PostgreSQL 迁移失败：', error.message);
  sqlite.close();
  await postgres.end();
  process.exitCode = 1;
});
