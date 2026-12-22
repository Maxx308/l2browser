// Эффекты читаются только с надетой брони. Пересчёт характеристик обновляет
// кэш отдельно для героя и для копии героя при сравнении снаряжения.
const equippedCardCache = new WeakMap();

function refreshEquippedCards(player) {
  const counts = Object.create(null);
  for (const slot of ['helmet', 'armorTop', 'armorBottom', 'gloves', 'boots']) {
    for (const medal of activeArmorMilestones(player.equipment?.[slot])) {
      if (medal.kind !== 'socket' || !medal.cardId) continue;
      counts[medal.cardId] = (counts[medal.cardId] || 0) + 1;
    }
  }
  equippedCardCache.set(player, counts);
  return counts;
}

function equippedCardCount(id, player = state.player) {
  const cards = equippedCardCache.get(player) || refreshEquippedCards(player);
  return cards[id] || 0;
}

function applyCardAttackStats(p, cards) {
  const golems = cards.golem || 0;
  if (golems) {
    const pct = 100 + 5 * golems;
    p.pAtk = Math.floor(p.pAtk * pct / 100);
    p.mAtk = Math.floor(p.mAtk * pct / 100);
    p.offhandPAtk = Math.floor(p.offhandPAtk * pct / 100);
  }
  p.atbSpeed *= (1 + (cards.caveBat || 0) * 0.02) * 0.97 ** golems;
}

function tickEntCards(dt) {
  const n = equippedCardCount('ent');
  const b = state.battle, p = state.player;
  if (!n || !b.active || p.hp <= 0) return;
  b.entSeconds = (b.entSeconds || 0) + dt;
  while (b.entSeconds + 1e-9 >= 1) {
    b.entSeconds = Math.max(0, b.entSeconds - 1);
    if (p.hp >= p.maxHp) continue;
    // Дробные части HP переносим между секундами без округления вверх.
    const amount = (b.entRemainder || 0) + p.hp * n;
    b.entRemainder = amount % 100;
    const heal = Math.min(Math.floor(amount / 100), p.maxHp - p.hp);
    if (!heal) continue;
    p.hp += heal;
    REGEN_SHOW.hp += heal;
    subclassOnHeroHeal(heal, 0);
  }
}

// Жаба и Гуль относятся к действию героя, а не к каждому удару/цели.
// Между действиями контекста нет — яд, кровотечение и ответные удары исключены.
let heroCardAction = null;
function beginHeroCardAction() {
  const frogs = equippedCardCount('frog'), ghouls = equippedCardCount('ghoul');
  heroCardAction = frogs || ghouls ? { frogs, ghouls, drained: 0 } : null;
}

function heroCardDamage(m, damage) {
  const action = heroCardAction;
  if (!action || m.hp <= 0) return damage;
  let extra = 0;
  if (action.frogs) {
    const copies = action.frogs;
    action.frogs = 0;
    const elements = ['fire', 'ice', 'lightning'];
    for (let i = 0; i < copies; i++) {
      const element = elements[Math.floor(Math.random() * elements.length)];
      const baseDamage = 1 + getElementLevel(element);
      // Стихия проходит через теги и мана-щит, без вычитания брони.
      if (m.hp > damage + extra) {
        const before = m.hp;
        m.hp -= damage + extra;
        try {
          extra += monsterTagDmg(m, baseDamage, ['magic', element]);
        } finally {
          m.hp = before;
        }
      }
      addElementXP(element);
    }
    if (extra) {
      spawnFloatDamage('fighter-monster', extra, 'magic', {mon:m});
      logCombat('🐸 Жаба · +' + extra + ' стихийного урона', 'log-entry player-magic');
    }
  }
  const total = m.part ? matDamage(m, damage + extra) : damage + extra;
  if (action.ghouls && !m.tags?.some(t => ['dead','construct','ethereal','wood'].includes(t))) {
    action.drained += Math.min(m.hp, total);
  }
  return total;
}

function finishHeroCardAction() {
  const action = heroCardAction;
  heroCardAction = null;
  if (!action?.drained) return;
  const p = state.player;
  const cap = (1 + getElementLevel('death')) * action.ghouls;
  for (let i = 0; i < action.ghouls; i++) addElementXP('death');
  const heal = Math.min(cap, action.drained, p.maxHp - p.hp);
  if (p.hp <= 0 || heal <= 0) return;
  p.hp += heal;
  spawnFloatDamage('fighter-player', heal, 'heal');
  logCombat('🩸 Гуль · +' + heal + ' HP', 'log-entry potion');
  subclassOnHeroHeal(heal, 0);
  updateTopStatus();
  updateBattleUI();
}

function tryMilitiaCard() {
  const b = state.battle, p = state.player;
  if (!b.active || p.hp > 0) return false;
  const spent = b.militiaSpent || 0;
  const left = equippedCardCount('undeadMilitia') - spent;
  for (let i = 0; i < left; i++) {
    if (Math.random() >= 0.05) continue;
    b.militiaSpent = spent + 1;
    p.hp = 1;
    spawnFloatDamage('fighter-player', 0, 'block', {text:'ОПОЛЧЕНЕЦ'});
    logCombat('💀 Ополченец оставляет 1 HP. Доступно спасений: ' + (left-1), 'log-entry player-skill');
    updateTopStatus();
    updateBattleUI();
    return true;
  }
  return false;
}

function boneHoundThorns(attacker) {
  const p = state.player;
  const damage = Math.max(0, p.effCON - p.CON) * equippedCardCount('boneHound');
  if (!damage || p.hp <= 0 || attacker.hp <= 0 || !state.battle.active) return false;
  const hit = aoeApply([{m:attacker, dmg:damage, type:'dmg', fx:'slash-green'}], false);
  logCombat('🦴 Костяная гончая · ' + hit.total + ' чистого урона', 'log-entry player-skill');
  return attacker.hp <= 0;
}

function withGoblinCopies(drop, original) {
  if (!original || drop.type !== 'material' || drop.soulGem || getSoulGemDef(drop)) return original;
  const n = equippedCardCount('goblin');
  let count = original;
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < original; j++) if (Math.random() < 0.05) count++;
  }
  return count;
}
