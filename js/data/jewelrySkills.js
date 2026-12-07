// Прибавки за каждый ранг сверх того, что можно выучить у наставника.
// Обычные ранги используют свои данные, цены маны и перезарядки сохраняются.
const T5_JEWELRY_SKILL_STEPS = {
  powerStrike: { multiplier: 0.15 },
  whirlwind: { multiplier: 0.08 },
  doubleStrike: { multiplier: 0.06 },
  orcRage: { multiplier: 0.15 },
  bloodHarvest: { multiplier: 0.08 },
  natureHeal: { multiplier: 0.15 },
  thornWhirl: { multiplier: 0.08 },
  discharge: { multiplier: 0.13 },
  sparkSlash: { multiplier: 0.08 },
  dwarfGreed: { multiplier: 0.08 },
  frostQuake: { multiplier: 0.07 },
  fireball: { multiplier: 0.14 },
  iceArrow: { multiplier: 0.15 },
  elementalVolley: { multiplier: 0.06 },
  spiritWrath: { multiplier: 0.16 },
  pestilence: { dotPercent: 2 },
  heal: { multiplier: 0.15 },
  lifeDrain: { multiplier: 0.12 },
  chainLightning: { multiplier: 0.1 },
  dwarfGreedMagic: { multiplier: 0.14 },
  blizzardRune: { multiplier: 0.09 },

  resilience: { pDefPercent: 1, maxHpPercent: 1 },
  weaponMasterW: { pAtkPercent: 1, pAtkFlat: 1 },
  weaponMasterM: { mAtkPercent: 1, mAtkFlat: 1 },
  manaRegen: { mpRegenInBattle: 0.1 },
  experience: { xpBonusPercent: 1 },
  rest: { hpRegenOutBonus: 0.25 },
  meditation: { mpRegenOutBonus: 0.25 },
  orcBlood: { hpRegenInBattle: 0.1 },
  ironSkin: { flatDamageReduce: 0.25 },
  shamanWisdom: { maxMpPercent: 1, mAtkFlat: 1 },
  forestBlessing: { lifeXpBonusPercent: 5 },
  grace: { evasionBonus: 1 },
  fastPrayer: { atbPercent: 1 },
  lightningSpeed: { value: 3 },
  chainMind: { chance: 3 },
  stoneSkin: { flatDamageReduce: 0.25 },
  dwarfFortitude: { pDefPercent: 1, maxHpPercent: 1 },
  runeKnowledge: { maxMpPercent: 1, mAtkFlat: 1 },

  wgHoldLine: { cut: 2 },
  jgMark: { bonus: 1 },
  tpSeal: { pct: 2 },
  elLightning: { multiplier: 0.12 },
  prBlessing: { cut: 1 },
  nmRaise: { power: 3 },
  rkTrance: { heal: 0.2 },
  bkFrenzy: { dmg: 2 },
  chAncestor: { wolf: 1, bear: 1 },
  hxCurse: { base: 2 },
  hlWarpaint: { dmg: 1 },
  smTotem: { power: 5 },
  tgRoot: { share: 2 },
  pfLeaves: { multiplier: 0.04 },
  bsWind: { atb: 2 },
  sgStarfall: { multiplier: 0.12 },
  gkGift: { heal: 1 },
  drSpirit: { power: 5 },
  sgArmor: { cut: 1 },
  asStep: { dmg: 1 },
  swDouble: { pct: 2 },
  scStormFront: { pct: 4 },
  dwHaste: { atb: 2 },
  slMother: { power: 4 },
  swlClose: { mult: 0.12 },
  hmAnvil: { mult: 0.1, full: 0.16 },
  prVein: { mpCost: -1 },
  fmBellows: { dmg: 1 },
  rmInscribe: { regen: 0.1 },
  scSummon: { power: 4 },
};

const T5_JEWELRY_SKILL_MILESTONES = { active: 15, passive: 25 };
const T5_JEWELRY_SKILL_CAP = 2;

function getJewelrySkillPool(player, type, excludeId) {
  return Object.keys(T5_JEWELRY_SKILL_STEPS).filter(id => {
    const skill = SKILLS[id];
    return id !== excludeId && skill?.type === type && isSkillAvailableForPlayer(skill, player);
  });
}

function rollJewelrySkill(pool) {
  return pool[Math.floor(Math.random() * pool.length)];
}

function getJewelrySkillMilestone(item, level) {
  if (getItemTier(item) !== 5) return null;
  const type = Object.keys(T5_JEWELRY_SKILL_MILESTONES).find(key => T5_JEWELRY_SKILL_MILESTONES[key] === level);
  const skill = SKILLS[item.jewelrySkills?.[type]];
  if (!skill || skill.type !== type) return null;
  return { key: `jewelrySkill_${type}`, value: 1, label: `${skill.name} +1 ранг` };
}

function getEffectiveSkillLevel(skillId, player = state.player) {
  const learned = player.learnedSkills?.[skillId] || 0;
  const skill = SKILLS[skillId];
  if (!learned || !skill || !T5_JEWELRY_SKILL_STEPS[skillId] || !isSkillAvailableForPlayer(skill, player)) return learned;
  const threshold = T5_JEWELRY_SKILL_MILESTONES[skill.type];
  const bonus = JEWELRY_SLOTS.filter(slot => {
    const item = player.equipment?.[slot];
    return getItemTier(item) === 5 && item.jewelrySkills?.[skill.type] === skillId && item.refineLevel >= threshold;
  }).length;
  return learned + Math.min(T5_JEWELRY_SKILL_CAP, bonus);
}

function getSkillRankData(skill, rank) {
  if (!skill || rank < 1) return null;
  const normal = skill.levels[rank - 1];
  if (normal) return normal;
  const steps = T5_JEWELRY_SKILL_STEPS[skill.id];
  const last = skill.levels.at(-1);
  if (!steps || !last) return null;
  const extra = Math.min(T5_JEWELRY_SKILL_CAP, rank - skill.levels.length);
  const data = { ...last };
  // У Следопыта «Дыхание природы» заменено умением без множителя.
  const increments = skill.id === 'natureHeal' && !Number.isFinite(last.multiplier) ? { mpCost: -1 } : steps;
  for (const [stat, step] of Object.entries(increments)) {
    if (Number.isFinite(last[stat])) data[stat] = Math.max(0, Math.round((last[stat] + step * extra) * 100) / 100);
  }
  return data;
}
