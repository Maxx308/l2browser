// Награды за охоту читают те же счётчики, что и титулы.
// HUNT_REWARD_KILLS — общий порог в config.js.
const HUNT_REWARD_STATS = {
  STR: 'Сила', DEX: 'Ловкость', CON: 'Телосложение',
  INT: 'Интеллект', WIT: 'Мудрость', MEN: 'Дух',
};
const HUNT_REWARD_PORTRAITS = new Set([
  'silkworm', 'ent', 'bandit', 'frog', 'wolf',
  'goblin', 'kobold', 'arachnid', 'caveBat', 'golem',
  'undeadMilitia', 'boneHound', 'ghoul', 'weeper', 'boneColossus',
]);
const HUNT_REWARD_LOCATIONS = {
  field: 'Живая Зелёная поляна',
  mine: 'Живые Копи',
  outskirts: 'Живые Окраины Ильграда',
};

function huntRewardVariantDone(id, variant, player = state.player) {
  return (player.monsterKills?.[killKey(id, variant)] || 0) >= HUNT_REWARD_KILLS;
}

function huntRewardMonsterDone(id, player = state.player) {
  return ALL_VARIANTS.every(variant => huntRewardVariantDone(id, variant, player));
}

function huntRewardLocationDone(loc, player = state.player) {
  const monsters = getMonstersByLocation(loc);
  return monsters.length > 0 && monsters.every(monster => huntRewardMonsterDone(monster.id, player));
}

function huntRewardPortrait(id, variant) {
  if (!HUNT_REWARD_PORTRAITS.has(id) || !ALL_VARIANTS.includes(variant) || !huntRewardVariantDone(id, variant)) return '';
  return 'img/hunt-rewards/' + killKey(id, variant) + '.webp';
}

function huntRewardStatBonuses(player) {
  const bonuses = {STR: 0, DEX: 0, CON: 0, INT: 0, WIT: 0, MEN: 0};
  for (const [id, stat] of Object.entries(player.huntRewardChoices || {})) {
    if (Object.hasOwn(bonuses, stat) && getMonsterLocation(id) && huntRewardMonsterDone(id, player)) bonuses[stat]++;
  }
  return bonuses;
}

function huntRewardCompleted() {
  return ALL_HUNT_MONSTERS.filter(monster => huntRewardMonsterDone(monster.id));
}

function updateHuntRewardButton() {
  const button = document.getElementById('hunt-reward-button');
  if (!button) return;
  const completed = state.player.classId ? huntRewardCompleted() : [];
  const pending = completed.filter(monster => !state.player.huntRewardChoices?.[monster.id]).length;
  button.hidden = completed.length === 0;
  button.textContent = pending ? `Награды за охоту · +${pending} на выбор` : 'Награды за охоту';
}

function openHuntRewards() {
  const dialog = document.getElementById('hunt-reward-dialog');
  if (!dialog || !state.player.classId) return;
  const threshold = document.getElementById('hunt-reward-threshold');
  if (threshold) threshold.textContent = HUNT_REWARD_KILLS.toLocaleString('ru-RU');
  const rows = document.getElementById('hunt-reward-rows');
  rows.replaceChildren();
  for (const monster of huntRewardCompleted()) {
    const row = document.createElement('div');
    row.className = 'hunt-reward-row';
    const name = document.createElement('b');
    name.textContent = monster.name;
    row.append(name);
    const chosen = state.player.huntRewardChoices?.[monster.id];
    if (Object.hasOwn(HUNT_REWARD_STATS, chosen)) {
      const value = document.createElement('span');
      value.textContent = '+1 ' + HUNT_REWARD_STATS[chosen];
      row.append(value);
    } else {
      const select = document.createElement('select');
      select.setAttribute('aria-label', 'Характеристика за охоту на ' + monster.name);
      select.add(new Option('Выберите характеристику', ''));
      for (const [id, label] of Object.entries(HUNT_REWARD_STATS)) select.add(new Option(label, id));
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = 'Получить +1';
      button.disabled = true;
      select.onchange = () => { button.disabled = !select.value; };
      button.onclick = () => {
        if (claimHuntReward(monster.id, select.value)) openHuntRewards();
      };
      row.append(select, button);
    }
    rows.append(row);
  }
  if (!dialog.open) dialog.showModal();
}

function claimHuntReward(id, stat) {
  const p = state.player;
  if (!p.classId || !Object.hasOwn(HUNT_REWARD_STATS, stat) || !getMonsterLocation(id) || !huntRewardMonsterDone(id, p)) return false;
  p.huntRewardChoices ??= {};
  if (Object.hasOwn(p.huntRewardChoices, id)) return false;
  p.huntRewardChoices[id] = stat;
  recalcStats();
  saveCurrentSlot();
  updateTopStatus();
  updateCharacterPanel();
  return true;
}

function huntRewardOnKill(id, variant) {
  if (getMonsterKills(id, variant) !== HUNT_REWARD_KILLS) return;
  const loc = getMonsterLocation(id);
  if (!loc) return;
  if (HUNT_REWARD_PORTRAITS.has(id)) showToast('✦', `Открыт живой портрет за ${HUNT_REWARD_KILLS.toLocaleString('ru-RU')} убийств`);
  if (huntRewardMonsterDone(id)) {
    showToast('✦', 'Доступно +1 к характеристике. Выбор — в окне персонажа');
  }
  if (Object.hasOwn(HUNT_REWARD_LOCATIONS, loc) && huntRewardLocationDone(loc)) {
    showToast('✦', `Открыта награда «${HUNT_REWARD_LOCATIONS[loc]}»`);
  }
  syncHuntRewardMotion();
}
