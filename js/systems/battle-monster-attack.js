// ========================================================
//  СИСТЕМЫ: БОЙ — АТАКА МОНСТРА
//  monsterAttack(attacker): блок, уворот, маг/физ, яд, крепость.
//
//  НОВОЕ (v0.16): Навыки Дроу.
//  + Наследие Грозы (stormLegacy) — ответный урон Молнией.
//  + Скорость молнии (lightningSpeed) — +100% ATB при увороте.
// ========================================================

// v0.36: ход твари — один удар или навык из нескольких (battle-monster-kit.js).
function monsterAttack(attacker) {
  if (!attacker) return;
  if (monsterTagsOnTurn(attacker)) return;   // v0.36: Трус сбежал, Плач
  if (typeof subclassOnMonsterAct === 'function') { subclassOnMonsterAct(attacker); if (attacker.hp <= 0 || !state.battle.active) return; }   // v0.38: Ломота
  if (attacker.part) return matTurn(attacker);
  if (shapeshifterTransform(attacker)) return;
  monsterManaTurn(attacker);   // v0.36: заклинание стоит маны
  const skill = monsterKitPickSkill(attacker);
  if (skill?.summon) {
    packSummonMonsters(attacker, skill);
    return;
  }
  if (skill?.weakPct || skill?.bondTurns) {
    monsterKitCastLichSupport(attacker, skill);
    return;
  }
  if (skill?.area) {
    for (const ally of alliesList()) allyTakeHit(ally, attacker, skill);
  }
  if (skill?.healPct) {
    const heal = Math.floor(attacker.maxHp * skill.healPct);
    attacker.kitHealUsed = true;
    attacker.hp += heal;
    spawnFloatDamage('fighter-monster', heal, 'heal', { mon: attacker });
    logCombat(`${skill.icon} ${attacker.name} применяет «${skill.name}» и восстанавливает ${heal} HP.`, 'log-entry monster');
    updateBattleUI();
    return;
  }
  if (skill?.weapons) {
    monsterWeaponRaid(attacker, skill);
    return;
  }
  const hits = (skill && skill.hits) || 1;
  let landed = 0;
  for (let i = 0; i < hits; i++) {
    if (attacker.hp <= 0 || state.player.hp <= 0 || !state.battle.active) break;
    attacker.kitLastHit = 0;
    monsterStrike(attacker, skill);
    landed += attacker.kitLastHit || 0;
  }
  if (skill) monsterKitAfterSkill(attacker, skill, landed);
}

const CREW_RAID_WEAPON_NAMES = {
  axes: 'Топор', spears: 'Копьё', swords: 'Меч', maces: 'Дубина', daggers: 'Кинжал',
};

function monsterWeaponRaid(attacker, skill) {
  const details = [];
  const effects = new Set();
  const defenseShare = 1 / skill.weapons.length;
  let damage = 0;
  let landed = 0;
  let blocked = 0;
  let thornAbsorbed = 0;
  const previousBatch = combatLogBatch;
  try {
    for (const weapon of skill.weapons) {
      if (attacker.hp <= 0 || state.player.hp <= 0 || !state.battle.active) break;
      const lines = combatLogBatch = [];
      const result = { damage: 0, landed: false, blocked: false, effects, defenseShare };
      attacker.kitLastHit = 0;
      monsterStrike(attacker, { weapon, mult: skill.mult }, result);
      damage += result.damage;
      landed += Number(result.landed);
      blocked += Number(result.blocked);
      thornAbsorbed += result.thornAbsorbed || 0;
      const label = CREW_RAID_WEAPON_NAMES[weapon];
      details.push(`${label}: ${lines.join(' · ') || (result.landed ? result.damage + ' урона' : 'удар отражён')}`);
    }
  } finally {
    combatLogBatch = previousBatch;
  }
  if (!details.length) return;
  const notes = [...effects];
  if (blocked) notes.push(`блоков: ${blocked}`);
  const suffix = notes.length ? ' · ' + notes.join(', ') : '';
  logCombat(`⚔ ${attacker.name} · ${skill.name} — ${damage} урона · ${landed} из ${skill.weapons.length} попали${suffix}`,
    'log-entry monster', null, null, details);
  if (damage > 0) spawnFloatDamage('fighter-player', damage, 'dmg');
  if (reflectT5Thorns(attacker, thornAbsorbed)) updateBattleUI();
}

function reflectT5Thorns(monster, absorbed) {
  const b = state.battle;
  const p = state.player;
  if (!p.t5SetEffects?.thornReflect || !b.active || p.hp <= 0 || monster.hp <= 0 || absorbed <= 0) return false;
  const stacks = getDebuff('monster', 't5Thorns', monster.index)?.stacks || 0;
  addDebuff('monster', 't5Thorns', monster.index, { stacks: stacks + 1 });
  const damage = Math.floor(absorbed * (1 + stacks * 0.5));
  if (damage <= 0) return false;
  const hit = aoeApply([{ m: monster, dmg: damage, miss: false, type: 'dmg', fx: 'slash-green' }]);
  logCombat('🌵 Застрявшие шипы наносят ' + hit.total + ' урона. Стаки ×' + (stacks + 1) + '.', 'log-entry player-skill');
  return monster.hp <= 0;
}

function monsterStrike(attacker, skill, raidHit) {
  const p = state.player;
  const m = attacker;
  if (!m || m.hp <= 0 || p.hp <= 0) return;

  // ---- Блок ----
  if (typeof subclassTryEvade === 'function' && subclassTryEvade(m)) return;   // v0.38: Ускользнуть (Егерь)
  if (!skill?.area && typeof alliesTryIntercept === 'function' && alliesTryIntercept(m, skill)) { updateBattleUI(); return; }   // v0.38: удар ушёл в слугу
  const blockChance = p.blockChance + (typeof subclassBlockBonus === 'function' ? subclassBlockBonus() : 0);   // v0.38: Глухая оборона
  if (blockChance > 0 && Math.random() * 100 < blockChance) {
    if (raidHit) raidHit.blocked = true;
    else spawnFloatDamage('fighter-player', 0, 'block');
    logCombat(`🛡 Блок! Удар поглощён.`, 'log-entry block');
    if (typeof wallguardRetort === 'function') wallguardRetort(m, 'block');   // v0.38: Ответ щита
    updateBattleUI();
    return;
  }

  // ---- Точность / уворот ----
  // v0.19: опутанный шипами (Терновый вихрь эльфа) бьёт менее точно.
  const entangleMult = (typeof getEntangleAccMult === 'function') ? getEntangleAccMult(m) : 1;
  const monsterAcc = getMonsterAccuracy(m) * entangleMult;
  const playerEva = getPlayerEvasion(m);   // v0.19.1: перевес в уровнях — максимум 3
  const ghosts = equippedCardCount('weeper');
  const monsterHit = (!ghosts || Math.random() < 0.99 ** ghosts) &&
    rollHit(monsterAcc, playerEva, MONSTER_MIN_HIT_CHANCE);   // v0.27: уворот не выше 65%
  if (entangleMult < 1 && typeof tickEntangle === 'function') tickEntangle(m);

  if (!monsterHit) {
    if (!raidHit) spawnFloatDamage('fighter-player', 0, 'dodge');
    logCombat(`💨 ${p.name} уворачивается от ${m.name}.`, 'log-entry');

    // ---- НОВОЕ (v0.16): Скорость молнии (lightningSpeed) ----
    // v0.23: +10–100% ATB по уровню; перебор сверх 100% — на следующий ход;
    //        после срабатывания — перезарядка 2 хода героя (дебафф lsCooldown).
    const lsData = getSkillData('lightningSpeed');
    if (lsData && !getDebuff('player', 'lsCooldown')) {
      const bonus = (lsData.value || 0) / 100;
      const b = state.battle;
      const total = (b.playerATB || 0) + bonus;
      if (total > 1) {
        b.playerATB = 1;
        b.atbCarry = Math.min(0.99, (b.atbCarry || 0) + (total - 1));
      } else {
        b.playerATB = total;
      }
      addDebuff('player', 'lsCooldown', { turnsLeft: SKILLS.lightningSpeed.cooldown || 2 });
      const carryTxt = b.atbCarry > 0 ? ` Ход сразу, и ещё ${Math.round(b.atbCarry * 100)}% на следующий.` : '';
      logCombat(`⚡ Скорость молнии! ATB +${lsData.value}%.${carryTxt}`, 'log-entry player-skill');
      spawnFloatDamage('fighter-player', 0, 'magic', { text: `+${lsData.value}% ⚡` });
      // v0.19.1: уворот заряжает следующий Разряд — он гарантированно парализует
      if (p.learnedSkills.discharge && !getDebuff('player', 'stormCharge')) {
        addDebuff('player', 'stormCharge', { turnsLeft: 1 });
        logCombat(`⚡ Заряд молнии: следующий Разряд парализует цель.`, 'log-entry player-skill');
      }
    }

    updateTopStatus();
    updateBattleUI();
    return;
  }

  // v0.36: полумагический монстр — каждый удар либо магия, либо физика.
  // Без маны магическая тварь бьёт телом (monsterManaTurn).
  const attackType = skill?.attackType || m.attackType;
  const hitIsMagic = !m.mpDry && (attackType === 'magic' || (attackType === 'hybrid' && Math.random() < 0.5));

  // ---- v0.19: меч — парирование физического удара ----
  if (!hitIsMagic && typeof tryWeaponParry === 'function' && tryWeaponParry(m, !!raidHit)) {
    updateTopStatus();
    updateBattleUI();
    return;
  }

  // ---- Урон ----
  const base = m.mpDry ? Math.floor(m.atk * MONSTER_DRY_ATK_MULT) : m.atk;
  const variance = Math.floor(base * 0.3);
  let raw = base + Math.floor(Math.random() * variance * 2) - variance;
  raw = monsterKitRaw(m, skill, raw);   // v0.36: навык, зарубки на герое, добивание
  raw = monsterTagRaw(m, raw);          // v0.36: Стайный, Свирепый, Злопамятный, Осадный
  // Штраф применяется после навыков и тегов, до вычета защиты.
  const penalty = state.battle.breakthrough ? 0 : huntPenaltyPercent(p, hitIsMagic);
  raw = Math.floor(raw * (100 + penalty) / 100);
  const armorLeft = 1 - (m.armorIgnore || 0);   // v0.36: Острый
  let dmg;
  if (raidHit) raidHit.landed = true;

  const mixtureDefMult = getMixtureDefMult(hitIsMagic);
  const mixtureInfo = mixtureDefMult < 1
    ? ` (${hitIsMagic ? 'оберег' : 'крепость'} −${Math.round((1 - mixtureDefMult) * 100)}%)`
    : '';
  // v0.20: «Защита» в ручном режиме режет и физику, и магию
  const guardMult = typeof getGuardMult === 'function' ? getGuardMult() : 1;
  const guardInfo = guardMult < 1 ? ` (защита −${GUARD_DAMAGE_CUT}%)` : '';
  // v0.27: стойка щита — −8% ко всему входящему урону
  const stanceMult = getShieldStanceMult();
  // v0.38: подкласс — Глухая оборона, Последний рубеж
  const scMult = typeof subclassDamageTakenMult === 'function' ? subclassDamageTakenMult(m, hitIsMagic) : 1;
  const scInfo = scMult < 1 ? ` (оборона −${Math.round((1 - scMult) * 100)}%)` : '';
  // ---- Мана-щит (Шёлковая мантия +10): v0.34.1 — режет и основной удар, и крит, и стихию
  //      (manaShieldAbsorb в battle-effects.js сразу списывает MP). rawHit — удар до щита: от него считается крит.
  let msAbsorbed = 0;
  let rawHit = 0;
  let thornAbsorbed = 0;
  const gear = p.t5SetEffects;
  const vulnerability = 1 + (gear?.directVulnerability || 0) / 100;
  const challengeMult = 1 + (getDebuff('player', 'knightChallenge')?.bonusPct || 0) / 100;
  const flatReduce = !hitIsMagic || gear?.magicAbsorb
    ? Math.ceil(typeof subclassFlatReduce === 'function' ? subclassFlatReduce(p.flatDamageReduce || 0) : (p.flatDamageReduce || 0))
    : 0;

  if (hitIsMagic) {
    const afterArmor = Math.max(1, raw - Math.floor(p.mDef * 0.5 * armorLeft));
    dmg = Math.max(1, afterArmor - flatReduce);
    if (gear?.thornReflect) thornAbsorbed = (afterArmor - dmg) * T5_THORN_MAGIC_REFLECT_PERCENT / 100;
    if (mixtureDefMult < 1) dmg = Math.max(1, Math.floor(dmg * mixtureDefMult));
    if (stanceMult < 1) dmg = Math.max(1, Math.floor(dmg * stanceMult));
    if (guardMult < 1) dmg = Math.max(1, Math.floor(dmg * guardMult));
    if (scMult < 1) dmg = Math.max(1, Math.floor(dmg * scMult));
    rawHit = Math.floor(dmg * challengeMult * vulnerability);
    { const sh = manaShieldAbsorb(rawHit); dmg = sh.hp; msAbsorbed += sh.mp; }
    p.hp -= dmg;
    spawnFloatDamage('fighter-player', dmg, 'magic');
    logCombat(`✦ ${m.name} бьёт магией на ${dmg} урона.${mixtureInfo}${guardInfo}${scInfo}`, 'log-entry magic');
  } else {
    const armor = Math.floor(p.pDef * 0.3 * armorLeft);
    const share = raidHit ? raidHit.defenseShare : 1;
    dmg = Math.floor(Math.max(1, raw - (armor + flatReduce) * share));
    if (gear?.thornReflect) thornAbsorbed = Math.floor(Math.max(1, raw - armor * share)) - dmg;
    if (mixtureDefMult < 1.0) dmg = Math.max(1, Math.floor(dmg * mixtureDefMult));
    if (stanceMult < 1) dmg = Math.max(1, Math.floor(dmg * stanceMult));
    if (guardMult < 1) dmg = Math.max(1, Math.floor(dmg * guardMult));
    if (scMult < 1) dmg = Math.max(1, Math.floor(dmg * scMult));
    rawHit = Math.floor(dmg * challengeMult * vulnerability);
    { const sh = manaShieldAbsorb(rawHit); dmg = sh.hp; msAbsorbed += sh.mp; }
    p.hp -= dmg;
    if (!raidHit) spawnFloatDamage('fighter-player', dmg, 'dmg');
    const reduceInfo = (flatReduce > 0 ? ` (щит/шкура -${flatReduce})` : '') + (stanceMult < 1 ? ` (стойка −${SHIELD_STANCE_DAMAGE_CUT}%)` : '');
    logCombat(`🩸 ${m.name} наносит ${dmg} урона.${reduceInfo}${mixtureInfo}${guardInfo}${scInfo}`, 'log-entry monster');
  }

  const chargeType = hitIsMagic ? 'enemyMagicAttacks' : 'enemyAttacks';
  if (getActiveMixtureData()?.chargeType === chargeType) tickMixtureCharge();

  // ========================================================
  //  ФИШКИ МОНСТРА
  // ========================================================
  const traits = skill?.noWeapon ? null : skill?.weapon ? monsterWeaponTraits(skill.weapon) : m.traits;
  const chanceMult = m.traitChanceMult || 1.0;
  let hitDamageForBleed = dmg;
  monsterKitOnHit(m, skill, dmg, chanceMult, raidHit?.effects);   // v0.36: зарубка, вторые цели
  monsterTagOnHit(m);                           // v0.36: Вор

  // Кинжалы используют собственный крит. Магические удары не критуют.
  let monsterCrit = false;   // v0.38: Ответ щита — в конце удара
  if (!hitIsMagic) {
    const critChance = (traits?.critChance ?? 10) * chanceMult;
    if (Math.random() * 100 < critChance) {
      const critMult = traits?.critMult ?? 1.8;
      const sh = manaShieldAbsorb(Math.floor(rawHit * (critMult - 1)));   // v0.34.1: крит — от удара до щита, щит режет и его
      const bonus = sh.hp; msAbsorbed += sh.mp;
      p.hp -= bonus; hitDamageForBleed += bonus;
      if (raidHit) raidHit.effects.add('крит');
      else spawnFloatDamage('fighter-player', bonus, 'crit');
      logCombat(`⚔ КРИТ! ${m.name} наносит дополнительно ${bonus} урона!`, 'log-entry monster');
      monsterCrit = true;
    }
  }

  // ---- 2. СТИХИЯ (Жаба) ----
  if (traits && traits.elementChance && !m.mpDry) {
    const elementChance = traits.elementChance * chanceMult;
    if (Math.random() * 100 < elementChance) {
      const elements = ['fire', 'ice', 'lightning'];
      const elemId = elements[Math.floor(Math.random() * elements.length)];
      const bonusPercent = traits.elementBonusPercent || 30;
      const sh = manaShieldAbsorb(Math.max(1, Math.floor(m.atk * (raidHit ? skill.mult : 1) * (bonusPercent / 100) * guardMult * stanceMult * scMult * vulnerability)));   // v0.34.1: щит режет и стихию
      const elemDmg = sh.hp; msAbsorbed += sh.mp;
      p.hp -= elemDmg; hitDamageForBleed += elemDmg;
      const icon = elemId === 'fire' ? '🔥' : elemId === 'ice' ? '❄' : '⚡';
      const elemName = (typeof ELEMENTS !== 'undefined' && ELEMENTS[elemId]) ? ELEMENTS[elemId].name : elemId;
      const dmgType = elemId === 'fire' ? 'fire' : (elemId === 'ice' ? 'magic' : 'magic');
      if (raidHit) raidHit.effects.add(elemName.toLowerCase());
      else spawnFloatDamage('fighter-player', elemDmg, dmgType);
      logCombat(`${icon} ${m.name}: стихия «${elemName}» — +${elemDmg} урона!`, 'log-entry monster');
    }
  }

  // ---- 3. КРОВОТЕЧЕНИЕ (Волк) ----
  if (traits && traits.bleedChance) {
    const bleedChance = traits.bleedChance * chanceMult;
    if (Math.random() * 100 < bleedChance) {
      raidHit?.effects.add('кровотечение');
      const divisor = traits.bleedDamageDivisor || 6;
      const bleedDmg = Math.max(1, Math.floor(hitDamageForBleed / divisor));
      const turns = traits.bleedTurns || 3;
      const existing = getDebuff('player', 'bleed');
      if (existing) {
        existing.damage = Math.max(existing.damage || 0, bleedDmg);
        existing.turnsLeft = turns;
      } else {
        addDebuff('player', 'bleed', { damage: bleedDmg, turnsLeft: turns });
      }
      logCombat(`🩸 ${m.name} ранил вас — кровотечение! ${bleedDmg}/ход, ${turns} хода.`, 'log-entry loss');
    }
  }

  // ---- 4. ОГЛУШЕНИЕ (Энт) ----
  if (traits && traits.stunChance) {
    const stunChance = traits.stunChance * chanceMult;
    const unmovable = typeof subclassPlayerUnmovable === 'function' && subclassPlayerUnmovable();
    if (Math.random() * 100 < stunChance && !unmovable && !tryUseSteadfastSeal('отменила оглушение')) {
      raidHit?.effects.add('оглушение');
      const turns = traits.stunTurns || 1;
      const existing = getDebuff('player', 'stun');
      if (existing) { existing.turnsLeft = Math.max(existing.turnsLeft || 0, turns); }
      else { addDebuff('player', 'stun', { turnsLeft: turns }); }
      logCombat(`💫 ${m.name} оглушил вас — пропустите удар!`, 'log-entry player-skill');
    }
  }

  // ---- 5. ПАУТИНА (Шелкопряд) ----
  if (traits && traits.webChance) {
    const webChance = traits.webChance * chanceMult;
    if (Math.random() * 100 < webChance) {
      const turns = traits.webTurns || 2;
      const atbMult = traits.webAtbMult || 0.5;
      const existing = getDebuff('player', 'web');
      if (existing) { existing.turnsLeft = turns; existing.atbMult = atbMult; }
      else { addDebuff('player', 'web', { turnsLeft: turns, atbMult: atbMult }); }
      const pct = Math.round((1 - atbMult) * 100);
      logCombat(`🕸 ${m.name} оплёл вас паутиной! −${pct}% ATB на ${turns} хода.`, 'log-entry monster');
    }
  }

  // ---- Яд (Арахнид) ----
  // Мана-щит: MP уже списана в manaShieldAbsorb — здесь только строка в журнал (v0.34.1)
  if (msAbsorbed > 0) logCombat(`🔷 Мана-щит: ${msAbsorbed} урона ушло в MP.`, 'log-entry magic');

  if (raidHit) {
    raidHit.damage = hitDamageForBleed;
    raidHit.thornAbsorbed = thornAbsorbed;
  }
  if (!hitIsMagic && boneHoundThorns(m)) {
    updateTopStatus(); updateBattleUI(); return;
  }
  if (!raidHit && reflectT5Thorns(m, thornAbsorbed)) {
    updateTopStatus(); updateBattleUI(); return;
  }

  if (!skill?.noWeapon && m.poison && p.hp > 0) {
    tryApplyPoison(m);
  }

  // ========================================================
  //  НОВОЕ (v0.16): НАСЛЕДИЕ ГРОЗЫ (Ответный урон Дроу)
  // ========================================================
  if (p.hp > 0 && p.raceId === 'drow') {
    const stormLvl = p.learnedSkills['stormLegacy'] || 0;
    if (stormLvl > 0 && SKILLS['stormLegacy']) {
      const stormData = SKILLS['stormLegacy'].levels[stormLvl - 1];
      if (stormData && stormData.frequency) {
        // Считаем, какой это удар по счёту
        if (!state.battle.drowHitCounter) state.battle.drowHitCounter = 0;
        state.battle.drowHitCounter++;
        
        if (state.battle.drowHitCounter >= (typeof subclassStormLegacyFreq === 'function' ? subclassStormLegacyFreq(stormData.frequency) : stormData.frequency)) {
          state.battle.drowHitCounter = 0; // Сбрасываем счётчик
          
          // Старшие ранги усиливают ответку, когда она уже срабатывает на каждый удар.
          const lightningLvl = getElementLevel('lightning');
          const stormDmg = monsterTagDmg(m, 5 + lightningLvl + (stormData.bonusDamage || 0) + (typeof subclassStormLegacyBonus === 'function' ? subclassStormLegacyBonus() : 0), ['magic', 'lightning']);   // v0.36: теги твари
          
          m.hp -= stormDmg;
          spawnFloatDamage('fighter-monster', stormDmg, 'magic');
          logCombat(`⚡ Наследие Грозы! Ответный удар Молнией на ${stormDmg} урона!`, 'log-entry player-magic');
          
          // Качаем Молнию за ответку
          addElementXP('lightning');

          // v0.19.1: у дроу-мага ответка Грозы лечит 3% макс. HP (маг был самым хрупким и долго отдыхал)
          if (isMage()) {
            const heal = Math.max(1, Math.floor(p.maxHp * 0.03));
            p.hp = Math.min(p.maxHp, p.hp + heal);
            spawnFloatDamage('fighter-player', heal, 'heal');
          }
          // v0.19.1: у дроу-мага ответка Грозы заряжает следующий Разряд (гарантированный паралич)
          if (isMage() && p.learnedSkills.discharge && !getDebuff('player', 'stormCharge')) {
            addDebuff('player', 'stormCharge', { turnsLeft: 1 });
            logCombat(`⚡ Заряд молнии: следующий Разряд парализует цель.`, 'log-entry player-skill');
          }
          
          if (m.hp <= 0) {
            m.hp = 0;
            logCombat(`⚡ ${m.name} испепелён молнией!`, 'log-entry kill');
            onMonsterDeath(m);
            return;
          }
        }
      }
    }
  }

  if (monsterCrit && typeof subclassOnMonsterCrit === 'function') subclassOnMonsterCrit(m);   // v0.38: Проклятие крови (Вождь)
  // ---- v0.38: Ответ щита на крит (в конце удара — тварь могла от него умереть) ----
  if (monsterCrit && p.hp > 0 && typeof wallguardRetort === 'function' && wallguardRetort(m, 'crit')) {
    updateTopStatus(); updateBattleUI(); return;
  }

  if (typeof subclassAfterHeroHit === 'function') subclassAfterHeroHit(m, hitDamageForBleed, monsterCrit);   // v0.38: Заступничество, Шипастая кора, Бутон

  // ---- Смерть игрока ----
  const heroDied = p.hp <= 0;
  if (heroDied) { p.hp = 0; onPlayerDeath(); }
  updateTopStatus();
  if (!heroDied) checkHealPotion();   // v0.36.3: в ход гибели зелье не тратим впустую
}
