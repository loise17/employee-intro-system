/**
 * 员工技能表格导入处理模块
 * 处理日本员工技能评价表的Excel导入
 */

const XLSX = require('xlsx');

// 技能熟练度等级映射
const PROFICIENCY_LEVELS = {
  '☆': { level: 3, label: '得意', description: '能教别人' },
  '○': { level: 2, label: '可以', description: '一个人能做' },
  '△': { level: 1, label: '有帮助', description: '有帮助能做' },
  '': { level: 0, label: '未经验', description: '无法做' }
};

/**
 * 解析Excel技能表格
 * @param {Buffer} fileBuffer - Excel文件的Buffer
 * @returns {Object} 解析后的员工技能数据
 */
function parseSkillSheet(fileBuffer) {
  try {
    // 读取Excel文件
    const workbook = XLSX.read(fileBuffer, { type: 'buffer' });
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    // 转换为JSON数据
    const rawData = XLSX.utils.sheet_to_json(worksheet, {
      header: 1,  // 返回数组格式
      defval: ''
    });

    return extractEmployeeSkills(rawData);
  } catch (error) {
    throw new Error(`Excel解析失败: ${error.message}`);
  }
}

/**
 * 从原始数据中提取员工技能信息
 * @param {Array<Array>} rawData - Excel原始数据
 * @returns {Object} 员工技能数据结构
 */
function extractEmployeeSkills(rawData) {
  const result = {
    employees: {},
    skills: [],
    employeeSkills: []
  };

  // 找到列标题行（通常是第11行左右）
  let headerRowIndex = -1;
  let categoryColumnIndex = 0;
  let classificationColumnIndex = 1;
  let skillNameColumnIndex = 2;

  // 查找包含员工名字的行（作为列标题）
  for (let i = 0; i < Math.min(rawData.length, 20); i++) {
    const row = rawData[i];
    // 查找第一个出现员工名字的行（通常列标题包含日期）
    if (row && row.length > 3 && row[3] && typeof row[3] === 'string' &&
        (row[3].includes('年') || row[3].includes('日'))) {
      headerRowIndex = i;
      break;
    }
  }

  if (headerRowIndex === -1) {
    // 备选方案：查找"カテゴリ"行
    for (let i = 0; i < rawData.length; i++) {
      if (rawData[i] && rawData[i][0] === 'カテゴリ') {
        headerRowIndex = i;
        break;
      }
    }
  }

  if (headerRowIndex === -1) {
    throw new Error('无法找到表格标题行，请确保表格格式正确');
  }

  // 获取员工列（从D列开始）
  const employeeNames = [];
  const headerRow = rawData[headerRowIndex];
  for (let colIndex = 3; colIndex < headerRow.length; colIndex++) {
    const name = headerRow[colIndex];
    if (name && typeof name === 'string' && name.trim()) {
      employeeNames.push({
        index: colIndex,
        name: name.trim()
      });
    }
  }

  // 解析技能行（从标题行下一行开始）
  for (let rowIndex = headerRowIndex + 1; rowIndex < rawData.length; rowIndex++) {
    const row = rawData[rowIndex];
    if (!row || !row[skillNameColumnIndex]) {
      continue; // 跳过空行
    }

    const category = row[categoryColumnIndex] || '其他';
    const classification = row[classificationColumnIndex] || '';
    const skillName = row[skillNameColumnIndex];

    // 创建技能记录
    const skill = {
      id: `${category}_${skillName}`.replace(/\s+/g, '_'),
      category: category,
      classification: classification,
      name: skillName
    };

    result.skills.push(skill);

    // 解析每个员工的该技能评级
    for (const employee of employeeNames) {
      const proficiencySymbol = row[employee.index] || '';
      const proficiencyData = PROFICIENCY_LEVELS[proficiencySymbol] || PROFICIENCY_LEVELS[''];

      // 只记录非零级别的数据（减少数据量）
      if (proficiencyData.level > 0 || proficiencySymbol !== '') {
        result.employeeSkills.push({
          employeeName: employee.name,
          skillId: skill.id,
          skillName: skillName,
          category: category,
          symbol: proficiencySymbol,
          level: proficiencyData.level,
          label: proficiencyData.label,
          description: proficiencyData.description
        });
      }

      // 记录员工信息
      if (!result.employees[employee.name]) {
        result.employees[employee.name] = {
          name: employee.name,
          columnIndex: employee.index,
          skills: []
        };
      }
    }
  }

  return result;
}

/**
 * 生成数据库插入SQL
 * @param {Object} parsedData - 解析后的数据
 * @returns {Array<Object>} SQL对象数组
 */
function generateDatabaseQueries(parsedData) {
  const queries = [];

  // 1. 插入或更新员工表
  for (const [employeeName, employeeData] of Object.entries(parsedData.employees)) {
    queries.push({
      type: 'employee',
      sql: `
        INSERT INTO employees (name, created_at, updated_at)
        VALUES ($1, NOW(), NOW())
        ON CONFLICT (name) DO UPDATE SET updated_at = NOW()
        RETURNING id, name
      `,
      values: [employeeName]
    });
  }

  // 2. 插入或更新技能表
  for (const skill of parsedData.skills) {
    queries.push({
      type: 'skill',
      sql: `
        INSERT INTO skills (category, classification, name, skill_key, created_at, updated_at)
        VALUES ($1, $2, $3, $4, NOW(), NOW())
        ON CONFLICT (skill_key) DO UPDATE SET updated_at = NOW()
        RETURNING id, skill_key
      `,
      values: [skill.category, skill.classification, skill.name, skill.id]
    });
  }

  // 3. 插入员工技能关系表
  for (const employeeSkill of parsedData.employeeSkills) {
    queries.push({
      type: 'employee_skill',
      sql: `
        INSERT INTO employee_skills (employee_id, skill_id, proficiency_level, symbol, description)
        VALUES (
          (SELECT id FROM employees WHERE name = $1),
          (SELECT id FROM skills WHERE skill_key = $2),
          $3, $4, $5
        )
        ON CONFLICT (employee_id, skill_id) DO UPDATE SET
          proficiency_level = EXCLUDED.proficiency_level,
          symbol = EXCLUDED.symbol,
          description = EXCLUDED.description,
          updated_at = NOW()
      `,
      values: [
        employeeSkill.employeeName,
        employeeSkill.skillId,
        employeeSkill.level,
        employeeSkill.symbol,
        employeeSkill.description
      ]
    });
  }

  return queries;
}

/**
 * 生成导入结果汇总
 * @param {Object} parsedData - 解析后的数据
 * @returns {Object} 汇总信息
 */
function generateImportSummary(parsedData) {
  return {
    employees: Object.keys(parsedData.employees).length,
    skills: parsedData.skills.length,
    employeeSkills: parsedData.employeeSkills.length,
    proficiencyBreakdown: {
      expert: parsedData.employeeSkills.filter(s => s.level === 3).length,
      capable: parsedData.employeeSkills.filter(s => s.level === 2).length,
      learning: parsedData.employeeSkills.filter(s => s.level === 1).length
    }
  };
}

module.exports = {
  parseSkillSheet,
  extractEmployeeSkills,
  generateDatabaseQueries,
  generateImportSummary,
  PROFICIENCY_LEVELS
};
