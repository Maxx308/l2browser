// ========================================================
//  СИСТЕМЫ: БОЙ — НАГРАДЫ И СМЕРТЬ
//  Дроп, золото, опыт, левелап, смерть монстра и игрока.
//
//  ПОДШАГ 0.2: горение, заморозка, яд — через debuffs.
//  ШАГ 1: сброс дебаффов через clearAllDebuffs().
//  ШАГ 4: похищение души — посох/жезл дают ману при убийстве.
//
//  НОВОЕ (авто-стоп между боями):
//  + Бой всегда доигрывается до конца.
//  + Стоп срабатывает ТОЛЬКО здесь, после смерти монстра.
//
//  НОВОЕ (группировка дропа):
//  + Предметы и золото в логе объединяются в одну строку.
//
//  НОВОЕ (кап одинаковых предметов):
//  + CAPPED_COPIES берётся из state.player.stackCap.
//
//  НОВОЕ (v0.11):
//  + КАП ТЕПЕРЬ РАБОТАЕТ ПО ТИПУ ПРЕДМЕТА, А НЕ ПО setId.
//  + Групповые бои: onMonsterDeath(deadMonster).
//  + Чистка дебаффов мёртвого моба (clearMonsterDebuffs).
//
//  НОВОЕ (v0.10 fix):
//  + trySoulSiphon: округляем «недостачу MP» вниз.
//
//  НОВОЕ (v0.10, балансировка опыта):
//  + checkLevelUp использует getXpForLevel() и MAX_PLAYER_LEVEL.
//  + Опыт с монстра: уровень × XP_MONSTER_MULTIPLIER (×3).
//
//  НОВОЕ (v0.12):
//  + «Жадность» гнома теперь через МЕТКУ (greedMark).
//    Читаем не флаги killedByGreed/killedByGreedMagic,
//    а дебафф greedMark у убитого моба.
//    type === 'warrior' → дроп ×1.25
//    type === 'mage'    → оболы ×1.25
//  + Флаги killedByGreed / killedByGreedMagic больше не используются.
// ========================================================

// Какие типы предметов попадают под кап одинаковых копий.
const CAPPED_TYPES = [
  'weapon', 'shield', 'helmet', 'armorTop', 'armorBottom',
  'gloves', 'boots', 'ring', 'earring', 'necklace'
];

function countItemCopies(itemName) {
  return state.player.inventory
    .filter(i => i.name === itemName)
    .reduce((sum, i) => sum + i.qty, 0);
}

// --------------------------------------------------------
//  ПОХИЩЕНИЕ ДУШИ (посохи/жезлы)
// --------------------------------------------------------
function trySoulSiphon(m) {
  if (!m) return;

  const p = state.player;
  const weapon = p.equipment.weapon;
  if (!weapon) return;

  const category = getWeaponCategory(weapon.name);
  if (category !== 'staves') return;

  const traits = getWeaponTraits(weapon.name);
  if (!traits.soulSiphonChance) return;

  const chance = getTraitChance(traits.soulSiphonChance, category);
  if (Math.random() * 100 >= chance) return;

  const restore = Math.floor(m.maxHp * 0.5);
  const missing = Math.floor(p.maxMp - p.mp);
  const actual = Math.min(restore, missing);

  if (actual <= 0) return;

  p.mp = Math.min(p.maxMp, p.mp + actual);

  logCombat(`💜 Похищение души! +${actual} MP (${m.name}: ${m.maxHp} HP)`, 'log-entry potion');
  showToast('💜', `Похищение души: +${actual} MP`);

  updateTopStatus();
  updateBattleUI();
}

// --------------------------------------------------------
//  СМЕРТЬ МОНСТРА → НАГРАДЫ
function awardMonsterDeath(m) {
  const p = state.player;
  const mult_ = mult();

  // ---- v0.12: ПРОВЕРЯЕМ МЕТКУ ЖАДНОСТИ ----
  // Дебафф живёт в state.battle.debuffs.monsters[m.index].greedMark.
  // Читаем ДО clearMonsterDebuffs (который чистит всё в конце).
  // v0.19.1: каждая метка +25% (дроп у воина / Оболы у мага) и +10% опыта, до 5 меток.
  const greedMark = getDebuff('monster', 'greedMark', m.index);
  const greedN = greedMark ? ((Array.isArray(greedMark.marks) && greedMark.marks.length) || 1) : 0;
  const greedPer = typeof subclassGreedPerMark === 'function' ? subclassGreedPerMark() : GREED_REWARD_PER_MARK;   // v0.38: Старатель — по 30%
  const greedDropMult = (greedMark && greedMark.type === 'warrior') ? 1 + greedN * greedPer / 100 : 1.0;
  const greedGoldMult = (greedMark && greedMark.type === 'mage')    ? 1 + greedN * greedPer / 100 : 1.0;
  const greedXpMult = 1 + greedN * GREED_XP_PER_MARK / 100;

  const titleMult = getTitleDropMultiplier(m.id, m.variantId);
  const luckMult = getMixtureLuckMult();
  // v0.25: + «Дроп» от подгонки (раньше считался, но не применялся)
  const refineDropMult = 1 + (p.dropBonusFromRefine || 0) / 100;
  const totalDropMult = (titleMult + (luckMult - 1) + (refineDropMult - 1)) * getHuntDropBonus().multiplier;
  // v0.25: + «Оболы» от подгонки — больше Оболов с каждой выпавшей кучки
  const refineGoldMult = 1 + (p.goldBonusFromRefine || 0) / 100;
  // v0.29: стайный бонус — по размеру стаи в этом бою (battle-pack.js)
  const packBonus = getPackRewardBonus();
  const packDropMult = 1 + packBonus.drop / 100;
  const packGoldMult = 1 + packBonus.gold / 100;
  const scLoot = typeof subclassLootMods === 'function' ? subclassLootMods(m, greedN) : { drop: 1, rare: 1, material: 1, gold: 1, rolls: 0 };   // v0.38: гном

  // ---- ОПЫТ ----
  const tavernXpMult = getXpMultiplierFromTavern();
  // v0.25: + опыт от подгонки (вехи бижутерии и случайный «+1% Опыт» — раньше не учитывался)
  const xpBonusTotal = Math.round(((p.xpBonus || 0) + (p.xpBonusFromRefine || 0)) * 10) / 10;
  const skillXpMult = 1 + xpBonusTotal / 100;
  const baseXpGain = m.xpReward * XP_MONSTER_MULTIPLIER * mult_;
  // v0.25: дробная часть — шансом на +1 (иначе на слабых монстрах 3 × 1.33 = 3.99 → 3 и бонусы пропадали)
  const xpRaw = baseXpGain * tavernXpMult * skillXpMult * greedXpMult;
  const roundedXp = Math.floor(xpRaw) + (Math.random() < xpRaw % 1 ? 1 : 0);
  const xpGain = getHuntXpAward(roundedXp, m.level);

  // v0.31: постоянные бонусы (Отдых, Опыт от подгонки) не пишем — видны в «Эффектах»; жадность — припиской
  if (!m.fled) logCombat(`💀 ${m.name} убит! +${xpGain} опыта`, 'log-entry kill', xpGain > 0 && greedN > 0 ? `💰 жадность ×${greedN}: +${greedN * GREED_XP_PER_MARK}%` : '');
  p.xp += xpGain;

  // ---- ЗОЛОТО ----
  const goldChance = m.goldChance * mult_ * titleMult;
  const goldCount = rollDropCount(goldChance);
  let totalGold = 0;
  for (let i = 0; i < goldCount; i++) {
    const baseGold = m.goldMin + Math.floor(Math.random() * (m.goldMax - m.goldMin + 1));
    // дробная часть — шансом на +1, иначе +1% на кучке в 5 Оболов съедался округлением
    const goldRaw = baseGold * mult_ * greedGoldMult * refineGoldMult * packGoldMult * scLoot.gold;   // v0.38: Скупой расчёт
    let gold = Math.floor(goldRaw) + (Math.random() < goldRaw % 1 ? 1 : 0);
    // v0.25: в Копях суммы круглые — до десятков (+60, а не +57)
    if (p.currentLocation === 'mine' || p.currentLocation === 'outskirts') gold = Math.max(10, Math.round(gold / 10) * 10);
    p.gold += gold;
    totalGold += gold;
  }
  // v0.31: бонусы жадности и стаи — не отдельными строками, а припиской к своей строке:
  // к Оболам — их часть, к первой выпавшей вещи — часть про дроп. Не выпало — и приписки нет.
  const goldNotes = [], dropNotes = [];
  if (greedGoldMult > 1.0) goldNotes.push(`💰 жадность ×${greedN}: +${greedN * greedPer}%`);
  if (packBonus.gold > 0)  goldNotes.push(`🐾 стая ×${packBonus.size}: +${packBonus.gold}%`);
  if (greedDropMult > 1.0) dropNotes.push(`💰 жадность ×${greedN}: дроп +${greedN * greedPer}%`);
  if (packBonus.drop > 0)  dropNotes.push(`🐾 стая ×${packBonus.size}: дроп +${packBonus.drop}%`);

  if (totalGold > 0) {
    logLoot(`🪙 +${totalGold} Оболов`, 'log-gold', goldNotes.join(' · '));
  }

  // ---- ПРЕДМЕТЫ ----
  const RARITY_TYPES = [
    'weapon', 'shield', 'helmet', 'armorTop', 'armorBottom',
    'gloves', 'boots', 'ring', 'earring', 'necklace'
  ];
  const CAPPED_COPIES = (p.stackCap !== undefined) ? p.stackCap : 3;
  const lootFilterLevel = p.lootFilterLevel || 0;

  const lootGroups = new Map();
  const firstLootEarned = !m.fled && typeof tutEarnFirstLoot === 'function' && tutEarnFirstLoot();

  m.drops.forEach(d => {
    const dropChance = d.chance * mult_ * totalDropMult * greedDropMult * packDropMult;
    // v0.38: подкласс гнома — редкая добыча, ресурсы, лишние броски (Удар кайлом, Глаз старателя, жила)
    const scMat = d.type === 'material' ? scLoot.material : 1;
    const scRare = d.chance <= 2 ? scLoot.rare : 1;
    let count = rollDropCount(dropChance * scMat * scRare);
    for (let k = 0; k < scLoot.rolls; k++) count += rollDropCount(dropChance * scMat * scRare);
    if (count <= 0) return;
    count = withGoblinCopies(d, count);

    for (let i = 0; i < count; i++) {
      if (CAPPED_TYPES.includes(d.type) && CAPPED_COPIES > 0) {
        const already = countItemCopies(d.name);
        if (already >= CAPPED_COPIES) {
          continue;
        }
      }

      const item = { ...d };

      if (RARITY_TYPES.includes(d.type)) {
        const rarityId = rollRarity();
        const rarity = RARITIES[rarityId];
        const profile = getRarityStatProfile(d);
        const bonusStats = rollRarityStats(rarity.statPoints, profile);
        item.rarity = rarityId;
        item.bonusStats = bonusStats;

        if (!passesFilter(item.rarity, lootFilterLevel)) {
          continue;
        }
      }

      addToInventory(item);

      const groupKey = d.name + '|' + (item.rarity || '');
      if (!lootGroups.has(groupKey)) {
        lootGroups.set(groupKey, {
          name: d.name,
          rarity: item.rarity || null,
          bonusStats: item.bonusStats || null,
          count: 0,
        });
      }
      lootGroups.get(groupKey).count++;
    }
  });

  let dropNote = dropNotes.join(' · ');   // приписка про дроп — только к первой вещи
  lootGroups.forEach(group => {
    const rarity = group.rarity ? RARITIES[group.rarity] : null;
    const countStr = group.count > 1 ? ` ×${group.count}` : '';

    if (rarity && rarity.id !== 'white') {
      const bonusText = formatRarityBonus(group.bonusStats);
      logLoot(`✨ ${group.name}${countStr} (${rarity.name})${bonusText ? ' · ' + bonusText : ''}`, 'log-loot', dropNote);
    } else {
      logLoot(`📦 ${group.name}${countStr}`, 'log-loot', dropNote);
    }
    dropNote = '';
  });

  if (typeof subclassBonusLoot === 'function') subclassBonusLoot(m, greedN);   // v0.38: руда и пыль гнома

  // ---- v0.33: КАМЕНЬ ДУШИ ----
  if (m.soul && typeof soulsOnMonsterDeath === 'function') soulsOnMonsterDeath(m);

  // ---- ЛЕВЕЛАП ----
  checkLevelUp();

  // ---- ТИТУЛЫ ----
  // v0.36.3: сбежавшая тварь — не убийство. Раньше трус, ушедший на 20% здоровья,
  // всё равно поднимал титул до «Охотника», закрывал поручения и открывал бестиарий.
  const countsAsKill = !m.fled;
  const oldTitle = getMonsterTitle(m.id, m.variantId);
  if (countsAsKill) {
    incrementMonsterKills(m.id, m.variantId);
    if (winterDrop(1)) logLoot('🎄 Ёлочная игрушка · ' + getQuestProgress('winter').toys, 'log-loot');
    huntRewardOnKill(m.id, m.variantId);
  }
  const newTitle = countsAsKill ? getMonsterTitle(m.id, m.variantId) : oldTitle;
  if (countsAsKill) {
    if (typeof annalsFirst === 'function') annalsFirst('kill', { monster: m.name });   // v0.32: летопись
    if (typeof questFindRoll === 'function') questFindRoll(m);   // v0.32: находки для поручений жителей
    if (typeof bagOnKill === 'function') bagOnKill(m);           // v0.35.1: поручения Заплечника «убей»
    if (typeof loreOnKill === 'function') loreOnKill(m);         // v0.34.1: Бестиарий и Поляна — куски за убийства
  }

  // v0.36.4: новый титул — окно-событие с объяснением, запись в Летописи и реплика сумки (monster-cards.js)
  if (newTitle !== oldTitle && newTitle !== 'none') {
    if (typeof titleCelebrate === 'function') titleCelebrate(newTitle, m);
    else showToast('👑', `${m.name}: новый титул!`);
  }

  return firstLootEarned;
}

// --------------------------------------------------------
function onMonsterDeath(deadMonster) {
  const m = deadMonster || state.battle.monster;
  if (m?.part) return matDeath(m);
  const p = state.player;
  if (!m) return;

  if (m._deathProcessed) return;
  m._deathProcessed = true;
  m.hp = 0;
  monsterKitBreakBonds(m);
  if (typeof subclassOnMonsterDeath === 'function') subclassOnMonsterDeath(m);   // v0.38: Отголосок, трупы Некроманта (до очистки дебаффов)

  let firstLootEarned = false;
  if (m.summoned) logCombat(`☠ ${m.name} рассыпается.`, 'log-entry kill');
  else firstLootEarned = awardMonsterDeath(m);
  const card = rollAlbumCard(m);
  if (card) {
    const message = 'Карта «' + card.name + '» добавлена в альбом';
    logLoot('🃏 ' + message, 'log-loot card-find-log', m.id === 'shapeshifter' ? 'Перевёртыш' : '');
    logCombat('✦ Карта монстра добавлена в альбом', 'log-entry card-find-log');
  }

  updateBattleKillsCounter(m);
  updateTopStatus();
  uiLazy('charPanel', updateCharacterPanel);   // v0.36.2: лист героя закрыт окном боя — обновится, когда его видно
  updateInventoryFooter();
  updateSkillPointsBadge();

  if (!m.fled && !m.summoned) trySoulSiphon(m);   // v0.36.3: с сбежавшей душу не похитить

  // v0.19: Гниение перескакивает на соседа (до очистки дебаффов).
  if (typeof trySpreadRot === 'function') {
    trySpreadRot(m);
  }

  if (typeof clearMonsterDebuffs === 'function') {
    clearMonsterDebuffs(m.index);
  }

  monsterTagsOnDeath(m);   // v0.36: Вор, Падальщик, Злопамятный

  // Редкую карту сохраняем сразу, как и первую учебную добычу.
  if (firstLootEarned || card) {
    saveCurrentSlot();
    if (card) cardFinds.notify();
  }
  else saveCurrentSlotSoon();   // v0.36.2: не чаще раза в несколько секунд (slots.js)

  // ========================================================
  //  ГРУППОВЫЕ БОИ: проверяем, остались ли живые
  // ========================================================
  const aliveLeft = state.battle.monsters.filter(x => x.hp > 0).length;

  if (aliveLeft > 0) {
    const next = getCurrentMonster();
    if (next) {
      switchMonsterUI(next);
    }
    updateBattleUI();
    return;
  }

  // ========================================================
  //  ВСЕ МЕРТВЫ — КОНЕЦ БОЯ
  // ========================================================
  if (state.battle.breakthrough && breakthroughOnClear()) return;   // v0.36: волны прорыва
  const bagEncounter = state.battle.monsters.some(monster => monster.bagQuestEncounter);
  if (bagEncounter) state.battle.repeatBattle = false;
  const ordinaryMonsters = getPackMonsters();
  if (typeof bagChapterOnVictory === 'function') bagChapterOnVictory(ordinaryMonsters);
  if (!m.fled) vipPlayVictoryEffect();
  fallOmenOnClear();   // приметы 18–19: дрожь земли

  // Последним может пасть призванный скелет. Повторяем исходную охоту.
  const huntTarget = m.summoned ? ordinaryMonsters[0] || m : m;
  const deadVariantId = huntTarget.variantId;
  const deadTemplateId = huntTarget.templateId || huntTarget.id;

  state.battle.active = false;
  state.battle.monsters = [];
  state.battle.monstersATB = 0;
  state.battle.packIncoming = 0;

  clearAllDebuffs();

  // ---- АВТО-СТОП МЕЖДУ БОЯМИ ----
  if (!bagEncounter && shouldWaitForRecovery()) {
    const hpPct = Math.floor((p.hp / p.maxHp) * 100);
    const mpPct = Math.floor((p.mp / p.maxMp) * 100);
    let reason = 'порог';
    if (p.stopHpPercent > 0 && hpPct < p.stopHpPercent) reason = `HP ${hpPct}% < ${p.stopHpPercent}%`;
    else if (p.stopMpPercent > 0 && mpPct < p.stopMpPercent) reason = `MP ${mpPct}% < ${p.stopMpPercent}%`;

    state.battle.waitingTemplate = {
      id: deadTemplateId,
      variantId: deadVariantId,
    };
    state.battle.waitingForResume = true;

    logCombat(`🏕 Привал: ${reason}. Ждём восстановления до ${p.resumeHpPercent}% HP / ${p.resumeMpPercent}% MP.`, 'log-entry');
    showToast('🏕', `Привал: ${reason}`);

    // v0.24: окно боя не закрываем — после «Победы» на арене привал (battle-rest.js),
    // сессия охоты и «Добыча» продолжают считаться.
    enterRestCamp();
    updateAutoWaitIndicator();

    saveCurrentSlot();
    return;
  }

  // ---- ПОВТОР ИЛИ ЗАКРЫТИЕ ----
  if (state.battle.repeatBattle) {
    const nextTemplate = ALL_HUNT_MONSTERS.find(mm => mm.id === deadTemplateId);
    const nextVariantId = deadVariantId;

    if (!nextTemplate) {
      document.getElementById('battle-window').classList.remove('active');
      document.getElementById('hunt-hint').style.display = 'block';
      renderMonsters();
      return;
    }

    animateMonsterDeath(() => {
      if (!state.battle.repeatBattle) {
        document.getElementById('battle-window').classList.remove('active');
        document.getElementById('hunt-hint').style.display = 'block';
        renderMonsters();
        return;
      }

      const monsterSlot = document.getElementById('monster-avatar-slot');
      if (monsterSlot) {
        monsterSlot.classList.remove('fade-in-monster');
        monsterSlot.classList.add('fade-out-monster');
      }

      setTimeout(() => {
        if (!state.battle.repeatBattle) {
          if (monsterSlot) monsterSlot.classList.remove('fade-out-monster');
          document.getElementById('battle-window').classList.remove('active');
          document.getElementById('hunt-hint').style.display = 'block';
          renderMonsters();
          return;
        }

        if (monsterSlot) monsterSlot.classList.remove('fade-out-monster');
        showMonsterSearching();

        setTimeout(() => {
          if (!state.battle.repeatBattle) {
            hideMonsterSearching();
            document.getElementById('battle-window').classList.remove('active');
            document.getElementById('hunt-hint').style.display = 'block';
            renderMonsters();
            return;
          }

          hideMonsterSearching();
          startBattle(nextTemplate, nextVariantId);   // v0.29: каждый раз новая случайная стая
        }, 1500);

      }, 300);

    });

  } else {
    document.getElementById('battle-status').textContent = 'Монстр повержен.';
    setTimeout(() => {
      if (state.battle.active) return;
      document.getElementById('battle-window').classList.remove('active');
      document.getElementById('hunt-hint').style.display = 'block';
      renderMonsters();
    }, 1500);
  }
}

// --------------------------------------------------------
//  ПЕРЕКЛЮЧЕНИЕ UI НА СЛЕДУЮЩЕГО МОБА (v0.11)
// --------------------------------------------------------
function switchMonsterUI(m) {
  if (!m) return;

  const monsterSlot = document.getElementById('monster-avatar-slot');
  const monsterName = document.getElementById('monster-fighter-name');
  const monsterHpBar = document.getElementById('monster-hp-bar');

  if (monsterSlot) {
    monsterSlot.classList.remove('fade-in-monster', 'fade-out-monster');
    monsterSlot.innerHTML = `<img src="${m.form?.art || m.art}" alt="">`;
    void monsterSlot.offsetWidth;
    monsterSlot.classList.add('fade-in-monster');
  }
  if (monsterName) {
    monsterName.classList.remove('dead', 'fade-in-monster');
    monsterName.textContent = m.form ? `${m.name} · ${m.form.name}` : m.name;
    void monsterName.offsetWidth;
    monsterName.classList.add('fade-in-monster');
  }
  if (monsterHpBar) {
    monsterHpBar.classList.remove('dead');
  }

  updateBattleKillsCounter(m);
}

// --------------------------------------------------------
//  СМЕРТЬ ИГРОКА
// --------------------------------------------------------

// v0.36.3: единственный таймер возврата в город после смерти.
// Храним ссылку, чтобы второй таймер не наложился на первый.
let deathReturnTimer = null;

function onPlayerDeath() {
  const p = state.player;
  if (state.battle.breakthrough) { breakthroughOnHeroDown(); return; }   // v0.36: в прорыве нельзя проиграть
  if (typeof subclassTryLastStand === 'function' && subclassTryLastStand()) return;   // v0.38: Последний рубеж
  if (tryMilitiaCard()) return;
  if (state.battle.matka) { matEnd(false); return; }
  const lostXp = Math.floor(p.xp * 0.1);
  p.xp = Math.max(0, p.xp - lostXp);
  logCombat(`☠ ${p.name} погиб. Потеряно ${lostXp} опыта (10%).`, 'log-entry loss');
  if (typeof bumpChronicleCounter === 'function') bumpChronicleCounter('deaths');   // v0.30: скрытый счётчик
  if (typeof annalsFirst === 'function') annalsFirst('death', null, { loc: homeTown() });   // v0.32: очнулся в Андервуде

  p.mealSlots.fill(null);
  p.foodTickAccum = 0;
  renderMealSlots();
  p.guildBuffs = {};
  p.tavernBuffs = {};

  state.battle.activeEffects.mixture = null;

  state.battle.active = false;
  state.battle.monsters = [];
  state.battle.monstersATB = 0;

  clearAllDebuffs();

  state.battle.waitingForResume = false;
  state.battle.waitingTemplate = null;

  hideMonsterSearching();

  renderEffectsPanel();
  recalcStats();

  // v0.36.3: здоровье восстанавливаем сразу, а не через 2 секунды в таймере.
  // Иначе игрок успевал нажать «Закрыть», взять нового монстра — и бой начинался с 0 HP.
  p.hp = Math.floor(p.maxHp * 0.5);

  showToast('💀', `${p.name} погиб. Потеряно ${lostXp} опыта`);

  saveCurrentSlot();

  if (deathReturnTimer !== null) clearTimeout(deathReturnTimer);
  deathReturnTimer = setTimeout(() => {
    deathReturnTimer = null;

    // Пока шёл таймер, мог начаться новый бой — тогда в город не переносим
    // и чужое окно боя не закрываем (раньше бой оставался «активным», но невидимым).
    if (state.battle.active) return;

    state.player.currentLocation = homeTown();
    const battleWin = document.getElementById('battle-window');
    if (battleWin) battleWin.classList.remove('active');
    document.querySelectorAll('.monster-card').forEach(c => c.classList.remove('selected'));
    updateMapUI();
    updateTopStatus();
    updateCharacterPanel();
    switchTab('hunt');
    renderMonsters();
    saveCurrentSlot();

    updateQuestGuide();
  }, 2000);
}

// --------------------------------------------------------
//  ЛЕВЕЛАП (v0.10 — новая формула)
//  xpNext = getXpForLevel(level + 1).
//  На капе (MAX_PLAYER_LEVEL) — xpNext = Infinity.
// --------------------------------------------------------
function checkLevelUp() {
  const p = state.player;
  if (!p.classId) return;

  // Достигли капа — не поднимаем выше.
  if (p.level >= getMaxPlayerLevel()) {
    p.xpNext = Infinity;
    return;
  }

  // Потолок поднялся после открытия Ильграда или обновления игры: опыт со старого потолка не считаем —
  // иначе герой разом перепрыгнет несколько уровней.
  if (!isFinite(p.xpNext) || !(p.xpNext > 0)) {
    p.xpNext = getXpForLevel(p.level + 1);
    p.xp = 0;
  }

  while (p.xp >= p.xpNext) {
    p.xp -= p.xpNext;
    p.level++;

    // Следующий уровень — по новой формуле.
    // Если дошли до капа — xpNext = Infinity.
    if (p.level >= getMaxPlayerLevel()) {
      p.xpNext = Infinity;
    } else {
      p.xpNext = getXpForLevel(p.level + 1);
    }

    // v0.38: с 26 уровня по 3 очка (подклассы)
    const gain = typeof skillPointsForLevel === 'function' ? skillPointsForLevel(p.level) : ((p.level >= 9) ? 2 : 1);
    p.skillPoints += gain;
    if (p.level > SUBCLASS_MIN_LEVEL) p.skillPts26 = p.level - SUBCLASS_MIN_LEVEL;
    recalcStats();
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    logCombat(`✦ УРОВЕНЬ ${p.level}! +${gain} очков навыков.`, 'log-entry levelup');
    updateSkillPointsBadge();
    if (typeof questJournalChanged === 'function') questJournalChanged();   // v0.35.1: Заплечник мог захотеть поручение
    fallOmensCheck();   // приметы 17–19 и зов на Собрание

    if (p.level >= getMaxPlayerLevel()) {
      logCombat(`🏆 Достигнут максимальный уровень (${getMaxPlayerLevel()}). Ждём новых земель!`, 'log-entry levelup');
      showToast('🏆', `Максимальный уровень: ${getMaxPlayerLevel()}!`);
      break;
    }
  }
}
