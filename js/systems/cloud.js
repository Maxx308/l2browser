// ========================================================
//  СИСТЕМЫ: ОБЛАЧНЫЕ СОХРАНЕНИЯ (SUPABASE)
//  Вход / регистрация по email+паролю, синхронизация
//  5 слотов с таблицей public.saves.
//
//  ЭТАП 1 (v0.13a): инициализация клиента Supabase.
//  ЭТАП 2 (v0.13b): вход / регистрация / выход + UI.
//  ЭТАП 2.1 (v0.13c): перевод ошибок Supabase на русский.
//  ЭТАП 3.1 (v0.13d): функции работы со слотами.
//  ЭТАП 3.2 (v0.13e): дублирование save/delete в облако.
//  ЭТАП 3.3 (v0.13f): кэш облачных слотов + prefetch.
//  ЭТАП 3.4 (v0.13g): cloudPrefetchSlots после getSession.
//  ЭТАП 4.1 (v0.13h): сравнение локального и облачного.
//  ЭТАП 4.2 (v0.13i): модалка конфликта.
//  ЭТАП 4.3 (v0.13j): интеграция в onSlotClick.
//  ЭТАП 6 (v0.13k): тосты для игрока.
//  УР.2.1 (v0.13l): проверка доступа + мастер-режим.
//  УР.2.2 (v0.13m): миграция локальных сейвов в облако.
//  УР.2.2 fix (v0.13n): миграция вызывается после префетча.
//  УР.2.3 (v0.13o): админ-режим — кнопка ЧИТ только для админов.
//
//  НОВОЕ (v0.15):
//  + В initCloud() добавлен вызов updateLeaderboardButtonVisibility()
//    рядом с updateCheatButtonVisibility() — чтобы кнопка 🏆
//    в городе показывалась только залогиненным.
//  + В onAuthStateChange() через 1.5 сек после входа вызывается
//    cloudCleanupLeaderboardGhosts() — чистка призраков в рейтинге.
// ========================================================

const SUPABASE_URL = 'https://duczivjvdjwzarfqfxso.supabase.co';
const SUPABASE_KEY = 'sb_publishable_vdpufq3NkcfA-3-6C3h2tg_9sajC9qg';

// ---- МАСТЕР-СПИСОК ----
const CLOUD_MASTER_EMAILS = [
  'dolgiy05@mail.ru',
];

// ---- АДМИНЫ (v0.13o) ----
// Email-ы, которым доступна кнопка «ЧИТ» и высокие рейты.
// Сравниваем в нижнем регистре.
const CLOUD_ADMIN_EMAILS = [
  'dolgiy05@mail.ru',
];

let supabaseClient = null;
let cloudUser = null;

const SUPABASE_TABLE = 'saves';

let cloudSlotsCache = {};

// --------------------------------------------------------
//  АНТИ-СПАМ ДЛЯ ТОСТОВ
// --------------------------------------------------------
let __cloudLastToastAt = {
  saved:  0,
  error:  0,
  offline: 0,
};

const CLOUD_TOAST_THROTTLE_MS = 30 * 1000;

function cloudToastThrottled(key, icon, text, kind) {
  const now = Date.now();
  const last = __cloudLastToastAt[key] || 0;
  const throttle = (kind === 'offline') ? 0 : CLOUD_TOAST_THROTTLE_MS;

  if (throttle > 0 && now - last < throttle) return;
  __cloudLastToastAt[key] = now;

  if (typeof showToast === 'function') showToast(icon, text);
}

function cloudResetOfflineFlag() {
  __cloudLastToastAt.offline = 0;
}

// --------------------------------------------------------
//  ВНУТРЕННИЙ ХЕЛПЕР: подтянуть слоты и перерисовать
// --------------------------------------------------------
function cloudRefreshSlotsAndUI() {
  if (!cloudUser) return;
  if (typeof cloudPrefetchSlots !== 'function') return;

  cloudPrefetchSlots().then(() => {
    const startScreen = document.getElementById('start-screen');
    if (startScreen && startScreen.classList.contains('active')) {
      if (typeof renderSlots === 'function') renderSlots();
      if (typeof updateCloudAccessGate === 'function') updateCloudAccessGate();

      if (typeof cloudTryShowMigrationModal === 'function') {
        cloudTryShowMigrationModal();
      }

      if (typeof updateCheatButtonVisibility === 'function') {
        updateCheatButtonVisibility();
      }

      // ---- НОВОЕ: обновить видимость кнопки рейтинга ----
      if (typeof updateLeaderboardButtonVisibility === 'function') {
        updateLeaderboardButtonVisibility();
      }
    }
  });
}

// --------------------------------------------------------
//  ПРОВЕРКА ДОСТУПА
// --------------------------------------------------------

function cloudIsMasterUnlocked() {
  return localStorage.getItem('l2browser_master') === '1';
}

function cloudSetMasterUnlocked(value) {
  if (value) {
    localStorage.setItem('l2browser_master', '1');
    console.log('[cloud] Мастер-режим включён. Игра доступна без входа.');
  } else {
    localStorage.removeItem('l2browser_master');
    console.log('[cloud] Мастер-режим выключен.');
  }
  if (typeof renderCloudAuth === 'function') renderCloudAuth();
  if (typeof updateCloudAccessGate === 'function') updateCloudAccessGate();
  if (typeof updateCheatButtonVisibility === 'function') updateCheatButtonVisibility();
  if (typeof updateLeaderboardButtonVisibility === 'function') updateLeaderboardButtonVisibility();
}

function cloudIsAllowedToPlay() {
  if (cloudUser) return true;
  if (cloudIsMasterUnlocked()) return true;
  if (cloudIsGuest()) return true;
  return false;
}

// --------------------------------------------------------
//  v0.37: ГОСТЕВОЙ РЕЖИМ («Попробовать без регистрации»)
//  Без облака и без ограничений: герои и склад гостя живут только в этом браузере
//  (слоты помечены uid 'guest' — slotOwnerId в slots.js, склад под своим ключом —
//  storageKey в storage.js, чтобы гость не видел склад прежнего игрока устройства).
//  Вошёл в аккаунт из гостевого режима — гостевые герои и склад переходят в аккаунт
//  (guestAdoptIntoAccount), дальше их сам заливает cloudAutoSyncLocalSlots.
// --------------------------------------------------------
const GUEST_FLAG_KEY = 'l2browser_guest';
const GUEST_UID = 'guest';

function cloudIsGuest() {
  if (cloudUser) return false;
  try { return localStorage.getItem(GUEST_FLAG_KEY) === '1'; } catch (e) { return false; }
}

function cloudRefreshStartAccess() {
  if (typeof slotsClaimForAccount === 'function') slotsClaimForAccount();
  if (typeof renderCloudAuth === 'function') renderCloudAuth();
  if (typeof updateCloudAccessGate === 'function') updateCloudAccessGate();
  if (typeof renderSlots === 'function') renderSlots();
  if (typeof updateLeaderboardButtonVisibility === 'function') updateLeaderboardButtonVisibility();
  if (typeof updateGuestChip === 'function') updateGuestChip();
}

function cloudStartGuest() {
  try { localStorage.setItem(GUEST_FLAG_KEY, '1'); } catch (e) {
    if (typeof showToast === 'function') showToast('⚠', 'Браузер не даёт сохранять — гостевой режим здесь не сработает (режим инкогнито?)');
    return;
  }
  cloudRefreshStartAccess();
  if (typeof showToast === 'function') showToast('🎮', 'Гостевой режим: создайте героя. Он сохранится только в этом браузере');
}

function cloudStopGuest() {
  try { localStorage.removeItem(GUEST_FLAG_KEY); } catch (e) {}
  cloudRefreshStartAccess();
}

// Напоминания гостю (без навязчивости): кнопка «ГОСТЬ» в шапке всегда, а тост и строка
// в журнале — через 15 минут игры, потом раз в 45 минут. Считается только время в игре
// при открытой вкладке.
const GUEST_REMIND_FIRST_MIN = 15;
const GUEST_REMIND_EVERY_MIN = 45;
let __guestPlayMin = 0;
let __guestNextRemindMin = GUEST_REMIND_FIRST_MIN;

function updateGuestChip() {
  const el = document.getElementById('top-guest');
  if (el) el.style.display = cloudIsGuest() ? '' : 'none';
}

function guestRemind() {
  if (typeof showToast === 'function') {
    showToast('💾', 'Вы играете как гость — герой хранится только в этом браузере. Зарегистрируйтесь, чтобы не потерять его');
  }
  if (typeof logLoot === 'function') {
    logLoot('💾 Гостевой режим: герой хранится только в этом браузере — очистка браузера его сотрёт. Зарегистрируйтесь (кнопка «ГОСТЬ» вверху), и герой перейдёт в аккаунт.', 'log-info');
  }
}

function guestChipClick() {
  const ok = confirm('Вы играете как гость: герой хранится только в этом браузере.\n\n'
    + 'Перейти к регистрации? Герой сохранится, а после входа в аккаунт перейдёт туда.');
  if (ok && typeof exitToCharacterSelect === 'function') exitToCharacterSelect(false);
}

setInterval(() => {
  updateGuestChip();
  if (!cloudIsGuest() || document.hidden) return;
  const start = document.getElementById('start-screen');
  const inGame = !(start && start.classList.contains('active'))
    && typeof state !== 'undefined' && state.activeSlotIndex !== null && state.activeSlotIndex !== undefined;
  if (!inGame) return;
  __guestPlayMin++;
  if (__guestPlayMin >= __guestNextRemindMin) {
    __guestNextRemindMin = __guestPlayMin + GUEST_REMIND_EVERY_MIN;
    guestRemind();
  }
}, 60000);

// Вход в аккаунт, пока включён гостевой режим: гостевые герои и склад переходят в аккаунт.
// Ячейку, где у этого аккаунта на устройстве отложен свой герой, не занимаем — гостевой
// там остаётся отложенным (вернётся, если снова зайти гостем).
function guestAdoptIntoAccount() {
  let flag = null;
  try { flag = localStorage.getItem(GUEST_FLAG_KEY); } catch (e) {}
  if (flag !== '1' || !cloudUser || !cloudUser.id || typeof SLOT_COUNT === 'undefined') return;
  const uid = cloudUser.id;
  let moved = 0;
  try {
    for (let i = 0; i < SLOT_COUNT; i++) {
      const key = SLOT_KEY_PREFIX + i;
      const ownParked = localStorage.getItem(slotParkKey(uid, i));
      let raw = localStorage.getItem(key);
      let data = null;
      try { data = raw ? JSON.parse(raw) : null; } catch (e) { data = null; }
      if (!data) {   // ячейка пустая — может, тут отложенный гостевой герой
        const gp = localStorage.getItem(slotParkKey(GUEST_UID, i));
        if (!gp || ownParked) continue;
        try { data = JSON.parse(gp); } catch (e) { continue; }
        localStorage.removeItem(slotParkKey(GUEST_UID, i));
        const gbak = localStorage.getItem(slotParkKey(GUEST_UID, i) + '_bak');
        if (gbak) { localStorage.setItem(slotBackupKey(i), gbak); localStorage.removeItem(slotParkKey(GUEST_UID, i) + '_bak'); }
      } else if (data.uid !== GUEST_UID) {
        continue;
      } else if (ownParked) {
        slotPark(GUEST_UID, i);
        continue;
      }
      data.uid = uid;
      delete data.cloudSeen;
      localStorage.setItem(key, JSON.stringify(data));
      moved++;
    }
    // Склад гостя → склад аккаунта: «первая синхронизация» в pullStorageFromCloud объединит его с облачным.
    if (typeof storageAdoptGuest === 'function') storageAdoptGuest();
    localStorage.removeItem(GUEST_FLAG_KEY);
  } catch (e) {
    console.warn('[guest] перенос в аккаунт не удался:', e);
    return;
  }
  if (moved && typeof showToast === 'function') showToast('☁️', `Гостевые герои перенесены в аккаунт: ${moved}`);
}

// --------------------------------------------------------
//  АДМИН-РЕЖИМ (v0.13o)
// --------------------------------------------------------

// Является ли текущий игрок админом?
function cloudIsAdmin() {
  if (cloudUser && cloudUser.email) {
    const e = String(cloudUser.email).toLowerCase().trim();
    if (CLOUD_ADMIN_EMAILS.indexOf(e) >= 0) return true;
  }
  if (cloudIsMasterUnlocked()) return true;

  return false;
}

// Показать / скрыть кнопку «ЧИТ» в шапке.
function updateCheatButtonVisibility() {
  const btn = document.getElementById('btn-cheat');
  if (!btn) return;

  const isAdmin = cloudIsAdmin();

  if (isAdmin) {
    btn.style.display = '';
  } else {
    btn.style.display = 'none';
  }
}

// --------------------------------------------------------
//  ИНИЦИАЛИЗАЦИЯ
// --------------------------------------------------------
function initCloud() {
  if (typeof window.supabase === 'undefined' || typeof window.supabase.createClient !== 'function') {
    console.warn('[cloud] supabase-js не найден — облако отключено, играем локально.');
    return false;
  }

  try {
    supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    console.log('[cloud] Supabase-клиент инициализирован.');

    supabaseClient.auth.onAuthStateChange((event, session) => {
      if (session && session.user) {
        cloudUser = session.user;
      } else {
        cloudUser = null;
        cloudSlotsCache = {};
      }
      if (session && session.user) guestAdoptIntoAccount();   // v0.37: гостевые герои → в аккаунт (до облака)
      if (typeof renderCloudAuth === 'function') renderCloudAuth();

      if (session && session.user) {
        cloudRefreshSlotsAndUI();

        // ---- НОВОЕ (v0.15): чистка призраков в рейтинге ----
        // Через 1.5 секунды после входа — когда saves точно подтянулся.
        setTimeout(() => {
          if (typeof cloudCleanupLeaderboardGhosts === 'function') {
            cloudCleanupLeaderboardGhosts();
          }
        }, 1500);
      }

      if (typeof updateCloudAccessGate === 'function') {
        updateCloudAccessGate();
      }
      if (typeof updateCheatButtonVisibility === 'function') {
        updateCheatButtonVisibility();
      }
      // ---- НОВОЕ: показать кнопку рейтинга ----
      if (typeof updateLeaderboardButtonVisibility === 'function') {
        updateLeaderboardButtonVisibility();
      }
    });

    supabaseClient.auth.getSession().then(({ data }) => {
      if (data && data.session && data.session.user) {
        cloudUser = data.session.user;
        guestAdoptIntoAccount();   // v0.37
      } else {
        cloudUser = null;
      }
      if (typeof renderCloudAuth === 'function') renderCloudAuth();

      if (cloudUser) {
        cloudRefreshSlotsAndUI();
      }

      if (typeof updateCloudAccessGate === 'function') {
        updateCloudAccessGate();
      }
      if (typeof updateCheatButtonVisibility === 'function') {
        updateCheatButtonVisibility();
      }
      // ---- НОВОЕ: показать кнопку рейтинга ----
      if (typeof updateLeaderboardButtonVisibility === 'function') {
        updateLeaderboardButtonVisibility();
      }
    });

    return true;
  } catch (e) {
    console.error('[cloud] Не удалось создать клиент Supabase:', e);
    return false;
  }
}

// --------------------------------------------------------
//  ПЕРЕВОД ОШИБОК SUPABASE НА РУССКИЙ
// --------------------------------------------------------
function translateCloudError(message) {
  if (!message) return 'Неизвестная ошибка';
  const m = String(message).toLowerCase();

  if (m.includes('user already registered') || m.includes('already been registered')) {
    return 'Такая почта уже зарегистрирована. Попробуйте войти.';
  }
  if (m.includes('invalid login credentials') || m.includes('invalid credentials')) {
    return 'Неверный email или пароль.';
  }
  if (m.includes('email not confirmed')) {
    return 'Сначала подтвердите почту по ссылке из письма.';
  }
  if (m.includes('password should be at least')) {
    const numMatch = m.match(/at least (\d+)/);
    const minLen = numMatch ? numMatch[1] : '6';
    return `Пароль слишком короткий (минимум ${minLen} символов).`;
  }
  if (m.includes('password') && m.includes('should be')) {
    return 'Пароль не подходит по требованиям.';
  }
  if (m.includes('unable to validate email') || m.includes('invalid email')) {
    return 'Некорректный email.';
  }
  if (m.includes('signup') && m.includes('disabled')) {
    return 'Регистрация временно отключена.';
  }
  if (m.includes('email rate limit') || m.includes('rate limit')) {
    return 'Слишком много попыток. Подождите минуту.';
  }
  if (m.includes('user not found')) {
    return 'Пользователь с таким email не найден.';
  }
  if (m.includes('token has expired') || m.includes('expired')) {
    return 'Сессия устарела. Войдите заново.';
  }
  if (m.includes('failed to fetch') || m.includes('networkerror') || m.includes('network')) {
    return 'Нет соединения. Играем локально.';
  }
  return message;
}

// --------------------------------------------------------
//  РЕНДЕР БЛОКА АВТОРИЗАЦИИ
// --------------------------------------------------------
let cloudAuthMode = 'signin';

function openCloudAuth(mode = 'signin') {
  const dialog = document.getElementById('start-account');
  const email = document.getElementById('cloud-email')?.value;
  cloudAuthMode = mode;
  renderCloudAuth();
  const emailInput = document.getElementById('cloud-email');
  if (emailInput && dialog.open) emailInput.value = email || '';
  if (!dialog.open) {
    const passwordInput = document.getElementById('cloud-password');
    if (passwordInput) {
      passwordInput.value = '';
      setCloudStatus('');
    }
    dialog.showModal();
  }
  emailInput?.focus();
}

function renderCloudAuth() {
  const box = document.getElementById('cloud-auth');
  const dialog = document.getElementById('start-account');
  const guest = cloudIsGuest();
  const view = cloudUser ? 'account' : !supabaseClient ? 'unavailable' : cloudAuthMode;
  const key = `${view}:${guest}:${cloudUser?.email || ''}`;
  if (box.dataset.view === key) return;

  if (box.dataset.view && dialog.open && (cloudUser || box.dataset.view.startsWith('account:'))) dialog.close();
  box.dataset.view = key;

  if (view === 'account') {
    box.innerHTML = `
      <h2 id="cloud-auth-title">Аккаунт</h2>
      <p class="cloud-auth-email">${escapeHtml(cloudUser.email || 'Аккаунт')}</p>
      <p class="cloud-auth-status ok" id="cloud-auth-status" role="status">Облачное сохранение активно.</p>
      <button type="button" class="start-button secondary" onclick="cloudSignOut()">Выйти из аккаунта</button>
    `;
    return;
  }

  if (view === 'unavailable') {
    box.innerHTML = `
      <h2 id="cloud-auth-title">Вход в аккаунт</h2>
      <p class="cloud-auth-status error">Не удалось загрузить вход. Проверьте подключение и обновите страницу.</p>
      <button type="button" class="start-button secondary" onclick="location.reload()">Обновить</button>
    `;
    return;
  }

  const register = view === 'signup';
  const title = register ? 'Создать аккаунт' : 'Войти в аккаунт';
  box.innerHTML = `
    <h2 id="cloud-auth-title">${title}</h2>
    <p class="cloud-auth-hint">${guest ? 'После входа гостевой прогресс перенесётся в аккаунт.' : 'Облачное сохранение доступно с телефона и компьютера.'}</p>
    <form class="cloud-auth-form">
      <label for="cloud-email">Электронная почта</label>
      <input type="email" id="cloud-email" name="email" autocomplete="email" required>
      <label for="cloud-password">Пароль</label>
      <input type="password" id="cloud-password" name="password" autocomplete="${register ? 'new-password' : 'current-password'}" required ${register ? 'minlength="6"' : ''}>
      <button type="submit" class="start-button primary">${register ? 'Создать аккаунт' : 'Войти'}</button>
    </form>
    <p class="cloud-auth-status" id="cloud-auth-status" role="status"></p>
    <button type="button" class="start-link" onclick="openCloudAuth('${register ? 'signin' : 'signup'}')">${register ? 'Уже есть аккаунт? Войти' : 'Создать аккаунт'}</button>
    ${guest ? '<button type="button" class="start-link cloud-guest-exit" onclick="this.closest(\'dialog\').close(); cloudStopGuest()">Выйти из гостевого режима</button>' : ''}
  `;

  const form = box.querySelector('form');
  form.onsubmit = async (event) => {
    event.preventDefault();
    const submit = form.querySelector('button[type="submit"]');
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      if (register) await cloudSignUp();
      else await cloudSignIn();
    } finally {
      submit.disabled = false;
    }
  };
}

function setCloudStatus(text, kind) {
  const el = document.getElementById('cloud-auth-status');
  if (!el) return;
  el.textContent = text || '';
  el.className = 'cloud-auth-status' + (kind ? ' ' + kind : '');
}

// --------------------------------------------------------
//  РЕГИСТРАЦИЯ
// --------------------------------------------------------
async function cloudSignUp() {
  if (!supabaseClient) return;

  const emailEl = document.getElementById('cloud-email');
  const passEl = document.getElementById('cloud-password');
  if (!emailEl || !passEl) return;

  const email = (emailEl.value || '').trim();
  const password = passEl.value || '';

  if (!email || !password) {
    setCloudStatus('Введите email и пароль.', 'error');
    return;
  }
  if (password.length < 6) {
    setCloudStatus('Пароль не короче 6 символов.', 'error');
    return;
  }

  setCloudStatus('Регистрируем...', null);

  try {
    const { data, error } = await supabaseClient.auth.signUp({ email, password });
    if (error) {
      setCloudStatus('Ошибка: ' + translateCloudError(error.message), 'error');
      return;
    }

    if (data && data.user && !data.session) {
      setCloudStatus('Проверьте почту для подтверждения.', 'ok');
      return;
    }

    setCloudStatus('Готово! Вы вошли.', 'ok');
    if (typeof showToast === 'function') showToast('☁️', 'Регистрация успешна');
  } catch (e) {
    console.error('[cloud] signUp error:', e);
    setCloudStatus('Сеть недоступна. Играем локально.', 'error');
  }
}

// --------------------------------------------------------
//  ВХОД
// --------------------------------------------------------
async function cloudSignIn() {
  if (!supabaseClient) return;

  const emailEl = document.getElementById('cloud-email');
  const passEl = document.getElementById('cloud-password');
  if (!emailEl || !passEl) return;

  const email = (emailEl.value || '').trim();
  const password = passEl.value || '';

  if (!email || !password) {
    setCloudStatus('Введите email и пароль.', 'error');
    return;
  }

  setCloudStatus('Входим...', null);

  try {
    const { data, error } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (error) {
      setCloudStatus('Ошибка: ' + translateCloudError(error.message), 'error');
      return;
    }

    setCloudStatus('Вы вошли.', 'ok');
    if (typeof showToast === 'function') showToast('☁️', 'Вход выполнен');
  } catch (e) {
    console.error('[cloud] signIn error:', e);
    setCloudStatus('Сеть недоступна. Играем локально.', 'error');
  }
}

// --------------------------------------------------------
//  ВЫХОД
// --------------------------------------------------------
async function cloudSignOut() {
  if (!supabaseClient) return;

  try {
    const { error } = await supabaseClient.auth.signOut();
    if (error) {
      console.error('[cloud] signOut error:', error);
      if (typeof showToast === 'function') showToast('☁️', 'Ошибка выхода');
      return;
    }
    if (typeof showToast === 'function') showToast('☁️', 'Вы вышли из аккаунта');
  } catch (e) {
    console.error('[cloud] signOut error:', e);
  }
}

// ========================================================
//  ЭТАП 3.1: РАБОТА СО СЛОТАМИ
// ========================================================

function cloudIsReady() {
  return !!(supabaseClient && cloudUser);
}

async function cloudFetchAllSlots() {
  if (!cloudIsReady()) {
    return { ok: false, error: 'not authorized', slots: {} };
  }

  try {
    const { data, error } = await supabaseClient
      .from(SUPABASE_TABLE)
      .select('slot, data, updated_at, revision')
      .eq('user_id', cloudUser.id);

    if (error) {
      console.warn('[cloud] fetchAllSlots error:', error.message);
      return { ok: false, error: error.message, slots: {} };
    }

    const slots = {};
    (data || []).forEach(row => {
      slots[row.slot] = {
        data: imgPathsToWebp(row.data),   // v0.36.2: старые пути картинок → .webp
        updatedAt: row.updated_at, revision: row.revision,
      };
    });

    return { ok: true, slots };
  } catch (e) {
    console.warn('[cloud] fetchAllSlots exception:', e);
    return { ok: false, error: String(e), slots: {} };
  }
}

async function cloudFetchSlot(slotIndex) {
  if (!cloudIsReady()) {
    return { ok: false, error: 'not authorized' };
  }

  try {
    const { data, error } = await supabaseClient
      .from(SUPABASE_TABLE)
      .select('data, updated_at, revision')
      .eq('user_id', cloudUser.id)
      .eq('slot', slotIndex)
      .maybeSingle();

    if (error) {
      console.warn('[cloud] fetchSlot error:', error.message);
      return { ok: false, error: error.message };
    }

    if (!data) {
      return { ok: true, data: null };
    }

    return { ok: true, data: imgPathsToWebp(data.data), updatedAt: data.updated_at, revision: data.revision };   // v0.36.2: старые пути картинок → .webp
  } catch (e) {
    console.warn('[cloud] fetchSlot exception:', e);
    return { ok: false, error: String(e) };
  }
}

// Очередь принадлежит одному аккаунту. Первый запрос может уже быть принят
// сервером, поэтому его id, версии и снимки данных никогда не меняются.
function saveQueueKey(uid) { return 'uw_saves_v2_' + uid; }
function readSaveQueue(uid) {
  const raw = localStorage.getItem(saveQueueKey(uid));
  if (raw === null) return { versions: {}, jobs: [] };
  const q = JSON.parse(raw);
  if (!q?.versions || !Array.isArray(q.jobs)
      || !q.jobs.every(j => j?.id && Array.isArray(j.changes) && j.changes.length)) throw Error('Ошибка чтения очереди сохранений');
  return q;
}
function storeSaveQueue(uid, q) {
  localStorage.setItem(saveQueueKey(uid), JSON.stringify(q));
}
function cloudPending(slot) {
  if (!cloudIsReady()) return false;
  try {
    return readSaveQueue(cloudUser.id).jobs.some(j => j.changes.some(c => c.slot === slot));
  } catch { return true; }
}
function rememberRevision(slot, revision) {
  if (!cloudIsReady() || cloudPending(slot)) return;
  const uid = cloudUser.id;
  const q = readSaveQueue(uid);
  if (q.versions[slot] === revision) return;
  q.versions[slot] = revision;
  storeSaveQueue(uid, q);
}

function queueSave(uid, id, changes) {
  const q = readSaveQueue(uid);
  const last = q.jobs[q.jobs.length - 1];
  // Соседние автосохранения вне отправки достаточно заменить последним.
  if (changes.length === 1 && q.jobs.length > 1 && last.changes.length === 1
      && last.changes[0].slot === changes[0].slot) q.jobs.pop();
  for (const change of changes) {
    const slot = change.slot;
    change.base = q.versions[slot] ?? null;
    for (const job of q.jobs) {
      if (job.changes.some(c => c.slot === slot)) change.base = job.id;
    }
  }
  q.jobs.push({ id, changes });
  storeSaveQueue(uid, q);
}

// При откате локального переноса он ещё не мог уйти в сеть.
function cancelQueuedTransfer(uid, id) {
  const q = readSaveQueue(uid);
  if (q.jobs.at(-1)?.id !== id) return;
  q.jobs.pop();
  storeSaveQueue(uid, q);
}

// Никогда не разрешаем конфликт переноса только для героя или по часам устройства.
async function resolveSaveQueue() {
  const uid = cloudUser.id;
  const remote = await cloudFetchAllSlots();
  if (cloudUser?.id !== uid) return false;
  if (!remote.ok) {
    showToast('⚠', 'Для сравнения сохранений нужна связь с сервером.');
    return false;
  }
  const q = readSaveQueue(uid);
  if (!q.conflict) return true;
  const local = new Map();
  for (const job of q.jobs) for (const c of job.changes) local.set(c.slot, c.data);
  const describe = (slot, data) => !data ? 'нет записи' : slot === STORAGE_CLOUD_SLOT
    ? (data.items?.length ?? 0) + ' яч.' : (data.player?.name || 'Герой') + ' ур. ' + (data.player?.level ?? '?');
  const lines = [...local].map(([slot, data]) =>
    (slot === STORAGE_CLOUD_SLOT ? 'Склад' : 'Герой ' + (slot + 1)) + ' — ' +
    describe(slot, data) + ' / ' + describe(slot, remote.slots[slot]?.data));
  const choice = prompt(['Сохранения различаются. На устройстве / в облаке', ...lines,
    '1 — оставить данные устройства и заменить облачные для всех указанных записей.',
    '2 — загрузить все указанные записи из облака вместо местных.',
    'Отмена — сохранить обе версии и отложить выбор.'].join('\n'));
  if (choice !== '1' && choice !== '2') return false;
  if (choice === '2' && [...local.keys()].some(s => !remote.slots[s]?.data)) {
    showToast('⚠', 'В облаке неполный набор записей. Обе версии сохранены.');
    return false;
  }
  // Перед выбором сохраняем обе стороны отдельно от рабочей очереди.
  localStorage.setItem(saveQueueKey(uid) + '_conflict_' + q.jobs[0].id,
    JSON.stringify({ queue: q, remote: remote.slots }));
  for (const slot of local.keys()) {
    const row = remote.slots[slot];
    q.versions[slot] = row?.revision ?? null;
    if (choice === '2') {
      if (slot === STORAGE_CLOUD_SLOT) {
        if (!writeStorageLocal(row.data.items, row.data.updatedAt, null, uid)) return false;
        localStorage.setItem(STORAGE_SYNCED_KEY, uid);
      } else if (!writeSlot(slot, row.data)) return false;
    }
  }
  if (choice === '2') q.jobs = [];
  else {
    const bases = { ...q.versions };
    for (const job of q.jobs) {
      job.id = crypto.randomUUID();
      for (const c of job.changes) {
        c.base = bases[c.slot];
        bases[c.slot] = job.id;
      }
    }
  }
  delete q.conflict;
  storeSaveQueue(uid, q);
  cloudSlotsCache = remote.slots;
  if (q.jobs.length) await flushSaveQueue();
  renderSlots();
  return false;
}

let cloudSending = null;
let cloudRetryTimer = null;
let cloudRetryDelay = 3000;

async function sendSaveQueue(uid) {
  while (cloudUser?.id === uid) {
    const q = readSaveQueue(uid);
    if (!q.jobs.length) return { ok: true };
    if (q.conflict) {
      cloudToastThrottled('conflict', '⚠', 'Версии сохранений различаются. Синхронизация приостановлена. Откройте выбор героя.', 'error');
      return { ok: false, error: 'uw_conflict' };
    }
    const job = q.jobs[0];
    const { data: stamp, error } = await supabaseClient.rpc('uw_save', {
      p_owner: uid, p_id: job.id, p_changes: job.changes,
    }).abortSignal(AbortSignal.timeout(20000));
    if (cloudUser?.id !== uid) break;
    const latest = readSaveQueue(uid);
    if (latest.jobs[0]?.id !== job.id) continue;
    if (error?.message === 'uw_conflict') {
      latest.conflict = true;
      storeSaveQueue(uid, latest);
      continue;
    }
    if (error || !stamp) throw Error(error?.message || 'Нет подтверждения записи');
    latest.jobs.shift();
    for (const c of job.changes) latest.versions[c.slot] = job.id;
    storeSaveQueue(uid, latest);
    for (const c of job.changes) {
      cloudSlotsCache[c.slot] = { data: c.data, updatedAt: stamp, revision: job.id };
      if (c.slot === STORAGE_CLOUD_SLOT) {
        localStorage.setItem(STORAGE_SYNCED_KEY, uid);
      } else {
        SLOT_CLOUD_SEEN[c.slot] = true;
      }
    }
    cloudRetryDelay = 3000;
    cloudResetOfflineFlag();
    if (!latest.jobs.length) cloudToastThrottled('saved', '☁️', 'Сохранено в облако', 'saved');
  }
  return { ok: false, error: 'account changed' };
}

function flushSaveQueue() {
  if (!cloudIsReady()) return Promise.resolve({ ok: false, error: 'not authorized' });
  if (cloudSending) return cloudSending;
  clearTimeout(cloudRetryTimer);
  const uid = cloudUser.id;
  cloudSending = Promise.resolve().then(() => sendSaveQueue(uid)).catch(e => {
    cloudToastThrottled('retry', '⚠', 'Нет подтверждения из облака. Повторим отправку автоматически.', 'error');
    cloudRetryTimer = setTimeout(flushSaveQueue, cloudRetryDelay);
    cloudRetryDelay = Math.min(60000, cloudRetryDelay * 2);
    return { ok: false, error: 'retry: ' + e.message };
  }).finally(() => {
    cloudSending = null;
    if (cloudUser && cloudUser.id !== uid) flushSaveQueue();
  });
  return cloudSending;
}
window.addEventListener('online', flushSaveQueue);

async function cloudSaveSlot(slotIndex, payload) {
  if (!cloudIsReady()) return { ok: false, error: 'not authorized' };
  try {
    if (payload.uid && payload.uid !== cloudUser.id) return { ok: false, error: 'account changed' };
    queueSave(cloudUser.id, crypto.randomUUID(), [{ slot: slotIndex, data: payload }]);
  } catch (e) {
    cloudToastThrottled('queue', '⚠', 'Не удалось добавить сохранение в очередь. Проверьте место в браузере.', 'error');
    return { ok: false, error: String(e) };
  }
  return flushSaveQueue();
}

async function cloudDeleteSlot(slotIndex) {
  if (!cloudIsReady()) {
    return { ok: false, error: 'not authorized' };
  }

  try {
    const { error } = await supabaseClient
      .from(SUPABASE_TABLE)
      .delete()
      .eq('user_id', cloudUser.id)
      .eq('slot', slotIndex);

    if (error) {
      console.warn('[cloud] deleteSlot error:', error.message);
      return { ok: false, error: error.message };
    }

    rememberRevision(slotIndex, null);
    return { ok: true };
  } catch (e) {
    console.warn('[cloud] deleteSlot exception:', e);
    return { ok: false, error: String(e) };
  }
}

// ========================================================
//  ЭТАП 3.3: КЭШ ОБЛАЧНЫХ СЛОТОВ + PREFETCH
// ========================================================

function cloudGetCachedSlots() {
  return cloudSlotsCache;
}

function cloudGetCachedSlot(slotIndex) {
  return cloudSlotsCache[slotIndex] || null;
}

// v0.36.4: идущая подгрузка — чтобы клик по герою мог её дождаться (а не сравнивать со старым),
// и признак, что облако хоть раз ответило в этом входе (без этого не делаем выводов «в облаке пусто»).
let __cloudPrefetchPromise = null;
let __cloudPrefetchOk = false;

async function cloudPrefetchSlots() {
  if (!cloudIsReady()) {
    cloudSlotsCache = {};
    __cloudPrefetchOk = false;
    return { ok: false, error: 'not authorized', slots: {} };
  }
  if (typeof slotsClaimForAccount === 'function') slotsClaimForAccount();   // v0.36.4: свои герои — свои

  const run = (async () => {
    const uid = cloudUser.id;
    const before = readSaveQueue(uid);
    if (before.jobs.length) void flushSaveQueue();
    const res = await cloudFetchAllSlots();
    if (cloudUser?.id !== uid) return { ok: false };
    if (res.ok) {
      const q = readSaveQueue(uid);
      for (let i = 0; i < SLOT_COUNT; i++) {
        if (before.versions[i] !== q.versions[i]) {
          if (cloudSlotsCache[i]) res.slots[i] = cloudSlotsCache[i];
          else delete res.slots[i];
          continue;
        }
        if (cloudPending(i) || state.activeSlotIndex === i) continue;
        // Фоновое чтение не делает местную копию актуальной.
        if (q.versions[i] === undefined || !readSlot(i)) q.versions[i] = res.slots[i]?.revision ?? null;
      }
      storeSaveQueue(uid, q);
      cloudSlotsCache = res.slots || {};
      __cloudPrefetchOk = true;
      cloudResetOfflineFlag();
    }
    return res;
  })();
  __cloudPrefetchPromise = run;
  try { return await run; } finally { if (__cloudPrefetchPromise === run) __cloudPrefetchPromise = null; }
}

// Дождаться идущей подгрузки (не дольше maxMs). Если облако ещё ни разу не отвечало — подгрузить.
async function cloudEnsureFresh(maxMs) {
  if (!cloudIsReady()) return false;
  const p = __cloudPrefetchPromise || (__cloudPrefetchOk ? null : cloudPrefetchSlots());
  if (p) await Promise.race([p, new Promise(r => setTimeout(r, maxMs || 4000))]);
  return __cloudPrefetchOk;
}

// v0.36.4: вместо окна «залить локальные сохранения» — тихо, сами.
// Свой локальный герой, которого нет в облаке:
//   + облако его ещё не видело (создан до аккаунтов / не успел уйти) — заливаем;
//   + облако его уже принимало (cloudSeen), а теперь его там нет — удалён на другом
//     устройстве: откладываем в сторону, не воскрешаем.
async function cloudAutoSyncLocalSlots() {
  if (!cloudIsReady() || !__cloudPrefetchOk || typeof readSlot !== 'function') return { uploaded: 0, removed: 0 };
  let uploaded = 0, removed = 0;
  for (let i = 0; i < SLOT_COUNT; i++) {
    const local = readSlot(i);
    if (!local || cloudGetCachedSlot(i) || cloudPending(i)) continue;
    if (local.uid && local.uid !== cloudUser.id) continue;
    if (local.cloudSeen) {
      if (typeof slotPark === 'function' && slotPark(cloudUser.id, i, 'deleted')) removed++;
      continue;
    }
    const res = await cloudSaveSlot(i, { player: local.player, battle: local.battle, cheat: local.cheat, v: local.v });
    if (res && res.ok) {
      uploaded++;
      if (typeof SLOT_CLOUD_SEEN !== 'undefined') SLOT_CLOUD_SEEN[i] = true;
    }
  }
  if (uploaded && typeof showToast === 'function') showToast('☁️', `Герои с этого устройства сохранены в облако: ${uploaded}`);
  if ((uploaded || removed) && typeof renderSlots === 'function' && document.getElementById('start-screen')?.classList.contains('active')) renderSlots();
  return { uploaded, removed };
}

function cloudClearCache() {
  cloudSlotsCache = {};
}

// ========================================================
//  ЭТАП 4.1: СРАВНЕНИЕ ЛОКАЛЬНОГО И ОБЛАЧНОГО СЛОТОВ
// ========================================================

const CLOUD_CONFLICT_THRESHOLD_MS = 5 * 1000;

function cloudDiffMs(isoA, isoB) {
  if (!isoA || !isoB) return Infinity;
  const tA = new Date(isoA).getTime();
  const tB = new Date(isoB).getTime();
  if (isNaN(tA) || isNaN(tB)) return Infinity;
  return Math.abs(tA - tB);
}

function cloudIsProbablySameTime(isoA, isoB) {
  return cloudDiffMs(isoA, isoB) <= CLOUD_CONFLICT_THRESHOLD_MS;
}

function cloudDescribeSave(payload) {
  if (!payload || !payload.player) return null;

  const p = payload.player;
  const cls = (typeof CLASSES !== 'undefined' && CLASSES[p.classId]) ? CLASSES[p.classId].name : '—';
  const race = (typeof RACES !== 'undefined' && RACES[p.raceId]) ? RACES[p.raceId].name : '—';

  return {
    name: p.name || 'Безымянный',
    classId: p.classId || null,
    className: cls,
    raceId: p.raceId || 'human',
    raceName: race,
    level: p.level || 1,
  };
}

function cloudCompareSlots(slotIndex) {
  let localPayload = null;
  let localUpdatedAt = null;

  if (typeof readSlot === 'function') {
    localPayload = readSlot(slotIndex);
    if (localPayload) {
      localUpdatedAt = localPayload.updatedAt || null;
    }
  }

  const cached = cloudGetCachedSlot(slotIndex);
  let cloudPayload = null;
  let cloudUpdatedAt = null;

  if (cached) {
    cloudPayload = cached.data || null;
    cloudUpdatedAt = cached.updatedAt || null;
  }

  const known = cloudIsReady() ? readSaveQueue(cloudUser.id).versions[slotIndex] : undefined;
  const changed = cached?.revision && known !== undefined && cached.revision !== known;
  const hasLocal = !!localPayload;
  const hasCloud = !!cloudPayload;

  let status = 'none';
  if (hasLocal && !hasCloud) status = 'only-local';
  else if (!hasLocal && hasCloud) status = 'only-cloud';
  else if (hasLocal && hasCloud) {
    status = !changed && cloudIsProbablySameTime(localUpdatedAt, cloudUpdatedAt)
      ? 'both-same'
      : 'both-diff';
  }

  const diffMs = (hasLocal && hasCloud)
    ? cloudDiffMs(localUpdatedAt, cloudUpdatedAt)
    : Infinity;

  let newer = null;
  if (status === 'both-diff') {
    const tLocal = new Date(localUpdatedAt).getTime();
    const tCloud = new Date(cloudUpdatedAt).getTime();
    if (!isNaN(tLocal) && !isNaN(tCloud)) {
      newer = tLocal > tCloud ? 'local' : 'cloud';
    } else {
      newer = 'local';
    }
  }

  if (changed && status === 'both-diff') newer = 'cloud';
  return {
    status,
    local: hasLocal
      ? { payload: localPayload, updatedAt: localUpdatedAt, info: cloudDescribeSave(localPayload) }
      : null,
    cloud: hasCloud
      ? { payload: cloudPayload, updatedAt: cloudUpdatedAt, info: cloudDescribeSave(cloudPayload) }
      : null,
    diffMs,
    newer,
  };
}

// v0.36.4: спрашивать игрока только когда молча взять свежий сейв опасно:
// свежий — другой герой (имя, раса, класс) или у него уровень НИЖЕ, чем у старого.
// Во всех остальных случаях берём свежий сам (старый остаётся запасной копией).
function cloudConflictIsRisky(cmp) {
  if (!cmp || cmp.status !== 'both-diff' || !cmp.local || !cmp.cloud) return false;
  const fresh = cmp.newer === 'cloud' ? cmp.cloud.info : cmp.local.info;
  const old = cmp.newer === 'cloud' ? cmp.local.info : cmp.cloud.info;
  if (!fresh || !old) return true;
  if (fresh.name !== old.name || fresh.classId !== old.classId || fresh.raceId !== old.raceId) return true;
  return (fresh.level || 1) < (old.level || 1);
}

function cloudFormatDate(isoString) {
  if (!isoString) return '—';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return '—';

  const pad = (n) => String(n).padStart(2, '0');
  const day = pad(d.getDate());
  const mon = pad(d.getMonth() + 1);
  const year = d.getFullYear();
  const hour = pad(d.getHours());
  const min = pad(d.getMinutes());
  const sec = pad(d.getSeconds());

  return `${day}.${mon}.${year}, ${hour}:${min}:${sec}`;
}

// ========================================================
//  ЭТАП 4.2: МОДАЛКА РАЗРЕШЕНИЯ КОНФЛИКТОВ
// ========================================================

let __cloudConflictContext = null;

function cloudShowConflictModal(slotIndex, onChoose, onCancel) {
  const overlay = document.getElementById('cloud-conflict-overlay');
  if (!overlay) {
    console.warn('[cloud] модалка конфликта не найдена в DOM');
    return;
  }

  const cmp = cloudCompareSlots(slotIndex);
  __cloudConflictContext = { slotIndex, onChoose, onCancel, cmp };

  const localInfo = document.getElementById('conflict-local-info');
  const localTime = document.getElementById('conflict-local-time');
  const localBadge = document.getElementById('conflict-local-badge');
  const localCard = document.getElementById('conflict-local-card');

  if (cmp.local && cmp.local.info) {
    localInfo.innerHTML = `
      <span class="name">${escapeHtml(cmp.local.info.name)}</span>
      <div class="line">${cmp.local.info.raceName} · ${cmp.local.info.className}</div>
      <div class="line">Уровень: ${cmp.local.info.level}</div>
    `;
    localTime.textContent = `Обновлён: ${cloudFormatDate(cmp.local.updatedAt)}`;
    localCard.style.display = 'block';
  } else {
    localInfo.innerHTML = `<div class="line">Нет локального сейва</div>`;
    localTime.textContent = '';
    localCard.style.display = 'none';
  }

  const cloudInfo = document.getElementById('conflict-cloud-info');
  const cloudTime = document.getElementById('conflict-cloud-time');
  const cloudBadge = document.getElementById('conflict-cloud-badge');
  const cloudCard = document.getElementById('conflict-cloud-card');

  if (cmp.cloud && cmp.cloud.info) {
    cloudInfo.innerHTML = `
      <span class="name">${escapeHtml(cmp.cloud.info.name)}</span>
      <div class="line">${cmp.cloud.info.raceName} · ${cmp.cloud.info.className}</div>
      <div class="line">Уровень: ${cmp.cloud.info.level}</div>
    `;
    cloudTime.textContent = `Обновлён: ${cloudFormatDate(cmp.cloud.updatedAt)}`;
    cloudCard.style.display = 'block';
  } else {
    cloudInfo.innerHTML = `<div class="line">Нет облачного сейва</div>`;
    cloudTime.textContent = '';
    cloudCard.style.display = 'none';
  }

  localCard.classList.remove('newer');
  cloudCard.classList.remove('newer');
  localBadge.classList.remove('visible');
  cloudBadge.classList.remove('visible');

  if (cmp.newer === 'local') {
    localCard.classList.add('newer');
    localBadge.textContent = 'свежее';
    localBadge.classList.add('visible');
  } else if (cmp.newer === 'cloud') {
    cloudCard.classList.add('newer');
    cloudBadge.textContent = 'свежее';
    cloudBadge.classList.add('visible');
  }

  const hint = document.getElementById('cloud-conflict-hint');
  const freshInfo = cmp.newer === 'cloud' ? (cmp.cloud && cmp.cloud.info) : (cmp.local && cmp.local.info);
  const oldInfo = cmp.newer === 'cloud' ? (cmp.local && cmp.local.info) : (cmp.cloud && cmp.cloud.info);
  if (freshInfo && oldInfo && (freshInfo.name !== oldInfo.name || freshInfo.classId !== oldInfo.classId || freshInfo.raceId !== oldInfo.raceId)) {
    hint.innerHTML = '⚠ <b>Здесь два разных героя.</b> Выберите, кого оставить в этой ячейке — второй сохранится запасной копией.';
  } else if (freshInfo && oldInfo && (freshInfo.level || 1) < (oldInfo.level || 1)) {
    hint.innerHTML = `⚠ <b>У более свежего сейва уровень ниже</b> (${freshInfo.level} против ${oldInfo.level}). Похоже, где-то играли старой копией — выберите сами.`;
  } else if (cmp.newer === 'local') {
    hint.innerHTML = '💡 <b>Локальный сейв свежее.</b> Скорее всего, он более актуален.';
  } else if (cmp.newer === 'cloud') {
    hint.innerHTML = '💡 <b>Облачный сейв свежее.</b> Возможно, вы играли с другого устройства.';
  } else {
    hint.textContent = 'Время обновления одинаковое. Выбирайте по уровню и персонажу.';
  }

  overlay.classList.add('active');
}

function cloudConflictCancel() {
  const overlay = document.getElementById('cloud-conflict-overlay');
  if (overlay) overlay.classList.remove('active');

  const ctx = __cloudConflictContext;
  __cloudConflictContext = null;

  if (ctx && typeof ctx.onCancel === 'function') {
    ctx.onCancel();
  }
}

function cloudConflictChoose(source) {
  const overlay = document.getElementById('cloud-conflict-overlay');
  if (overlay) overlay.classList.remove('active');

  const ctx = __cloudConflictContext;
  __cloudConflictContext = null;

  if (!ctx) return;

  if (source === 'cloud') {
    if (typeof ctx.onChoose === 'function') {
      ctx.onChoose('cloud');
    }
    return;
  }

  if (typeof ctx.onChoose === 'function') {
    ctx.onChoose('local');
  }
}

document.addEventListener('click', (e) => {
  const overlay = document.getElementById('cloud-conflict-overlay');
  if (!overlay || !overlay.classList.contains('active')) return;
  if (e.target === overlay) cloudConflictCancel();
});

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const overlay = document.getElementById('cloud-conflict-overlay');
  if (overlay && overlay.classList.contains('active')) cloudConflictCancel();
});

// ========================================================
//  УР.2.2: МИГРАЦИЯ ЛОКАЛЬНЫХ СЕЙВОВ В ОБЛАКО
// ========================================================

const CLOUD_MIGRATION_FLAG = 'l2browser_migration_done';

function cloudShouldAskMigration() {
  return localStorage.getItem(CLOUD_MIGRATION_FLAG) !== '1';
}

function cloudMarkMigrationDone() {
  localStorage.setItem(CLOUD_MIGRATION_FLAG, '1');
}

function cloudResetMigrationFlag() {
  localStorage.removeItem(CLOUD_MIGRATION_FLAG);
}

// Собрать слоты, которые надо залить.
function cloudGetSlotsToMigrate() {
  const result = [];

  if (typeof SLOT_COUNT === 'undefined') return result;
  if (typeof readSlot !== 'function') return result;

  for (let i = 0; i < SLOT_COUNT; i++) {
    const local = readSlot(i);
    if (!local) continue;

    const cloud = cloudGetCachedSlot(i);
    const hasCloud = !!(cloud && cloud.data);

    if (!hasCloud) {
      result.push(i);
    }
  }

  return result;
}

// Залить один слот.
async function cloudMigrateOneSlot(slotIndex) {
  const localPayload = (typeof readSlot === 'function') ? readSlot(slotIndex) : null;
  if (!localPayload) {
    return { ok: false, error: 'no local payload' };
  }

  const payload = {
    player: localPayload.player,
    battle: localPayload.battle,
    cheat: localPayload.cheat,
  };

  const res = await cloudSaveSlot(slotIndex, payload);
  return res;
}

// Залить все слоты.
async function cloudMigrateAll() {
  if (!cloudIsReady()) {
    return { ok: false, total: 0, migrated: 0, failed: 0, error: 'not authorized' };
  }

  const slots = cloudGetSlotsToMigrate();
  if (slots.length === 0) {
    return { ok: true, total: 0, migrated: 0, failed: 0 };
  }

  let migrated = 0;
  let failed = 0;

  for (const slotIndex of slots) {
    const res = await cloudMigrateOneSlot(slotIndex);
    if (res && res.ok) {
      migrated++;
      if (typeof SLOT_KEY_PREFIX !== 'undefined') {
        try {
          localStorage.removeItem(SLOT_KEY_PREFIX + slotIndex);
        } catch (e) {
          console.warn('[cloud] не удалось удалить локальный слот', slotIndex, e);
        }
      }
    } else {
      failed++;
      console.warn('[cloud] не удалось залить слот', slotIndex, res && res.error);
    }
  }

  await cloudPrefetchSlots();

  return { ok: true, total: slots.length, migrated, failed };
}

// --------------------------------------------------------
//  МОДАЛКА МИГРАЦИИ
// --------------------------------------------------------

let __cloudMigrationPending = false;

function cloudTryShowMigrationModal() {
  // v0.36.4: окно больше не показываем — локальные герои уходят в облако сами
  // (cloudAutoSyncLocalSlots). Старый код окна оставлен ниже на случай отката.
  cloudAutoSyncLocalSlots();
  return;
  // eslint-disable-next-line no-unreachable
  if (!cloudShouldAskMigration()) return;
  if (__cloudMigrationPending) return;
  if (!cloudIsReady()) return;

  const slots = cloudGetSlotsToMigrate();
  if (slots.length === 0) return;

  const overlay = document.getElementById('cloud-migration-overlay');
  if (!overlay) return;

  __cloudMigrationPending = true;

  const countEl = document.getElementById('cloud-migration-count');
  if (countEl) countEl.textContent = slots.length;

  overlay.classList.add('active');
}

function cloudMigrationCancel() {
  const overlay = document.getElementById('cloud-migration-overlay');
  if (overlay) overlay.classList.remove('active');
  __cloudMigrationPending = false;
}

function cloudMigrationSkipForever() {
  cloudMarkMigrationDone();
  cloudMigrationCancel();
  if (typeof showToast === 'function') showToast('✅', 'Больше не будем спрашивать');
}

async function cloudMigrationDoIt() {
  const overlay = document.getElementById('cloud-migration-overlay');
  if (overlay) overlay.classList.remove('active');
  __cloudMigrationPending = false;

  if (typeof showToast === 'function') showToast('☁️', 'Заливаем сохранения...');

  const res = await cloudMigrateAll();

  if (!res || !res.ok) {
    if (typeof showToast === 'function') showToast('❌', 'Не удалось залить сохранения');
    return;
  }

  if (res.migrated > 0 && typeof showToast === 'function') {
    showToast('✅', `Залито в облако: ${res.migrated} ${pluralizeSlots(res.migrated)}`);
  }
  if (res.failed > 0 && typeof showToast === 'function') {
    showToast('⚠', `Не залито: ${res.failed}. Попробуем позже`);
  }

  if (typeof renderSlots === 'function') renderSlots();
  if (typeof updateCloudAccessGate === 'function') updateCloudAccessGate();
}

function pluralizeSlots(n) {
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod100 >= 11 && mod100 <= 14) return 'слотов';
  if (mod10 === 1) return 'слот';
  if (mod10 >= 2 && mod10 <= 4) return 'слота';
  return 'слотов';
}
