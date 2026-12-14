// ========================================================
//  СИСТЕМЫ: БОЙ — СТАИ И ПОДКРЕПЛЕНИЯ (v0.29)
//
//  Охота всегда идёт стаей случайного размера (кнопки «Искать стаю» больше нет).
//
//  + Характер монстра (поле pack в monsters.js):
//    одиночка / обычный / стайный — от него зависят
//    размер стаи на старте, шанс подмоги и сколько живых сразу.
//  + Подкрепления: раз в ход стаи бросок шанса.
//    Удача → в ряду врагов появляется силуэт «?» (предупреждение),
//    на СЛЕДУЮЩИЙ ход стаи он становится монстром (1 или 2).
//    Живых одновременно — не больше maxAlive (5, у одиночек 3),
//    всего за бой — не больше PACK_MAX_TOTAL (10), в «своё время» суток — 15.
//  + v0.34.1: время суток (Поляна) — ночным ночь, дневным день: стая +1 на старте, до 15 за бой.
//  + Стайный бонус: чем больше стая в бою, тем больше дропа и Оболов
//    с каждого убитого (см. getPackRewardBonus).
//  + Бафы Гильдии магов «Тихий шаг» и «Провокатор» (GUILD_BUFFS.packMode).
//
//  Рисование силуэта и новых карточек — в battle-fx.js.
//  Подключать ПОСЛЕ battle-core.js, ДО battle-fx.js.
// ========================================================

const PACK_NATURES = {
  crew: {
    id: 'crew', name: 'Стайка', paws: 1,
    weights: [100, 0, 0, 0],
    reinforceMult: 0, maxAlive: 1,
    hint: 'Вся стайка сражается как один противник.',
  },
  solo: {
    id: 'solo', name: 'Одиночка', paws: 1,
    weights: [65, 30, 5, 0],            // шанс стаи из 1 / 2 / 3 / 4 мобов
    reinforceMult: 0.5, maxAlive: 3,
    hint: 'Одиночка: обычно один или вдвоём, подмогу зовёт редко',
  },
  normal: {
    id: 'normal', name: 'Обычный', paws: 2,
    weights: [40, 30, 20, 10],
    reinforceMult: 1, maxAlive: 5,
    hint: 'Обычный: от одного до четырёх, иногда зовёт подмогу',
  },
  pack: {
    id: 'pack', name: 'Стайный', paws: 3,
    weights: [20, 30, 30, 20],
    reinforceMult: 1.5, maxAlive: 5,
    hint: 'Стайный: ходят по 2–4 и часто зовут подмогу',
  },
};

// Шанс подмоги за ход стаи (%) по числу живых врагов: [—, 1, 2, 3, 4].
// При 5 живых (или maxAlive) — подмоги нет.
// v0.29 (по симулятору): было 8/6/4/2 — на высоких уровнях бой 6–10 сек, подмога почти не успевала.
const PACK_REINFORCE_CHANCE = [0, 15, 12, 8, 4];
const PACK_REINFORCE_TWO = 25;       // % что придут сразу двое
const PACK_MAX_TOTAL = 10;           // всего мобов за бой, вместе с подмогой

// Стайный бонус: за каждого сородича в бою сверх первого (вместе с подмогой).
// Достаётся КАЖДОМУ убитому в этом бою, в т.ч. последнему.
// v0.29 (по симулятору): раньше считали только живых соседей в момент убийства —
// последний моб всегда шёл без бонуса, в среднем выходило +2–5%.
const PACK_DROP_PER_MOB = 8, PACK_DROP_MAX = 32;   // % к шансу предметов
const PACK_GOLD_PER_MOB = 5, PACK_GOLD_MAX = 20;   // % к Оболам

// v0.34.1: «своё время» монстра Поляны — ночным ночь, дневным день (утро и вечер — ничьи).
// В своё время стая на старте +1 (живых по-прежнему не больше maxAlive), а за бой — до 15.
// Копи не трогаем: под землёй времени суток нет.
const PACK_PRIME_START_BONUS = 1;
const PACK_PRIME_MAX_TOTAL = 15;

// Сейчас «своё время» у этого монстра? Только Поляна, только настоящее время мира (не просмотр из настроек).
function isPackPrimeTime(template) {
  if (!template || typeof worldTime !== 'function') return false;
  if (!MONSTERS.some(mm => mm.id === template.id)) return false;
  const phase = worldTime(true).phase.id;
  return template.night ? phase === 'night' : phase === 'day';
}

// Сколько мобов может быть за бой (вместе с подмогой). Своё время запоминается в начале боя.
function getPackMaxTotal() {
  const base = state.battle.packPrime ? PACK_PRIME_MAX_TOTAL : PACK_MAX_TOTAL;
  return base + (getPackBuffMode() === 'quiet' ? 0 : equippedCardCount('melkari'));
}

// Бафы Гильдии магов.
const PACK_BUFF_MODS = {
  quiet:   { reinforceMult: 0.2, startRoll: 'min' },   // Тихий шаг: бросаем 2 раза, берём меньшее
  provoke: { reinforceMult: 3,   startRoll: 'max' },   // Провокатор: берём большее
};

// --------------------------------------------------------
//  ПОМОЩНИКИ
// --------------------------------------------------------
function getPackNature(template) {
  return PACK_NATURES[(template && template.pack) || 'normal'] || PACK_NATURES.normal;
}

// Активный «стайный» баф игрока: 'quiet' / 'provoke' / null.
function getPackBuffMode() {
  const gb = state.player.guildBuffs || {};
  for (const id of Object.keys(gb)) {
    const def = GUILD_BUFFS[id];
    if (def && def.packMode && gb[id] && gb[id].timer > 0) return def.packMode;
  }
  return null;
}

function rollPackWeights(weights) {
  const total = weights.reduce((a, b) => a + b, 0);
  let r = Math.random() * total;
  for (let i = 0; i < weights.length; i++) {
    r -= weights[i];
    if (r < 0) return i + 1;
  }
  return 1;
}

// Размер стаи на старте боя.
function rollPackSize(template) {
  const nature = getPackNature(template);
  const mod = PACK_BUFF_MODS[getPackBuffMode()];
  let n = rollPackWeights(nature.weights);
  if (mod) {
    const n2 = rollPackWeights(nature.weights);
    n = mod.startRoll === 'min' ? Math.min(n, n2) : Math.max(n, n2);
  }
  if (isPackPrimeTime(template)) n += PACK_PRIME_START_BONUS;   // v0.34.1: своё время суток
  if (mod !== PACK_BUFF_MODS.quiet) {
    const wolves = equippedCardCount('wolf');
    for (let i = 0; i < wolves && n < nature.maxAlive; i++) {
      if (Math.random() < 0.1) n++;
    }
  }
  return Math.min(n, nature.maxAlive);
}

function getPackTemplate() {
  const t = state.battle.packTemplate;
  return t ? ALL_HUNT_MONSTERS.find(mm => mm.id === t.id) : null;
}

function getPackMonsters() {
  return state.battle.monsters.filter(m => !m.summoned);
}

// Шанс подмоги прямо сейчас (%), 0 — не придёт.
function getPackReinforceChance() {
  const template = getPackTemplate();
  if (!template) return 0;
  const nature = getPackNature(template);
  const pack = getPackMonsters();
  const alive = pack.filter(m => m.hp > 0).length;
  if (alive <= 0 || alive >= nature.maxAlive) return 0;
  if (pack.length >= getPackMaxTotal()) return 0;
  const mod = PACK_BUFF_MODS[getPackBuffMode()];
  const base = PACK_REINFORCE_CHANCE[alive] || 0;
  const extra = mod === PACK_BUFF_MODS.quiet ? 0 : 5 * equippedCardCount('wolf');
  return Math.min(100, base * nature.reinforceMult * (mod ? mod.reinforceMult : 1) + extra);
}

// --------------------------------------------------------
//  НАЧАЛО БОЯ (из startBattle)
// --------------------------------------------------------
function packOnBattleStart(template, variantId) {
  state.battle.packTemplate = { id: template.id, variantId };
  state.battle.packIncoming = 0;     // сколько мобов «шуршит в кустах» (силуэт на арене)
  state.battle.packPrime = isPackPrimeTime(template);   // v0.34.1: своё время суток — до 15 за бой
}

// --------------------------------------------------------
//  ХОД СТАИ (из battle-loop.js, по «часам стаи»)
//  1) если подмога уже на подходе — она выходит;
//  2) иначе бросаем шанс новой подмоги.
// --------------------------------------------------------
function packClockTick() {
  const b = state.battle;
  if (!b.active || !b.packTemplate) return;

  if (b.packIncoming > 0) {
    const n = b.packIncoming;
    b.packIncoming = 0;
    packSpawnReinforcements(n);
    return;
  }

  const chance = getPackReinforceChance();
  if (chance <= 0 || Math.random() * 100 >= chance) return;

  b.packIncoming = Math.random() * 100 < PACK_REINFORCE_TWO ? 2 : 1;
  const loc = state.player.currentLocation;
  const where = loc === 'mine' ? 'Из темноты штолен' : loc === 'outskirts' ? 'Из тумана' : 'Из кустов';
  const what = b.packIncoming > 1 ? 'доносится топот — их несколько' : 'доносится рык';
  logCombat(`🌿 ${where} ${what}…`, 'log-entry separator');
}

function packSpawnReinforcements(n) {
  const b = state.battle;
  const template = getPackTemplate();
  if (!template) return;
  const nature = getPackNature(template);
  const pack = getPackMonsters();
  const alive = pack.filter(m => m.hp > 0).length;
  const room = Math.min(nature.maxAlive - alive, getPackMaxTotal() - pack.length);
  n = Math.min(n, room);
  if (n <= 0) {
    logCombat('🌿 Шорох стих — подмога не пришла.', 'log-entry separator');
    return;
  }

  const added = [];
  for (let i = 0; i < n; i++) {
    const m = buildMonsterInstance(template, b.packTemplate.variantId || 'normal');
    m.index = b.monsters.length;   // индексы не повторяются — дебаффы мобов хранятся по index
    m.templateId = template.id;
    m.atb = 0;                     // только пришёл — сразу не бьёт
    m.reinforcement = true;
    if (typeof soulsTryMonster === 'function') soulsTryMonster(m);   // v0.33: у подмоги тоже бывает душа
    b.monsters.push(m);
    added.push(m);
  }

  const name = added[0].name;
  logCombat(`🐾 Подмога: ${name}${n > 1 ? ' ×' + n : ''} вступает в бой! (стая ×${pack.length + added.length})`, 'log-entry kill');
  if (typeof soulsFlushLog === 'function') soulsFlushLog();
  packUpdateTitle();
}

function packSummonMonsters(caster, skill) {
  const b = state.battle;
  const template = OUTSKIRTS_MONSTERS.find(m => m.id === skill.summonId);
  caster.kitSummonUsed = true;
  const summoned = [];
  for (let i = 0; i < skill.summon; i++) {
    const monster = buildMonsterInstance(template, caster.variantId);
    monster.index = b.monsters.length + i;
    monster.templateId = template.id;
    monster.atb = 0;
    monster.reinforcement = true;
    monster.summoned = true;
    monster.frontline = !!skill.summonFrontline;
    summoned.push(monster);
  }
  if (skill.summonFrontline) {
    b.monsters.splice(b.monsters.indexOf(caster), 0, ...summoned);
    switchMonsterUI(getCurrentMonster());
  } else {
    b.monsters.push(...summoned);
  }
  spawnFloatDamage('fighter-monster', 0, 'block', { mon: caster, text: skill.name.toUpperCase() });
  const units = skill.summonFrontline ? 'двух Плакальщиц' : 'двух скелетов-ополченцев';
  logCombat(`${skill.icon} ${caster.name} применяет «${skill.name}» и призывает ${units}.`, 'log-entry monster');
  updateBattleUI();
}

// Заголовок окна боя: «Герой vs Волк ×4».
function packUpdateTitle() {
  const el = document.getElementById('battle-title-text');
  const pack = getPackMonsters();
  const first = pack[0];
  if (!el || !first) return;
  const n = pack.length;
  el.textContent = `${state.player.name} vs ${first.name}${n > 1 ? ' ×' + n : ''}`;
}

// --------------------------------------------------------
//  СТАЙНЫЙ БОНУС К НАГРАДЕ (из onMonsterDeath)
//  Считается по размеру стаи в этом бою (сколько всего было, с подмогой).
// --------------------------------------------------------
function getPackRewardBonus() {
  const size = getPackMonsters().length;
  const extra = Math.max(0, size - 1);
  return {
    size,
    drop: Math.min(PACK_DROP_MAX, extra * PACK_DROP_PER_MOB),
    gold: Math.min(PACK_GOLD_MAX, extra * PACK_GOLD_PER_MOB),
  };
}

// --------------------------------------------------------
//  ЗНАЧОК СТАЙНОСТИ НА КАРТОЧКЕ МОНСТРА (1–3 следа лап)
// --------------------------------------------------------
function packPawSvg() {
  return `<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="16" rx="4.6" ry="4" /><circle cx="6" cy="10.5" r="2" /><circle cx="10" cy="7" r="2" /><circle cx="14" cy="7" r="2" /><circle cx="18" cy="10.5" r="2" /></svg>`;
}

function packBadgeHtml(template) {
  const nature = getPackNature(template);
  const paws = Array.from({ length: nature.paws }, packPawSvg).join('');
  return `<div class="monster-pack monster-pack-${nature.id}" title="${nature.hint}">${paws}</div>`;
}
