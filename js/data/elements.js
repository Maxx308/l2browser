// ========================================================
// ДАННЫЕ: ВЛАДЕНИЕ МАГИЧЕСКИМИ СТИХИЯМИ
// 100 уровней, общий порог 20 × уровень² и +1.5% силы за уровень.
// ========================================================

const ELEMENTS = {
  fire:      { id: 'fire',      name: 'Огонь',  icon: 'img/prof/fire.webp',      desc: 'Огненные заклинания.' },
  ice:       { id: 'ice',       name: 'Лёд',    icon: 'img/prof/ice.webp',       desc: 'Ледяные заклинания.' },
  lightning: { id: 'lightning', name: 'Молния', icon: 'img/prof/lightning.webp', desc: 'Электрические заклинания.' },
  life:      { id: 'life',      name: 'Жизнь',  icon: 'img/prof/life.webp',      desc: 'Светлая магия и лечение.' },
  death:     { id: 'death',     name: 'Смерть', icon: 'img/prof/death.webp',     desc: 'Тёмная магия и проклятия.' },
};

// Порядок отображения на вкладке «ВЛАДЕНИЕ»
const ELEMENT_ORDER = ['fire', 'ice', 'lightning', 'life', 'death'];

// Общая кривая для оружия и стихий; накопленный опыт в сохранениях не меняется.
const ELEMENT_XP_THRESHOLDS = PROFICIENCY_XP_THRESHOLDS;
const ELEMENT_DMG_BONUS = PROFICIENCY_DMG_BONUS;
const ELEMENT_MAX_LEVEL = PROFICIENCY_MAX_LEVEL;
