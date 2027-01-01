// ========================================================
//  СИСТЕМЫ: КАРТОЧКИ МОНСТРОВ
//  Рендер карточек монстров для Поляны, Копей и Окраин — в одной из трёх раскладок (Ряд / Витрина / Плитки).
//  + Открытие статов по счётчику убийств.
//  + v0.33: шахты-заглушки в Копях убраны — на их месте Пещерный крылан (5 монстров в ряд).
//  + Титулы: 👑 Охотник / 👑 Прославленный / 🌟 Великолепный.
//  + PNG-иконки в дроп-листе.
//
//  НОВОЕ:
//  + В строке статов показываем урон, атаку, ФИЗ. ЗАЩИТУ,
//    МАГ. ЗАЩИТУ и УВОРОТ.
//  + Всё в одну строку (flex-wrap: wrap).
//  + pDef открывается вместе с atk (20 убийств).
//  + mDef открывается вместе с drop (50).
//  + evasion открывается вместе с gold (150).
//
//  НОВОЕ (v0.29):
//  + В углу портрета — следы лап: стайность монстра (1–3, battle-pack.js).
// ========================================================

// ---------- ГЛАВНАЯ ФУНКЦИЯ ----------
function renderMonsters() {
  const grid = document.getElementById('monsters-grid');
  if (!grid) return;
  closeHuntSheet();
  grid.innerHTML = '';
  grid.scrollLeft = 0;

  const loc = state.player.currentLocation;
  if (typeof renderSoulHuntBar === 'function') renderSoulHuntBar();   // v0.33: какие души искать

  const entrance = document.getElementById('mat-entry');
  if (entrance) {
    entrance.hidden = loc !== 'belly';
    entrance.textContent = state.player.matriarchSlain
      ? 'Логово Матки · Побед: ' + state.player.matriarchProgress.wins + ' · Повторить бой'
      : 'Логово Матки · Финал главы I';
  }
  const list = getMonstersByLocation(loc);

  const layout = getHuntLayout();
  grid.className = 'monsters-grid ' + HUNT_LAYOUT_CLASS[layout] + (loc !== 'field' ? ' mine-grid' : '');
  renderHuntLayout(grid, list, loc !== 'field', layout);
}

// ========================================================
//  ТРИ РАСКЛАДКИ КАРТОЧЕК (выбор — Настройки → Экран → «Раскладка монстров»)
//  Сама карточка везде одна и та же (buildMonsterCard), меняется только расстановка.
//  У монстра три карточки подтипов и три закладки: Обычный · Древний · Кровавый
//  (порядок всегда один). Нажал закладку — карточка сменилась на месте, бой не начинается.
//  Нажал на карточку — бой. Выбор подтипа запоминается у героя: state.player.huntVariant.
//
//  row      «Ряд»     — компьютер: все карточки ровным рядом; телефон: лента миниатюр сверху,
//                       одна карточка по центру листается вбок, снизу кнопка «В бой».
//  showcase «Витрина» — компьютер: список тварей слева, выбранная крупно справа;
//                       телефон: список, нажал строку — карточка шторкой снизу.
//  tiles    «Плитки»  — компьютер: сетка 3×2 горизонтальных карточек;
//                       телефон: плитки-картинки 2×3, нажал — та же шторка.
//
//  Что листается и что шторка, решает monsters.css; здесь это читается из стилей.
// ========================================================
const HUNT_VARIANTS = ['normal', 'ancient', 'bloody'];
const HUNT_TAB_NAMES = { normal: 'Обычный', ancient: 'Древний', bloody: 'Кровавый' };
const HUNT_LAYOUTS = ['row', 'showcase', 'tiles'];
const HUNT_LAYOUT_NAMES = { row: 'Ряд', showcase: 'Витрина', tiles: 'Плитки' };
const HUNT_LAYOUT_CLASS = { row: 'slot-grid', showcase: 'hunt-showcase', tiles: 'hunt-tiles' };
const HUNT_LAYOUT_KEY = 'l2browser_hunt_layout';
// slots — карточки текущей локации, current — выбранная (по центру ленты / в витрине),
// focus[локация] — id монстра, на котором остановились (после боя раскладка не прыгает в начало).
const HUNT_ROW = { slots: [], current: 0, focus: {} };

// ---------- Выбор раскладки (хранится на устройстве: на телефоне и компьютере можно разные) ----------
function getHuntLayout() {
  let v = null;
  try { v = localStorage.getItem(HUNT_LAYOUT_KEY); } catch (e) {}
  return HUNT_LAYOUTS.includes(v) ? v : 'row';
}

function setHuntLayout(v) {
  if (!HUNT_LAYOUTS.includes(v)) return;
  try { localStorage.setItem(HUNT_LAYOUT_KEY, v); } catch (e) {}
  renderHuntLayoutButtons();
  if (!isTownLoc(state.player.currentLocation)) renderMonsters();
}

function renderHuntLayoutButtons() {
  const box = document.getElementById('hunt-layout-buttons');
  if (!box) return;
  const cur = getHuntLayout();
  box.innerHTML = '';
  HUNT_LAYOUTS.forEach(v => {
    const btn = document.createElement('button');
    btn.className = 'settings-btn' + (v === cur ? ' active' : '');
    btn.textContent = HUNT_LAYOUT_NAMES[v];
    btn.onclick = () => setHuntLayout(v);
    box.appendChild(btn);
  });
}

function getHuntVariant(monsterId) {
  const v = state.player.huntVariant && state.player.huntVariant[monsterId];
  return HUNT_VARIANTS.includes(v) ? v : 'normal';
}

function setHuntVariant(monsterId, variantId) {
  if (!state.player.huntVariant || typeof state.player.huntVariant !== 'object') state.player.huntVariant = {};
  state.player.huntVariant[monsterId] = variantId;
}

// Ряд сейчас листается вбок (раскладка «Ряд» на телефоне) или все карточки видны сразу?
function isHuntRowScrolling() {
  const grid = document.getElementById('monsters-grid');
  return !!grid && grid.classList.contains('slot-grid') && getComputedStyle(grid).overflowX !== 'visible';
}

// Карточка открывается шторкой снизу («Витрина» и «Плитки» на телефоне)?
function isHuntSheetMode() {
  const stage = document.querySelector('#monsters-grid .hunt-stage');
  return !!stage && getComputedStyle(stage).position === 'fixed';
}

// Лента миниатюр (над рядом) и кнопка «В бой» (под рядом) создаются один раз.
function ensureHuntPart(id, tag, grid, before) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement(tag);
    el.id = id;
    el.className = id;
    if (tag === 'button') el.type = 'button';
    grid.parentNode.insertBefore(el, before ? grid : grid.nextSibling);
  }
  return el;
}

function renderHuntLayout(grid, list, fromMine, layout) {
  const strip = ensureHuntPart('hunt-strip', 'div', grid, true);
  const go = ensureHuntPart('hunt-go', 'button', grid, false);
  strip.innerHTML = '';
  const isRow = layout === 'row';
  strip.style.display = go.style.display = (isRow && list.length) ? '' : 'none';

  HUNT_ROW.slots = list.map(t => buildMonsterSlot(t, fromMine, layout));

  if (isRow) {
    HUNT_ROW.slots.forEach(s => { grid.appendChild(s.el); strip.appendChild(s.pick); });
    grid.onscroll = onHuntRowScroll;
  } else {
    // «Витрина» и «Плитки»: выбор (список / плитки) + сцена с карточками (на телефоне — шторка)
    grid.onscroll = null;
    const pick = document.createElement('div');
    pick.className = 'hunt-pick';
    const stage = document.createElement('div');
    stage.className = 'hunt-stage';
    stage.setAttribute('role', 'dialog');
    const handle = document.createElement('button');
    handle.type = 'button';
    handle.className = 'hunt-sheet-handle';
    handle.setAttribute('aria-label', 'Закрыть');
    handle.onclick = closeHuntSheet;
    stage.appendChild(handle);
    HUNT_ROW.slots.forEach(s => { pick.appendChild(s.pick); stage.appendChild(s.el); });
    const stageGo = document.createElement('button');
    stageGo.type = 'button';
    stageGo.className = 'hunt-stage-go';
    stageGo.onclick = () => fightHuntCurrent();
    stage.appendChild(stageGo);
    const bg = document.createElement('div');
    bg.className = 'hunt-sheet-bg';
    bg.onclick = closeHuntSheet;
    grid.appendChild(pick);
    grid.appendChild(stage);
    grid.appendChild(bg);
  }

  // С какой карточки начать: где остановились → последняя цель охоты → первая.
  const loc = state.player.currentLocation;
  const last = state.battle.lastTarget && state.battle.lastTarget.id;
  let start = HUNT_ROW.slots.findIndex(s => s.template.id === HUNT_ROW.focus[loc]);
  if (start < 0) start = HUNT_ROW.slots.findIndex(s => s.template.id === last);
  setHuntCurrent(Math.max(0, start));
  centerHuntSlot(HUNT_ROW.current, false);

  go.onclick = () => fightHuntCurrent();
}

function fightHuntCurrent() {
  const s = HUNT_ROW.slots[HUNT_ROW.current];
  if (!s) return;
  closeHuntSheet();
  s.fight();
}

// ---------- Шторка («Витрина» и «Плитки» на телефоне) ----------
function openHuntSheet() {
  const grid = document.getElementById('monsters-grid');
  if (!grid) return;
  // Нижние вкладки лежат выше всей страницы — шторка встаёт над ними, а не под ними.
  const tabs = document.querySelector('.tabs');
  grid.style.setProperty('--hunt-tabs-h', (tabs ? tabs.offsetHeight : 0) + 'px');
  grid.classList.add('sheet-open');
  document.body.classList.add('hunt-sheet-lock');
  const stage = grid.querySelector('.hunt-stage');
  if (stage) stage.scrollTop = 0;
}

function closeHuntSheet() {
  const grid = document.getElementById('monsters-grid');
  if (grid) grid.classList.remove('sheet-open');
  document.body.classList.remove('hunt-sheet-lock');
}

document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeHuntSheet(); });

// Нажали на строку списка / плитку / миниатюру в ленте.
function onHuntPick(slot) {
  const i = HUNT_ROW.slots.indexOf(slot);
  if (i < 0) return;
  if (isHuntRowScrolling()) { centerHuntSlot(i, true); return; }
  setHuntCurrent(i);
  if (isHuntSheetMode()) openHuntSheet();
}

// Значок выбора монстра: миниатюра (Ряд), строка списка (Витрина) или плитка (Плитки).
function buildHuntPick(layout) {
  const pick = document.createElement('button');
  pick.type = 'button';
  pick.className = layout === 'row' ? 'hunt-thumb' : layout === 'showcase' ? 'hunt-prow' : 'hunt-tile';
  return pick;
}

// Точки подтипов: выбранный закрашен, ещё не убитый ни разу — тусклый.
function huntPipsHtml(templateId, variantId) {
  return `<span class="hunt-pips">${HUNT_VARIANTS.map(v =>
    `<i class="pip-${v}${v === variantId ? ' on' : ''}${getMonsterKills(templateId, v) > 0 ? ' seen' : ''}" title="${HUNT_TAB_NAMES[v]}"></i>`).join('')}</span>`;
}

function updateHuntPick(slot) {
  const pick = slot.pick;
  const variantId = getHuntVariant(slot.template.id);
  const monster = buildMonsterInstance(slot.template, variantId);
  HUNT_VARIANTS.forEach(v => pick.classList.toggle(MONSTER_VARIANTS[v].cssClass, v === variantId));
  const art = `url('${huntRewardPortrait(slot.template.id, variantId) || monster.art}')`;
  if (slot.layout === 'row') {
    pick.style.backgroundImage = art;
    pick.innerHTML = `<span>${monster.level}</span>`;
  } else if (slot.layout === 'showcase') {
    const kills = getMonsterKills(slot.template.id, variantId);
    pick.innerHTML = `<span class="prow-art" style="background-image:${art}"></span>` +
      `<span class="prow-lvl">${monster.level}</span>` +
      `<span class="prow-text"><b>${slot.template.name}</b><small>${HUNT_TAB_NAMES[variantId]} · убито ${kills.toLocaleString('ru-RU')}</small></span>` +
      huntPipsHtml(slot.template.id, variantId);
  } else {
    pick.style.backgroundImage = art;
    pick.innerHTML = huntPipsHtml(slot.template.id, variantId) +
      `<span class="tile-label"><span class="tile-lvl">${monster.level}</span><span class="tile-name">${slot.template.name}</span></span>`;
  }
}

function buildMonsterSlot(template, fromMine, layout) {
  const el = document.createElement('div');
  el.className = 'monster-slot';
  el.dataset.id = template.id;

  const cardsBox = document.createElement('div');
  cardsBox.className = 'slot-cards';
  const tabsBox = document.createElement('div');
  tabsBox.className = 'slot-tabs';

  const pick = buildHuntPick(layout);
  pick.title = template.name;

  const slot = { el, pick, template, layout, cards: {}, tabs: {} };
  slot.fight = () => selectMonster(template, getHuntVariant(template.id), fromMine);

  HUNT_VARIANTS.forEach(v => {
    const card = buildMonsterCard(template, v, fromMine);
    const startFight = card.onclick;
    card.onclick = (e) => {
      const i = HUNT_ROW.slots.indexOf(slot);
      if (i !== HUNT_ROW.current) {
        // лента: соседняя карточка сначала подъезжает к центру, бой — со второго нажатия
        if (isHuntRowScrolling()) { centerHuntSlot(i, true); return; }
        setHuntCurrent(i);
      }
      closeHuntSheet();
      startFight(e);
    };
    slot.cards[v] = card;
    cardsBox.appendChild(card);

    const tab = document.createElement('button');
    tab.type = 'button';
    tab.className = 'slot-tab tab-' + v;
    const titleDef = MONSTER_TITLE_ICONS[getMonsterTitle(template.id, v)];   // титул виден и на закладке
    tab.innerHTML = (titleDef ? `<img src="img/tags/${titleDef.img}.webp" alt="" title="${titleDef.name}">` : '') +
      `<span>${HUNT_TAB_NAMES[v]}</span>`;
    tab.onclick = () => showSlotVariant(slot, v, true);
    slot.tabs[v] = tab;
    tabsBox.appendChild(tab);
  });

  pick.onclick = () => onHuntPick(slot);

  el.appendChild(cardsBox);
  el.appendChild(tabsBox);
  showSlotVariant(slot, getHuntVariant(template.id), false);
  return slot;
}

// Показать подтип в карточке. byPlayer — игрок нажал закладку (запомнить выбор, показать разницу статов).
function showSlotVariant(slot, variantId, byPlayer) {
  const id = slot.template.id;
  const prev = getHuntVariant(id);
  if (byPlayer) setHuntVariant(id, variantId);

  HUNT_VARIANTS.forEach(v => {
    slot.cards[v].classList.toggle('slot-front', v === variantId);
    slot.cards[v].classList.remove('slot-flip');
    slot.tabs[v].classList.toggle('active', v === variantId);
    slot.tabs[v].setAttribute('aria-pressed', String(v === variantId));
  });
  updateHuntPick(slot);

  if (!byPlayer) return;
  if (typeof hideTooltip === 'function') hideTooltip();
  if (prev !== variantId) {
    slot.cards[variantId].classList.add('slot-flip');   // новая карточка проявляется поверх старой
    showVariantDeltas(slot.cards[prev], slot.cards[variantId]);
  }
  updateHuntGoButton();
  syncHuntRewardMotion();
}

// Выбранная карточка: подсветить её значок, подписать кнопку «В бой».
function setHuntCurrent(i) {
  HUNT_ROW.current = i;
  HUNT_ROW.slots.forEach((s, k) => {
    s.el.classList.toggle('slot-current', k === i);
    s.pick.classList.toggle('active', k === i);
  });
  const s = HUNT_ROW.slots[i];
  if (s) HUNT_ROW.focus[state.player.currentLocation] = s.template.id;
  updateHuntGoButton();
  syncHuntRewardMotion();
}

function updateHuntGoButton() {
  const s = HUNT_ROW.slots[HUNT_ROW.current];
  if (!s) return;
  const monster = buildMonsterInstance(s.template, getHuntVariant(s.template.id));
  const html = `<span class="hunt-go-ico">⚔</span><span>В бой · ${monster.name}</span>`;
  document.querySelectorAll('#hunt-go, #monsters-grid .hunt-stage-go').forEach(b => {
    b.innerHTML = html;
  });
}

// Подвезти карточку к центру ленты (если ряд не листается — ничего не делаем).
function centerHuntSlot(i, smooth) {
  const grid = document.getElementById('monsters-grid');
  const s = HUNT_ROW.slots[i];
  if (!grid || !s || !isHuntRowScrolling()) return;
  const g = grid.getBoundingClientRect();
  const r = s.el.getBoundingClientRect();
  const left = grid.scrollLeft + (r.left + r.width / 2) - (g.left + g.width / 2);
  if (Math.abs(left - grid.scrollLeft) < 1) return;   // уже по центру
  grid.scrollTo({ left, behavior: smooth ? 'smooth' : 'auto' });
}

// Ленту пролистали — выбранной становится карточка, которая ближе всех к центру.
let huntRowRaf = 0;
let huntRowScrolledAt = 0;
function onHuntRowScroll() {
  huntRowScrolledAt = performance.now();
  cancelAnimationFrame(huntRowRaf);
  huntRowRaf = requestAnimationFrame(() => {
    const grid = document.getElementById('monsters-grid');
    if (!grid || !isHuntRowScrolling()) return;
    const g = grid.getBoundingClientRect();
    const mid = g.left + g.width / 2;
    let best = 0, bestDist = Infinity;
    HUNT_ROW.slots.forEach((s, k) => {
      const r = s.el.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - mid);
      if (d < bestDist) { bestDist = d; best = k; }
    });
    if (best !== HUNT_ROW.current) setHuntCurrent(best);
  });
}

// Повернули телефон или изменили окно — выбранная карточка возвращается в центр,
// а если окно стало широким — шторка закрывается (на компьютере её нет).
// На телефоне resize приходит и когда прячется адресная строка: если карточка уже по центру,
// centerHuntSlot ничего не делает, а пока ленту листают пальцем — не вмешиваемся.
window.addEventListener('resize', () => {
  if (!isHuntSheetMode()) closeHuntSheet();
  if (performance.now() - huntRowScrolledAt < 200) return;
  centerHuntSlot(HUNT_ROW.current, false);
});

// v0.34.1: над статами — насколько монстр стал сильнее (+N зелёным) или слабее (−N красным):
// здоровье, атака, защита, маг. защита. Только для статов, открытых на ОБЕИХ карточках, —
// иначе подсказка выдала бы закрытое значение.
function showVariantDeltas(fromCard, toCard) {
  if (!fromCard || !toCard) return;
  toCard.querySelectorAll('.monster-stat[data-val]').forEach(el => {
    const from = fromCard.querySelector(`.monster-stat[data-stat="${el.dataset.stat}"][data-val]`);
    if (!from) return;
    const diff = Number(el.dataset.val) - Number(from.dataset.val);
    if (!diff) return;
    el.querySelectorAll('.stat-delta').forEach(d => d.remove());
    const d = document.createElement('span');
    d.className = 'stat-delta ' + (diff > 0 ? 'up' : 'down');
    d.textContent = (diff > 0 ? '+' : '−') + Math.abs(diff).toLocaleString('ru-RU');
    el.appendChild(d);
    el.classList.remove('stat-flash');
    void el.offsetWidth;
    el.classList.add('stat-flash');
    setTimeout(() => { d.remove(); el.classList.remove('stat-flash'); }, 1900);
  });
}

// ---------- ХЕЛПЕР: HTML ДЛЯ ИКОНКИ ДРОПА ----------
function getDropIconHtml(d) {
  if (typeof d.icon === 'string' && d.icon.startsWith('img/')) {
    return `<img src="${d.icon}" alt="" class="drop-icon-img">`;
  }
  if (typeof d.icon === 'string' && d.icon.includes('<svg')) {
    return d.icon;
  }
  if (d.iconKey && typeof SVG !== 'undefined' && SVG[d.iconKey]) {
    return SVG[d.iconKey];
  }
  return '';
}

// v0.36: значки карточки (img/tags). Новый шаблон: уровень в круге, череп со счётом, статы значками, титул в углу.
const MONSTER_STAT_ICONS = {
  hp:   { img: 'stat_hp',   name: 'Здоровье' },
  hpShield: { img: 'stat_hp_shield', name: 'Здоровье под щитом маны: половина урона уходит в ману, пока она есть' },
  atk:  { img: 'stat_atk',  name: 'Атака' },
  pDef: { img: 'stat_pdef', name: 'Физическая защита' },
  mDef: { img: 'stat_mdef', name: 'Магическая защита' },
  eva:  { img: 'stat_eva',  name: 'Уворот' },
};
const MONSTER_TITLE_ICONS = {
  hunter:      { img: 'hunter',      css: 'hunter',      name: 'Охотник' },
  glorious:    { img: 'glorious',    css: 'glorious',    name: 'Прославленный охотник' },
  magnificent: { img: 'magnificent', css: 'magnificent', name: 'Великолепный охотник' },
};
// Пороги, на которых о твари открывается новое (KILL_THRESHOLDS): атака, добыча, Оболы, титул.
const KILL_REVEAL_STEPS = [KILL_THRESHOLDS.atk, KILL_THRESHOLDS.drop, KILL_THRESHOLDS.gold, KILL_THRESHOLDS.title, HUNT_REWARD_KILLS];

const HUNT_STEP_NAMES = ['Атака и физ. защита', 'Шансы добычи и маг. защита', 'Оболы и уворот', 'Титул «Охотник»', 'Награда за охоту'];
const huntStudyHistory = new WeakMap();

function openHuntStudy(template, variantId, kills) {
  const dialog = document.createElement('dialog');
  dialog.className = 'hunt-study-dialog';
  dialog.setAttribute('aria-label', 'Этапы изучения');
  const next = KILL_REVEAL_STEPS.find(goal => kills < goal);
  dialog.innerHTML = `<h3>${template.name} · ${HUNT_TAB_NAMES[variantId]}</h3>
    <p>Побед — ${kills.toLocaleString('ru-RU')}</p>
    <ol>${KILL_REVEAL_STEPS.map((goal, i) => `<li class="${kills >= goal ? 'done' : goal === next ? 'current' : ''}">
      <b>${goal.toLocaleString('ru-RU')}</b>${HUNT_STEP_NAMES[i]}</li>`).join('')}</ol>
    <p>${next ? 'Осталось побед до следующего этапа — ' + (next - kills).toLocaleString('ru-RU') : 'Все этапы пройдены'}</p>
    <button class="btn" type="button">Закрыть</button>`;
  dialog.querySelector('button').onclick = () => dialog.close();
  dialog.onkeydown = e => { if (e.key === 'Escape') e.stopPropagation(); };
  dialog.onclose = () => dialog.remove();
  document.body.appendChild(dialog);
  dialog.showModal();
}

// Карточки пересоздаются после боя. Сравниваем только один подтип одного героя.
function bindHuntStudy(card, template, variantId, kills, goal) {
  const button = card.querySelector('.hunt-study');
  button.onclick = e => {
    e.stopPropagation();
    openHuntStudy(template, variantId, kills);
  };
  const player = state.player;
  if (!huntStudyHistory.has(player)) huntStudyHistory.set(player, new Map());
  const history = huntStudyHistory.get(player);
  const key = killKey(template.id, variantId);
  const before = history.get(key);
  history.set(key, kills);
  if (before == null || kills <= before || before >= HUNT_REWARD_KILLS) return;
  const crossed = KILL_REVEAL_STEPS.some(n => before < n && n <= kills);
  button.classList.toggle('hunt-revealed', crossed);
  button.style.setProperty('--study-from', (crossed ? 0 : before / goal * 100) + '%');
  button.classList.add('hunt-advanced');
  button.addEventListener('animationend', e => {
    if (e.animationName === 'huntFill') button.classList.remove('hunt-advanced');
    if (e.animationName === 'huntLight') button.classList.remove('hunt-revealed');
  });
}

// ---------- КАРТОЧКА МОНСТРА ----------
function buildMonsterCard(template, variantId, fromMine = false, { preview = false, highlightDrop } = {}) {
  const monster = buildMonsterInstance(template, variantId);
  const variant = MONSTER_VARIANTS[variantId];

  const card = document.createElement('div');
  card.className = 'monster-card ' + variant.cssClass +
    (monster.attackType === 'magic' ? ' magic-type' : '');
  card.dataset.id = template.id;
  card.dataset.variant = variantId;
  if (!preview) card.onclick = () => selectMonster(template, variantId, fromMine);

  const kills = getMonsterKills(template.id, variantId);
  const unlockedAtk   = isStatUnlocked(template.id, variantId, 'atk');
  const unlockedDrop  = isStatUnlocked(template.id, variantId, 'drop');
  const unlockedGold  = isStatUnlocked(template.id, variantId, 'gold');

  // Пороги: pDef → atk, mDef → drop, evasion → gold.
  const unlockedPDef   = unlockedAtk;
  const unlockedMDef   = unlockedDrop;
  const unlockedEvasion = unlockedGold;

  const goldStr = unlockedGold ? `${monster.goldMin}–${monster.goldMax}` : '???';
  // v0.36.4: с титулом шансы показываем уже с его множителем: «20% → 30%»
  const titleMult = getTitleDropMultiplier(template.id, variantId);
  const huntDropMult = getHuntDropBonus().multiplier;
  const chanceHtml = (base, open, mult) => {
    if (!open) return `<span class="chance chance-hidden">???%</span>`;
    if (mult <= 1) return `<span class="chance">${base}%</span>`;
    return `<span class="chance titled" title="Базовый шанс ${base}%, с бонусами титулов ${titlePct(base * mult)}%"><s>${base}%</s> ${titlePct(base * mult)}%</span>`;
  };

  let dropRows = `<div class="row">${SVG.gold}<span>Оболы: ${goldStr}</span>${chanceHtml(monster.goldChance, unlockedGold, titleMult)}</div>`;

  monster.drops.forEach(d => {
    const iconHtml = getDropIconHtml(d);
    const rowClass = d.name === highlightDrop ? 'row drop-highlight' : 'row';
    dropRows += `<div class="${rowClass}">${iconHtml}<span>${d.name}</span>${chanceHtml(d.chance, unlockedDrop, titleMult * huntDropMult)}</div>`;
  });

  dropRows += albumDropRow(monster, unlockedDrop);

  // ---- СТАТЫ: значок сверху, число снизу ----
  // data-stat / data-val — для подсказки «+N / −N» при смене подтипа в стопке (только у открытых статов).
  // HP видно сразу (v0.34.1). Пороги: атака и физ. защита 20, маг. защита 50, уворот 150.
  const statHtml = (key, open, val, dataStat) => {
    const def = MONSTER_STAT_ICONS[key];
    const icon = `<img class="stat-ico" src="img/tags/${def.img}.webp" alt="${def.name}" title="${def.name}">`;
    const data = dataStat ? ` data-stat="${dataStat}"` : '';
    return open
      ? `<span class="monster-stat"${data}${dataStat ? ` data-val="${val}"` : ''}>${icon}<b>${val}</b></span>`
      : `<span class="monster-stat stat-hidden"${data}>${icon}<b>???</b></span>`;
  };
  const evasionValue = (typeof getMonsterEvasion === 'function') ? getMonsterEvasion(monster) : 0;
  const statsHtml = `<div class="monster-stats">${[
    statHtml(monster.maxMp > 0 ? 'hpShield' : 'hp', true, monster.maxHp, 'hp'),
    statHtml('atk', unlockedAtk, monster.atk, 'atk'),
    statHtml('pDef', unlockedPDef, monster.pDef || 0, 'pDef'),
    statHtml('mDef', unlockedMDef, monster.mDef || 0, 'mDef'),
    statHtml('eva', unlockedEvasion, evasionValue, null),
  ].join('')}</div>`;

  // ---- ТИТУЛ: значок в левом нижнем углу, виден и на задних карточках стопки ----
  const titleDef = MONSTER_TITLE_ICONS[getMonsterTitle(template.id, variantId)];
  // v0.36.4: нажатие на значок — окно титула (на телефоне подсказок нет)
  const titleIcon = titleDef ? `<img src="img/tags/${titleDef.img}.webp" alt="${titleDef.name}">` : '';
  const titleHtml = titleDef ? `<span class="monster-hunter ${titleDef.css}" title="${titleDef.name}">${titleIcon}</span>` : '';

  const nextGoal = KILL_REVEAL_STEPS.find(n => kills < n);
  const killsText = kills.toLocaleString('ru-RU') + (nextGoal ? ' / ' + nextGoal.toLocaleString('ru-RU') : '');
  const metaHtml = (variant.name ? `<span class="monster-variant-word">${variant.name}</span>` : '') +
    (typeof primeTimeLineHtml === 'function' ? primeTimeLineHtml(template) : '');
  const rewardArt = huntRewardPortrait(template.id, variantId);
  const rewardData = rewardArt ? ` data-hunt-reward-art="${rewardArt}" data-hunt-reward-id="${template.id}" data-hunt-reward-variant="${variantId}"` : '';
  const portrait = `<div class="monster-portrait-img" style="background-image:url('${rewardArt || monster.art}')"${rewardData}>${packBadgeHtml(template)}${monsterTagsHtml(monster)}</div>`;
  if (preview) {
    card.innerHTML = `${portrait}
      <div class="monster-head"><span class="monster-lvl" title="Уровень ${monster.level}">${monster.level}</span>
      <div class="monster-name">${template.name}</div></div>
      ${metaHtml ? `<div class="monster-meta">${metaHtml}</div>` : ''}
      ${monsterKitLineHtml(monster)}${statsHtml}<div class="drop-list">${dropRows}</div>
      ${titleHtml}<div class="monster-kills"><img class="kills-ico" src="img/tags/kills.webp" alt="">${killsText}</div>`;
    return card;
  }

  card.classList.add('hunt-a1');
  const goal = nextGoal || HUNT_REWARD_KILLS;
  const caption = nextGoal ? 'Далее · ' + HUNT_STEP_NAMES[KILL_REVEAL_STEPS.indexOf(nextGoal)] : 'Все этапы пройдены';
  const showTitle = titleDef || huntDropMult > 1 || goal >= KILL_THRESHOLDS.title;
  const badge = showTitle ? `<button type="button" class="monster-hunter ${titleDef?.css || 'pending'}"
    data-title-info title="${titleDef?.name || 'Титулы охотника'}">${titleIcon || '<img src="img/tags/hunter.webp" alt="Титулы охотника">'}</button>` : '';
  card.innerHTML = `${portrait}
    <div class="monster-head"><span class="monster-lvl" title="Уровень ${monster.level}">${monster.level}</span>
      <div class="monster-name">${template.name}</div></div>
    ${metaHtml ? `<div class="monster-meta">${metaHtml}</div>` : ''}
    ${monsterKitLineHtml(monster)}
    ${statsHtml}
    <div class="drop-list">${dropRows}</div>
    <div class="hunt-footer">
      ${badge}
      <button class="hunt-study" type="button" aria-haspopup="dialog" title="${caption}">
        <span class="hunt-meter"><i style="width:${Math.min(100, kills / goal * 100)}%"></i></span>
        <img class="kills-ico" src="img/tags/kills.webp" alt="Изучение">
        <span>${killsText}</span>
      </button>
    </div>`;
  bindHuntStudy(card, template, variantId, kills, goal);
  card.querySelectorAll('[data-title-info]').forEach(el => {
    el.onclick = (e) => { e.stopPropagation(); openTitleInfo(template.id, variantId); };
  });
  return card;
}

// ========================================================
//  v0.36.4: ТИТУЛЫ ПОНЯТНО
//  + Окно титула по нажатию на значок (и на счётчик по пути к «Охотнику»):
//    что даёт — на примере добычи этой твари, и путь к следующему титулу.
//  + Получение титула — окно-событие, запись в Летописи, реплика Заплечника.
// ========================================================
function titlePct(x) { return String(Math.round(x * 100) / 100); }

// «у всех обычных / Древних / Кровавых тварей»
const TITLE_VARIANT_GEN = { normal: 'обычных', ancient: 'Древних', bloody: 'Кровавых' };
function titleVariantGen(v) { return TITLE_VARIANT_GEN[v] || getVariantDisplayName(v); }

const TITLE_LADDER = ['hunter', 'glorious', 'magnificent'];

// Имя твари с подтипом («Древний Волк»).
function titleMonsterName(id, v) {
  const t = getMonstersByLocation(getMonsterLocation(id)).find(m => m.id === id);
  if (!t) return id;
  try { return buildMonsterInstance(t, v).name; } catch (e) { return t.name; }
}

// Сравнение шансов с бонусом титула. Для действующего бонуса показываем открытые шансы предметов.
function titleExampleHtml(monsterId, variantId, mult, { currentItems = false } = {}) {
  const t = getMonstersByLocation(getMonsterLocation(monsterId)).find(m => m.id === monsterId);
  if (!t) return '';
  const inst = buildMonsterInstance(t, variantId);
  const itemMult = mult * getHuntDropBonus().multiplier;
  const itemRows = inst.drops.slice(0, 2).map(d => ({ name: d.name, chance: d.chance, total: d.chance * itemMult }));
  const rows = currentItems ? itemRows : [{ name: 'Оболы', chance: inst.goldChance, total: inst.goldChance * mult }, ...itemRows];
  if (!rows.length) return '';
  const showChance = !currentItems || isStatUnlocked(monsterId, variantId, 'drop');
  const over = showChance && rows.some(r => r.total > 100)
    ? '<div class="title-example-note">Больше 100% — значит, иногда выпадает сразу две штуки.</div>' : '';
  return `<div class="title-example">${rows.map(r => {
    const chance = showChance ? `<b><s>${titlePct(r.chance)}%</s> → ${titlePct(r.total)}%</b>` : '<i>???%</i>';
    return `<div><span>${r.name}</span>${chance}</div>`;
  }).join('')}${over}</div>`;
}

// Что нужно для титула tier: { done, text, missing: [..] }.
function titleTierInfo(tier, pr, monsterId, variantId) {
  const T = KILL_THRESHOLDS.title;
  const locName = (pr.loc && LOCATION_NAMES[pr.loc]) || 'локация';
  if (tier === 'hunter') {
    return { done: pr.kills >= T, text: `${T} убийств этой твари`, count: `${Math.min(pr.kills, T)}/${T}`, missing: [] };
  }
  const list = tier === 'glorious' ? pr.same : pr.all;
  const have = list.filter(r => r.done).length;
  const text = tier === 'glorious'
    ? `«Охотник» у всех ${titleVariantGen(variantId)} тварей — ${locName}`
    : `«Охотник» у всех тварей всех подтипов — ${locName}`;
  const missing = list.filter(r => !r.done).sort((a, b) => b.kills - a.kills)
    .map(r => `${titleMonsterName(r.id, r.variantId)} ${r.kills}/${T}`);
  return { done: have === list.length && list.length > 0, text, count: `${have}/${list.length}`, missing };
}

function titleOverlay(html) {
  let el = document.getElementById('title-overlay');
  if (!el) {
    el = document.createElement('div');
    el.id = 'title-overlay';
    el.onclick = (e) => { if (e.target === el) closeTitleInfo(); };
    document.body.appendChild(el);
  }
  el.className = 'title-overlay';
  el.innerHTML = `<div class="title-window">${html}</div>`;
  return el;
}

function closeTitleInfo() {
  const el = document.getElementById('title-overlay');
  if (el) el.remove();
}

function titleLootBonusHtml(label, value, note) {
  return `<div class="title-loot-bonus">
    <div class="title-loot-bonus-head"><span>${label}</span><b>${value}</b></div>
    <div class="title-step-text">${note}</div>
  </div>`;
}

function titleLadderHtml(monsterId, variantId) {
  const pr = getTitleProgress(monsterId, variantId);
  return TITLE_LADDER.map(tier => {
    const def = MONSTER_TITLE_ICONS[tier];
    const info = titleTierInfo(tier, pr, monsterId, variantId);
    const cur = pr.title === tier;
    const miss = !info.done && info.missing.length
      ? `<div class="title-miss">Ещё нужно: ${info.missing.slice(0, 4).join(' · ')}${info.missing.length > 4 ? ` и ещё ${info.missing.length - 4}` : ''}</div>`
      : '';
    const huntReward = tier === 'magnificent'
      ? titleLootBonusHtml('Общий бонус добычи', `+${HUNT_LOCATION_DROP_BONUS}%`, 'За закрытие этой локации.')
      : '';
    return `<div class="title-step ${def.css}${info.done ? ' done' : ''}${cur ? ' cur' : ''}">
      <img src="img/tags/${def.img}.webp" alt="">
      <div class="title-step-body">
        <div class="title-step-head"><b>${def.name}</b><span>×${TITLE_DROP_MULT[tier]}</span><em>${info.done ? '✓' : info.count}</em></div>
        <div class="title-step-text">${info.text}</div>
        ${huntReward}
        ${miss}
      </div>
    </div>`;
  }).join('');
}

// Окно титула: что даёт сейчас и как получить следующий.
function openTitleInfo(monsterId, variantId) {
  const title = getMonsterTitle(monsterId, variantId);
  const def = MONSTER_TITLE_ICONS[title];
  const mult = TITLE_DROP_MULT[title] || 1;
  const name = titleMonsterName(monsterId, variantId);
  const { locations, multiplier } = getHuntDropBonus();
  const hasHuntBonus = locations.length > 0;
  let now = '';
  if (def) {
    now = `<div class="title-now">У вас титул <b>«${def.name}»</b>. Шанс выпадения предметов и Оболов с этой твари <b>×${mult}</b>.</div>`;
  } else if (!hasHuntBonus) {
    now = `<div class="title-now">Убейте эту тварь ${KILL_THRESHOLDS.title} раз, чтобы получить титул <b>«Охотник»</b> и увеличить шанс выпадения предметов и Оболов в <b>${TITLE_DROP_MULT.hunter.toLocaleString('ru-RU')}</b> раза.</div>`;
  }
  let activeBonus = '';
  if (hasHuntBonus) {
    const sources = locations.map(loc => `${LOCATION_NAMES[loc]} +${HUNT_LOCATION_DROP_BONUS}%`);
    const value = `×${multiplier.toLocaleString('ru-RU', { minimumFractionDigits: 2 })}`;
    activeBonus = `<div class="title-bonus-active">
      <img src="img/tags/magnificent.webp" alt="">
      ${titleLootBonusHtml('Общий бонус добычи', value, sources.join(' · '))}
    </div>`;
  }
  const exampleMult = def || hasHuntBonus ? mult : TITLE_DROP_MULT.hunter;
  const example = titleExampleHtml(monsterId, variantId, exampleMult, { currentItems: hasHuntBonus && !def });
  titleOverlay(`
    <div class="title-head"><span>${def ? `<img src="img/tags/${def.img}.webp" alt="">` : '👑'} Титул: ${name}</span><button type="button" class="title-x" onclick="closeTitleInfo()" aria-label="Закрыть">×</button></div>
    ${now}
    ${activeBonus}
    ${example}
    <div class="title-sub">Лестница титулов</div>
    ${titleLadderHtml(monsterId, variantId)}
    <div class="title-sub">Награды за охоту</div>
    <div class="title-note">${HUNT_REWARD_PORTRAITS.has(monsterId) ? `Живой портрет — за ${HUNT_REWARD_KILLS.toLocaleString('ru-RU')} убийств этого подтипа. ` : ''}+1 к характеристике на выбор — за ${HUNT_REWARD_KILLS.toLocaleString('ru-RU')} убийств каждого из трёх подтипов.</div>
    <div class="title-note">${ALL_VARIANTS.map(v => `${HUNT_TAB_NAMES[v]}: ${Math.min(getMonsterKills(monsterId, v), HUNT_REWARD_KILLS).toLocaleString('ru-RU')} / ${HUNT_REWARD_KILLS.toLocaleString('ru-RU')}`).join(' · ')}</div>
    <div class="title-note">Для этой твари действует лучший местный титул. Общий бонус добычи применяется вместе с ним в боях и экспедициях.</div>
    <div class="title-actions"><button type="button" class="title-btn" onclick="closeTitleInfo()">Понятно</button></div>
  `);
}

// Реплики Заплечника при новом титуле — одна случайная, нигде не сохраняется.
const TITLE_BAG_LINES = {
  hunter: [
    'Тысяча. Я считал. Твари, кажется, тоже — и теперь роняют добро охотнее.',
    'Охотник, значит. Звучит. Главное — не зазнавайся: их ещё много.',
    'Тысячу раз одно и то же. Я бы заскучал. А ты — молодец.',
  ],
  glorious: [
    'Прославленный! Про тебя, наверное, уже шепчутся у костров. Хорошее шепчутся. Наверное.',
    'Всех до единой. Я бы похлопал, будь у меня ладони.',
  ],
  magnificent: [
    'Великолепный. Это слово я берёг для особого случая. Дождался.',
    'Всю округу выучил наизусть. Твари, по-моему, уже сами несут тебе добычу.',
  ],
};

// Новый титул — не тост, а событие: окно, Летопись, реплика сумки.
function titleCelebrate(newTitle, m) {
  const def = MONSTER_TITLE_ICONS[newTitle];
  if (!def) return;
  const loc = getMonsterLocation(m.id);
  const locName = loc ? LOCATION_NAMES[loc] : '';
  const variantName = getVariantDisplayName(m.variantId);
  const mult = TITLE_DROP_MULT[newTitle];
  if (typeof annalsFirst === 'function') annalsFirst('title.' + newTitle, { monster: m.name, loc: locName, variant: variantName });
  if (typeof logCombat === 'function') logCombat(`👑 Новый титул: ${def.name} (${m.name}) — шанс добычи и Оболов ×${mult}`, 'log-entry levelup');

  let what;
  if (newTitle === 'hunter') what = `${KILL_THRESHOLDS.title} убийств — твари «${m.name}» узнают вас издалека. Шанс добычи и Оболов с неё <b>×${mult}</b>.`;
  else if (newTitle === 'glorious') what = `«Охотник» у всех ${titleVariantGen(m.variantId)} тварей — ${locName}. Шанс добычи и Оболов с каждой из них <b>×${mult}</b>.`;
  else what = `«Охотник» у всех тварей всех подтипов — ${locName}. Шанс добычи и Оболов со всей локации <b>×${mult}</b>. За закрытие этой локации начислено <b>+${HUNT_LOCATION_DROP_BONUS}% к общему бонусу добычи</b>.`;

  const next = TITLE_LADDER[TITLE_LADDER.indexOf(newTitle) + 1];
  let nextHtml = '';
  if (next) {
    const info = titleTierInfo(next, getTitleProgress(m.id, m.variantId), m.id, m.variantId);
    nextHtml = `<div class="title-sub">Дальше — «${MONSTER_TITLE_ICONS[next].name}» (×${TITLE_DROP_MULT[next]})</div><div class="title-step-text">${info.text}: ${info.count}</div>`;
  }

  let bag = '';
  if (typeof bagMet === 'function' && bagMet()) {
    const pool = TITLE_BAG_LINES[newTitle] || [];
    const line = pool[Math.floor(Math.random() * pool.length)];
    if (line) bag = `<div class="title-bag"><div class="title-bag-ico">🎒</div><div><div class="title-bag-name">${bagSpeakerName()}</div><div class="title-bag-line">«${heroText(line)}»</div></div></div>`;
  }

  titleOverlay(`
    <div class="title-unlock ${def.css}">
      <img src="img/tags/${def.img}.webp" alt="">
      <div class="title-unlock-kicker">Новый титул</div>
      <div class="title-unlock-name">${def.name}</div>
      <div class="title-unlock-who">${m.name}</div>
    </div>
    <div class="title-now">${what}</div>
    ${titleExampleHtml(m.id, m.variantId, mult)}
    ${nextHtml}
    ${bag}
    <div class="title-actions">
      <button type="button" class="title-btn" onclick="openTitleInfo('${m.id}', '${m.variantId}')">Все титулы</button>
      <button type="button" class="title-btn title-btn-main" onclick="closeTitleInfo()">Понятно</button>
    </div>
  `).classList.add('celebrate');
}

// ---------- СЧЁТЧИК УБИЙСТВ В ШАПКЕ БОЯ ----------
function updateBattleKillsCounter(m) {
  const el = document.getElementById('battle-kills');
  if (!el || !m) return;
  const target = m.summoned ? getPackMonsters()[0] : m;
  if (!target) return;
  const kills = getMonsterKills(target.id, target.variantId);
  el.textContent = `💀 Убито: ${kills}`;
}
