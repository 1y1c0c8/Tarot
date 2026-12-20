// 後台：新增、編輯、刪除牌陣，並透過 GitHub API 發布到網站
(function () {
  'use strict';
  const T = window.Tarot;
  const $ = (id) => document.getElementById(id);
  const GH_KEY = 'tarot.github';

  // 編輯器尺寸：牌寬 60px，格距與前台一致（1.25 牌寬 × 1.12 牌高）
  const CW = 60, CH = CW * T.RATIO;
  const SX = CW * 1.25, SY = CH * 1.12;
  const MARGIN = 60;

  const state = { data: { version: 1, spreads: [] }, current: -1, selected: -1, dirty: false };

  let toastTimer;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }
  function status(msg, kind) {
    const el = $('status');
    el.textContent = msg;
    el.className = 'status' + (kind ? ' ' + kind : '');
  }
  function setDirty(v) {
    state.dirty = v;
    $('dirty').hidden = !v;
  }
  function spread() { return state.data.spreads[state.current]; }

  // ---------- GitHub 設定 ----------
  function defaultGh() {
    let owner = '1y1c0c8', repo = 'Tarot';
    if (location.hostname.endsWith('.github.io')) {
      owner = location.hostname.split('.')[0];
      const seg = location.pathname.split('/').filter(Boolean)[0];
      if (seg && !seg.endsWith('.html')) repo = seg;
    }
    return { owner, repo, branch: 'main', path: T.SPREADS_URL, token: '' };
  }
  function getGh() {
    try { return Object.assign(defaultGh(), JSON.parse(localStorage.getItem(GH_KEY) || '{}')); }
    catch (e) { return defaultGh(); }
  }
  function fillGhForm() {
    const g = getGh();
    $('g-owner').value = g.owner; $('g-repo').value = g.repo; $('g-branch').value = g.branch;
    $('g-path').value = g.path; $('g-token').value = g.token;
    if (!g.token) $('gh-settings').open = true;
  }
  function saveGhForm() {
    const g = {
      owner: $('g-owner').value.trim(), repo: $('g-repo').value.trim(), branch: $('g-branch').value.trim() || 'main',
      path: $('g-path').value.trim() || T.SPREADS_URL, token: $('g-token').value.trim(),
    };
    localStorage.setItem(GH_KEY, JSON.stringify(g));
    toast('已儲存設定');
    return g;
  }

  function apiUrl(g) {
    const path = g.path.split('/').map(encodeURIComponent).join('/');
    return 'https://api.github.com/repos/' + encodeURIComponent(g.owner) + '/' + encodeURIComponent(g.repo) + '/contents/' + path;
  }
  function ghHeaders(g) {
    return { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + g.token, 'X-GitHub-Api-Version': '2022-11-28' };
  }
  function b64encode(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function b64decode(b64) {
    const bin = atob(b64.replace(/\s/g, ''));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  }
  async function ghGet(g) {
    const res = await fetch(apiUrl(g) + '?ref=' + encodeURIComponent(g.branch), { headers: ghHeaders(g), cache: 'no-store' });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(await ghError(res));
    return res.json();
  }
  async function ghError(res) {
    let msg = '';
    try { msg = (await res.json()).message; } catch (e) { /* 忽略 */ }
    if (res.status === 401) return 'Token 無效或已過期（401）';
    if (res.status === 403) return 'Token 權限不足，需要 Contents：Read and write（403）' + (msg ? '\n' + msg : '');
    if (res.status === 404) return '找不到 repo 或分支，請檢查設定（404）';
    if (res.status === 409) return '檔案剛被其他人更新，請按「重新載入」後再試（409）';
    return 'GitHub 回應錯誤 ' + res.status + (msg ? '：' + msg : '');
  }

  // ---------- 讀取 ----------
  async function load() {
    const g = getGh();
    try {
      if (g.token) {
        status('從 GitHub 讀取最新牌陣…');
        const file = await ghGet(g);
        state.data = file ? T.normalizeSpreads(JSON.parse(b64decode(file.content))) : await T.loadSpreads();
        status('已從 GitHub 讀取最新版本', 'ok');
      } else {
        state.data = await T.loadSpreads();
        status('已讀取網站上的牌陣。要發布變更，請先在下方設定 GitHub Token。');
      }
    } catch (e) {
      status('讀取失敗：' + e.message, 'err');
      try { state.data = await T.loadSpreads(); } catch (e2) { state.data = { version: 1, spreads: [] }; }
    }
    state.current = state.data.spreads.length ? 0 : -1;
    state.selected = -1;
    setDirty(false);
    renderAll();
  }

  // ---------- 列表 ----------
  function renderList() {
    const ul = $('spread-list');
    ul.innerHTML = '';
    if (!state.data.spreads.length) {
      const li = document.createElement('li');
      li.textContent = '還沒有牌陣，按「新增牌陣」開始。';
      ul.appendChild(li);
    }
    state.data.spreads.forEach((sp, i) => {
      const li = document.createElement('li');
      if (i === state.current) li.classList.add('active');
      const name = document.createElement('span');
      name.className = 'grow';
      name.textContent = sp.name;
      const c = document.createElement('span');
      c.className = 'count';
      c.textContent = sp.positions.length + ' 張';
      name.appendChild(c);
      name.addEventListener('click', () => { state.current = i; state.selected = -1; renderAll(); });
      const up = iconBtn('↑', '往前排', i === 0, () => moveSpread(i, -1));
      const down = iconBtn('↓', '往後排', i === state.data.spreads.length - 1, () => moveSpread(i, 1));
      li.append(name, up, down);
      ul.appendChild(li);
    });
  }
  function iconBtn(text, title, disabled, fn) {
    const b = document.createElement('button');
    b.className = 'icon-btn'; b.textContent = text; b.title = title; b.disabled = disabled;
    b.addEventListener('click', fn);
    return b;
  }
  function moveSpread(i, d) {
    const arr = state.data.spreads;
    [arr[i], arr[i + d]] = [arr[i + d], arr[i]];
    if (state.current === i) state.current = i + d;
    else if (state.current === i + d) state.current = i;
    setDirty(true);
    renderList();
  }

  function newSpread() {
    const sp = {
      id: 'spread-' + Date.now().toString(36),
      name: '新牌陣',
      description: '',
      allowReversed: true,
      positions: [{ label: '第一張', x: 0, y: 0, rotate: 0 }],
    };
    state.data.spreads.push(sp);
    state.current = state.data.spreads.length - 1;
    state.selected = 0;
    setDirty(true);
    renderAll();
    $('f-name').focus();
    $('f-name').select();
  }

  function deleteSpread() {
    const sp = spread();
    if (!sp || !confirm('確定刪除「' + sp.name + '」？（發布後才會生效）')) return;
    state.data.spreads.splice(state.current, 1);
    state.current = Math.min(state.current, state.data.spreads.length - 1);
    state.selected = -1;
    setDirty(true);
    renderAll();
  }

  // ---------- 編輯器 ----------
  function renderEditor() {
    const sp = spread();
    $('editor').hidden = !sp;
    if (!sp) return;
    $('f-name').value = sp.name;
    $('f-desc').value = sp.description;
    $('f-reversed').checked = sp.allowReversed;
    renderBoard();
    renderPosPanel();
  }

  function toPx(p) { return { left: MARGIN + CW / 2 + p.x * SX, top: MARGIN + CH / 2 + p.y * SY }; }

  function renderBoard() {
    const sp = spread();
    const board = $('editor-board');
    board.innerHTML = '';
    const maxX = Math.max(3, ...sp.positions.map((p) => p.x)) + 1.5;
    const maxY = Math.max(1, ...sp.positions.map((p) => p.y)) + 1.5;
    board.style.width = (MARGIN * 2 + CW + maxX * SX) + 'px';
    board.style.height = (MARGIN * 2 + CH + maxY * SY) + 'px';
    board.style.backgroundSize = (SX / 2) + 'px ' + (SY / 2) + 'px';
    board.style.backgroundPosition = (MARGIN + CW / 2) + 'px ' + (MARGIN + CH / 2) + 'px';
    sp.positions.forEach((p, i) => {
      const el = document.createElement('div');
      el.className = 'pcard' + (i === state.selected ? ' selected' : '');
      const { left, top } = toPx(p);
      el.style.left = left + 'px';
      el.style.top = top + 'px';
      el.style.width = CW + 'px';
      el.style.height = CH + 'px';
      el.style.setProperty('--rot', p.rotate + 'deg');
      el.style.zIndex = String(i + 1);
      const n = document.createElement('div'); n.className = 'pn'; n.textContent = i + 1;
      const l = document.createElement('div'); l.className = 'pl'; l.textContent = p.label;
      el.append(n, l);
      el.addEventListener('pointerdown', (ev) => startDrag(ev, i, el));
      board.appendChild(el);
    });
  }

  function startDrag(ev, i, el) {
    ev.preventDefault();
    const p = spread().positions[i];
    const startX = ev.clientX, startY = ev.clientY;
    const orig = { x: p.x, y: p.y };
    let moved = false;
    el.setPointerCapture(ev.pointerId);
    el.classList.add('dragging');
    const snap = (v) => ($('f-snap').checked ? Math.round(v * 4) / 4 : Math.round(v * 100) / 100);
    const onMove = (e) => {
      const dx = (e.clientX - startX) / SX, dy = (e.clientY - startY) / SY;
      if (Math.abs(e.clientX - startX) + Math.abs(e.clientY - startY) > 3) moved = true;
      p.x = Math.max(0, snap(orig.x + dx));
      p.y = Math.max(0, snap(orig.y + dy));
      const { left, top } = toPx(p);
      el.style.left = left + 'px';
      el.style.top = top + 'px';
    };
    const onUp = () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
      el.classList.remove('dragging');
      if (moved && (p.x !== orig.x || p.y !== orig.y)) { normalizeOrigin(); setDirty(true); }
      state.selected = i;
      renderBoard();
      renderPosPanel();
      renderList();
    };
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
  }

  // 讓最左上的牌位貼齊 0，避免座標越拖越偏
  function normalizeOrigin() {
    const ps = spread().positions;
    const mx = Math.min(...ps.map((p) => p.x)), my = Math.min(...ps.map((p) => p.y));
    ps.forEach((p) => { p.x = Math.round((p.x - mx) * 100) / 100; p.y = Math.round((p.y - my) * 100) / 100; });
  }

  function renderPosPanel() {
    const sp = spread();
    const i = state.selected;
    const panel = $('pos-panel');
    panel.hidden = !(sp && i >= 0 && i < sp.positions.length);
    if (panel.hidden) return;
    $('pos-index').textContent = i + 1;
    $('p-label').value = sp.positions[i].label;
    $('p-up').disabled = i === 0;
    $('p-down').disabled = i === sp.positions.length - 1;
    $('p-delete').disabled = sp.positions.length <= 1;
  }

  function addPosition() {
    const ps = spread().positions;
    const last = ps[ps.length - 1];
    ps.push({ label: '第 ' + (ps.length + 1) + ' 張', x: last ? last.x + 1 : 0, y: last ? last.y : 0, rotate: 0 });
    state.selected = ps.length - 1;
    setDirty(true);
    renderBoard(); renderPosPanel(); renderList();
    $('p-label').focus();
    $('p-label').select();
  }

  function movePos(d) {
    const ps = spread().positions, i = state.selected;
    [ps[i], ps[i + d]] = [ps[i + d], ps[i]];
    state.selected = i + d;
    setDirty(true);
    renderBoard(); renderPosPanel();
  }

  function deletePos() {
    const ps = spread().positions;
    if (ps.length <= 1) return;
    ps.splice(state.selected, 1);
    state.selected = -1;
    normalizeOrigin();
    setDirty(true);
    renderBoard(); renderPosPanel(); renderList();
  }

  function renderAll() { renderList(); renderEditor(); }

  // ---------- 驗證與輸出 ----------
  function validate() {
    const ids = new Set();
    for (const sp of state.data.spreads) {
      if (!sp.name.trim()) return '有牌陣沒有名稱';
      if (!sp.positions.length) return '「' + sp.name + '」沒有任何牌位';
      if (sp.positions.length > 78) return '「' + sp.name + '」超過 78 張牌';
      if (ids.has(sp.id)) sp.id = 'spread-' + Math.random().toString(36).slice(2, 8);
      ids.add(sp.id);
    }
    return null;
  }
  function serialize() { return JSON.stringify(state.data, null, 2) + '\n'; }

  async function publish() {
    const err = validate();
    if (err) { status(err, 'err'); return; }
    const g = saveGhForm();
    if (!g.token || !g.owner || !g.repo) {
      $('gh-settings').open = true;
      status('請先填好 GitHub 發布設定（擁有者、Repo、Token）', 'err');
      return;
    }
    const btn = $('btn-publish');
    btn.disabled = true;
    status('發布中…');
    try {
      const existing = await ghGet(g);
      const body = {
        message: '更新牌陣（' + T.formatTime(Date.now()) + '）',
        content: b64encode(serialize()),
        branch: g.branch,
      };
      if (existing) body.sha = existing.sha;
      const res = await fetch(apiUrl(g), {
        method: 'PUT',
        headers: Object.assign({ 'Content-Type': 'application/json' }, ghHeaders(g)),
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(await ghError(res));
      setDirty(false);
      status('發布成功！網站約 1 分鐘後更新。', 'ok');
      toast('發布成功');
    } catch (e) {
      status('發布失敗：' + e.message, 'err');
    } finally {
      btn.disabled = false;
    }
  }

  function download() {
    const err = validate();
    if (err) { status(err, 'err'); return; }
    const blob = new Blob([serialize()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'spreads.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  async function importFile(file) {
    try {
      const data = T.normalizeSpreads(JSON.parse(await file.text()));
      if (!data.spreads.length) throw new Error('檔案裡沒有有效的牌陣');
      state.data = data;
      state.current = 0;
      state.selected = -1;
      setDirty(true);
      renderAll();
      status('已匯入 ' + data.spreads.length + ' 個牌陣，記得按「發布到網站」', 'ok');
    } catch (e) {
      status('匯入失敗：' + e.message, 'err');
    }
  }

  // ---------- 事件 ----------
  function bind() {
    $('btn-new').addEventListener('click', newSpread);
    $('btn-delete-spread').addEventListener('click', deleteSpread);
    $('f-name').addEventListener('input', (e) => { spread().name = e.target.value; setDirty(true); renderList(); });
    $('f-desc').addEventListener('input', (e) => { spread().description = e.target.value; setDirty(true); });
    $('f-reversed').addEventListener('change', (e) => { spread().allowReversed = e.target.checked; setDirty(true); });
    $('btn-add-pos').addEventListener('click', addPosition);
    $('p-label').addEventListener('input', (e) => {
      spread().positions[state.selected].label = e.target.value;
      setDirty(true);
      const el = $('editor-board').children[state.selected];
      if (el) el.querySelector('.pl').textContent = e.target.value;
    });
    $('p-rotate').addEventListener('click', () => {
      const p = spread().positions[state.selected];
      p.rotate = p.rotate === 90 ? 0 : 90;
      setDirty(true);
      renderBoard();
    });
    $('p-up').addEventListener('click', () => movePos(-1));
    $('p-down').addEventListener('click', () => movePos(1));
    $('p-delete').addEventListener('click', deletePos);
    $('btn-publish').addEventListener('click', publish);
    $('btn-download').addEventListener('click', download);
    $('f-import').addEventListener('change', (e) => { if (e.target.files[0]) importFile(e.target.files[0]); e.target.value = ''; });
    $('btn-reload').addEventListener('click', () => {
      if (state.dirty && !confirm('重新載入會放棄尚未發布的變更，確定？')) return;
      load();
    });
    $('btn-gh-save').addEventListener('click', () => { saveGhForm(); load(); });
    $('btn-gh-clear').addEventListener('click', () => {
      const g = getGh(); g.token = '';
      localStorage.setItem(GH_KEY, JSON.stringify(g));
      $('g-token').value = '';
      toast('已清除 Token');
    });
    window.addEventListener('beforeunload', (e) => { if (state.dirty) { e.preventDefault(); e.returnValue = ''; } });
  }

  bind();
  fillGhForm();
  load();
})();
