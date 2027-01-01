// ========================================================
//  СИСТЕМЫ: БОЙ — ОРУЖИЕ И НАВЫКИ МОНСТРОВ (v0.36, нежить Окраин)
//  У твари в шаблоне (monsters.js): weapon — как у какого оружия героя её фишки,
//  skill — навык из MONSTER_SKILLS. Обычные твари этих полей не имеют и не меняются.
//
//  Оружие — шансы из той же таблицы, что у героев (WEAPON_CATEGORY_TRAITS):
//    swords  — кровотечение + парирует обычные физические удары героя (навыки не парирует)
//    axes    — зарубка на герое (до 5, +5% входящего урона за каждую) + второй цель
//    daggers — криты + добивание, когда у героя мало HP
//    spears  — стихия + пробой второй цели
//    maces   — оглушение
//  Подтипы (Древний, Кровавый) поднимают шансы через traitChanceMult.
//
//  Вторые цели пока не с кем бить: state.battle.allies появится вместе с призывами героя
//  (объекты с полем hp). monsterKitHitAllies уже бьёт по этому списку.
// ========================================================

// every — на какой ход твари применяется (счётчик у каждой свой, старт случайный — стая не бьёт разом).
// mult — множитель удара (ниже, чем у героев: твари ходят стаями).
const MONSTER_SKILLS = {
  knightSummon: { name: 'Призыв скелетов', icon: '☠', summon: 2, summonId: 'undeadMilitia', summonAtHp: 0.6 },
  lichSummon: { name: 'Призыв Плакальщиц', icon: '☠', summon: 2, summonId: 'weeper', summonFrontline: true, repeatFrom: 3 },
  lichWeakness: { name: 'Проклятие слабости', icon: '☾', weakPct: 20, weakTurns: 2 },
  lichBonds: { name: 'Узы смерти', icon: '⛓', bondTurns: 3, attackPct: 15, defensePct: 10 },
  knightChallenge: { name: 'Круговой вызов', icon: '⚔', area: true, attackType: 'physical', mult: 0.9, every: 4, challengePct: 15, challengeTurns: 3 },
  knightWave: { name: 'Волна смерти', icon: '✦', area: true, attackType: 'magic', mult: 1.2, every: 4, noWeapon: true },
  weaverBackstab: { name: 'Удар в спину', icon: '🗡', mult: 2, backAtb: 0.5, backMult: 1.5 },
  weaverFlurry:   { name: 'Шквал', icon: '⚔', hits: 3, mult: 0.6 },
  weaverBreath:   { name: 'Дыхание природы', icon: '🌿', healAtHp: 0.35, healPct: 0.1 },
  crewRaid: {
    name: 'Налёт артели', every: 1, mult: 0.36, // 5 × 0,36 = прежний бюджет Двойного удара.
    weapons: ['axes', 'spears', 'swords', 'maces', 'daggers'],
  },
  trip:         { name: 'Подсечка', icon: '🦶', every: 3, mult: 1, slowMult: 0.7, slowTurns: 2 },
  doubleStrike: { name: 'Двойной удар',     icon: '⚔', every: 4, hits: 2, mult: 0.9 },
  orcRage:      { name: 'Ярость',           icon: '🌑', every: 5, mult: 1.5, recoilPercent: 4, minHpPercent: 50 },
  lifeDrain:    { name: 'Похищение жизни',  icon: '🩸', every: 4, mult: 1.1, drain: true },
  discharge:    { name: 'Разряд',           icon: '⚡', every: 4, mult: 1.3, atbCut: 0.25 },
  whirlwind:    { name: 'Круговой удар',    icon: '🌀', every: 4, mult: 1.4, sweep: true },
};

// Короткая подпись оружия на карточке (само оружие не называем — «завуалированное»).
const MONSTER_WEAPON_LABELS = {
  swords:  'Парирует',
  axes:    'Зарубка',
  daggers: 'Добивает',
  spears:  'Стихия',
  maces:   'Оглушает',
};

// ---- ТЕГИ (данные — MONSTER_TAGS, monsters.js) ----
// Вид урона героя: 'physical' + режущий/колющий/дробящий, 'magic' + стихия.
const MONSTER_TAG_WEAPON_KIND = { swords: 'slash', axes: 'slash', daggers: 'pierce', spears: 'pierce', bows: 'pierce', crossbows: 'pierce', maces: 'blunt', staves: 'blunt' };
const MONSTER_TAG_LIMITS = [-40, 50];
function heroPhysKinds(cat) {
  const kinds = ['physical', MONSTER_TAG_WEAPON_KIND[cat] || 'blunt'];
  if (cat === 'bows' || cat === 'crossbows') kinds.push('ranged');
  return kinds;
}

function monsterHasTagFlag(m, flag) {
  return !!(m && m.tags && m.tags.some(t => MONSTER_TAGS[t] && MONSTER_TAGS[t][flag]));
}

// Сообщаем о стойкости/уязвимости один раз за бой на каждый вид урона (иначе лог зарастёт).
const __tagSeen = new WeakMap();
function monsterTagAnnounce(m, kinds, pct) {
  const key = state.battle.monsters;
  if (!key) return;
  let seen = __tagSeen.get(key);
  if (!seen) __tagSeen.set(key, seen = new Set());
  const id = m.id + '|' + kinds.join('+');
  if (seen.has(id)) return;
  seen.add(id);
  logCombat(pct > 0 ? `🎯 ${m.name}: уязвимость, +${pct}% урона.` : `🛡 ${m.name}: стойкость, ${pct}% урона.`, 'log-entry');
}

// Урон героя с учётом тегов твари. kinds — виды урона этого удара.
function monsterTagDmg(m, dmg, kinds, sourceAlly, matHit) {
  const weakness = getDebuff('player', 'lichWeakness');
  if (weakness && (!sourceAlly || weakness.allyIds.includes(sourceAlly.uid))) {
    dmg = Math.max(1, Math.floor(dmg * (100 - weakness.cutPct) / 100));
  }
  const bond = m && monsterKitActiveBond(m);
  if (bond) dmg = Math.max(1, Math.floor(dmg * (100 - bond.defensePct) / 100));
  // v0.38: подкласс — Вызов, Метка, Серебряный наконечник, Обет (урон героя по твари)
  if (m && typeof subclassHeroDmgMult === 'function') {
    const cm = subclassHeroDmgMult(m);
    if (cm > 1) dmg = Math.max(1, Math.floor(dmg * cm));
  }
  if (!m || !m.tags) return dmg;
  const list = kinds.filter(Boolean);
  let pct = 0;
  m.tags.forEach(t => {
    const mods = MONSTER_TAGS[t] && MONSTER_TAGS[t].mods;
    if (mods) list.forEach(k => { pct += mods[k] || 0; });
  });
  pct += monsterTagConditionalPct(m, list);
  if (pct) {
    pct = Math.max(MONSTER_TAG_LIMITS[0], Math.min(MONSTER_TAG_LIMITS[1], pct));
    monsterTagAnnounce(m, list, pct);
    dmg = Math.max(1, Math.floor(dmg * (1 + pct / 100)));
  }
  if (list.includes('fire') && monsterHasTagFlag(m, 'roots')) m.rootBlock = 3;   // огонь гасит лечение Корней
  let final = monsterManaAbsorb(m, dmg);   // весь урон героя проходит здесь — и щит маны тоже
  if (m.part) final = matDamage(m, final, m.part === 'queen' ? matDamageKind(list, sourceAlly) : null, matHit);
  if (m.undying && final >= m.hp) {          // Неупокоенный: первый смертельный удар
    m.undying = false;
    // v0.37: не всегда, а с шансом (один бросок на тварь — на её первый смертельный удар)
    if (Math.random() * 100 < (MONSTER_TAGS.undying.undyingChance || 100)) {
      if (getActiveMixtureData()?.chargeType === 'undying') {
        tickMixtureCharge();
        logCombat(`⚗ Микстура упокоения отменяет «Неупокоенного» у ${m.name}.`, 'log-entry potion');
      } else {
        spawnFloatDamage('fighter-monster', 0, 'block', { mon: m, text: 'НЕ УПОКОЕН' });
        logCombat(`💀 ${m.name} не падает!`, 'log-entry monster');
        return Math.max(0, m.hp - 1);
      }
    }
  }
  if (typeof subclassOnHeroDamage === 'function') subclassOnHeroDamage(m, final);   // v0.38: На краю (вампиризм), Приговор
  return final;
}

// Поправки к урону героя, которые зависят от положения в бою.
function monsterTagConditionalPct(m, kinds) {
  let pct = 0;
  const part = m.maxHp > 0 ? m.hp / m.maxHp : 1;
  if (part > 0.5 && monsterHasTagFlag(m, 'thick')) pct -= 15;
  if (part < 0.3 && monsterHasTagFlag(m, 'savage')) pct += 15;
  if (part < 0.3 && state.player.executeBonus) pct += state.player.executeBonus;   // v0.37: сет Палача +10
  if (kinds.includes('physical') && monsterHasTagFlag(m, 'formation')) pct += getAliveMonstersCount() >= 2 ? -15 : 15;
  return pct;
}

// ---- ДВУСТОРОННИЕ ТЕГИ: сила удара твари (из monsterStrike, до защиты героя) ----
function monsterTagRaw(m, raw) {
  let mult = 1;
  if (monsterHasTagFlag(m, 'packBonus')) {
    const kin = state.battle.monsters.filter(x => x !== m && x.hp > 0 && x.id === m.id).length;
    mult *= kin > 0 ? 1 + Math.min(24, kin * 6) / 100 : 0.8;
  }
  if (monsterHasTagFlag(m, 'savage') && m.maxHp > 0 && m.hp / m.maxHp < 0.3) mult *= 1.35;
  if (m.grudgeBonus) mult *= 1 + m.grudgeBonus / 100;
  if (monsterHasTagFlag(m, 'siege')) {
    m.siegeHits = (m.siegeHits || 0) + 1;
    if (m.siegeHits % 3 === 0) {
      mult *= 2;
      logCombat(`🔨 ${m.name} бьёт со всей силы!`, 'log-entry monster');
    } else mult *= 0.85;
  }
  return mult === 1 ? raw : Math.max(1, Math.floor(raw * mult));
}

const MONSTER_FLEE_BELOW = 0.2, MONSTER_FLEE_CHANCE = 25, MONSTER_THIEF_CHANCE = 15, MONSTER_WAIL_MP_PERCENT = 3;

// Начало хода твари. true — твари больше нет (сбежала).
function monsterTagsOnTurn(m) {
  const p = state.player;
  if (monsterHasTagFlag(m, 'coward') && m.maxHp > 0 && m.hp / m.maxHp < MONSTER_FLEE_BELOW && Math.random() * 100 < MONSTER_FLEE_CHANCE) {
    m.fled = true;
    m.xpReward = 0;
    m.goldChance = 0;
    m.drops = [];
    m.soul = null;
    spawnFloatDamage('fighter-monster', 0, 'block', { mon: m, text: 'СБЕЖАЛ' });
    logCombat(`🏃 ${m.name} сбегает!${m.stolen ? ` Вместе с ${m.stolen} Оболами.` : ''}`, 'log-entry loss');
    onMonsterDeath(m);
    return true;
  }
  if (monsterHasTagFlag(m, 'wail') && p.maxMp > 0 && p.mp > 0) {
    const lost = Math.min(p.mp, Math.ceil(p.maxMp * MONSTER_WAIL_MP_PERCENT / 100));
    p.mp -= lost;
    logCombat(`😱 Плач: −${lost} маны.`, 'log-entry magic');
  }
  return false;
}

// Попавший удар.
function monsterTagOnHit(m) {
  const p = state.player;
  if (!monsterHasTagFlag(m, 'thief') || p.gold <= 0 || Math.random() * 100 >= MONSTER_THIEF_CHANCE) return;
  const n = Math.min(p.gold, m.level * 6);
  p.gold -= n;
  if (typeof bsessRecordGoldLoss === 'function') bsessRecordGoldLoss(n);
  m.stolen = (m.stolen || 0) + n;
  logCombat(`🫳 ${m.name} стащил ${n} Оболов!`, 'log-entry loss');
  updateTopStatus();
}

// Смерть твари (из onMonsterDeath, сбежавшая тоже приходит сюда).
function monsterTagsOnDeath(dead) {
  const p = state.player;
  if (dead.stolen && !dead.fled) {
    const back = dead.stolen * 2;
    p.gold += back;
    logLoot(`🪙 +${back} Оболов`, 'log-gold', 'вернул украденное вдвое');
  }
  if (dead.fled) return;
  state.battle.monsters.filter(m => m !== dead && m.hp > 0).forEach(m => {
    if (monsterHasTagFlag(m, 'scavenge')) {
      const heal = Math.min(m.maxHp - m.hp, Math.floor(m.maxHp * 0.1));
      if (heal > 0) { m.hp += heal; spawnFloatDamage('fighter-monster', heal, 'heal', { mon: m }); }
    }
    if (monsterHasTagFlag(m, 'grudge') && m.id === dead.id) m.grudgeBonus = Math.min(30, (m.grudgeBonus || 0) + 10);
  });
}

// «Часы стаи»: лечение Корней.
function monsterTagsClock() {
  state.battle.monsters.forEach(m => {
    if (m.hp <= 0 || !monsterHasTagFlag(m, 'roots')) return;
    if (m.rootBlock > 0) { m.rootBlock--; return; }
    const heal = Math.min(m.maxHp - m.hp, Math.max(1, Math.floor(m.maxHp * 0.02)));
    if (heal > 0) { m.hp += heal; spawnFloatDamage('fighter-monster', heal, 'heal', { mon: m }); }
  });
}

// ---- МАНА МАГИЧЕСКИХ ТВАРЕЙ (поля mp, mpCost в шаблоне; подтипы и души умножают запас) ----
// Заклинание тратит ману, щит забирает половину урона на ману. На нуле — щит лопнул,
// удары слабее и физические, навыков и стихии нет. Сюда же встанут молчание и похищение маны.
const MONSTER_MANA_SHIELD_PERCENT = 50;
const MONSTER_DRY_ATK_MULT = 0.7;

function monsterManaAbsorb(m, dmg) {
  if (!m.maxMp || m.mp <= 0 || dmg <= 0) return dmg;
  const mp = Math.min(Math.ceil(m.mp), Math.round(dmg * MONSTER_MANA_SHIELD_PERCENT / 100 * (typeof subclassManaShieldMult === 'function' ? subclassManaShieldMult() : 1)));
  if (mp <= 0) return dmg;
  m.mp = Math.max(0, m.mp - mp);
  if (m.mp <= 0) monsterManaBroke(m);
  return Math.max(1, dmg - mp);
}

function monsterManaBroke(m) {
  spawnFloatDamage('fighter-monster', 0, 'block', { mon: m, text: 'ЩИТ ЛОПНУЛ' });
  logCombat(`💥 ${m.name}: мана иссякла, щит лопнул. Теперь бьёт слабее и без магии.`, 'log-entry player-skill');
}

// В начале хода твари. mpDry — ход начат без маны: заклинания нет.
function monsterManaTurn(m) {
  if (!m.maxMp) return;
  m.mpDry = m.mp <= 0;
  if (m.mpDry) return;
  m.mp = Math.max(0, m.mp - m.mpCost);
  if (m.mp <= 0) monsterManaBroke(m);
}

// Бесплотная тварь: чистый шанс увернуться, точность героя не влияет.
function monsterTrueDodge(m) {
  if (!m || !m.tags) return false;
  const tag = m.tags.map(t => MONSTER_TAGS[t]).find(t => t && t.trueDodge);
  return !!tag && Math.random() * 100 < tag.trueDodge;
}

// Лечение ранит мёртвых: при здоровье от HEAL_STRIKE_MIN_HP% навык лечения бьёт цель с тегом healHurts.
// Перезарядка общая: ударил — нечем лечиться ближайшие ходы.
// Только маг: у воина маг. атака мала, удар лечением слабее обычного (по симулятору опыт падал на 15%).
const HEAL_STRIKE_MIN_HP = 70;
function healStrikeApplies(m) {
  const p = state.player;
  return isMage() && !!m && m.hp > 0 && p.maxHp > 0 && (p.hp / p.maxHp) * 100 >= HEAL_STRIKE_MIN_HP && (monsterHasTagFlag(m, 'healHurts') || (typeof subclassHealHurtsAny === 'function' && subclassHealHurtsAny()));   // v0.38: Звездочёт ранит любую тварь
}

// Шипы: ближний удар героя возвращается уроном «уровень твари − поглощение героя». Убить героя не могут.
function monsterThorns(m, cat) {
  if (!m || m.hp <= 0 || !monsterHasTagFlag(m, 'thorns') || isMage() || cat === 'bows' || cat === 'crossbows') return 0;
  const p = state.player;
  const dmg = Math.min(Math.max(0, m.level - Math.floor(p.flatDamageReduce || 0)), p.hp - 1);
  if (dmg <= 0) return 0;
  p.hp -= dmg;
  spawnFloatDamage('fighter-player', dmg, 'dmg');
  return dmg;
}

// Мини-значки тегов поверх портрета; подсказка — при наведении, полный список — в Энциклопедии.
function monsterTagsHtml(monster) {
  if (!monster.tags || !monster.tags.length) return '';
  const icons = monster.tags.map(id => {
    const t = MONSTER_TAGS[id];
    return t ? `<span class="monster-tag tag-${id}" title="${t.name}${t.desc ? ': ' + t.desc : ''}"><img src="${t.icon}" alt="${t.name}"></span>` : '';
  }).join('');
  return `<div class="monster-tags">${icons}</div>`;
}

// Фишки оружия, которые идут через обычные traits монстра (battle-monster-attack.js).
function monsterWeaponTraits(cat) {
  const t = WEAPON_CATEGORY_TRAITS[cat];
  if (!t) return null;
  if (cat === 'swords')  return { bleedChance: MONSTER_WEAPON_TRAIT_CHANCES.bleedChance, bleedTurns: 3, bleedDamageDivisor: 6 };
  if (cat === 'maces')   return { stunChance: t.stunChance, stunTurns: 1 };
  if (cat === 'spears')  return { elementChance: MONSTER_WEAPON_TRAIT_CHANCES.elementChance, elementBonusPercent: 30 };
  if (cat === 'daggers') return { critChance: 10 + t.critBonus, critMult: 2.2 };   // как кинжал героя: база 10% + бонус
  return null;
}

// Этот список расширяется только вручную: новые локации не дают новых обликов автоматически.
const SHAPESHIFTER_LOCATIONS = ['field', 'mine', 'outskirts', 'belly'];

function rememberMonsterEncounter(id) {
  (state.player.encounteredMonsters ||= {})[id] = true;
}

function shapeshifterHeroForm(p) {
  const name = p.name;
  const art = vipHeroPortrait(p);
  const attackType = p.classId === 'mage' ? 'magic' : 'physical';
  const weapon = getWeaponCategory(p.equipment.weapon?.name);
  const mods = SUBCLASSES[p.subclass]?.mods;
  let skillId = null;
  for (const id of p.skillSlots || []) {
    const skill = SKILLS[id];
    if (skill?.type !== 'active' || skill.semiPassive || !p.learnedSkills[id] || !isSkillAvailableForPlayer(skill, p)) continue;
    const skillName = mods?.[id]?.name || skill.name;
    skillId = Object.keys(MONSTER_SKILLS).find(key => MONSTER_SKILLS[key].name === skillName);
    if (skillId) break;
  }
  if (!skillId) return { name, art, attackType, weapon };
  return MONSTER_SKILLS[skillId].healPct
    ? { name, art, attackType, weapon, skill: skillId }
    : { name, art, attackType, weapon, skillRotation: [null, null, null, skillId] };
}

function shapeshifterTransform(m) {
  if (m.id !== 'shapeshifter' || m.form) return false;
  const p = state.player;
  const forms = SHAPESHIFTER_LOCATIONS.flatMap(getMonstersByLocation).filter(template =>
    template.id !== m.id && (p.encounteredMonsters?.[template.id] ||
      Object.keys(MONSTER_VARIANTS).some(variant => getMonsterKills(template.id, variant) > 0))
  );
  // Дополнительная позиция в списке — сам герой. Если встреч ещё не было, копируется он.
  const source = forms[Math.floor(Math.random() * (forms.length + 1))] || shapeshifterHeroForm(p);
  m.form = { name: source.name, art: source.art };
  m.attackType = source.attackType;
  m.weapon = source.weapon || null;
  m.skill = source.skill || null;
  m.basicSkill = source.basicSkill || null;
  m.skillRotation = source.skillRotation || null;
  m.traits = { ...source.traits, ...(monsterWeaponTraits(m.weapon) || {}) };
  m.poison = !!source.poison || !!monsterTagStats(source).poison;
  logCombat(`◈ ${m.name} принимает облик: ${m.form.name}.`, 'log-entry monster');
  if (state.battle.monster === m) switchMonsterUI(m);
  updateBattleUI();
  return true;
}

function monsterKitLineHtml(monster) {
  const parts = [];
  if (monster.weapon && MONSTER_WEAPON_LABELS[monster.weapon]) parts.push(MONSTER_WEAPON_LABELS[monster.weapon]);
  for (const id of new Set([monster.basicSkill, ...(monster.skillRotation || []), monster.skill])) {
    if (MONSTER_SKILLS[id]) parts.push(MONSTER_SKILLS[id].name);
  }
  return parts.length ? `<div class="monster-kit">${parts.join(' · ')}</div>` : '';
}

// Какой навык применить на этом ходу (или null).
function monsterKitPickSkill(m) {
  if (m.mpDry) return null;
  const basic = MONSTER_SKILLS[m.basicSkill] || null;
  const s = MONSTER_SKILLS[m.skill];
  if (s?.summonFrontline && !m.kitSummonUsed) return s;
  if (s?.summonAtHp) return monsterKitPickKnightSkill(m, s);
  if (s?.healPct && !m.kitHealUsed && m.hp > 0 && m.hp <= m.maxHp * s.healAtHp) return s;
  if (m.skillRotation) {
    const turn = m.kitTurn || 0;
    m.kitTurn = turn + 1 < m.skillRotation.length ? turn + 1 : (s?.repeatFrom || 0);
    const attack = MONSTER_SKILLS[m.skillRotation[turn]];
    if (attack?.bondTurns && !state.battle.monsters.some(ally => ally !== m && ally.hp > 0)) return null;
    return attack ? monsterKitAnnounceSkill(m, attack) : null;
  }
  if (!s || s.healPct) return basic;
  if (s.weapons) return s;
  if (m.kitTurn === undefined) m.kitTurn = basic ? 0 : Math.floor(Math.random() * s.every);
  m.kitTurn++;
  if (m.kitTurn < s.every) return basic;
  m.kitTurn = 0;
  if (s.minHpPercent && (m.hp / m.maxHp) * 100 < s.minHpPercent) return basic;
  return monsterKitAnnounceSkill(m, s);
}

function monsterKitPickKnightSkill(m, summon) {
  const turn = m.kitTurn = (m.kitTurn || 0) + 1;
  const [challengeId, waveId] = m.skillRotation;
  const wave = MONSTER_SKILLS[waveId];
  const challenge = MONSTER_SKILLS[challengeId];
  const waveReady = turn >= (m.kitWaveReadyAt || 1);
  if (waveReady && alliesList().length) {
    m.kitWaveReadyAt = turn + wave.every;
    return monsterKitAnnounceSkill(m, wave);
  }
  if (!m.kitSummonUsed && m.hp <= m.maxHp * summon.summonAtHp) return summon;
  if (turn >= (m.kitChallengeReadyAt || 2)) {
    m.kitChallengeReadyAt = turn + challenge.every;
    return monsterKitAnnounceSkill(m, challenge);
  }
  if (waveReady && turn >= wave.every) {
    m.kitWaveReadyAt = turn + wave.every;
    return monsterKitAnnounceSkill(m, wave);
  }
  return null;
}

function monsterKitAnnounceSkill(m, s) {
  spawnFloatDamage('fighter-monster', 0, 'block', { mon: m, text: s.name.toUpperCase() });
  logCombat(`${s.icon} ${m.name} применяет «${s.name}»!`, 'log-entry monster');
  return s;
}

function monsterKitCastLichSupport(m, skill) {
  if (skill.weakPct) {
    addDebuff('player', 'lichWeakness', {
      turnsLeft: skill.weakTurns, cutPct: skill.weakPct, allyIds: alliesList().map(ally => ally.uid),
    });
  } else {
    for (const ally of state.battle.monsters) {
      if (ally === m || ally.hp <= 0) continue;
      const bonds = { ...getDebuff('monster', 'lichBonds', ally.index)?.bonds };
      bonds[m.index] = { turnsLeft: skill.bondTurns, attackPct: skill.attackPct, defensePct: skill.defensePct };
      addDebuff('monster', 'lichBonds', ally.index, { bonds });
    }
  }
  updateBattleUI();
}

function monsterKitActiveBond(m) {
  const bonds = getDebuff('monster', 'lichBonds', m.index)?.bonds;
  if (!bonds) return null;
  let active;
  for (const caster of state.battle.monsters) {
    const bond = bonds[caster.index];
    if (caster.hp > 0 && bond && (!active || bond.turnsLeft > active.turnsLeft)) active = bond;
  }
  return active || null;
}

function monsterKitTickBonds(m) {
  const bonds = getDebuff('monster', 'lichBonds', m.index)?.bonds;
  if (!bonds) return;
  for (const [index, bond] of Object.entries(bonds)) {
    if (--bond.turnsLeft <= 0) delete bonds[index];
  }
  if (!Object.keys(bonds).length) removeDebuff('monster', 'lichBonds', m.index);
}

function monsterKitBreakBonds(caster) {
  if (caster.skill !== 'lichSummon') return;
  for (const ally of state.battle.monsters) {
    const bonds = getDebuff('monster', 'lichBonds', ally.index)?.bonds;
    if (!bonds?.[caster.index]) continue;
    delete bonds[caster.index];
    if (!Object.keys(bonds).length) removeDebuff('monster', 'lichBonds', ally.index);
  }
}

// Удар до защиты героя: навык, зарубки на герое, добивание.
function monsterKitRaw(m, skill, raw) {
  const p = state.player;
  let mult = skill ? skill.mult : 1;
  if (skill?.backMult && state.battle.playerATB < skill.backAtb) mult *= skill.backMult;
  const wound = getDebuff('player', 'wound');
  if (wound) mult *= 1 + (wound.stacks || 0) * 0.05;
  if (!skill?.noWeapon && (skill?.weapon || m.weapon) === 'daggers' && p.maxHp > 0) {
    const t = WEAPON_CATEGORY_TRAITS.daggers;
    if ((p.hp / p.maxHp) * 100 < t.executeHpPercent) {
      mult *= 1 + t.executeBonus / 100;
      logCombat(`🗡 ${m.name} добивает раненого!`, 'log-entry monster');
    }
  }
  const bond = monsterKitActiveBond(m);
  if (bond) return Math.max(1, Math.floor(raw * mult * (100 + bond.attackPct) / 100));
  return mult === 1 ? raw : Math.max(1, Math.floor(raw * mult));
}

// Попавший удар: запомнить урон, зарубка, вторые цели.
function monsterKitOnHit(m, skill, dmg, chanceMult, effects) {
  m.kitLastHit = dmg;
  if (skill?.challengePct && state.player.hp > 0) {
    addDebuff('player', 'knightChallenge', { turnsLeft: skill.challengeTurns, bonusPct: skill.challengePct });
  }
  if (skill?.slowMult && state.player.hp > 0) {
    addDebuff('player', 'trip', { turnsLeft: skill.slowTurns, atbMult: skill.slowMult });
    const slowPct = Math.round((1 - skill.slowMult) * 100);
    logCombat(`🦶 Подсечка: шкала хода заполняется на ${slowPct}% медленнее (${skill.slowTurns} хода).`, 'log-entry monster');
  }
  if ((skill?.weapon || m.weapon) === 'axes' && state.player.hp > 0) {
    const chance = MONSTER_WEAPON_TRAIT_CHANCES.woundChance * chanceMult;
    if (Math.random() * 100 < chance) {
      const w = getDebuff('player', 'wound');
      if (w) {
        w.stacks = Math.min(5, (w.stacks || 1) + 1);
        w.turnsLeft = 4;
        renderDebuffBar('player');
      } else {
        addDebuff('player', 'wound', { turnsLeft: 4, stacks: 1 });
      }
      const n = getDebuff('player', 'wound').stacks;
      effects?.add('зарубка');
      logCombat(`🪓 ${m.name} оставил зарубку! ×${n} (+${n * 5}% входящего урона, 4 хода)`, 'log-entry loss');
    }
  }
  if (!skill?.area) monsterKitHitAllies(m, skill, dmg);
}

// Удар задевает помощников героя (призывы — позже; пока список пуст).
function monsterKitHitAllies(m, skill, dmg) {
  const allies = (state.battle.allies || []).filter(a => a.hp > 0);
  if (!allies.length) return;
  if (skill && skill.sweep) {
    allies.forEach(a => allyLoseHp(a, dmg));
    return;
  }
  const weapon = skill?.weapon || m.weapon;
  const t = WEAPON_CATEGORY_TRAITS[weapon] || {};
  const mult = weapon === 'axes' ? t.cleaveMult : weapon === 'spears' ? t.pierceSecondMult : 0;
  if (mult) {
    const splash = Math.max(1, Math.floor(dmg * mult));
    allyLoseHp(allies[0], splash);
    if (skill?.weapon) logCombat(`Урон по помощнику: ${allies[0].name} — ${splash}.`, 'log-entry monster');
  }
}

// Защита действует один раз за бой. Обе помехи расходуют один и тот же заряд.
function tryUseSteadfastSeal(message) {
  const b = state.battle;
  if (!b.active || b.activeEffects.steadfastSealUsed || !(state.player.guildBuffs.steadfastSeal?.timer > 0)) return false;
  b.activeEffects.steadfastSealUsed = true;
  logCombat(`✦ Печать выдержки ${message}.`, 'log-entry potion');
  return true;
}

// После всех ударов навыка: отдача, похищение, сбитая шкала.
function monsterKitAfterSkill(m, skill, landed) {
  if (m.hp <= 0 || state.player.hp <= 0 || !state.battle.active) return;
  if (skill.recoilPercent) {
    const r = Math.floor(m.maxHp * skill.recoilPercent / 100);
    m.hp = Math.max(1, m.hp - r);
    spawnFloatDamage('fighter-monster', r, 'dmg', { mon: m });
    logCombat(`💢 ${m.name}: отдача от Ярости, ${r} HP.`, 'log-entry');
  }
  if (skill.drain && landed > 0) {
    const heal = Math.min(landed, m.maxHp - m.hp);
    if (heal > 0) {
      m.hp += heal;
      spawnFloatDamage('fighter-monster', 0, 'block', { mon: m, text: `+${heal} HP` });
      logCombat(`🩸 ${m.name} восстанавливает ${heal} HP.`, 'log-entry monster');
    }
  }
  const b = state.battle;
  if (skill.atbCut && landed > 0 && b.playerATB > 0) {
    if (typeof subclassPlayerUnmovable === 'function' && subclassPlayerUnmovable()) return;
    if (tryUseSteadfastSeal('сохранила шкалу хода')) return;
    const lost = Math.min(b.playerATB, skill.atbCut);
    b.playerATB -= lost;
    logCombat(`⚡ ${m.name} сбивает вашу шкалу хода на ${Math.round(lost * 100)}%.`, 'log-entry monster');
  }
}

// Меч: тварь парирует обычный физический удар героя. true — удар отбит.
function tryMonsterParry(m) {
  if (m.weapon !== 'swords' && !MONSTER_SKILLS[m.basicSkill || m.skill]?.weapons?.includes('swords')) return false;
  const chance = WEAPON_CATEGORY_TRAITS.swords.parryChance * (m.traitChanceMult || 1);
  if (Math.random() * 100 >= chance) return false;
  spawnFloatDamage('fighter-monster', 0, 'block', { mon: m, text: 'ПАРИРОВАЛ' });
  logCombat(`🛡 ${m.name} парирует удар!`, 'log-entry');
  return true;
}

// Зарубка на герое тает раз в ход стаи (battle-loop.js).
function applyWoundTickOnPlayer() {
  const w = getDebuff('player', 'wound');
  if (!w) return;
  w.turnsLeft = (w.turnsLeft || 0) - 1;
  if (w.turnsLeft <= 0) {
    removeDebuff('player', 'wound');
    logCombat(`🪓 Зарубка затянулась.`, 'log-entry');
  } else {
    renderDebuffBar('player');
  }
}
