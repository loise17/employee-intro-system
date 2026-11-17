(() => {
  const groupNames = { board: '取締役会', dev1: '开发本部', dev2: 'プラットフォーム開発部', hr: '管理部', network: 'ネットワーク開発部', kagoshima: '鹿児島開発センター', sales: '営業部', newbiz: '新規ビジネス企画室' };
  const groupNamesJa = { board: '取締役会', dev1: '開発本部', dev2: 'プラットフォーム開発部', hr: '管理部', network: 'ネットワーク開発部', kagoshima: '鹿児島開発センター', sales: '営業部', newbiz: '新規ビジネス企画室' };
  const portraitGradients = { dev1: 'linear-gradient(135deg,#5365dd,#202c53)', dev2: 'linear-gradient(135deg,#36c7b4,#3168db)', hr: 'linear-gradient(135deg,#ffb33f,#e94d82)', network: 'linear-gradient(135deg,#00a6a6,#174a72)', kagoshima: 'linear-gradient(135deg,#4c9a78,#264e61)', board: 'linear-gradient(135deg,#b08d57,#463b2c)', sales: 'linear-gradient(135deg,#ef8b55,#a84862)', newbiz: 'linear-gradient(135deg,#b45fca,#633e9d)' };
  const isJa = () => document.documentElement.lang.startsWith('ja');
  const uiText = {
    zh: { department: '部门 / 职能', name: '姓名', title: '职位', bio: '个人简介', link: '查看详细资料 →', group: '所属分组', close: '关闭', noPhoto: '暂无照片', photoUpload: '点击上传头像', photoUploading: '正在上传头像…', photoSaved: (n) => `${n} 的头像已更新`, empty: '目前没有员工', newEmployee: '新员工', deleteEmployee: '删除员工', confirmDelete: (n) => `确定删除 ${n}？此操作不可撤销。`, confirmDeleteYes: '确认删除', confirmDeleteNo: '取消', deleted: (n) => `${n} 已删除`, deleteFail: (m) => `删除失败：${m}`, deleteSkillWarning: '员工已删除，但技能库清理失败。', eyebrow: 'MY EXPERTISE', skillTitle: '我的专长', editSkills: '修改专长', skillIntro: (n) => `为 ${n} 选择擅长或常用的技术，保存后会同步到员工数据库。`, skillSearchPh: '搜索技术，例如 Java、React…', skillSearch: '搜索技术', skillOptions: '技术选项', skillNoMatch: '没有匹配的技术，可以在下面添加。', skillCustomPh: '添加其他技术，例如 Rust', skillCustom: '添加其他技术', skillAdd: '＋ 添加技术', skillLoading: '正在读取专长…', skillClear: '清空', skillSave: '保存专长', skillCount: (c) => `已选择 ${c} 项专长`, skillNone: '尚未选择专长', skillLoadFail: (m) => `读取失败：${m}`, skillAdded: (k) => `已添加 ${k}，点击"保存专长"完成保存`, skillCleared: '已清空选择，点击"保存专长"完成保存', skillSaving: '正在保存…', skillSaved: (c) => `已保存 ${c} 项专长`, ratedSkills: '技能熟练度', skillLegend: '☆ 得意　○ 可独立完成　△ 需要协助　↑ 未经验但感兴趣　空白：未登记', ratedSkillsEmpty: '暂无已登记的技能等级', createDone: '员工记录已创建。点击卡片文字即可编辑，修改会保存到数据库。', createFail: (m) => `创建失败：${m}`, loaded: (c) => `已从数据库读取 ${c} 位员工`, loadFail: (m) => `员工资料读取失败：${m}。请启动后端服务。`, reqFail: '请求失败', saveFail: (m) => `保存に失敗しました：${m}` },
    ja: { department: '部署 / 役割', name: '氏名', title: '役職', bio: '自己紹介', link: 'プロフィールを見る →', group: '所属グループ', close: '閉じる', noPhoto: '写真なし', photoUpload: 'クリックして写真を変更', photoUploading: '写真をアップロード中…', photoSaved: (n) => `${n} さんの写真を更新しました`, empty: '所属メンバーなし', newEmployee: '新メンバー', deleteEmployee: 'メンバーを削除', confirmDelete: (n) => `${n} さんを削除しますか？この操作は取り消せません。`, confirmDeleteYes: '削除する', confirmDeleteNo: 'キャンセル', deleted: (n) => `${n} さんを削除しました`, deleteFail: (m) => `削除に失敗しました：${m}`, deleteSkillWarning: 'メンバーは削除されましたが、スキル情報を削除できませんでした。', eyebrow: 'MY EXPERTISE', skillTitle: '得意分野', editSkills: '得意分野を編集', skillIntro: (n) => `${n} さんの得意な技術や普段よく使う技術を選択してください。保存するとデータベースに反映されます。`, skillSearchPh: '技術を検索（例：Java、React）…', skillSearch: '技術を検索', skillOptions: '技術の選択肢', skillNoMatch: '一致する技術がありません。下から追加できます。', skillCustomPh: 'その他の技術を追加（例：Rust）', skillCustom: 'その他の技術を追加', skillAdd: '＋ 技術を追加', skillLoading: '得意分野を読み込み中…', skillClear: 'クリア', skillSave: '得意分野を保存', skillCount: (c) => `${c} 件の得意分野を選択中`, skillNone: '得意分野は未選択です', skillLoadFail: (m) => `読み込みに失敗しました：${m}`, skillAdded: (k) => `${k} を追加しました。「得意分野を保存」を押して保存してください`, skillCleared: '選択をクリアしました。「得意分野を保存」を押して保存してください', skillSaving: '保存中…', skillSaved: (c) => `${c} 件の得意分野を保存しました`, ratedSkills: 'スキルレベル', skillLegend: '☆ 得意　○ 一人で対応可能　△ 支援が必要　↑ 未経験だが興味あり　空欄：未登録', ratedSkillsEmpty: '登録されたスキルレベルはありません', saveFail: (m) => `保存に失敗しました：${m}`, createDone: 'メンバーを作成しました。カードの文字をクリックして編集でき、変更はデータベースに保存されます。', createFail: (m) => `作成に失敗しました：${m}`, loaded: (c) => `データベースから ${c} 名のメンバーを読み込みました`, loadFail: (m) => `メンバー情報の読み込みに失敗しました：${m}。バックエンドを起動してください。`, reqFail: 'リクエストに失敗しました' }
  };
  const ui = () => uiText[isJa() ? 'ja' : 'zh'];
  const localName = (employee) => (isJa() ? employee.nameJa || employee.name : employee.name);
  const localTitle = (employee) => (isJa() ? employee.titleJa : employee.title);
  const localBio = (employee) => (isJa() ? employee.bioJa : employee.bio);
  const localDetails = (employee) => {
    const details = [...((isJa() ? employee.detailsJa : employee.details) || [])];
    if (!details[2] && Array.isArray(employee.interests)) details[2] = employee.interests.join('、');
    return details;
  };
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
  const skillRatingRecords = new Map();
  const ratedSkillRecords = new Map();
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
    card.dataset.searchInterest = [
      employee.details?.[0], employee.detailsJa?.[0],
      employee.details?.[2], employee.detailsJa?.[2],
      ...(Array.isArray(employee.interests) ? employee.interests : [])
    ].filter(Boolean).join(' ');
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
    portrait.dataset.photoUpload = '';
    portrait.dataset.photoLabel = ui().photoUpload;
    portrait.setAttribute('role', 'button');
    portrait.tabIndex = 0;
    portrait.setAttribute('aria-label', `${localName(employee)}：${ui().photoUpload}`);
    const photoInput = document.createElement('input');
    photoInput.type = 'file';
    photoInput.accept = '.jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp';
    photoInput.hidden = true;
    photoInput.dataset.photoUploadInput = '';
    portrait.appendChild(photoInput);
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
    const currentSiteField = document.createElement('div');
    currentSiteField.className = 'profile-current-site-field';
    const currentSiteLabel = document.createElement('label');
    currentSiteLabel.htmlFor = `current-site-${employee.id}`;
    currentSiteLabel.textContent = isJa() ? '派遣先（現場）：' : '派遣先（现场）：';
    const currentSiteInput = document.createElement('input');
    currentSiteInput.type = 'text';
    currentSiteInput.id = `current-site-${employee.id}`;
    currentSiteInput.dataset.employeeCurrentSite = '';
    currentSiteInput.value = employee.currentSite || '';
    currentSiteInput.placeholder = isJa() ? '例：ABC プロジェクト、XYZ 会社' : '例：ABC 项目、XYZ 公司';
    currentSiteInput.setAttribute('aria-label', `${localName(employee)} 派遣先（現場）`);
    currentSiteField.append(currentSiteLabel, currentSiteInput);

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
    for (const value of ['未知', '男', '女']) {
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
    identity.appendChild(currentSiteField);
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
    popup.appendChild(makeRatedSkillSection(employee));
    popup.appendChild(makeSkillEditor(employee));
    const deleteSection = document.createElement('div');
    deleteSection.className = 'profile-delete';
    const deleteButton = document.createElement('button');
    deleteButton.className = 'profile-delete-button';
    deleteButton.type = 'button';
    deleteButton.dataset.deleteEmployee = '';
    deleteButton.textContent = ui().deleteEmployee;
    const confirmation = document.createElement('div');
    confirmation.className = 'profile-delete-confirmation';
    confirmation.dataset.deleteConfirmation = '';
    confirmation.hidden = true;
    const confirmationText = document.createElement('p');
    confirmationText.textContent = ui().confirmDelete(localName(employee));
    const confirmButton = document.createElement('button');
    confirmButton.className = 'profile-delete-button';
    confirmButton.type = 'button';
    confirmButton.dataset.confirmDeleteEmployee = '';
    confirmButton.textContent = ui().confirmDeleteYes;
    const cancelButton = document.createElement('button');
    cancelButton.className = 'profile-delete-cancel';
    cancelButton.type = 'button';
    cancelButton.dataset.cancelDeleteEmployee = '';
    cancelButton.textContent = ui().confirmDeleteNo;
    confirmation.append(confirmationText, confirmButton, cancelButton);
    deleteSection.append(deleteButton, confirmation);
    popup.appendChild(deleteSection);
    profile.appendChild(popup);
    return profile;
  }

  function makeSkillEditor(employee) {
    const section = document.createElement('section');
    section.className = 'profile-skills skill-selector';
    section.dataset.skillEmployeeId = employee.id;
    const japanese = isJa();
    const rows = baseSkills.map((skill) => `
      <label class="skill-row">
        <span class="skill-name">${skill}</span>
        <select data-skill-level="${skill}" class="skill-level-select" aria-label="${skill} ${japanese ? 'スキルレベル' : '熟练度'}">
          <option value="">${japanese ? '未設定' : '未设置'}</option>
          <option value="☆">☆ ${japanese ? '得意' : '得意'}</option>
          <option value="○">○ ${japanese ? '一人で対応可能' : '可独立完成'}</option>
          <option value="△">△ ${japanese ? '支援が必要' : '需要协助'}</option>
          <option value="↑">↑ ${japanese ? '未経験・興味あり' : '未经验但感兴趣'}</option>
        </select>
        <span class="skill-symbol" data-skill-symbol="${skill}" aria-hidden="true"></span>
      </label>
    `).join('');

    section.innerHTML = `
      <header class="skill-selector-head">
        <div><small>MY EXPERTISE</small><h2>${japanese ? '得意分野' : '我的专长'}</h2></div>
        <p>${japanese ? '技術ごとに現在のスキルレベルを選択してください。' : '为每项技术选择目前的熟练度。'}</p>
      </header>
      <div class="skill-saved-list" data-skill-saved-list></div>
      <button class="skill-button skill-edit-button" data-skill-edit type="button" hidden>${japanese ? '編集' : '修改专长'}</button>
      <div class="skill-editor" data-skill-editor>
      <div class="skill-level-legend" aria-label="${japanese ? 'レベルの説明' : '等级说明'}">
        <span><b>☆</b> ${japanese ? '得意' : '得意'}</span>
        <span><b>○</b> ${japanese ? '一人で対応可能' : '可独立完成'}</span>
        <span><b>△</b> ${japanese ? '支援が必要' : '需要协助'}</span>
        <span><b>↑</b> ${japanese ? '未経験・興味あり' : '未经验但感兴趣'}</span>
      </div>
      <div class="skill-list-container">${rows}</div>
      <footer class="skill-editor-actions">
        <button class="skill-button" data-skill-clear type="button">${japanese ? 'クリア' : '清空'}</button>
        <button class="skill-button primary" data-skill-save type="button">${japanese ? '保存' : '保存专长'}</button>
      </footer></div>`;

    loadSkillRecord(employee.id, section);
    return section;
  }

  function makeRatedSkillSection(employee) {
    const section = document.createElement('section');
    section.className = 'profile-rated-skills';
    section.dataset.ratedSkillEmployeeId = employee.id;
    const eyebrow = document.createElement('small');
    eyebrow.className = 'profile-rated-eyebrow';
    eyebrow.textContent = isJa() ? 'SKILL PROFILE' : 'SKILL PROFILE';
    const heading = document.createElement('h3');
    heading.textContent = isJa() ? 'スキルレベル' : '技能等级';
    const legend = document.createElement('div');
    legend.className = 'profile-skill-legend';
    const levels = isJa()
      ? [['☆', '得意'], ['○', '一人で対応可能'], ['△', '支援が必要'], ['↑', '未経験・興味あり'], ['', '空欄：未登録']]
      : [['☆', '得意'], ['○', '可独立完成'], ['△', '需要协助'], ['↑', '未经验但感兴趣'], ['', '空白：未登记']];
    levels.forEach(([symbol, label]) => {
      const item = document.createElement('span');
      if (symbol) {
        const mark = document.createElement('b');
        mark.textContent = symbol;
        item.appendChild(mark);
      }
      item.appendChild(document.createTextNode(label));
      legend.appendChild(item);
    });
    const tags = document.createElement('div');
    tags.className = 'profile-rated-skill-tags';
    section.append(eyebrow, heading, legend, tags);
    renderRatedSkills(section);
    return section;
  }

  function renderRatedSkills(section) {
    const records = ratedSkillRecords.get(section.dataset.ratedSkillEmployeeId) || [];
    const tags = section.querySelector('.profile-rated-skill-tags');
    tags.replaceChildren();
    if (!records.length) {
      const empty = document.createElement('p');
      empty.className = 'profile-skills-empty';
      empty.textContent = ui().ratedSkillsEmpty;
      const emptyState = document.createElement('div');
      emptyState.className = 'profile-rated-empty';
      const marker = document.createElement('span');
      marker.className = 'profile-rated-empty-mark';
      marker.textContent = '＋';
      emptyState.append(marker, empty);
      tags.appendChild(emptyState);
      return;
    }
    records.forEach((record) => {
      const tag = document.createElement('span');
      const levelClass = record.symbol === '☆' ? 'expert' : record.symbol === '○' ? 'capable' : record.symbol === '△' ? 'learning' : 'interested';
      tag.className = `profile-rated-skill-tag level-${levelClass}`;
      tag.textContent = `${record.symbol} ${record.skill_name}`;
      tag.title = record.description || '';
      tags.appendChild(tag);
    });
  }

  async function loadSkillRecord(employeeId, section) {
    try {
      const data = await requestJson(`/api/v1/employees/${employeeId}/skills`);
      skillRecords.set(employeeId, Array.isArray(data.skills) ? data.skills : []);
      skillRatingRecords.set(employeeId, data.skillRatings && typeof data.skillRatings === 'object' ? data.skillRatings : {});
      ratedSkillRecords.set(employeeId, Array.isArray(data.ratedSkills) ? data.ratedSkills : []);

      const ratedSection = document.querySelector(`[data-rated-skill-employee-id="${employeeId}"]`);
      if (ratedSection) renderRatedSkills(ratedSection);

      // 更新选择框的值
      const ratings = skillRatingRecords.get(employeeId) || {};
      baseSkills.forEach(skill => {
        const select = section.querySelector(`select[data-skill-level="${skill}"]`);
        const symbol = section.querySelector(`[data-skill-symbol="${skill}"]`);
        if (select && ratings[skill]) {
          select.value = ratings[skill];
          symbol.textContent = ratings[skill];
        }
      });
      renderSkillSummary(section);
    } catch (error) {
      console.error('Failed to load skills:', error);
    }
  }

  function renderSkillSummary(section) {
    const employeeId = section.dataset.skillEmployeeId;
    const ratings = skillRatingRecords.get(employeeId) || {};
    const selected = Object.entries(ratings).filter(([skill, symbol]) => baseSkills.includes(skill) && ['☆', '○', '△', '↑'].includes(symbol));
    const summary = section.querySelector('[data-skill-saved-list]');
    const editor = section.querySelector('[data-skill-editor]');
    const editButton = section.querySelector('[data-skill-edit]');
    summary.replaceChildren();
    selected.forEach(([skill, symbol]) => {
      const tag = document.createElement('span');
      const tier = symbol === '☆' ? 'expert' : symbol === '○' ? 'capable' : symbol === '△' ? 'learning' : 'interested';
      tag.className = `profile-skill-tag level-${tier}`;
      tag.textContent = `${symbol} ${skill}`;
      summary.appendChild(tag);
    });
    const editing = section.dataset.editingSkills === 'true' || selected.length === 0;
    summary.hidden = editing;
    editButton.hidden = editing;
    editor.hidden = !editing;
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
      currentSite: profile.querySelector('[data-employee-current-site]').value.trim(),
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

  async function uploadEmployeePhoto(employeeId, file, input) {
    const formData = new FormData();
    formData.append('photo', file);
    input.disabled = true;
    input.closest('.portrait')?.setAttribute('aria-disabled', 'true');
    setStatus(ui().photoUploading);
    try {
      const updated = await requestJson(`/api/v1/employees/${employeeId}/photo`, {
        method: 'POST',
        body: formData
      });
      employees = employees.map((employee) => employee.id === employeeId ? updated : employee);

      const card = [...document.querySelectorAll('.person[data-employee-id]')]
        .find((item) => item.dataset.employeeId === employeeId);
      const cardPortrait = card?.querySelector('.portrait');
      if (cardPortrait) {
        const image = document.createElement('img');
        image.src = updated.photo;
        image.alt = localName(updated);
        const picker = cardPortrait.querySelector('[data-photo-upload-input]');
        cardPortrait.replaceChildren(image, picker);
      }

      const profile = [...profiles.querySelectorAll('[data-profile-id]')]
        .find((item) => item.dataset.profileId === employeeId);
      const profilePhoto = profile?.querySelector('.profile-photo');
      if (profilePhoto) {
        let image = profilePhoto.querySelector('img');
        if (!image) {
          image = document.createElement('img');
          profilePhoto.querySelector('.empty-portrait')?.remove();
          profilePhoto.classList.remove('no-photo');
          profilePhoto.insertBefore(image, profilePhoto.querySelector('.photo-name'));
        }
        image.src = updated.photo;
        image.alt = localName(updated);
      }
      setStatus(ui().photoSaved(localName(updated)));
    } catch (error) {
      setStatus(ui().saveFail(error.message));
    } finally {
      input.disabled = false;
      input.value = '';
      input.closest('.portrait')?.removeAttribute('aria-disabled');
    }
  }

  profiles.addEventListener('change', (event) => {
    const section = event.target.closest('[data-skill-employee-id]');
    if (!section) return;

    if (event.target.matches('select[data-skill-level]')) {
      const skill = event.target.dataset.skillLevel;
      const symbol = event.target.parentElement.parentElement.querySelector(`[data-skill-symbol="${skill}"]`);
      symbol.textContent = event.target.value;
    }
  });

  profiles.addEventListener('click', async (event) => {
    const section = event.target.closest('[data-skill-employee-id]');
    if (!section) return;

    const employeeId = section.dataset.skillEmployeeId;

    if (event.target.closest('[data-skill-edit]')) {
      section.dataset.editingSkills = 'true';
      renderSkillSummary(section);
      return;
    }

    if (event.target.closest('[data-skill-clear]')) {
      baseSkills.forEach(skill => {
        const select = section.querySelector(`select[data-skill-level="${skill}"]`);
        const symbol = section.querySelector(`[data-skill-symbol="${skill}"]`);
        select.value = '';
        symbol.textContent = '';
      });
      return;
    }

    if (!event.target.closest('[data-skill-save]')) return;

    const ratings = {};
    baseSkills.forEach(skill => {
      const select = section.querySelector(`select[data-skill-level="${skill}"]`);
      if (select.value) {
        ratings[skill] = select.value;
      }
    });

    try {
      const data = await requestJson(`/api/v1/employees/${employeeId}/skills`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ skills: Object.keys(ratings), ratings })
      });
      skillRecords.set(employeeId, data.skills);
      skillRatingRecords.set(employeeId, data.skillRatings || {});
      section.dataset.editingSkills = 'false';
      renderSkillSummary(section);
      setStatus(isJa() ? `${Object.keys(ratings).length} 件の得意分野を保存しました` : `保存しました`);
    } catch (error) {
      setStatus(ui().saveFail(error.message));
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
    const photoInput = event.target.closest('[data-photo-upload-input]');
    if (photoInput) {
      const file = photoInput.files?.[0];
      const employeeId = photoInput.closest('[data-employee-id]')?.dataset.employeeId;
      if (file && employeeId) void uploadEmployeePhoto(employeeId, file, photoInput);
      return;
    }
    const card = event.target.closest('[data-employee-id]');
    const profile = event.target.closest('[data-profile-id]');
    const id = card?.dataset.employeeId || profile?.dataset.profileId;
    if (id && event.target.matches('[data-employee-group], [data-employee-gender]')) saveEmployee(id);
  });

  document.querySelector('.team').addEventListener('click', async (event) => {
    if (event.target.matches('[data-photo-upload-input]')) return;
    const portrait = event.target.closest('.portrait[data-photo-upload]');
    if (portrait) {
      portrait.querySelector('[data-photo-upload-input]')?.click();
      return;
    }
    const profile = event.target.closest('[data-profile-id]');
    if (!profile) return;
    const id = profile.dataset.profileId;
    const confirmation = profile.querySelector('[data-delete-confirmation]');

    if (event.target.closest('[data-delete-employee]')) {
      confirmation.hidden = false;
      return;
    }
    if (event.target.closest('[data-cancel-delete-employee]')) {
      confirmation.hidden = true;
      return;
    }
    const confirmButton = event.target.closest('[data-confirm-delete-employee]');
    if (!confirmButton) return;

    confirmButton.disabled = true;
    window.clearTimeout(saveTimer);
    try {
      const data = await requestJson(`/api/v1/employees/${id}`, { method: 'DELETE' });
      const employee = employees.find((item) => item.id === id);
      employees = employees.filter((item) => item.id !== id);
      skillRecords.delete(id);
      skillRatingRecords.delete(id);
      ratedSkillRecords.delete(id);
      if (location.hash === `#${profileId(id)}`) location.hash = 'team';
      renderEmployees();
      setStatus(`${ui().deleted(employee ? localName(employee) : id)}${data.skillsRemoved ? '' : ` ${ui().deleteSkillWarning}`}`);
    } catch (error) {
      setStatus(ui().deleteFail(error.message));
      confirmButton.disabled = false;
    }
  });

  document.querySelector('.team').addEventListener('keydown', (event) => {
    const portrait = event.target.closest('.portrait[data-photo-upload]');
    if (!portrait || !['Enter', ' '].includes(event.key)) return;
    event.preventDefault();
    portrait.querySelector('[data-photo-upload-input]')?.click();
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
