(() => {
  return;
  const baseSkills = ['Vue.js', 'React', 'Angular', 'JavaScript', 'TypeScript', 'Java', 'Spring Boot', 'Node.js', 'Python', 'C#', 'C++', 'PHP', 'Go', 'Kotlin', 'Swift', 'HTML / CSS', 'SQL', 'Docker', 'Kubernetes', 'AWS'];
  const employee = document.querySelector('#skill-employee');
  const search = document.querySelector('#skill-search');
  const options = document.querySelector('#skill-options');
  const empty = document.querySelector('#skill-empty');
  const status = document.querySelector('#skill-status');
  const customForm = document.querySelector('#skill-custom-form');
  const customInput = document.querySelector('#skill-custom-input');
  let records = {};
  let availableSkills = [...baseSkills];

  function employeeId(option = employee.selectedOptions[0]) {
    return option.dataset.employeeId;
  }

  async function loadSkills() {
    status.textContent = '正在从服务器读取技术专长…';
    const results = await Promise.all([...employee.options].map(async (option) => {
      const response = await fetch(`/api/v1/employees/${employeeId(option)}/skills`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '读取技术专长失败');
      records[option.value] = Array.isArray(data.skills) ? data.skills : [];
    }));
    renderSkills();
    renderProfileSkills();
    updateStatus();
    return results;
  }

  function selectedSkills() {
    return [...options.querySelectorAll('input:checked')].map((input) => input.value);
  }

  function renderProfileSkills() {
    [...employee.options].forEach((option) => {
      const popup = document.querySelector(`[data-profile-id="${employeeId(option)}"] .profile-popup`);
      if (!popup) return;
      let section = popup.querySelector('.profile-skills');
      if (!section) {
        section = document.createElement('section');
        section.className = 'profile-skills';
        section.innerHTML = '<h3>技术专长</h3><div class="profile-skill-tags"></div>';
        popup.appendChild(section);
      }
      const tags = section.querySelector('.profile-skill-tags');
      tags.innerHTML = '';
      const skills = records[option.value] || [];
      if (skills.length) {
        skills.forEach((skill) => {
          const tag = document.createElement('span');
          tag.className = 'profile-skill-tag';
          tag.textContent = skill;
          tags.appendChild(tag);
        });
      } else {
        const none = document.createElement('p');
        none.className = 'profile-skills-empty';
        none.textContent = '尚未保存';
        tags.appendChild(none);
      }
    });
  }

  function updateStatus(message) {
    const count = selectedSkills().length;
    const japanese = document.documentElement.lang.startsWith('ja');
    status.textContent = message || (count
      ? (japanese ? `${count}件の技術を選択中` : `已选择 ${count} 项技术`)
      : (japanese ? '技術が選択されていません' : '尚未选择技术'));
  }

  function renderSkills() {
    const saved = records[employee.value] || [];
    availableSkills = [...new Set([...baseSkills, ...saved])];
    const keyword = search.value.trim().toLocaleLowerCase();
    const visible = availableSkills.filter((skill) => skill.toLocaleLowerCase().includes(keyword));
    options.innerHTML = '';
    visible.forEach((skill) => {
      const label = document.createElement('label');
      label.className = 'skill-chip';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = skill;
      input.checked = saved.includes(skill);
      const text = document.createElement('span');
      text.textContent = skill;
      label.append(input, text);
      options.appendChild(label);
    });
    empty.hidden = visible.length > 0;
    updateStatus();
  }

  options.addEventListener('change', () => updateStatus());
  employee.addEventListener('change', () => { search.value = ''; renderSkills(); });
  search.addEventListener('input', renderSkills);
  customForm.addEventListener('submit', (event) => {
    event.preventDefault();
    const skill = customInput.value.trim();
    if (!skill) return;
    const existing = availableSkills.find((item) => item.toLocaleLowerCase() === skill.toLocaleLowerCase());
    if (!existing) availableSkills.push(skill);
    const current = new Set(records[employee.value] || []);
    current.add(existing || skill);
    records[employee.value] = [...current];
    customInput.value = '';
    search.value = '';
    renderSkills();
    updateStatus(document.documentElement.lang.startsWith('ja')
      ? `${existing || skill}を追加しました。「得意分野を保存」を押してください`
      : `已添加 ${existing || skill}，点击“保存专长”完成保存`);
  });
  document.querySelector('#skill-clear').addEventListener('click', () => {
    options.querySelectorAll('input').forEach((input) => { input.checked = false; });
    updateStatus();
  });
  document.querySelector('#skill-save').addEventListener('click', async () => {
    const saveButton = document.querySelector('#skill-save');
    const visibleSelected = selectedSkills();
    const hiddenSelected = (records[employee.value] || []).filter((skill) => !availableSkills.filter((item) => item.toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase())).includes(skill));
    const skills = [...new Set([...visibleSelected, ...hiddenSelected])];
    saveButton.disabled = true;
    status.textContent = '正在保存…';
    try {
      const response = await fetch(`/api/v1/employees/${employeeId()}/skills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skills })
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || '保存失败');
      records[employee.value] = data.skills;
      renderProfileSkills();
      search.value = '';
      renderSkills();
      updateStatus(document.documentElement.lang.startsWith('ja')
        ? `${data.skills.length}件の得意な技術を保存しました`
        : `已保存 ${data.skills.length} 项技术专长`);
    } catch (error) {
      status.textContent = `保存失败：${error.message}`;
    } finally {
      saveButton.disabled = false;
    }
  });
  renderSkills();
  renderProfileSkills();
  window.addEventListener('employees-loaded', () => loadSkills().catch((error) => {
    status.textContent = `读取失败：${error.message}。请确认后端已启动。`;
  }), { once: true });
})();
