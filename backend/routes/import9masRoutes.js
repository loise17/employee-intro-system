/**
 * ９マス自己紹介インポート API ルート
 * POST /api/admin/import-9mas  → Excelファイルをアップロードして社員データを登録
 * GET  /api/admin/import-9mas/preview → インポート前にプレビュー確認
 */

const express = require('express');
const multer = require('multer');
const crypto = require('node:crypto');
const { parse9MasIntro } = require('../utils/parse9mas');

const router = express.Router();
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB
  fileFilter: (req, file, cb) => {
    if (file.mimetype.includes('spreadsheet') || /\.xlsx$/i.test(file.originalname)) {
      cb(null, true);
    } else {
      cb(new Error('xlsxファイルのみアップロード可能です'));
    }
  }
});

function requireAdmin(req, res, next) {
  const encoded = (req.get('authorization') || '').match(/^Basic\s+(.+)$/i)?.[1];
  let credentials = '';
  try { credentials = encoded ? Buffer.from(encoded, 'base64').toString('utf8') : ''; } catch {}
  const separator = credentials.indexOf(':');
  const username = separator < 0 ? '' : credentials.slice(0, separator);
  const password = separator < 0 ? '' : credentials.slice(separator + 1);
  const expected = process.env.ADMIN_PASSWORD || '';
  const userMatches = Buffer.from(username).equals(Buffer.from('admin'));
  const passwordMatches = Buffer.from(password).length === Buffer.from(expected).length
    && crypto.timingSafeEqual(Buffer.from(password), Buffer.from(expected));
  if (!expected || !userMatches || !passwordMatches) {
    res.set('WWW-Authenticate', 'Basic realm="Employee Admin"');
    return res.status(401).json({ error: '管理员密码错误或未配置。' });
  }
  next();
}

/**
 * POST /api/admin/import-9mas
 * ９マス自己紹介Excelをインポートして社員テーブルに登録
 */
router.post('/import-9mas', requireAdmin, upload.single('workbook'), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'ファイルが見つかりません。workbookフィールドでアップロードしてください。' });
  }

  const pool = req.app.locals.introPool;
  if (!pool) {
    return res.status(500).json({ error: 'データベース接続が設定されていません' });
  }

  let client;
  try {
    const employees = parse9MasIntro(req.file.buffer);

    if (employees.length === 0) {
      return res.status(400).json({ error: 'Excelから社員データを抽出できませんでした。ファイル形式を確認してください。' });
    }

    client = await pool.connect();
    await client.query('BEGIN');

    const results = {
      inserted: 0,
      updated: 0,
      skipped: 0,
      employees: []
    };

    for (const emp of employees) {
      // 既存の社員を確認
      const existing = await client.query(
        'SELECT id, name, bio, interests, current_site FROM employees WHERE name = $1',
        [emp.name]
      );

      if (existing.rows.length > 0) {
        // 既存社員を更新
        const existingEmp = existing.rows[0];
        const mergedInterests = Array.from(new Set([
          ...(Array.isArray(existingEmp.interests) ? existingEmp.interests : []),
          ...emp.interests
        ]));

        await client.query(
          `UPDATE employees
           SET bio = CASE WHEN bio = $1 THEN '' ELSE bio END,
               interests = $2::jsonb,
               current_site = COALESCE($3, current_site),
               details = $4::jsonb,
               details_ja = $4::jsonb,
               updated_at = NOW()
           WHERE name = $5`,
          [emp.legacyBio, JSON.stringify(mergedInterests), emp.current_site, JSON.stringify(emp.details), emp.name]
        );
        results.updated++;
        results.employees.push({ name: emp.name, action: '更新', current_site: emp.current_site });
      } else {
        // 新規社員を挿入
        const { rows: [{ next: nextNumber }] } = await client.query("SELECT COALESCE(MAX(SUBSTRING(id FROM 4)::integer), 0) + 1 AS next FROM employees WHERE id ~ '^EMP[0-9]+$'");
        const id = `EMP${String(nextNumber).padStart(3, '0')}`;
        await client.query(
          `INSERT INTO employees (id, name, bio, interests, current_site, title, details, details_ja, created_at, updated_at)
           VALUES ($1, $2, $3, $4::jsonb, $5, $6, $7::jsonb, $7::jsonb, NOW(), NOW())`,
          [id, emp.name, emp.bio, JSON.stringify(emp.interests), emp.current_site || '', '', JSON.stringify(emp.details)]
        );
        results.inserted++;
        results.employees.push({ name: emp.name, action: '新規登録', current_site: emp.current_site });
      }
    }

    await client.query('COMMIT');

    res.json({
      message: `インポート完了: ${results.inserted}件新規登録、${results.updated}件更新`,
      summary: {
        total: employees.length,
        inserted: results.inserted,
        updated: results.updated,
        skipped: results.skipped
      },
      employees: results.employees
    });

  } catch (err) {
    if (client) await client.query('ROLLBACK').catch(() => {});
    console.error('９マスインポートエラー:', err);
    res.status(500).json({ error: `インポート失敗: ${err.message}` });
  } finally {
    if (client) client.release();
  }
});

/**
 * POST /api/admin/import-9mas/preview
 * インポート前にExcelの解析結果をプレビュー表示（DBには書き込まない）
 */
router.post('/import-9mas/preview', requireAdmin, upload.single('workbook'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'ファイルが見つかりません' });
  }

  try {
    const employees = parse9MasIntro(req.file.buffer);
    res.json({
      message: `${employees.length}名の社員データを検出しました`,
      employees: employees.map(e => ({
        name: e.name,
        current_site: e.current_site,
        interests: e.interests,
        details: e.details
      }))
    });
  } catch (err) {
    res.status(400).json({ error: `解析失敗: ${err.message}` });
  }
});

module.exports = router;
