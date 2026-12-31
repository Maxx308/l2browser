// Сезон включается вручную на очередной Новый год. Сроки по местному времени игрока.
const WINTER_YEAR = 2026;
const WINTER_START = new Date(WINTER_YEAR, 11, 1).getTime();
const WINTER_END = new Date(WINTER_YEAR + 1, 1, 1).getTime();
const WINTER_COLORS = ['white', 'green', 'blue', 'purple', 'yellow', 'red'];
const WINTER_PIECES = {
  hat:    { slot: 'helmet',      name: 'Шапка',    stat: 'Интеллект' },
  coat:   { slot: 'armorTop',    name: 'Шуба',     stat: 'Телосложение' },
  gloves: { slot: 'gloves',      name: 'Перчатки', stat: 'Мудрость' },
  pants:  { slot: 'armorBottom', name: 'Штаны',    stat: 'Сила' },
  boots:  { slot: 'boots',       name: 'Сапоги',   stat: 'Ловкость' },
};

function winterSeasonOpen(now = Date.now()) {
  return now >= WINTER_START && now < WINTER_END;
}

function winterNormalize(raw) {
  const count = n => Number.isSafeInteger(n) && n > 0 ? n : 0;
  const quest = { stage: 'collect', toys: count(raw.toys), stock: {}, worn: {} };
  for (const key of Object.keys(WINTER_PIECES)) {
    quest.stock[key] = WINTER_COLORS.map((_, i) => count(raw.stock?.[key]?.[i]));
    const rank = count(raw.worn?.[key]);
    if (rank <= WINTER_COLORS.length) quest.worn[key] = rank;
  }
  return quest;
}

function winterGoal() {
  const quest = getQuestProgress('winter');
  if (!quest) return 'Поговорить с Дедом Морозом';
  if (quest.toys >= 100) return 'Обменять игрушки у Деда Мороза';
  if (!winterSeasonOpen()) return 'Сбор игрушек завершён';
  return 'Собрать ёлочные игрушки · ' + quest.toys + ' из 100';
}

function winterDrop(kills, time = Date.now()) {
  const quest = getQuestProgress('winter');
  if (!quest || !winterSeasonOpen(time)) return 0;
  let found = 0;
  for (let i = 0; i < kills; i++) {
    if (Math.random() < 0.01) found++;
  }
  if (found) {
    quest.toys += found;
    questJournalChanged();
  }
  return found;
}

// При возвращении после 31 января считаем только убийства до конца события.
function winterExpeditionDrop(exp, sim, kills) {
  const start = exp.startedLocal || exp.startedAt;
  if (!kills || !getQuestProgress('winter') || !winterSeasonOpen(start)) return 0;
  const eligible = start + sim.ms <= WINTER_END ? kills :
    Math.floor(expSimulateTrip(exp.supplies || [], exp.stages || [
      { ms: expDurationMs(exp), kph: exp.kph || 0, use: {} },
    ], WINTER_END - start).kills + 1e-8);
  return winterDrop(Math.min(kills, eligible), start);
}

function renderWinterCity() {
  const button = document.getElementById('winter-city');
  const quest = getQuestProgress('winter');
  button.hidden = !quest && !winterSeasonOpen();
  if (button.hidden) return;
  const town = state.player.currentLocation;
  const grid = document.getElementById('city-grid-' + town);
  if (grid && button.parentElement !== grid) grid.prepend(button);
  button.classList.toggle('city-card-stone', town === 'ilgrad');
  button.title = quest ? 'Ёлочные игрушки · ' + quest.toys + ' / 100' : 'Похищенные игрушки · до 31 января';
}

// Обе вещи остаются надетыми. У каждого слота своя кнопка просмотра.
function renderWinterSlots() {
  const quest = getQuestProgress('winter');
  for (const [key, piece] of Object.entries(WINTER_PIECES)) {
    const armor = document.querySelector('.equip-slot[data-slot="' + piece.slot + '"]');
    if (!armor) continue;
    let row = armor.closest('.winter-slot');
    if (!quest) {
      if (row) row.replaceWith(armor);
      continue;
    }
    if (!row) {
      row = document.createElement('div');
      row.className = 'winter-slot';
      armor.before(row);
      row.append(armor);
      const costume = document.createElement('button');
      costume.type = 'button';
      costume.dataset.piece = key;
      costume.onclick = () => openWinter(key);
      const arrow = document.createElement('button');
      arrow.type = 'button';
      arrow.className = 'winter-switch';
      arrow.onclick = () => {
        hideTooltip();
        row.classList.toggle('show-winter');
        renderWinterSlots();
      };
      row.append(costume, arrow);
    }
    const rank = quest.worn[key];
    const costume = row.children[1];
    costume.className = 'equip-slot winter-piece' + (rank ? ' filled rarity-' + WINTER_COLORS[rank - 1] : '');
    costume.innerHTML = rank ? '<span class="winter-icon" data-piece="' + key + '"></span>' : '';
    costume.dataset.empty = piece.name;
    costume.title = piece.name + ' Деда Мороза' + (rank ? ' · ' + piece.stat + ' +' + rank : '');
    costume.setAttribute('aria-label', costume.title);
    const arrow = row.children[2];
    const showing = row.classList.contains('show-winter');
    arrow.textContent = showing ? '‹' : '›';
    arrow.title = showing ? 'Показать обычную броню' : 'Показать костюм · ' + piece.name;
    arrow.setAttribute('aria-label', arrow.title);
  }
}

function winterInCity() {
  return isTownLoc(state.player.currentLocation) && !state.travel.active && !state.battle.active && !state.player.expedition;
}

function openWinter(key = '') {
  const dialog = document.getElementById('winter-dialog');
  if (dialog.open || (!key && !winterInCity())) return;
  if (!key && typeof cancelWaitingForResume === 'function') cancelWaitingForResume('открыт Дед Мороз');
  dialog.dataset.piece = key;
  dialog.classList.toggle('winter-visit', !key);
  dialog.querySelector('header button').textContent = key ? 'Закрыть' : '← Назад в город';
  renderWinterDialog();
  dialog.showModal();
  dialog.querySelector('.window-content').scrollTop = 0;
}

function winterItemLabel(key, rank) {
  const piece = WINTER_PIECES[key];
  const rarity = RARITIES[WINTER_COLORS[rank - 1]];
  return '<span style="color:' + rarity.color + '">' + rarity.name + ' · ' + piece.stat + ' +' + rank + '</span>';
}

function renderWinterDialog(message = '') {
  const dialog = document.getElementById('winter-dialog');
  const key = dialog.dataset.piece;
  const quest = getQuestProgress('winter');
  const city = winterInCity();
  const body = document.getElementById('winter-body');
  document.getElementById('winter-title').textContent = key ? WINTER_PIECES[key].name + ' Деда Мороза' : 'Дед Мороз';
  if (!quest) {
    body.innerHTML = '<h3>Похищенные игрушки</h3>' +
      '<p>Зверьё растащило игрушки с нашей ёлки. Поможешь вернуть? За каждые 100 игрушек подарю одну случайную вещь из моего костюма.</p>' +
      '<p>До 31 января включительно с каждого побеждённого монстра, включая боссов, может выпасть одна игрушка. Шанс 1%.</p>' +
      '<button class="btn success" onclick="winterAction(\'accept\')">Взять поручение</button>';
    return;
  }
  let html = '';
  if (!key) {
    html += '<div class="winter-line"><span class="winter-icon" data-piece="toy"></span>' +
      '<strong>Игрушки · ' + quest.toys + ' / 100</strong>' +
      '<button class="btn success" onclick="winterAction(\'exchange\')" ' + (quest.toys < 100 ? 'disabled' : '') + '>Обменять 100</button></div>';
    html += '<p>' + (winterSeasonOpen() ? 'Сбор до 31 января включительно · шанс 1%.' : 'Сбор завершён.') +
      ' За 100 игрушек даю случайную белую вещь. Три одинаковые вещи одного качества обменяю на одну следующего качества.</p>';
  }
  if (message) html += '<p class="winter-message" role="status">' + message + '</p>';
  for (const id of key ? [key] : Object.keys(WINTER_PIECES)) {
    const piece = WINTER_PIECES[id];
    const worn = quest.worn[id];
    const rows = [];
    quest.stock[id].forEach((qty, index) => {
      if (!qty) return;
      const rank = index + 1;
      const upgrade = city && rank < WINTER_COLORS.length && qty >= 3;
      rows.push('<div class="winter-line"><span>' + winterItemLabel(id, rank) + ' ×' + qty + '</span>' +
        '<button class="btn" onclick="winterAction(\'wear\',\'' + id + '\',' + rank + ')">Надеть</button>' +
        (upgrade ? '<button class="btn success" onclick="winterAction(\'upgrade\',\'' + id + '\',' + rank + ')">3 → 1 · +' + (rank + 1) + '</button>' : '') + '</div>');
    });
    html += '<section><div class="winter-line"><span class="winter-icon" data-piece="' + id + '"></span>' +
      '<strong>' + piece.name + '<small>' + (worn ? winterItemLabel(id, worn) : piece.stat + ' · пусто') + '</small></strong>' +
      (worn ? '<button class="btn" onclick="winterAction(\'remove\',\'' + id + '\')">Снять</button>' : '') + '</div>' +
      rows.join('') + '</section>';
  }
  if (key && !city) html += '<p>Обмен и улучшение у Деда Мороза в городе.</p>';
  body.innerHTML = html;
}

function winterAction(action, key, rank) {
  const p = state.player;
  const old = getQuestProgress('winter');
  const next = winterNormalize(old || {});
  const city = winterInCity();
  if (state.activeSlotIndex == null || p.expedition || state.travel.active || state.battle.active) return;
  let message = '';
  if (action === 'accept') {
    if (old || !city || !winterSeasonOpen()) return;
    message = 'Поручение принято. Стрелки у слотов брони показывают костюм.';
  } else if (!old) {
    return;
  } else if (action === 'exchange') {
    if (!city || next.toys < 100) return;
    const keys = Object.keys(WINTER_PIECES);
    key = keys[Math.floor(Math.random() * keys.length)];
    next.toys -= 100;
    next.stock[key][0]++;
    message = 'Получено · ' + WINTER_PIECES[key].name + ' · ' + winterItemLabel(key, 1);
  } else {
    if (!Object.hasOwn(WINTER_PIECES, key)) return;
    const stock = next.stock[key];
    const worn = next.worn[key];
    if (action === 'upgrade') {
      if (!city || rank >= WINTER_COLORS.length || !(stock[rank - 1] >= 3)) return;
      stock[rank - 1] -= 3;
      stock[rank]++;
      message = 'Улучшено · ' + winterItemLabel(key, rank + 1);
    } else if (action === 'wear' || action === 'remove') {
      if (action === 'wear' && !stock[rank - 1]) return;
      if (worn) stock[worn - 1]++;
      if (action === 'wear') stock[rank - 1]--;
      next.worn[key] = action === 'wear' ? rank : 0;
    } else return;
  }

  // Сохраняем новый счётчик, запас и надетые вещи одной записью.
  const player = { ...p, quests: { ...p.quests, winter: next } };
  if (action === 'wear' || action === 'remove') calculatePlayerStats(player);
  const payload = { ...currentSlotPayload(), player };
  if (!writeSlot(state.activeSlotIndex, payload)) return;
  Object.assign(p, player);
  publishCurrentSlot(payload);
  renderWinterCity();
  renderWinterSlots();
  updateCharacterPanel();
  updateTopStatus();
  renderInventoryHero();
  questJournalChanged();
  renderWinterDialog(message);
}
