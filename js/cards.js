// 完整 78 張塔羅牌資料（22 張大阿爾克那 + 56 張小阿爾克那，含宮廷牌）
(function (global) {
  'use strict';

  const MAJORS = [
    ['愚者', 'The Fool', '✧'],
    ['魔術師', 'The Magician', '☿'],
    ['女祭司', 'The High Priestess', '☽'],
    ['皇后', 'The Empress', '♀'],
    ['皇帝', 'The Emperor', '♈'],
    ['教皇', 'The Hierophant', '♉'],
    ['戀人', 'The Lovers', '♊'],
    ['戰車', 'The Chariot', '♋'],
    ['力量', 'Strength', '♌'],
    ['隱者', 'The Hermit', '♍'],
    ['命運之輪', 'Wheel of Fortune', '♃'],
    ['正義', 'Justice', '♎'],
    ['吊人', 'The Hanged Man', '▽'],
    ['死神', 'Death', '♏'],
    ['節制', 'Temperance', '♐'],
    ['惡魔', 'The Devil', '♑'],
    ['高塔', 'The Tower', '♂'],
    ['星星', 'The Star', '♒'],
    ['月亮', 'The Moon', '♓'],
    ['太陽', 'The Sun', '☉'],
    ['審判', 'Judgement', '△'],
    ['世界', 'The World', '♄'],
  ];

  const ROMAN = ['0', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X',
    'XI', 'XII', 'XIII', 'XIV', 'XV', 'XVI', 'XVII', 'XVIII', 'XIX', 'XX', 'XXI'];

  const SUITS = [
    { key: 'wands', zh: '權杖', en: 'Wands', color: '#e0894a' },
    { key: 'cups', zh: '聖杯', en: 'Cups', color: '#5fa8d3' },
    { key: 'swords', zh: '寶劍', en: 'Swords', color: '#b8c4d6' },
    { key: 'pentacles', zh: '錢幣', en: 'Pentacles', color: '#d9b44a' },
  ];

  const RANKS = [
    { key: 'ace', zh: '王牌', en: 'Ace', mark: 'A' },
    { key: '2', zh: '二', en: 'Two', mark: '2' },
    { key: '3', zh: '三', en: 'Three', mark: '3' },
    { key: '4', zh: '四', en: 'Four', mark: '4' },
    { key: '5', zh: '五', en: 'Five', mark: '5' },
    { key: '6', zh: '六', en: 'Six', mark: '6' },
    { key: '7', zh: '七', en: 'Seven', mark: '7' },
    { key: '8', zh: '八', en: 'Eight', mark: '8' },
    { key: '9', zh: '九', en: 'Nine', mark: '9' },
    { key: '10', zh: '十', en: 'Ten', mark: '10' },
    { key: 'page', zh: '侍者', en: 'Page', mark: 'P', court: true },
    { key: 'knight', zh: '騎士', en: 'Knight', mark: 'Kn', court: true },
    { key: 'queen', zh: '皇后', en: 'Queen', mark: 'Q', court: true },
    { key: 'king', zh: '國王', en: 'King', mark: 'K', court: true },
  ];

  const DECK = [];

  MAJORS.forEach(([zh, en, symbol], i) => {
    DECK.push({
      id: 'major-' + i,
      arcana: 'major',
      number: i,
      numeral: ROMAN[i],
      name: zh,
      nameEn: en,
      symbol: symbol,
      color: '#d9b44a',
    });
  });

  SUITS.forEach((suit) => {
    RANKS.forEach((rank, i) => {
      DECK.push({
        id: suit.key + '-' + rank.key,
        arcana: 'minor',
        suit: suit.key,
        suitName: suit.zh,
        rank: rank.key,
        rankIndex: i + 1,
        court: !!rank.court,
        numeral: rank.mark,
        name: suit.zh + rank.zh,
        nameEn: rank.en + ' of ' + suit.en,
        color: suit.color,
      });
    });
  });

  // 牌面圖檔：1909 年 Pamela Colman Smith 原版偉特塔羅掃描（公有領域，來源 Wikimedia Commons）
  DECK.forEach((c) => { c.img = 'assets/cards/' + c.id + '.jpg?v=20261220'; });

  if (DECK.length !== 78) throw new Error('牌組數量錯誤：' + DECK.length);

  global.Tarot = global.Tarot || {};
  global.Tarot.DECK = DECK;
  global.Tarot.SUITS = SUITS;
})(window);
