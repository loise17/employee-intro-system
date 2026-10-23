(() => {
  const canvas = document.querySelector('#dynamic-rainbow');
  const context = canvas.getContext('2d');
  const hero = document.querySelector('.hero');
  const colors = ['#ff3f8e', '#ff8b3d', '#ffe55e', '#7ef08d', '#3ee3ff', '#7488ff', '#cf6dff'];
  let width = 0, height = 0, dpr = 1;
  function resize () {
    const box = hero.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = box.width; height = box.height;
    canvas.width = Math.floor(width * dpr); canvas.height = Math.floor(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function paint (time) {
    const t = time * .00016;
    context.fillStyle = '#030306'; context.fillRect(0, 0, width, height);
    context.globalCompositeOperation = 'lighter';
    for (let band = 0; band < 38; band += 1) {
      const progress = (t + band / 38) % 1.12;
      const hue = colors[band % colors.length];
      const baseY = height + 120 - progress * (height + 250);
      const spread = .24 + progress * .7;
      const center = width * (.5 + Math.sin(t * 2 + band) * .09);
      const gradient = context.createLinearGradient(0, baseY, width, baseY - height * .22);
      gradient.addColorStop(0, hue + '00');
      gradient.addColorStop(.27, hue + '32');
      gradient.addColorStop(.5, hue + 'a8');
      gradient.addColorStop(.74, hue + '32');
      gradient.addColorStop(1, hue + '00');
      context.strokeStyle = gradient;
      context.lineWidth = 1.2 + (1 - progress) * 3.2;
      context.beginPath();
      for (let x = -40; x <= width + 40; x += 18) {
        const normalized = (x - center) / width;
        const wave = Math.sin(x * .008 + t * 19 + band * .64) * (12 + progress * 31);
        const arc = normalized * normalized * height * spread * .72;
        const y = baseY + arc + wave;
        if (x < 0) context.moveTo(x, y); else context.lineTo(x, y);
      }
      context.stroke();
    }
    context.globalCompositeOperation = 'source-over';
    requestAnimationFrame(paint);
  }
  new ResizeObserver(resize).observe(hero);
  resize(); requestAnimationFrame(paint);
  return;

  const peopleGroups = new Map(
    [...document.querySelectorAll('[data-group-people]')].map((container) => [container.dataset.groupPeople, container])
  );
  const team = document.querySelector('.team');
  const addPeopleButtons = document.querySelectorAll('[data-add-group]');
  const storageKey = 'codeguard-team-draft-cards';
  const profileDetailsStorageKey = 'codeguard-profile-details';
  const attachmentDatabase = 'codeguard-profile-attachments';
  const attachmentStore = 'files';
  const maxAttachmentSize = 10 * 1024 * 1024;

  function openAttachmentDatabase () {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(attachmentDatabase, 1);
      request.onupgradeneeded = () => request.result.createObjectStore(attachmentStore);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async function accessAttachment (mode, key, value) {
    const database = await openAttachmentDatabase();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(attachmentStore, mode);
      const store = transaction.objectStore(attachmentStore);
      const request = value === undefined
        ? store.get(key)
        : value === null ? store.delete(key) : store.put(value, key);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
      transaction.oncomplete = () => database.close();
    });
  }

  function formatFileSize (bytes) {
    return bytes < 1024 * 1024
      ? `${Math.ceil(bytes / 1024)} KB`
      : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  }

  async function refreshAttachment (section) {
    const name = section.querySelector('[data-attachment-name]');
    const open = section.querySelector('[data-attachment-open]');
    const remove = section.querySelector('[data-attachment-remove]');
    const input = section.querySelector('[data-attachment-input]');
    const file = await accessAttachment('readonly', section.dataset.profileId);
    if (open.dataset.objectUrl) URL.revokeObjectURL(open.dataset.objectUrl);
    if (!file) {
      name.textContent = '尚未添加附件';
      open.hidden = true;
      remove.hidden = true;
      input.value = '';
      return;
    }
    const objectUrl = URL.createObjectURL(file.blob);
    open.dataset.objectUrl = objectUrl;
    open.href = objectUrl;
    if (file.type === 'application/pdf') {
      open.removeAttribute('download');
      open.target = '_blank';
      open.rel = 'noopener';
      open.textContent = '打开附件';
    } else {
      open.download = file.name;
      open.removeAttribute('target');
      open.removeAttribute('rel');
      open.textContent = '下载附件';
    }
    open.hidden = false;
    remove.hidden = false;
    name.textContent = `${file.name} · ${formatFileSize(file.size)}`;
  }

  function addAttachmentArea (profile) {
    const section = document.createElement('section');
    section.className = 'profile-attachment';
    section.dataset.profileId = profile.id;
    section.innerHTML = `
      <h3 class="profile-attachment-title">自我介绍附件</h3>
      <p class="profile-attachment-help">可添加 PDF、Word 或 TXT 文件，最大 10MB。附件仅保存在当前浏览器中。</p>
      <div class="profile-attachment-actions">
        <label class="profile-attachment-button">选择附件<input data-attachment-input type="file" accept=".pdf,.doc,.docx,.txt,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" hidden></label>
        <a class="profile-attachment-button" data-attachment-open hidden>打开附件</a>
        <button class="profile-attachment-button profile-attachment-remove" data-attachment-remove type="button" hidden>删除附件</button>
        <span class="profile-attachment-file" data-attachment-name>尚未添加附件</span>
      </div>
      <p class="profile-attachment-status" data-attachment-status aria-live="polite"></p>`;
    profile.querySelector('.profile-popup').appendChild(section);
    refreshAttachment(section).catch(() => {
      section.querySelector('[data-attachment-status]').textContent = '无法读取本地附件，请检查浏览器存储权限。';
    });
  }

  function loadProfileDetails () {
    let savedDetails = {};
    try {
      savedDetails = JSON.parse(localStorage.getItem(profileDetailsStorageKey) || '{}');
    } catch (error) {
      savedDetails = {};
    }
    document.querySelectorAll('.profile-detail:not(.draft-profile)').forEach((profile) => {
      profile.querySelectorAll('.profile-item p').forEach((field, index) => {
        field.contentEditable = 'true';
        field.dataset.staticDetailField = index;
        field.setAttribute('role', 'textbox');
        field.setAttribute('aria-label', `${profile.querySelector('.profile-title h2').textContent}的详细资料第 ${index + 1} 项`);
        const savedValue = savedDetails[profile.id]?.[index];
        field.textContent = savedValue !== undefined ? savedValue : (field.textContent.trim() === '未登録' ? '' : field.textContent);
      });
    });
  }

  function saveProfileDetails () {
    const details = {};
    document.querySelectorAll('.profile-detail:not(.draft-profile)').forEach((profile) => {
      details[profile.id] = [...profile.querySelectorAll('[data-static-detail-field]')]
        .map((field) => field.innerText.trim());
    });
    try {
      localStorage.setItem(profileDetailsStorageKey, JSON.stringify(details));
    } catch (error) {
      // 本地存储不可用时仍允许继续编辑。
    }
  }

  function createBlankPerson (values = {}) {
    const draftId = values.id || `draft-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const card = document.createElement('article');
    card.className = 'person blank-person';
    card.dataset.draftId = draftId;
    const fields = [
      ['div', 'portrait', '姓', values.initial || ''],
      ['small', '', '部门 / 职能', values.department || ''],
      ['h3', '', '姓名 · 职位', values.name || ''],
      ['p', '', '请填写个人简介', values.description || '']
    ];
    fields.forEach(([tag, className, placeholder, value], index) => {
      const field = document.createElement(tag);
      if (className) field.className = className;
      field.contentEditable = 'true';
      field.dataset.placeholder = placeholder;
      field.dataset.field = ['initial', 'department', 'name', 'description'][index];
      field.textContent = value;
      field.setAttribute('aria-label', placeholder);
      card.appendChild(field);
    });
    const profileLink = document.createElement('a');
    profileLink.className = 'profile-link';
    profileLink.href = `#${draftId}-profile`;
    profileLink.textContent = '查看详细资料 →';
    profileLink.setAttribute('aria-label', '打开该同事的详细资料');
    card.appendChild(profileLink);
    const groupSelect = document.createElement('select');
    groupSelect.className = 'person-group-select';
    groupSelect.dataset.groupSelect = '';
    groupSelect.setAttribute('aria-label', '所属分组');
    groupSelect.innerHTML = `
      <option value="board">取締役会</option>
      <option value="dev1">开发本部</option>
      <option value="dev2">プラットフォーム開発部</option>
      <option value="hr">管理部</option>
      <option value="network">ネットワーク開発部</option>
      <option value="kagoshima">鹿児島開発センター</option>
      <option value="sales">営業部</option>`;
    groupSelect.value = peopleGroups.has(values.group) ? values.group : 'dev1';
    card.appendChild(groupSelect);
    return card;
  }

  function createBlankProfile (values = {}) {
    const detailValues = Array.isArray(values.details) ? values.details : [];
    const profile = document.createElement('section');
    profile.className = 'profile-detail draft-profile';
    profile.id = `${values.id}-profile`;
    profile.dataset.draftId = values.id;
    profile.innerHTML = `
      <div class="profile-popup">
        <a class="profile-close" href="#team" aria-label="关闭">×</a>
        <header class="profile-title"><small>MEMBER PROFILE</small><h2 data-profile-name></h2></header>
        <div class="profile-grid">
          <div class="profile-photo no-photo">
            <div class="empty-portrait" aria-label="暂无照片"><span class="head"></span><span class="body"></span><em>NO PHOTO</em></div>
            <div class="photo-name"><b data-photo-name></b><small>NEW MEMBER</small></div>
          </div>
          <article class="profile-item profile-left profile-row-1"><i>01</i><h3>＜好き・得意なこと＞</h3><p contenteditable="true" data-detail-field="0"></p></article>
          <article class="profile-item profile-right profile-row-1"><i>02</i><h3>＜嫌い・苦手なこと＞</h3><p contenteditable="true" data-detail-field="1"></p></article>
          <article class="profile-item profile-left profile-row-2"><i>03</i><h3>＜趣味＞</h3><p contenteditable="true" data-detail-field="2"></p></article>
          <article class="profile-item profile-right profile-row-2"><i>04</i><h3>＜夢＞</h3><p contenteditable="true" data-detail-field="3"></p></article>
          <article class="profile-item profile-left profile-row-3"><i>05</i><h3>＜好きな食べ物＞</h3><p contenteditable="true" data-detail-field="4"></p></article>
          <article class="profile-item profile-right profile-row-3"><i>06</i><h3>＜出身地＞</h3><p contenteditable="true" data-detail-field="5"></p></article>
          <article class="profile-item profile-left profile-row-4"><i>07</i><h3>＜今一番ほしいものや<br>行きたい場所など＞</h3><p contenteditable="true" data-detail-field="6"></p></article>
          <article class="profile-item profile-right profile-row-4"><i>08</i><h3>＜最近取り組みたいこと＞</h3><p contenteditable="true" data-detail-field="7"></p></article>
        </div>
      </div>`;
    const displayName = values.name || '待填写姓名';
    profile.querySelector('[data-profile-name]').textContent = displayName;
    profile.querySelector('[data-photo-name]').textContent = displayName;
    profile.querySelectorAll('[data-detail-field]').forEach((field, index) => {
      field.textContent = detailValues[index] || '';
    });
    addAttachmentArea(profile);
    return profile;
  }

  function appendBlankPerson (values = {}) {
    const card = createBlankPerson(values);
    const profileValues = { ...values, id: card.dataset.draftId };
    peopleGroups.get(card.querySelector('[data-group-select]').value).appendChild(card);
    team.appendChild(createBlankProfile(profileValues));
  }

  function saveDraftCards () {
    const drafts = [...team.querySelectorAll('.blank-person')].map((card) => {
      const value = {
        id: card.dataset.draftId,
        group: card.querySelector('[data-group-select]').value
      };
      card.querySelectorAll('[data-field]').forEach((field) => {
        value[field.dataset.field] = field.innerText.trim();
      });
      const profile = document.getElementById(`${value.id}-profile`);
      value.details = [...profile.querySelectorAll('[data-detail-field]')].map((field) => field.innerText.trim());
      return value;
    });
    try {
      localStorage.setItem(storageKey, JSON.stringify(drafts));
    } catch (error) {
      // 在禁用本地存储时仍允许继续添加和编辑名片。
    }
  }

  function appendPersonToGroup (group) {
    const groupNames = { dev1: '开发本部', dev2: 'プラットフォーム開発部', hr: '管理部', network: 'ネットワーク開発部', kagoshima: '鹿児島開発センター', board: '取締役会', sales: '営業部' };
    appendBlankPerson({ group, department: groupNames[group] });
    saveDraftCards();
  }

  try {
    const savedCards = JSON.parse(localStorage.getItem(storageKey) || '[]');
    if (Array.isArray(savedCards)) savedCards.forEach(appendBlankPerson);
  } catch (error) {
    // 本地存储不可用时从空白状态开始。
  }

  document.querySelectorAll('.profile-detail:not(.draft-profile)').forEach(addAttachmentArea);
  loadProfileDetails();

  addPeopleButtons.forEach((button) => {
    button.addEventListener('click', () => appendPersonToGroup(button.dataset.addGroup));
  });
  team.addEventListener('change', async (event) => {
    const input = event.target.closest('[data-attachment-input]');
    if (input) {
      const section = input.closest('.profile-attachment');
      const status = section.querySelector('[data-attachment-status]');
      const file = input.files[0];
      status.textContent = '';
      if (!file) return;
      if (file.size > maxAttachmentSize) {
        status.textContent = '文件超过 10MB，请选择更小的附件。';
        input.value = '';
        return;
      }
      try {
        await accessAttachment('readwrite', section.dataset.profileId, {
          name: file.name,
          size: file.size,
          type: file.type,
          updatedAt: Date.now(),
          blob: file
        });
        await refreshAttachment(section);
        status.textContent = '附件已保存。';
      } catch (error) {
        status.textContent = '附件保存失败，请检查浏览器存储空间或权限。';
      }
      return;
    }
    const groupSelect = event.target.closest('[data-group-select]');
    if (!groupSelect) return;
    peopleGroups.get(groupSelect.value).appendChild(groupSelect.closest('.blank-person'));
    saveDraftCards();
  });
  team.addEventListener('click', async (event) => {
    const remove = event.target.closest('[data-attachment-remove]');
    if (!remove) return;
    const section = remove.closest('.profile-attachment');
    const status = section.querySelector('[data-attachment-status]');
    try {
      await accessAttachment('readwrite', section.dataset.profileId, null);
      await refreshAttachment(section);
      status.textContent = '附件已删除。';
    } catch (error) {
      status.textContent = '附件删除失败，请稍后重试。';
    }
  });
  team.addEventListener('input', (event) => {
    const card = event.target.closest('.blank-person');
    const profile = event.target.closest('.draft-profile');
    const staticDetail = event.target.closest('[data-static-detail-field]');
    if (card && event.target.dataset.field === 'name') {
      const linkedProfile = document.getElementById(`${card.dataset.draftId}-profile`);
      const displayName = event.target.innerText.trim() || '待填写姓名';
      linkedProfile.querySelector('[data-profile-name]').textContent = displayName;
      linkedProfile.querySelector('[data-photo-name]').textContent = displayName;
    }
    if (card || profile) saveDraftCards();
    if (staticDetail) saveProfileDetails();
  });
})();
