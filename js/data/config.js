// ========================================================
//  КОНСТАНТЫ ИГРЫ
//  Все настройки баланса в одном месте.
//
//  НОВОЕ (v0.10, балансировка опыта):
//  + getXpForLevel(level) — опыт до следующего уровня.
//  + getMaxPlayerLevel() — кап уровня: 20, после открытия Ильграда 40.
//  + XP_MONSTER_MULTIPLIER = 3 — множитель опыта с монстра.
//
//  НОВОЕ (v0.12b):
//  + В ALL_RESOURCES добавлены 4 новых материала Копи:
//    Медь, Олово, Хитин, Каменные пластины.
//    Нужны для чит-меню (кнопка «+ресурсы»).
// ========================================================

// ==== ОБЩИЕ ====
const CHEAT_MULTIPLIER = 10;

// ==== ВЛАДЕНИЕ ОРУЖИЕМ И СТИХИЯМИ ====
// Суммарный опыт: 20 × уровень². Сила: +1.5% за уровень, до +150%.
const PROFICIENCY_MAX_LEVEL = 100;
const PROFICIENCY_XP_FACTOR = 20;
const PROFICIENCY_DAMAGE_PER_LEVEL = 1.5;
const PROFICIENCY_XP_THRESHOLDS = Object.freeze(Array.from({ length: PROFICIENCY_MAX_LEVEL }, (_, i) => PROFICIENCY_XP_FACTOR * (i + 1) ** 2));
const PROFICIENCY_DMG_BONUS = Object.freeze(Array.from({ length: PROFICIENCY_MAX_LEVEL }, (_, i) => PROFICIENCY_DAMAGE_PER_LEVEL * (i + 1)));

// ==== МАНА ====
const MP_COST_PER_ATTACK = 5;
const MP_REGEN_BASE_OUT = 1;
const MP_REGEN_BASE_IN = 0.5;

// ==== ЕДА ====
// v0.26: еда ×2 (Жареное мясо 15 → 30 мин, блюда 30 мин → 1 ч).
const FOOD_DURATION = 30 * 60;
const FOOD_HEAL_PER_SEC = 1;

// ==== ОБЩИЙ ПОТОЛОК ДЛИТЕЛЬНОСТИ БАФФОВ ====
const MAX_BUFF_DURATION = 12 * 60 * 60;

// ==== БОЕВЫЕ ЗЕЛЬЯ ====
// heal и mpPercent действуют сразу, hotPerTurn × hotTurns — на следующих ходах героя.
const POTION_EFFECTS = {
  healPotion:  { heal: 50 },
  healPotion2: { heal: 70, hotPerTurn: 10, hotTurns: 5 },
  healPotionField: { heal: 120, hotPerTurn: 20, hotTurns: 3 },
  clarityPotion: { mpPercent: 25 },
};

function getPotionThresholdResource(shopId) {
  return POTION_EFFECTS[shopId]?.mpPercent ? 'MP' : 'HP';
}

// ==== v0.20: БЛЮДА ====
// Базовая длительность порции блюда с бонусом к характеристикам.
const DISH_DURATION = 60 * 60;

// Длительность еды берём по типу, а не из предмета: у старой еды в сумке записано старое время.
function getFoodDuration(item) {
  return item && item.food && item.food.dish ? DISH_DURATION : FOOD_DURATION;
}

// ==== v0.35.1: СЫТОСТЬ ПО ВИДАМ ЕДЫ ====
// hp — HP/сек всегда, restHp — дополнительное HP/сек вне боя, mp — MP/сек всегда.
// Старая еда без kind в сумке — как Жареное мясо.
const FOOD_KINDS = {
  cookedMeat: { name: 'Жареное мясо',    icon: '🍖', hp: 1 },
  hearty:     { name: 'Сытное рагу',     icon: '🥘', hp: 2 },
  feast:      { name: 'Охотничий пир',   icon: '🍗', hp: 2, restHp: 3 },
  ukha:       { name: 'Грибная уха',     icon: '🍜', hp: 2, mp: 1 },
};
function getFoodKindId(item) {
  const k = item && item.food && item.food.kind;
  return Object.hasOwn(FOOD_KINDS, k) ? k : 'cookedMeat';
}
// «+2 HP/с · на отдыхе +5 · +1 MP/с»
function foodKindText(k) {
  if (!k) return '';
  let s = `+${k.hp} HP/с`;
  if (k.restHp) s += ` · вне боя +${k.hp + k.restHp} HP/с`;
  if (k.mp) s += ` · +${k.mp} MP/с`;
  return s;
}
const DISHES = {
  mushroomRoast: { name: 'Жаркое с грибами',      icon: '🍲', pAtkPercent: 5,     text: '+5% физ. атаки' },
  wolfStew:      { name: 'Похлёбка из волчатины', icon: '🥣', maxHpPercent: 5,    text: '+5% к макс. HP' },
  mushroomBrew:  { name: 'Грибной отвар',          icon: '🍵', mpRegenPercent: 15, text: '+15% регенерации маны' },
  artelFlatbread: { name: 'Лепёшка артели', icon: '🫓', pAtkPercent: 8, text: '+8% физ. атаки' },
  weaverBrew: { name: 'Взвар Жилоплёта', icon: '🍵', atbPercent: 5, text: '+5% к скорости хода' },
  twoFacedPie: { name: 'Двуликий пирог', icon: '🥧', mAtkPercent: 8, text: '+8% маг. атаки' },
  lastWatchStew: { name: 'Похлёбка последнего дозора', icon: '🥣', pDefPercent: 8, mDefPercent: 8, text: '+8% физ. и маг. защиты' },
  silentHourInfusion: { name: 'Настой немого часа', icon: '🍵', mpRegenPercent: 25, text: '+25% регенерации маны' },
};

// ==== ТАВЕРНА ====
// v0.26: все баффы (Таверна и Гильдия) — 1 час за 2000 Оболов (было 15 мин за 1000).
const BUFF_DURATION = 60 * 60;
const BUFF_PRICE = 2000;
const TAVERN_BUFF_DURATION = BUFF_DURATION;
const TAVERN_BUFF_PRICE_BASE = BUFF_PRICE;
const TAVERN_XP_BONUS_PERCENT = 10;
const TAVERN_PROF_BONUS_PERCENT = 10;

// ==== МАГИЧЕСКИЕ ТРОПЫ (v0.26) ====
// Тропа есть везде, где можно пройти пешком, в обе стороны.
// Обычная цена — 10 Оболов за секунду пути. Внутри региона Ильграда цена в 10 раз выше.
const MAGIC_PATH_PRICE_PER_SECOND = 10;
const ILGRAD_MAGIC_PATH_PRICE_MULT = 10;
const ILGRAD_REGION_LOCATIONS = ['ilgrad', 'outskirts', 'belly'];

// Цена тропы from → to, или null, если пути нет.
function getMagicPathPrice(from, to) {
  const t = travelTime(from, to);
  if (t === undefined) return null;
  if (typeof tutFreeFieldPath === 'function' && tutFreeFieldPath(from, to)) return 0;
  const withinIlgradRegion = ILGRAD_REGION_LOCATIONS.includes(from) && ILGRAD_REGION_LOCATIONS.includes(to);
  const priceMult = withinIlgradRegion ? ILGRAD_MAGIC_PATH_PRICE_MULT : 1;
  return t * MAGIC_PATH_PRICE_PER_SECOND * priceMult;
}

// v0.36: время пути from → to (сек) или undefined. В закрытый город пути нет
// (Ильград — пока p.ilgradOpen; уйти из него можно всегда).
function travelTime(from, to) {
  if (ILGRAD_REGION_LOCATIONS.includes(to) && !(typeof ilgradOpen === 'function' && ilgradOpen())) return undefined;
  if (to === 'town' && state.player && state.player.underwoodFallen) return undefined;
  return TRAVEL_TIMES[`${from}->${to}`];
}

// v0.26: свиток телепортации убран. Цена нужна только для возврата Оболов за старые свитки.
const TELEPORT_SCROLL_REFUND = 200;

// v0.36: магия Смерти орка-мага: Гнев и каждый слой Гниения — ещё столько % от макс. HP врага.
const DEATH_MAGIC_MAX_HP_PERCENT = 1;

// ==== ВРЕМЯ ПЕРЕХОДОВ ====
const TRAVEL_TIMES = {
  'town->field':  30,
  'field->town':  30,
  'field->mine':  30,
  'mine->field':  30,
  'town->mine':   60,
  'mine->town':   60,
  // v0.36: Ильград (в разработке; открывается p.ilgradOpen). Связь с Андервудом уйдёт, когда тот падёт.
  'town->ilgrad':  240,
  'ilgrad->town':  240,
  'field->ilgrad': 240,
  'ilgrad->field': 240,
  'mine->ilgrad':  240,
  'ilgrad->mine':  240,
  // Дороги между Ильградом, Окраинами и Чревом зверя.
  'ilgrad->outskirts': 30,
  'outskirts->ilgrad': 30,
  'ilgrad->belly': 90,
  'belly->ilgrad': 90,
  'outskirts->belly': 90,
  'belly->outskirts': 90,
};

// ==== ИЗУЧЕНИЕ МОНСТРОВ И НАГРАДЫ (v0.52.3) ====
// Единые пороги — карточки, титулы, энциклопедия, карта и награды.
const KILL_THRESHOLDS = Object.freeze({ hp: 0, atk: 20, drop: 50, gold: 150, title: 400 });
const HUNT_REWARD_KILLS = 4000;
const LORE_BEAST_KILL_STEPS = Object.freeze([1, 5, KILL_THRESHOLDS.atk, KILL_THRESHOLDS.drop, KILL_THRESHOLDS.gold, KILL_THRESHOLDS.title]);
const LORE_LOCATION_KILL_STEPS = Object.freeze({
  field: Object.freeze([10, 40, 200, 400, 1000]),
  mine: Object.freeze([20, 100, 400, 1000, 2000]),
  outskirts: Object.freeze([20, 80, 300, 800, 1500]),
});

// ==== НАЗВАНИЯ ЛОКАЦИЙ ====
const LOCATION_NAMES = {
  town:  'Город Андервуд',
  field: 'Зелёная поляна',
  mine:  'Копи',
  ilgrad: 'Ильград',
  outskirts: 'Окраины Ильграда',
  belly: 'Чрево зверя',
};

// ==== v0.32: СУТКИ МИРА (js/systems/daynight.js) ====
// Сутки — WORLD_DAY_MIN минут по общим часам (UTC): у всех игроков одно и то же время.
// Фазы — по порядку, минуты от начала суток. Утро — первая, ночь — последняя (рассвет и закат плавные).
const WORLD_DAY_MIN = 120;
const WORLD_PHASES = [
  { id: 'morning', name: 'Утро',  icon: '🌅', from: 0,  to: 15 },
  { id: 'day',     name: 'День',  icon: '☀',  from: 15, to: 75 },
  { id: 'evening', name: 'Вечер', icon: '🌇', from: 75, to: 90 },
  { id: 'night',   name: 'Ночь',  icon: '🌙', from: 90, to: 120 },
];

// Скорость меняется по порядку локаций. Для новых тиров предел ±25%.
const HUNT_LOCATION_TIERS = { field: 1, mine: 3, outskirts: 4, belly: 5 };
const ARMOR_SLOTS_FOR_PENALTY = ['helmet', 'armorTop', 'armorBottom', 'gloves', 'boots'];
const TIER_PENALTY_PER_SLOT = [0, 3, 12, 30, 60, 100];

function huntSpeedShift(location) {
  const tier = HUNT_LOCATION_TIERS[location] || 0;
  return Math.min(5, Math.max(0, tier - 2)) / 20;
}

function huntPenaltyPercent(player, magic) {
  const tier = HUNT_LOCATION_TIERS[player.currentLocation];
  if (!tier || tier === 1) return 0;
  const slots = magic ? JEWELRY_SLOTS : ARMOR_SLOTS_FOR_PENALTY;
  return slots.reduce((sum, slot) => {
    const item = player.equipment[slot];
    const gap = tier - (item ? getItemTier(item) : 0);
    return sum + TIER_PENALTY_PER_SLOT[Math.max(0, Math.min(5, gap))];
  }, 0);
}

function setHuntInitiative(monsters, location, playerStart) {
  const melee = Math.min(0.30, huntSpeedShift(location) * 2);
  let simultaneous = false;
  for (const m of monsters) {
    const start = m.attackType === 'magic' || m.weapon === 'crossbows' ? 1 :
      m.weapon === 'bows' ? 0.75 : melee;
    if (playerStart === 1 && start === 1) simultaneous = true;
    m.atb = start;
  }
  if (!simultaneous) return playerStart;
  for (const m of monsters) if (m.atb === 1) m.atb = 0;
  return 0;
}

// ==== ЯД (Арахнид) ====
const POISON_CHANCE      = 90;
const POISON_DURATION    = 3;
const POISON_BASE_DAMAGE = 4;
const POISON_MAX_LEVEL   = 10;

// ==== НАВЫКИ ====
const MAX_SKILL_LEVEL = 5; // базовый предел активных навыков
const MAX_PASSIVE_SKILL_LEVEL = 10;

// ==== ВСЕ РЕСУРСЫ ====
// Используется в чит-меню (кнопка «+ресурсы»).
// v0.12b: добавлены 4 материала Копи.
const ALL_RESOURCES = [
  'Нить', 'Ткань', 'Клей', 'Ветвь', 'Руда железа', 'Кости',
  'Жабья шкура', 'Шкура волка', 'Мясо', 'Клык',
  'Кожа', 'Шкура', 'Уголь',
  // ---- НОВОЕ (v0.12b): материалы Копи ----
  'Медь', 'Олово', 'Хитин', 'Каменные пластины',
  // ---- v0.20: новые материалы Копи ----
  'Пещерный гриб', 'Паучий шёлк', 'Ядовитая железа', 'Ядро голема',
  // ---- v0.37: материалы Окраин (тир 4) ----
  'Ржавый доспех', 'Звонкая кость', 'Мёртвая шкура', 'Саван', 'Слеза плакальщицы', 'Сердце колосса',
  'Потемневший медальон', 'Костяной клык', 'Крепкая жила', 'Застывший вздох', 'Обломок дубины',
  // ---- v0.33: рубин и сапфир — теперь камни душ (чит выдаёт их отдельно), вместо рубина у Гоблина — гранат ----
  'Сырой гранат',
];

// ========================================================
//  ОПЫТ И УРОВНИ
//
//  До 30-го уровня: 50 × (целевой уровень)^2.5.
//  С 30-го по 40-й — таблица Чрева Зверя.
//
//  Опыт с монстра: уровень × XP_MONSTER_MULTIPLIER (×3).
//    Волк ур.5     → 15 опыта.
//    Голем ур.10   → 30 опыта.
//    Кровавый голем ур.12 → 36 опыта.
//
//  Максимальный уровень: 20, а герою, открывшему Ильград, — 40.
// ========================================================

const MAX_PLAYER_LEVEL = 40;
const LEVEL_CAP_BEFORE_ILGRAD = 20;
const XP_MONSTER_MULTIPLIER = 3;
const BELLY_PROGRESSION_LEVEL = 30;
// Соло-тест: ориентир по убийствам без рекламы.
const SOLO_XP_REQUIREMENTS = {
  2: 112, 3: 206, 4: 318, 5: 444,
  6: 1213, 7: 1529, 8: 1868, 9: 2229, 10: 2611,
  11: 4303, 12: 4903, 13: 5528, 14: 6178, 15: 6852, 16: 7548, 17: 8267, 18: 9007, 19: 9767, 20: 10549,
  21: 24544, 22: 26317, 23: 28132, 24: 29986, 25: 31880, 26: 33812, 27: 35781, 28: 37787, 29: 39829, 30: 41907,
  31: 58412, 32: 61261, 33: 64154, 34: 67093, 35: 70074, 36: 73099, 37: 76166, 38: 79274, 39: 82424, 40: 85614
};

// Потолок конкретного героя. Пока Ильград закрыт — 20, чтобы ничего не менялось для остальных.
function getMaxPlayerLevel() {
  return (state.player && state.player.ilgradOpen) ? MAX_PLAYER_LEVEL : LEVEL_CAP_BEFORE_ILGRAD;
}

// Сколько опыта нужно, чтобы перейти с (level-1) на level.
function getXpForLevel(level) {
  if (level <= 1) return 0;
  if (level > MAX_PLAYER_LEVEL) return Infinity;
  return SOLO_XP_REQUIREMENTS[level] ?? Math.floor(50 * Math.pow(level, 2.5));
}

// Общий опыт, накопленный от 1 до level.
function getTotalXpForLevel(level) {
  let total = 0;
  for (let i = 2; i <= level; i++) {
    total += getXpForLevel(i);
  }
  return total;
}

// Враги ниже 30-го уровня дают опыт только до достижения 30-го уровня героя.
function getHuntXpAward(xp, monsterLevel) {
  if (monsterLevel >= BELLY_PROGRESSION_LEVEL) return xp;
  const p = state.player;
  if (p.level >= BELLY_PROGRESSION_LEVEL) return 0;
  if (getMaxPlayerLevel() < BELLY_PROGRESSION_LEVEL || xp <= getXpForLevel(p.level + 1) - p.xp) return xp;

  // Большая награда экспедиции может закрыть несколько уровней за раз.
  const remaining = getTotalXpForLevel(BELLY_PROGRESSION_LEVEL) - getTotalXpForLevel(p.level) - p.xp;
  return Math.max(0, Math.min(xp, remaining));
}

// ========================================================
//  ТИР ПРЕДМЕТА (для подгонки)
// ========================================================

const MAX_TIER_REFINE = {
  1: 5,
  2: 10,
  3: 15,
  4: 20,
  5: 25,
};

const DEFAULT_ITEM_TIER = 1;

function getMaxRefine(tier) {
  const t = tier || DEFAULT_ITEM_TIER;
  return MAX_TIER_REFINE[t] || (t * 5);
}

function getItemTier(item) {
  if (!item) return DEFAULT_ITEM_TIER;
  return item.tier || DEFAULT_ITEM_TIER;
}

// ==== v0.33: ТРЕБОВАНИЕ УРОВНЯ (оружие, щиты, доспехи, бижутерия) ====
// С какого уровня героя можно надеть вещь этого тира. Нет строки — без требования.
// Новый тир — новая строка (например, 5: 30).
const REQ_LEVEL_BY_TIER = { 3: 10, 4: 20 };
const REQ_LEVEL_TYPES = ['weapon', 'shield', 'helmet', 'armorTop', 'armorBottom', 'gloves', 'boots', 'necklace', 'earring', 'ring'];

function getItemReqLevel(item) {
  if (!item || !REQ_LEVEL_TYPES.includes(item.type)) return 0;
  return REQ_LEVEL_BY_TIER[getItemTier(item)] || 0;
}
function canWearByLevel(item) {
  return ((state.player && state.player.level) || 1) >= getItemReqLevel(item);
}

// ========================================================
//  ПОДГОНКА (REFINE)
// ========================================================

const REFINE_PRICE_BY_TIER = { 1: 150, 2: 500, 3: 1500, 4: 5000, 5: 10000 };

const REFINE_CHANCE_STEP = 5;
const REFINE_CHANCE_DROP = 10;
const REFINE_CHANCE_MIN = 20;
const REFINE_CHANCE_START = 100;

function getRefineChance(level) {
  const nextLevel = (level || 0) + 1;
  const steps = Math.floor((nextLevel - 1) / REFINE_CHANCE_STEP);
  let chance = nextLevel >= 21 && nextLevel <= 25
    ? 50
    : REFINE_CHANCE_START - steps * REFINE_CHANCE_DROP;
  if (chance < REFINE_CHANCE_MIN) chance = REFINE_CHANCE_MIN;
  if (typeof subclassRefineChanceBonus === 'function') chance = Math.min(100, chance + subclassRefineChanceBonus());   // v0.38: Твёрдая рука
  return chance;
}

function getRefinePrice(tier) {
  const t = tier || DEFAULT_ITEM_TIER;
  return REFINE_PRICE_BY_TIER[t] || 500;
}

function isMilestoneLevel(level) {
  return level > 0 && level % 5 === 0;
}

function isMedallionArmor(item) {
  return ['helmet','armorTop','armorBottom','gloves','boots'].includes(item?.type);
}

// Старая защита остаётся до обычного сброса. Новые вехи записываются один раз.
function hasOldArmorMilestones(item) {
  return isMedallionArmor(item) && item.refineLevel >= 5 && !item.armorMilestones?.length;
}

function activeArmorMilestones(item) {
  if (!isMedallionArmor(item)) return [];
  return (item.armorMilestones || []).slice(0, Math.floor((item.refineLevel || 0) / 5));
}

function armorQualityBonus(item) {
  return activeArmorMilestones(item).filter(m => m?.kind === 'quality').length * 2;
}

function getMilestoneBonus(item, milestoneIndex) {
  const idx = milestoneIndex || 1;
  const type = item.type;

  if (type === 'weapon') {
    const wCat = (typeof getWeaponCategory === 'function') ? getWeaponCategory(item.name) : null;
    if (wCat === 'staves') {
      return { key: 'mAtkFlat', value: idx, label: `+${idx} Маг. атака (веха ${idx})` };
    }
    return { key: 'pAtkFlat', value: idx, label: `+${idx} Атака (веха ${idx})` };
  }
  if (type === 'shield' || isMedallionArmor(item)) {
    return { key: 'pDefFlat', value: idx, label: `+${idx} Защита (веха ${idx})` };
  }
  if (type === 'ring' || type === 'earring' || type === 'necklace') {
    return getJewelrySkillMilestone(item, idx * 5) || getJewelryMilestoneBonus(item);
  }
  return { key: 'hpBonus', value: idx * 10, label: `+${idx * 10} HP (веха ${idx})` };
}

// ========================================================
//  v0.25: ВЕХИ БИЖУТЕРИИ — опыт и мастерство вместо маг. защиты
//  Каждая веха (+5 / +10 / +15) даёт одно и то же число:
//    ожерелье — опыт, кольцо — мастерство (владение оружием и стихиями),
//    серьга — опыт ИЛИ мастерство: тип выпадает на первой вехе
//    и дальше не меняется (item.msType = 'xp' | 'prof').
//  Ключи в refineBonuses: xpMsPercent / profMsPercent (подписываются «вехи»).
// ========================================================
const JEWELRY_MILESTONE_BY_TIER = {
  1: { necklace: 3, ring: 2, earringXp: 2, earringProf: 1 },
  2: { necklace: 5, ring: 3, earringXp: 3, earringProf: 2 },
  3: { necklace: 7, ring: 4, earringXp: 4, earringProf: 3 },
  4: { necklace: 9, ring: 5, earringXp: 5, earringProf: 4 },
  5: { necklace: 12, ring: 7, earringXp: 7, earringProf: 5 }
};

function getJewelryMilestoneValues(item) {
  const t = Math.min(5, Math.max(1, getItemTier(item)));
  return JEWELRY_MILESTONE_BY_TIER[t];
}

function getJewelryMilestoneBonus(item) {
  const v = getJewelryMilestoneValues(item);
  if (item.type === 'necklace') return { key: 'xpMsPercent', value: v.necklace, label: `+${v.necklace}% Опыт (веха)` };
  if (item.type === 'ring') return { key: 'profMsPercent', value: v.ring, label: `+${v.ring}% Мастерство (веха)` };
  if (!item.msType) item.msType = Math.random() < 0.5 ? 'xp' : 'prof';
  return item.msType === 'xp'
    ? { key: 'xpMsPercent', value: v.earringXp, label: `+${v.earringXp}% Опыт (веха)` }
    : { key: 'profMsPercent', value: v.earringProf, label: `+${v.earringProf}% Мастерство (веха)` };
}

// Старая бижутерия: вехи были маг. защитой (mDefFlat). Пересчитываем по новым правилам.
// Случайные бонусы подгонки не трогаем. Возвращает true, если предмет изменился.
function migrateJewelryMilestones(item) {
  if (!item || !item.refineBonuses || item.soloJewelryV === 1) return false;
  if (item.type !== 'ring' && item.type !== 'earring' && item.type !== 'necklace') return false;
  const rb = item.refineBonuses;
  item.soloJewelryV = 1;
  if (!rb.mDefFlat) {
    // Старые вехи остаются теми же бросками: пересчитываем только значение.
    const tier = Math.min(4, Math.max(1, getItemTier(item)));
    const old = [{necklace:2,ring:1,earringXp:1,earringProf:0.5},
      {necklace:3,ring:1.5,earringXp:2,earringProf:1},
      {necklace:5,ring:2,earringXp:3,earringProf:1},
      {necklace:7,ring:3,earringXp:4,earringProf:1.5}][tier-1];
    const v = getJewelryMilestoneValues(item);
    const key = item.type === 'ring' ? 'ring' : item.type === 'necklace' ? 'necklace' : (rb.xpMsPercent ? 'earringXp' : 'earringProf');
    const stat = key === 'ring' || key === 'earringProf' ? 'profMsPercent' : 'xpMsPercent';
    if (rb[stat]) rb[stat] = Math.round(rb[stat] / old[key] * v[key] * 100) / 100;
    return true;
  }
  delete rb.mDefFlat;
  const n = Math.floor((item.refineLevel || 0) / 5);
  for (let i = 1; i <= n; i++) {
    const b = getJewelryMilestoneBonus(item);
    rb[b.key] = Math.round(((rb[b.key] || 0) + b.value) * 10) / 10;
  }
  return true;
}

// ========================================================
//  v0.25: МИНИ-СЕТЫ БИЖУТЕРИИ — маг. защита за количество вещей
//  Считаются надетые кольца, серьги и ожерелье тира T и ВЫШЕ (малахит идёт и в тир 2).
//  Индекс — число вещей (2..5). Берётся лучший тир. Ступени не складываются.
// ========================================================
const JEWELRY_SLOTS = ['ring1', 'ring2', 'earring1', 'earring2', 'necklace'];
const JEWELRY_MINISET_MDEF = {
  1: [0, 0, 1, 2, 3, 4],
  2: [0, 0, 2, 3, 4, 6],
  3: [0, 0, 3, 4, 5, 7],
  4: [0, 0, 4, 5, 7, 9],   // v0.37
  5: [0, 0, 5, 7, 9, 11],
};

function countJewelryOfTier(equipment, tier) {
  return JEWELRY_SLOTS.filter(k => equipment[k] && getItemTier(equipment[k]) >= tier).length;
}

// Лучший мини-сет: { tier, count, bonus } или null.
function getJewelryMiniSet(equipment) {
  let best = null;
  Object.keys(JEWELRY_MINISET_MDEF).forEach(t => {
    const tier = Number(t);
    const count = countJewelryOfTier(equipment, tier);
    const bonus = JEWELRY_MINISET_MDEF[tier][count] || 0;
    if (bonus > 0 && (!best || bonus > best.bonus)) best = { tier, count, bonus };
  });
  return best;
}

function migrateJewelryList(list) {
  let changed = false;
  (list || []).forEach(it => { if (migrateJewelryMilestones(it)) changed = true; });
  return changed;
}

// v0.25: оружие из кузницы берёт базовые статы из текущего рецепта (после правок баланса
// старые вещи обновляются). Редкость и подгонка лежат отдельно и не трогаются.
const ITEM_BASE_STAT_KEYS = ['pAtk', 'pDef', 'mDef', 'mAtk', 'flatDamageReduce', 'blockChance', 'mpBonus', 'hpBonus', 'atbSpeedMod', 'critChance', 'mpRegenIn', 'evasionMod'];
// v0.27: и щиты тоже (блок по тиру).
function migrateWeaponBaseStats(item) {
  if (!item || (item.type !== 'weapon' && item.type !== 'shield') || typeof RECIPES === 'undefined') return false;
  const list = item.type === 'shield' ? RECIPES.shields : RECIPES.weapons;
  const recipe = (list || []).find(r => r.result && r.result.name === item.name);
  if (!recipe || !recipe.result.stats) return false;
  const fresh = {};
  ITEM_BASE_STAT_KEYS.forEach(k => { if (recipe.result.stats[k] !== undefined) fresh[k] = recipe.result.stats[k]; });
  if (JSON.stringify(fresh) === JSON.stringify(item.stats || {})) return false;
  item.stats = fresh;
  return true;
}
function migrateWeaponList(list) {
  let changed = false;
  (list || []).forEach(it => { if (migrateWeaponBaseStats(it)) changed = true; });
  return changed;
}

// ========================================================
//  v0.25: ПЛОСКИЕ БОНУСЫ ПОДГОНКИ РАСТУТ С ТИРОМ
//  HP/MP с уровнем растут, и «+10» на высоких тирах обесценивался.
//  Держим долю примерно постоянной: HP ~5% запаса, MP ~9% (мана растёт быстрее).
//  Новый тир — новая строка. Выше таблицы: HP +5, MP +20, реген +0.05 за тир.
// ========================================================
const REFINE_FLAT_BY_TIER = {
  1: { hp: 10, mp: 10, regen: 0.1 },
  2: { hp: 15, mp: 15, regen: 0.15 },
  3: { hp: 20, mp: 25, regen: 0.2 },
  4: { hp: 25, mp: 40, regen: 0.25 },
  5: { hp: 30, mp: 60, regen: 0.3 },
};
const REFINE_FLAT_VERSION = 2;   // item.refineFlatV — бонусы уже по таблице тиров

function getRefineFlatValues(tier) {
  const t = Math.max(1, tier || DEFAULT_ITEM_TIER);
  if (REFINE_FLAT_BY_TIER[t]) return REFINE_FLAT_BY_TIER[t];
  const tiers = Object.keys(REFINE_FLAT_BY_TIER).map(Number);
  const top = Math.max(...tiers);
  const last = REFINE_FLAT_BY_TIER[top];
  const n = t - top;
  return { hp: last.hp + 5 * n, mp: last.mp + 20 * n, regen: Math.round((last.regen + 0.05 * n) * 100) / 100 };
}

// Старые вещи: HP/MP/реген выпадали по 10 / 10 / 0.1 на любом тире.
// Число бросков = значение ÷ старый шаг → умножаем на значение своего тира. Возвращает true, если предмет изменился.
function migrateRefineFlatBonuses(item) {
  if (!item || !item.refineBonuses) return false;
  let soloChanged = false;
  if (item.soloRefineV !== 1) {
    const tier = Math.min(5, Math.max(1, getItemTier(item)));
    const r = item.refineBonuses;
    for (const [k,mul] of [['xpBonusPercent',tier],['profBonusPercent',tier],['goldBonusPercent',tier],['dropBonusPercent',0.5+0.5*tier]]) {
      if (r[k]) r[k] = Math.round(r[k] * mul * 100) / 100;
    }
    item.soloRefineV = 1;
    soloChanged = true;
  }
  if ((item.refineFlatV || 0) >= REFINE_FLAT_VERSION) return soloChanged;
  const rb = item.refineBonuses;
  const v = getRefineFlatValues(getItemTier(item));
  const rescale = (key, oldStep, newStep) => {
    if (!rb[key]) return false;
    const next = Math.round(Math.round(rb[key] / oldStep) * newStep * 100) / 100;
    if (next === rb[key]) return false;
    rb[key] = next;
    return true;
  };
  const changed = [
    rescale('hpBonus', 10, v.hp),
    rescale('mpBonus', 10, v.mp),
    rescale('hpRegenOutBonus', 0.1, v.regen),
    rescale('mpRegenOutBonus', 0.1, v.regen),
  ].some(Boolean);
  item.refineFlatV = REFINE_FLAT_VERSION;
  return changed || soloChanged;
}

function migrateRefineFlatList(list) {
  let changed = false;
  (list || []).forEach(it => { if (migrateRefineFlatBonuses(it)) changed = true; });
  return changed;
}

function getRefineBonusPool(item) {
  const v = getRefineFlatValues(getItemTier(item));
  const tier = Math.min(5, Math.max(1, getItemTier(item)));
  const drop = 0.5 + 0.5 * tier;
  const base = [
    { key: 'hpBonus',         value: v.hp,    label: `+${v.hp} HP` },
    { key: 'mpBonus',         value: v.mp,    label: `+${v.mp} MP` },
    { key: 'hpRegenOutBonus', value: v.regen, label: `+${v.regen} HP/сек` },
    { key: 'mpRegenOutBonus', value: v.regen, label: `+${v.regen} MP/сек` },
    { key: 'accuracyBonus',   value: 1,    label: '+1 Точность' },
    { key: 'evasionBonus',    value: 1,    label: '+1 Уворот' },
    { key: 'xpBonusPercent', value: tier, label: `+${tier}% Опыт` },
    { key: 'profBonusPercent', value: tier, label: `+${tier}% Владение` },
    { key: 'goldBonusPercent', value: tier, label: `+${tier}% Оболы` },
    { key: 'dropBonusPercent', value: drop, label: `+${drop}% Дроп` },
  ];

  const type = item.type;
  if (type === 'weapon' || type === 'ring' || type === 'earring' || type === 'necklace') {
    base.push({ key: 'critBonus', value: 0.5, label: '+0.5% Крит' });
  }
  if (type === 'shield') {
    base.push({ key: 'blockBonus', value: 1, label: '+1% Блок' });
  }

  return base;
}

// ==== v0.38: ВЫЧЁРКИВАНИЕ БОНУСОВ ПОДГОНКИ ====
// Игрок вычёркивает ненужные бонусы из пула (item.refineStrikes — список ключей).
// Доплата берётся ТОЛЬКО при удачном случайном броске (не на вехе, не при неудаче):
//   доплата = цена × ((всего ÷ осталось) × REFINE_STRIKE_MARKUP − 1)
// То есть вычёркивание всегда на 50% дороже, чем крутить вслепую, — одинаково для бедных и богатых.
// Открывается с вещей Т4 (уровень 20, Ильград).
const REFINE_STRIKE_MIN_TIER = 4;
const REFINE_STRIKE_MARKUP = 1.5;

function canStrikeRefine(item) {
  return !!item && getItemTier(item) >= REFINE_STRIKE_MIN_TIER;
}

// Вычеркнутые ключи, которые реально есть в пуле этой вещи (чужие ключи не считаются).
function getRefineStrikes(item) {
  if (!canStrikeRefine(item) || !Array.isArray(item.refineStrikes)) return [];
  const keys = getRefineBonusPool(item).map(b => b.key);
  return item.refineStrikes.filter(k => keys.includes(k));
}

// Пул для броска: без вычеркнутого. Хотя бы один бонус остаётся всегда.
function getRefineRollPool(item) {
  const pool = getRefineBonusPool(item);
  const strikes = getRefineStrikes(item);
  const left = pool.filter(b => !strikes.includes(b.key));
  return left.length ? left : pool;
}

// Множитель цены при удаче: 1, если ничего не вычеркнуто.
function getRefineStrikeMult(item) {
  const total = getRefineBonusPool(item).length;
  const left = getRefineRollPool(item).length;
  if (left >= total) return 1;
  return Math.round(total / left * REFINE_STRIKE_MARKUP * 100) / 100;
}

// Доплата за удачный бросок (0 — нет вычеркнутого). Кругло до 10 Оболов.
function getRefineStrikeExtra(item) {
  const m = getRefineStrikeMult(item);
  if (m <= 1) return 0;
  return Math.round(getRefinePrice(getItemTier(item)) * (m - 1) / 10) * 10;
}

// ========================================================
//  РЕДКОСТЬ ПРЕДМЕТОВ
// ========================================================

const RARITIES = {
  white:  { id: 'white',  name: 'Обычное',     color: '#c8c0b0', colorGlow: 'rgba(200,192,176,0.5)', points: 0, statPoints: 0, statPercent: 0,  chance: 65,  cssClass: 'rarity-white' },
  green:  { id: 'green',  name: 'Необычное',   color: '#80e080', colorGlow: 'rgba(128,224,128,0.6)', points: 1, statPoints: 1, statPercent: 5,  chance: 22,  cssClass: 'rarity-green' },
  blue:   { id: 'blue',   name: 'Редкое',      color: '#6a9ae0', colorGlow: 'rgba(106,154,224,0.7)', points: 2, statPoints: 2, statPercent: 10, chance: 9,   cssClass: 'rarity-blue' },
  purple: { id: 'purple', name: 'Эпическое',   color: '#c080ff', colorGlow: 'rgba(192,128,255,0.75)', points: 3, statPoints: 3, statPercent: 18, chance: 3,   cssClass: 'rarity-purple' },
  yellow: { id: 'yellow', name: 'Легендарное', color: '#ffd040', colorGlow: 'rgba(255,208,64,0.85)', points: 4, statPoints: 5, statPercent: 28, chance: 0.9, cssClass: 'rarity-yellow' },
  red:    { id: 'red',    name: 'Мифическое',  color: '#ff5050', colorGlow: 'rgba(255,80,80,0.9)',   points: 5, statPoints: 7, statPercent: 40, chance: 0.1, cssClass: 'rarity-red' },
};
// v0.26: points — ранг редкости (фильтры), statPoints — сколько очков статов даёт (1/2/3/5/7),
// statPercent — надбавка к базовым статам предмета (RARITY_SCALED_STATS), минимум +1 к каждому.
const RARITY_SCALED_STATS = ['pAtk', 'mAtk', 'pDef', 'mDef', 'hpBonus', 'mpBonus'];

// Надбавка редкости к одному базовому стату предмета (0 у белых и у статов вне списка).
function getRarityStatBonus(item, stat) {
  const r = item && RARITIES[item.rarity];
  const base = item && item.stats ? item.stats[stat] : 0;
  if (!r || !r.statPercent || !base || base <= 0 || !RARITY_SCALED_STATS.includes(stat)) return 0;
  return Math.max(1, Math.round(base * r.statPercent / 100));
}

const MAX_CRAFT_QUALITY = 15;

function getCraftQualityStat(item) {
  switch (item.type) {
    case 'weapon': return item.stats?.mAtk && !item.stats?.pAtk ? 'mAtk' : 'pAtk';
    case 'shield': return 'blockChance';
    case 'ring':
    case 'earring':
    case 'necklace': return 'mDef';
    case 'helmet':
    case 'armorTop':
    case 'armorBottom':
    case 'gloves':
    case 'boots': return 'pDef';
    default: return null;
  }
}

function getCraftQuality(item) {
  const quality = item?.craftQuality;
  return Number.isInteger(quality) && quality >= 0 && quality <= MAX_CRAFT_QUALITY
    ? quality : null;
}

// Качество и редкость считаются отдельно от одной базы рецепта.
function getItemStat(item, stat) {
  const base = item && item.stats ? item.stats[stat] || 0 : 0;
  const value = base + getRarityStatBonus(item, stat);
  const quality = (getCraftQuality(item) || 0) + (stat === 'pDef' ? armorQualityBonus(item) : 0);
  return quality && getCraftQualityStat(item) === stat
    ? Math.round((value + base * quality / 100) * 100) / 100
    : value;
}

// v0.32: «своя» группа статов — по КЛАССУ ГЕРОЯ, который выбил / выковал / перебросил вещь,
// а не по самой вещи (решение: воин получает в основном СИЛ/ЛОВ/ВЫН на любой вещи, маг — ИНТ/ДУХ/МДР).
// Без класса — все шесть статов поровну. item оставлен в подписи для совместимости вызовов.
function getRarityStatProfile(item) {
  const cls = state.player && state.player.classId;
  // v0.38: подкласс может задать свой профиль (Храмовник — все шесть статов поровну)
  const sc = state.player && state.player.subclass && typeof SUBCLASSES !== 'undefined' ? SUBCLASSES[state.player.subclass] : null;
  if (sc && sc.rarityProfile) return sc.rarityProfile;
  if (cls === 'mage') return 'magic';
  if (cls) return 'warrior';
  return 'neutral';
}

const RARITY_ORDER = ['white', 'green', 'blue', 'purple', 'yellow', 'red'];
const CRAFT_RARITY_OVERRIDES = { white: 22, green: 65 };
const RARITY_STAT_POOL = ['STR', 'DEX', 'CON', 'INT', 'WIT', 'MEN'];
const RARITY_STATS_WARRIOR = ['STR', 'DEX', 'CON'];
const RARITY_STATS_MAGIC   = ['INT', 'WIT', 'MEN'];
// Шанс, что очко уйдёт в статы другой группы. Бросается отдельно на каждое очко:
// воину 70% — СИЛ/ЛОВ/ВЫН, 30% — ИНТ/ДУХ/МДР; магу наоборот. (v0.29.2 было 25%, v0.32 — 30%.)
const RARITY_OFFCLASS_CHANCE = 30;

// ========================================================
//  МИКСТУРЫ — КОНСТАНТЫ ЭФФЕКТОВ
// ========================================================

const MIXTURE_EFFECTS = {
  atkMixture: {
    id: 'atkMixture',
    name: 'Микстура атаки',
    atkPercent: 30,
    chargeType: 'playerAttacks',
    charges: 100,
    icon: 'potionAtk',
    desc: '+30% урона на 100 атак.',
  },
  atkMixture2: {
    id: 'atkMixture2',
    name: 'Микстура Атаки II',
    atkPercent: 50,
    chargeType: 'playerAttacks',
    charges: 100,
    icon: 'potionAtk2',
    desc: '+50% урона на 100 атак.',
  },
  atkMixture3: {
    id: 'atkMixture3',
    name: 'Микстура атаки III',
    atkPercent: 65,
    chargeType: 'playerAttacks',
    charges: 100,
    icon: 'potionAtk3',
    desc: '+65% урона на 100 атак.',
  },
  luckMixture: {
    id: 'luckMixture',
    name: 'Микстура Удачи',
    luckPercent: 30,
    chargeType: 'battles',
    charges: 50,
    icon: 'potionLuck',
    desc: '+30% шанса дропа предметов (не Оболов) на 50 боёв. Складывается с титулами.',
  },
  defMixture: {
    id: 'defMixture',
    name: 'Микстура Крепости',
    defPercent: 30,
    chargeType: 'enemyAttacks',
    charges: 50,
    icon: 'potionDef',
    desc: '−30% физического урона от монстров на 50 их ударов. Магия и яд не режутся.',
  },
  wardMixture: {
    id: 'wardMixture',
    name: 'Микстура оберега',
    magicDefPercent: 30,
    chargeType: 'enemyMagicAttacks',
    charges: 50,
    icon: 'potionWard',
    desc: '−30% прямого магического урона от монстров на 50 попаданий.',
  },
  reposeMixture: {
    id: 'reposeMixture',
    name: 'Микстура упокоения',
    chargeType: 'undying',
    charges: 20,
    icon: 'potionRepose',
    desc: 'Отменяет срабатывание «Неупокоенного» после смертельного удара. 20 зарядов.',
  },
};

// ========================================================
//  ФОРМУЛЫ И ВСПОМОГАТЕЛЬНЫЕ ФУНКЦИИ
// ========================================================

function computeMpRegen(maxMp, inBattle) {
  const base = inBattle ? MP_REGEN_BASE_IN : MP_REGEN_BASE_OUT;
  const mult = 1 + Math.sqrt(maxMp / 100) * 0.3;
  return base * mult;
}

function computeMaxMp(MEN) {
  return Math.floor(30 + MEN * 2 + MEN * MEN * 0.15);
}

function addBuffTime(current, add) {
  return Math.min(MAX_BUFF_DURATION, current + add);
}

// Цена баффа таверны: фиксированная — 1000.
function getTavernBuffPrice() {
  return getScaledBuffPrice(TAVERN_BUFF_PRICE_BASE);
}

// --------------------------------------------------------
//  РЕДКОСТЬ: вспомогательные функции
// --------------------------------------------------------

function rollRarity(overrides) {
  const chanceFor = id => overrides?.[id] ?? RARITIES[id].chance;
  let total = 0;
  RARITY_ORDER.forEach(id => { total += chanceFor(id); });
  let roll = Math.random() * total;
  for (const id of RARITY_ORDER) {
    const chance = chanceFor(id);
    if (roll < chance) return id;
    roll -= chance;
  }
  return 'white';
}

function getItemStatProfile(item) {
  if (!item) return 'neutral';
  const stats = item.stats || {};

  const isMagic = (stats.mAtk > 0)
               || (stats.mpBonus > 0)
               || (item.setId === 'robe');

  const isWarrior = (stats.pAtk > 0)
                 || (stats.pDef > 0)
                 || (stats.flatDamageReduce > 0)
                 || (stats.blockChance > 0)
                 || (item.setId === 'gambeson');

  if (isMagic && !isWarrior) return 'magic';
  if (isWarrior && !isMagic) return 'warrior';
  return 'neutral';
}

function rollRarityStats(points, profile = 'neutral') {
  const bonus = {};
  if (!points || points <= 0) return bonus;

  // Каждое очко — свой бросок: с шансом RARITY_OFFCLASS_CHANCE уходит в чужую группу,
  // потом внутри группы — случайный из трёх статов.
  for (let i = 0; i < points; i++) {
    let group;
    const off = Math.random() * 100 < RARITY_OFFCLASS_CHANCE;
    if (profile === 'magic') group = off ? RARITY_STATS_WARRIOR : RARITY_STATS_MAGIC;
    else if (profile === 'warrior') group = off ? RARITY_STATS_MAGIC : RARITY_STATS_WARRIOR;
    else group = RARITY_STAT_POOL;

    const stat = group[Math.floor(Math.random() * group.length)];
    if (!bonus[stat]) bonus[stat] = 0;
    bonus[stat] += 1;
  }
  return bonus;
}

function formatRarityBonus(bonusStats) {
  if (!bonusStats) return '';
  const parts = [];
  Object.keys(bonusStats).forEach(stat => {
    if (bonusStats[stat] > 0) {
      parts.push(`+${bonusStats[stat]} ${stat}`);
    }
  });
  return parts.join(', ');
}

function getScaledBuffPrice(base) { const lv = state.player.level || 1; return Math.max(1, Math.round(base * (lv < 10 ? 0.15 : lv < 20 ? 0.5 : 1))); }
