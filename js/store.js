// 牌陣資料讀取（前台與後台共用）
(function (global) {
  'use strict';
  const SPREADS_URL = 'data/spreads.json';

  async function loadSpreads() {
    const res = await fetch(SPREADS_URL, { cache: 'no-cache' });
    if (!res.ok) throw new Error('讀取牌陣失敗（' + res.status + '）');
    const data = await res.json();
    return normalize(data);
  }

  function normalize(data) {
    const spreads = (data && Array.isArray(data.spreads) ? data.spreads : []).map((s) => ({
      id: String(s.id || ''),
      name: String(s.name || '未命名牌陣'),
      description: String(s.description || ''),
      allowReversed: s.allowReversed !== false,
      positions: (Array.isArray(s.positions) ? s.positions : []).map((p) => ({
        label: String(p.label || ''),
        x: Number(p.x) || 0,
        y: Number(p.y) || 0,
        rotate: Number(p.rotate) === 90 ? 90 : 0,
      })),
    })).filter((s) => s.id && s.positions.length);
    return { version: 1, spreads };
  }

  global.Tarot = global.Tarot || {};
  Object.assign(global.Tarot, { loadSpreads, normalizeSpreads: normalize, SPREADS_URL });
})(window);
