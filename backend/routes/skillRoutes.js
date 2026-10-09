/**
 * 员工技能导入API路由
 * 集成到Express服务器中
 */

const express = require('express');
const multer = require('multer');
const { parseSkillSheet, generateDatabaseQueries, generateImportSummary } = require('../utils/skillImport');

const router = express.Router();
const upload = multer({ storage: multer.memoryStorage() });

/**
 * POST /api/admin/skills/import
 * 导入员工技能表格
 */
router.post('/skills/import', upload.single('workbook'), async (req, res) => {
  try {
    // 验证文件
    if (!req.file) {
      return res.status(400).json({
        error: '未提供文件',
        code: 'NO_FILE'
      });
    }

    if (!req.file.originalname.endsWith('.xlsx')) {
      return res.status(400).json({
        error: '仅支持.xlsx格式的Excel文件',
        code: 'INVALID_FORMAT'
      });
    }

    // 解析Excel文件
    const parsedData = parseSkillSheet(req.file.buffer);
    const summary = generateImportSummary(parsedData);

    // 生成数据库查询
    const queries = generateDatabaseQueries(parsedData);

    // 执行数据库事务
    const { Pool } = require('pg');
    const pool = req.app.locals.dbPool; // 从app中获取连接池

    const client = await pool.connect();
    let importedCount = 0;

    try {
      await client.query('BEGIN');

      // 插入员工
      for (const employeeName of Object.keys(parsedData.employees)) {
        await client.query(
          `INSERT INTO employees (name, created_at, updated_at)
           VALUES ($1, NOW(), NOW())
           ON CONFLICT (name) DO UPDATE SET updated_at = NOW()`,
          [employeeName]
        );
      }

      // 插入技能
      for (const skill of parsedData.skills) {
        await client.query(
          `INSERT INTO skills (category, classification, name, skill_key, created_at, updated_at)
           VALUES ($1, $2, $3, $4, NOW(), NOW())
           ON CONFLICT (skill_key) DO UPDATE SET updated_at = NOW()`,
          [skill.category, skill.classification, skill.name, skill.id]
        );
      }

      // 插入员工技能关系
      for (const employeeSkill of parsedData.employeeSkills) {
        const result = await client.query(
          `INSERT INTO employee_skills
           (employee_id, skill_id, proficiency_level, symbol, description, updated_at)
           VALUES (
             (SELECT id FROM employees WHERE name = $1),
             (SELECT id FROM skills WHERE skill_key = $2),
             $3, $4, $5, NOW()
           )
           ON CONFLICT (employee_id, skill_id) DO UPDATE SET
             proficiency_level = EXCLUDED.proficiency_level,
             symbol = EXCLUDED.symbol,
             description = EXCLUDED.description,
             updated_at = NOW()`,
          [
            employeeSkill.employeeName,
            employeeSkill.skillId,
            employeeSkill.level,
            employeeSkill.symbol,
            employeeSkill.description
          ]
        );
        importedCount++;
      }

      await client.query('COMMIT');

      res.json({
        message: '导入成功',
        summary: {
          ...summary,
          importedRecords: importedCount,
          timestamp: new Date().toISOString()
        }
      });

    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }

  } catch (error) {
    console.error('技能导入错误:', error);
    res.status(400).json({
      error: '导入失败: ' + error.message,
      code: 'IMPORT_ERROR'
    });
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
