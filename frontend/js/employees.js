(() => {
  const groupNames = { dev1: '开发1组', dev2: '开发2组', hr: '人事部', sd3: '解决方案开发3部' };
  const groupNamesJa = { dev1: '開発1組', dev2: '開発2組', hr: '人事部', sd3: 'ソリューション開発３部' };
  const portraitGradients = { dev1: 'linear-gradient(135deg,#5365dd,#202c53)', dev2: 'linear-gradient(135deg,#36c7b4,#3168db)', hr: 'linear-gradient(135deg,#ffb33f,#e94d82)', sd3: 'linear-gradient(135deg,#8f5bd6,#3b2a78)' };
  const isJa = () => document.documentElement.lang.startsWith('ja');
  const uiText = {
    zh: { department: '部门 / 职能', name: '姓名', title: '职位', bio: '个人简介', link: '查看详细资料 →', group: '所属分组', close: '关闭', noPhoto: '暂无照片', empty: '目前没有员工', newEmployee: '新员工', eyebrow: 'MY EXPERTISE', skillTitle: '我的专长', editSkills: '修改专长', skillIntro: (n) => `为 ${n} 选择擅长或常用的技术，保存后会同步到员工数据库。`, skillSearchPh: '搜索技术，例如 Java、React…', skillSearch: '搜索技术', skillOptions: '技术选项', skillNoMatch: '没有匹配的技术，可以在下面添加。', skillCustomPh: '添加其他技术，例如 Rust', skillCustom: '添加其他技术', skillAdd: '＋ 添加技术', skillLoading: '正在读取专长…', skillClear: '清空', skillSave: '保存专长', skillCount: (c) => `已选择 ${c} 项专长`, skillNone: '尚未选择专长', skillLoadFail: (m) => `读取失败：${m}`, skillAdded: (k) => `已添加 ${k}，点击“保存专长”完成保存`, skillCleared: '已清空选择，点击“保存专长”完成保存', skillSaving: '正在保存…', skillSaved: (c) => `已保存 ${c} 项专长`, saveFail: (m) => `保存失败：${m}`, createDone: '员工记录已创建。点击卡片文字即可编辑，修改会保存到数据库。', createFail: (m) => `创建失败：${m}`, loaded: (c) => `已从数据库读取 ${c} 位员工`, loadFail: (m) => `员工资料读取失败：${m}。请启动后端服务。`, reqFail: '请求失败' },
    ja: { department: '部署 / 役割', name: '氏名', title: '役職', bio: '自己紹介', link: 'プロフィールを見る →', group: '所属グループ', close: '閉じる', noPhoto: '写真なし', empty: '所属メンバーなし', newEmployee: '新メンバー', eyebrow: 'MY EXPERTISE', skillTitle: '得意分野', editSkills: '得意分野を編集', skillIntro: (n) => `${n} さんの得意な技術や普段よく使う技術を選択してください。保存するとデータベースに反映されます。`, skillSearchPh: '技術を検索（例：Java、React）…', skillSearch: '技術を検索', skillOptions: '技術の選択肢', skillNoMatch: '一致する技術がありません。下から追加できます。', skillCustomPh: 'その他の技術を追加（例：Rust）', skillCustom: 'その他の技術を追加', skillAdd: '＋ 技術を追加', skillLoading: '得意分野を読み込み中…', skillClear: 'クリア', skillSave: '得意分野を保存', skillCount: (c) => `${c} 件の得意分野を選択中`, skillNone: '得意分野は未選択です', skillLoadFail: (m) => `読み込みに失敗しました：${m}`, skillAdded: (k) => `${k} を追加しました。「得意分野を保存」を押して保存してください`, skillCleared: '選択をクリアしました。「得意分野を保存」を押して保存してください', skillSaving: '保存中…', skillSaved: (c) => `${c} 件の得意分野を保存しました`, saveFail: (m) => `保存に失敗しました：${m}`, createDone: 'メンバーを作成しました。カードの文字をクリックして編集でき、変更はデータベースに保存されます。', createFail: (m) => `作成に失敗しました：${m}`, loaded: (c) => `データベースから ${c} 名のメンバーを読み込みました`, loadFail: (m) => `メンバー情報の読み込みに失敗しました：${m}。バックエンドを起動してください。`, reqFail: 'リクエストに失敗しました' }
  };
  const ui = () => uiText[isJa() ? 'ja' : 'zh'];
  const localName = (employee) => (isJa() ? employee.nameJa || employee.name : employee.name);
  const localTitle = (employee) => (isJa() ? employee.titleJa : employee.title);
  const localBio = (employee) => (isJa() ? employee.bioJa : employee.bio);
  const localDetails = (employee) => (isJa() ? employee.detailsJa : employee.details) || [];
  const groupContainers = new Map([...document.querySelectorAll('[data-group-people]')].map((container) => [container.dataset.groupPeople, container]));
  const profiles = document.querySelector('#employee-profiles');
  const status = document.querySelector('#employee-data-status');
  const baseSkills = ['Vue.js', 'React', 'Angular', 'JavaScript', 'TypeScript', 'Java', 'Spring Boot', 'Node.js', 'Python', 'C#', 'C++', 'PHP', 'Go', 'Kotlin', 'Swift', 'HTML / CSS', 'SQL', 'Docker', 'Kubernetes', 'AWS'];
  const detailLabelsZh = ['喜欢或擅长的事', '不喜欢或不擅长的事', '兴趣爱好', '梦想', '喜欢的食物', '出生地', '想要的东西或想去的地方', '最近想尝试的事'];
  const detailLabelsJa = ['好き・得意なこと', '嫌い・苦手なこと', '趣味', '夢', '好きな食べ物', '出身地', 'ほしいもの・行きたい場所', '最近取り組みたいこと'];
  const detailLabels = () => (isJa() ? detailLabelsJa : detailLabelsZh);
  const detailRows = ['profile-row-1', 'profile-row-1', 'profile-row-2', 'profile-row-2', 'profile-row-3', 'profile-row-3', 'profile-row-4', 'profile-row-4'];
  let employees = [];
  const skillRecords = new Map();
  let saveTimer;

  function profileId(id) { return `${id.toLowerCase()}-profile`; }
  function setStatus(message) { status.textContent = message; }

  async function requestJson(url, options) {
    const response = await fetch(url, options);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || ui().reqFail);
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
    portrait.style.setProperty('--portrait', portraitGradients[employee.group] || portraitGradients.dev1);
    if (employee.photo) {
      const image = document.createElement('img');
      image.src = employee.photo;
      image.alt = localName(employee);
      portrait.appendChild(image);
    } else {
      portrait.textContent = localName(employee).slice(0, 1) || ui().newEmployee.slice(0, 1);
    }
    card.append(portrait, editable('small', 'englishRole', employee.englishRole, ui().department));
    const heading = document.createElement('h3');
    heading.append(editable('span', 'name', localName(employee), ui().name), document.createTextNode(' · '), editable('span', 'title', localTitle(employee), ui().title));
    card.append(heading, editable('p', 'bio', localBio(employee), ui().bio));
    const link = document.createElement('a');
    link.className = 'profile-link';
    link.href = `#${profileId(employee.id)}`;
    link.textContent = ui().link;
    card.appendChild(link);
    const groupSelect = document.createElement('select');
    groupSelect.className = 'person-group-select';
    groupSelect.dataset.employeeGroup = '';
    groupSelect.setAttribute('aria-label', `${localName(employee)} ${ui().group}`);
    for (const value of Object.keys(groupNames)) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = (isJa() ? groupNamesJa : groupNames)[value];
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
    popup.innerHTML = '<a class="profile-close" href="#team" aria-label="' + ui().close + '">×</a><header class="profile-title"><small>MEMBER PROFILE</small><h2></h2></header><div class="profile-grid"></div>';
    popup.querySelector('.profile-title h2').textContent = localName(employee);
    const grid = popup.querySelector('.profile-grid');
    const identity = document.createElement('div');
    identity.className = 'profile-identity';
    const photo = document.createElement('div');
    photo.className = `profile-photo${employee.photo ? '' : ' no-photo'}`;
    if (employee.photo) {
      const image = document.createElement('img');
      image.src = employee.photo;
      image.alt = localName(employee);
      photo.appendChild(image);
    } else {
      photo.innerHTML = '<div class="empty-portrait" aria-label="' + ui().noPhoto + '"><span class="head"></span><span class="body"></span><em>NO PHOTO</em></div>';
    }
    const photoName = document.createElement('div');
    photoName.className = 'photo-name';
    const photoNameMain = document.createElement('div');
    photoNameMain.className = 'photo-name-main';
    const name = document.createElement('b');
    name.textContent = localName(employee);
    const romanized = document.createElement('small');
    romanized.textContent = employee.englishRole || employee.id;
    photoNameMain.appendChild(name);
    const genderField = document.createElement('div');
    genderField.className = 'profile-gender-field';
    const genderLabel = document.createElement('label');
    genderLabel.textContent = '性别：';
    const genderSelect = document.createElement('select');
    genderSelect.dataset.employeeGender = '';
    genderSelect.setAttribute('aria-label', `${localName(employee)} 性别`);
    for (const value of ['未知', '男', '女', '其他']) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = value;
      genderSelect.appendChild(option);
    }
    genderSelect.value = employee.gender || '未知';
    genderField.append(genderLabel, genderSelect);
    photoNameMain.appendChild(genderField);
    photoName.append(photoNameMain, romanized);
    photo.appendChild(photoName);
    identity.appendChild(photo);
    grid.appendChild(identity);
    const details = localDetails(employee);
    detailLabels().forEach((label, index) => {
      const item = document.createElement('article');
      item.className = `profile-item ${index % 2 ? 'profile-right' : 'profile-left'} ${detailRows[index]}`;
      const number = document.createElement('i');
      number.textContent = String(index + 1).padStart(2, '0');
      const title = document.createElement('h3');
      title.textContent = label;
      item.append(number, title, editable('p', `detail-${index}`, details[index], label));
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
    const t = ui();
    section.innerHTML = `<header class="skill-selector-head"><div><small>${t.eyebrow}</small><h2>${t.skillTitle}</h2></div><p>${t.skillIntro(localName(employee))}</p></header><div class="skill-saved-list" data-skill-saved-list aria-live="polite"></div><button class="skill-button" data-skill-edit type="button" hidden>${t.editSkills}</button><div class="skill-editor" data-skill-editor><div class="skill-toolbar"><input class="skill-control" data-skill-search type="search" placeholder="${t.skillSearchPh}" autocomplete="off" aria-label="${t.skillSearch}"></div><div class="skill-options" data-skill-options aria-label="${t.skillOptions}"></div><p class="skill-empty" data-skill-empty hidden>${t.skillNoMatch}</p><form class="skill-custom" data-skill-form><input class="skill-control" data-skill-custom-input maxlength="30" placeholder="${t.skillCustomPh}" aria-label="${t.skillCustom}"><button class="skill-button" type="submit">${t.skillAdd}</button></form><footer class="skill-footer"><p class="skill-status" data-skill-status aria-live="polite">${t.skillLoading}</p><div class="skill-actions"><button class="skill-button" data-skill-clear type="button">${t.skillClear}</button><button class="skill-button primary" data-skill-save type="button">${t.skillSave}</button></div></footer></div>`;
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
    const editing = section.dataset.editingSkills === 'true' || saved.length === 0;
    const savedList = section.querySelector('[data-skill-saved-list]');
    savedList.replaceChildren();
    saved.forEach((skill) => {
      const tag = document.createElement('span');
      tag.className = 'profile-skill-tag';
      tag.textContent = skill;
      savedList.appendChild(tag);
    });
    savedList.hidden = editing;
    section.querySelector('[data-skill-edit]').hidden = editing;
    section.querySelector('[data-skill-editor]').hidden = !editing;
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
    section.querySelector('[data-skill-status]').textContent = message || (count ? ui().skillCount(count) : ui().skillNone);
  }

  async function loadSkillRecord(employeeId, section) {
    try {
      const data = await requestJson(`/api/v1/employees/${employeeId}/skills`);
      skillRecords.set(employeeId, Array.isArray(data.skills) ? data.skills : []);
      renderSkillEditor(section);
    } catch (error) {
      section.querySelector('[data-skill-status]').textContent = ui().skillLoadFail(error.message);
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
        empty.textContent = ui().empty;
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
    const text = (field) => card.querySelector(`[data-employee-field="${field}"]`).innerText.trim();
    const details = [...profile.querySelectorAll('[data-employee-field^="detail-"]')].map((field) => field.innerText.trim());
    const group = card.querySelector('[data-employee-group]').value;
    const payload = {
      name: employee.name,
      title: employee.title,
      gender: profile.querySelector('[data-employee-gender]').value,
      department: groupNames[group],
      group,
      englishRole: text('englishRole'),
      bio: employee.bio,
      photo: employee.photo,
      details: employee.details,
      nameJa: employee.nameJa,
      titleJa: employee.titleJa,
      bioJa: employee.bioJa,
      detailsJa: employee.detailsJa
    };
    if (isJa()) {
      Object.assign(payload, { nameJa: text('name'), titleJa: text('title'), bioJa: text('bio'), detailsJa: details });
    } else {
      Object.assign(payload, { name: text('name') || employee.name, title: text('title'), bio: text('bio'), details });
    }
    return payload;
  }

  async function saveEmployee(id) {
    try {
      const updated = await requestJson(`/api/v1/employees/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(employeePayload(id))
      });
      employees = employees.map((employee) => employee.id === id ? updated : employee);
      setStatus(isJa() ? `${localName(updated)} のプロフィールをデータベースに保存しました` : `${updated.name} 的资料已保存到数据库`);
    } catch (error) {
      setStatus(ui().saveFail(error.message));
    }
  }

  profiles.addEventListener('input', (event) => {
    const section = event.target.closest('[data-skill-employee-id]');
    if (!section) return;
    if (event.target.matches('[data-skill-search]')) renderSkillEditor(section);
    if (event.target.matches('[data-skill-option]')) {
      const count = section.querySelectorAll('[data-skill-option]:checked').length;
      section.querySelector('[data-skill-status]').textContent = count ? ui().skillCount(count) : ui().skillNone;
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
    renderSkillEditor(section, ui().skillAdded(existing || skill));
  });
  profiles.addEventListener('click', async (event) => {
    const section = event.target.closest('[data-skill-employee-id]');
    if (!section) return;
    if (event.target.closest('[data-skill-edit]')) {
      section.dataset.editingSkills = 'true';
      renderSkillEditor(section);
      return;
    }
    if (event.target.closest('[data-skill-clear]')) {
      skillRecords.set(section.dataset.skillEmployeeId, []);
      renderSkillEditor(section, ui().skillCleared);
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
    section.querySelector('[data-skill-status]').textContent = ui().skillSaving;
    try {
      const data = await requestJson(`/api/v1/employees/${employeeId}/skills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skills: [...new Set([...selected, ...hidden])] })
      });
      skillRecords.set(employeeId, data.skills);
      section.dataset.editingSkills = 'false';
      renderSkillEditor(section, ui().skillSaved(data.skills.length));
    } catch (error) {
      section.querySelector('[data-skill-status]').textContent = ui().saveFail(error.message);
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
    const profile = event.target.closest('[data-profile-id]');
    const id = card?.dataset.employeeId || profile?.dataset.profileId;
    if (id && event.target.matches('[data-employee-group], [data-employee-gender]')) saveEmployee(id);
  });
  document.querySelectorAll('[data-add-group]').forEach((button) => {
    button.addEventListener('click', async () => {
      button.disabled = true;
      try {
        const employee = await requestJson('/api/v1/employees', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: '新员工', title: '待填写职位', department: groupNames[button.dataset.addGroup], group: button.dataset.addGroup, englishRole: 'NEW MEMBER', bio: '请填写个人简介', nameJa: '新メンバー', titleJa: '役職未入力', bioJa: '自己紹介を入力してください' })
        });
        employees.push(employee);
        renderEmployees();
        setStatus(ui().createDone);
        location.hash = profileId(employee.id);
      } catch (error) {
        setStatus(ui().createFail(error.message));
      } finally {
        button.disabled = false;
      }
    });
  });

  window.addEventListener('locale-changed', () => {
    if (employees.length) {
      renderEmployees();
      setStatus(ui().loaded(employees.length));
    }
  });

  requestJson('/api/v1/employees').then((data) => {
    employees = data;
    renderEmployees();
    setStatus(ui().loaded(employees.length));
  }).catch((error) => {
    setStatus(ui().loadFail(error.message));
  });
})();
