(() => {
  const input = document.querySelector('#employee-search');
  const clear = document.querySelector('#employee-search-clear');
  const result = document.querySelector('#employee-search-result');
  const empty = document.querySelector('#employee-search-empty');
  const groups = [...document.querySelectorAll('.team-group')];
  const departmentAliases = {
    board: ['董事会', '董事會', '取締役会', 'board of directors'],
    dev1: ['开发本部', '開発本部', 'development hq'],
    dev2: ['平台开发部', '平台開発部', 'プラットフォーム開発部', 'platform development'],
    hr: ['管理部', '管理本部', '人事部', 'administration'],
    network: ['网络开发部', '網絡開發部', 'ネットワーク開発部', 'network development'],
    kagoshima: ['鹿儿岛开发中心', '鹿兒島開發中心', '鹿児島開発センター', 'kagoshima development center'],
    sales: ['营业部', '營業部', '営業部', 'sales'],
    newbiz: ['新規ビジネス企画室', 'new business planning']
  };
  const normalize = (value) => String(value || '').normalize('NFKC').toLocaleLowerCase().replace(/[\s\p{P}\p{Z}]/gu, '');
  const toyCategoryTerms = ['おもちゃ', '玩具', 'toy', 'toys'].map(normalize);
  const toySearchAliases = [...toyCategoryTerms, 'クロミ', 'kuromi', '酷洛米', '库洛米', '克罗米', 'ガンダム', 'gundam', '高达'].map(normalize);
  const matchesSearchTerm = (term, text) => {
    const aliases = toyCategoryTerms.some((category) => term.includes(category)) ? toySearchAliases : [term];
    return aliases.some((alias) => text.includes(alias));
  };

  function filterEmployees() {
    const terms = input.value.trim().split(/[\s\p{Z}]+/u).map(normalize).filter(Boolean);
    const hasQuery = terms.length > 0;
    let matchCount = 0;
    groups.forEach((group) => {
      const groupKey = group.dataset.group;
      const groupHeading = normalize(group.querySelector('.team-group-heading')?.textContent);
      const aliases = (departmentAliases[groupKey] || []).map(normalize);
      const groupSearchText = [groupHeading, ...aliases].join(' ');
      const departmentMatches = hasQuery && terms.every((term) => groupSearchText.includes(term));
      const cards = [...group.querySelectorAll('.person')];
      let groupMatches = 0;
      cards.forEach((card) => {
        const profile = document.getElementById(`${card.dataset.employeeId?.toLowerCase()}-profile`);
        const visibleText = [...card.querySelectorAll('[data-employee-field], [data-field]')]
          .map((field) => field.textContent)
          .join(' ');
        const interestText = [...(profile?.querySelectorAll('[data-employee-field="detail-0"], [data-employee-field="detail-2"]') || [])]
          .map((field) => field.textContent)
          .join(' ');
        const employeeText = normalize(`${visibleText} ${interestText} ${card.dataset.searchInterest || ''}`);
        const matched = !hasQuery || departmentMatches || terms.every((term) => matchesSearchTerm(term, employeeText));
        card.classList.toggle('is-search-hidden', !matched);
        if (matched) groupMatches += 1;
      });
      group.classList.toggle('is-search-hidden', hasQuery && groupMatches === 0);
      matchCount += groupMatches;
    });
    clear.hidden = !hasQuery;
    empty.hidden = !hasQuery || matchCount > 0;
    result.textContent = hasQuery
      ? (document.documentElement.lang.startsWith('ja') ? `${matchCount}名見つかりました` : `找到 ${matchCount} 位员工`)
      : '';
  }

  input.addEventListener('input', filterEmployees);
  clear.addEventListener('click', () => {
    input.value = '';
    filterEmployees();
    input.focus();
  });
  new MutationObserver(filterEmployees).observe(document.querySelector('.team-groups'), { childList: true, subtree: true });
})();
