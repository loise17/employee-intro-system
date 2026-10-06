(() => {
  const groupNames = { dev1: '开发1组', dev2: '开发2组', hr: '人事部' };
  const groupContainers = new Map([...document.querySelectorAll('[data-group-people]')].map((container) => [container.dataset.groupPeople, container]));
  const profiles = document.querySelector('#employee-profiles');
  const status = document.querySelector('#employee-data-status');
  const baseSkills = ['Vue.js', 'React', 'Angular', 'JavaScript', 'TypeScript', 'Java', 'Spring Boot', 'Node.js', 'Python', 'C#', 'C++', 'PHP', 'Go', 'Kotlin', 'Swift', 'HTML / CSS', 'SQL', 'Docker', 'Kubernetes', 'AWS'];
  const detailLabels = ['喜欢或擅长的事', '不喜欢或不擅长的事', '兴趣爱好', '梦想', '喜欢的食物', '出生地', '想要的东西或想去的地方', '最近想尝试的事'];
  const detailRows = ['profile-row-1', 'profile-row-1', 'profile-row-2', 'profile-row-2', 'profile-row-3', 'profile-row-3', 'profile-row-4', 'profile-row-4'];
  let employees = [];
  const skillRecords = new Map();
  let saveTimer;

  function profileId(id) { return `${id.toLowerCase()}-profile`; }
  function setStatus(message) { status.textContent = message; }

  async function requestJson(url, options) {
    const response = await fetch(url, options);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || '请求失败');
    return data;
  }

  function editable(tag, field, value, placeholder) {
    const element = document.createElement(tag);
    element.dataset.employeeField = field;
    element.dataset.placeholder = placeholder;
    element.contentEditable = 'true';
    element.setAttribute('role', 'textbox');
    element.setAttribute('aria-label', placeholder);
    element.textContent = value || '';
    return element;
  }

  function makePerson(employee) {
    const card = document.createElement('article');
    card.className = 'person blank-person';
    card.dataset.employeeId = employee.id;
    const portrait = document.createElement('div');
    portrait.className = 'portrait';
    portrait.style.setProperty('--portrait', employee.group === 'hr' ? 'linear-gradient(135deg,#ffb33f,#e94d82)' : employee.group === 'dev2' ? 'linear-gradient(135deg,#36c7b4,#3168db)' : 'linear-gradient(135deg,#5365dd,#202c53)');
    if (employee.photo) {
      const image = document.createElement('img');
      image.src = employee.photo;
      image.alt = employee.name;
      portrait.appendChild(image);
    } else {
      portrait.textContent = employee.name.slice(0, 1) || '新';
    }
    card.append(portrait, editable('small', 'englishRole', employee.englishRole, '部门 / 职能'));
    const heading = document.createElement('h3');
    heading.append(editable('span', 'name', employee.name, '姓名'), document.createTextNode(' · '), editable('span', 'title', employee.title, '职位'));
    card.append(heading, editable('p', 'bio', employee.bio, '个人简介'));
    const link = document.createElement('a');
    link.className = 'profile-link';
    link.href = `#${profileId(employee.id)}`;
    link.textContent = '查看详细资料 →';
    card.appendChild(link);
    const groupSelect = document.createElement('select');
    groupSelect.className = 'person-group-select';
    groupSelect.dataset.employeeGroup = '';
    groupSelect.setAttribute('aria-label', `${employee.name}所属分组`);
    for (const [value, label] of Object.entries(groupNames)) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = label;
      groupSelect.appendChild(option);
    }
    groupSelect.value = employee.group;
    card.appendChild(groupSelect);
    return card;
  }

  function makeProfile(employee) {
    const profile = document.createElement('section');
    profile.className = 'profile-detail';
    profile.id = profileId(employee.id);
    profile.dataset.profileId = employee.id;
    const popup = document.createElement('div');
    popup.className = 'profile-popup';
    popup.innerHTML = '<a class="profile-close" href="#team" aria-label="关闭">×</a><header class="profile-title"><small>MEMBER PROFILE</small><h2></h2></header><div class="profile-grid"></div>';
    popup.querySelector('.profile-title h2').textContent = employee.name;
    const grid = popup.querySelector('.profile-grid');
    const photo = document.createElement('div');
    photo.className = `profile-photo${employee.photo ? '' : ' no-photo'}`;
    if (employee.photo) {
      const image = document.createElement('img');
      image.src = employee.photo;
      image.alt = employee.name;
      photo.appendChild(image);
    } else {
      photo.innerHTML = '<div class="empty-portrait" aria-label="暂无照片"><span class="head"></span><span class="body"></span><em>NO PHOTO</em></div>';
    }
    const photoName = document.createElement('div');
    photoName.className = 'photo-name';
    const name = document.createElement('b');
    name.textContent = employee.name;
    const romanized = document.createElement('small');
    romanized.textContent = employee.englishRole || employee.id;
    photoName.append(name, romanized);
    photo.appendChild(photoName);
    grid.appendChild(photo);
    detailLabels.forEach((label, index) => {
      const item = document.createElement('article');
      item.className = `profile-item ${index % 2 ? 'profile-right' : 'profile-left'} ${detailRows[index]}`;
      const number = document.createElement('i');
      number.textContent = String(index + 1).padStart(2, '0');
      const title = document.createElement('h3');
      title.textContent = label;
      item.append(number, title, editable('p', `detail-${index}`, employee.details[index], label));
      grid.appendChild(item);
    });
    popup.appendChild(makeSkillEditor(employee));
    profile.appendChild(popup);
    return profile;
  }

  function makeSkillEditor(employee) {
    const section = document.createElement('section');
    section.className = 'profile-skills skill-selector';
    section.dataset.skillEmployeeId = employee.id;
    section.innerHTML = `<header class="skill-selector-head"><div><small>MY EXPERTISE</small><h2>我的专长</h2></div><p>为 ${employee.name} 选择擅长或常用的技术，保存后会同步到员工数据库。</p></header><div class="skill-toolbar"><input class="skill-control" data-skill-search type="search" placeholder="搜索技术，例如 Java、React…" autocomplete="off" aria-label="搜索技术"></div><div class="skill-options" data-skill-options aria-label="技术选项"></div><p class="skill-empty" data-skill-empty hidden>没有匹配的技术，可以在下面添加。</p><form class="skill-custom" data-skill-form><input class="skill-control" data-skill-custom-input maxlength="30" placeholder="添加其他技术，例如 Rust" aria-label="添加其他技术"><button class="skill-button" type="submit">＋ 添加技术</button></form><footer class="skill-footer"><p class="skill-status" data-skill-status aria-live="polite">正在读取专长…</p><div class="skill-actions"><button class="skill-button" data-skill-clear type="button">清空</button><button class="skill-button primary" data-skill-save type="button">保存专长</button></div></footer>`;
    renderSkillEditor(section);
    loadSkillRecord(employee.id, section);
    return section;
  }

  function renderSkillEditor(section, message = '') {
    const employeeId = section.dataset.skillEmployeeId;
    const saved = skillRecords.get(employeeId) || [];
    const search = section.querySelector('[data-skill-search]');
    const options = section.querySelector('[data-skill-options]');
    const keyword = search.value.trim().toLocaleLowerCase();
    const available = [...new Set([...baseSkills, ...saved])];
    options.replaceChildren();
    available.filter((skill) => skill.toLocaleLowerCase().includes(keyword)).forEach((skill) => {
      const label = document.createElement('label');
      label.className = 'skill-chip';
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.value = skill;
      input.dataset.skillOption = '';
      input.checked = saved.includes(skill);
      const text = document.createElement('span');
      text.textContent = skill;
      label.append(input, text);
      options.appendChild(label);
    });
    section.querySelector('[data-skill-empty]').hidden = options.children.length > 0;
    const count = options.querySelectorAll('input:checked').length;
    section.querySelector('[data-skill-status]').textContent = message || (count ? `已选择 ${count} 项专长` : '尚未选择专长');
  }

  async function loadSkillRecord(employeeId, section) {
    try {
      const data = await requestJson(`/api/v1/employees/${employeeId}/skills`);
      skillRecords.set(employeeId, Array.isArray(data.skills) ? data.skills : []);
      renderSkillEditor(section);
    } catch (error) {
      section.querySelector('[data-skill-status]').textContent = `读取失败：${error.message}`;
    }
  }

  function renderEmployees() {
    for (const container of groupContainers.values()) container.replaceChildren();
    profiles.replaceChildren();
    for (const employee of employees) {
      const group = groupContainers.get(employee.group) || groupContainers.get('dev1');
      group.appendChild(makePerson(employee));
      profiles.appendChild(makeProfile(employee));
    }
    for (const [key, container] of groupContainers) {
      if (!container.children.length) {
        const empty = document.createElement('p');
        empty.className = 'group-empty';
        empty.textContent = '目前没有员工';
        container.appendChild(empty);
      }
      const button = document.querySelector(`[data-add-group="${key}"]`);
      container.parentElement.appendChild(button);
    }
    window.dispatchEvent(new Event('employees-loaded'));
  }

  function employeePayload(id) {
    const card = document.querySelector(`[data-employee-id="${id}"]`);
    const profile = document.querySelector(`[data-profile-id="${id}"]`);
    const employee = employees.find((item) => item.id === id);
    return {
      name: card.querySelector('[data-employee-field="name"]').innerText.trim() || employee.name,
      title: card.querySelector('[data-employee-field="title"]').innerText.trim(),
      department: groupNames[card.querySelector('[data-employee-group]').value],
      group: card.querySelector('[data-employee-group]').value,
      englishRole: card.querySelector('[data-employee-field="englishRole"]').innerText.trim(),
      bio: card.querySelector('[data-employee-field="bio"]').innerText.trim(),
      photo: employee.photo,
      details: [...profile.querySelectorAll('[data-employee-field^="detail-"]')].map((field) => field.innerText.trim())
    };
  }

  async function saveEmployee(id) {
    try {
      const updated = await requestJson(`/api/v1/employees/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(employeePayload(id))
      });
      employees = employees.map((employee) => employee.id === id ? updated : employee);
      setStatus(`${updated.name} 的资料已保存到数据库`);
    } catch (error) {
      setStatus(`保存失败：${error.message}`);
    }
  }

  profiles.addEventListener('input', (event) => {
    const section = event.target.closest('[data-skill-employee-id]');
    if (!section) return;
    if (event.target.matches('[data-skill-search]')) renderSkillEditor(section);
    if (event.target.matches('[data-skill-option]')) {
      const count = section.querySelectorAll('[data-skill-option]:checked').length;
      section.querySelector('[data-skill-status]').textContent = count ? `已选择 ${count} 项专长` : '尚未选择专长';
    }
  });
  profiles.addEventListener('submit', (event) => {
    const form = event.target.closest('[data-skill-form]');
    if (!form) return;
    event.preventDefault();
    const section = form.closest('[data-skill-employee-id]');
    const input = form.querySelector('[data-skill-custom-input]');
    const skill = input.value.trim();
    if (!skill) return;
    const employeeId = section.dataset.skillEmployeeId;
    const available = [...baseSkills, ...(skillRecords.get(employeeId) || [])];
    const existing = available.find((item) => item.toLocaleLowerCase() === skill.toLocaleLowerCase());
    skillRecords.set(employeeId, [...new Set([...(skillRecords.get(employeeId) || []), existing || skill])]);
    input.value = '';
    renderSkillEditor(section, `已添加 ${existing || skill}，点击“保存专长”完成保存`);
  });
  profiles.addEventListener('click', async (event) => {
    const section = event.target.closest('[data-skill-employee-id]');
    if (!section) return;
    if (event.target.closest('[data-skill-clear]')) {
      section.querySelectorAll('[data-skill-option]').forEach((input) => { input.checked = false; });
      section.querySelector('[data-skill-status]').textContent = '已清空选择，点击“保存专长”完成保存';
      return;
    }
    if (!event.target.closest('[data-skill-save]')) return;
    const saveButton = section.querySelector('[data-skill-save]');
    const employeeId = section.dataset.skillEmployeeId;
    const saved = skillRecords.get(employeeId) || [];
    const keyword = section.querySelector('[data-skill-search]').value.trim().toLocaleLowerCase();
    const visible = new Set([...baseSkills, ...saved].filter((skill) => skill.toLocaleLowerCase().includes(keyword)));
    const hidden = saved.filter((skill) => !visible.has(skill));
    const selected = [...section.querySelectorAll('[data-skill-option]:checked')].map((input) => input.value);
    saveButton.disabled = true;
    section.querySelector('[data-skill-status]').textContent = '正在保存…';
    try {
      const data = await requestJson(`/api/v1/employees/${employeeId}/skills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skills: [...new Set([...selected, ...hidden])] })
      });
      skillRecords.set(employeeId, data.skills);
      renderSkillEditor(section, `已保存 ${data.skills.length} 项专长`);
    } catch (error) {
      section.querySelector('[data-skill-status]').textContent = `保存失败：${error.message}`;
    } finally {
      saveButton.disabled = false;
    }
  });

  document.querySelector('.team').addEventListener('focusout', (event) => {
    const card = event.target.closest('[data-employee-id]');
    const profile = event.target.closest('[data-profile-id]');
    const id = card?.dataset.employeeId || profile?.dataset.profileId;
    if (!id) return;
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(() => saveEmployee(id), 250);
  });
  document.querySelector('.team').addEventListener('change', (event) => {
    const card = event.target.closest('[data-employee-id]');
    if (card && event.target.matches('[data-employee-group]')) saveEmployee(card.dataset.employeeId);
  });
  document.querySelectorAll('[data-add-group]').forEach((button) => {
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        const employee = await requestJson('/api/v1/employees', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: '新员工', title: '待填写职位', department: groupNames[button.dataset.addGroup], group: button.dataset.addGroup, englishRole: 'NEW MEMBER', bio: '请填写个人简介' })
        });
        employees.push(employee);
        renderEmployees();
        setStatus('员工记录已创建。点击卡片文字即可编辑，修改会保存到数据库。');
        location.hash = profileId(employee.id);
      } catch (error) {
        setStatus(`创建失败：${error.message}`);
      } finally {
        button.disabled = false;
      }
    });
  });

  requestJson('/api/v1/employees').then((data) => {
    employees = data;
    renderEmployees();
    setStatus(`已从数据库读取 ${employees.length} 位员工`);
  }).catch((error) => {
    setStatus(`员工资料读取失败：${error.message}。请启动后端服务。`);
  });
})();
