const express = require('express');
const router = express.Router();

router.post('/chat', async (req, res) => {
  try {
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    const preferredLocale = req.body?.locale === 'ja' ? 'ja' : 'zh';
    const answerInJapanese = preferredLocale === 'ja' || /[\u3040-\u30ff]/.test(message);
    if (!message) return res.status(400).json({ error: answerInJapanese ? '質問を入力してください。' : '请输入问题。' });

    const pool = req.app.locals.introPool;
    const { rows: employees } = await pool.query(`
      SELECT id, name, name_ja, title, title_ja, gender, current_site, department, group_key, english_role,
             bio, bio_ja, details, details_ja, interests, skills, skill_ratings
      FROM employees
      ORDER BY department, name
    `);
    const skillPool = req.app.locals.dbPool;
    const { rows: importedSkills } = await skillPool.query(`
      SELECT e.name AS employee_name, s.name AS skill_name,
             es.proficiency_level, es.symbol, es.description
      FROM employee_skills es
      JOIN employees e ON e.id = es.employee_id
      JOIN skills s ON s.id = es.skill_id
      ORDER BY e.name, s.category, s.name
    `);
    const normalizeName = (name) => String(name || '').normalize('NFKC').replace(/\s+/g, '').toLocaleLowerCase();
    const importedSkillsByEmployee = new Map();
    for (const record of importedSkills) {
      const key = normalizeName(record.employee_name);
      if (!importedSkillsByEmployee.has(key)) importedSkillsByEmployee.set(key, []);
      importedSkillsByEmployee.get(key).push(record);
    }
    const departmentJa = {
      dev1: '開発本部', dev2: 'プラットフォーム開発部', hr: '管理部', network: 'ネットワーク開発部', kagoshima: '鹿児島開発センター', board: '取締役会', sales: '営業部', newbiz: '新規ビジネス企画室'
    };
    const departmentZh = {
      dev1: '开发本部', dev2: 'プラットフォーム開発部', hr: '管理部', network: 'ネットワーク開発部', kagoshima: '鹿児島開発センター', board: '取締役会', sales: '営業部', newbiz: '新規ビジネス企画室'
    };
    const singingTerms = /唱歌|歌唱|歌う|歌|卡拉[\s-]*ok|カラオケ|karaoke|karaok|sing(?:ing)?/iu;
    const flattenPreferenceText = (value) => {
      if (Array.isArray(value)) return value.map(flattenPreferenceText).filter(Boolean).join(' ');
      if (value && typeof value === 'object') return Object.values(value).map(flattenPreferenceText).filter(Boolean).join(' ');
      return typeof value === 'string' || typeof value === 'number' ? String(value) : '';
    };
    const normalizePreferenceText = (value) => flattenPreferenceText(value)
      .normalize('NFKC')
      .toLocaleLowerCase()
      .replace(/[\s\p{P}\p{Z}]+/gu, '');
    const hasSingingTerm = (value) => singingTerms.test(normalizePreferenceText(value));
    const negativePreferenceQuery = /不喜欢|不喜歡|讨厌|討厭|不感兴趣|不感興趣|嫌い|苦手|dislike|hate|not\s+interested/iu.test(message);
    const positivePreferenceQuery = /喜欢|喜歡|感兴趣|感興趣|兴趣|興趣|爱好|愛好|好き|趣味|like|interest|hobby|enjoy/iu.test(message);
    const isSingingPreferenceQuery = positivePreferenceQuery && !negativePreferenceQuery && singingTerms.test(message);
    const employeeInfoRows = employees.map((employee) => {
      const detailsZh = Array.isArray(employee.details) ? employee.details : [];
      const detailsJa = Array.isArray(employee.details_ja) ? employee.details_ja : [];
      const skills = Array.isArray(employee.skills) && employee.skills.length
        ? employee.skills.map((skill) => `${employee.skill_ratings?.[skill] || ''} ${skill}`.trim()).join(', ')
        : '未填写';
      const importedInterests = flattenPreferenceText(employee.interests);
      const interests = detailsJa[2] || detailsZh[2] || importedInterests || '未填写';
      const gender = employee.gender || '未知';
      const currentSite = employee.current_site || '未分配';
      const detailLabels = [
        '好き・得意なこと（喜欢或擅长的事）',
        '嫌い・苦手なこと（不喜欢或不擅长的事）',
        '趣味・興味（兴趣爱好）',
        '夢（梦想）',
        '好きな食べ物（喜欢的食物）',
        '出身地（出生地）',
        '欲しいもの・行きたい場所（想要的东西或想去的地方）',
        '最近挑戦したいこと（最近想尝试的事）'
      ];
      const details = detailLabels
        .map((label, index) => {
          const values = [
            detailsZh[index] ? `中文: ${detailsZh[index]}` : '',
            detailsJa[index] ? `日本語: ${detailsJa[index]}` : ''
          ].filter(Boolean);
          return values.length ? `${label}: ${values.join(' / ')}` : '';
        })
        .filter(Boolean);
      const importedEmployeeSkills = [employee.name, employee.name_ja]
        .filter(Boolean)
        .flatMap((name) => importedSkillsByEmployee.get(normalizeName(name)) || []);
      const uniqueImportedSkills = [...new Map(importedEmployeeSkills.map((item) => [item.skill_name, item])).values()];
      const skillSheet = uniqueImportedSkills.length
        ? uniqueImportedSkills.map((item) => `${item.skill_name} ${item.symbol}`).join('、')
        : '登録なし';
      const names = employee.name_ja && employee.name_ja !== employee.name ? `${employee.name} / ${employee.name_ja}` : employee.name;
      const positivePreferenceText = [detailsZh[0], detailsJa[0], detailsZh[2], detailsJa[2], employee.interests]
        .map(flattenPreferenceText)
        .filter(Boolean)
        .join(' ');
      const negativePreferenceText = [detailsZh[1], detailsJa[1]].map(flattenPreferenceText).filter(Boolean).join(' ');
      return {
        employee,
        positiveSingingMatch: hasSingingTerm(positivePreferenceText),
        negativeSingingMatch: hasSingingTerm(negativePreferenceText),
        line: `- 名前: ${names} | 役職: ${employee.title_ja || employee.title || '未登録'} | 性別: ${gender} | 専門知識（プロフィール）: ${skills} | 技能表: ${skillSheet} | 現場: ${currentSite} | 趣味・興味: ${interests} | 部署: ${departmentJa[employee.group_key] || employee.department || '未登録'} | 紹介: ${employee.bio_ja || employee.bio || '未登録'} | 詳細: ${details.join('、') || '未登録'}`
      };
    });
    const selectedEmployeeInfoRows = isSingingPreferenceQuery
      ? employeeInfoRows.filter((row) => row.positiveSingingMatch && !row.negativeSingingMatch)
      : employeeInfoRows;
    const employeeInfo = selectedEmployeeInfoRows.map((row) => row.line).join('\n') || (isSingingPreferenceQuery ? '該当する肯定的な登録なし' : '未登録');

    // 调用你们公司的API
    const response = await fetch('https://aigw.ldjp-ai.link/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${process.env.INTERNAL_API_KEY}`
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5',
        messages: [
          {
            role: 'user',
            content: `あなたは人材派遣会社のHR助手です。以下の従業員情報に基づいてユーザーの質問に答えてください。\n\n従業員リスト：\n${employeeInfo}\n\n技能レベルの意味：☆＝得意で人に教えられる、○＝一人で対応できる、△＝入門レベルで支援が必要なことがある、↑＝未経験だが学びたい、技能表に記載なし＝経験・知識の登録なし。↑や記載なしを「できる」として推薦しないでください。\n\n技能に関する推薦ルール：\n- 「Javaが得意な人」なら☆を優先し、必要に応じて○も別のレベルとして示してください。\n- 「Javaを知っている人」「少しできる人」なら△以上を候補にし、各人の記号とレベルを明記してください。\n- 「Javaを学びたい人」「一緒に学べる人」なら↑の人を候補にしてください。スキルを教えられる相手も聞かれた場合は☆の人を案内してください。\n- 該当する登録がなければ、見つからないと伝えてください。\n\n詳細紹介の項目はラベルで意味を区別してください。「好き・得意なこと」は肯定情報、「嫌い・苦手なこと」は否定情報です。\n\n興味・嗜好に関する検索ルール：\n- 「Xが好きな人」「Xに興味がある人」「趣味がXの人」「Xが得意な人」（例：「喜欢唱歌」「兴趣是唱歌」）を探すときは、「好き・得意なこと」と「趣味・興味」の両方を検索してください。どちらか一方にXの肯定情報があれば候補に含め、質問が「好き」でも趣味欄を、「趣味・興味」でも好き・得意欄を必ず確認してください。\n- 従業員情報には中国語と日本語の両方が含まれます。両方の値を検索し、片方の言語だけで判断しないでください。言語が違っても意味で照合し、「唱歌」は「歌」「歌うこと」などと同じ趣味として扱ってください。\n- 歌やカラオケの肯定検索では、従業員リストは「好き・得意なこと」または「趣味・興味」に歌・カラオケの肯定記録がある人に絞られています。リストに該当者がいる場合は、該当者なしと回答せず、その人たちを必ず回答してください。\n- この対応は歌に限らず、質問されたXすべてに適用してください。「嫌い・苦手なこと」にXが書かれている人を、Xが好き・得意・興味ありの候補に絶対に含めないでください。否定情報を肯定の根拠にしたり、肯定情報として言い換えたりしないでください。\n- 同じ項目が肯定欄と否定欄の両方にある場合、その人は肯定検索の候補から除外してください。\n- 条件に合う肯定情報がない場合は、該当者なしと回答してください。\n\nユーザーの質問：${message}\n\n回答ガイドライン：\n- 該当する従業員がいる場合、従業員リストに記載された正確な氏名を必ず本文に含めてください。名前を含めた短い要約を先に書き、役職や質問に関係する理由だけを簡潔に説明してください。\n- 詳細情報を聞かれた場合は、専門知識、趣味、性別、現場など質問に関連する情報を含めてください。\n- 回答はユーザーの質問と同じ言語で書いてください。`
          }
        ]
      })
    });

    const data = await response.json();

    // 检查是否有错误
    if (!response.ok || !Array.isArray(data.choices) || !data.choices[0]) {
      console.error('API错误:', data);
      return res.status(502).json({ error: answerInJapanese ? 'AIサービスでエラーが発生しました。時間をおいて再度お試しください。' : 'AI 服务发生错误，请稍后重试。' });
    }

    const reply = data.choices[0]?.message?.content;
    if (typeof reply !== 'string' || !reply.trim()) {
      return res.status(502).json({ error: answerInJapanese ? '有効な回答を取得できませんでした。' : 'AI 没有返回有效回答。' });
    }
    let normalizedReply = reply.trim();
    const singingPreferenceEmployees = isSingingPreferenceQuery
      ? selectedEmployeeInfoRows.map((row) => row.employee)
      : [];
    if (singingPreferenceEmployees.length) {
      const candidateNames = singingPreferenceEmployees.map((employee) => employee.name_ja || employee.name);
      const normalizedReplyForCandidates = normalizeName(normalizedReply);
      const missingNames = candidateNames.filter((name) => !normalizedReplyForCandidates.includes(normalizeName(name)));
      if (missingNames.length) {
        const label = answerInJapanese ? '歌やカラオケが好きな人として登録されています' : '资料中登记喜欢唱歌或卡拉 OK 的员工有';
        normalizedReply = `${normalizedReply}\n\n${label}：${missingNames.join('、')}。`;
      }
    }
    const normalizeMentionName = (value) => normalizeName(value).replace(/[杨]/g, '楊').replace(/[鲁]/g, '魯');
    const normalizedReplyForNames = normalizeMentionName(normalizedReply);
    const mentionedEmployees = employees.filter((employee) =>
      [employee.name, employee.name_ja].filter(Boolean).some((name) => normalizedReplyForNames.includes(normalizeMentionName(name)))
    );
    const employeeMatches = [...new Map([...mentionedEmployees, ...singingPreferenceEmployees].map((employee) => [employee.id, employee])).values()].map((employee) => {
      const importedEmployeeSkills = [employee.name, employee.name_ja]
        .filter(Boolean)
        .flatMap((name) => importedSkillsByEmployee.get(normalizeName(name)) || []);
      const importedByName = [...new Map(importedEmployeeSkills.map((skill) => [skill.skill_name, skill])).values()];
      const profileSkills = Array.isArray(employee.skills)
        ? employee.skills.map((skill) => `${employee.skill_ratings?.[skill] || ''} ${skill}`.trim())
        : [];
      const skillNames = [...profileSkills, ...importedByName.map((skill) => `${skill.symbol} ${skill.skill_name}`)];
      const department = (answerInJapanese ? departmentJa : departmentZh)[employee.group_key] || employee.department || '未登记';
      return {
        id: employee.id,
        name: answerInJapanese ? employee.name_ja || employee.name : employee.name,
        title: answerInJapanese ? employee.title_ja || employee.title : employee.title || '未填写',
        department,
        currentSite: employee.current_site || '',
        skills: [...new Set(skillNames)],
        bio: answerInJapanese ? employee.bio_ja || employee.bio || '' : employee.bio || ''
      };
    });
    res.json({ reply: normalizedReply, employees: employeeMatches });

  } catch (error) {
    console.error('员工助手请求失败:', error.message);
    const answerInJapanese = req.body?.locale === 'ja' || /[\u3040-\u30ff]/.test(req.body?.message || '');
    res.status(500).json({ error: answerInJapanese ? '社員情報の検索に失敗しました。時間をおいて再度お試しください。' : '员工资料查询失败，请稍后重试。' });
  }
});

module.exports = router;
