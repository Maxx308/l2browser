// ========================================================
//  ДАННЫЕ НАВЫКОВ
//  + Раса: у навыка может быть raceId (например, 'orc').
//
//  НОВОЕ (v0.16): Навыки светлого эльфа.
//  + Исцеление (маг) / Дыхание природы (воин) — лечат от mAtk.
//  + Благословение Леса — пассивка (+10% опыта Жизни за ур).
//  + Быстрая молитва — пассивка мага (+2% ATB за ур).
//  + Грация — пассивка воина (+1% уворота за ур).
//
//  НОВОЕ (v0.16): Навыки Дроу.
//  + Разряд — активный (воин от pAtk, маг от mAtk) + откат ATB.
//  + Наследие Грозы — общая пассивка (ответный урон Молнией).
//  + Скорость молнии — пассивка воина (+50% ATB при увороте).
//  + Цепной разум — пассивка мага (шанс снизить КД на 1).
// ========================================================

const SKILL_REGEN_FORMAT = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });

function getScaledBattleRegen(baseRate, maxResource, scaleStart, maxMultiplier) {
  const multiplier = Math.min(maxMultiplier, Math.max(1, maxResource / scaleStart));
  return baseRate * multiplier;
}

const SKILLS = {
  // ========================================================
  //  ВОИН (любая раса)
  // ========================================================
  powerStrike: {
    id: 'powerStrike', classId: 'warrior', name: 'Сильный удар', type: 'active',
    iconKey: 'skillPowerStrike',
    iconPng: 'img/skills/warrior/powerStrike.webp',
    maxLevel: 5,
    levels: [
      { mpCost: 10, multiplier: 2.0 }, { mpCost: 11, multiplier: 2.25 },
      { mpCost: 13, multiplier: 2.5 }, { mpCost: 14, multiplier: 2.75 },
      { mpCost: 15, multiplier: 3.0 },
    ],
    cooldown: 3,
    getDesc: (lvl) => { const d = SKILLS.powerStrike.levels[lvl-1]; const cyc = state.player.raceId === 'human' ? ' <b>Цикл мастера:</b> убийство Сильным ударом — КД Двойного удара −1.' : ''; return `Мощный удар на <span class="val">×${d.multiplier.toFixed(2)}</span> урона.${cyc} MP: <span class="val">${d.mpCost}</span>. КД: ${SKILLS.powerStrike.cooldown} ATB.`; },
    getNextDesc: (lvl) => { if (lvl >= 5) return ''; const n = SKILLS.powerStrike.levels[lvl]; return `Следующий уровень: ×${n.multiplier.toFixed(2)} урона, MP: ${n.mpCost}`; }
  },
  resilience: {
    id: 'resilience', classId: 'warrior', name: 'Стойкость', type: 'passive',
    iconKey: 'skillResilience',
    iconPng: 'img/skills/warrior/resilience.webp',
    maxLevel: 10,
    levels: [
      { pDefPercent: 5, maxHpPercent: 5 }, { pDefPercent: 6, maxHpPercent: 6 },
      { pDefPercent: 7, maxHpPercent: 7 }, { pDefPercent: 8, maxHpPercent: 8 },
      { pDefPercent: 9, maxHpPercent: 9 },
      { pDefPercent: 10, maxHpPercent: 10 }, { pDefPercent: 11, maxHpPercent: 11 },
      { pDefPercent: 12, maxHpPercent: 12 }, { pDefPercent: 13, maxHpPercent: 13 },
      { pDefPercent: 14, maxHpPercent: 14 },
    ],
    getDesc: (lvl) => { const d = SKILLS.resilience.levels[lvl-1]; return `Пассивно: <span class="val">+${d.pDefPercent}%</span> физ. защиты и <span class="val">+${d.maxHpPercent}%</span> макс. HP.`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.resilience.maxLevel) return ''; const n = SKILLS.resilience.levels[lvl]; return `Следующий уровень: +${n.pDefPercent}% защиты, +${n.maxHpPercent}% HP`; }
  },
  weaponMasterW: {
    id: 'weaponMasterW', classId: 'warrior', name: 'Мастер оружия', type: 'passive',
    iconKey: 'skillWeaponMasterW',
    iconPng: 'img/skills/warrior/weaponMasterW.webp',
    maxLevel: 10,
    levels: [
      { pAtkPercent: 5, pAtkFlat: 1 }, { pAtkPercent: 6, pAtkFlat: 2 },
      { pAtkPercent: 7, pAtkFlat: 3 }, { pAtkPercent: 8, pAtkFlat: 4 },
      { pAtkPercent: 9, pAtkFlat: 5 },
      { pAtkPercent: 10, pAtkFlat: 6 }, { pAtkPercent: 11, pAtkFlat: 7 },
      { pAtkPercent: 12, pAtkFlat: 8 }, { pAtkPercent: 13, pAtkFlat: 9 },
      { pAtkPercent: 14, pAtkFlat: 10 },
    ],
    getDesc: (lvl) => { const d = SKILLS.weaponMasterW.levels[lvl-1]; return `Пассивно: <span class="val">+${d.pAtkPercent}%</span> всего физического урона и <span class="val">+${d.pAtkFlat}</span> плоского урона.`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.weaponMasterW.maxLevel) return ''; const n = SKILLS.weaponMasterW.levels[lvl]; return `Следующий уровень: +${n.pAtkPercent}% и +${n.pAtkFlat}`; }
  },

  // ========================================================
  //  МАГ (любая раса)
  // ========================================================
  fireball: {
    id: 'fireball', classId: 'mage', name: 'Огненный шар', type: 'active',
    iconKey: 'skillFireball',
    iconPng: 'img/skills/mage/fireball.webp',
    maxLevel: 5,
    levels: [
      // v0.19.1: урон −20% (было 2.50 / 2.80 / 3.10 / 3.40 / 3.70)
      { mpCost: 10, multiplier: 2.00, burnPercent: 10 },
      { mpCost: 11, multiplier: 2.24, burnPercent: 12 },
      { mpCost: 13, multiplier: 2.48, burnPercent: 15 },
      { mpCost: 14, multiplier: 2.72, burnPercent: 17 },
      { mpCost: 15, multiplier: 2.96, burnPercent: 20 },
    ],
    cooldown: 3, burnTurns: 3,
    getDesc: (lvl) => { const d = SKILLS.fireball.levels[lvl-1]; return `Огненный удар на <span class="val">×${d.multiplier.toFixed(2)}</span>. Поджог на ${SKILLS.fireball.burnTurns} хода по <span class="val">${d.burnPercent}%</span> маг. атаки. MP: <span class="val">${d.mpCost}</span>.`; },
    getNextDesc: (lvl) => { if (lvl >= 5) return ''; const n = SKILLS.fireball.levels[lvl]; return `Следующий уровень: ×${n.multiplier.toFixed(2)}, поджог ${n.burnPercent}%, MP ${n.mpCost}`; }
  },
  manaRegen: {
    id: 'manaRegen', classId: 'mage', name: 'Регенерация маны', type: 'passive',
    iconKey: 'skillManaRegen',
    iconPng: 'img/skills/mage/manaRegen.webp',
    maxLevel: 10,
    levels: [
      { mpRegenInBattle: 0.5 }, { mpRegenInBattle: 0.6 }, { mpRegenInBattle: 0.7 },
      { mpRegenInBattle: 0.8 }, { mpRegenInBattle: 1.0 },
      { mpRegenInBattle: 1.13 }, { mpRegenInBattle: 1.25 },
      { mpRegenInBattle: 1.38 }, { mpRegenInBattle: 1.5 },
      { mpRegenInBattle: 1.63 },
    ],
    getRegen: (lvl, maxMp) => getScaledBattleRegen(getSkillRankData(SKILLS.manaRegen, lvl).mpRegenInBattle, maxMp, 850, 2.5),
    getDesc: (lvl) => {
      const bonus = SKILL_REGEN_FORMAT.format(SKILLS.manaRegen.getRegen(lvl, state.player.maxMp));
      return `Открывает базовый реген маны в бою и даёт <span class="val">+${bonus} MP/сек</span>. Бонус растёт вместе с максимальной маной.`;
    },
    getNextDesc: (lvl) => {
      const skill = SKILLS.manaRegen;
      if (lvl === 0 || lvl >= skill.maxLevel) return '';
      const bonus = SKILL_REGEN_FORMAT.format(skill.getRegen(lvl + 1, state.player.maxMp));
      return `Следующий ранг · +${bonus} MP/сек при текущем запасе маны`;
    }
  },
  weaponMasterM: {
    id: 'weaponMasterM', classId: 'mage', name: 'Мастер оружия', type: 'passive',
    iconKey: 'skillWeaponMasterM',
    iconPng: 'img/skills/mage/weaponMasterM.webp',
    maxLevel: 10,
    // v0.35: + процент маг. атаки (раньше только плоская прибавка, которая не росла с экипировкой)
    levels: [
      { mAtkPercent: 1, mAtkFlat: 3 }, { mAtkPercent: 2, mAtkFlat: 4 }, { mAtkPercent: 3, mAtkFlat: 5 },
      { mAtkPercent: 4, mAtkFlat: 6 }, { mAtkPercent: 5, mAtkFlat: 8 },
      { mAtkPercent: 6, mAtkFlat: 9 }, { mAtkPercent: 7, mAtkFlat: 11 },
      { mAtkPercent: 8, mAtkFlat: 12 }, { mAtkPercent: 9, mAtkFlat: 13 },
      { mAtkPercent: 10, mAtkFlat: 14 },
    ],
    getDesc: (lvl) => { const d = SKILLS.weaponMasterM.levels[lvl-1]; return `Пассивно: <span class="val">+${d.mAtkPercent}%</span> магической атаки и <span class="val">+${d.mAtkFlat}</span> сверху.`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.weaponMasterM.maxLevel) return ''; const n = SKILLS.weaponMasterM.levels[lvl]; return `Следующий уровень: +${n.mAtkPercent}% и +${n.mAtkFlat} маг. атаки`; }
  },

  // ========================================================
  //  ЭЛЬФ (СВЕТЛЫЙ)
  // ========================================================
  forestBlessing: {
    id: 'forestBlessing', raceId: 'elf', name: 'Благословение Леса', type: 'passive',
    iconKey: 'skillForestBlessing',
    iconPng: 'img/skills/elf/forest_blessing.webp',
    maxLevel: 10,
    // v0.35: ×2 (было 10…50%) и бонус наконец работает: дробная часть — шансом на +1 опыт,
    //        действует и на Терновый вихрь / Похищение жизни
    levels: [
      { lifeXpBonusPercent: 20 }, { lifeXpBonusPercent: 40 }, { lifeXpBonusPercent: 60 },
      { lifeXpBonusPercent: 80 }, { lifeXpBonusPercent: 100 },
      { lifeXpBonusPercent: 120 }, { lifeXpBonusPercent: 140 },
      { lifeXpBonusPercent: 160 }, { lifeXpBonusPercent: 180 },
      { lifeXpBonusPercent: 200 },
    ],
    getDesc: (lvl) => { const d = SKILLS.forestBlessing.levels[lvl-1]; return `Пассивно: <span class="val">+${d.lifeXpBonusPercent}%</span> к опыту магии Жизни (лечение, Терновый вихрь, Похищение жизни).`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.forestBlessing.maxLevel) return ''; const n = SKILLS.forestBlessing.levels[lvl]; return `Следующий уровень: +${n.lifeXpBonusPercent}% опыта Жизни`; }
  },
  heal: {
    id: 'heal', classId: 'mage', raceId: 'elf', name: 'Исцеление', type: 'active',
    iconKey: 'skillHeal',
    iconPng: 'img/skills/elf/heal.webp',
    maxLevel: 5,
    levels: [
      { mpCost: 10, multiplier: 2.00 }, { mpCost: 11, multiplier: 2.25 },
      { mpCost: 13, multiplier: 2.50 }, { mpCost: 14, multiplier: 2.75 },
      { mpCost: 15, multiplier: 3.00 },
    ],
    cooldown: 4, isHeal: true,
    getDesc: (lvl) => { const d = SKILLS.heal.levels[lvl-1]; return `Исцеление на <span class="val">×${d.multiplier.toFixed(2)}</span> от маг. атаки, усиливается Жизнью. При здоровье от 70% — <b>ранит мёртвых</b> с той же силой. <b>Комбо:</b> пока Исцеление на перезарядке, Похищение жизни бьёт на +50%. MP: <span class="val">${d.mpCost}</span>. КД: ${SKILLS.heal.cooldown} ATB.`; },
    getNextDesc: (lvl) => { if (lvl >= 5) return ''; const n = SKILLS.heal.levels[lvl]; return `Следующий уровень: ×${n.multiplier.toFixed(2)}, MP: ${n.mpCost}`; }
  },
  fastPrayer: {
    id: 'fastPrayer', classId: 'mage', raceId: 'elf', name: 'Быстрая молитва', type: 'passive',
    iconKey: 'skillFastPrayer',
    iconPng: 'img/skills/elf/fast_prayer.webp',
    maxLevel: 10,
    levels: [
      { atbPercent: 2 }, { atbPercent: 4 }, { atbPercent: 6 },
      { atbPercent: 8 }, { atbPercent: 10 },
      { atbPercent: 12 }, { atbPercent: 14 },
      { atbPercent: 16 }, { atbPercent: 18 },
      { atbPercent: 20 },
    ],
    getDesc: (lvl) => { const d = SKILLS.fastPrayer.levels[lvl-1]; return `Пассивно: <span class="val">+${d.atbPercent}%</span> к скорости ATB.`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.fastPrayer.maxLevel) return ''; const n = SKILLS.fastPrayer.levels[lvl]; return `Следующий уровень: +${n.atbPercent}% скорости ATB`; }
  },
  natureHeal: {
    id: 'natureHeal', classId: 'warrior', raceId: 'elf', name: 'Дыхание природы', type: 'active',
    iconKey: 'skillNatureHeal',
    iconPng: 'img/skills/elf/nature_heal.webp',
    maxLevel: 5,
    levels: [
      { mpCost: 10, multiplier: 2.00 }, { mpCost: 11, multiplier: 2.25 },
      { mpCost: 13, multiplier: 2.50 }, { mpCost: 14, multiplier: 2.75 },
      { mpCost: 15, multiplier: 3.00 },
    ],
    cooldown: 4, isHeal: true,
    getDesc: (lvl) => { const d = SKILLS.natureHeal.levels[lvl-1]; return `Исцеление на <span class="val">×${d.multiplier.toFixed(2)}</span> от маг. атаки, усиливается Жизнью. <b>Комбо:</b> если Терновый вихрь убил врага — Дыхание срабатывает само, бесплатно и без отката (×1.5, если убито двое и больше). MP: <span class="val">${d.mpCost}</span>. КД: ${SKILLS.natureHeal.cooldown} ATB.`; },
    getNextDesc: (lvl) => { if (lvl >= 5) return ''; const n = SKILLS.natureHeal.levels[lvl]; return `Следующий уровень: ×${n.multiplier.toFixed(2)}, MP: ${n.mpCost}`; }
  },
  grace: {
    id: 'grace', classId: 'warrior', raceId: 'elf', name: 'Грация', type: 'passive',
    iconKey: 'skillGrace',
    iconPng: 'img/skills/elf/grace.webp',
    maxLevel: 10,
    levels: [
      { evasionBonus: 1 }, { evasionBonus: 2 }, { evasionBonus: 3 },
      { evasionBonus: 4 }, { evasionBonus: 5 },
      { evasionBonus: 6 }, { evasionBonus: 7 },
      { evasionBonus: 8 }, { evasionBonus: 9 },
      { evasionBonus: 10 },
    ],
    getDesc: (lvl) => { const d = SKILLS.grace.levels[lvl-1]; return `Пассивно: <span class="val">+${d.evasionBonus}%</span> к увороту.`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.grace.maxLevel) return ''; const n = SKILLS.grace.levels[lvl]; return `Следующий уровень: +${n.evasionBonus}% уворота`; }
  },

  // ========================================================
  //  ДРОУ (ТЁМНЫЙ ЭЛЬФ) — НОВОЕ (v0.16)
  // ========================================================
  discharge: {
    id: 'discharge', raceId: 'drow', name: 'Разряд', type: 'active',
    iconKey: 'skillDischarge', maxLevel: 5,
    iconPng: 'img/skills/drow/discharge.webp',
    levels: [
      { mpCost: 12, multiplier: 1.80, atbReduction: 20 },
      { mpCost: 13, multiplier: 2.00, atbReduction: 25 },
      { mpCost: 15, multiplier: 2.20, atbReduction: 30 },
      { mpCost: 16, multiplier: 2.40, atbReduction: 35 },
      { mpCost: 18, multiplier: 2.60, atbReduction: 40 },
    ],
    cooldown: 3,   // v0.19.1: 4 → 3
    getDesc: (lvl) => { const d = SKILLS.discharge.levels[lvl-1]; return `Магический разряд на <span class="val">×${d.multiplier.toFixed(2)}</span> урона. Сбивает ATB монстра на <span class="val">${d.atbReduction}%</span>. <b>Комбо:</b> если шкала стаи сбита в ноль <b>или</b> Разряд заряжен уворотом (Скорость молнии) — цель <b>парализована</b> на 1 удар (потом 2 хода невосприимчива), а КД Искрового разреза (воин) или Цепной молнии (маг) −1. У мага заряд даёт ответка Наследия Грозы. MP: <span class="val">${d.mpCost}</span>. КД: ${SKILLS.discharge.cooldown} ATB.`; },
    getNextDesc: (lvl) => { if (lvl >= 5) return ''; const n = SKILLS.discharge.levels[lvl]; return `Следующий уровень: ×${n.multiplier.toFixed(2)}, откат ${n.atbReduction}%, MP: ${n.mpCost}`; }
  },
  stormLegacy: {
    id: 'stormLegacy', raceId: 'drow', name: 'Наследие Грозы', type: 'passive',
    iconKey: 'skillStormLegacy', maxLevel: 10,
    iconPng: 'img/skills/drow/storm_legacy.webp',
    levels: [
      { frequency: 5 }, { frequency: 4 }, { frequency: 3 },
      { frequency: 2 }, { frequency: 1 },
      { frequency: 1, bonusDamage: 1 }, { frequency: 1, bonusDamage: 2 },
      { frequency: 1, bonusDamage: 3 }, { frequency: 1, bonusDamage: 4 },
      { frequency: 1, bonusDamage: 5 },
    ],
    getDesc: (lvl) => { const d = SKILLS.stormLegacy.levels[lvl-1]; return `Пассивно: каждый <span class="val">${d.frequency}-й</span> удар монстра по вам вызывает ответный удар Молнией (урон = ${5 + (d.bonusDamage || 0)} + ур. Молнии). У мага ответка ещё и лечит <span class="val">3%</span> макс. HP и заряжает следующий Разряд — он гарантированно парализует.`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.stormLegacy.maxLevel) return ''; const n = SKILLS.stormLegacy.levels[lvl]; return n.bonusDamage ? `Следующий уровень: +${n.bonusDamage} к урону ответной молнии` : `Следующий уровень: каждый ${n.frequency}-й удар`; }
  },
  lightningSpeed: {
    id: 'lightningSpeed', classId: 'warrior', raceId: 'drow', name: 'Скорость молнии', type: 'passive',
    iconKey: 'skillLightningSpeed', maxLevel: 10,
    iconPng: 'img/skills/drow/lightning_speed.webp',
    // v0.23: при увороте шкала ATB +10…50% (может перевалить за 100% — остаток идёт на следующий ход),
    //        после срабатывания — перезарядка на 2 хода героя.
    levels: [
      { value: 10 }, { value: 20 }, { value: 30 }, { value: 40 }, { value: 50 },
      { value: 60 }, { value: 70 },
      { value: 80 }, { value: 90 },
      { value: 100 },
    ],
    cooldown: 2,
    getDesc: (lvl) => { const d = SKILLS.lightningSpeed.levels[lvl-1]; return `Пассивно: при увороте шкала ATB мгновенно заполняется на <span class="val">+${d.value}%</span>. Если шкала переполнится — вы ходите сразу, а лишнее остаётся на следующий ход. Следующий Разряд гарантированно <b>парализует</b> цель. Перезарядка: <span class="val">2</span> хода.`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.lightningSpeed.maxLevel) return ''; const n = SKILLS.lightningSpeed.levels[lvl]; return `Следующий уровень: +${n.value}% ATB`; }
  },
  chainMind: {
    id: 'chainMind', classId: 'mage', raceId: 'drow', name: 'Цепной разум', type: 'passive',
    iconKey: 'skillChainMind', maxLevel: 10,
    iconPng: 'img/skills/drow/chain_mind.webp',
    levels: [
      { chance: 20 }, { chance: 30 }, { chance: 40 },
      { chance: 50 }, { chance: 60 },
      { chance: 70 }, { chance: 80 },
      { chance: 90 }, { chance: 100 },
      { chance: 100, extraChance: 10 },
    ],
    getDesc: (lvl) => { const d = SKILLS.chainMind.levels[lvl-1]; return `Пассивно: <span class="val">${d.chance}%</span> шанс уменьшить КД Разряда или Цепной молнии на 1 ход.${d.extraChance ? ` С шансом <span class="val">${d.extraChance}%</span> снимает ещё 1 ход.` : ''}`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.chainMind.maxLevel) return ''; const n = SKILLS.chainMind.levels[lvl]; return `Следующий уровень: ${n.chance}% шанс${n.extraChance ? `, ${n.extraChance}% на ещё 1 ход` : ''}`; }
  },

  // ========================================================
  //  ОРК-ВОИН
  // ========================================================
  orcRage: {
    id: 'orcRage', classId: 'warrior', raceId: 'orc',
    name: 'Ярость', type: 'active',
    iconKey: 'skillOrcRage',
    iconPng: 'img/skills/orc/orcRage.webp',
    maxLevel: 5,
    levels: [
      { mpCost: 0, multiplier: 2.2, recoilPercent: 4, harvestCdCut: 1 }, { mpCost: 0, multiplier: 2.4, recoilPercent: 4, harvestCdCut: 1 },
      { mpCost: 0, multiplier: 2.6, recoilPercent: 4, harvestCdCut: 1 }, { mpCost: 0, multiplier: 2.8, recoilPercent: 4, harvestCdCut: 2 },
      { mpCost: 0, multiplier: 3.5, recoilPercent: 4, harvestCdCut: 2 },
    ],
    // v0.19.1: убийство Яростью сокращает КД Кровавой жатвы (harvestCdCut ходов).
    // v0.26: отдача 4% на всех уровнях (было 12% → 4%); не применяется ниже 50% HP;
    // если удар добил врага — отдачи нет.
    cooldown: 4, minHpPercent: 50, refundOnKill: true,
    getDesc: (lvl) => { const d = SKILLS.orcRage.levels[lvl-1]; return `Яростный удар на <span class="val">×${d.multiplier.toFixed(2)}</span> урона, усиливается Смертью. Отдача: <span class="val">${d.recoilPercent}%</span> макс. HP (нет, если враг убит). Только при HP от 50%. Убийство Яростью: КД Кровавой жатвы −<span class="val">${d.harvestCdCut}</span>. Качает Смерть. КД: ${SKILLS.orcRage.cooldown} ATB.`; },
    getNextDesc: (lvl) => { if (lvl >= 5) return ''; const n = SKILLS.orcRage.levels[lvl]; return `Следующий уровень: ×${n.multiplier.toFixed(2)}, КД Жатвы −${n.harvestCdCut}`; }
  },

  // ========================================================
  //  ОРК-МАГ
  // ========================================================
  spiritWrath: {
    id: 'spiritWrath', classId: 'mage', raceId: 'orc',
    name: 'Гнев', type: 'active',
    iconKey: 'skillSpiritWrath',
    iconPng: 'img/skills/orc/spiritWrath.webp',
    maxLevel: 5,
    levels: [
      { mpCost: 0, multiplier: 2.70, recoilPercent: 4 },
      { mpCost: 0, multiplier: 3.03, recoilPercent: 4 },
      { mpCost: 0, multiplier: 3.35, recoilPercent: 4 },
      { mpCost: 0, multiplier: 3.68, recoilPercent: 4 },
      { mpCost: 0, multiplier: 4.00, recoilPercent: 4 },
    ],
    // v0.26: отдача 4% на всех уровнях (было 12% → 4%); не применяется ниже 50% HP;
    // если удар добил врага — отдачи нет.
    cooldown: 4, minHpPercent: 50, refundOnKill: true,
    getDesc: (lvl) => { const d = SKILLS.spiritWrath.levels[lvl-1]; return `Гнев духов: магический удар на <span class="val">×${d.multiplier.toFixed(2)}</span> урона и ещё <span class="val">${DEATH_MAGIC_MAX_HP_PERCENT}%</span> от макс. HP врага. Отдача: <span class="val">${d.recoilPercent}%</span> макс. HP (нет, если враг убит). Только при HP от 50%. КД: ${SKILLS.spiritWrath.cooldown} ATB.`; },
    getNextDesc: (lvl) => { if (lvl >= 5) return ''; const n = SKILLS.spiritWrath.levels[lvl]; return `Следующий уровень: ×${n.multiplier.toFixed(2)}`; }
  },

  // ========================================================
  //  ОРК — общие пассивки
  // ========================================================
  orcBlood: {
    id: 'orcBlood', raceId: 'orc', name: 'Кровь орка', type: 'passive',
    iconKey: 'skillOrcBlood',
    iconPng: 'img/skills/orc/orcBlood.webp',
    maxLevel: 10,
    levels: [
      { hpRegenInBattle: 0.3 }, { hpRegenInBattle: 0.45 }, { hpRegenInBattle: 0.6 },
      { hpRegenInBattle: 0.8 }, { hpRegenInBattle: 1.0 },
      { hpRegenInBattle: 1.18 }, { hpRegenInBattle: 1.35 },
      { hpRegenInBattle: 1.52 }, { hpRegenInBattle: 1.7 },
      { hpRegenInBattle: 1.88 },
    ],
    getRegen: (lvl, maxHp) => getScaledBattleRegen(getSkillRankData(SKILLS.orcBlood, lvl).hpRegenInBattle, maxHp, 500, 4),
    getDesc: (lvl) => {
      const bonus = SKILL_REGEN_FORMAT.format(SKILLS.orcBlood.getRegen(lvl, state.player.maxHp));
      return `Восстанавливает <span class="val">${bonus} HP/сек</span> в бою. Бонус растёт вместе с максимальным здоровьем.`;
    },
    getNextDesc: (lvl) => {
      const skill = SKILLS.orcBlood;
      if (lvl === 0 || lvl >= skill.maxLevel) return '';
      const bonus = SKILL_REGEN_FORMAT.format(skill.getRegen(lvl + 1, state.player.maxHp));
      return `Следующий ранг · ${bonus} HP/сек при текущем запасе здоровья`;
    }
  },
  ironSkin: {
    id: 'ironSkin', classId: 'warrior', raceId: 'orc', name: 'Железная шкура', type: 'passive',
    iconKey: 'skillIronSkin',
    iconPng: 'img/skills/orc/ironSkin.webp',
    maxLevel: 10,
    levels: [
      { flatDamageReduce: 1 }, { flatDamageReduce: 1.5 }, { flatDamageReduce: 2 },
      { flatDamageReduce: 2.5 }, { flatDamageReduce: 3 },
      { flatDamageReduce: 3.5 }, { flatDamageReduce: 4 },
      { flatDamageReduce: 4.5 }, { flatDamageReduce: 5 },
      { flatDamageReduce: 5.5 },
    ],
    getDesc: (lvl) => { const d = SKILLS.ironSkin.levels[lvl-1]; return `Пассивно: поглощение урона <span class="val">+${d.flatDamageReduce}</span> (округляется вверх в бою).`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.ironSkin.maxLevel) return ''; const n = SKILLS.ironSkin.levels[lvl]; return `Следующий уровень: +${n.flatDamageReduce} поглощения`; }
  },
  shamanWisdom: {
    id: 'shamanWisdom', classId: 'mage', raceId: 'orc', name: 'Шаманская мудрость', type: 'passive',
    iconKey: 'skillShamanWisdom',
    iconPng: 'img/skills/orc/shamanWisdom.webp',
    maxLevel: 10,
    // v0.35: + маг. атака (как у «Рунного знания» гнома) — орк-маг качался медленнее всех
    levels: [
      { maxMpPercent: 3, mAtkFlat: 2 }, { maxMpPercent: 6, mAtkFlat: 4 },
      { maxMpPercent: 9, mAtkFlat: 6 }, { maxMpPercent: 12, mAtkFlat: 8 },
      { maxMpPercent: 15, mAtkFlat: 10 },
      { maxMpPercent: 18, mAtkFlat: 12 }, { maxMpPercent: 21, mAtkFlat: 14 },
      { maxMpPercent: 24, mAtkFlat: 16 }, { maxMpPercent: 27, mAtkFlat: 18 },
      { maxMpPercent: 30, mAtkFlat: 20 },
    ],
    getDesc: (lvl) => { const d = SKILLS.shamanWisdom.levels[lvl-1]; return `Пассивно: <span class="val">+${d.maxMpPercent}%</span> к максимуму маны и <span class="val">+${d.mAtkFlat}</span> маг. атаки.`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.shamanWisdom.maxLevel) return ''; const n = SKILLS.shamanWisdom.levels[lvl]; return `Следующий уровень: +${n.maxMpPercent}% макс. MP, +${n.mAtkFlat} маг. атаки`; }
  },

  // ========================================================
  //  ГНОМ — активные
  // ========================================================
  dwarfGreed: {
    id: 'dwarfGreed', classId: 'warrior', raceId: 'dwarf',
    name: 'Жадность', type: 'active',
    iconKey: 'skillDwarfGreed', maxLevel: 5,
    iconPng: 'img/skills/dwarf/dwarfGreed.webp',
    levels: [
      // v0.19.1: markTurns — сколько ходов живёт метка (растёт с уровнем, чтобы метки успевали складываться)
      { mpCost: 10, multiplier: 0.90, markTurns: 3 }, { mpCost: 11, multiplier: 0.95, markTurns: 4 },
      { mpCost: 12, multiplier: 1.00, markTurns: 4 }, { mpCost: 13, multiplier: 1.05, markTurns: 5 },
      { mpCost: 15, multiplier: 1.15, markTurns: 6 },
    ],
    cooldown: 4,
    greedMarkType: 'warrior',
    greedMarkTurns: 3,
    getDesc: (lvl) => {
      const d = SKILLS.dwarfGreed.levels[lvl-1];
      return `Жадный удар на <span class="val">×${d.multiplier.toFixed(2)}</span> урона. Накладывает <span class="val">Метку Жадности</span> на <span class="val">${d.markTurns}</span> хода. Повторная Жадность добавляет ещё метку (до <span class="val">5</span>) и продлевает старые на 1 ход. Монстр умер с метками — за каждую <span class="val">+25%</span> к дропу и <span class="val">+10%</span> опыта. Ледяной раскол разносит метки по стае. MP: <span class="val">${d.mpCost}</span>. КД: ${SKILLS.dwarfGreed.cooldown} ATB.`;
    },
    getNextDesc: (lvl) => {
      if (lvl >= 5) return '';
      const n = SKILLS.dwarfGreed.levels[lvl];
      return `Следующий уровень: ×${n.multiplier.toFixed(2)}, метка ${n.markTurns} хода, MP: ${n.mpCost}`;
    }
  },
  dwarfGreedMagic: {
    id: 'dwarfGreedMagic', classId: 'mage', raceId: 'dwarf',
    name: 'Жадность', type: 'active',
    iconKey: 'skillDwarfGreedMagic', maxLevel: 5,
    iconPng: 'img/skills/dwarf/dwarfGreed.webp',
    levels: [
      { mpCost: 12, multiplier: 2.00, markTurns: 3 },
      { mpCost: 13, multiplier: 2.20, markTurns: 4 },
      { mpCost: 14, multiplier: 2.40, markTurns: 4 },
      { mpCost: 15, multiplier: 2.60, markTurns: 5 },
      { mpCost: 17, multiplier: 2.90, markTurns: 6 },
    ],
    cooldown: 4,
    greedMarkType: 'mage',
    greedMarkTurns: 3,
    getDesc: (lvl) => {
      const d = SKILLS.dwarfGreedMagic.levels[lvl-1];
      return `Жадный магический удар на <span class="val">×${d.multiplier.toFixed(2)}</span> урона. Накладывает <span class="val">Метку Жадности</span> на <span class="val">${d.markTurns}</span> хода. Повторная Жадность добавляет ещё метку (до <span class="val">5</span>) и продлевает старые на 1 ход. Монстр умер с метками — за каждую <span class="val">+25%</span> к Оболам и <span class="val">+10%</span> опыта. Буран Руны вьюги разносит метки по стае. MP: <span class="val">${d.mpCost}</span>. КД: ${SKILLS.dwarfGreedMagic.cooldown} ATB.`;
    },
    getNextDesc: (lvl) => {
      if (lvl >= 5) return '';
      const n = SKILLS.dwarfGreedMagic.levels[lvl];
      return `Следующий уровень: ×${n.multiplier.toFixed(2)}, метка ${n.markTurns} хода, MP: ${n.mpCost}`;
    }
  },

  // ========================================================
  //  ГНОМ — общая пассивка
  // ========================================================
  stoneSkin: {
    id: 'stoneSkin', raceId: 'dwarf', name: 'Каменная кожа', type: 'passive',
    iconKey: 'skillStoneSkin', maxLevel: 10,
    iconPng: 'img/skills/dwarf/stoneSkin.webp',
    levels: [
      { flatDamageReduce: 1 }, { flatDamageReduce: 1.5 }, { flatDamageReduce: 2 },
      { flatDamageReduce: 2.5 }, { flatDamageReduce: 3 },
      { flatDamageReduce: 3.5 }, { flatDamageReduce: 4 },
      { flatDamageReduce: 4.5 }, { flatDamageReduce: 5 },
      { flatDamageReduce: 5.5 },
    ],
    getDesc: (lvl) => { const d = SKILLS.stoneSkin.levels[lvl-1]; return `Пассивно: поглощение урона <span class="val">+${d.flatDamageReduce}</span> (округляется вверх в бою).`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.stoneSkin.maxLevel) return ''; const n = SKILLS.stoneSkin.levels[lvl]; return `Следующий уровень: +${n.flatDamageReduce} поглощения`; }
  },

  // ========================================================
  //  ГНОМ-ВОИН — пассивка
  // ========================================================
  dwarfFortitude: {
    id: 'dwarfFortitude', classId: 'warrior', raceId: 'dwarf', name: 'Крепкая стойка', type: 'passive',
    iconKey: 'skillDwarfFortitude', maxLevel: 10,
    iconPng: 'img/skills/dwarf/dwarfFortitude.webp',
    levels: [
      { pDefPercent: 5, maxHpPercent: 5 }, { pDefPercent: 6, maxHpPercent: 6 },
      { pDefPercent: 7, maxHpPercent: 7 }, { pDefPercent: 8, maxHpPercent: 8 },
      { pDefPercent: 9, maxHpPercent: 9 },
      { pDefPercent: 10, maxHpPercent: 10 }, { pDefPercent: 11, maxHpPercent: 11 },
      { pDefPercent: 12, maxHpPercent: 12 }, { pDefPercent: 13, maxHpPercent: 13 },
      { pDefPercent: 14, maxHpPercent: 14 },
    ],
    // v0.25: процент защиты действует и на физ., и на маг. защиту
    getDesc: (lvl) => { const d = SKILLS.dwarfFortitude.levels[lvl-1]; return `Пассивно: <span class="val">+${d.pDefPercent}%</span> физ. и маг. защиты и <span class="val">+${d.maxHpPercent}%</span> макс. HP.`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.dwarfFortitude.maxLevel) return ''; const n = SKILLS.dwarfFortitude.levels[lvl]; return `Следующий уровень: +${n.pDefPercent}% физ. и маг. защиты, +${n.maxHpPercent}% HP`; }
  },

  // ========================================================
  //  ГНОМ-МАГ — пассивка
  // ========================================================
  runeKnowledge: {
    id: 'runeKnowledge', classId: 'mage', raceId: 'dwarf', name: 'Рунное знание', type: 'passive',
    iconKey: 'skillRuneKnowledge', maxLevel: 10,
    iconPng: 'img/skills/dwarf/runeKnowledge.webp',
    levels: [
      { maxMpPercent: 3, mAtkFlat: 2 }, { maxMpPercent: 6, mAtkFlat: 4 },
      { maxMpPercent: 9, mAtkFlat: 6 }, { maxMpPercent: 12, mAtkFlat: 8 },
      { maxMpPercent: 15, mAtkFlat: 10 },
      { maxMpPercent: 18, mAtkFlat: 12 }, { maxMpPercent: 21, mAtkFlat: 14 },
      { maxMpPercent: 24, mAtkFlat: 16 }, { maxMpPercent: 27, mAtkFlat: 18 },
      { maxMpPercent: 30, mAtkFlat: 20 },
    ],
    getDesc: (lvl) => { const d = SKILLS.runeKnowledge.levels[lvl-1]; return `Пассивно: <span class="val">+${d.maxMpPercent}%</span> к максимуму маны и <span class="val">+${d.mAtkFlat}</span> маг. атаки.`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.runeKnowledge.maxLevel) return ''; const n = SKILLS.runeKnowledge.levels[lvl]; return `Следующий уровень: +${n.maxMpPercent}% макс. MP, +${n.mAtkFlat} маг. атаки`; }
  },

  // ========================================================
  //  ЧЕЛОВЕК — общая пассивка
  // ========================================================
  experience: {
    id: 'experience', raceId: 'human', name: 'Опыт', type: 'passive',
    iconKey: 'skillExperience',
    iconPng: 'img/skills/human/experience.webp',
    maxLevel: 10,
    // v0.35: ×2 (было 1…5%) и тот же процент к шансу бонусного опыта владения —
    //        чтобы навык не умирал на капе уровня
    levels: [
      { xpBonusPercent: 2 }, { xpBonusPercent: 4 }, { xpBonusPercent: 6 },
      { xpBonusPercent: 8 }, { xpBonusPercent: 10 },
      { xpBonusPercent: 12 }, { xpBonusPercent: 14 },
      { xpBonusPercent: 16 }, { xpBonusPercent: 18 },
      { xpBonusPercent: 20 },
    ],
    getDesc: (lvl) => { const d = SKILLS.experience.levels[lvl-1]; return `Пассивно: <span class="val">+${d.xpBonusPercent}%</span> к получаемому опыту и <span class="val">+${d.xpBonusPercent}%</span> к шансу бонусного опыта владения (оружие и стихии).`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.experience.maxLevel) return ''; const n = SKILLS.experience.levels[lvl]; return `Следующий уровень: +${n.xpBonusPercent}% опыта и шанса опыта владения`; }
  },

  // ========================================================
  //  ЧЕЛОВЕК-ВОИН
  // ========================================================
  rest: {
    id: 'rest', classId: 'warrior', raceId: 'human', name: 'Привал', type: 'passive',
    iconKey: 'skillRest',
    iconPng: 'img/skills/human/rest.webp',
    maxLevel: 10,
    levels: [
      { hpRegenOutBonus: 0.5 }, { hpRegenOutBonus: 1.0 }, { hpRegenOutBonus: 1.5 },
      { hpRegenOutBonus: 2.0 }, { hpRegenOutBonus: 2.5 },
      { hpRegenOutBonus: 3 }, { hpRegenOutBonus: 3.5 },
      { hpRegenOutBonus: 4 }, { hpRegenOutBonus: 4.5 },
      { hpRegenOutBonus: 5 },
    ],
    getDesc: (lvl) => { const d = SKILLS.rest.levels[lvl-1]; return `Пассивно: <span class="val">+${d.hpRegenOutBonus}</span> HP/сек вне боя.`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.rest.maxLevel) return ''; const n = SKILLS.rest.levels[lvl]; return `Следующий уровень: +${n.hpRegenOutBonus} HP/сек`; }
  },
  doubleStrike: {
    id: 'doubleStrike', classId: 'warrior', raceId: 'human',
    name: 'Двойной удар', type: 'active',
    iconKey: 'skillDoubleStrike',
    iconPng: 'img/skills/human/doubleStrike.webp',
    maxLevel: 5,
    levels: [
      { mpCost: 10, multiplier: 0.90 }, { mpCost: 11, multiplier: 0.95 },
      { mpCost: 12, multiplier: 1.00 }, { mpCost: 13, multiplier: 1.05 },
      { mpCost: 15, multiplier: 1.10 },
    ],
    cooldown: 4, hits: 2,
    getDesc: (lvl) => { const d = SKILLS.doubleStrike.levels[lvl-1]; return `Два удара подряд, по <span class="val">×${d.multiplier.toFixed(2)}</span> урона каждый. Крит — отдельно на каждый. <b>Цикл мастера:</b> убийство Двойным ударом — КД Кругового удара −1. MP: <span class="val">${d.mpCost}</span>. КД: ${SKILLS.doubleStrike.cooldown} ATB.`; },
    getNextDesc: (lvl) => { if (lvl >= 5) return ''; const n = SKILLS.doubleStrike.levels[lvl]; return `Следующий уровень: ×${n.multiplier.toFixed(2)} каждый удар, MP: ${n.mpCost}`; }
  },

  // ========================================================
  //  ЧЕЛОВЕК-МАГ
  // ========================================================
  meditation: {
    id: 'meditation', classId: 'mage', raceId: 'human', name: 'Медитация', type: 'passive',
    iconKey: 'skillMeditation',
    iconPng: 'img/skills/mage/meditation.webp',
    maxLevel: 10,
    levels: [
      { mpRegenOutBonus: 0.5 }, { mpRegenOutBonus: 1.0 }, { mpRegenOutBonus: 1.5 },
      { mpRegenOutBonus: 2.0 }, { mpRegenOutBonus: 2.5 },
      { mpRegenOutBonus: 3 }, { mpRegenOutBonus: 3.5 },
      { mpRegenOutBonus: 4 }, { mpRegenOutBonus: 4.5 },
      { mpRegenOutBonus: 5 },
    ],
    getDesc: (lvl) => { const d = SKILLS.meditation.levels[lvl-1]; return `Пассивно: <span class="val">+${d.mpRegenOutBonus}</span> MP/сек вне боя.`; },
    getNextDesc: (lvl) => { if (lvl >= SKILLS.meditation.maxLevel) return ''; const n = SKILLS.meditation.levels[lvl]; return `Следующий уровень: +${n.mpRegenOutBonus} MP/сек`; }
  },
  iceArrow: {
    id: 'iceArrow', classId: 'mage', raceId: 'human',
    name: 'Ледяная стрела', type: 'active',
    iconKey: 'skillIceArrow',
    iconPng: 'img/skills/mage/iceArrow.webp',
    maxLevel: 5,
    levels: [
      // v0.19.1: −10% по итогам прогона (было 2.30 / 2.60 / 2.90 / 3.20 / 3.50) — человек-маг на 31% быстрее среднего
      { mpCost: 12, multiplier: 2.07 },
      { mpCost: 13, multiplier: 2.34 },
      { mpCost: 14, multiplier: 2.61 },
      { mpCost: 15, multiplier: 2.88 },
      { mpCost: 17, multiplier: 3.15 },
    ],
    cooldown: 4, freezeChance: 20,   // v0.19.1: 30 → 20%
    getDesc: (lvl) => { const d = SKILLS.iceArrow.levels[lvl-1]; return `Ледяной удар на <span class="val">×${d.multiplier.toFixed(2)}</span>. Шанс <span class="val">${SKILLS.iceArrow.freezeChance}%</span> заморозить монстра (пропуск удара). MP: <span class="val">${d.mpCost}</span>. КД: ${SKILLS.iceArrow.cooldown} ATB.`; },
    getNextDesc: (lvl) => { if (lvl >= 5) return ''; const n = SKILLS.iceArrow.levels[lvl]; return `Следующий уровень: ×${n.multiplier.toFixed(2)}, MP: ${n.mpCost}`; }
  },
};

// ========================================================
//  ГИЛЬДЕЙСКИЕ УСИЛЕНИЯ
// ========================================================

const GUILD_BUFFS = {
  berserk: {
    id: 'berserk', name: 'Боевое безумие', iconKey: 'buffBerserk', iconPng: 'img/buffs/berserk.webp',
    price: BUFF_PRICE, duration: BUFF_DURATION,
    effects: { pAtkPercent: 4, mAtkPercent: 8, atbPercent: 5, pDefPercent: -4, mDefPercent: -8 },
    desc: 'Ярость берсерка: мощнее, но уязвимее.'
  },
  eloquence: {
    id: 'eloquence', name: 'Говорливость', iconKey: 'buffEloquence', iconPng: 'img/buffs/eloquence.webp',
    price: BUFF_PRICE, duration: BUFF_DURATION,
    effects: { atbPercent: 15 }, mageOnly: true,
    desc: 'Только для магических классов: ускоряет скорость каста.'
  },
  combat: {
    id: 'combat', name: 'Боевое усиление', iconKey: 'buffCombat', iconPng: 'img/buffs/combat.webp',
    price: BUFF_PRICE, duration: BUFF_DURATION,
    effects: { pAtkPercent: 6, pDefPercent: 6 },
    desc: 'Универсальное боевое усиление.'
  },
  accuracy: {
    id: 'accuracy', name: 'Меткость', iconKey: 'buffCombat', iconPng: 'img/buffs/accuracy.webp',
    price: BUFF_PRICE, duration: BUFF_DURATION,
    effects: { accuracyFlat: 5 },
    desc: 'Гильдейские маги накладывают чары точности. +5 к точности.'
  },
  shieldwall: {
    id: 'shieldwall', name: 'Расширить щит', iconKey: 'buffCombat', iconPng: 'img/buffs/shieldwall.webp',
    price: BUFF_PRICE, duration: BUFF_DURATION,
    effects: { blockFlat: 3 },
    desc: 'Укрепляет защиту щитом. +3% к шансу блока.'
  },
  // v0.29: стаи (battle-pack.js). Действуют не на статы, а на размер стаи и подкрепления.
  // Вместе не работают: покупка одного снимает другой.
  quietStep: {
    id: 'quietStep', name: 'Тихий шаг', iconKey: 'buffQuietStep', iconPng: 'img/buffs/quietStep.webp',
    price: BUFF_PRICE, duration: BUFF_DURATION,
    effects: {}, packMode: 'quiet', packRival: 'provoker',
    desc: 'Чары бесшумной поступи: стаи меньше, подмога почти не приходит.'
  },
  provoker: {
    id: 'provoker', name: 'Провокатор', iconKey: 'buffProvoker', iconPng: 'img/buffs/provoker.webp',
    price: BUFF_PRICE, duration: BUFF_DURATION,
    effects: {}, packMode: 'provoke', packRival: 'quietStep',
    desc: 'Чары вызова: стаи больше, подмога сбегается со всей округи.'
  },
  steadfastSeal: {
    id: 'steadfastSeal', name: 'Печать выдержки', iconPng: 'img/buffs/steadfastSeal.webp',
    town: 'ilgrad', price: BUFF_PRICE * 2, duration: BUFF_DURATION,
    effects: { preserveTurn: true },
    desc: 'Один раз за бой отменяет первое оглушение или сбивание шкалы хода от монстра.'
  },
  sixfoldSeal: {
    id: 'sixfoldSeal', name: 'Печать шести сил', iconPng: 'img/buffs/sixfoldSeal.webp',
    town: 'ilgrad', price: BUFF_PRICE * 2, duration: BUFF_DURATION,
    effects: { allStatsFlat: 5 },
    desc: 'Даёт +5 к силе, ловкости, телосложению, интеллекту, мудрости и духу.'
  },
  livingBloodSeal: {
    id: 'livingBloodSeal', name: 'Печать живой крови', iconPng: 'img/buffs/livingBloodSeal.webp',
    town: 'ilgrad', minLevel: 30, price: 100000, duration: BUFF_DURATION,
    effects: { hpRegenFlat: 20, hpRegenMaxHpPercent: 1 },
    desc: 'Восстанавливает здоровье в бою и вне боя.'
  },
};

function guildBuffHpRegenText(effects) {
  const parts = [];
  if (effects.hpRegenFlat) parts.push(`${effects.hpRegenFlat} HP`);
  if (effects.hpRegenMaxHpPercent) parts.push(`${effects.hpRegenMaxHpPercent}% от макс. HP`);
  return parts.length ? `+${parts.join(' + ')} в сек.` : '';
}

// ========================================================
//  ТАВЕРНЯ «КОЗЬЕ ВЫМЯ» — УСИЛЕНИЯ
// ========================================================

const TAVERN_BUFFS = {
  rest: {
    id: 'rest',
    name: 'Отдых',
    desc: 'Хорошо посидеть, отдохнуть от дороги. Опыт капает быстрее.',
    iconKey: 'tavernRest',
    iconPng: 'img/buffs/rest.webp',   // v0.30
    effect: 'xpPercent',
    value: TAVERN_XP_BONUS_PERCENT,
    duration: TAVERN_BUFF_DURATION,
    tooltip: '+10% к получаемому опыту. Таймеры складываются (максимум 12 часов).',
    ilgrad: {
      name: 'Благословение пути',
      desc: 'Перед вылазкой Таэлин разбирает с тобой маршрут и объясняет, на что смотреть за стеной. В дороге опыт приходит быстрее.',
    },
  },
  relax: {
    id: 'relax',
    name: 'Расслабон',
    desc: 'Поговорить, выпить, посмеяться. Дело спорится — умения растут быстрее.',
    iconKey: 'tavernRelax',
    iconPng: 'img/buffs/relax.webp',   // v0.30
    effect: 'profPercent',
    value: TAVERN_PROF_BONUS_PERCENT,
    duration: TAVERN_BUFF_DURATION,
    tooltip: '+10% шанс получить бонусный опыт владения за удар. Таймеры складываются (максимум 12 часов).',
    // v0.37: в Ильграде — муштра в Казармах у Таэлина (решение пользователя 16.11)
    ilgrad: {
      name: 'Муштра',
      desc: 'Таэлин гоняет по уставу, пока рука не начнёт делать всё сама. Голова потом догонит.',
    },
  },
};

// После падения Андервуда Таэлин выдаёт баффы таверны в Казармах.
const ILGRAD_BARRACKS = {
  emoji: '⚔',
  where: 'Казармы',
  owner: 'taelin',
  title: '⚔ КАЗАРМЫ · ПОДГОТОВКА',
};
function tavernInIlgrad() {
  const p = state.player;
  return !!p && (!!p.underwoodFallen || p.currentLocation === 'ilgrad');
}
function tavernBuffView(buff) {
  return (buff && buff.ilgrad && tavernInIlgrad()) ? Object.assign({}, buff, buff.ilgrad) : buff;
}
// Место Ильграда, где продаётся этот бафф (или null — в Андервуде).
function tavernBuffPlace(buff) {
  return (buff && buff.ilgrad && tavernInIlgrad()) ? ILGRAD_BARRACKS : null;
}
function tavernBuffName(buffId) {
  const b = tavernBuffView(TAVERN_BUFFS[buffId]);
  return b ? b.name : '';
}

// ========================================================
//  SVG-ИКОНКИ ДЛЯ БАФФОВ ТАВЕРНЫ
// ========================================================

const TAVERN_SVG = {
  tavernRest: `<svg viewBox="0 0 24 24" style="width:48px;height:48px;">
    <path d="M3 18 L3 14 Q3 12 5 12 L19 12 Q21 12 21 14 L21 18" fill="#5a3a1a" stroke="#e0be7a" stroke-width="1.5"/>
    <path d="M3 16 L21 16" stroke="#e0be7a" stroke-width="1"/>
    <rect x="4" y="9" width="7" height="4" rx="1" fill="#d0c8b0" stroke="#8a8070" stroke-width="1.2"/>
    <rect x="13" y="9" width="7" height="4" rx="1" fill="#d0c8b0" stroke="#8a8070" stroke-width="1.2"/>
    <path d="M3 18 L3 20 M21 18 L21 20" stroke="#8a6a3a" stroke-width="1.5" stroke-linecap="round"/>
  </svg>`,
  tavernRelax: `<svg viewBox="0 0 24 24" style="width:48px;height:48px;">
    <path d="M5 6 L14 6 L14 20 Q14 22 12 22 L7 22 Q5 22 5 20 Z" fill="#c89040" stroke="#e0be7a" stroke-width="1.5"/>
    <path d="M14 8 Q19 8 19 12 Q19 16 14 16" fill="none" stroke="#e0be7a" stroke-width="1.5"/>
    <ellipse cx="9.5" cy="6" rx="4.5" ry="1.5" fill="#f0e0a0" stroke="#e0be7a" stroke-width="1"/>
    <path d="M7 3 Q8 1 9.5 3 Q11 1 12 3" stroke="#fff" stroke-width="1" fill="none" opacity="0.7"/>
    <circle cx="7" cy="11" r="0.8" fill="#fff" opacity="0.6"/>
    <circle cx="12" cy="14" r="0.8" fill="#fff" opacity="0.6"/>
    <circle cx="8" cy="17" r="0.8" fill="#fff" opacity="0.6"/>
  </svg>`,
};
