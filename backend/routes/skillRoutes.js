/**
 * 员工技能导入API路由
 * 挂载在 /api/admin 下（见 server.js）
 */

const crypto = require('node:crypto');
const express = require('express');
const multer = require('multer');
const { parseSkillSheet, generateImportSummary } = require('../utils/skillImport');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS employees (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS skills (
  id SERIAL PRIMARY KEY,
  skill_key TEXT NOT NULL UNIQUE,
  category TEXT NOT NULL,
  classification TEXT NOT NULL DEFAULT '',
  name TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
ALTER TABLE skills ADD COLUMN IF NOT EXISTS sort_order INTEGER NOT NULL DEFAULT 0;
CREATE TABLE IF NOT EXISTS employee_skills (
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  skill_id INTEGER NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
  proficiency_level SMALLINT NOT NULL CHECK (proficiency_level BETWEEN 0 AND 3),
  symbol TEXT NOT NULL,
  description TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (employee_id, skill_id)
);
CREATE INDEX IF NOT EXISTS idx_skills_category ON skills(category);
CREATE INDEX IF NOT EXISTS idx_employee_skills_skill ON employee_skills(skill_id);
`;

let schemaReady = false;
async function ensureSchema(pool) {
  if (schemaReady) return;
  await pool.query(SCHEMA_SQL);
  schemaReady = true;
}

function safeEqual(a, b) {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Basic 认证：用户名 admin，密码为 .env 的 ADMIN_PASSWORD（与模板下载接口一致） */
function requireAdmin(req, res, next) {
  const encoded = (req.get('authorization') || '').match(/^Basic\s+(.+)$/i)?.[1];
  let credentials = '';
  try { credentials = encoded ? Buffer.from(encoded, 'base64').toString('utf8') : ''; } catch {}
  const sep = credentials.indexOf(':');
  const username = sep < 0 ? '' : credentials.slice(0, sep);
  const password = sep < 0 ? '' : credentials.slice(sep + 1);
  if (!process.env.ADMIN_PASSWORD || !safeEqual(username, 'admin') || !safeEqual(password, process.env.ADMIN_PASSWORD)) {
    res.set('WWW-Authenticate', 'Basic realm="Employee Admin"');
    return res.status(401).json({ error: '管理员密码错误或未配置。', code: 'UNAUTHORIZED' });
  }
  next();
}

/**
 * 把解析结果写入数据库（在同一事务内，client 已 BEGIN）。
 * Excel 视为「最新全量数据」：先清掉本次出现的员工的旧技能，再写入，
 * 这样把某格改成空白后也会同步反映。
 */
async function importParsed(client, parsed) {
  const emp = await client.query(
    `INSERT INTO employees (name, updated_at)
     SELECT * FROM unnest($1::text[], $2::timestamp[])
     ON CONFLICT (name) DO UPDATE SET updated_at = NOW()
     RETURNING id, name`,
    [parsed.employees.map((e) => e.name), parsed.employees.map((e) => e.updatedOn)]
  );
  const employeeId = new Map(emp.rows.map((r) => [r.name, r.id]));

  const sk = await client.query(
    `INSERT INTO skills (category, classification, name, skill_key, sort_order)
     SELECT * FROM unnest($1::text[], $2::text[], $3::text[], $4::text[], $5::int[])
     ON CONFLICT (skill_key) DO UPDATE SET
       category = EXCLUDED.category, classification = EXCLUDED.classification,
       name = EXCLUDED.name, sort_order = EXCLUDED.sort_order, updated_at = NOW()
     RETURNING id, skill_key`,
    [
      parsed.skills.map((s) => s.category),
      parsed.skills.map((s) => s.classification),
      parsed.skills.map((s) => s.name),
      parsed.skills.map((s) => s.key),
      parsed.skills.map((s) => s.sortOrder)
    ]
  );
  const skillId = new Map(sk.rows.map((r) => [r.skill_key, r.id]));

  await client.query('DELETE FROM employee_skills WHERE employee_id = ANY($1::int[])', [[...employeeId.values()]]);

  const rows = parsed.records
    .map((r) => ({ e: employeeId.get(r.employeeName), s: skillId.get(r.skillKey), r }))
    .filter((x) => x.e && x.s);
  if (rows.length) {
    await client.query(
      `INSERT INTO employee_skills (employee_id, skill_id, proficiency_level, symbol, description)
       SELECT * FROM unnest($1::int[], $2::int[], $3::smallint[], $4::text[], $5::text[])`,
      [rows.map((x) => x.e), rows.map((x) => x.s), rows.map((x) => x.r.level), rows.map((x) => x.r.symbol), rows.map((x) => x.r.description)]
    );
  }
  return rows.length;
}

/**
 * POST /api/admin/skills/import
 * 导入员工技能表格（表单字段名：workbook）
 */
router.post('/skills/import', requireAdmin, upload.single('workbook'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: '未提供文件', code: 'NO_FILE' });
    }
    if (!/\.xlsx$/i.test(req.file.originalname)) {
      return res.status(400).json({ error: '仅支持.xlsx格式的Excel文件', code: 'INVALID_FORMAT' });
    }

    let parsed;
    try {
      parsed = parseSkillSheet(req.file.buffer);
    } catch (error) {
      return res.status(400).json({ error: error.message, code: 'PARSE_ERROR' });
    }
    const summary = generateImportSummary(parsed);

    const pool = req.app.locals.dbPool;
    await ensureSchema(pool);

    const client = await pool.connect();
    let importedCount = 0;
    try {
      await client.query('BEGIN');
      importedCount = await importParsed(client, parsed);
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {});
      throw error;
    } finally {
      client.release();
    }

    res.json({
      message: '导入成功',
      summary: { ...summary, importedRecords: importedCount, timestamp: new Date().toISOString() },
      unknownCells: parsed.unknownCells.slice(0, 50),
      warnings: parsed.warnings
    });
  } catch (error) {
    console.error('技能导入错误:', error);
    res.status(500).json({ error: '导入失败: ' + error.message, code: 'IMPORT_ERROR' });
  }
});

/**
 * GET /api/skills/employee/:employeeName
 * 获取某员工的所有技能
 */
router.get('/employee/:employeeName', async (req, res) => {
  try {
    const { employeeName } = req.params;
    const pool = req.app.locals.dbPool;

    const result = await pool.query(
      `SELECT
        s.name as skill_name,
        s.category,
        s.classification,
        es.proficiency_level,
        es.symbol,
        es.description,
        CASE
          WHEN es.proficiency_level = 3 THEN '得意'
          WHEN es.proficiency_level = 2 THEN '可以'
          WHEN es.proficiency_level = 1 THEN '有帮助'
          ELSE '未经验'
        END as level_label
       FROM employee_skills es
       JOIN skills s ON es.skill_id = s.id
       JOIN employees e ON es.employee_id = e.id
       WHERE e.name = $1
       ORDER BY s.category, s.name`,
      [employeeName]
    );

    res.json({
      employee: employeeName,
      skills: result.rows,
      total: result.rows.length
    });

  } catch (error) {
    console.error('查询员工技能错误:', error);
    res.status(500).json({
      error: '查询失败: ' + error.message
    });
  }
});

/**
 * GET /api/skills/category/:category
 * 获取某类别的所有技能及员工熟练度
 */
router.get('/category/:category', async (req, res) => {
  try {
    const { category } = req.params;
    const pool = req.app.locals.dbPool;

    const result = await pool.query(
      `SELECT
        s.name as skill_name,
        s.classification,
        e.name as employee_name,
        es.proficiency_level,
        es.symbol,
        CASE
          WHEN es.proficiency_level = 3 THEN '得意'
          WHEN es.proficiency_level = 2 THEN '可以'
          WHEN es.proficiency_level = 1 THEN '有帮助'
          ELSE '未经验'
        END as level_label
       FROM skills s
       LEFT JOIN employee_skills es ON s.id = es.skill_id
       LEFT JOIN employees e ON es.employee_id = e.id
       WHERE s.category = $1
       ORDER BY s.name, es.proficiency_level DESC`,
      [category]
    );

    res.json({
      category: category,
      skills: result.rows,
      uniqueSkills: [...new Set(result.rows.map(r => r.skill_name))]
    });

  } catch (error) {
    console.error('查询技能类别错误:', error);
    res.status(500).json({
      error: '查询失败: ' + error.message
    });
  }
});

/**
 * GET /api/skills/proficiency/:level
 * 获取特定熟练度的技能员工列表
 * level: 3=得意, 2=可以, 1=有帮助
 */
router.get('/proficiency/:level', async (req, res) => {
  try {
    const { level } = req.params;
    const proficiencyLevel = parseInt(level);

    if (![1, 2, 3].includes(proficiencyLevel)) {
      return res.status(400).json({
        error: '无效的熟练度等级，应为1-3'
      });
    }

    const pool = req.app.locals.dbPool;

    const result = await pool.query(
      `SELECT
        e.name as employee_name,
        s.name as skill_name,
        s.category,
        es.symbol,
        CASE
          WHEN es.proficiency_level = 3 THEN '得意'
          WHEN es.proficiency_level = 2 THEN '可以'
          WHEN es.proficiency_level = 1 THEN '有帮助'
        END as level_label
       FROM employee_skills es
       JOIN employees e ON es.employee_id = e.id
       JOIN skills s ON es.skill_id = s.id
       WHERE es.proficiency_level = $1
       ORDER BY e.name, s.category, s.name`,
      [proficiencyLevel]
    );

    const levelNames = { 1: '有帮助', 2: '可以', 3: '得意' };

    res.json({
      proficiencyLevel: proficiencyLevel,
      levelLabel: levelNames[proficiencyLevel],
      results: result.rows,
      total: result.rows.length
    });

  } catch (error) {
    console.error('查询熟练度等级错误:', error);
    res.status(500).json({
      error: '查询失败: ' + error.message
    });
  }
});

module.exports = router;
module.exports.importParsed = importParsed;
