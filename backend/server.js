const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { Pool } = require('pg');
const express = require('express');
const multer = require('multer');
const XLSX = require('xlsx');
const skillRoutes = require('./routes/skillRoutes');
const import9masRoutes = require('./routes/import9masRoutes');
const aiChatRoutes = require('./routes/aiChat');

const root = __dirname;
const frontendRoot = path.resolve(__dirname, '..', 'frontend');
const employeePhotosRoot = path.join(root, 'uploads', 'employees');
const app = express();
app.use(express.json({ limit: '16kb' }));
app.get('/admin', (_req, res) => res.sendFile(path.join(root, 'admin.html')));
app.get('/api/admin/template', (req, res) => {
  const authorization = req.get('authorization') || '';
  const encoded = authorization.match(/^Basic\s+(.+)$/i)?.[1];
  let credentials = '';
  try { credentials = encoded ? Buffer.from(encoded, 'base64').toString('utf8') : ''; } catch {}
  const separator = credentials.indexOf(':');
  const username = separator < 0 ? '' : credentials.slice(0, separator);
  const password = separator < 0 ? '' : credentials.slice(separator + 1);
  if (username !== 'admin' || !process.env.ADMIN_PASSWORD || password !== process.env.ADMIN_PASSWORD) {
    res.set('WWW-Authenticate', 'Basic realm="Employee Admin"');
    return res.status(401).json({ error: '管理员密码错误或未配置。' });
  }

  const rows = [
    ['员工技能自评表（请替换示例员工姓名，并填写技能与熟练度）'],
    ['熟练度填写：☆ 得意，○ 可以独立完成，△ 需要协助，↑ 想学习；空白表示未经验。'],
    [],
    ['カテゴリ', '分類', '技術名', '请替换为员工姓名'],
    ['', '', '', ''],
    ['', '', '', ''],
    ['', '', '', '']
  ];
  const sheet = XLSX.utils.aoa_to_sheet(rows);
  sheet['!cols'] = [{ wch: 20 }, { wch: 20 }, { wch: 28 }, { wch: 24 }];
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheet, '技能自评');
  const buffer = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });
  res.set('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.set('Content-Disposition', 'attachment; filename="employee-skill-template.xlsx"');
  res.send(buffer);
});
// 技能数据使用独立的 skill_db，避免与员工介绍库的 employees 表冲突。
const skillDatabase = new Pool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: 'skill_db'
});
app.locals.dbPool = skillDatabase;
app.use('/api/admin', skillRoutes);
app.use('/api/admin', import9masRoutes);
app.use('/api/ai', aiChatRoutes);
const avatarUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024, files: 1 } });
app.post('/api/v1/employees/:id/photo', (request, response) => {
  avatarUpload.single('photo')(request, response, async (uploadError) => {
    if (uploadError) return sendJson(response, uploadError.code === 'LIMIT_FILE_SIZE' ? 413 : 400, { error: uploadError.code === 'LIMIT_FILE_SIZE' ? '图片不能超过 5 MB。' : '图片上传失败。' });
    try {
      if (!/^EMP\d+$/i.test(request.params.id)) return sendJson(response, 400, { error: '员工编号无效。' });
      if (!request.file) return sendJson(response, 400, { error: '请选择要上传的图片。' });
      const buffer = request.file.buffer;
      let extension;
      if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) extension = 'jpg';
      else if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) extension = 'png';
      else if (buffer.length >= 12 && buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') extension = 'webp';
      else return sendJson(response, 400, { error: '仅支持 JPG、PNG 或 WebP 图片。' });

      const id = request.params.id.toUpperCase();
      const { rows: [current] } = await database.query(selectEmployee, [id]);
      if (!current) return sendJson(response, 404, { error: '没有找到该员工。' });
      await fs.promises.mkdir(employeePhotosRoot, { recursive: true });
      const filename = `${id}-${crypto.randomUUID()}.${extension}`;
      await fs.promises.writeFile(path.join(employeePhotosRoot, filename), buffer, { flag: 'wx' });
      try {
        const photo = `/uploads/employees/${filename}`;
        const { rows: [updated] } = await database.query('UPDATE employees SET photo = $1, updated_at = $2 WHERE id = $3 RETURNING *', [photo, new Date().toISOString(), id]);
        sendJson(response, 200, employeeFromRow(updated));
      } catch (error) {
        await fs.promises.unlink(path.join(employeePhotosRoot, filename)).catch(() => {});
        throw error;
      }
    } catch (error) {
      sendJson(response, error.status || 500, { error: error.message || '头像保存失败。' });
    }
  });
});
const port = Number(process.env.PORT || 3001);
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
const database = new Pool(databaseConfig);
app.locals.employeeDbPool = database;
app.locals.introPool = database;

async function initializeDatabase() {
  await database.query(`
    CREATE TABLE IF NOT EXISTS employees (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    gender TEXT NOT NULL DEFAULT '未知',
    current_site TEXT NOT NULL DEFAULT '',
    interests JSONB NOT NULL DEFAULT '[]'::jsonb,
    department TEXT NOT NULL DEFAULT '',
    group_key TEXT NOT NULL DEFAULT 'dev1',
    english_role TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    photo TEXT NOT NULL DEFAULT '',
    details JSONB NOT NULL DEFAULT '["","","","","","","",""]'::jsonb,
    skills JSONB NOT NULL DEFAULT '[]'::jsonb,
    skill_ratings JSONB NOT NULL DEFAULT '{}'::jsonb,
    name_ja TEXT NOT NULL DEFAULT '',
    title_ja TEXT NOT NULL DEFAULT '',
    bio_ja TEXT NOT NULL DEFAULT '',
    details_ja JSONB NOT NULL DEFAULT '["","","","","","","",""]'::jsonb,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
  `);
  await database.query("ALTER TABLE employees ADD COLUMN IF NOT EXISTS gender TEXT NOT NULL DEFAULT '未知'");
  await database.query("ALTER TABLE employees ADD COLUMN IF NOT EXISTS current_site TEXT NOT NULL DEFAULT ''");
  await database.query("ALTER TABLE employees ADD COLUMN IF NOT EXISTS interests JSONB NOT NULL DEFAULT '[]'::jsonb");
  await database.query("ALTER TABLE employees ADD COLUMN IF NOT EXISTS skill_ratings JSONB NOT NULL DEFAULT '{}'::jsonb");
  await database.query("UPDATE employees SET group_key = 'network', department = 'ネットワーク開発部' WHERE group_key = 'netdev'");
  await database.query("UPDATE employees SET group_key = 'dev1', department = '开发本部' WHERE group_key = 'sd3'");
  await database.query("UPDATE employees SET photo = 'images/' || photo WHERE photo <> '' AND photo NOT LIKE '%/%' AND photo NOT LIKE '%:%'");

  const { rows: [{ count }] } = await database.query('SELECT COUNT(*)::integer AS count FROM employees');
  if (count === 0) {
  const now = new Date().toISOString();
  const seeds = [
    ['EMP001', '朱勇红', '部长', '新規ビジネス企画室', 'newbiz', 'NEW BUSINESS PLANNING DIRECTOR', '连接用户需求与产品方向，推动团队把复杂问题转化为简单、可靠的解决方案。', 'images/zhu-yonghong.jpg', ['Java', 'Spring Boot', 'Docker']],
    ['EMP002', '金世云', '项目负责人', 'プラットフォーム開発部', 'dev2', 'PROJECT LEAD', '负责系统架构与工程质量，关注安全、性能以及可以长期演进的技术基础。', '', []],
    ['EMP003', '廖材美', '人事部经理', '管理部', 'hr', 'HR MANAGER', '负责员工招聘、人才培养与组织沟通，关注员工成长和团队协作，为公司的持续发展提供可靠的人才支持。', '', []],
    ['EMP004', '汤寿禄', '技术负责人', 'ネットワーク開発部', 'network', 'NETWORK ENGINEERING LEAD', '', '', []]
  ];
  const client = await database.connect();
  try {
    await client.query('BEGIN');
    for (const [id, name, title, department, groupKey, englishRole, bio, photo, skills] of seeds) {
      await client.query(`INSERT INTO employees (id, name, title, department, group_key, english_role, bio, photo, details, skills, created_at, updated_at)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10::jsonb, $11, $12)`,
      [id, name, title, department, groupKey, englishRole, bio, photo, JSON.stringify(Array(8).fill('')), JSON.stringify(skills), now, now]);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
  }

  await database.query(`UPDATE employees
    SET name = '金世云', name_ja = '金世云', title = '项目负责人',
        title_ja = 'プロジェクト責任者', english_role = 'PROJECT LEAD', updated_at = $1
    WHERE id = 'EMP002' AND name = '张媛媛'`, [new Date().toISOString()]);

  const migrationNow = new Date().toISOString();
  await database.query(`UPDATE employees
    SET department = '新規ビジネス企画室', group_key = 'newbiz', title = '部长',
        title_ja = '部長', english_role = 'NEW BUSINESS PLANNING DIRECTOR', updated_at = $1
    WHERE name IN ('朱勇红', '朱永红') OR name_ja IN ('朱勇红', '朱永红')`, [migrationNow]);

  let { rows: [developmentHead] } = await database.query(
    `SELECT id FROM employees WHERE name = '黄東明' OR name_ja = '黄とう明'
     ORDER BY CASE WHEN group_key = 'dev1' THEN 0 ELSE 1 END LIMIT 1`
  );
  if (!developmentHead) {
    ({ rows: [developmentHead] } = await database.query(
      `SELECT id FROM employees
       WHERE group_key = 'dev1' AND (title ILIKE '%部长%' OR title_ja ILIKE '%部長%')
         AND name NOT IN ('朱勇红', '朱永红')
       ORDER BY id LIMIT 1`
    ));
  }
  if (developmentHead) {
    await database.query(`UPDATE employees
      SET name = '黄東明', name_ja = '黄東明', title = '部长', title_ja = '部長',
          department = '开发本部', group_key = 'dev1', english_role = 'DEVELOPMENT HQ DIRECTOR',
          photo = '', updated_at = $1
      WHERE id = $2`, [migrationNow, developmentHead.id]);
  } else {
    const { rows: [{ next: nextNumber }] } = await database.query("SELECT COALESCE(MAX(SUBSTRING(id FROM 4)::integer), 0) + 1 AS next FROM employees WHERE id ~ '^EMP[0-9]+$'");
    const id = `EMP${String(nextNumber).padStart(3, '0')}`;
    await database.query(`INSERT INTO employees
      (id, name, title, department, group_key, english_role, photo, details, name_ja, title_ja, details_ja, created_at, updated_at)
      VALUES ($1, '黄東明', '部长', '开发本部', 'dev1', 'DEVELOPMENT HQ DIRECTOR', '', $2::jsonb, '黄東明', '部長', $2::jsonb, $3, $3)`,
    [id, JSON.stringify(Array(8).fill('')), migrationNow]);
  }

  const networkLeadName = '汤寿禄';
  const { rows: [networkLead] } = await database.query(
    'SELECT id FROM employees WHERE name = $1 OR name_ja = $1 LIMIT 1',
    [networkLeadName]
  );
  if (networkLead) {
    await database.query(`UPDATE employees
      SET name = $1, name_ja = $1, title = '技术负责人', title_ja = '技術責任者',
          department = 'ネットワーク開発部', group_key = 'network',
          english_role = 'NETWORK ENGINEERING LEAD', updated_at = $2
      WHERE id = $3`, [networkLeadName, new Date().toISOString(), networkLead.id]);
  } else {
    const { rows: [{ next: nextNumber }] } = await database.query("SELECT COALESCE(MAX(SUBSTRING(id FROM 4)::integer), 0) + 1 AS next FROM employees WHERE id ~ '^EMP[0-9]+$'");
    const id = `EMP${String(nextNumber).padStart(3, '0')}`;
    const now = new Date().toISOString();
    await database.query(`INSERT INTO employees
      (id, name, title, department, group_key, english_role, name_ja, title_ja, details, details_ja, created_at, updated_at)
      VALUES ($1, $2, '技术负责人', 'ネットワーク開発部', 'network', 'NETWORK ENGINEERING LEAD', $2, '技術責任者', $3::jsonb, $3::jsonb, $4, $4)`,
    [id, networkLeadName, JSON.stringify(Array(8).fill('')), now]);
  }

  const staffName = '张瑞';
  const { rows: [existingStaff] } = await database.query(
    'SELECT id FROM employees WHERE name = $1 OR name_ja = $1 LIMIT 1',
    [staffName]
  );
  if (!existingStaff) {
    const { rows: [{ next: nextNumber }] } = await database.query("SELECT COALESCE(MAX(SUBSTRING(id FROM 4)::integer), 0) + 1 AS next FROM employees WHERE id ~ '^EMP[0-9]+$'");
    const id = `EMP${String(nextNumber).padStart(3, '0')}`;
    const now = new Date().toISOString();
    const details = [
      '擅长整理问题、编写清晰易维护的代码。',
      '不喜欢没有明确计划的临时变更。',
      '喜欢散步、摄影和学习新技术。',
      '希望参与开发让用户使用起来更轻松的系统。',
      '拉面',
      '',
      '一台轻便的相机',
      '尝试新的开发工具和自动化方法。'
    ];
    const detailsJa = [
      '課題を整理し、読みやすく保守しやすいコードを書くことが得意です。',
      '明確な計画のない急な変更は苦手です。',
      '散歩や写真撮影、新しい技術の学習が好きです。',
      'ユーザーにとって使いやすいシステムの開発に携わりたいです。',
      'ラーメン',
      '',
      '軽量なカメラ',
      '新しい開発ツールや自動化の方法を試してみたいです。'
    ];
    await database.query(`INSERT INTO employees
      (id, name, title, department, group_key, english_role, bio, bio_ja,
       name_ja, title_ja, details, details_ja, created_at, updated_at)
      VALUES ($1, $2, '社员', 'ネットワーク開発部', 'network', 'MEMBER',
       $3, $4, $2, '社員', $5::jsonb, $6::jsonb, $7, $7)`,
    [
      id,
      staffName,
      '负责网络开发相关功能的实现与维护，重视沟通协作和代码质量。',
      'ネットワーク開発に関する機能の実装と保守を担当し、連携とコード品質を大切にしています。',
      JSON.stringify(details),
      JSON.stringify(detailsJa),
      now
    ]);
  }

  const hrBio = '负责员工招聘、人才培养与组织沟通，关注员工成长和团队协作，为公司的持续发展提供可靠的人才支持。';
  const hrBioJa = '採用や人材育成、社内コミュニケーションを担当。社員一人ひとりの成長とチームワークを大切にし、会社の継続的な発展を人材面から支えています。';
  await database.query(`UPDATE employees
    SET name = '廖材美', name_ja = '廖材美', title = '人事部经理', title_ja = '人事部マネージャー',
        department = '管理部', group_key = 'hr', english_role = 'HR MANAGER', bio = $1, bio_ja = $2, updated_at = $3
    WHERE name = '周宁'`, [hrBio, hrBioJa, new Date().toISOString()]);
  await database.query(`UPDATE employees
    SET name_ja = COALESCE(NULLIF(name_ja, ''), '廖材美'),
        title_ja = COALESCE(NULLIF(title_ja, ''), '人事部マネージャー'),
        bio_ja = COALESCE(NULLIF(bio_ja, ''), $1)
    WHERE name = '廖材美' AND (name_ja = '' OR title_ja = '' OR bio_ja = '')`, [hrBioJa]);

  const hrStaffName = '吴姝';
  const { rows: [hrStaff] } = await database.query(
    'SELECT id, details, details_ja FROM employees WHERE name = $1 OR name_ja = $1 LIMIT 1',
    [hrStaffName]
  );
  if (hrStaff) {
    const appendKuromi = (values) => {
      const details = Array.isArray(values) ? [...values] : Array(8).fill('');
      const likes = String(details[0] || '');
      if (!likes.includes('クロミ')) details[0] = likes ? `${likes}、クロミ` : 'クロミ';
      return details;
    };
    await database.query(`UPDATE employees
      SET name = $1, name_ja = $1, title = '社员', title_ja = '社員',
          department = '管理部', group_key = 'hr', english_role = 'MEMBER',
          details = $2::jsonb, details_ja = $3::jsonb, updated_at = $4
      WHERE id = $5`, [
      hrStaffName,
      JSON.stringify(appendKuromi(hrStaff.details)),
      JSON.stringify(appendKuromi(hrStaff.details_ja)),
      new Date().toISOString(),
      hrStaff.id
    ]);
  } else {
    const { rows: [{ next: nextNumber }] } = await database.query("SELECT COALESCE(MAX(SUBSTRING(id FROM 4)::integer), 0) + 1 AS next FROM employees WHERE id ~ '^EMP[0-9]+$'");
    const id = `EMP${String(nextNumber).padStart(3, '0')}`;
    const now = new Date().toISOString();
    const details = ['クロミ', '', '', '', '', '', '', ''];
    await database.query(`INSERT INTO employees
      (id, name, title, department, group_key, english_role, name_ja, title_ja, details, details_ja, created_at, updated_at)
      VALUES ($1, $2, '社员', '管理部', 'hr', 'MEMBER', $2, '社員', $3::jsonb, $3::jsonb, $4, $4)`,
    [id, hrStaffName, JSON.stringify(details), now]);
  }

  const presidentName = '刘天泉';
  const presidentBio = '作为公司社长，刘天泉重视以人为本与长期发展，带领团队持续提升服务品质，并推动公司与员工共同成长。';
  const presidentBioJa = '会社の代表として、人を大切にする経営と長期的な成長を重視。チームとともにサービス品質を高め、社員と会社が共に成長できる環境づくりに取り組んでいます。';
  const { rows: [president] } = await database.query('SELECT id FROM employees WHERE name = $1 OR name_ja = $1 LIMIT 1', [presidentName]);
  if (president) {
    await database.query(`UPDATE employees
      SET title = COALESCE(NULLIF(title, ''), '公司社长'),
          title_ja = COALESCE(NULLIF(title_ja, ''), '代表取締役社長'),
          department = '取締役会', group_key = 'board',
          english_role = COALESCE(NULLIF(english_role, ''), 'PRESIDENT'),
          photo = COALESCE(NULLIF(photo, ''), 'images/liu-tianquan.png'),
          bio = COALESCE(NULLIF(bio, ''), $1), bio_ja = COALESCE(NULLIF(bio_ja, ''), $2), updated_at = $3
      WHERE id = $4`, [presidentBio, presidentBioJa, new Date().toISOString(), president.id]);
  } else {
    const { rows: [{ next: nextNumber }] } = await database.query("SELECT COALESCE(MAX(SUBSTRING(id FROM 4)::integer), 0) + 1 AS next FROM employees WHERE id ~ '^EMP[0-9]+$'");
    const id = `EMP${String(nextNumber).padStart(3, '0')}`;
    const now = new Date().toISOString();
    await database.query(`INSERT INTO employees
      (id, name, title, department, group_key, english_role, bio, photo, details, name_ja, title_ja, bio_ja, details_ja, created_at, updated_at)
      VALUES ($1, $2, $3, $4, 'board', 'PRESIDENT', $5, 'images/liu-tianquan.png', $6::jsonb, $2, $7, $8, $6::jsonb, $9, $9)`,
    [id, presidentName, '公司社长', '取締役会', presidentBio, JSON.stringify(Array(8).fill('')), '代表取締役社長', presidentBioJa, now]);
  }
}

const groups = new Set(['dev1', 'dev2', 'hr', 'network', 'kagoshima', 'board', 'sales', 'newbiz']);
const genders = new Set(['未知', '男', '女']);
const selectEmployees = `
  SELECT * FROM employees
  ORDER BY
    CASE WHEN title ILIKE '%部长%' OR title ILIKE '%负责人%' OR title ILIKE '%经理%' OR title ILIKE '%主管%' OR title ILIKE '%总监%' OR title ILIKE '%director%' OR title ILIKE '%manager%' OR title ILIKE '%lead%' THEN 0 ELSE 1 END,
    id
`;
const selectEmployee = 'SELECT * FROM employees WHERE id = $1';

function employeeFromRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    title: row.title,
    gender: row.gender || '未知',
    currentSite: row.current_site || '',
    department: row.department,
    group: row.group_key,
    englishRole: row.english_role,
    bio: row.bio,
    interests: row.interests || [],
    nameJa: row.name_ja,
    titleJa: row.title_ja,
    bioJa: row.bio_ja,
    photo: row.photo,
    details: row.details,
    detailsJa: row.details_ja,
    skills: row.skills,
    skillRatings: row.skill_ratings || {},
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function sendJson(response, status, value) {
  response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  response.end(JSON.stringify(value));
}

async function readJson(request) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 100_000) throw Object.assign(new Error('请求内容过大。'), { status: 413 });
  }
  try {
    return JSON.parse(body || '{}');
  } catch {
    throw Object.assign(new Error('请求 JSON 格式无效。'), { status: 400 });
  }
}

function cleanText(value, field, maxLength, required = false) {
  if (typeof value !== 'string') throw Object.assign(new Error(`${field} 必须是文本。`), { status: 400 });
  const text = value.trim();
  if (required && !text) throw Object.assign(new Error(`${field} 不能为空。`), { status: 400 });
  if (text.length > maxLength) throw Object.assign(new Error(`${field} 不能超过 ${maxLength} 个字符。`), { status: 400 });
  return text;
}

function cleanEmployee(payload, current = {}) {
  const name = cleanText(payload.name ?? current.name ?? '', '姓名', 80, true);
  const title = cleanText(payload.title ?? current.title ?? '', '职位', 100);
  const gender = cleanText(payload.gender ?? current.gender ?? '未知', '性别', 10);
  const currentSite = cleanText(payload.currentSite ?? current.currentSite ?? '', '派遣先（现场）', 200);
  const department = cleanText(payload.department ?? current.department ?? '', '部门', 100);
  const group = cleanText(payload.group ?? current.group ?? 'dev1', '分组', 20);
  const englishRole = cleanText(payload.englishRole ?? current.englishRole ?? '', '英文职能', 100);
  const bio = cleanText(payload.bio ?? current.bio ?? '', '个人简介', 1000);
  const photo = cleanText(payload.photo ?? current.photo ?? '', '照片路径', 200);
  const nameJa = cleanText(payload.nameJa ?? current.nameJa ?? '', '日文姓名', 80);
  const titleJa = cleanText(payload.titleJa ?? current.titleJa ?? '', '日文职位', 100);
  const bioJa = cleanText(payload.bioJa ?? current.bioJa ?? '', '日文简介', 1000);
  const details = payload.details ?? current.details ?? Array(8).fill('');
  const detailsJa = payload.detailsJa ?? current.detailsJa ?? Array(8).fill('');
  if (!groups.has(group)) throw Object.assign(new Error('员工分组无效。'), { status: 400 });
  if (!genders.has(gender)) throw Object.assign(new Error('性别必须是未知、男或女。'), { status: 400 });
  if ([details, detailsJa].some((list) => !Array.isArray(list) || list.length !== 8 || list.some((item) => typeof item !== 'string' || item.length > 1000))) {
    throw Object.assign(new Error('详细资料必须是 8 项、每项不超过 1000 个字符的文本数组。'), { status: 400 });
  }
  return { name, title, gender, currentSite, department, group, englishRole, bio, photo, details, nameJa, titleJa, bioJa, detailsJa };
}

function handleEmployees(request, response, url) {
  if (request.method === 'GET' && url.pathname === '/api/v1/employees') {
    void database.query(selectEmployees).then(({ rows }) => sendJson(response, 200, rows.map(employeeFromRow)))
      .catch(() => sendJson(response, 500, { error: '员工资料读取失败。' }));
    return;
  }
  const match = url.pathname.match(/^\/api\/v1\/employees\/(EMP\d+)$/i);
  if (request.method === 'PUT' && match) return updateEmployee(request, response, match[1].toUpperCase());
  if (request.method === 'DELETE' && match) return deleteEmployee(request, response, match[1].toUpperCase());
  if (request.method === 'POST' && url.pathname === '/api/v1/employees') return createEmployee(request, response);
  return false;
}

async function deleteEmployee(request, response, id) {
  try {
    const { rows: [employee] } = await database.query('SELECT id, name FROM employees WHERE id = $1', [id]);
    if (!employee) return sendJson(response, 404, { error: '没有找到该员工。' });

    await database.query('DELETE FROM employees WHERE id = $1', [id]);
    let skillsRemoved = true;
    try {
      await skillDatabase.query('DELETE FROM employees WHERE name = $1', [employee.name]);
    } catch (error) {
      skillsRemoved = false;
      console.error('员工已删除，但技能库清理失败：', error.message);
    }
    sendJson(response, 200, { id, deleted: true, skillsRemoved });
  } catch (error) {
    sendJson(response, error.status || 500, { error: error.message || '员工删除失败。' });
  }
}

async function createEmployee(request, response) {
  try {
    const payload = await readJson(request);
    const employee = cleanEmployee(payload);
    const { rows: [{ next: nextNumber }] } = await database.query("SELECT COALESCE(MAX(SUBSTRING(id FROM 4)::integer), 0) + 1 AS next FROM employees WHERE id ~ '^EMP[0-9]+$'");
    const id = `EMP${String(nextNumber).padStart(3, '0')}`;
    const now = new Date().toISOString();
    await database.query(`INSERT INTO employees (id, name, title, gender, current_site, department, group_key, english_role, bio, photo, details, name_ja, title_ja, bio_ja, details_ja, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb, $12, $13, $14, $15::jsonb, $16, $17)`,
    [id, employee.name, employee.title, employee.gender, employee.currentSite, employee.department, employee.group, employee.englishRole, employee.bio, employee.photo, JSON.stringify(employee.details), employee.nameJa, employee.titleJa, employee.bioJa, JSON.stringify(employee.detailsJa), now, now]);
    const { rows: [created] } = await database.query(selectEmployee, [id]);
    sendJson(response, 201, employeeFromRow(created));
  } catch (error) {
    sendJson(response, error.status || 500, { error: error.message || '员工创建失败。' });
  }
}

async function updateEmployee(request, response, id) {
  try {
    const { rows: [row] } = await database.query(selectEmployee, [id]);
    if (!row) return sendJson(response, 404, { error: '没有找到该员工。' });
    const current = employeeFromRow(row);
    const employee = cleanEmployee(await readJson(request), current);
    const now = new Date().toISOString();
    await database.query(`UPDATE employees SET name = $1, title = $2, gender = $3, current_site = $4, department = $5, group_key = $6, english_role = $7, bio = $8, photo = $9,
      details = $10::jsonb, name_ja = $11, title_ja = $12, bio_ja = $13, details_ja = $14::jsonb, updated_at = $15 WHERE id = $16`,
    [employee.name, employee.title, employee.gender, employee.currentSite, employee.department, employee.group, employee.englishRole, employee.bio, employee.photo, JSON.stringify(employee.details), employee.nameJa, employee.titleJa, employee.bioJa, JSON.stringify(employee.detailsJa), now, id]);
    const { rows: [updated] } = await database.query(selectEmployee, [id]);
    sendJson(response, 200, employeeFromRow(updated));
  } catch (error) {
    sendJson(response, error.status || 500, { error: error.message || '员工信息保存失败。' });
  }
}

async function handleSkills(request, response, id) {
  const { rows: [row] } = await database.query(selectEmployee, [id]);
  if (!row) return sendJson(response, 404, { error: '没有找到该员工。' });
  if (request.method === 'GET') {
    let ratedSkills = [];
    try {
      const { rows } = await skillDatabase.query(`
        SELECT s.name AS skill_name, s.category, es.proficiency_level, es.symbol, es.description
        FROM employee_skills es
        JOIN employees e ON e.id = es.employee_id
        JOIN skills s ON s.id = es.skill_id
        WHERE e.name = $1
        ORDER BY es.proficiency_level DESC, s.name
      `, [row.name]);
      ratedSkills = rows;
    } catch (error) {
      // 技能表尚未导入时，员工资料页面仍可正常打开。
      if (error.code !== '42P01') throw error;
    }
    return sendJson(response, 200, { employeeId: id, skills: row.skills, skillRatings: row.skill_ratings || {}, ratedSkills });
  }
  if (!['POST', 'PUT'].includes(request.method)) {
    response.writeHead(405, { Allow: 'GET, POST, PUT' });
    return response.end('Method not allowed');
  }
  try {
    const payload = await readJson(request);
    if (!Array.isArray(payload.skills) || payload.skills.some((skill) => typeof skill !== 'string' || skill.length > 30)) {
      return sendJson(response, 400, { error: 'skills 必须是字符串数组，每项最多 30 个字符。' });
    }
    const skills = [...new Set(payload.skills.map((skill) => skill.trim()).filter(Boolean))];
    if (skills.length > 100) return sendJson(response, 400, { error: '最多保存 100 项技术。' });
    const allowedRatings = new Set(['☆', '○', '△', '↑']);
    const ratings = payload.ratings && typeof payload.ratings === 'object' && !Array.isArray(payload.ratings) ? payload.ratings : {};
    if (Object.entries(ratings).some(([skill, symbol]) => !skills.includes(skill) || !allowedRatings.has(symbol))) {
      return sendJson(response, 400, { error: '每项专长的熟练度必须是 ☆、○、△ 或 ↑。' });
    }
    await database.query('UPDATE employees SET skills = $1::jsonb, skill_ratings = $2::jsonb, updated_at = $3 WHERE id = $4', [JSON.stringify(skills), JSON.stringify(ratings), new Date().toISOString(), id]);
    sendJson(response, 200, { employeeId: id, skills, skillRatings: ratings });
  } catch (error) {
    sendJson(response, error.status || 500, { error: error.message || '技术专长保存失败。' });
  }
}

function serveStatic(request, response, url) {
  const uploadedPhoto = url.pathname.match(/^\/uploads\/employees\/([A-Za-z0-9-]+\.(?:jpg|png|webp))$/i);
  if (uploadedPhoto) {
    const photoPath = path.join(employeePhotosRoot, uploadedPhoto[1]);
    fs.readFile(photoPath, (error, content) => {
      if (error) {
        response.writeHead(404);
        return response.end('Not found');
      }
      const extension = path.extname(photoPath).toLowerCase();
      const types = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
      response.writeHead(200, { 'Content-Type': types[extension], 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' });
      response.end(content);
    });
    return;
  }
  const requested = url.pathname === '/' ? '/index.html' : url.pathname;
  let filePath;
  try {
    filePath = path.resolve(frontendRoot, `.${decodeURIComponent(requested)}`);
  } catch {
    response.writeHead(400);
    return response.end('Bad request');
  }
  if (!filePath.startsWith(frontendRoot + path.sep)) {
    response.writeHead(403);
    return response.end('Forbidden');
  }
  fs.readFile(filePath, (error, content) => {
    if (error) {
      response.writeHead(404);
      return response.end('Not found');
    }
    const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' };
    response.writeHead(200, {
      'Content-Type': types[path.extname(filePath)] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    response.end(content);
  });
}

const server = http.createServer((request, response) => {
  const url = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
  if (request.method === 'GET' && url.pathname === '/admin') return app(request, response);
  if (url.pathname.startsWith('/api/admin/')) return app(request, response);
  if (url.pathname.startsWith('/api/ai/')) return app(request, response);
  const employeeHandled = handleEmployees(request, response, url);
  if (employeeHandled !== false) return;
  const skillsMatch = url.pathname.match(/^\/api\/v1\/employees\/(EMP\d+)\/skills$/i);
  if (skillsMatch) return void handleSkills(request, response, skillsMatch[1].toUpperCase()).catch(() => sendJson(response, 500, { error: '技术专长读取失败。' }));
  if (request.method === 'GET') return serveStatic(request, response, url);
  response.writeHead(405, { Allow: 'GET, POST, PUT' });
  response.end('Method not allowed');
});

initializeDatabase().then(() => {
  server.listen(port, '0.0.0.0', () => {
    console.log(`员工介绍服务已启动：http://0.0.0.0:${port}`);
    console.log('PostgreSQL 数据库连接已建立。');
  });
}).catch((error) => {
  console.error('PostgreSQL 初始化失败：', error.message);
  process.exitCode = 1;
  void database.end();
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => {
      void Promise.all([database.end(), skillDatabase.end()]).finally(() => process.exit(0));
    });
  });
}
