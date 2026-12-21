// ========================================================
//  СИСТЕМЫ: СКЛАД (ОБЩИЙ БАНК)
//  Общий склад на 30 ячеек для ВСЕХ персонажей.
//  Хранится в localStorage отдельно от слотов.
//
//  Логика:
//  + Клик по предмету в инвентаре → весь стак кладётся на склад.
//  + Клик по предмету на складе  → весь стак забирается в инвентарь.
//  + Стакающиеся: до 1000 в ячейке (пыль — до 99 999, v0.29). Что не влезло — остаётся в инвентаре.
//  + Не стакающиеся: всегда 1 шт. на ячейку.
//  + Ключ группировки: имя + редкость + бонусные статы.
//  + Оболы не передаются.
//  + Склад не удаляется вместе с персонажем.
//
//  v0.25: СКЛАД В ОБЛАКЕ
//  + Склад общий для аккаунта: строка в таблице saves со слотом 100
//    (STORAGE_CLOUD_SLOT), data = { items, updatedAt }.
//  + В браузере остаётся копия — без интернета склад работает,
//    при связи изменения уходят в облако.
//  + Свежая версия подтягивается при входе в игру, при открытии склада и кузницы.
//  + Первая синхронизация на устройстве ОБЪЕДИНЯЕТ старый локальный склад с облачным.
// ========================================================

const STORAGE_KEY = 'l2browser_storage';
const STORAGE_MAX_SLOTS = 30;
const STORAGE_STACK_MAX = 1000;

// v0.29: пыль на складе стакается так же, как в сумке (до 99 999), остальное — до 1000.
function storageStackMax(item) {
  return item && item.isDust ? ALCHEMY_DUST_STACK_MAX : STORAGE_STACK_MAX;
}

const STORAGE_CLOUD_SLOT = 100;
const STORAGE_UPDATED_KEY = 'l2browser_storage_updated';   // когда склад менялся на этом устройстве
const STORAGE_SYNCED_KEY = 'l2browser_storage_user';       // с каким аккаунтом склад уже синхронизирован

// v0.37: у гостя («Попробовать без регистрации», cloud.js) свой склад — иначе он увидел бы
// склад прежнего игрока этого устройства, а тот потом мог бы уйти в облако без вещей.
const STORAGE_GUEST_KEY = 'l2browser_storage_guest';
const STORAGE_GUEST_UPDATED_KEY = 'l2browser_storage_guest_updated';
function storageGuestOn() { return typeof cloudIsGuest === 'function' && cloudIsGuest(); }
function storageKey() { return storageGuestOn() ? STORAGE_GUEST_KEY : STORAGE_KEY; }
function storageUpdatedKey() { return storageGuestOn() ? STORAGE_GUEST_UPDATED_KEY : STORAGE_UPDATED_KEY; }

// Вход в аккаунт из гостевого режима: склад гостя становится складом устройства без метки
// аккаунта — pullStorageFromCloud сочтёт это первой синхронизацией и объединит с облачным.
function storageAdoptGuest() {
  try {
    const items = readStorageItems(true);
    if (items.length) {
      const at = localStorage.getItem(STORAGE_GUEST_UPDATED_KEY) || new Date().toISOString();
      if (!writeStorageLocal(items, at, null, cloudUser.id)) return;
      localStorage.removeItem(STORAGE_SYNCED_KEY);
    }
    localStorage.removeItem(STORAGE_GUEST_KEY + '_bak');
    localStorage.removeItem(STORAGE_GUEST_KEY);
    localStorage.removeItem(STORAGE_GUEST_UPDATED_KEY);
  } catch (e) {
    console.warn('[storage] склад гостя не перенесён:', e);
  }
}

// Какие типы стакаются.
const STORAGE_STACKABLE_TYPES = ['material', 'consumable', 'food'];

// v0.36.3: на складе нашлась пыль старого масштаба и была поделена на 10 (для сообщения игроку).
let storageDustRescaled = false;

// --------------------------------------------------------
//  ЧТЕНИЕ / ЗАПИСЬ
// --------------------------------------------------------
// Основной ключ остаётся массивом для совместимости со старыми сохранениями.
// Копия хранит последнее подтверждённое состояние, а не содержимое до переноса:
// иначе при восстановлении можно второй раз забрать уже выданную вещь.
function validStorage(items) {
  return Array.isArray(items) && items.every(i => i && typeof i.name === 'string'
    && typeof i.type === 'string' && (i.qty == null || (Number.isSafeInteger(i.qty) && i.qty > 0)));
}

function storageOwner(guest = storageGuestOn()) {
  if (guest) return 'guest';
  return localStorage.getItem(STORAGE_SYNCED_KEY) || (typeof cloudUser !== 'undefined' && cloudUser?.id) || null;
}

function restoreStorageKey(key, value) {
  if (value == null) localStorage.removeItem(key);
  else if (localStorage.getItem(key) !== value) localStorage.setItem(key, value);
}

// При прерывании между записями только метка в слоте подтверждает перенос.
function recoverStorageWrite(guest = storageGuestOn()) {
  const key = guest ? STORAGE_GUEST_KEY : STORAGE_KEY;
  const raw = localStorage.getItem(key + '_pending');
  if (!raw) return;
  const tx = JSON.parse(raw);
  const owner = storageOwner(guest);
  if (!tx || (owner && tx.owner !== owner) || typeof tx.id !== 'string' || !Number.isInteger(tx.slot)
      || !validStorage(JSON.parse(tx.before ?? '[]'))) throw Error('Повреждён журнал склада');
  const slot = JSON.parse(localStorage.getItem(SLOT_KEY_PREFIX + tx.slot) || 'null');
  if (slot?.storageTransferId !== tx.id) {
    if (tx.queueOwner) cancelQueuedTransfer(tx.queueOwner, tx.id);
    restoreStorageKey(key, tx.before);
    restoreStorageKey(guest ? STORAGE_GUEST_UPDATED_KEY : STORAGE_UPDATED_KEY, tx.at);
    restoreStorageKey(key + '_bak', tx.backup);
  }
  localStorage.removeItem(key + '_pending');
}

// До авторизации и перемещения героев между слотами.
for (const guest of [true, false]) {
  try { recoverStorageWrite(guest); }
  catch (e) { console.error('Склад: не завершено восстановление', e); }
}

let storageReadFailed = false;
function readStorageItems(guest = storageGuestOn()) {
  recoverStorageWrite(guest);
  const key = guest ? STORAGE_GUEST_KEY : STORAGE_KEY;
  const timeKey = guest ? STORAGE_GUEST_UPDATED_KEY : STORAGE_UPDATED_KEY;
  const raw = localStorage.getItem(key);
  let items;
  try { items = JSON.parse(raw); } catch (e) { /* проверим копию */ }
  const backup = localStorage.getItem(key + '_bak');
  if (validStorage(items)) {
    // Старое сохранение без копии: защитить его уже при первом чтении.
    if (!backup) {
      try {
        const at = localStorage.getItem(timeKey);
        localStorage.setItem(key + '_bak', JSON.stringify({ items, at, owner: storageOwner(guest) }));
      } catch (e) { console.warn('Склад: не удалось создать копию', e); }
    }
    return items;
  }
  if (raw === null && !backup && !localStorage.getItem(timeKey)) return [];
  const copy = JSON.parse(backup);
  if (!copy || copy.owner !== storageOwner(guest) || !validStorage(copy.items)
      || (copy.at != null && typeof copy.at !== 'string')) {
    throw Error('Нет исправной копии склада');
  }
  restoreStorageKey(timeKey, copy.at);
  localStorage.setItem(key, JSON.stringify(copy.items));
  showToast('🏦', 'Склад восстановлен из резервной копии');
  return copy.items;
}

function loadStorage() {
  try {
    const arr = imgPathsToWebp(readStorageItems());
    // v0.36.3: пыль ÷10 — стопки без метки делятся при чтении (повторно не делятся).
    // Поделённое сразу сохраняем с прежней меткой времени, чтобы не спорить с облаком.
    if (typeof migrateDustScale === 'function' && migrateDustScale(arr) > 0) {
      storageDustRescaled = true;
      writeStorageLocal(arr, getStorageLocalUpdatedAt() || undefined);
    }
    arr.forEach(syncArmorDefense);
    arr.forEach(refreshT5MaterialIcon);
    arr.forEach(refreshFoodIcon);
    // v0.33: старые рубины и сапфиры (обычный дроп) изъяты — со склада тоже
    const items = typeof isRetiredGem === 'function' ? arr.filter(i => !isRetiredGem(i)) : arr;
    storageReadFailed = false;
    return items;
  } catch (e) {
    if (!storageReadFailed) {
      console.error('Склад: не удалось прочитать', e);
      showToast('⚠', 'Склад не удалось прочитать. Операции со складом заблокированы.');
    }
    storageReadFailed = true;
    return [];
  }
}

// Запись героя идёт последней. До неё облако и интерфейс не видят успеха.
function writeStorageLocal(arr, updatedAt, payload, owner) {
  let previous;
  try {
    if (!validStorage(arr)) throw Error('Неверные данные склада');
    readStorageItems();
    const key = storageKey();
    const at = updatedAt || new Date().toISOString();
    previous = {
      before: localStorage.getItem(key), at: localStorage.getItem(storageUpdatedKey()),
      backup: localStorage.getItem(key + '_bak'), owner: storageOwner(),
    };
    if (payload) {
      if (state.activeSlotIndex == null) throw Error('Нет активного героя');
      if (cloudIsReady()) {
        if (previous.owner && previous.owner !== cloudUser.id) throw Error('Склад другого аккаунта');
        previous.queueOwner = cloudUser.id;
      }
      previous.id = previous.queueOwner ? crypto.randomUUID() : Date.now() + '-' + Math.random();
      previous.slot = state.activeSlotIndex;
      localStorage.setItem(key + '_pending', JSON.stringify(previous));
    }
    const copy = { items: arr, at, owner: owner === undefined ? previous.owner : owner };
    localStorage.setItem(key + '_bak', JSON.stringify(copy));
    localStorage.setItem(storageUpdatedKey(), at);
    localStorage.setItem(key, JSON.stringify(arr));
    if (previous.queueOwner) {
      queueSave(previous.queueOwner, previous.id, [
        { slot: previous.slot, data: payload },
        { slot: STORAGE_CLOUD_SLOT, data: { items: arr, updatedAt: at } },
      ]);
    }
    if (payload && !writeSlot(previous.slot, payload, previous.id)) throw Error('Не записан герой');
    if (payload) {
      // После записи слота перенос уже состоялся. Очистку можно повторить при чтении.
      try { localStorage.removeItem(key + '_pending'); }
      catch (e) { console.warn('Склад: не удалось очистить журнал', e); }
    }
    return true;
  } catch (e) {
    console.error('Склад: не удалось сохранить', e);
    try {
      if (payload && previous?.id) recoverStorageWrite();
      else if (previous) {
        restoreStorageKey(storageKey(), previous.before);
        restoreStorageKey(storageUpdatedKey(), previous.at);
        restoreStorageKey(storageKey() + '_bak', previous.backup);
      }
    } catch (err) {
      console.error('Склад: не удалось вернуть данные', err);
    }
    showToast('⚠', 'Не удалось сохранить склад. Операция отменена.');
    return false;
  }
}

function saveStorage(arr) {
  if (!writeStorageLocal(arr)) return false;
  void pushStorageToCloud();
  return true;
}

// При отказе возвращаем те же объекты, которые используются кнопками в окнах.
function beginStorageTransfer() {
  if (__storagePulling) {
    showToast('🏦', 'Склад обновляется из облака…');
    return null;
  }
  const items = loadStorage();
  if (storageReadFailed) return null;
  const p = state.player;
  const before = { gold: p.gold };
  const inventory = p.inventory.slice();
  const quantities = inventory.map(i => i.qty);
  return {
    items,
    replace(field, value) {
      before[field] = p[field];
      p[field] = value;
    },
    cancel() {
      Object.assign(p, before);
      inventory.forEach((item, i) => { item.qty = quantities[i]; });
      p.inventory.splice(0, p.inventory.length, ...inventory);
    },
    commit() {
      const payload = currentSlotPayload();
      if (!writeStorageLocal(this.items, undefined, payload)) {
        this.cancel();
        return false;
      }
      publishCurrentSlot(payload, false, true);
      return true;
    },
  };
}

// --------------------------------------------------------
//  ОБЛАКО (v0.25)
// --------------------------------------------------------
let __storagePulling = null;

function storageCloudOn() {
  return typeof cloudIsReady === 'function' && cloudIsReady();
}

function getStorageLocalUpdatedAt() {
  try { return localStorage.getItem(storageUpdatedKey()) || null; } catch (e) { return null; }
}

async function pushStorageToCloud() {
  if (!storageCloudOn()) return;
  const uid = cloudUser.id;
  const payload = { items: loadStorage(), updatedAt: getStorageLocalUpdatedAt() || new Date().toISOString() };
  if (storageReadFailed) return;
  const res = await cloudSaveSlot(STORAGE_CLOUD_SLOT, payload);
  if (uid === cloudUser?.id && res?.ok) updateStorageCounters();
}

// Сложить два склада: одинаковые стакающиеся предметы — в одну стопку (до 1000).
function mergeStorageArrays(base, extra) {
  const result = base.map(s => ({ ...s }));
  (extra || []).forEach(item => {
    const qty = item.qty || 1;
    if (STORAGE_STACKABLE_TYPES.includes(item.type)) {
      let left = qty;
      const key = getStorageGroupKey(item);
      result.forEach(s => {
        if (left <= 0 || getStorageGroupKey(s) !== key) return;
        const add = Math.min(storageStackMax(s) - (s.qty || 1), left);
        if (add > 0) { s.qty = (s.qty || 1) + add; left -= add; }
      });
      while (left > 0) {
        const add = Math.min(storageStackMax(item), left);
        result.push({ ...item, qty: add });
        left -= add;
      }
    } else {
      result.push({ ...item });
    }
  });
  return result;
}

// Подтянуть склад из облака. Возвращает true, если локальный склад изменился.
function pullStorageFromCloud() {
  if (!storageCloudOn()) return Promise.resolve(false);
  if (__storagePulling) return __storagePulling;
  __storagePulling = (async () => {
    const uid = cloudUser.id;
    if (cloudPending(STORAGE_CLOUD_SLOT)) { void flushSaveQueue(); return false; }
    const res = await cloudFetchSlot(STORAGE_CLOUD_SLOT);
    if (!res?.ok || uid !== cloudUser?.id || cloudPending(STORAGE_CLOUD_SLOT)) return false;
    const oldRevision = readSaveQueue(uid).versions[STORAGE_CLOUD_SLOT];

    const cloud = res.data && Array.isArray(res.data.items) ? res.data : null;
    // v0.36.3: облачный склад тоже в новом масштабе пыли — до слияния с локальным
    if (cloud) cloud.items.forEach(syncArmorDefense);
    if (cloud && typeof migrateDustScale === 'function') migrateDustScale(cloud.items);
    const local = loadStorage();
    if (storageReadFailed) return false;
    const localAt = getStorageLocalUpdatedAt();
    let synced = null;
    try { synced = localStorage.getItem(STORAGE_SYNCED_KEY); } catch (e) {}

    if (synced === uid && oldRevision && !cloud && local.length) {
      // Не стирать местный склад при исчезновении серверной строки.
      await pushStorageToCloud();
      return false;
    }
    if (synced === uid && cloud && oldRevision !== undefined && oldRevision !== res.revision) {
      // Даже при рассинхроне часов не затереть новую серверную версию старой местной.
      if (!writeStorageLocal(cloud.items, cloud.updatedAt)) return false;
      rememberRevision(STORAGE_CLOUD_SLOT, res.revision ?? null);
      return true;
    }
    rememberRevision(STORAGE_CLOUD_SLOT, res.revision ?? null);
    if (synced === cloudUser.id) {
      // Обычный случай: тот же аккаунт. Берём что новее.
      if (cloud && (!localAt || cloud.updatedAt > localAt)) {
        return writeStorageLocal(cloud.items, cloud.updatedAt);
      }
      if (!cloud || (localAt && localAt > cloud.updatedAt)) pushStorageToCloud();   // изменения без связи
      return false;
    }

    if (!synced) {
      // Первая синхронизация на этом устройстве: ничего не теряем — объединяем.
      if (cloud && cloud.items.length) {
        const merged = local.length ? mergeStorageArrays(cloud.items, local) : cloud.items;
        if (!writeStorageLocal(merged, undefined, null, cloudUser.id)) return false;
        if (local.length) {
          logLoot('🏦 Склад этого устройства объединён со складом в облаке.', 'log-info');
          showToast('🏦', 'Склад объединён с облачным');
        }
      } else if (!local.length) {
        return false;
      }
      await pushStorageToCloud();
      return true;
    }

    // На этом устройстве раньше играли другим аккаунтом — его склад сюда не смешиваем.
    if (!writeStorageLocal(cloud ? cloud.items : [], cloud ? cloud.updatedAt : undefined, null, cloudUser.id)) return false;
    try { localStorage.setItem(STORAGE_SYNCED_KEY, cloudUser.id); } catch (e) {}
    return true;
  })().catch(e => {
    console.warn('[storage] pull:', e);
    return false;
  }).finally(() => { __storagePulling = null; });
  return __storagePulling;
}

// Подтянуть и перерисовать то, что сейчас открыто (склад / кузница).
function refreshStorageFromCloud() {
  return pullStorageFromCloud().then(changed => {
    if (!changed) return;
    if (document.getElementById('storage-overlay')?.classList.contains('active')) renderStorageWindow();
    if (typeof renderForgeAll === 'function' && document.getElementById('forge-overlay')?.classList.contains('active')) renderForgeAll();
  });
}

// --------------------------------------------------------
//  КЛЮЧ ГРУППИРОВКИ
//  Имя + редкость + бонусные статы. Материалы — только по имени.
// --------------------------------------------------------
function getStorageGroupKey(item) {
  const rarity = item.rarity || 'white';
  const bs = item.bonusStats || {};
  const bonusStr = Object.keys(bs)
    .filter(k => bs[k] > 0)
    .sort()
    .map(k => k + ':' + bs[k])
    .join(',');
  return item.name + '|' + rarity + '|' + bonusStr;
}

// --------------------------------------------------------
//  ОКНО
// --------------------------------------------------------
function openStorage() {
  if (!isTownLoc(state.player.currentLocation)) return;   // v0.36: Андервуд или Ильград

  if (typeof cancelWaitingForResume === 'function') {
    cancelWaitingForResume('открыт склад');
  }

  document.getElementById('storage-overlay').classList.add('active');
  renderStorageWindow();
  refreshStorageFromCloud();   // v0.25: свежая версия из облака (если изменилась — перерисуем)

  // v0.35.1: кладовщица Вирна — статья в Энциклопедии и «Поговорить».
  // Старый герой, у которого на складе уже что-то лежит, сразу получает тему «Тебе не интересно…» (без записи в летописи).
  const c = state.player.chronicle;
  if (c && loadStorage().length > 0) {
    if (!c.deeds) c.deeds = {};
    if (!c.deeds['storage.deposit']) c.deeds['storage.deposit'] = Date.now();
    if (!c.firsts) c.firsts = {};
    if (!c.firsts['storage.deposit']) c.firsts['storage.deposit'] = Date.now();
  }
  if (typeof unlockLore === 'function') unlockLore('keeper');
  if (typeof updateTalkButtons === 'function') updateTalkButtons();
}

// v0.35.1: дело на Складе — тема в разговоре + отношения с кладовщицей (+1 не чаще раза в день).
function keeperDeed(key) {
  if (typeof markDeed === 'function') markDeed(key);
  if (typeof rapportService === 'function') rapportService('keeper');
}

// v0.35.1: что лежит на складе — для реплики Вирны («помню каждую»).
function keeperStoreSummary() {
  const arr = loadStorage();
  const dustNames = Object.values(ALCHEMY_DUST || {}).map(d => d.name);
  const dust = arr.filter(i => dustNames.includes(i.name)).reduce((s, i) => s + (i.qty || 0), 0);
  const n = arr.length, n10 = n % 10, n100 = n % 100;
  const cellsWord = (n10 === 1 && n100 !== 11) ? 'ячейка' : (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) ? 'ячейки' : 'ячеек';
  return { cells: n, cellsWord, dust };
}

// v0.35.1: другие герои аккаунта (склад у них общий) — имена, кроме текущего.
function keeperOtherHeroes() {
  const names = [];
  for (let i = 0; i < SLOT_COUNT; i++) {
    if (i === state.activeSlotIndex) continue;
    let name = null;
    const cloud = typeof cloudGetCachedSlot === 'function' ? cloudGetCachedSlot(i) : null;
    if (cloud && cloud.data && cloud.data.player) name = cloud.data.player.name;
    if (!name) { const m = readSlotMeta(i); if (m.used) name = m.name; }
    if (name && name !== state.player.name && !names.includes(name)) names.push(name);
  }
  return names;
}

function closeStorage() {
  document.getElementById('storage-overlay').classList.remove('active');
}

// --------------------------------------------------------
//  РЕНДЕР ОКНА
//  Слева — инвентарь игрока.
//  Справа — склад.
// --------------------------------------------------------
function renderStorageWindow() {
  renderStorageInventoryPanel();
  renderStorageStoragePanel();
  updateStorageCounters();
}

function updateStorageCounters() {
  const invEl = document.getElementById('storage-inv-count');
  if (invEl) invEl.textContent = state.player.inventory.length + ' / ' + invMaxSlots();

  const storeEl = document.getElementById('storage-store-count');
  if (storeEl) {
    const arr = loadStorage();
    const cloudOn = storageCloudOn();
    if (storageReadFailed) {
      storeEl.textContent = 'Склад недоступен';
      storeEl.title = 'Не удалось прочитать сохранение';
      return;
    }
    storeEl.textContent = arr.length + ' / ' + STORAGE_MAX_SLOTS + (cloudOn ? ' ☁' : ' 💾');
    storeEl.title = cloudOn ? 'Склад в облаке — общий для всех героев аккаунта на любом устройстве'
                            : 'Склад только в этом браузере (нет входа в аккаунт или облако недоступно)';
  }
}

// --- Панель инвентаря (слева) ---
let storageInvPage = 0;   // какая страница сумки открыта в окне склада

function sortStorageInventory() {
  sortInventory();
  storageInvPage = 0;
  renderStorageInventoryPanel();
}

function sortStorage() {
  if (__storagePulling) { showToast('🏦', 'Склад обновляется из облака…'); return; }
  const items = loadStorage();
  if (storageReadFailed) return;
  if (sortInventoryItems(items)) saveStorage(items);
  hideTooltip();
  renderStorageStoragePanel();
  updateStorageCounters();
}

function renderStorageInventoryPanel() {
  const grid = document.getElementById('storage-inv-grid');
  if (!grid) return;
  grid.innerHTML = '';

  const inv = state.player.inventory;

  grid.appendChild(createAlbumSlot()); // Та же нумерация вещей, что и в сумке.
  // Раньше тут были видны только первые 30 — вещи со 2-й и 3-й страницы на склад было не положить.
  const PAGE_SIZE = INVENTORY_PAGE_SIZE;
  const pages = invPages();
  storageInvPage = Math.max(0, Math.min(storageInvPage, pages - 1));
  const startIdx = storageInvPage * PAGE_SIZE;
  const maxSlots = invMaxSlots();

  for (let i = 0; i < PAGE_SIZE; i++) {
    const globalIdx = startIdx + i;
    const item = inv[globalIdx];
    const slot = document.createElement('div');

    if (!item && globalIdx >= maxSlots) {
      // ячейка ещё не открыта (её откроет Заплечник)
      slot.className = 'inv-slot locked';
      slot.title = 'Заплечник ещё не дорос. Его поручения — +1 ячейка';
      slot.innerHTML = '🔒';
    } else if (item) {
      const isConsumable = item.type === 'consumable';
      const isFood = item.type === 'food';
      const rarityClass = (item.rarity && item.rarity !== 'white') ? ' rarity-' + item.rarity : '';

      slot.className = 'inv-slot' + (isConsumable ? ' consumable' : '') + (isFood ? ' food' : '') + rarityClass;
      slot.innerHTML = `${item.icon}<div class="item-name">${item.name}</div>${item.qty > 1 ? `<div class="qty">${item.qty}</div>` : ''}`;
      slot.onclick = () => storageDepositItem(item);
      slot.onmouseenter = (e) => showItemTooltip(e, item);
      slot.onmouseleave = () => leaveTooltip();
    } else {
      slot.className = 'inv-slot empty';
    }
    grid.appendChild(slot);
  }

  renderStorageInvPages(grid, pages);
}

// Кнопки страниц сумки под сеткой (контейнер создаётся тут же, разметку не трогаем).
function renderStorageInvPages(grid, pages) {
  let cont = document.getElementById('storage-inv-pages');
  if (!cont) {
    cont = document.createElement('div');
    cont.id = 'storage-inv-pages';
    cont.className = 'storage-pages';
    grid.after(cont);
  }
  cont.innerHTML = '';
  for (let i = 0; i < pages; i++) {
    const btn = document.createElement('button');
    btn.className = 'inventory-page-btn' + (storageInvPage === i ? ' active' : '');
    btn.textContent = (i + 1);
    btn.onclick = () => { storageInvPage = i; renderStorageInventoryPanel(); };
    cont.appendChild(btn);
  }
}

// --- Панель склада (справа) ---
function renderStorageStoragePanel() {
  const grid = document.getElementById('storage-store-grid');
  if (!grid) return;
  grid.innerHTML = '';

  const arr = loadStorage();
  const renderedAt = getStorageLocalUpdatedAt();
  if (typeof refreshItemIcons === 'function') refreshItemIcons(arr);

  // v0.25: после объединения складов ячеек может быть больше 30 — показываем все.
  const cells = Math.max(STORAGE_MAX_SLOTS, arr.length);
  for (let i = 0; i < cells; i++) {
    const item = arr[i];
    const slot = document.createElement('div');

    if (item) {
      const isConsumable = item.type === 'consumable';
      const isFood = item.type === 'food';
      const rarityClass = (item.rarity && item.rarity !== 'white') ? ' rarity-' + item.rarity : '';

      slot.className = 'inv-slot' + (isConsumable ? ' consumable' : '') + (isFood ? ' food' : '') + rarityClass;
      slot.innerHTML = `${item.icon}<div class="item-name">${item.name}</div>${item.qty > 1 ? `<div class="qty">${item.qty}</div>` : ''}`;
      slot.onclick = () => storageWithdrawItem(i, renderedAt);
      slot.onmouseenter = (e) => showItemTooltip(e, item);
      slot.onmouseleave = () => leaveTooltip();
    } else {
      slot.className = 'inv-slot empty';
    }
    grid.appendChild(slot);
  }
}

// --------------------------------------------------------
//  ЛОГИКА: ПОЛОЖИТЬ НА СКЛАД
//  Инвентарь → Склад.
//  + Стакается с уже лежащим на складе, до 1000.
//  + Что не влезло — остаётся в инвентаре.
//  + Если новой ячейки нет и склад полон — тост.
// --------------------------------------------------------
function storageDepositItem(item) {
  const p = state.player;
  if (!p.inventory.includes(item)) return;
  const transfer = beginStorageTransfer();
  if (!transfer) return;
  const arr = transfer.items;
  const isStackable = STORAGE_STACKABLE_TYPES.includes(item.type);

  // Если стакается — ищем такую же группу на складе.
  let targetIdx = -1;
  if (isStackable) {
    const key = getStorageGroupKey(item);
    targetIdx = arr.findIndex(s => getStorageGroupKey(s) === key && (s.qty || 1) < storageStackMax(s));
  }

  let movedQty = 0;

  if (isStackable && targetIdx >= 0) {
    // Стакаем в существующую ячейку.
    const free = storageStackMax(arr[targetIdx]) - (arr[targetIdx].qty || 1);
    const move = Math.min(free, item.qty);
    arr[targetIdx].qty = (arr[targetIdx].qty || 1) + move;
    movedQty = move;

    // Уменьшаем инвентарь.
    item.qty -= move;
    if (item.qty <= 0) {
      const idx = p.inventory.indexOf(item);
      if (idx >= 0) p.inventory.splice(idx, 1);
    }
  } else {
    // Кладём в новую ячейку.
    if (arr.length >= STORAGE_MAX_SLOTS) {
      showToast('🏦', 'Склад полон');
      logLoot(`🏦 Склад полон — «${item.name}» не поместился.`, 'log-info');
      return;
    }

    // Если стакается и не влезло в существующую — берём до лимита стопки, остаток остаётся.
    const move = isStackable ? Math.min(storageStackMax(item), item.qty) : 1;
    const clone = { ...item, qty: move };
    arr.push(clone);
    movedQty = move;

    item.qty -= move;
    if (item.qty <= 0) {
      const idx = p.inventory.indexOf(item);
      if (idx >= 0) p.inventory.splice(idx, 1);
    }
  }

  if (!transfer.commit()) return;
  renderStorageWindow();
  renderInventory();
  updateInventoryFooter();

  if (movedQty > 0) {
    const qtyStr = movedQty > 1 ? ` ×${movedQty}` : '';
    logLoot(`🏦 На склад: ${item.name}${qtyStr}`, 'log-info');
    keeperDeed('storage.deposit');
  }
}

// --------------------------------------------------------
//  ЛОГИКА: ЗАБРАТЬ СО СКЛАДА
//  Склад → Инвентарь.
//  + Стакается с инвентарём, если такой предмет есть.
//  + Иначе занимает новую ячейку инвентаря.
// --------------------------------------------------------
function storageWithdrawItem(storageIdx, renderedAt) {
  const p = state.player;
  const transfer = beginStorageTransfer();
  if (!transfer) return;
  const arr = transfer.items;
  if (renderedAt !== getStorageLocalUpdatedAt()) {
    renderStorageWindow();
    showToast('🏦', 'Склад изменился. Выберите предмет ещё раз');
    return;
  }
  const item = arr[storageIdx];
  if (!item) return;

  // v0.26: свиток телепортации убран — со склада он не берётся, а превращается в Оболы
  if (item.shopId === 'teleportScroll') {
    const n = Math.max(0, item.qty || 1);
    const gold = n * TELEPORT_SCROLL_REFUND;
    arr.splice(storageIdx, 1);
    p.gold += gold;
    if (!transfer.commit()) return;
    renderStorageWindow();
    updateTopStatus();
    updateInventoryFooter();
    showToast('🌀', `Свиток больше не нужен: +${gold} Оболов`);
    logLoot(`🌀 Свиток телепортации ×${n} со склада обменян на ${gold} 🪙 (теперь — магические тропы).`, 'log-info');
    return;
  }

  const isStackable = STORAGE_STACKABLE_TYPES.includes(item.type);
  const qtyToMove = isStackable ? (item.qty || 1) : 1;
  if (typeof migrateJewelryMilestones === 'function') migrateJewelryMilestones(item);   // v0.25: старая бижутерия с другого устройства
  if (typeof migrateWeaponBaseStats === 'function') migrateWeaponBaseStats(item);       // v0.25: старые статы оружия
  if (typeof migrateRefineFlatBonuses === 'function') migrateRefineFlatBonuses(item);   // v0.25: HP/MP/реген подгонки по тиру

  // Пробуем стакать в инвентарь.
  if (isStackable) {
    const existing = p.inventory.find(i => {
      if (i.type !== item.type) return false;
      if (i.name !== item.name) return false;
      const a = getStorageGroupKey(i);
      const b = getStorageGroupKey(item);
      return a === b;
    });
    if (existing) {
      existing.qty = (existing.qty || 1) + qtyToMove;
      // Убираем из склада.
      if ((item.qty || 1) - qtyToMove <= 0) {
        arr.splice(storageIdx, 1);
      } else {
        item.qty -= qtyToMove;
      }
      if (!transfer.commit()) return;
      renderStorageWindow();
      renderInventory();
      updateInventoryFooter();
      logLoot(`🏦 Со склада: ${item.name} ×${qtyToMove}`, 'log-info');
      return;
    }
  }

  // Нет стака — нужна новая ячейка в инвентаре.
  if (p.inventory.length >= invMaxSlots()) {
    showToast('📦', 'Инвентарь переполнен');
    logLoot(`📦 Инвентарь переполнен — «${item.name}» остался на складе.`, 'log-info');
    return;
  }

  // Создаём копию в инвентаре.
  const clone = { ...item, qty: qtyToMove };
  p.inventory.push(clone);

  // Убираем из склада.
  if ((item.qty || 1) - qtyToMove <= 0) {
    arr.splice(storageIdx, 1);
  } else {
    item.qty -= qtyToMove;
  }

  if (!transfer.commit()) return;
  renderStorageWindow();
  renderInventory();
  updateInventoryFooter();

  const qtyStr = qtyToMove > 1 ? ` ×${qtyToMove}` : '';
  logLoot(`🏦 Со склада: ${item.name}${qtyStr}`, 'log-info');
}