// 牌面、牌背、牌陣版面與分享結果圖的 Canvas 繪製
(function (global) {
  'use strict';

  const SERIF = '"Noto Serif TC","Songti TC","Source Han Serif TC","PMingLiU",serif';
  const SANS = '-apple-system,"PingFang TC","Noto Sans TC","Microsoft JhengHei",sans-serif';
  const RATIO = 12 / 7; // 牌高 / 牌寬（與偉特牌圖檔 420×720 相同）
  const GOLD = '#d9b44a';
  const INK = '#171329';
  const TEXT_VS = '\uFE0E'; // 強制以文字（非 emoji）呈現符號

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // ---------- 花色圖示 ----------
  function drawSuitIcon(ctx, suit, cx, cy, s, color) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, s * 0.08);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    if (suit === 'wands') {
      ctx.rotate(-0.35);
      roundRect(ctx, -s * 0.07, -s * 0.5, s * 0.14, s, s * 0.07);
      ctx.fill();
      [[-0.25, -1], [0.05, 1], [0.3, -1]].forEach(([t, side]) => {
        ctx.beginPath();
        ctx.ellipse(side * s * 0.13, t * s, s * 0.09, s * 0.04, side * 0.6, 0, Math.PI * 2);
        ctx.fill();
      });
    } else if (suit === 'cups') {
      ctx.beginPath();
      ctx.moveTo(-s * 0.32, -s * 0.42);
      ctx.lineTo(s * 0.32, -s * 0.42);
      ctx.quadraticCurveTo(s * 0.32, s * 0.08, 0, s * 0.1);
      ctx.quadraticCurveTo(-s * 0.32, s * 0.08, -s * 0.32, -s * 0.42);
      ctx.fill();
      ctx.fillRect(-s * 0.05, s * 0.08, s * 0.1, s * 0.25);
      ctx.beginPath();
      ctx.ellipse(0, s * 0.4, s * 0.22, s * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (suit === 'swords') {
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.52);
      ctx.lineTo(s * 0.07, -s * 0.4);
      ctx.lineTo(s * 0.07, s * 0.18);
      ctx.lineTo(-s * 0.07, s * 0.18);
      ctx.lineTo(-s * 0.07, -s * 0.4);
      ctx.closePath();
      ctx.fill();
      roundRect(ctx, -s * 0.26, s * 0.17, s * 0.52, s * 0.08, s * 0.04);
      ctx.fill();
      ctx.fillRect(-s * 0.045, s * 0.25, s * 0.09, s * 0.17);
      ctx.beginPath();
      ctx.arc(0, s * 0.46, s * 0.065, 0, Math.PI * 2);
      ctx.fill();
    } else if (suit === 'pentacles') {
      ctx.beginPath();
      ctx.arc(0, 0, s * 0.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5;
        const px = Math.cos(a) * s * 0.34;
        const py = Math.sin(a) * s * 0.34;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.lineWidth = Math.max(1, s * 0.055);
      ctx.stroke();
    }
    ctx.restore();
  }

  const PIPS = {
    1: [[0.5, 0.5]],
    2: [[0.5, 0.22], [0.5, 0.78]],
    3: [[0.5, 0.18], [0.5, 0.5], [0.5, 0.82]],
    4: [[0.3, 0.25], [0.7, 0.25], [0.3, 0.75], [0.7, 0.75]],
    5: [[0.3, 0.22], [0.7, 0.22], [0.5, 0.5], [0.3, 0.78], [0.7, 0.78]],
    6: [[0.3, 0.18], [0.7, 0.18], [0.3, 0.5], [0.7, 0.5], [0.3, 0.82], [0.7, 0.82]],
    7: [[0.3, 0.16], [0.7, 0.16], [0.5, 0.33], [0.3, 0.5], [0.7, 0.5], [0.3, 0.84], [0.7, 0.84]],
    8: [[0.3, 0.16], [0.7, 0.16], [0.5, 0.33], [0.3, 0.5], [0.7, 0.5], [0.5, 0.67], [0.3, 0.84], [0.7, 0.84]],
    9: [[0.3, 0.14], [0.7, 0.14], [0.3, 0.38], [0.7, 0.38], [0.5, 0.5], [0.3, 0.62], [0.7, 0.62], [0.3, 0.86], [0.7, 0.86]],
    10: [[0.3, 0.14], [0.7, 0.14], [0.5, 0.27], [0.3, 0.4], [0.7, 0.4], [0.3, 0.6], [0.7, 0.6], [0.5, 0.73], [0.3, 0.86], [0.7, 0.86]],
  };

  function fitText(ctx, text, maxW, size, family, weight) {
    let s = size;
    do {
      ctx.font = (weight || '') + ' ' + s + 'px ' + family;
      if (ctx.measureText(text).width <= maxW) break;
      s -= 1;
    } while (s > 6);
    return s;
  }

  // ---------- 牌面圖檔 ----------
  const images = {};
  function loadCardImage(card) {
    if (!card || !card.img) return Promise.resolve(null);
    if (!images[card.id]) {
      images[card.id] = new Promise((resolve) => {
        const im = new Image();
        im.decoding = 'async';
        im.onload = () => { images[card.id].img = im; resolve(im); };
        im.onerror = () => resolve(null);
        im.src = card.img;
      });
    }
    return images[card.id];
  }
  function preloadCards(cards) { return Promise.all(cards.map(loadCardImage)); }
  function readyImage(card) { const p = images[card.id]; return p && p.img; }

  // 偉特牌圖檔牌面（圖檔未載入時改用自繪牌面）
  function drawCardFace(ctx, card, x, y, w) {
    const im = readyImage(card);
    if (!im) return drawDesignedFace(ctx, card, x, y, w);
    const h = w * RATIO;
    ctx.save();
    roundRect(ctx, x, y, w, h, w * 0.05);
    ctx.fillStyle = '#fff';
    ctx.fill();
    ctx.clip();
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(im, x, y, w, h);
    ctx.restore();
  }

  // ---------- 自繪牌面（後備） ----------
  function drawDesignedFace(ctx, card, x, y, w) {
    const h = w * RATIO;
    const r = w * 0.06;
    ctx.save();
    // 底色
    const bg = ctx.createLinearGradient(x, y, x, y + h);
    bg.addColorStop(0, '#fbf5e6');
    bg.addColorStop(1, '#efe3c6');
    roundRect(ctx, x, y, w, h, r);
    ctx.fillStyle = bg;
    ctx.fill();
    // 內框
    const m = w * 0.06;
    roundRect(ctx, x + m, y + m, w - 2 * m, h - 2 * m, r * 0.6);
    ctx.strokeStyle = card.arcana === 'major' ? '#a8862c' : shade(card.color, -0.25);
    ctx.lineWidth = Math.max(1, w * 0.012);
    ctx.stroke();

    // 上方編號
    ctx.fillStyle = INK;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 ' + Math.round(w * 0.11) + 'px ' + SERIF;
    ctx.fillText(card.numeral, x + w / 2, y + h * 0.1);

    // 中央圖像區
    const artX = x + w * 0.18, artY = y + h * 0.17, artW = w * 0.64, artH = h * 0.56;
    if (card.arcana === 'major') {
      const cx = x + w / 2, cy = artY + artH / 2;
      const R = artW * 0.48;
      const g = ctx.createRadialGradient(cx, cy, R * 0.1, cx, cy, R);
      g.addColorStop(0, '#3a2f6b');
      g.addColorStop(1, INK);
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = Math.max(1, w * 0.015);
      ctx.stroke();
      // 光芒
      ctx.save();
      ctx.translate(cx, cy);
      ctx.strokeStyle = 'rgba(217,180,74,0.55)';
      ctx.lineWidth = Math.max(0.5, w * 0.006);
      for (let i = 0; i < 24; i++) {
        ctx.rotate(Math.PI / 12);
        ctx.beginPath();
        ctx.moveTo(0, R * 1.05);
        ctx.lineTo(0, R * (i % 2 ? 1.18 : 1.28));
        ctx.stroke();
      }
      ctx.restore();
      ctx.fillStyle = GOLD;
      ctx.font = Math.round(R * 1.05) + 'px ' + SERIF;
      ctx.fillText(card.symbol + TEXT_VS, cx, cy + R * 0.04);
    } else if (card.court) {
      const cx = x + w / 2, cy = artY + artH / 2;
      drawSuitIcon(ctx, card.suit, cx, cy + artH * 0.08, artW * 0.7, shade(card.color, -0.15));
      // 宮廷標記
      ctx.fillStyle = INK;
      ctx.font = '700 ' + Math.round(w * 0.1) + 'px ' + SERIF;
      const crown = { page: '✦', knight: '✦✦', queen: '♛', king: '♚' }[card.rank];
      ctx.fillText(crown + TEXT_VS, cx, artY + artH * 0.06);
    } else {
      const n = card.rankIndex;
      const pips = PIPS[n];
      const size = n === 1 ? artW * 0.8 : artW * (n <= 3 ? 0.36 : n <= 6 ? 0.3 : 0.25);
      pips.forEach(([px, py]) => {
        drawSuitIcon(ctx, card.suit, artX + px * artW, artY + py * artH, size, shade(card.color, -0.15));
      });
    }

    // 下方牌名
    ctx.fillStyle = INK;
    const nameSize = fitText(ctx, card.name, w * 0.84, Math.round(w * 0.13), SERIF, '700');
    ctx.font = '700 ' + nameSize + 'px ' + SERIF;
    ctx.fillText(card.name, x + w / 2, y + h * 0.82);
    ctx.fillStyle = '#6b5a3a';
    const enSize = fitText(ctx, card.nameEn, w * 0.84, Math.round(w * 0.065), SERIF, '');
    ctx.font = enSize + 'px ' + SERIF;
    ctx.fillText(card.nameEn, x + w / 2, y + h * 0.9);
    ctx.restore();
  }

  // ---------- 牌背 ----------
  function drawCardBack(ctx, x, y, w) {
    const h = w * RATIO;
    const r = w * 0.06;
    ctx.save();
    roundRect(ctx, x, y, w, h, r);
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, '#2b1f57');
    g.addColorStop(1, '#14102a');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.clip();
    const m = w * 0.07;
    // 菱格紋
    ctx.strokeStyle = 'rgba(217,180,74,0.22)';
    ctx.lineWidth = Math.max(0.5, w * 0.006);
    const step = w * 0.16;
    for (let i = -h; i < w + h; i += step) {
      ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i + h, y + h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i - h, y + h); ctx.stroke();
    }
    roundRect(ctx, x + m, y + m, w - 2 * m, h - 2 * m, r * 0.6);
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = Math.max(1, w * 0.015);
    ctx.stroke();
    // 中央星月
    const cx = x + w / 2, cy = y + h / 2, R = w * 0.22;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = INK;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = GOLD;
    ctx.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 8;
      const rr = i % 2 ? R * 0.32 : R * 0.8;
      const px = cx + Math.cos(a) * rr, py = cy + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function shade(hex, amt) {
    const n = parseInt(hex.slice(1), 16);
    let r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const f = (c) => Math.max(0, Math.min(255, Math.round(amt < 0 ? c * (1 + amt) : c + (255 - c) * amt)));
    return '#' + [f(r), f(g), f(b)].map((c) => c.toString(16).padStart(2, '0')).join('');
  }

  // 在指定中心點畫一張牌（可旋轉、可逆位、可畫牌背）
  function drawCardAt(ctx, opts) {
    const { cx, cy, w, card, reversed, rotate, faceDown } = opts;
    const h = w * RATIO;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(((rotate || 0) + (reversed && !faceDown ? 180 : 0)) * Math.PI / 180);
    ctx.shadowColor = 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = w * 0.08;
    ctx.shadowOffsetY = w * 0.03;
    roundRect(ctx, -w / 2, -h / 2, w, h, w * 0.06);
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.shadowColor = 'transparent';
    if (faceDown || !card) drawCardBack(ctx, -w / 2, -h / 2, w);
    else drawCardFace(ctx, card, -w / 2, -h / 2, w);
    ctx.restore();
  }

  // 建立一張牌的 canvas（螢幕顯示用）
  function cardCanvas(card, w, opts) {
    opts = opts || {};
    const dpr = Math.min(global.devicePixelRatio || 1, 3);
    const c = document.createElement('canvas');
    const h = w * RATIO;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    c.style.width = w + 'px';
    c.style.height = h + 'px';
    const ctx = c.getContext('2d');
    ctx.scale(dpr, dpr);
    if (opts.faceDown || !card) drawCardBack(ctx, 0, 0, w);
    else drawCardFace(ctx, card, 0, 0, w);
    return c;
  }

  // ---------- 牌陣版面 ----------
  // 牌位座標 x / y 以「格」為單位：一格寬 = 1.25 張牌寬，一格高 = 1.12 張牌高
  const SLOT_X = 1.25, SLOT_Y = 1.12;

  function layoutSpread(positions, cardW) {
    const cardH = cardW * RATIO;
    if (!positions.length) return { width: 0, height: 0, items: [] };
    const raw = positions.map((p) => {
      const rot = ((p.rotate || 0) % 180 + 180) % 180;
      const bw = rot === 90 ? cardH : cardW;
      const bh = rot === 90 ? cardW : cardH;
      return { cx: p.x * SLOT_X * cardW, cy: p.y * SLOT_Y * cardH, bw, bh, rotate: p.rotate || 0 };
    });
    const minX = Math.min(...raw.map((r) => r.cx - r.bw / 2));
    const maxX = Math.max(...raw.map((r) => r.cx + r.bw / 2));
    const minY = Math.min(...raw.map((r) => r.cy - r.bh / 2));
    const maxY = Math.max(...raw.map((r) => r.cy + r.bh / 2));
    return {
      width: maxX - minX,
      height: maxY - minY,
      items: raw.map((r) => ({ cx: r.cx - minX, cy: r.cy - minY, bw: r.bw, bh: r.bh, rotate: r.rotate })),
    };
  }

  // 依可用空間算出最適牌寬
  function fitCardWidth(positions, maxW, maxH, maxCardW) {
    const unit = layoutSpread(positions, 1);
    if (!unit.width) return maxCardW;
    return Math.max(10, Math.min(maxCardW, maxW / unit.width, maxH / unit.height));
  }

  // ---------- 分享結果圖 ----------
  function wrapLines(ctx, text, maxW) {
    const lines = [];
    let line = '';
    for (const ch of text) {
      if (ch === '\n') { lines.push(line); line = ''; continue; }
      if (ctx.measureText(line + ch).width > maxW && line) { lines.push(line); line = ch; }
      else line += ch;
    }
    if (line) lines.push(line);
    return lines;
  }

  function renderResultImage(result) {
    const { spread, draws, question, timestamp } = result;
    const W = 1200, PAD = 64;
    const scratch = document.createElement('canvas').getContext('2d');

    // 預先量測文字高度
    scratch.font = '28px ' + SANS;
    const qLines = question ? wrapLines(scratch, '問題：' + question, W - PAD * 2) : [];

    const cardW = fitCardWidth(spread.positions, W - PAD * 2, 1100, 230);
    const lay = layoutSpread(spread.positions, cardW);
    const numberSpace = 20;

    const headerH = 150 + qLines.length * 42;
    const spreadH = lay.height + numberSpace + 40;
    const rowH = 56;
    const listH = 40 + draws.length * rowH;
    const footerH = 80;
    const H = Math.ceil(headerH + spreadH + listH + footerH);

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // 背景
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#1d1640');
    bg.addColorStop(1, '#0d0a1f');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    // 星點
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 140; i++) {
      ctx.fillStyle = 'rgba(255,240,200,' + (0.15 + rnd() * 0.5) + ')';
      ctx.beginPath();
      ctx.arc(rnd() * W, rnd() * H, rnd() * 1.8 + 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = 'rgba(217,180,74,0.6)';
    ctx.lineWidth = 2;
    roundRect(ctx, 20, 20, W - 40, H - 40, 18);
    ctx.stroke();

    // 標題
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = GOLD;
    ctx.font = '700 52px ' + SERIF;
    ctx.fillText(spread.name, W / 2, 104);
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '24px ' + SANS;
    ctx.fillText(formatTime(timestamp) + '  ·  共 ' + draws.length + ' 張', W / 2, 142);
    ctx.fillStyle = '#f2ead7';
    ctx.font = '28px ' + SANS;
    qLines.forEach((l, i) => ctx.fillText(l, W / 2, 190 + i * 42));

    // 牌陣
    const ox = (W - lay.width) / 2;
    const oy = headerH + 30;
    lay.items.forEach((it, i) => {
      const d = draws[i];
      drawCardAt(ctx, { cx: ox + it.cx, cy: oy + it.cy, w: cardW, card: d.card, reversed: d.reversed, rotate: it.rotate });
    });
    // 牌位編號：畫在每張牌外框的左上角，且在所有牌之上，避免蓋住牌面或被重疊的牌擋住
    lay.items.forEach((it, i) => {
      const rr = Math.max(14, Math.min(22, cardW * 0.12));
      const bx = ox + it.cx - it.bw / 2 + rr * 0.4, by = oy + it.cy - it.bh / 2 + rr * 0.4;
      ctx.beginPath();
      ctx.arc(bx, by, rr, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(23,19,41,0.88)';
      ctx.fill();
      ctx.strokeStyle = GOLD;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = GOLD;
      ctx.font = '700 ' + Math.round(rr * 1.1) + 'px ' + SANS;
      ctx.textBaseline = 'middle';
      ctx.fillText(String(i + 1), bx, by + 1);
    });

    // 清單
    let ly = headerH + spreadH + 20;
    ctx.textBaseline = 'middle';
    draws.forEach((d, i) => {
      const pos = spread.positions[i];
      const y = ly + i * rowH;
      ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.03)' : 'rgba(255,255,255,0.07)';
      roundRect(ctx, PAD, y - rowH / 2 + 4, W - PAD * 2, rowH - 8, 10);
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillStyle = GOLD;
      ctx.font = '700 26px ' + SANS;
      ctx.fillText(String(i + 1), PAD + 22, y);
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      ctx.font = '26px ' + SANS;
      const label = pos.label || ('第 ' + (i + 1) + ' 張');
      const labelW = fitText(ctx, label, 380, 26, SANS, '');
      ctx.font = labelW + 'px ' + SANS;
      ctx.fillText(label, PAD + 70, y);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fff';
      ctx.font = '700 28px ' + SERIF;
      const tag = d.reversed ? '逆位' : '正位';
      ctx.fillText(d.card.name, W - PAD - 110, y);
      ctx.fillStyle = d.reversed ? '#f08a8a' : '#8fd6a8';
      ctx.font = '600 24px ' + SANS;
      ctx.fillText(tag, W - PAD - 22, y);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.font = '20px ' + SANS;
    ctx.fillText('✦ 塔羅抽牌 ✦', W / 2, H - 46);
    return canvas;
  }

  function formatTime(ts) {
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, '0');
    return d.getFullYear() + '/' + p(d.getMonth() + 1) + '/' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  global.Tarot = global.Tarot || {};
  Object.assign(global.Tarot, {
    RATIO, drawCardAt, drawCardFace, loadCardImage, preloadCards, drawCardBack, cardCanvas,
    layoutSpread, fitCardWidth, renderResultImage, formatTime,
  });
})(window);
