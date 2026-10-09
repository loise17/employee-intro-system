# 员工技能导入系统 - 快速参考

## 🎯 核心概念

| 符号 | 等级 | 含义 | 数值 |
|------|------|------|------|
| ☆ | 3 | 得意 | 能教别人 |
| ○ | 2 | 可以 | 一个人能做 |
| △ | 1 | 有帮助 | 有帮助能做 |
| 空 | 0 | 未经验 | 无法做 |

## 📋 文件清单

| 文件 | 用途 | 位置 |
|------|------|------|
| `skillImport.js` | Excel解析核心模块 | `backend/utils/` |
| `skillRoutes.js` | Express路由和API | `backend/routes/` |
| `init_skills_db.sql` | 数据库初始化脚本 | 数据库 |
| `example_usage.js` | 使用示例代码 | 参考 |
| `INTEGRATION_GUIDE.md` | 详细集成指南 | 文档 |

## 🚀 快速开始（5分钟）

### 1️⃣ 初始化数据库
```bash
psql -U postgres -d your_db < init_skills_db.sql
```

### 2️⃣ 安装依赖
```bash
npm install xlsx multer
```

### 3️⃣ 添加路由（backend/server.js）
```javascript
const skillRoutes = require('./routes/skillRoutes');
app.use('/api/admin', skillRoutes);
app.locals.dbPool = pool;  // PostgreSQL连接池
```

### 4️⃣ 导入Excel文件
```bash
curl -X POST http://localhost:3000/api/admin/skills/import \
  -F "workbook=@skills.xlsx"
```

## 🔌 API速查

### 导入技能表格
```
POST /api/admin/skills/import
Content-Type: multipart/form-data
Body: workbook (xlsx文件)

Response: { message, summary { employees, skills, employeeSkills, ... } }
```

### 查询员工技能
```
GET /api/admin/employee/{employeeName}

Response: { employee, skills: [{skill_name, level, symbol, ...}], total }
```

### 查询技能分类
```
GET /api/admin/skills/category/{category}

Response: { category, skills: [...], uniqueSkills: [...] }
```

### 查询熟练度等级
```
GET /api/admin/skills/proficiency/{level}
level: 1=有帮助, 2=可以, 3=得意

Response: { proficiencyLevel, levelLabel, results: [...], total }
```

## 💾 数据库表结构

### employees 表
```sql
id          INTEGER PRIMARY KEY
name        VARCHAR(255) UNIQUE  -- 员工名字
email       VARCHAR(255)
department  VARCHAR(255)
created_at  TIMESTAMP
updated_at  TIMESTAMP
```

### skills 表
```sql
id             INTEGER PRIMARY KEY
category       VARCHAR(255)      -- 技能类别
classification VARCHAR(255)      -- 分类
name           VARCHAR(255)      -- 技能名称
skill_key      VARCHAR(255)      -- 唯一标识
description    TEXT
created_at     TIMESTAMP
updated_at     TIMESTAMP
```

### employee_skills 表
```sql
id                 INTEGER PRIMARY KEY
employee_id        INTEGER         -- 员工ID
skill_id           INTEGER         -- 技能ID
proficiency_level  INTEGER 0-3     -- 熟练度等级
symbol             VARCHAR(10)     -- 原始符号 ☆○△
description        TEXT
created_at         TIMESTAMP
updated_at         TIMESTAMP
UNIQUE(employee_id, skill_id)
```

## 📊 SQL视图查询

### 员工技能总览视图
```sql
SELECT * FROM employee_skills_view
WHERE employee_name = '田中太郎';
```

### 技能覆盖率统计视图
```sql
SELECT * FROM skill_coverage_stats
WHERE category = 'プログラミング言語';
```

### 员工技能矩阵视图
```sql
SELECT * FROM employee_skill_matrix
ORDER BY expert_count DESC;
```

## 🔍 常见查询

### 查找某员工的所有"得意"技能
```sql
SELECT s.name, s.category
FROM employee_skills es
JOIN skills s ON es.skill_id = s.id
JOIN employees e ON es.employee_id = e.id
WHERE e.name = '山田太郎'
AND es.proficiency_level = 3
ORDER BY s.category, s.name;
```

### 查找缺乏人手的关键技能
```sql
SELECT s.name, s.category, COUNT(DISTINCT es.employee_id) as count
FROM skills s
LEFT JOIN employee_skills es ON s.id = es.skill_id
WHERE es.proficiency_level >= 2
GROUP BY s.id
HAVING COUNT(DISTINCT es.employee_id) < 2
ORDER BY count ASC;
```

### 查找最有才华的员工
```sql
SELECT e.name, COUNT(*) as skill_count, COUNT(CASE WHEN es.proficiency_level=3 THEN 1 END) as experts
FROM employee_skills es
JOIN employees e ON es.employee_id = e.id
WHERE es.proficiency_level >= 2
GROUP BY e.id
ORDER BY experts DESC, skill_count DESC;
```

## 🎨 前端代码片段

### 导入文件
```javascript
const file = document.getElementById('skillFile').files[0];
const formData = new FormData();
formData.append('workbook', file);

fetch('/api/admin/skills/import', {
  method: 'POST',
  body: formData
})
.then(r => r.json())
.then(data => {
  console.log(`导入成功: ${data.summary.employees}名员工, ${data.summary.skills}个技能`);
});
```

### 查询员工技能并显示
```javascript
fetch(`/api/admin/employee/田中太郎`)
  .then(r => r.json())
  .then(data => {
    data.skills.forEach(skill => {
      const icon = skill.symbol === '☆' ? '⭐' : skill.symbol === '○' ? '✓' : '△';
      console.log(`${icon} ${skill.skill_name} - ${skill.level_label}`);
    });
  });
```

### 按熟练度分类显示
```javascript
async function showSkillsByLevel() {
  const levels = [3, 2, 1];
  for (const level of levels) {
    const res = await fetch(`/api/admin/skills/proficiency/${level}`);
    const data = await res.json();
    console.log(`${data.levelLabel}: ${data.total}条记录`);
  }
}
```

## ⚙️ 后端集成代码片段

### 完整集成示例
```javascript
const express = require('express');
const { Pool } = require('pg');
const skillRoutes = require('./routes/skillRoutes');

const app = express();
const pool = new Pool({
  connectionString: process.env.DATABASE_URL
});

app.locals.dbPool = pool;
app.use('/api/admin', skillRoutes);

app.listen(3000, () => console.log('Ready'));
```

### 自定义路由：获取员工排名
```javascript
app.get('/api/skills/leaderboard', async (req, res) => {
  const result = await pool.query(`
    SELECT name, expert_count, capable_count, total_skills
    FROM employee_skill_matrix
    ORDER BY expert_count DESC, capable_count DESC
    LIMIT 10
  `);
  res.json(result.rows);
});
```

## 🔧 故障排除

| 问题 | 原因 | 解决方案 |
|------|------|----------|
| 导入失败：找不到标题行 | Excel格式不符 | 检查表格结构，运行示例文件 |
| 查询无结果 | 数据未导入 | 检查导入响应，查询表是否有数据 |
| 数据重复 | 重复导入 | 使用ON CONFLICT自动更新 |
| 性能慢 | 表太大 | 检查索引创建情况 |
| 连接错误 | 数据库连接失败 | 检查DATABASE_URL环境变量 |

## 📈 性能建议

- ✅ 索引已在初始化脚本中创建
- ✅ 视图已优化，支持聚合查询
- ✅ 使用ON CONFLICT实现高效的幂等导入
- ⚠️ 导入大量数据时使用事务（已实现）
- ⚠️ 考虑为高频查询添加缓存

## 🔐 安全检查清单

- [ ] 添加API身份验证
- [ ] 配置multer文件大小限制
- [ ] 验证Excel文件内容
- [ ] 记录导入操作日志
- [ ] 定期备份PostgreSQL数据库
- [ ] 对敏感数据进行访问控制

## 📞 支持

更多详情请查看：
- **集成指南**: `INTEGRATION_GUIDE.md`
- **示例代码**: `example_usage.js`
- **数据库脚本**: `init_skills_db.sql`
