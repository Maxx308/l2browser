// ========================================================
// ДАННЫЕ: ВЛАДЕНИЕ ОРУЖИЕМ
// 100 уровней, общий порог 20 × уровень² и +1.5% урона за уровень.
// ========================================================

const WEAPON_SKILLS = {
  swords:    { id: 'swords',    name: 'Мечи',     icon: 'img/prof/swords.webp',    desc: 'Владение мечами. Парирование: 10% шанс отбить удар монстра. Кровотечение: 10% шанс, 3 хода по 25% урона удара.' },
  maces:     { id: 'maces',     name: 'Дубины',   icon: 'img/prof/maces.webp',     desc: 'Владение дубинами и булавами. Массовые навыки с дубиной сильнее на 30%. Оглушение, +4 точности.' },
  axes:      { id: 'axes',      name: 'Топоры',   icon: 'img/prof/axes.webp',      desc: 'Владение топорами и секирами. Против стаи обычный удар бьёт двоих по 70%. Зарубка: 9% шанс, +8% урона по цели за стак (до 5).' },
  daggers:   { id: 'daggers',   name: 'Кинжалы',  icon: 'img/prof/daggers.webp',   desc: 'Владение кинжалами. Добивание: +50% урона по врагу с HP ниже 30%. Крит ×2.2.' },
  spears:    { id: 'spears',    name: 'Копья',    icon: 'img/prof/spears.webp',    desc: 'Владение копьями и глефами. Пробивает насквозь: стоящий позади получает 40%. Стихия: 10% шанс, +50% урона удара огнём, льдом или молнией.' },
  bows:      { id: 'bows',      name: 'Луки',     icon: 'img/prof/bows.webp',      desc: 'Владение луками. Стреляют в самого раненого врага, бой начинается с 75% ATB. Точный выстрел: 10% шанс, +60% урона и −30% уворота цели на 2 хода.' },
  crossbows: { id: 'crossbows', name: 'Арбалеты', icon: 'img/prof/crossbows.webp', desc: 'Владение арбалетами. Всегда игнорируют 25% защиты (+1% за 5 ур. владения), бой начинается с полным ATB.' },
  staves:    { id: 'staves',    name: 'Посохи',   icon: 'img/prof/staves.webp',    desc: 'Владение посохами и жезлами.' },
};

// Порядок отображения на вкладке «ВЛАДЕНИЕ»
const WEAPON_SKILL_ORDER = ['swords', 'maces', 'axes', 'daggers', 'spears', 'bows', 'crossbows', 'staves'];

// Общая кривая для оружия и стихий; накопленный опыт в сохранениях не меняется.
const WEAPON_XP_THRESHOLDS = PROFICIENCY_XP_THRESHOLDS;
const WEAPON_DMG_BONUS = PROFICIENCY_DMG_BONUS;
const WEAPON_MAX_LEVEL = PROFICIENCY_MAX_LEVEL;
