(() => {
  const localeKey = 'codeguard-page-locale';
  const translations = new Map([
    ['认识团队', 'チーム紹介'], ['认识每一位', '一人ひとりの'], ['创造者。', 'クリエイター。'],
    ['我们来自不同领域，因为对可靠技术与优秀体验的共同追求走到一起。', '異なる分野から集まり、信頼できる技術と優れた体験を共に追求しています。'],
    ['向下了解团队', 'スクロールしてチームを見る'], ['员工介绍', 'スタッフ紹介'],
    ['开发本部', '開発本部'], ['平台开发部', 'プラットフォーム開発部'], ['人事部', '管理部'], ['管理部', '管理部'], ['取締役会', '取締役会'], ['営業部', '営業部'],
    ['＋ 添加同事', '＋ メンバーを追加'], ['查看详细资料 →', 'プロフィールを見る →'],
    ['我的技术专长', '得意な技術'],
    ['选择一位员工，再勾选擅长或经常使用的技术。每位员工的选择会独立保存在当前浏览器中。', 'スタッフを選び、得意または日常的に使用する技術を選択してください。選択内容はスタッフごとにこのブラウザへ保存されます。'],
    ['没有匹配的技术，可以在下面添加。', '一致する技術がありません。下から追加できます。'],
    ['＋ 添加技术', '＋ 技術を追加'], ['清空', 'クリア'], ['保存专长', '得意分野を保存'],
    ['尚未选择技术', '技術が選択されていません'], ['没有找到匹配的员工，请尝试其他关键词。', '該当するスタッフが見つかりません。別のキーワードをお試しください。'],
    ['返回团队名片', 'チームカードに戻る'],
    ['＜喜欢、擅长的事情＞', '＜好き・得意なこと＞'], ['＜不喜欢、不擅长的事情＞', '＜嫌い・苦手なこと＞'],
    ['＜兴趣爱好＞', '＜趣味＞'], ['＜梦想＞', '＜夢＞'], ['＜喜欢的食物＞', '＜好きな食べ物＞'],
    ['＜出生地＞', '＜出身地＞'], ['＜现在最想要的东西或\n最想去的地方＞', '＜今一番ほしいものや\n行きたい場所など＞'],
    ['＜最近想尝试的事情＞', '＜最近取り組みたいこと＞'], ['未填写', '未登録'],
    ['自我介绍附件', '自己紹介の添付ファイル'], ['选择附件', 'ファイルを選択'], ['打开附件', '添付を開く'],
    ['下载附件', '添付をダウンロード'], ['删除附件', '添付を削除'], ['尚未添加附件', '添付ファイルなし'],
    ['🤖 AI员工助手', '🤖 AIスタッフ検索アシスタント'], ['发送', '送信'],
    ['可以询问团队成员、职位或技术专长。', 'メンバーの氏名、役職、得意分野や趣味について質問できます。'],
    ['试试这样问', '質問例'], ['谁擅长 Java？', 'Javaが得意な人は？'], ['谁对摄影感兴趣？', '写真に興味がある人は？'],
    ['谁想学习 Python？', 'Pythonを学びたい人は？'], ['取締役会有哪些成员？', '取締役会のメンバーは？']
  ]);
  const reverseTranslations = new Map([...translations].map(([zh, ja]) => [ja, zh]));
  const placeholders = {
    zh: { employee: '检索员工姓名、职位、部门或兴趣', skill: '搜索技术，例如 Java、React…', custom: '添加其他技术，例如 Rust', chat: '询问同事的技能、兴趣或派遣先，例如：谁擅长 Java？' },
    ja: { employee: '氏名・役職・部署・趣味を検索', skill: '技術を検索（Java、React など）', custom: 'その他の技術を追加（Rust など）', chat: '技術・趣味・派遣先を質問（例：Javaが得意な人は？）' }
  };

  function translateTextNodes(root, dictionary) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach((node) => {
      const value = node.nodeValue;
      const trimmed = value.trim();
      if (!trimmed) return;
      const translated = dictionary.get(trimmed);
      if (translated) node.nodeValue = value.replace(trimmed, translated);
    });
  }

  function applyLocale(locale) {
    translateTextNodes(document.body, locale === 'ja' ? translations : reverseTranslations);
    document.querySelector('#employee-search').placeholder = placeholders[locale].employee;
    document.querySelectorAll('[data-skill-search]').forEach((input) => { input.placeholder = placeholders[locale].skill; });
    document.querySelectorAll('[data-skill-custom-input]').forEach((input) => { input.placeholder = placeholders[locale].custom; });
    const chatInput = document.querySelector('#userInput');
    if (chatInput) {
      chatInput.placeholder = placeholders[locale].chat;
      chatInput.setAttribute('aria-label', locale === 'ja' ? '社員について質問を入力' : '输入关于员工的问题');
    }
    const chatbox = document.querySelector('#chatbox');
    if (chatbox) chatbox.setAttribute('aria-label', locale === 'ja' ? 'チャットメッセージ' : '对话消息');
    document.querySelectorAll('[data-locale]').forEach((button) => {
      const active = button.dataset.locale === locale;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
  }

  function setLocale(locale) {
    document.documentElement.lang = locale === 'ja' ? 'ja' : 'zh-CN';
    localStorage.setItem(localeKey, locale);
    window.dispatchEvent(new CustomEvent('locale-changed', { detail: { locale } }));
    applyLocale(locale);
    document.querySelector('#employee-search').dispatchEvent(new Event('input'));
  }

  window.addEventListener('employees-loaded', () => applyLocale(document.documentElement.lang.startsWith('ja') ? 'ja' : 'zh'));
  document.querySelectorAll('[data-locale]').forEach((button) => button.addEventListener('click', () => setLocale(button.dataset.locale)));
  setLocale(localStorage.getItem(localeKey) === 'ja' ? 'ja' : 'zh');
})();
