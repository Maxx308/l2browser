// ========================================================
//  СИСТЕМЫ: БОЙ — АТАКА ИГРОКА
//  playerAttack(): скиллы, обычная атака, крит, пробитие,
//  стихии, отдача от оркских скиллов, лечение (v0.16).
//
//  НОВОЕ (v0.16):
//  + Добавлена поддержка лечебных скиллов (isHeal).
//  + Навык Дроу «Разряд» (discharge) — сбивает ATB, бьёт Молнией.
//  + Пассивка Дроу «Цепной разум» (chainMind) — шанс снизить КД.
// ========================================================

function applyChainMind(skillId, notes) {
  const data = getSkillData('chainMind');
  if (!data) return;
  const bonus = typeof subclassChainMindBonus === 'function' ? subclassChainMindBonus() : 0;
  // После гарантированного сокращения КД остаток усиливает шанс на второй ход.
  const chance = data.chance + (data.extraChance || 0) + bonus;
  const roll = Math.random() * 100;
  if (roll >= chance) return;
  const cut = roll < chance - 100 ? 2 : 1;
  const cooldowns = state.battle.skillCooldowns;
  cooldowns[skillId] = Math.max(0, (cooldowns[skillId] || 0) - cut);
  notes.push(`🧠 Цепной разум: КД −${cut}`);
  if (typeof subclassOnChainMind === 'function') subclassOnChainMind();
}

function getLifeXpMultiplier() {
  return 1 + (getSkillData('forestBlessing')?.lifeXpBonusPercent || 0) / 100;
}

// v0.35: опыт Жизни с «Благословением Леса». Дробная часть — шансом на +1
// (раньше Math.floor(1 × 1.5) = 1, и бонус меньше 100% не давал ничего).
function addLifeXP() {
  const mult = getLifeXpMultiplier();
  let n = Math.floor(mult);
  if (Math.random() < mult - n) n++;
  for (let i = 0; i < n; i++) addElementXP('life');
}

// v0.19.1: сила лечения (Исцеление эльфа-мага, Дыхание природы эльфа-воина).
// От маг. атаки × множитель навыка, усиливается магией Жизни и микстурой атаки.
function rollHealAmount(multiplier) {
  const p = state.player;
  const base = p.mAtk;
  const variance = Math.floor(base * 0.2);
  const raw = base + Math.floor(Math.random() * variance * 2) - variance;
  let heal = Math.floor(raw * multiplier);
  const lifeBonus = getElementDamageBonus('life');
  if (lifeBonus > 0) heal = Math.floor(heal * (1 + lifeBonus / 100));
  const mix = getMixtureAtkMult();
  if (mix > 1.0) heal = Math.floor(heal * mix);
  return Math.max(1, heal);
}

function playerAttack() {
  try {
    performPlayerAttack();
  } finally {
    finishHeroCardAction();
    finishT5Action();
  }
}

function performPlayerAttack() {
  // ---- v0.19: Руна вьюги взрывается в начале хода (ход не тратит) ----
  if (typeof tickBlizzardRune === 'function') tickBlizzardRune();
  // ---- v0.19: лук целится в самого раненого ----
  if (typeof updateBowFocus === 'function') updateBowFocus();

  const p = state.player;
  const m = getCurrentMonster();
  if (!m || m.hp <= 0) return;

  const idx = m.index;

  const weapon = p.equipment.weapon;
  const weaponCategory = weapon ? getWeaponCategory(weapon.name) : null;
  const weaponBonusPercent = weaponCategory ? getWeaponDamageBonus(weaponCategory) : 0;

  const monsterPDef = m.pDef || 0;
  const monsterMDef = m.mDef || 0;

  const mixtureAtkMult = getMixtureAtkMult();

  const critChance = getCritChance(weaponCategory);
  const critMult = getCritMultiplier(weaponCategory, m);

  const playerAcc = getPlayerAccuracy();
  let monsterEva = getMonsterEvasion(m);
  const confused = getDebuff('monster', 'confused', idx);
  if (confused && confused.evasionReduction) {
    monsterEva = monsterEva * (1 - confused.evasionReduction / 100);
  }
  const playerHit = rollHit(playerAcc, monsterEva) && !monsterTrueDodge(m);   // v0.36: бесплотные

  const skill = tryUseActiveSkill();
  if (typeof subclassOnHeroAction === 'function') subclassOnHeroAction(skill ? 'skill' : 'weapon', skill);   // v0.38: Песнь (Певец клинка)
  const data = skill ? getSkillData(skill.id) : null;
  if (state.battle.matka) matRemember(skill,data);
  beginT5Action(m, skill, data);
  beginHeroCardAction();
  if (skill) {
    // v0.19.1: Стихийный резонанс (Стихийный залп человека) — один Шар / Ледяная стрела без маны
    if ((skill.id === 'fireball' || skill.id === 'iceArrow') && getDebuff('player', 'resonance')) {
      removeDebuff('player', 'resonance');
      logCombat(`✦ Стихийный резонанс: ${skill.name} без маны!`, 'log-entry player-skill');
    } else {
      p.mp -= battleSkillManaCost(skill, data);
    }
    state.battle.skillCooldowns[skill.id] = skill.cooldown;

    // ---- v0.38: новые активки подклассов (subclass.js) ----
    if (skill.subclassId && typeof performSubclassActive === 'function' && performSubclassActive(skill, data)) return;
    // ---- v0.38: подкласс переопределяет навык целиком (Цветение, Падающая звезда, Росток, Кора) ----
    if (typeof subclassOverrideSkill === 'function' && subclassOverrideSkill(skill, data, m)) return;

    // ---- v0.19: МАССОВЫЕ НАВЫКИ — своя логика в battle-aoe.js ----
    if (skill.aoe && typeof performAoeSkill === 'function') {
      performAoeSkill(skill, data);
      return;
    }

    // ---- ОПЫТ ВЛАДЕНИЯ ЗА СКИЛЛЫ ----
    if (skill.id === 'powerStrike' || skill.id === 'doubleStrike' || skill.id === 'dwarfGreed') {
      if (weaponCategory) {
        addWeaponXP(weaponCategory);
        for (let bonusXP = tryBonusProficiencyXP(); bonusXP > 0; bonusXP--) { addWeaponXP(weaponCategory); logCombat(`🍺 Бонусный опыт владения!`, 'log-entry levelup'); }
      }
    } else if (skill.id === 'orcRage') {
      if (weaponCategory) {
        addWeaponXP(weaponCategory);
        for (let bonusXP = tryBonusProficiencyXP(); bonusXP > 0; bonusXP--) { addWeaponXP(weaponCategory); logCombat(`🍺 Бонусный опыт владения!`, 'log-entry levelup'); }
      }
      addElementXP('death');
      for (let bonusXP = tryBonusProficiencyXP(); bonusXP > 0; bonusXP--) { addElementXP('death'); logCombat(`🍺 Бонусный опыт стихии!`, 'log-entry levelup'); }
    } else if (skill.id === 'fireball' || skill.id === 'iceArrow' || skill.id === 'dwarfGreedMagic') {
      let elemId = (skill.id === 'iceArrow') ? 'ice' : 'fire';
      if (typeof subclassSpellElem === 'function') elemId = subclassSpellElem(skill.id, elemId);   // v0.38: свет / Смерть
      addElementXP(elemId);
      for (let bonusXP = tryBonusProficiencyXP(); bonusXP > 0; bonusXP--) { addElementXP(elemId); logCombat(`🍺 Бонусный опыт стихии!`, 'log-entry levelup'); }
    } else if (skill.id === 'spiritWrath') {
      addElementXP('death');
      for (let bonusXP = tryBonusProficiencyXP(); bonusXP > 0; bonusXP--) { addElementXP('death'); logCombat(`🍺 Бонусный опыт стихии!`, 'log-entry levelup'); }
    } else if (skill.id === 'discharge') {
      // Дроу: Разряд качает Молнию
      addElementXP('lightning');
      for (let bonusXP = tryBonusProficiencyXP(); bonusXP > 0; bonusXP--) { addElementXP('lightning'); logCombat(`🍺 Бонусный опыт стихии!`, 'log-entry levelup'); }
    }

    // ---- ВОИНСКИЕ СКИЛЛЫ ----
    if (skill.id === 'powerStrike' || skill.id === 'orcRage' || skill.id === 'doubleStrike' || skill.id === 'dwarfGreed') {
      const hits = skill.hits || 1;
      if (!playerHit && !(typeof subclassNeverMiss === 'function' && subclassNeverMiss(skill))) {   // v0.38: Прицельный выстрел не промахивается
        spawnFloatDamage('fighter-monster', 0, 'miss');
        logCombat(`⚔ ${skill.name} — промах.`, 'log-entry');
        const mixtureData = getActiveMixtureData();
        if (mixtureData && mixtureData.chargeType === 'playerAttacks') tickMixtureCharge(hits);   // v0.31: заряд на каждый замах
        if (skill.id === 'orcRage') {
          if (applySkillRecoil(skill, false)) { updateTopStatus(); updateBattleUI(); onPlayerDeath(); return; }
        }
        updateBattleUI(); checkHealPotion(); return;
      }
      const basePAtk = p.pAtk;
      const pierce = checkCrossbowPierce(weaponCategory, monsterPDef);
      // v0.31: одна строка на навык — «Двойной удар: 140 + 133 = 273», остальное припиской
      const notes = [];
      if (pierce.pierced) notes.push('🎯 пробитие');
      let deathBonus = 0;
      if (skill.id === 'orcRage') deathBonus = getElementDamageBonus('death');
      const gripBonus = getTwoHandGripBonus();   // v0.27: двуручный хват
      let totalDamage = 0, thornsTaken = 0;
      const parts = [];
      // v0.38: подкласс — множитель навыка (Добивание Егеря тратит Азарт)
      const skillMult = typeof subclassStrikeMult === 'function' ? subclassStrikeMult(skill, data, m, notes) : data.multiplier;
      for (let h = 0; h < hits; h++) {
        // v0.38: подкласс — к атаке удара прибавляется защита щита (Страж стены) или маг. атака (Храмовник)
        const hitAtk = basePAtk + (typeof subclassHitAtk === 'function' ? subclassHitAtk(skill.id, h) : 0);
        const variance = Math.floor(hitAtk * 0.2);
        let raw = hitAtk + Math.floor(Math.random() * variance * 2) - variance;
        let baseDmg = Math.max(1, raw - (typeof subclassStrikeDef === 'function' ? subclassStrikeDef(skill, pierce.effectivePDef, m) : pierce.effectivePDef));   // v0.38: Сокрушить, Клинок духов
        let dmg = Math.floor(baseDmg * skillMult);
        if (weaponBonusPercent > 0) dmg = Math.floor(dmg * (1 + weaponBonusPercent / 100));
        if (deathBonus > 0) dmg = Math.floor(dmg * (1 + deathBonus / 100));
        if (gripBonus > 0) dmg = Math.floor(dmg * (1 + gripBonus / 100));
        const swingMixtureMult = h === 0 ? mixtureAtkMult : getMixtureAtkMult(h);
        if (swingMixtureMult > 1) dmg = Math.floor(dmg * swingMixtureMult);
        const isCrit = Math.random() * 100 < critChance;
        if (isCrit) dmg = Math.floor(dmg * critMult);
        if (isCrit && typeof subclassOnCrit === 'function') subclassOnCrit(m);   // v0.38: Азарт / Метка Егеря
        dmg = withSkillFlat(Math.max(1, dmg));
        if (typeof subclassStrikeFlat === 'function') dmg += subclassStrikeFlat(skill, m);   // v0.38: Таран (% HP героя), Удар предков (% HP врага)
        if (typeof subclassOnWeaponHit === 'function') dmg += subclassOnWeaponHit(m);   // v0.38: Печать света, Равновесие
        dmg = applyWoundMult(m, dmg);   // v0.36.3: зарубка — последней, по этой цели
        dmg = monsterTagDmg(m, applyT5HitDamage(m, dmg, false), heroPhysKinds(weaponCategory).concat(skill.id === 'orcRage' ? ['death'] : []));   // v0.36: теги твари
        m.hp -= heroCardDamage(m, dmg); totalDamage += dmg;
        thornsTaken += monsterThorns(m, weaponCategory);   // v0.36: шипы
        spawnFloatDamage('fighter-monster', dmg, isCrit ? 'crit' : 'dmg');
        parts.push(dmg + (isCrit ? ' (крит!)' : ''));
        if (m.hp <= 0) break;
      }
      if (thornsTaken > 0) notes.push(`🌵 шипы −${thornsTaken} HP`);
      if (typeof subclassAfterStrike === 'function') notes.push(subclassAfterStrike(skill, m, parts.length, totalDamage));   // v0.38
      const dmgText = parts.length > 1 ? `${parts.join(' + ')} = ${totalDamage}` : parts[0];
      const mixtureData = getActiveMixtureData();
      if (mixtureData && mixtureData.chargeType === 'playerAttacks') tickMixtureCharge(parts.length);   // v0.31: заряд на каждый удар
      if (skill.id === 'orcRage') {
        // v0.19.1: убийство Яростью сокращает КД Кровавой жатвы
        const cut = data.harvestCdCut || 0;
        if (m.hp <= 0 && cut > 0 && p.learnedSkills.bloodHarvest && (state.battle.skillCooldowns.bloodHarvest || 0) > 0) {
          state.battle.skillCooldowns.bloodHarvest = Math.max(0, state.battle.skillCooldowns.bloodHarvest - cut);
          notes.push(`🩸 КД Кровавой жатвы −${cut}`);
        }
        logCombat(`🌑 ${skill.name}: ${dmgText}`, 'log-entry player-skill', notes.filter(Boolean).join(' · '));
        if (applySkillRecoil(skill, m.hp <= 0)) { updateTopStatus(); updateBattleUI(); if (m.hp <= 0) onMonsterDeath(m); onPlayerDeath(); return; }
      } else if (skill.id === 'doubleStrike') {
        if (m.hp <= 0 && typeof humanCycleOnKill === 'function') notes.push(humanCycleOnKill('doubleStrike'));
        logCombat(`⚔ ${skill.name}: ${dmgText}`, 'log-entry player-skill', notes.filter(Boolean).join(' · '));
      } else if (skill.id === 'dwarfGreed') {
        if (skill.greedMarkType) {
          // v0.19.1: метки складываются (до 5)
          const n = addGreedMark(m, m.hp > 0 ? (data.markTurns || skill.greedMarkTurns || 3) : 1, skill.greedMarkType);
          notes.push(`💰 метка${n > 1 ? ` ×${n}` : ''}`);
        }
        logCombat(`💰 Жадность: ${dmgText}`, 'log-entry player-skill', notes.filter(Boolean).join(' · '));
      } else {
        if (m.hp <= 0 && typeof humanCycleOnKill === 'function') notes.push(humanCycleOnKill('powerStrike'));
        logCombat(`⚔ ${skill.name}: ${dmgText}`, 'log-entry player-skill', notes.filter(Boolean).join(' · '));
      }
      if (m.hp > 0) tryApplyWeaponTrait(weaponCategory, weapon, 1, Math.round(totalDamage / Math.max(1, parts.length)));   // v0.36.3: от урона одного удара навыка
    }
    // ---- v0.36: лечение ранит мёртвых (сила как у лечения, защита не режет, Жизнь и теги — да) ----
    else if (skill.isHeal && healStrikeApplies(m)) {
      if (!playerHit) {
        spawnFloatDamage('fighter-monster', 0, 'miss');
        logCombat(`🌿 ${skill.name} — промах.`, 'log-entry');
      } else {
        const dmg = monsterTagDmg(m, applyT5HitDamage(m, rollHealAmount(data.multiplier), true), ['magic', 'life']);
        m.hp -= heroCardDamage(m, dmg);
        spawnFloatDamage('fighter-monster', dmg, 'magic');
        logCombat(`🌿 ${skill.name} обжигает мёртвого: ${dmg}`, 'log-entry player-magic');
        addLifeXP();
      }
      const mixtureData = getActiveMixtureData();
      if (mixtureData && mixtureData.chargeType === 'playerAttacks') tickMixtureCharge();
    }
    // ---- НОВОЕ (v0.16): ЛЕЧЕБНЫЕ СКИЛЛЫ ----
    else if (skill.isHeal) {
      // v0.19.1: магия Жизни усиливает лечение (rollHealAmount)
      // v0.38: через aoeHeal — чтобы лечение видели пассивки подклассов (Сок древа, Благодать, Живучесть…)
      const heal = aoeHeal(rollHealAmount(data.multiplier));
      if (heal <= 0) logCombat(`🌿 ${skill.name}: HP уже полное.`, 'log-entry');
      else logCombat(`🌿 ${skill.name}: +${heal} HP`, 'log-entry potion');
      addLifeXP();
      const mixtureData = getActiveMixtureData();
      if (mixtureData && mixtureData.chargeType === 'playerAttacks') tickMixtureCharge();
      updateTopStatus(); updateBattleUI(); checkHealPotion(); return;
    }
    // ---- НОВОЕ (v0.16): ДРОУ — РАЗРЯД (discharge) ----
    else if (skill.id === 'discharge') {
      if (!playerHit) {
        spawnFloatDamage('fighter-monster', 0, 'miss');
        logCombat(`⚡ ${skill.name} — промах.`, 'log-entry');
        const mixtureData = getActiveMixtureData();
        if (mixtureData && mixtureData.chargeType === 'playerAttacks') tickMixtureCharge();
        updateBattleUI(); checkHealPotion(); return;
      }
      
      let baseAtk = isMage() ? p.mAtk : p.pAtk;
      let defTarget = isMage() ? monsterMDef : monsterPDef;
      
      const variance = Math.floor(baseAtk * 0.2);
      let raw = baseAtk + Math.floor(Math.random() * variance * 2) - variance;
      let baseDmg = Math.max(1, raw - defTarget);
      let dmg = Math.floor(baseDmg * data.multiplier);
      
      const elemBonus = getElementDamageBonus('lightning');
      if (elemBonus > 0) dmg = Math.floor(dmg * (1 + elemBonus / 100));
      const gripB = getTwoHandGripBonus();   // v0.27: двуручный хват (у мага 0)
      if (gripB > 0) dmg = Math.floor(dmg * (1 + gripB / 100));
      if (mixtureAtkMult > 1.0) dmg = Math.floor(dmg * mixtureAtkMult);
      dmg = monsterTagDmg(m, applyT5HitDamage(m, withSkillFlat(Math.max(1, dmg)), true), ['magic', 'lightning']);   // v0.36: теги твари
      m.hp -= heroCardDamage(m, dmg);

      const mixtureData = getActiveMixtureData();
      if (mixtureData && mixtureData.chargeType === 'playerAttacks') tickMixtureCharge();
      
      // Сбиваем ATB монстра
      let atbReduction = data.atbReduction / 100;
      // v0.19.1: сбили шкалу стаи до нуля ИЛИ Разряд заряжен уворотом (Скорость молнии)
      const charged = !!getDebuff('player', 'stormCharge');
      if (charged) removeDebuff('player', 'stormCharge');
      const zeroed = charged || state.battle.monstersATB <= atbReduction || (typeof subclassDischargeParalyze === 'function' && subclassDischargeParalyze(m));   // v0.38: Статика — паралич гарантирован
      cutMonstersATB(atbReduction);   // v0.23: сбивает шкалу каждому мобу стаи
      if (zeroed && typeof onDischargeZeroed === 'function') onDischargeZeroed(m);
      
      spawnFloatDamage('fighter-monster', dmg, 'magic');
      const notes = [`ATB −${data.atbReduction}%`];

      // ---- Цепной разум (шанс снизить КД) ----
      applyChainMind(skill.id, notes);
      if (typeof subclassAfterDischarge === 'function') notes.push(subclassAfterDischarge(m, dmg));   // v0.38: Искра в клинке, Заряженный клинок
      logCombat(`⚡ ${skill.name}: ${dmg}`, 'log-entry player-magic', notes.filter(Boolean).join(' · '));
    }
    // ---- МАГИЧЕСКИЕ СКИЛЛЫ ----
    else if (skill.id === 'fireball' || skill.id === 'spiritWrath' || skill.id === 'iceArrow' || skill.id === 'dwarfGreedMagic') {
      if (!playerHit) {
        spawnFloatDamage('fighter-monster', 0, 'miss');
        logCombat(`✦ ${skill.name} — промах.`, 'log-entry');
        const mixtureData = getActiveMixtureData();
        if (mixtureData && mixtureData.chargeType === 'playerAttacks') tickMixtureCharge();
        if (skill.id === 'spiritWrath') {
          if (applySkillRecoil(skill, false)) { updateTopStatus(); updateBattleUI(); onPlayerDeath(); return; }
        }
        updateBattleUI(); checkHealPotion(); return;
      }
      const base = p.mAtk;
      const variance = Math.floor(base * 0.2);
      let raw = base + Math.floor(Math.random() * variance * 2) - variance;
      let baseDmg = Math.max(1, raw - monsterMDef);
      let dmg = Math.floor(baseDmg * data.multiplier);
      let elemId = 'fire';
      if (skill.id === 'iceArrow') elemId = 'ice';
      if (typeof subclassSpellElem === 'function') elemId = subclassSpellElem(skill.id, elemId);   // v0.38: Жрец — свет, Некромант — Смерть
      else if (skill.id === 'spiritWrath') elemId = 'death';
      const elemBonus = getElementDamageBonus(elemId);
      if (elemBonus > 0) dmg = Math.floor(dmg * (1 + elemBonus / 100));
      if (mixtureAtkMult > 1.0) dmg = Math.floor(dmg * mixtureAtkMult);
      dmg = withSkillFlat(Math.max(1, dmg));
      if (skill.id === 'spiritWrath') dmg += deathMagicMaxHpBonus(m, 1);   // v0.36: Гнев — % от макс. HP врага
      if (typeof subclassSpellDmg === 'function') dmg = subclassSpellDmg(skill, m, dmg);   // v0.38: Раскол, Кара по нежити
      dmg = monsterTagDmg(m, applyT5HitDamage(m, dmg, true), ['magic', elemId]);   // v0.36: теги твари
      m.hp -= heroCardDamage(m, dmg);
      const mixtureData = getActiveMixtureData();
      if (mixtureData && mixtureData.chargeType === 'playerAttacks') tickMixtureCharge();
      // v0.31: одна строка на навык, эффекты (заморозка, поджог, метка) — припиской
      if (typeof subclassSpellAfter === 'function' && subclassSpellAfter(skill, m, dmg)) {
        // v0.38: подкласс мага сам показал удар и наложил свои эффекты
      } else if (skill.id === 'spiritWrath') {
        // v0.19.1: комбо с Мором — каждый Гнев усиливает Гниение до конца боя
        if (typeof addRotWrathStack === 'function') addRotWrathStack();
        spawnFloatDamage('fighter-monster', dmg, 'magic');
        logCombat(`🌑 ${skill.name}: ${dmg}`, 'log-entry player-skill');
        if (applySkillRecoil(skill, m.hp <= 0)) { updateTopStatus(); updateBattleUI(); if (m.hp <= 0) onMonsterDeath(m); onPlayerDeath(); return; }
      } else if (skill.id === 'iceArrow') {
        spawnFloatDamage('fighter-monster', dmg, 'magic');
        let note = '';
        if (Math.random() * 100 < skill.freezeChance) {
          addDebuff('monster', 'freeze', idx, { turnsLeft: 1 });
          note = '❄ заморожен — пропустит удар';
        }
        logCombat(`❄ ${skill.name}: ${dmg}`, 'log-entry player-magic', note);
      } else if (skill.id === 'dwarfGreedMagic') {
        spawnFloatDamage('fighter-monster', dmg, 'magic');
        let note = '';
        if (skill.greedMarkType) {
          const n = addGreedMark(m, m.hp > 0 ? (data.markTurns || skill.greedMarkTurns || 3) : 1, skill.greedMarkType);   // v0.19.1: до 5 меток
          note = `💰 метка${n > 1 ? ` ×${n}` : ''}`;
        }
        logCombat(`💰 Жадность: ${dmg}`, 'log-entry player-skill', note);
      } else {
        spawnFloatDamage('fighter-monster', dmg, 'fire');
        const pureMAtk = Math.floor(5 + p.INT * 0.8);
        const burnDmg = Math.max(1, Math.floor(pureMAtk * (data.burnPercent / 100)));
        addDebuff('monster', 'burn', idx, { turnsLeft: skill.burnTurns, damage: burnDmg });
        logCombat(`🔥 ${skill.name}: ${dmg}`, 'log-entry player-skill', `🔥 поджог ${burnDmg} × ${skill.burnTurns} хода`);
      }
    }

    updateBattleUI();
    if (m.hp <= 0) { m.hp = 0; onMonsterDeath(m); return; }
    checkHealPotion();
    return;
  }

  // ---- ОБЫЧНЫЙ УДАР БЕЗ СКИЛЛА ----
  if (weaponCategory) {
    addWeaponXP(weaponCategory);
    for (let bonusXP = tryBonusProficiencyXP(); bonusXP > 0; bonusXP--) { addWeaponXP(weaponCategory); logCombat(`🍺 Бонусный опыт владения!`, 'log-entry levelup'); }
  }

  // v0.27: парное оружие — второй рукой бьёт вместе с первой (v0.31: микстура тратит 2 заряда, в логе «a + b»)
  const offhand = !isMage() ? getOffhandWeapon() : null;
  const swings = offhand ? 2 : 1;

  if (!playerHit) {
    spawnFloatDamage('fighter-monster', 0, 'miss');
    const icon = isMage() ? '✦' : '⚔';
    logCombat(`${icon} Промах.`, 'log-entry');
    const mixtureData = getActiveMixtureData();
    if (mixtureData && mixtureData.chargeType === 'playerAttacks') tickMixtureCharge(swings);
    updateBattleUI(); checkHealPotion(); return;
  }

  // v0.36: тварь с «мечом» парирует обычный физический удар (навыки — нет)
  if (!isMage() && tryMonsterParry(m)) {
    const mixtureData = getActiveMixtureData();
    if (mixtureData && mixtureData.chargeType === 'playerAttacks') tickMixtureCharge(swings);
    updateBattleUI(); checkHealPotion(); return;
  }

  // v0.31: одна строка на удар, особенности — припиской
  const notes = [];
  let dmg, logCls, logIcon, dmgType;
  if (isMage()) {
    const hasMana = p.mp >= MP_COST_PER_ATTACK;
    const base = p.mAtk;
    const variance = Math.floor(base * 0.2);
    let raw = base + Math.floor(Math.random() * variance * 2) - variance;
    let baseDmg = Math.max(1, raw - monsterMDef);
    dmg = baseDmg;
    if (!hasMana) { dmg = Math.floor(dmg * 0.5); notes.push('мало маны — слабый удар'); }
    else { p.mp -= MP_COST_PER_ATTACK; }
    logCls = 'log-entry player-magic'; logIcon = '✦'; dmgType = 'magic';
  } else {
    const pierce = checkCrossbowPierce(weaponCategory, monsterPDef);
    if (pierce.pierced) notes.push('🎯 пробитие');
    const base = p.pAtk + (p.offhandPAtk || 0);   // v0.27: парное — +40% атаки второй руки (только обычный удар)
    const variance = Math.floor(base * 0.2);
    let raw = base + Math.floor(Math.random() * variance * 2) - variance;
    let baseDmg = Math.max(1, raw - pierce.effectivePDef);
    dmg = baseDmg;
    logCls = 'log-entry player'; logIcon = '⚔'; dmgType = 'dmg';
  }

  const offhandShare = offhand && p.offhandPAtk > 0 ? p.offhandPAtk / (p.pAtk + p.offhandPAtk) : 0;
  const offhandMixtureMult = offhandShare ? getMixtureAtkMult(1) : 1;
  const attackMixtureMult = mixtureAtkMult + (offhandMixtureMult - mixtureAtkMult) * offhandShare;
  if (weaponBonusPercent > 0) dmg = Math.floor(dmg * (1 + weaponBonusPercent / 100));
  if (attackMixtureMult > 1) dmg = Math.floor(dmg * attackMixtureMult);
  // ---- v0.19: кинжал — добивание раненого ----
  const execMult = (!isMage() && typeof getExecuteMult === 'function') ? getExecuteMult(m, weaponCategory) : 1;
  if (execMult > 1) dmg = Math.floor(dmg * execMult);
  const isCrit = Math.random() * 100 < critChance;
  if (isCrit) dmg = Math.floor(dmg * critMult);
  dmg = Math.max(1, dmg);
  if (isCrit && typeof subclassOnCrit === 'function') subclassOnCrit(m);   // v0.38: Азарт / Метка Егеря
  if (!isMage() && typeof subclassOnWeaponHit === 'function') {   // v0.38: Печать света, Равновесие
    const light = subclassOnWeaponHit(m);
    if (light > 0) { dmg += light; notes.push(`✴ свет +${light}`); }
  }
  // ---- v0.19: топор / копьё — удар задевает второго ----
  const cleave = (!isMage() && typeof planWeaponCleave === 'function') ? planWeaponCleave(weaponCategory, m) : null;
  const fullDmg = dmg;
  if (cleave && cleave.mainMult < 1) dmg = Math.max(1, Math.floor(dmg * cleave.mainMult));
  dmg = applyWoundMult(m, dmg);   // v0.36.3: зарубка своей цели; вторая цель считает свою (applyWeaponCleave)
  dmg = monsterTagDmg(m, applyT5HitDamage(m, dmg, isMage()), isMage() ? ['magic'] : heroPhysKinds(weaponCategory));   // v0.36: теги твари
  m.hp -= heroCardDamage(m, dmg);
  const thorns = monsterThorns(m, weaponCategory);   // v0.36: шипы
  if (thorns > 0) notes.push(`🌵 шипы −${thorns} HP`);
  // Парное: показываем вклад каждой руки (по доле атаки второй руки в общей).
  // v0.38: и на арене — две цифры, два попадания (урон тот же, это только показ).
  let dmgText = String(dmg);
  let offPart = 0;
  if (offhandShare) {
    const off = Math.round(dmg * offhandShare * offhandMixtureMult / attackMixtureMult);
    if (off >= 1 && off < dmg) { offPart = off; dmgText = `${dmg - off} + ${off} = ${dmg}`; }   // слабая вторая рука (+0) — одним числом
  }
  if (offPart > 0) {
    spawnFloatDamage('fighter-monster', dmg - offPart, isCrit ? 'crit' : dmgType);
    spawnFloatDamage('fighter-monster', offPart, isCrit ? 'crit' : dmgType);
  } else {
    spawnFloatDamage('fighter-monster', dmg, isCrit ? 'crit' : dmgType);
  }
  if (isCrit) dmgText += ' (крит!)';
  if (execMult > 1) notes.push('добивание');
  logCombat(`${logIcon} Удар: ${dmgText}`, logCls, notes.join(' · '));
  if (cleave) applyWeaponCleave(m, cleave, fullDmg * cleave.secondMult);

  const mixtureData = getActiveMixtureData();
  if (mixtureData && mixtureData.chargeType === 'playerAttacks') tickMixtureCharge(swings);
  if (m.hp > 0) tryApplyWeaponTrait(weaponCategory, weapon, 1, dmg);   // v0.36.3: фишки считаются от урона удара
  // v0.27: фишки второго оружия — с половинным шансом
  if (offhand && m.hp > 0) tryApplyWeaponTrait(getWeaponCategory(offhand.name), offhand, DUAL_WIELD_TRAIT_MULT, dmg);
  if (m.hp <= 0) { m.hp = 0; onMonsterDeath(m); }
  checkHealPotion();
  updateBattleUI();
}
