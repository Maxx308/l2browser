// ========================================================
//  СИСТЕМЫ: ОСМОТР ГЕРОЯ В РЕЙТИНГЕ (v0.25)
//
//  + Каждый игрок вместе со строкой рейтинга отправляет «снимок»
//    героя в колонку leaderboard.profile (jsonb): надетые вещи,
//    характеристики, навыки, владение оружием и стихиями.
//    Инвентарь, склад и золото сверх рейтинга НЕ отправляются.
//  + Нажатие на строку рейтинга — окно «Осмотр героя».
//  + Настройки → «Показывать моё снаряжение в рейтинге» (player.hideProfile).
//
//  БЕЗОПАСНОСТЬ: снимок пишет чужой браузер, ему нельзя доверять.
//  Вещь показывается, только если её название есть в каталоге игры,
//  иконки берутся из своих данных, все числа приводятся к числам,
//  тексты выводятся через escapeHtml.
// ========================================================

const HERO_PROFILE_VERSION = 2;

// Слоты «куклы» в порядке показа.
const INSPECT_SLOTS = [
  { key: 'weapon',      label: 'Оружие' },
  { key: 'shield',      label: 'Левая рука' },   // v0.27: щит или второе оружие
  { key: 'helmet',      label: 'Шлем' },
  { key: 'armorTop',    label: 'Верх' },
  { key: 'armorBottom', label: 'Низ' },
  { key: 'gloves',      label: 'Перчатки' },
  { key: 'boots',       label: 'Ботинки' },
  { key: 'necklace',    label: 'Ожерелье' },
  { key: 'earring1',    label: 'Серьга' },
  { key: 'earring2',    label: 'Серьга' },
  { key: 'ring1',       label: 'Кольцо' },
  { key: 'ring2',       label: 'Кольцо' },
];

// --------------------------------------------------------
//  СНИМОК СВОЕГО ГЕРОЯ (уходит в облако)
// --------------------------------------------------------
function inspectCleanNums(obj) {
  const out = {};
  Object.keys(obj || {}).forEach(k => {
    const v = obj[k];
    if (typeof v === 'number' && isFinite(v) && v !== 0) out[k] = Math.round(v * 100) / 100;
  });
  return out;
}

// forceShow — свой герой в своём окне виден всегда, даже если скрыт от других.
function buildHeroProfile(forceShow) {
  const p = state.player;
  const vip = vipProfileSnapshot(p);
  // 20.11.2026: sc — подкласс, для портрета в рейтинге и в «Осмотре» (виден и при скрытом профиле: это только облик)
  if (p.hideProfile && !forceShow) return { v: HERO_PROFILE_VERSION, hidden: true, sc: p.subclass || null, vip };

  const eq = {};
  INSPECT_SLOTS.forEach(({ key }) => {
    const it = p.equipment[key];
    if (!it) return;
    eq[key] = {
      n: it.name,
      r: it.rarity || 'white',
      rl: it.refineLevel || 0,
      t: it.tier || 1,
      s: inspectCleanNums(it.stats),
      b: inspectCleanNums(it.bonusStats),
      rb: inspectCleanNums(it.refineBonuses),
    };
    if (isMedallionArmor(it)) {
      eq[key].cq = getCraftQuality(it);
      eq[key].am = inspectArmorMilestones(it.armorMilestones, getItemTier(it));
    }
  });

  const ws = {};
  Object.keys(WEAPON_SKILLS).forEach(c => { const l = getWeaponSkillLevel(c); if (l > 0) ws[c] = l; });
  const el = {};
  Object.keys(ELEMENTS).forEach(e => { const l = getElementLevel(e); if (l > 0) el[e] = l; });
  const sk = {};
  Object.keys(p.learnedSkills || {}).forEach(id => { if (p.learnedSkills[id] > 0) sk[id] = p.learnedSkills[id]; });

  return {
    v: HERO_PROFILE_VERSION,
    eq,
    st: {
      hp: p.maxHp, mp: p.maxMp,
      pa: Math.floor(p.pAtk || 0), ma: Math.floor(p.mAtk || 0),
      pd: inspectNum(p.pDef), md: inspectNum(p.mDef),
      cr: p.critChance || 10, sp: Math.round((p.atbSpeed || 0) * 100) / 100,
      ac: typeof getPlayerAccuracy === 'function' ? getPlayerAccuracy() : 0,
      ev: typeof getPlayerEvasion === 'function' ? getPlayerEvasion() : 0,
      dr: p.flatDamageReduce || 0, bl: p.blockChance || 0,
    },
    sk, ws, el,
    sc: p.subclass || null,
    vip,
  };
}

// --------------------------------------------------------
//  КАТАЛОГ ПРЕДМЕТОВ ИГРЫ (название → иконка, тип, сет...)
// --------------------------------------------------------
let __inspectCatalog = null;

function getInspectCatalog() {
  if (__inspectCatalog) return __inspectCatalog;
  const map = new Map();
  const add = (src) => {
    if (!src || !src.name || map.has(src.name)) return;
    map.set(src.name, {
      name: src.name, type: src.type, icon: src.icon || null, iconKey: src.iconKey || null,
      setId: src.setId || null, twoHanded: !!src.twoHanded, sellPrice: src.sellPrice,
    });
  };
  Object.values(RECIPES).forEach(list => (list || []).forEach(r => add(r.result)));
  [...(typeof MONSTERS !== 'undefined' ? MONSTERS : []), ...(typeof MINE_MONSTERS !== 'undefined' ? MINE_MONSTERS : [])]
    .forEach(m => (m.drops || []).forEach(add));
  if (typeof STARTER_WEAPONS !== 'undefined') Object.values(STARTER_WEAPONS).forEach(add);
  __inspectCatalog = map;
  return map;
}

function inspectIconHtml(entry) {
  if (!entry) return '';
  if (entry.icon && entry.icon.startsWith('img/')) return normalizeIconHtml(entry.icon);
  if (entry.iconKey && typeof SVG !== 'undefined' && SVG[entry.iconKey]) return SVG[entry.iconKey];
  return '';
}

// --------------------------------------------------------
//  ПРОВЕРКА ЧУЖОГО СНИМКА
// --------------------------------------------------------
function inspectInt(v, min, max) {
  const n = Math.floor(Number(v));
  return isFinite(n) ? Math.max(min, Math.min(max, n)) : min;
}
// Числа ограничены: чужой снимок не может показать «HP +1 000 000 000».
const INSPECT_NUM_MAX = 100000;
function inspectNum(v) {
  const n = Number(v);
  if (!isFinite(n)) return 0;
  return Math.round(Math.max(-INSPECT_NUM_MAX, Math.min(INSPECT_NUM_MAX, n)) * 100) / 100;
}
function inspectSafeStats(obj) {
  const out = {};
  if (!obj || typeof obj !== 'object') return out;
  Object.keys(obj).slice(0, 30).forEach(k => {
    if (!/^[a-zA-Z]{1,30}$/.test(k)) return;
    const n = inspectNum(obj[k]);
    if (n) out[k] = n;
  });
  return out;
}

// Сохраняем позиции: пропуск в записи не сдвигает уровень следующих вех.
function inspectArmorMilestones(raw, tier) {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, tier).map(medal => {
    if (medal?.kind === 'quality') return { kind: 'quality' };
    if (medal?.kind !== 'socket') return null;
    if (medal.cardId == null) return { kind: 'socket' };
    return typeof medal.cardId === 'string' && Object.hasOwn(ALBUM_EFFECTS, medal.cardId)
      ? { kind: 'socket', cardId: medal.cardId } : null;
  });
}

// Сырой предмет из снимка → безопасный предмет для подсказки (или null).
function inspectSafeItem(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.n !== 'string') return null;
  const entry = getInspectCatalog().get(raw.n);
  if (!entry) return null;
  const tier = inspectInt(raw.t, 1, 10);
  const item = {
    name: entry.name,                        // из каталога, не из снимка
    type: entry.type,
    setId: entry.setId,
    twoHanded: entry.twoHanded,
    icon: inspectIconHtml(entry),
    rarity: hasOwnKey(RARITIES, raw.r) ? raw.r : 'white',
    refineLevel: inspectInt(raw.rl, 0, Math.max(30, getMaxRefine(tier))),
    tier,
    stats: inspectSafeStats(raw.s),
    bonusStats: inspectSafeStats(raw.b),
    refineBonuses: inspectSafeStats(raw.rb),
  };
  if (isMedallionArmor(item)) {
    item.craftQuality = getCraftQuality({ craftQuality: raw.cq });
    item.armorMilestones = inspectArmorMilestones(raw.am, tier);
  }
  return item;
}

function inspectSafeProfile(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.hidden) return { hidden: true };
  const eq = {};
  INSPECT_SLOTS.forEach(({ key }) => {
    const it = inspectSafeItem(raw.eq && raw.eq[key]);
    if (it) eq[key] = it;
  });
  const st = {};
  ['hp', 'mp', 'pa', 'ma', 'pd', 'md', 'cr', 'sp', 'ac', 'ev', 'dr', 'bl'].forEach(k => { st[k] = inspectNum(raw.st && raw.st[k]); });
  const pick = (src, dict, max) => {
    const out = {};
    if (!src || typeof src !== 'object') return out;
    Object.keys(src).forEach(k => { if (hasOwnKey(dict, k)) out[k] = inspectInt(src[k], 0, max); });
    return out;
  };
  return {
    eq, st,
    sk: pick(raw.sk, SKILLS, 10),
    ws: pick(raw.ws, WEAPON_SKILLS, WEAPON_MAX_LEVEL),
    el: pick(raw.el, ELEMENTS, ELEMENT_MAX_LEVEL),
  };
}

// --------------------------------------------------------
//  ОКНО
// --------------------------------------------------------
let __inspectItems = {};   // слот → безопасный предмет (для подсказок)
let inspectRequest = 0;

async function openHeroInspect(row) {
  if (!row) return;
  const overlay = document.getElementById('inspect-overlay');
  if (!overlay) return;
  closeInspectArmor(false);
  const request = ++inspectRequest;
  overlay.classList.add('active');
  renderInspectHeader(row);

  const body = document.getElementById('inspect-body');
  if (row.isBot) { body.innerHTML = inspectNote('🛡', 'Наёмник гильдии', 'Снаряжение скрыто.'); return; }

  // Свой герой — показываем живые данные, без облака.
  if (row.isMe) {
    const raw = buildHeroProfile(true);
    renderInspectHeader(row, raw.vip);
    renderInspectBody(inspectSafeProfile(raw));
    return;
  }

  body.innerHTML = `<div class="inspect-loading">Загружаем героя…</div>`;
  let raw = null;
  try {
    const { data, error } = await supabaseClient
      .from('leaderboard').select('profile')
      .eq('user_id', row.user_id).eq('slot', row.slot).maybeSingle();
    if (error) throw error;
    raw = imgPathsToWebp(data && data.profile);   // v0.36.2: старые пути картинок → .webp
  } catch (e) {
    if (request !== inspectRequest) return;
    console.warn('[inspect]', e);
    body.innerHTML = inspectNote('⚠', 'Не удалось загрузить', 'Проверьте интернет и попробуйте ещё раз.');
    return;
  }
  if (request !== inspectRequest || !overlay.classList.contains('active')) return;
  if (raw) renderInspectHeader({ ...row, sc: raw.sc === undefined ? row.sc : raw.sc }, raw.vip);
  const profile = inspectSafeProfile(raw);
  if (!profile) { body.innerHTML = inspectNote('⏳', 'Профиль ещё не обновлён', 'Герой не заходил в игру с новой версией.'); return; }
  renderInspectBody(profile);
}

function closeHeroInspect() {
  closeInspectArmor(false);
  inspectRequest++;
  document.getElementById('inspect-overlay')?.classList.remove('active');
  if (typeof hideTooltip === 'function') hideTooltip();
}

function inspectNote(icon, title, text) {
  return `<div class="inspect-note"><div class="inspect-note-ico">${icon}</div><b>${title}</b><span>${text}</span></div>`;
}

function renderInspectHeader(row, rawVip = null) {
  const head = document.getElementById('inspect-head');
  if (!head) return;
  const raceId = hasOwnKey(RACES, row.race_id) ? row.race_id : 'human';
  const classId = hasOwnKey(CLASSES, row.class_id) ? row.class_id : 'warrior';
  const vip = vipPublicProfile(rawVip, raceId, classId, lbRowSubclassId(row, raceId, classId));
  const portraitUrl = lbRowPortrait(row, raceId, classId);
  const portrait = vip?.look
    ? `<picture><source media="(prefers-reduced-motion: reduce)" srcset="${vip.look.art}"><img src="${vip.look.motion}" alt="${vip.look.name}"></picture>`
    : '';
  head.closest('.inspect-head-row').classList.toggle('inspect-has-vip', !!vip);
  head.innerHTML = `
    <div class="inspect-portrait" style="background-image:url('${portraitUrl}')"${vip ? ` data-frame="${vip.frame}"` : ''}>${portrait}</div>
    <div class="inspect-title">
      <div class="inspect-name-row"><div class="inspect-name">${escapeHtml(row.character_name || 'Безымянный')}</div>${vip ? '<span class="vip-chip">VIP</span>' : ''}</div>
      ${vip?.title ? `<div class="inspect-signature">${vip.title}</div>` : ''}
      <div class="inspect-sub">${RACES[raceId].name} · ${lbRowClassLabel(row, raceId, classId)} · ур. ${inspectInt(row.level, 1, 999)}</div>
      ${vip?.look ? `<div class="inspect-sub dim">${vip.look.name}</div>` : ''}
      <div class="inspect-sub dim">💀 ${formatNumber(row.kills || 0)} · 🪙 ${formatNumber(row.gold || 0)}</div>
    </div>`;
}

function renderInspectBody(profile) {
  const body = document.getElementById('inspect-body');
  if (!body) return;
  if (profile.hidden) { body.innerHTML = inspectNote('🔒', 'Снаряжение скрыто', 'Игрок решил не показывать свою сборку.'); return; }

  __inspectItems = profile.eq;

  // ---- Кукла ----
  const slots = INSPECT_SLOTS.map(({ key, label }) => {
    const it = profile.eq[key];
    if (!it) return `<div class="inspect-slot empty"><div class="inspect-slot-ico"></div><span>${label}</span></div>`;
    const color = (RARITIES[it.rarity] || RARITIES.white).color;
    const interactive = it.armorMilestones?.some(Boolean);
    const interaction = interactive ? ' tabindex="0" role="button" aria-controls="inspect-armor" aria-expanded="false"' : '';
    return `<div class="inspect-slot filled" style="--rc:${color}" data-slot="${key}"${interaction}>
        <div class="inspect-slot-ico">${it.icon || '❔'}${it.refineLevel ? `<em>+${it.refineLevel}</em>` : ''}</div>
        <span>${label}</span>
      </div>`;
  }).join('');

  // ---- Сеты: считаем сами по надетым вещам ----
  const sets = [];
  const mini = getJewelryMiniSet(profile.eq);
  if (mini) sets.push(`Бижутерия тира ${mini.tier}+: ${mini.count} ${mini.count >= 5 ? 'вещей' : 'вещи'} — +${mini.bonus} маг. защиты`);
  Object.keys(SETS).forEach(id => {
    const set = SETS[id];
    const worn = Object.values(profile.eq).filter(it => set.pieces.includes(it.name)).length;
    const need = (id === 'novice' || id === 'malachite') ? 5 : set.pieces.length;   // 2 кольца + 2 серьги + ожерелье
    if (worn >= need) sets.push(`${set.name}: ${set.bonusText}`);
  });

  // ---- Характеристики ----
  const s = profile.st;
  const stat = (label, v) => `<div class="inspect-stat"><span>${label}</span><b>${typeof v === 'number' ? formatStatNum(v) : v}</b></div>`;
  const stats = [
    stat('❤ HP', s.hp), stat('💧 MP', s.mp),
    stat('⚔ Атака', s.pa), stat('✦ Маг. атака', s.ma),
    stat('🛡 Защита', s.pd), stat('🔰 Маг. защита', s.md),
    stat('💥 Крит', formatStatNum(s.cr) + '%'), stat('⏱ Скорость', s.sp),
    stat('🎯 Точность', s.ac), stat('💨 Уворот', s.ev),
    stat('🧱 Поглощение', s.dr), stat('🛡 Блок', formatStatNum(s.bl) + '%'),
  ].join('');

  // ---- Навыки ----
  const skills = Object.keys(profile.sk).filter(id => profile.sk[id] > 0).map(id => {
    const sk = SKILLS[id];
    const ico = sk.iconPng ? `<img src="${sk.iconPng}" alt="">` : '✦';
    return `<div class="inspect-skill" title="${sk.name} — ур. ${profile.sk[id]}">${ico}<em>${profile.sk[id]}</em></div>`;
  }).join('');

  // ---- Владение ----
  const prof = (dict, levels) => Object.keys(levels).filter(k => levels[k] > 0)
    .sort((a, b) => levels[b] - levels[a])
    .map(k => `<div class="inspect-prof"><img src="${dict[k].icon}" alt=""><span>${dict[k].name}</span><b>${levels[k]}</b></div>`).join('');
  const profHtml = prof(WEAPON_SKILLS, profile.ws) + prof(ELEMENTS, profile.el);

  body.innerHTML = `
    <div class="inspect-doll">${slots}</div>
    ${sets.length ? `<div class="inspect-sets">${sets.map(t => `<div>🧩 ${t}</div>`).join('')}</div>` : ''}
    <div class="inspect-section">ХАРАКТЕРИСТИКИ</div>
    <div class="inspect-stats">${stats}</div>
    <div class="inspect-section">НАВЫКИ</div>
    <div class="inspect-skills">${skills || '<span class="dim">Нет изученных навыков</span>'}</div>
    <div class="inspect-section">ВЛАДЕНИЕ</div>
    <div class="inspect-profs">${profHtml || '<span class="dim">Пока нет</span>'}</div>`;

  // Подсказки к вещам: наведение (ПК) и нажатие (телефон).
  body.querySelectorAll('.inspect-slot.filled').forEach(el => {
    const it = __inspectItems[el.dataset.slot];
    const hasMedals = it.armorMilestones?.some(Boolean);
    el.onmouseenter = event => {
      if (!el.matches('[aria-expanded="true"]')) showItemTooltip(event, it);
    };
    el.onmouseleave = () => leaveTooltip();
    el.onclick = event => {
      event.stopPropagation();
      if (hasMedals) openInspectArmor(it, el);
      else {
        closeInspectArmor(false);
        showItemTooltip(event, it);
      }
    };
    if (hasMedals) el.onkeydown = event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      el.click();
    };
  });
}

// Подсказка в Зале славы работает с проверенным снимком и не меняет снаряжение.
function closeInspectArmor(restoreFocus = true) {
  const panel = document.getElementById('inspect-armor');
  if (!panel || panel.hidden) return;
  const overlay = document.getElementById('inspect-overlay');
  const slot = overlay.querySelector('[aria-controls="inspect-armor"][aria-expanded="true"]');
  panel.hidden = true;
  document.getElementById('inspect-armor-scrim').hidden = true;
  overlay.classList.remove('inspect-armor-open');
  slot?.setAttribute('aria-expanded', 'false');
  if (restoreFocus) slot?.focus({ preventScroll: true });
}

function openInspectArmor(item, slot) {
  const panel = document.getElementById('inspect-armor');
  if (!panel) return;
  closeInspectArmor(false);
  hideTooltip();
  const medals = item.armorMilestones.flatMap((medal, index) => {
    if (!medal) return [];
    const level = (index + 1) * 5;
    const card = armorMedalCard(medal);
    return [{
      level, card, active: item.refineLevel >= level,
      kind: card ? 'filled' : medal.kind,
      label: card ? card.name : medal.kind === 'quality' ? '+2% качества' : 'Пустое гнездо',
      art: card?.art || (medal.kind === 'quality' ? 'img/materials/cut_topaz.webp' : ''),
    }];
  });
  const craft = item.craftQuality || 0;
  const bonus = armorQualityBonus(item);

  panel.innerHTML = `
    <header class="inspect-armor-head">
      <div class="inspect-armor-icon">${item.icon}</div>
      <div><h2 id="inspect-armor-title">${item.name}${getRefineSuffix(item)}</h2><p>Тир ${item.tier} · Броня</p></div>
      <button type="button" class="btn inspect-armor-close" aria-label="Закрыть подсказку">✕</button>
    </header>
    <div class="inspect-armor-quality"><b>Качество +${craft + bonus}%</b><span>Ковка +${craft}% · вехи +${bonus}%</span></div>
    <section class="armor-ledger inspect-armor-ledger" aria-label="Вехи подгонки">
      <h3>Вехи подгонки</h3>
      <div class="armor-pairs">${medals.map((medal, index) => `
        <button type="button" class="armor-medal ${medal.kind}${medal.active ? '' : ' inactive'}"
          data-medal="${index}" aria-pressed="false">
          <i aria-hidden="true">${medal.art ? `<img src="${medal.art}" alt="">` : '◇'}</i>
          <span>+${medal.level}<small>${medal.label}</small></span>
        </button>`).join('')}</div>
      <div class="inspect-medal-detail" aria-live="polite"></div>
    </section>
    <details class="inspect-armor-stats"><summary>Характеристики предмета</summary>${buildItemTooltip(item, false)}</details>`;

  const detail = panel.querySelector('.inspect-medal-detail');
  const buttons = [...panel.querySelectorAll('[data-medal]')];
  function select(index) {
    const medal = medals[index];
    for (const [i, button] of buttons.entries()) button.setAttribute('aria-pressed', String(i === index));
    const status = !medal.active ? 'Временно неактивно · нужна подгонка +' + medal.level
      : medal.kind === 'socket' ? 'Гнездо открыто' : 'Эффект действует';
    const effect = medal.card ? ALBUM_EFFECTS[medal.card.id] : medal.kind === 'socket'
      ? 'В гнездо можно вставить карту монстра.' : 'Прибавка к качеству брони от этой вехи.';
    const title = medal.card ? 'Карта «' + medal.card.name + '»' : medal.label;
    detail.innerHTML = `
      ${medal.art ? `<img src="${medal.art}" alt="">` : ''}
      <div><h3>${title}</h3><p class="inspect-medal-status">${status}</p><p>${effect}</p></div>`;
  }
  let first = medals.findIndex(medal => medal.card && medal.active);
  if (first < 0) first = medals.findIndex(medal => medal.card);
  select(Math.max(0, first));
  buttons.forEach((button, index) => { button.onclick = () => select(index); });
  const close = panel.querySelector('.inspect-armor-close');
  close.onclick = () => closeInspectArmor();
  document.getElementById('inspect-overlay').classList.add('inspect-armor-open');
  document.getElementById('inspect-armor-scrim').hidden = false;
  slot.setAttribute('aria-expanded', 'true');
  panel.hidden = false;
  close.focus({ preventScroll: true });
}

// --------------------------------------------------------
//  НАСТРОЙКА «ПОКАЗЫВАТЬ МОЁ СНАРЯЖЕНИЕ»
// --------------------------------------------------------
function renderProfilePrivacyButtons() {
  const cont = document.getElementById('profile-privacy-buttons');
  if (!cont) return;
  cont.innerHTML = '';
  const shown = !state.player.hideProfile;
  [[true, 'Показывать'], [false, 'Скрыть']].forEach(([value, label]) => {
    const btn = document.createElement('button');
    btn.className = 'settings-btn' + (value === shown ? ' active' : '');
    btn.textContent = label;
    btn.onclick = () => {
      state.player.hideProfile = !value;
      renderProfilePrivacyButtons();
      saveCurrentSlot();
      if (typeof cloudPushLeaderboard === 'function') cloudPushLeaderboard(true);
    };
    cont.appendChild(btn);
  });
}

// Клик по фону / Esc закрывают окно осмотра (раньше, чем рейтинг).
document.addEventListener('click', (e) => {
  const overlay = document.getElementById('inspect-overlay');
  if (overlay && overlay.classList.contains('active') && e.target === overlay) closeHeroInspect();
});
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  const overlay = document.getElementById('inspect-overlay');
  if (overlay?.classList.contains('active')) {
    e.stopImmediatePropagation();
    if (overlay.classList.contains('inspect-armor-open')) closeInspectArmor();
    else closeHeroInspect();
  }
}, true);
