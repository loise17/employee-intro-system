/**
 * 员工技能导入系统 - 完整使用示例
 * 展示如何使用所有API和处理结果
 */

// ============ 前端示例 ============

/**
 * 示例1：导入Excel文件
 */
function example_importSkills() {
  const form = new FormData();
  const fileInput = document.getElementById('skillFile');
  form.append('workbook', fileInput.files[0]);

  fetch('/api/admin/skills/import', {
    method: 'POST',
    body: form
  })
  .then(res => res.json())
  .then(data => {
    if (data.message === '导入成功') {
      console.log('✅ 导入统计:');
      console.log(`  - 员工数: ${data.summary.employees}`);
      console.log(`  - 技能数: ${data.summary.skills}`);
      console.log(`  - 技能记录: ${data.summary.employeeSkills}`);
      console.log(`    - 得意(☆): ${data.summary.proficiencyBreakdown.expert}`);
      console.log(`    - 可以(○): ${data.summary.proficiencyBreakdown.capable}`);
      console.log(`    - 有帮助(△): ${data.summary.proficiencyBreakdown.learning}`);
    }
  });
}

/**
 * 示例2：查询特定员工的技能
 */
async function example_getEmployeeSkills(employeeName) {
  try {
    const response = await fetch(`/api/admin/employee/${employeeName}`);
    const data = await response.json();

    console.log(`\n📋 ${employeeName} 的技能清单:`);

    // 按熟练度分组
    const byLevel = {};
    data.skills.forEach(skill => {
      if (!byLevel[skill.level_label]) {
        byLevel[skill.level_label] = [];
      }
      byLevel[skill.level_label].push(skill);
    });

    // 得意的技能
    if (byLevel['得意']) {
      console.log('\n  ⭐ 得意（能教别人）:');
      byLevel['得意'].forEach(s => {
        console.log(`    - ${s.skill_name} (${s.category}) ${s.symbol}`);
      });
    }

    // 可以的技能
    if (byLevel['可以']) {
      console.log('\n  ✓ 可以（一个人做）:');
      byLevel['可以'].forEach(s => {
        console.log(`    - ${s.skill_name} (${s.category}) ${s.symbol}`);
      });
    }

    // 有帮助的技能
    if (byLevel['有帮助']) {
      console.log('\n  △ 有帮助（需要帮忙）:');
      byLevel['有帮助'].forEach(s => {
        console.log(`    - ${s.skill_name} (${s.category}) ${s.symbol}`);
      });
    }

  } catch (error) {
    console.error('❌ 查询失败:', error);
  }
}

/**
 * 示例3：查询某技能类别
 */
async function example_getSkillCategory(category) {
  try {
    const response = await fetch(`/api/admin/skills/category/${category}`);
    const data = await response.json();

    console.log(`\n📚 技能类别: ${category}`);
    console.log(`  共有 ${data.uniqueSkills.length} 个技能\n`);

    // 按技能名称分组
    const bySkill = {};
    data.skills.forEach(item => {
      if (!bySkill[item.skill_name]) {
        bySkill[item.skill_name] = [];
      }
      bySkill[item.skill_name].push(item);
    });

    // 显示每个技能的员工分布
    Object.entries(bySkill).forEach(([skillName, employees]) => {
      const proficiencies = employees.reduce((acc, e) => {
        acc[e.level_label] = (acc[e.level_label] || 0) + 1;
        return acc;
      }, {});

      console.log(`  📌 ${skillName}:`);
      console.log(`    - 得意: ${proficiencies['得意'] || 0}人 ${proficiencies['得意'] ? '☆' : ''}`);
      console.log(`    - 可以: ${proficiencies['可以'] || 0}人 ${proficiencies['可以'] ? '○' : ''}`);
      console.log(`    - 有帮助: ${proficiencies['有帮助'] || 0}人 ${proficiencies['有帮助'] ? '△' : ''}`);
    });

  } catch (error) {
    console.error('❌ 查询失败:', error);
  }
}

/**
 * 示例4：查询特定熟练度的员工
 */
async function example_getProficiencyLevel(level) {
  const levelMap = { 3: '得意', 2: '可以', 1: '有帮助' };

  try {
    const response = await fetch(`/api/admin/skills/proficiency/${level}`);
    const data = await response.json();

    console.log(`\n⭐ ${data.levelLabel} 的技能 (${data.total} 条):`);

    // 按员工分组
    const byEmployee = {};
    data.results.forEach(item => {
      if (!byEmployee[item.employee_name]) {
        byEmployee[item.employee_name] = [];
      }
      byEmployee[item.employee_name].push(item);
    });

    Object.entries(byEmployee).forEach(([employeeName, skills]) => {
      console.log(`\n  👤 ${employeeName} (${skills.length}个技能):`);
      // 按分类分组
      const byCategory = {};
      skills.forEach(skill => {
        if (!byCategory[skill.category]) {
          byCategory[skill.category] = [];
        }
        byCategory[skill.category].push(skill);
      });

      Object.entries(byCategory).forEach(([cat, catSkills]) => {
        console.log(`    📦 ${cat}:`);
        catSkills.forEach(s => {
          console.log(`      - ${s.skill_name}`);
        });
      });
    });

  } catch (error) {
    console.error('❌ 查询失败:', error);
  }
}

// ============ 后端Node.js示例 ============

/**
 * 示例5：在Express中集成技能导入
 */
function example_expressIntegration() {
  const express = require('express');
  const { Pool } = require('pg');
  const skillRoutes = require('./routes/skillRoutes');
  const skillImport = require('./utils/skillImport');

  const app = express();
  const pool = new Pool({
    connectionString: process.env.DATABASE_URL
  });

  // 存储连接池供路由使用
  app.locals.dbPool = pool;

  // 注册技能路由
  app.use('/api/admin', skillRoutes);

  // 自定义路由：获取员工技能矩阵（用于展示）
  app.get('/api/skills/matrix', async (req, res) => {
    try {
      const result = await pool.query('SELECT * FROM employee_skill_matrix ORDER BY expert_count DESC');
      res.json({
        data: result.rows,
        total_employees: result.rows.length
      });
    } catch (error) {
      res.status(500).json({ error: error.message });
    }
  });

  return app;
}

/**
 * 示例6：批量处理导入后的数据
 */
async function example_postImportProcessing(pool) {
  // 找出公司缺乏的关键技能
  const result = await pool.query(`
    SELECT
      s.category,
      s.name,
      COUNT(DISTINCT es.employee_id) as employee_count,
      SUM(CASE WHEN es.proficiency_level >= 2 THEN 1 ELSE 0 END) as capable_count
    FROM skills s
    LEFT JOIN employee_skills es ON s.id = es.skill_id
    GROUP BY s.id, s.category, s.name
    HAVING COUNT(DISTINCT es.employee_id) < 3 OR
           SUM(CASE WHEN es.proficiency_level >= 2 THEN 1 ELSE 0 END) IS NULL
    ORDER BY s.category, capable_count ASC
  `);

  console.log('⚠️  需要重视的技能（覆盖率低）:');
  result.rows.forEach(row => {
    console.log(`  - ${row.name} (${row.category}): 仅${row.employee_count || 0}人, 熟练${row.capable_count || 0}人`);
  });

  return result.rows;
}

/**
 * 示例7：生成技能报告
 */
async function example_generateReport(pool) {
  const report = {};

  // 1. 员工总数和平均技能数
  const empStats = await pool.query(`
    SELECT
      COUNT(*) as total_employees,
      AVG(total_skills) as avg_skills_per_employee,
      AVG(expert_count) as avg_experts_per_employee
    FROM employee_skill_matrix
  `);
  report.employeeStats = empStats.rows[0];

  // 2. 技能分布
  const skillStats = await pool.query(`
    SELECT
      category,
      COUNT(*) as skill_count,
      AVG(total_employees_with_skill) as avg_coverage,
      MAX(experts) as max_experts
    FROM skill_coverage_stats
    GROUP BY category
    ORDER BY skill_count DESC
  `);
  report.skillsByCategory = skillStats.rows;

  // 3. 顶尖员工（得意技能最多）
  const topEmployees = await pool.query(`
    SELECT * FROM employee_skill_matrix
    ORDER BY expert_count DESC
    LIMIT 5
  `);
  report.topEmployees = topEmployees.rows;

  // 4. 最常见的技能
  const popularSkills = await pool.query(`
    SELECT name, category, total_employees_with_skill, experts
    FROM skill_coverage_stats
    ORDER BY total_employees_with_skill DESC
    LIMIT 10
  `);
  report.mostPopularSkills = popularSkills.rows;

  return report;
}

/**
 * 示例8：直接使用解析模块
 */
async function example_parseDirectly() {
  const fs = require('fs');
  const { parseSkillSheet, generateImportSummary } = require('./utils/skillImport');

  // 读取Excel文件
  const fileBuffer = fs.readFileSync('employee_skills.xlsx');

  // 解析数据
  const parsedData = parseSkillSheet(fileBuffer);
  const summary = generateImportSummary(parsedData);

  console.log('📊 解析结果:');
  console.log(JSON.stringify(summary, null, 2));

  // 可以进行进一步的数据处理
  console.log('\n✅ 员工列表:');
  Object.keys(parsedData.employees).forEach(name => {
    console.log(`  - ${name}`);
  });

  console.log('\n📚 技能列表样本:');
  parsedData.skills.slice(0, 5).forEach(skill => {
    console.log(`  - ${skill.name} (${skill.category})`);
  });
}

// ============ SQL查询示例 ============

/**
 * 示例9：常用SQL查询
 */
const SQL_EXAMPLES = {
  // 查询：找出某员工不具备的关键技能
  employeeGaps: `
    SELECT DISTINCT s.name, s.category
    FROM skills s
    WHERE s.category IN ('プログラミング言語', '通信技術')
    AND s.id NOT IN (
      SELECT skill_id FROM employee_skills
      WHERE employee_id = (SELECT id FROM employees WHERE name = $1)
      AND proficiency_level > 0
    )
    ORDER BY s.category, s.name;
  `,

  // 查询：找出团队中的通用技能（大多数人都会的）
  commonSkills: `
    SELECT s.name, s.category, COUNT(DISTINCT es.employee_id) as employee_count
    FROM skills s
    JOIN employee_skills es ON s.id = es.skill_id
    WHERE es.proficiency_level >= 2
    GROUP BY s.id, s.category, s.name
    HAVING COUNT(DISTINCT es.employee_id) >= (SELECT COUNT(*) * 0.7 FROM employees)
    ORDER BY employee_count DESC;
  `,

  // 查询：技能梯队分析（每个技能的人才梯队）
  skillTierAnalysis: `
    SELECT
      s.name,
      s.category,
      STRING_AGG(DISTINCT e.name, ', ' ORDER BY e.name) FILTER (WHERE es.proficiency_level = 3) as experts,
      STRING_AGG(DISTINCT e.name, ', ' ORDER BY e.name) FILTER (WHERE es.proficiency_level = 2) as capable,
      STRING_AGG(DISTINCT e.name, ', ' ORDER BY e.name) FILTER (WHERE es.proficiency_level = 1) as learning
    FROM skills s
    LEFT JOIN employee_skills es ON s.id = es.skill_id
    LEFT JOIN employees e ON es.employee_id = e.id
    GROUP BY s.id, s.category, s.name
    ORDER BY s.category, s.name;
  `,

  // 查询：员工专业度评分
  employeeScore: `
    SELECT
      e.name,
      COUNT(DISTINCT es.skill_id) as total_skills,
      SUM(CASE WHEN es.proficiency_level = 3 THEN 3
               WHEN es.proficiency_level = 2 THEN 2
               WHEN es.proficiency_level = 1 THEN 1
               ELSE 0 END) as skill_score
    FROM employees e
    LEFT JOIN employee_skills es ON e.id = es.employee_id
    GROUP BY e.id, e.name
    ORDER BY skill_score DESC;
  `
};

// ============ 导出示例 ============

module.exports = {
  // 前端示例
  example_importSkills,
  example_getEmployeeSkills,
  example_getSkillCategory,
  example_getProficiencyLevel,

  // 后端示例
  example_expressIntegration,
  example_postImportProcessing,
  example_generateReport,
  example_parseDirectly,

  // SQL查询
  SQL_EXAMPLES
};

// ============ 使用说明 ============
/*
在浏览器控制台中使用:
  - example_importSkills() - 导入Excel文件
  - example_getEmployeeSkills('田中太郎') - 查询员工技能
  - example_getSkillCategory('プログラミング言語') - 查询技能分类
  - example_getProficiencyLevel(3) - 查询"得意"级别的技能

在Node.js中使用:
  - const examples = require('./example_usage');
  - examples.example_postImportProcessing(pool) - 导入后处理
  - examples.example_generateReport(pool) - 生成报告
  - examples.SQL_EXAMPLES.skillTierAnalysis - 参考SQL查询
*/
