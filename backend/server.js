const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');

const root = path.resolve(__dirname, '..', 'frontend');
const port = Number(process.env.PORT || 3000);
const dataDirectory = path.join(__dirname, 'data');
fs.mkdirSync(dataDirectory, { recursive: true });

const database = new DatabaseSync(path.join(dataDirectory, 'employees.sqlite'));
database.exec(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS employees (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    department TEXT NOT NULL DEFAULT '',
    group_key TEXT NOT NULL DEFAULT 'dev1',
    english_role TEXT NOT NULL DEFAULT '',
    bio TEXT NOT NULL DEFAULT '',
    photo TEXT NOT NULL DEFAULT '',
    details TEXT NOT NULL DEFAULT '["","","","","","","",""]',
    skills TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

const existingColumns = new Set(database.prepare('PRAGMA table_info(employees)').all().map((column) => column.name));
for (const [column, definition] of [
  ['name_ja', "TEXT NOT NULL DEFAULT ''"],
  ['title_ja', "TEXT NOT NULL DEFAULT ''"],
  ['bio_ja', "TEXT NOT NULL DEFAULT ''"],
  ['details_ja', `TEXT NOT NULL DEFAULT '["","","","","","","",""]'`]
]) {
  if (!existingColumns.has(column)) database.exec(`ALTER TABLE employees ADD COLUMN ${column} ${definition}`);
}

const employeeCount = database.prepare('SELECT COUNT(*) AS count FROM employees').get().count;
if (employeeCount === 0) {
  const now = new Date().toISOString();
  const insert = database.prepare(`
    INSERT INTO employees (id, name, title, department, group_key, english_role, bio, photo, details, skills, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const seeds = [
    ['EMP001', '朱勇红', '项目负责人', '开发1组', 'dev1', 'PRODUCT & STRATEGY', '连接用户需求与产品方向，推动团队把复杂问题转化为简单、可靠的解决方案。', 'images/zhu-yonghong.jpg', ['Java', 'Spring Boot', 'Docker']],
    ['EMP002', '张媛媛', '技术负责人', '开发2组', 'dev2', 'ENGINEERING', '负责系统架构与工程质量，关注安全、性能以及可以长期演进的技术基础。', '', []],
    ['EMP003', '周宁', '体验设计师', '人事部', 'hr', 'DESIGN', '从研究到交互与视觉，让每一次操作自然清晰，也让技术产品拥有温度。', '', []]
  ];
  database.exec('BEGIN IMMEDIATE');
  try {
    for (const [id, name, title, department, groupKey, englishRole, bio, photo, skills] of seeds) {
      insert.run(id, name, title, department, groupKey, englishRole, bio, photo, JSON.stringify(Array(8).fill('')), JSON.stringify(skills), now, now);
    }
    database.exec('COMMIT');
  } catch (error) {
    database.exec('ROLLBACK');
    throw error;
  }
}

database.exec("UPDATE employees SET photo = 'images/' || photo WHERE photo <> '' AND photo NOT LIKE '%/%' AND photo NOT LIKE '%:%'");

const groups = new Set(['dev1', 'dev2', 'hr', 'sd3']);
const selectEmployees = database.prepare('SELECT * FROM employees ORDER BY id');
const selectEmployee = database.prepare('SELECT * FROM employees WHERE id = ?');

function employeeFromRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    title: row.title,
    department: row.department,
    group: row.group_key,
    englishRole: row.english_role,
    bio: row.bio,
    nameJa: row.name_ja,
    titleJa: row.title_ja,
    bioJa: row.bio_ja,
    photo: row.photo,
    details: JSON.parse(row.details),
    detailsJa: JSON.parse(row.details_ja),
    skills: JSON.parse(row.skills),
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
  if (!groups.has(group)) throw Object.assign(new Error('分组必须是 dev1、dev2、hr 或 sd3。'), { status: 400 });
  if ([details, detailsJa].some((list) => !Array.isArray(list) || list.length !== 8 || list.some((item) => typeof item !== 'string' || item.length > 1000))) {
    throw Object.assign(new Error('详细资料必须是 8 项、每项不超过 1000 个字符的文本数组。'), { status: 400 });
  }
  return { name, title, department, group, englishRole, bio, photo, details, nameJa, titleJa, bioJa, detailsJa };
}

function handleEmployees(request, response, url) {
  if (request.method === 'GET' && url.pathname === '/api/v1/employees') {
    sendJson(response, 200, selectEmployees.all().map(employeeFromRow));
    return;
  }
  const match = url.pathname.match(/^\/api\/v1\/employees\/(EMP\d+)$/i);
  if (request.method === 'PUT' && match) return updateEmployee(request, response, match[1].toUpperCase());
  if (request.method === 'POST' && url.pathname === '/api/v1/employees') return createEmployee(request, response);
  return false;
}

async function createEmployee(request, response) {
  try {
    const payload = await readJson(request);
    const employee = cleanEmployee(payload);
    const nextNumber = database.prepare("SELECT COALESCE(MAX(CAST(SUBSTR(id, 4) AS INTEGER)), 0) + 1 AS next FROM employees WHERE id GLOB 'EMP[0-9]*'").get().next;
    const id = `EMP${String(nextNumber).padStart(3, '0')}`;
    const now = new Date().toISOString();
    database.prepare(`INSERT INTO employees (id, name, title, department, group_key, english_role,     bio, photo, details, name_ja, title_ja, bio_ja, details_ja, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, employee.name, employee.title, employee.department, employee.group, employee.englishRole, employee.bio, employee.photo, JSON.stringify(employee.details), employee.nameJa, employee.titleJa, employee.bioJa, JSON.stringify(employee.detailsJa), now, now);
    sendJson(response, 201, employeeFromRow(selectEmployee.get(id)));
  } catch (error) {
    sendJson(response, error.status || 500, { error: error.message || '员工创建失败。' });
  }
}

async function updateEmployee(request, response, id) {
  try {
    const row = selectEmployee.get(id);
    if (!row) return sendJson(response, 404, { error: '没有找到该员工。' });
    const current = employeeFromRow(row);
    const employee = cleanEmployee(await readJson(request), current);
    const now = new Date().toISOString();
    database.prepare(`UPDATE employees SET name = ?, title = ?, department = ?, group_key = ?, english_role = ?, bio = ?, photo = ?,     details = ?, name_ja = ?, title_ja = ?, bio_ja = ?, details_ja = ?, updated_at = ? WHERE id = ?`)
          .run(employee.name, employee.title, employee.department, employee.group, employee.englishRole, employee.bio, employee.photo, JSON.stringify(employee.details), employee.nameJa, employee.titleJa, employee.bioJa, JSON.stringify(employee.detailsJa), now, id);
    sendJson(response, 200, employeeFromRow(selectEmployee.get(id)));
  } catch (error) {
    sendJson(response, error.status || 500, { error: error.message || '员工信息保存失败。' });
  }
}

async function handleSkills(request, response, id) {
  const row = selectEmployee.get(id);
  if (!row) return sendJson(response, 404, { error: '没有找到该员工。' });
  if (request.method === 'GET') return sendJson(response, 200, { employeeId: id, skills: JSON.parse(row.skills) });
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
    database.prepare('UPDATE employees SET skills = ?, updated_at = ? WHERE id = ?').run(JSON.stringify(skills), new Date().toISOString(), id);
    sendJson(response, 200, { employeeId: id, skills });
  } catch (error) {
    sendJson(response, error.status || 500, { error: error.message || '技术专长保存失败。' });
  }
}

function serveStatic(request, response, url) {
  const requested = url.pathname === '/' ? '/index.html' : url.pathname;
  let filePath;
  try {
    filePath = path.resolve(root, `.${decodeURIComponent(requested)}`);
  } catch {
    response.writeHead(400);
    return response.end('Bad request');
  }
  if (!filePath.startsWith(root + path.sep)) {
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
  const employeeHandled = handleEmployees(request, response, url);
  if (employeeHandled !== false) return;
  const skillsMatch = url.pathname.match(/^\/api\/v1\/employees\/(EMP\d+)\/skills$/i);
  if (skillsMatch) return void handleSkills(request, response, skillsMatch[1].toUpperCase());
  if (request.method === 'GET') return serveStatic(request, response, url);
  response.writeHead(405, { Allow: 'GET, POST, PUT' });
  response.end('Method not allowed');
});

server.listen(port, '127.0.0.1', () => {
  console.log(`员工介绍服务已启动：http://127.0.0.1:${port}`);
  console.log(`SQLite 数据库：${path.join(dataDirectory, 'employees.sqlite')}`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => {
      database.close();
      process.exit(0);
    });
  });
}