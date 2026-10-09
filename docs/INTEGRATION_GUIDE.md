# 员工技能表格导入系统集成指南

## 概览
这个系统可以将日本格式的员工技能评价表（Excel）导入到PostgreSQL数据库，并根据符号（☆△○）来区分员工的技能熟练度。

**熟练度等级对应关系：**
- `☆` → 级别3 - 得意（能教别人）
- `○` → 级别2 - 可以（一个人能做）
- `△` → 级别1 - 有帮助（有帮助能做）
- `空` → 级别0 - 未经验（无法做）

## 第1步：数据库初始化

### 创建表和视图
```bash
psql -U postgres -d your_database -f init_skills_db.sql
```

或在PostgreSQL客户端中直接运行 `init_skills_db.sql` 的内容。

**表结构：**
- `employees` - 员工信息
- `skills` - 技能目录
- `employee_skills` - 员工技能关系表（存储熟练度）

## 第2步：安装依赖

在你的Node.js项目中安装所需的包：

```bash
npm install xlsx multer
```

## 第3步：整合到Express服务器

### 3.1 在 `backend/server.js` 中添加路由

```javascript
const express = require('express');
const { Pool } = require('pg');
const skillRoutes = require('./routes/skillRoutes');

const app = express();

// PostgreSQL 连接池
const pool = new Pool({
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASSWORD,
  host: process.env.DB_HOST || 'localhost',
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_NAME || 'your_database'
});

// 存储连接池，供路由使用
app.locals.dbPool = pool;

// 注册技能导入路由
// 这些API在 /api/admin 前缀下
app.use('/api/admin', skillRoutes);

app.listen(3000, () => {
  console.log('Server running on port 3000');
});
```

### 3.2 创建路由文件

将 `skillRoutes.js` 保存到 `backend/routes/skillRoutes.js`

### 3.3 导入模块

将 `skillImport.js` 保存到 `backend/utils/skillImport.js`，并在 `skillRoutes.js` 中导入：

```javascript
const { parseSkillSheet, generateDatabaseQueries, generateImportSummary } = require('../utils/skillImport');
```

## 第4步：使用API

### 导入技能表格

```bash
curl -X POST http://localhost:3000/api/admin/skills/import \
  -F "workbook=@employee_skills.xlsx"
```

**预期响应：**
```json
{
  "message": "导入成功",
  "summary": {
    "employees": 10,
    "skills": 45,
    "employeeSkills": 120,
    "proficiencyBreakdown": {
      "expert": 25,
      "capable": 60,
      "learning": 35
    },
    "importedRecords": 120,
    "timestamp": "2024-10-08T10:30:00Z"
  }
}
```

### 获取员工的所有技能

```bash
curl http://localhost:3000/api/admin/employee/田中太郎
```

**响应示例：**
```json
{
  "employee": "田中太郎",
  "skills": [
    {
      "skill_name": "Java",
      "category": "プログラミング言語",
      "classification": "プログラミング言語",
      "proficiency_level": 3,
      "symbol": "☆",
      "description": "能教别人",
      "level_label": "得意"
    },
    {
      "skill_name": "Python",
      "category": "プログラミング言語",
      "proficiency_level": 2,
      "symbol": "○",
      "description": "可以",
      "level_label": "可以"
    }
  ],
  "total": 2
}
```

### 获取某技能类别的所有技能和员工

```bash
curl http://localhost:3000/api/admin/skills/category/プログラミング言語
```

### 获取特定熟练度的技能

```bash
# level=3 获取"得意"的技能
curl http://localhost:3000/api/admin/skills/proficiency/3

# level=2 获取"可以"的技能
curl http://localhost:3000/api/admin/skills/proficiency/2

# level=1 获取"有帮助"的技能
curl http://localhost:3000/api/admin/skills/proficiency/1
```

## 第5步：使用SQL视图查询数据

### 查询员工技能总览
```sql
SELECT * FROM employee_skills_view
WHERE employee_name = '田中太郎'
AND proficiency_level >= 2;  -- 只显示"可以"及以上的技能
```

### 查询技能覆盖率
```sql
SELECT * FROM skill_coverage_stats
WHERE category = 'プログラミング言語'
ORDER BY total_employees_with_skill DESC;
```

### 查询员工技能矩阵
```sql
SELECT * FROM employee_skill_matrix
ORDER BY expert_count DESC;
```

## Excel表格格式要求

你的Excel文件应该遵循以下格式：

1. **标题行**：包含员工名称（通常从D列开始）
2. **技能行**：
   - A列：技能类别
   - B列：分类
   - C列：技能名称
   - D列及以后：对应员工的熟练度符号

**示例：**
```
| A类别 | B分类 | C技能 | D田中太郎 | E山田花子 | ...
|------|------|------|---------|---------|
| プログラミング | プログラミング言語 | Java | ☆ | ○ | ...
| プログラミング | プログラミング言語 | Python | ○ | △ | ...
| 通信 | 通信技術 | SSH | ☆ |  | ...
```

## 代码示例

### 在前端调用导入API

```javascript
async function importSkillsFile() {
  const fileInput = document.getElementById('skillFile');
  const file = fileInput.files[0];
  
  if (!file) {
    alert('请选择文件');
    return;
  }

  const formData = new FormData();
  formData.append('workbook', file);

  try {
    const response = await fetch('/api/admin/skills/import', {
      method: 'POST',
      body: formData
    });

    const result = await response.json();
    
    if (response.ok) {
      console.log('导入成功！');
      console.log(`导入了 ${result.summary.employees} 名员工`);
      console.log(`导入了 ${result.summary.skills} 个技能`);
      console.log(`导入了 ${result.summary.employeeSkills} 条技能记录`);
    } else {
      alert('导入失败: ' + result.error);
    }
  } catch (error) {
    alert('请求失败: ' + error.message);
  }
}
```

### 查询特定员工的技能

```javascript
async function getEmployeeSkills(employeeName) {
  try {
    const response = await fetch(`/api/admin/employee/${employeeName}`);
    const data = await response.json();
    
    console.log(`${employeeName} 的技能:`);
    data.skills.forEach(skill => {
      console.log(`  ${skill.skill_name} (${skill.category}) - ${skill.level_label}`);
    });
  } catch (error) {
    console.error('查询失败:', error);
  }
}
```

## 故障排除

### 问题：导入失败，提示"无法找到表格标题行"

**原因**：Excel文件的格式与预期不符
**解决**：
1. 检查表格中是否包含员工名称列
2. 确保技能名称列不为空
3. 如果表格结构非常特殊，可能需要修改 `parseSkillSheet` 函数

### 问题：数据库约束错误

**原因**：可能是员工名称或技能ID重复
**解决**：使用 `ON CONFLICT` 语句自动更新（代码中已包含）

### 问题：导入了但查询不到数据

**原因**：可能员工名称不完全匹配（空格、特殊字符）
**解决**：
```sql
-- 检查数据是否存在
SELECT * FROM employees LIMIT 10;
SELECT * FROM skills LIMIT 10;
SELECT * FROM employee_skills LIMIT 10;

-- 检查员工名称（可能有空格）
SELECT name, LENGTH(name) FROM employees;
```

## 安全建议

1. **认证**：生产环境中应添加API认证（当前示例中没有）
2. **文件大小限制**：配置multer的大小限制
3. **输入验证**：验证员工名称、技能名称等
4. **数据备份**：导入前备份数据库

```javascript
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB
  }
});
```

## 性能优化建议

- 对于大量数据导入，考虑使用批量插入
- 定期分析表格以维持查询性能
- 在频繁查询的列上创建索引（已在SQL中包含）

## 扩展功能

### 添加技能验证工作流
```sql
ALTER TABLE employee_skills ADD COLUMN verified BOOLEAN DEFAULT FALSE;
ALTER TABLE employee_skills ADD COLUMN verified_by INTEGER REFERENCES employees(id);
ALTER TABLE employee_skills ADD COLUMN verified_at TIMESTAMP;
```

### 添加版本控制
```sql
CREATE TABLE employee_skills_history (
  id SERIAL PRIMARY KEY,
  employee_id INTEGER,
  skill_id INTEGER,
  proficiency_level INTEGER,
  symbol VARCHAR(10),
  imported_at TIMESTAMP,
  import_batch_id VARCHAR(255)
);
```

## 支持

如有问题，检查以下内容：
1. PostgreSQL连接是否正常
2. Excel文件格式是否符合要求
3. 所有必要的npm包是否已安装
4. 数据库表是否已创建
