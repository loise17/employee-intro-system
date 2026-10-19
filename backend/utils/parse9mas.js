/**
 * ９マス自己紹介.xlsx パーサー
 * 9セル自己紹介シートから社員プロフィールを抽出する
 *
 * シート構造：
 *  行1: ヘッダー（更新日など）
 *  行2以降: 社員ブロック（4行1セット: データ3行 + 空白1行）
 *
 *  各ブロック内の配置：
 *  [好き・得意なこと] | [嫌い・苦手なこと] | [趣味]
 *  [夢]              | [名前・写真・現場]  | [好きな食べ物]
 *  [出身地]          | [今一番ほしいもの]  | [最近取り組みたいこと]
 *
 *  列配置：社員ごとの3列と区切り1列を繰り返す。
 *  使用範囲の開始列が異なるため、「名前・写真」セルから列位置を特定する。
 */

const XLSX = require('xlsx');

/**
 * セル内の ＜ラベル＞ ヘッダーを除去してテキストを整形
 */
function cleanCellText(text) {
  if (!text) return '';
  return text
    .replace(/＜[^＞]+＞\n?/g, '')   // ＜好き・得意なこと＞ などを除去
    .replace(/^[・\-]\s*/gm, '')       // 行頭の・- を除去
    .split('\n')
    .map(l => l.trim())
    .filter(l => l.length > 0)
    .join('\n')
    .trim();
}

/**
 * 名前・現場セルから名前と現場を抽出
 * 例:
 *   "＜名前・写真・現場＞\nはせがわ　たくや\n長谷川　　卓也\n"
 *   "＜名前・写真・現場＞\n名前：善福あや\n現場：本社で研修中"
 */
function parseNameCell(text) {
  if (!text) return { name: null, currentSite: null, nameReading: null };

  const lines = text.split('\n').map(l => l.trim()).filter(l => l);
  let name = null;
  let currentSite = null;
  let nameReading = null;

  for (const line of lines) {
    // ヘッダーラベルをスキップ
    if (line.startsWith('＜') || line.startsWith('<')) continue;

    // 現場ラベルがある場合
    if (line.includes('現場：') || line.includes('現場:')) {
      currentSite = line.replace(/現場[：:]\s*/, '').trim();
      continue;
    }

    // 名前ラベルがある場合（名前：○○）
    if (line.includes('名前：') || line.includes('名前:')) {
      let namePart = line.replace(/名前[：:]\s*/, '').trim();
      // ふりがな（括弧内）を除去
      namePart = namePart.replace(/（[^）]+）/g, '').replace(/\([^)]+\)/g, '').trim();
      if (namePart) name = namePart;
      continue;
    }

    // ふりがな行（ひらがな・スペースのみ）
    if (!nameReading && /^[぀-ゟー\s　]+$/.test(line)) {
      nameReading = line.trim();
      continue;
    }

    // 漢字を含む行 → 名前候補
    if (!name && /[一-鿿]/.test(line)) {
      // 複数スペースを1スペースに統一
      name = line.replace(/[\s　]+/g, ' ').trim();
      continue;
    }
  }

  return { name, currentSite, nameReading };
}

/**
 * 趣味セルから趣味リストを配列として抽出
 */
function parseInterests(text) {
  if (!text) return [];
  const cleaned = cleanCellText(text);
  return cleaned
    .split('\n')
    .map(l => l.replace(/^[・\-\s]+/, '').trim())
    .filter(l => l.length > 0 && l.length < 50); // 極端に長い行は除外
}

/**
 * ９マス自己紹介Excelを解析して社員リストを返す
 * @param {Buffer} buffer - Excelファイルのバッファ
 * @returns {Array} employees - 社員プロフィールの配列
 */
function parse9MasIntro(buffer) {
  const workbook = XLSX.read(buffer, { type: 'buffer' });
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];

  // 2次元配列に変換（空セルはnull）
  const data = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: null });

  const employees = [];

  // 最大列数を取得
  const maxCols = data.reduce((max, row) => Math.max(max, row ? row.length : 0), 0);

  // 各社員3列の中央（ExcelのC列）に「名前・写真」セルがある。
  // sheet_to_jsonの配列先頭は !ref の開始列に依存するため、その分を差し引く。
  const sheetRange = XLSX.utils.decode_range(worksheet['!ref']);
  const firstEmployeeColumn = Math.max(0, 1 - sheetRange.s.c); // 最初の社員はExcelのB列から

  const colGroups = [];
  let col = firstEmployeeColumn;
  while (col + 2 < maxCols) {
    colGroups.push([col, col + 1, col + 2]);
    col += 4; // 3データ列 + 1区切り列
  }

  // 行1（インデックス0）をスキップ（更新日ヘッダー）
  const startRow = 1;
  const blockSize = 4; // 3データ行 + 1空白行

  for (let blockStart = startRow; blockStart < data.length; blockStart += blockSize) {
    const row0 = data[blockStart]     || []; // 好き・得意/嫌い・苦手/趣味
    const row1 = data[blockStart + 1] || []; // 夢/名前・現場/好きな食べ物
    const row2 = data[blockStart + 2] || []; // 出身地/今一番ほしいもの/最近取り組みたいこと

    for (const [c1, c2, c3] of colGroups) {
      const nameText      = row1[c2]; // 名前・写真・現場 セル（中央）
      if (!nameText) continue;

      const likesText     = row0[c1]; // 好き・得意なこと
      const dislikesText  = row0[c2]; // 嫌い・苦手なこと
      const hobbiesText   = row0[c3]; // 趣味
      const dreamText     = row1[c1]; // 夢
      const foodText      = row1[c3]; // 好きな食べ物
      const birthText     = row2[c1]; // 出身地
      const wishText      = row2[c2]; // 今一番ほしいもの・行きたい場所
      const goalsText     = row2[c3]; // 最近取り組みたいこと

      const { name, currentSite } = parseNameCell(nameText);
      if (!name) continue;

      const interests  = parseInterests(hobbiesText);
      const likes      = cleanCellText(likesText);
      const dislikes   = cleanCellText(dislikesText);
      const dream      = cleanCellText(dreamText);
      const food       = cleanCellText(foodText);
      const birthplace = cleanCellText(birthText);
      const wish       = cleanCellText(wishText);
      const goals      = cleanCellText(goalsText);

      // 旧インポート版との照合用。現行版ではbioへは保存せず、詳細8項目へ登録する。
      const bioParts = [];
      if (likes)      bioParts.push(`好き・得意: ${likes.replace(/\n/g, '、')}`);
      if (dislikes)   bioParts.push(`苦手: ${dislikes.replace(/\n/g, '、')}`);
      if (dream)      bioParts.push(`夢: ${dream.replace(/\n/g, '、')}`);
      if (food)       bioParts.push(`好きな食べ物: ${food.replace(/\n/g, '、')}`);
      if (birthplace) bioParts.push(`出身地: ${birthplace.replace(/\n/g, '、')}`);
      if (goals)      bioParts.push(`取り組みたいこと: ${goals.replace(/\n/g, '、')}`);

      employees.push({
        name,
        current_site: currentSite || null,
        interests,
        bio: '',
        legacyBio: bioParts.join(' | '),
        details: [likes, dislikes, interests.join('、'), dream, food, birthplace, wish, goals]
      });
    }
  }

  return employees;
}

module.exports = { parse9MasIntro };
