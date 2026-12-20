// 前台：選牌陣 → 洗牌抽牌 → 顯示結果 → 分享
(function () {
  'use strict';
  const T = window.Tarot;
  const $ = (id) => document.getElementById(id);

  const state = {
    spreads: [],
    spread: null,
    deckOrder: [],   // 洗好的牌（DECK 的索引）
    draws: [],       // [{ card, reversed }]
    question: '',
    timestamp: 0,
    imageBlob: null,
    imageFile: null,
  };

  // ---------- 亂數（使用 crypto，避免可預測） ----------
  function randInt(n) {
    const buf = new Uint32Array(1);
    const limit = Math.floor(0x100000000 / n) * n;
    let v;
    do { crypto.getRandomValues(buf); v = buf[0]; } while (v >= limit);
    return v % n;
  }
  function shuffled(n) {
    const a = Array.from({ length: n }, (_, i) => i);
    for (let i = n - 1; i > 0; i--) {
      const j = randInt(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function show(id) {
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  let toastTimer;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2200);
  }

  // ---------- 1. 選擇牌陣 ----------
  function spreadPreview(spread) {
    const maxW = 160, maxH = 90;
    const cw = T.fitCardWidth(spread.positions, maxW, maxH, 34);
    const lay = T.layoutSpread(spread.positions, cw);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const c = document.createElement('canvas');
    const pad = 4;
    c.width = (lay.width + pad * 2) * dpr;
    c.height = (lay.height + pad * 2) * dpr;
    c.style.width = (lay.width + pad * 2) + 'px';
    c.style.height = (lay.height + pad * 2) + 'px';
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    lay.items.forEach((it) => T.drawCardAt(ctx, { cx: it.cx + pad, cy: it.cy + pad, w: cw, rotate: it.rotate, faceDown: true }));
    return c;
  }

  function renderSpreadList() {
    const list = $('spread-list');
    list.innerHTML = '';
    state.spreads.forEach((sp, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'spread-item';
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', 'false');
      const name = document.createElement('div');
      name.className = 'name';
      name.textContent = sp.name;
      const count = document.createElement('span');
      count.className = 'count';
      count.textContent = sp.positions.length + ' 張';
      name.appendChild(count);
      b.appendChild(name);
      b.appendChild(spreadPreview(sp));
      if (sp.description) {
        const d = document.createElement('div');
        d.className = 'desc';
        d.textContent = sp.description;
        b.appendChild(d);
      }
      b.addEventListener('click', () => selectSpread(i));
      list.appendChild(b);
    });
  }

  function selectSpread(i) {
    state.spread = state.spreads[i];
    document.querySelectorAll('.spread-item').forEach((el, j) => el.setAttribute('aria-checked', String(i === j)));
    $('btn-start').disabled = false;
  }

  // ---------- 2. 洗牌與抽牌 ----------
  let backURL = null;
  function getBackURL() {
    if (!backURL) backURL = T.cardCanvas(null, 80, { faceDown: true }).toDataURL();
    return backURL;
  }

  function startDraw() {
    state.question = $('question').value.trim();
    state.draws = [];
    $('draw-spread-name').textContent = state.spread.name;
    $('draw-total').textContent = state.spread.positions.length;
    show('screen-draw');
    shuffleDeck(false);
  }

  function shuffleDeck(animate) {
    state.deckOrder = shuffled(T.DECK.length);
    state.draws = [];
    updateProgress();
    const deck = $('deck');
    deck.innerHTML = '';
    const url = getBackURL();
    state.deckOrder.forEach((cardIndex, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'dcard';
      b.setAttribute('aria-label', '第 ' + (i + 1) + ' 張牌');
      b.style.backgroundImage = 'url(' + url + ')';
      b.style.animationDelay = animate ? '0s' : (i * 8) + 'ms';
      b.style.setProperty('--dx', (randInt(61) - 30) + 'px');
      b.style.setProperty('--dy', (randInt(41) - 20) + 'px');
      b.style.setProperty('--dr', (randInt(31) - 15) + 'deg');
      b.addEventListener('click', () => pick(b, cardIndex));
      deck.appendChild(b);
    });
    if (animate) {
      deck.classList.remove('shuffling');
      void deck.offsetWidth;
      deck.classList.add('shuffling');
      setTimeout(() => deck.classList.remove('shuffling'), 650);
    }
  }

  function updateProgress() {
    const n = state.draws.length;
    const total = state.spread.positions.length;
    $('draw-count').textContent = Math.min(n + 1, total);
    const pos = state.spread.positions[Math.min(n, total - 1)];
    $('draw-position').textContent = pos.label || ('第 ' + (n + 1) + ' 張');
  }

  function pick(el, cardIndex) {
    const total = state.spread.positions.length;
    if (state.draws.length >= total || el.classList.contains('picked')) return;
    el.classList.add('picked');
    const reversed = state.spread.allowReversed ? randInt(2) === 1 : false;
    state.draws.push({ card: T.DECK[cardIndex], reversed });
    if (navigator.vibrate) navigator.vibrate(10);
    T.loadCardImage(state.draws[state.draws.length - 1].card);
    if (state.draws.length >= total) {
      const ready = T.preloadCards(state.draws.map((d) => d.card));
      Promise.all([ready, new Promise((r) => setTimeout(r, 450))]).then(showResult);
    } else {
      updateProgress();
    }
  }

  function autoPick() {
    const remaining = Array.from(document.querySelectorAll('#deck .dcard:not(.picked)'));
    const need = state.spread.positions.length - state.draws.length;
    const order = shuffled(remaining.length).slice(0, need);
    order.forEach((idx, k) => setTimeout(() => remaining[idx].click(), k * 120));
  }

  // ---------- 3. 結果 ----------
  function showResult() {
    state.timestamp = Date.now();
    const sp = state.spread;
    $('result-spread-name').textContent = sp.name;
    $('result-meta').textContent = T.formatTime(state.timestamp) + ' · 共 ' + state.draws.length + ' 張';
    const q = $('result-question');
    q.hidden = !state.question;
    q.textContent = state.question ? '問題：' + state.question : '';
    $('flip-hint').hidden = false;
    show('screen-result');
    renderBoard();
    renderList();
    prepareImage();
  }

  function renderBoard() {
    const board = $('board');
    board.innerHTML = '';
    const sp = state.spread;
    const availW = Math.min(board.parentElement.clientWidth, 860);
    const availH = Math.max(320, window.innerHeight * 0.68);
    const cw = Math.floor(T.fitCardWidth(sp.positions, availW, availH, 150));
    const ch = cw * T.RATIO;
    const lay = T.layoutSpread(sp.positions, cw);
    board.style.width = lay.width + 'px';
    board.style.height = lay.height + 'px';
    lay.items.forEach((it, i) => {
      const d = state.draws[i];
      const slot = document.createElement('div');
      slot.className = 'slot';
      slot.style.left = it.cx + 'px';
      slot.style.top = it.cy + 'px';
      slot.style.width = cw + 'px';
      slot.style.height = ch + 'px';
      slot.style.setProperty('--rot', it.rotate + 'deg');
      slot.style.zIndex = String(i + 1);
      slot.setAttribute('role', 'button');
      slot.setAttribute('aria-label', '翻開第 ' + (i + 1) + ' 張');
      const flip = document.createElement('div');
      flip.className = 'flip';
      const back = document.createElement('div');
      back.className = 'face back';
      back.appendChild(T.cardCanvas(null, cw, { faceDown: true }));
      const front = document.createElement('div');
      front.className = 'face front' + (d.reversed ? ' reversed' : '');
      front.appendChild(T.cardCanvas(d.card, cw));
      flip.appendChild(back);
      flip.appendChild(front);
      slot.appendChild(flip);
      slot.addEventListener('click', () => openSlot(i));
      board.appendChild(slot);
    });
    // 牌位編號放在牌外框左上角，獨立於牌之外，才不會蓋住牌面
    lay.items.forEach((it, i) => {
      const num = document.createElement('div');
      num.className = 'num';
      num.textContent = String(i + 1);
      num.style.left = (it.cx - it.bw / 2 + 6) + 'px';
      num.style.top = (it.cy - it.bh / 2 + 6) + 'px';
      board.appendChild(num);
    });
  }

  function openSlot(i) {
    const slot = $('board').querySelectorAll('.slot')[i];
    if (!slot || slot.classList.contains('open')) return;
    slot.classList.add('open');
    const li = $('result-list').children[i];
    if (li) li.classList.add('revealed');
    renderListItem(i);
    if (document.querySelectorAll('#board .slot:not(.open)').length === 0) $('flip-hint').hidden = true;
  }

  function flipAll() {
    const n = state.draws.length;
    for (let i = 0; i < n; i++) setTimeout(() => openSlot(i), i * 150);
  }

  function renderList() {
    const ol = $('result-list');
    ol.innerHTML = '';
    state.draws.forEach(() => ol.appendChild(document.createElement('li')));
    state.draws.forEach((_, i) => renderListItem(i));
  }

  function renderListItem(i) {
    const li = $('result-list').children[i];
    const d = state.draws[i];
    const pos = state.spread.positions[i];
    const sl = $('board').querySelectorAll('.slot')[i];
    const open = !!sl && sl.classList.contains('open');
    li.innerHTML = '';
    const n = document.createElement('span'); n.className = 'n'; n.textContent = i + 1;
    const label = document.createElement('span'); label.className = 'label'; label.textContent = pos.label || ('第 ' + (i + 1) + ' 張');
    li.append(n, label);
    if (open) {
      const name = document.createElement('span'); name.className = 'card-name'; name.textContent = d.card.name;
      const tag = document.createElement('span'); tag.className = 'tag ' + (d.reversed ? 'down' : 'up'); tag.textContent = d.reversed ? '逆位' : '正位';
      li.append(name, tag);
    } else {
      const h = document.createElement('span'); h.className = 'hidden-name'; h.textContent = '尚未翻開';
      li.append(h);
    }
  }

  function resultText() {
    const lines = ['【' + state.spread.name + '】' + T.formatTime(state.timestamp)];
    if (state.question) lines.push('問題：' + state.question);
    state.draws.forEach((d, i) => {
      const label = state.spread.positions[i].label || ('第 ' + (i + 1) + ' 張');
      lines.push((i + 1) + '. ' + label + '：' + d.card.name + '（' + (d.reversed ? '逆位' : '正位') + '）');
    });
    return lines.join('\n');
  }

  // 先把結果圖做好：iOS 的分享必須在點擊當下同步呼叫，不能等圖片產生
  function prepareImage() {
    state.imageBlob = null;
    state.imageFile = null;
    $('btn-share').disabled = true;
    const canvas = T.renderResultImage({
      spread: state.spread, draws: state.draws, question: state.question, timestamp: state.timestamp,
    });
    canvas.toBlob((blob) => {
      state.imageBlob = blob;
      const d = new Date(state.timestamp);
      const p = (x) => String(x).padStart(2, '0');
      const fname = 'tarot-' + d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + '-' + p(d.getHours()) + p(d.getMinutes()) + '.png';
      state.imageFile = new File([blob], fname, { type: 'image/png' });
      $('btn-share').disabled = false;
    }, 'image/png');
  }

  async function share() {
    if (!state.imageFile) return;
    const data = { files: [state.imageFile], title: '塔羅抽牌結果：' + state.spread.name };
    if (navigator.canShare && navigator.canShare(data)) {
      try {
        await navigator.share(data);
      } catch (e) {
        if (e.name !== 'AbortError') { console.warn(e); openFallback(); }
      }
    } else {
      openFallback();
    }
  }

  function openFallback() {
    const url = URL.createObjectURL(state.imageBlob);
    const img = $('share-preview');
    if (img.dataset.url) URL.revokeObjectURL(img.dataset.url);
    img.src = url;
    img.dataset.url = url;
    $('share-dialog').showModal();
  }

  function saveImage() {
    if (!state.imageFile) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(state.imageFile);
    a.download = state.imageFile.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  async function copyImage() {
    if (!state.imageBlob) return;
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': state.imageBlob })]);
      toast('已複製圖片');
    } catch (e) {
      console.warn(e);
      toast('此瀏覽器不支援複製圖片，請改用「分享」或「儲存圖片」');
    }
  }

  async function copyText() {
    try {
      await navigator.clipboard.writeText(resultText());
      toast('已複製文字結果');
    } catch (e) {
      toast('複製失敗');
    }
  }

  // ---------- 初始化 ----------
  async function init() {
    $('btn-start').addEventListener('click', startDraw);
    $('btn-back').addEventListener('click', () => show('screen-select'));
    $('btn-reshuffle').addEventListener('click', () => shuffleDeck(true));
    $('btn-auto').addEventListener('click', autoPick);
    $('btn-flip-all').addEventListener('click', flipAll);
    $('btn-share').addEventListener('click', share);
    $('btn-save').addEventListener('click', saveImage);
    $('btn-copy-img').addEventListener('click', copyImage);
    $('btn-copy-text').addEventListener('click', copyText);
    $('btn-again').addEventListener('click', () => show('screen-select'));
    let resizeTimer;
    window.addEventListener('resize', () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (!$('screen-result').classList.contains('active')) return;
        const opened = Array.from($('board').querySelectorAll('.slot')).map((s) => s.classList.contains('open'));
        renderBoard();
        const slots = $('board').querySelectorAll('.slot');
        opened.forEach((o, i) => o && slots[i].classList.add('open'));
      }, 200);
    });

    try {
      const data = await T.loadSpreads();
      state.spreads = data.spreads;
      if (!state.spreads.length) throw new Error('目前沒有任何牌陣，請到後台新增。');
      renderSpreadList();
      selectSpread(0);
    } catch (e) {
      const el = $('spread-error');
      el.hidden = false;
      el.textContent = e.message;
    }
  }

  init();
})();
