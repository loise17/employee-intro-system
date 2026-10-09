(() => {
  const input = document.querySelector('#employee-search');
  const clear = document.querySelector('#employee-search-clear');
  const result = document.querySelector('#employee-search-result');
  const empty = document.querySelector('#employee-search-empty');
  const groups = [...document.querySelectorAll('.team-group')];

  function filterEmployees() {
    const keyword = input.value.trim().toLocaleLowerCase();
    let matchCount = 0;
    groups.forEach((group) => {
      const cards = [...group.querySelectorAll('.person')];
      let groupMatches = 0;
      cards.forEach((card) => {
        const matched = !keyword || card.textContent.toLocaleLowerCase().includes(keyword);
        card.classList.toggle('is-search-hidden', !matched);
        if (matched) groupMatches += 1;
      });
      group.classList.toggle('is-search-hidden', Boolean(keyword) && groupMatches === 0);
      matchCount += groupMatches;
    });
    clear.hidden = !keyword;
    empty.hidden = !keyword || matchCount > 0;
    result.textContent = keyword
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
