// ========================================================
//  СИСТЕМЫ: КАРТА И ПЕРЕМЕЩЕНИЯ
//  + При попытке перехода / телепорта — отменяем
//    ожидание автостарта боя.
//  + ШАГ 6: при прибытии в город — пробуем автозапуск
//    диалога Старшины.
//
//  НОВОЕ (v0.12):
//  + updateMapMeta() — рисует на каждой карточке карты
//    «⚔ Мобы: ур. 1–7» (диапазон уровней с подтипами).
//    v0.31: время пешком — на кнопке «🚶 Пешком», в углу — значки титулов.
//
//  НОВОЕ (v0.26):
//  + Свиток телепортации убран. Магические тропы — из любой
//    локации в любую соседнюю, цена от времени пути (config.js).
//  + refundTeleportScrolls() — возврат Оболов за старые свитки.
// ========================================================

// ========================================================
//  v0.36.2: КАРТИНКИ МЕСТА — ЗАРАНЕЕ
//  Пока герой идёт (или сразу после входа в игру), тихо качаем монстров
//  этого места и фон боя — чтобы карточки и арена не появлялись с задержкой.
//  Каждая картинка качается один раз; браузер потом берёт её из своей памяти.
// ========================================================
const IMG_PRELOADED = new Map();
function preloadImages(list) {
  (list || []).forEach(src => {
    if (!src || IMG_PRELOADED.has(src)) return;
    const im = new Image();
    im.decoding = 'async';
    im.src = src;
    IMG_PRELOADED.set(src, im);
  });
}
function preloadLocationImages(loc) {
  const list = [];
  if (typeof getMonstersByLocation === 'function') {
    getMonstersByLocation(loc).forEach(m => { if (m.art) list.push(m.art); });
  }
  if (list.length && typeof BX_LOCATION_BG !== 'undefined' && BX_LOCATION_BG[loc]) list.push(BX_LOCATION_BG[loc]);
  preloadImages(list);
}

// v0.26: тропы из любой локации в любую соседнюю, цена — getMagicPathPrice (config.js).
function useMagicPath(destination) {
  const p = state.player;
  if (destination === p.currentLocation) return;
  if (state.travel.active) return;
  if (state.battle.active) {
    showToast('🌀', 'Нельзя уйти во время боя');
    return;
  }

  const price = getMagicPathPrice(p.currentLocation, destination);
  if (price === null) return;

  if (p.gold < price) {
    showToast('🪙', `Недостаточно Оболов: нужно ${price}`);
    logLoot(`Недостаточно Оболов. Нужно ${price}.`, 'log-info');
    return;
  }

  // Отменяем автостарт (если он был).
  if (typeof cancelWaitingForResume === 'function') {
    cancelWaitingForResume('магические тропы');
  }

  p.gold -= price;
  p.currentLocation = destination;
  if (typeof annalsFirst === 'function') annalsFirst('loc.' + destination);   // v0.32: летопись
  if (typeof loreSyncBeasts === 'function') loreSyncBeasts(false);   // v0.34.1: статья о месте

  updateTopStatus();
  updateMapUI();
  switchTab('hunt');

  const place = LOCATION_NAMES[destination] || destination;
  const cost = price === 0 ? 'бесплатно' : `−${price} 🪙`;
  logCombat(`🌀 Магические тропы: вы прибыли — ${place} (${cost}).`, 'log-entry levelup');
  showToast('🌀', `Магические тропы: ${place}`);

  saveCurrentSlot();

  // В город по тропе — как пешком: пробуем автозапуск диалога Старшины.
  if (destination === 'town' && typeof tryAutoStartElderDialogue === 'function') {
    tryAutoStartElderDialogue();
  }
}

function tryTravel(loc) {
  const p = state.player;

  if (state.travel.active) return;
  if (loc === p.currentLocation) return;

  // Закрытое место — слух вместо дороги; путь в Ильград начинается на Собрании.
  const lock = mapLockInfo(loc);
  if (lock) {
    if (lock.ready) openIlgradAssemblyRoute();
    else showToast('🗣', lock.rumor);
    return;
  }

  if (state.battle.active) {
    logCombat('Нельзя уйти во время боя.', 'log-entry');
    return;
  }

  const time = travelTime(p.currentLocation, loc);   // v0.36: закрытый Ильград — пути нет

  if (time === undefined) {
    logCombat('Туда нельзя пройти напрямую.', 'log-entry');
    return;
  }

  // Отменяем автостарт (если он был).
  if (typeof cancelWaitingForResume === 'function') {
    cancelWaitingForResume('начат переход');
  }

  state.travel.active = true;
  state.travel.timer = time;
  state.travel.duration = time;
  state.travel.destination = loc;
  preloadLocationImages(loc);   // v0.36.2: пока идём — качаем монстров и фон боя этого места

  const place = LOCATION_NAMES[loc] || loc;
  document.getElementById('travel-title').textContent = `ПУТЬ: ${place}`;
  document.getElementById('travel-overlay').classList.add('active');
  document.getElementById('travel-fill').style.width = '0%';
  document.getElementById('travel-time').textContent = time;
}

function finishTravel() {
  state.travel.active = false;
  state.player.currentLocation = state.travel.destination;
  if (typeof annalsFirst === 'function') annalsFirst('loc.' + state.travel.destination);   // v0.32: летопись
  if (typeof loreSyncBeasts === 'function') loreSyncBeasts(false);   // v0.34.1: пришёл на Поляну — статья о ней

  document.getElementById('travel-overlay').classList.remove('active');
  updateMapUI();
  switchTab('hunt');

  saveCurrentSlot();

  // ---- ШАГ 6: если прибыли в город — пробуем автозапуск диалога Старшины ----
  if (state.player.currentLocation === 'town' && typeof tryAutoStartElderDialogue === 'function') {
    tryAutoStartElderDialogue();
  }
}

// ========================================================
//  НОВОЕ (v0.12): ДОП. ИНФА НА КАРТОЧКАХ КАРТЫ
// ========================================================

// Форматирует секунды в «30 сек» / «1 мин» / «1 мин 30 сек».
function formatTravelTime(seconds) {
  if (seconds < 60) return seconds + ' сек';
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (s === 0) return m + ' мин';
  return m + ' мин ' + s + ' сек';
}

// Сколько секунд идти пешком из текущей локации в целевую.
// Возвращает число или null, если пути нет.
function getTravelTimeFromCurrent(targetLoc) {
  const p = state.player;
  if (targetLoc === p.currentLocation) return null;    // уже тут
  const time = travelTime(p.currentLocation, targetLoc);
  return (time !== undefined) ? time : null;
}

// Диапазон уровней монстров на локации с учётом подтипов.
// Поляна → «1–7», Копи → «6–12», Город → null.
// Считаем автоматически: min(level) и max(level + 2)
// (bloody даёт +2 к базовому уровню).
function getMonsterLevelRange(loc) {
  let arr;
  if (loc === 'field') arr = MONSTERS;
  else if (loc === 'mine') arr = MINE_MONSTERS;
  else if (loc === 'outskirts') arr = OUTSKIRTS_MONSTERS;
  else if (loc === 'belly') arr = BELLY_MONSTERS;
  else return null;

  if (!arr || arr.length === 0) return null;

  let min = Infinity, max = -Infinity;
  arr.forEach(m => {
    const baseLvl = m.level || 1;
    if (baseLvl < min) min = baseLvl;
    if (baseLvl + 2 > max) max = baseLvl + 2;      // bloody = +2
  });

  return { min, max };
}

// Обновляет блоки .map-meta на всех карточках.
// v0.31: время пешком переехало на кнопку «🚶 Пешком» (updateMapTravelButton в tabs.js).
function updateMapMeta() {
  ['field', 'town', 'mine', 'ilgrad', 'outskirts', 'belly'].forEach(loc => {
    const el = document.getElementById('map-meta-' + loc);
    if (!el) return;

    const parts = [];

    // Уровни мобов (только для диких локаций).
    // v0.36.3: ещё и ряд портретов с уровнем — новичку сразу видно, кто где живёт и кто ему по силам
    // (цвет — от уровня героя: серый слабее, зелёный по силам, жёлтый чуть сильнее, красный опасно).
    const range = getMonsterLevelRange(loc);
    if (range) {
      const lvl = state.player.level || 1;
      const mobs = getMonstersByLocation(loc).map(m => {
        const d = (m.level || 1) - lvl;
        const cls = d >= 3 ? 'hard' : d >= 1 ? 'warn' : d >= -3 ? 'ok' : 'low';
        const img = m.art ? `<img src="${m.art}" alt="" loading="lazy" decoding="async">` : '';
        return `<span class="map-mob ${cls}" title="${m.name} · ур. ${m.level}">${img}<b>${m.level}</b></span>`;
      }).join('');
      parts.push(`<span class="map-meta-line">⚔ Монстры · ур. ${range.min}–${range.max}</span>`);
      parts.push(`<span class="map-mobs">${mobs}</span>`);
    } else if (isTownLoc(loc)) {
      parts.push(`<span class="map-meta-line map-meta-safe">🛡 Безопасная зона</span>`);
    }

    el.innerHTML = parts.join('');
    updateMapTitles(loc);
  });
  if (typeof expRenderMapButtons === 'function') expRenderMapButtons();   // v0.33: ⛺ Экспедиция
  renderMapLocks();   // v0.36: серые карточки закрытых мест (ilgrad.js)
}

// ========================================================
//  v0.31: ЗНАЧКИ ТИТУЛОВ НА КАРТОЧКЕ ЛОКАЦИИ (левый верхний угол)
//  «Охотник» — сколько пар монстр × подтип набили 1000+ (👑 5/27),
//  «Прославленный» — все монстры одного подтипа, «Великолепный» — все подтипы.
//  Пока ни одного титула нет — угол пустой.
// ========================================================
function getLocationTitleStats(loc) {
  const mons = getMonstersByLocation(loc);
  if (!mons.length) return null;
  const done = (m, v) => getMonsterKills(m.id, v) >= KILL_THRESHOLDS.title;
  let hunters = 0;
  mons.forEach(m => ALL_VARIANTS.forEach(v => { if (done(m, v)) hunters++; }));
  const glorious = ALL_VARIANTS.filter(v => mons.every(m => done(m, v)));
  return {
    hunters,
    total: mons.length * ALL_VARIANTS.length,
    glorious,
    magnificent: glorious.length === ALL_VARIANTS.length,
  };
}

function updateMapTitles(loc) {
  const card = document.querySelector(`.map-card[data-loc="${loc}"]`);
  if (!card) return;
  let box = card.querySelector('.map-titles');
  if (!box) {
    box = document.createElement('div');
    box.className = 'map-titles';
    card.appendChild(box);
  }

  // v0.36.3: компактно — значок и цифра; полный текст в подсказке и по нажатию (на телефоне подсказок нет)
  const s = getLocationTitleStats(loc);
  const badges = [];
  const chip = (cls, label, tip) =>
    `<span class="map-title ${cls}" title="${tip}" onclick="event.stopPropagation(); showToast('${cls === 'magnificent' ? '🌟' : '👑'}', this.title)">${label}</span>`;
  if (s && s.magnificent) {
    badges.push(chip('magnificent', '🌟 ×3', 'Великолепный охотник: все монстры всех подтипов — по 1000+ убийств. Дроп и Оболы ×3'));
  } else if (s) {
    if (s.glorious.length) {
      const names = s.glorious.map(getVariantDisplayName).join(', ');
      badges.push(chip('glorious', '👑 ×2', `Прославленный охотник: все ${names} — по 1000+ убийств. Дроп и Оболы ×2`));
    }
    if (s.hunters > 0) {
      badges.push(chip('hunter', `🎯 ${s.hunters}/${s.total}`, `Титул «Охотник» (1000+ убийств): ${s.hunters} из ${s.total} — монстр × подтип`));
    }
  }
  if (Object.hasOwn(HUNT_REWARD_LOCATIONS, loc) && huntRewardLocationDone(loc)) {
    badges.push(chip('living-location', '✦', `${HUNT_REWARD_LOCATIONS[loc]} — полностью закрыта охота`));
  }
  box.innerHTML = badges.join('');
}

// ========================================================
//  v0.26: СВИТОК ТЕЛЕПОРТАЦИИ УБРАН — ВОЗВРАТ ОБОЛОВ
//  Вместо свитка — магические тропы во все стороны.
//  Старые свитки из сумки забираем при входе героем и возвращаем
//  по TELEPORT_SCROLL_REFUND Оболов за штуку (сумка сохраняется вместе с героем).
//  Свитки на складе — при «забрать» (storageWithdrawItem): склад синхронизируется
//  с облаком, и тихая правка при входе могла бы вернуться оттуда и начислить дважды.
// ========================================================
function refundTeleportScrolls() {
  const p = state.player;
  let count = 0;
  const list = p.inventory || [];
  for (let i = list.length - 1; i >= 0; i--) {
    const it = list[i];
    if (it && it.shopId === 'teleportScroll') {
      count += Math.max(0, it.qty || 1);
      list.splice(i, 1);
    }
  }

  if (count <= 0) return 0;
  const gold = count * TELEPORT_SCROLL_REFUND;
  p.gold += gold;
  setTimeout(() => {
    showToast('🌀', `Свитки телепорта больше не нужны: возвращено ${gold} Оболов`);
    logLoot(`🌀 Свиток телепортации убран из игры — теперь магические тропы ведут во все стороны. За ${count} шт. возвращено ${gold} 🪙.`, 'log-info');
  }, 1800);
  return gold;
}
