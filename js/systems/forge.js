// ========================================================
//  СИСТЕМЫ: КУЗНИЦА
//  Крафт ресурсов, доспехов, оружия (с подкатегориями),
//  щитов, ювелирки, расходников.
//
//  + РЕДКОСТЬ предметов при крафте.
//  + «УМНЫЙ РАНДОМ»: магические / воинские / нейтральные.
//  + Проверка лимита инвентаря ПЕРЕД крафтом.
//  + ФИЛЬТР КРАФТА — если редкость ниже порога, материалы и Оболы сгорают.
//
//  НОВОЕ (платная кузница):
//  + Каждый рецепт стоит Оболы (price).
//  + Оболы списываются при ЛЮБОМ исходе крафта.
//
//  НОВОЕ (v0.07):
//  + При крафте сохраняется tier рецепта (recipe.tier).
//
//  НОВОЕ (v0.12e):
//  + В вкладке «РЕСУРСЫ» появились 4 слитка (железо/медь/олово/бронза).
//  + Для их иконок добавлены PNG-пути в pngMap внутри getMatIcon.
//
//  НОВОЕ (v0.18):
//  + Материалы и еда крафтятся пачкой: кнопки 1 / 10 / 100 (craftItemBatch).
// ========================================================

// ---------- ОКНО ----------
function openForge() {
  if (!isTownLoc(state.player.currentLocation)) return;   // v0.36: Андервуд или Ильград

  if (typeof cancelWaitingForResume === 'function') {
    cancelWaitingForResume('открыта кузница');
  }

  document.getElementById('forge-overlay').classList.add('active');
  if (typeof smeltButtonSync === 'function') smeltButtonSync();   // v0.38: Переплавка (Мастер горна)
  switchForgeTab('resources');
  renderForgeAll();
  updateForgeGold();
  if (typeof refreshStorageFromCloud === 'function') refreshStorageFromCloud();   // v0.25: склад из облака

  // v0.31: Энциклопедия — кузнец; точка на «Поговорить»
  if (typeof unlockLore === 'function') unlockLore('smith');
  if (typeof updateTalkButtons === 'function') updateTalkButtons();
}
function closeForge() {
  document.getElementById('forge-sources').close();
  document.getElementById('forge-overlay').classList.remove('active');
}

function updateForgeGold() {
  const el = document.getElementById('forge-gold');
  if (el) el.textContent = state.player.gold;
}

const FORGE_TABS = ['resources', 'armor', 'weapons', 'shields', 'jewelry', 'consumables'];
const FORGE_BOOK_TABS = ['armor', 'weapons', 'jewelry'];
const FORGE_WEAPON_GROUPS = {
  swords: { name: 'Мечи', trait: 'Кровотечение и парирование' },
  axes: { name: 'Топоры', trait: 'Зарубка и удар по двум целям' },
  daggers: { name: 'Кинжалы', trait: 'Крит и добивание' },
  spears: { name: 'Копья', trait: 'Стихийный удар и пробой насквозь' },
  bows: { name: 'Луки', trait: 'Точный выстрел и выбор самой раненой цели' },
  crossbows: { name: 'Арбалеты', trait: 'Пробитие брони' },
  maces: { name: 'Дубины', trait: 'Оглушение и усиление массовых навыков' },
  staves: { name: 'Посохи и жезлы', trait: 'Похищение души' },
};
const FORGE_ARMOR_SLOTS = { armorTop: 'Нагрудник', armorBottom: 'Поножи', helmet: 'Шлем', boots: 'Сапоги', gloves: 'Перчатки' };
const FORGE_ARMOR_WEIGHTS = { light: 'Лёгкие доспехи', medium: 'Средние доспехи', heavy: 'Тяжёлые доспехи' };
const FORGE_JEWELRY_COPIES = { ring: 2, earring: 2, necklace: 1 };
const FORGE_NUMBER = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
const forgeBookSelections = {};

// ---------- ГЛАВНЫЕ ВКЛАДКИ ----------
function switchForgeTab(tab) {
  const tabs = document.querySelectorAll('.window-tab[data-forge]');
  tabs.forEach(t => t.classList.toggle('active', t.dataset.forge === tab));
  for (const key of FORGE_TABS) {
    document.getElementById('forge-pane-' + key)?.classList.toggle('active', key === tab);
  }
  const forge = document.querySelector('.forge-window');
  forge.classList.toggle('forge-book-open', FORGE_BOOK_TABS.includes(tab));
  forge.querySelector('.window-content').scrollTop = 0;
}

// ---------- ПОДСЧЁТ МАТЕРИАЛОВ ----------
// v0.25: кузница берёт материалы из инвентаря И со склада (сначала инвентарь).
function countMaterialInInventory(name) { return state.player.inventory.filter(i => i.name === name).reduce((s, i) => s + i.qty, 0); }
function countMaterialInStorage(name) {
  if (typeof loadStorage !== 'function') return 0;
  return loadStorage()
    .filter(s => s.name === name && STORAGE_STACKABLE_TYPES.includes(s.type))
    .reduce((sum, s) => sum + (s.qty || 1), 0);
}
function countMaterial(name) { return countMaterialInInventory(name) + countMaterialInStorage(name); }
function canCraft(recipe) { return recipe.materials.every(m => countMaterial(m.name) >= m.qty); }

// ---------- ИКОНКА МАТЕРИАЛА (PNG или SVG) ----------
function getMatIcon(name) {
  const pngMap = {
    'Нить':        'img/materials/thread.webp',
    'Ткань':       'img/materials/fabric.webp',
    'Клей':        'img/materials/glue.webp',
    'Ветвь':       'img/materials/branch.webp',
    'Руда железа': 'img/materials/iron_ore.webp',
    'Кости':       'img/materials/bone.webp',
    'Жабья шкура': 'img/materials/frog.webp',
    'Шкура волка': 'img/materials/pelt.webp',
    'Мясо':        'img/materials/meat.webp',
    'Клык':        'img/materials/fang.webp',
    'Кожа':        'img/materials/leather.webp',
    'Шкура':       'img/materials/fur.webp',
    'Жареное мясо': 'img/materials/cooked_meat.webp',
    'Сытное рагу': 'img/materials/dish_hearty_ragout.webp',
    'Охотничий пир': 'img/materials/dish_hunter_feast.webp',
    'Грибная уха': 'img/materials/dish_mushroom_ukha.webp',
    'Уголь':       'img/materials/coal.webp',
    // ---- НОВОЕ (v0.12e): материалы Копи + слитки ----
    'Медь':              'img/materials/copper.webp',
    'Олово':             'img/materials/tin.webp',
    'Хитин':             'img/materials/chitin.webp',
    'Каменные пластины': 'img/materials/stone_plates.webp',
    'Слиток железа':     'img/materials/iron_ingot.webp',
    'Слиток меди':       'img/materials/copper_ingot.webp',
    'Слиток олова':      'img/materials/tin_ingot.webp',
    'Слиток бронзы':     'img/materials/bronze_ingot.webp',
    // ---- v0.20: новые материалы Копи и блюда (пока заглушки) ----
    'Пещерный гриб':     'img/materials/cave_mushroom.webp',
    'Сырой рубин':       'img/materials/raw_ruby.webp',
    'Сырой сапфир':      'img/materials/raw_sapphire.webp',
    // ---- v0.33: камни душ и гранат ----
    'Сырой изумруд':     'img/materials/raw_emerald.webp',
    'Сырой аметист':     'img/materials/raw_amethyst.webp',
    'Сырой топаз':       'img/materials/raw_topaz.webp',
    'Сырой гранат':      'img/materials/raw_garnet.webp',
    'Паучий шёлк':     'img/materials/spider_silk.webp',
    'Ядовитая железа':   'img/materials/venom_gland.webp',
    'Ядро голема':       'img/materials/golem_core.webp',
    // ---- v0.37: материалы тира 4 ----
    'Ржавый доспех':     'img/materials/rust_armor.webp',
    'Звонкая кость':     'img/materials/ringing_bone.webp',
    'Мёртвая шкура':     'img/materials/dead_hide.webp',
    'Саван':             'img/materials/shroud.webp',
    'Слеза плакальщицы': 'img/materials/weeper_tear.webp',
    'Сердце колосса':    'img/materials/colossus_heart.webp',
    'Мёртвая сталь':     'img/materials/dead_steel.webp',
    'Выделанная мертвокожа': 'img/materials/cured_deathhide.webp',
    'Призрачное полотно':    'img/materials/ghost_cloth.webp',
    'Потемневший медальон':  'img/materials/dark_medallion.webp',
    'Костяной клык':     'img/materials/bone_fang.webp',
    'Крепкая жила':      'img/materials/tough_sinew.webp',
    'Застывший вздох':   'img/materials/frozen_sigh.webp',
    'Обломок дубины':    'img/materials/club_shard.webp',
    'Едрёная железа':    'img/materials/edrenaya_gland.webp',
    'Гранатовая нить':   'img/materials/garnet_thread.webp',
    'Чернёное серебро':  'img/materials/black_silver.webp',
    'Жаркое с грибами':      'img/materials/dish_mushroom_roast.webp',
    'Похлёбка из волчатины': 'img/materials/dish_wolf_stew.webp',
    'Грибной отвар':         'img/materials/dish_mushroom_brew.webp',
  };

  const icon = pngMap[name] || T5_MATERIALS[name]?.icon || BELLY_MONSTERS.flatMap(m => m.drops).find(d => d.name === name)?.icon;
  if (icon) {
    return `<img src="${icon}" alt="" style="width:16px;height:16px;object-fit:contain;display:inline-block;vertical-align:middle;">`;
  }

  const svgMap = {
    'Нить': SVG.thread, 'Кости': SVG.bone, 'Ткань': SVG.fabric, 'Клей': SVG.glue,
    'Ветвь': SVG.branch, 'Руда железа': SVG.ironOre, 'Жабья шкура': SVG.frogSkin,
    'Клык': SVG.fang, 'Кожа': SVG.leather, 'Шкура волка': SVG.pelt,
    'Мясо': SVG.meat,
  };
  return svgMap[name] || SVG.gold;
}

// ---------- КНИГА КУЗНЕЦА ----------
function getForgeJewelryCopies(set, type) {
  return set?.isFullSetEquipped ? (FORGE_JEWELRY_COPIES[type] || 1) : 1;
}

// Для ювелирных комплектов считаются обе серьги и оба кольца, в сумке и на герое.
function countSetPiecesCrafted(setId) {
  const set = SETS[setId];
  if (!set) return { have: 0, total: 0 };
  const equipped = Object.values(state.player.equipment);
  const jewelry = set.isFullSetEquipped ? RECIPES.jewelry.filter(r => r.setId === setId) : [];
  let have = 0;
  let total = 0;
  for (const name of set.pieces) {
    const type = jewelry.find(r => r.result.name === name)?.result.type;
    const copies = getForgeJewelryCopies(set, type);
    const inBag = state.player.inventory.reduce((sum, item) => sum + (item.name === name ? (item.qty ?? 1) : 0), 0);
    const worn = equipped.filter(item => item?.name === name).length;
    have += Math.min(copies, inBag + worn);
    total += copies;
  }
  return { have, total };
}

function getForgeBookTiers(category, recipes) {
  const tiers = new Map();
  for (const recipe of recipes) {
    const tier = getItemTier(recipe);
    if (!tiers.has(tier)) tiers.set(tier, new Map());
    const entries = tiers.get(tier);
    const key = (category === 'weapons' ? recipe.category : recipe.setId) || recipe.id;
    if (!entries.has(key)) {
      const name = (category === 'weapons' ? FORGE_WEAPON_GROUPS[key]?.name : SETS[key]?.name) || recipe.name;
      entries.set(key, { key, name, recipes: [] });
    }
    entries.get(key).recipes.push(recipe);
  }
  return new Map([...tiers].sort(([a], [b]) => a - b));
}

function forgeBookCover(category, entry) {
  const type = category === 'armor' ? 'armorTop' : category === 'jewelry' ? 'ring' : 'weapon';
  return entry.recipes.find(r => r.result.type === type) || entry.recipes[0];
}

function renderForgeBookHeader(category, tier, entry) {
  const set = SETS[entry.key];
  const armor = category === 'armor';
  const jewelry = category === 'jewelry';
  const weight = armor ? set?.weight || T4_SETS.find(s => s.id === entry.key)?.weight : '';
  const theme = armor ? (weight || 'medium') : category;
  const subtitle = armor ? FORGE_ARMOR_WEIGHTS[weight] || 'Доспехи' : jewelry ? 'Комплект украшений' : 'Оружие';
  const traits = category === 'weapons' ? FORGE_WEAPON_GROUPS[entry.key]?.trait : '';
  const cover = jewelry ? entry.recipes.find(r => r.result.type === 'necklace') : null;
  const image = armor || jewelry
    ? `<div class="forge-book-cover">${getRecipeIconHtml(cover || forgeBookCover(category, entry))}</div>`
    : '';
  if (!set) {
    return `<header class="forge-book-banner" data-theme="${theme}">
      <div><div class="forge-book-meta">Т${tier} · ${subtitle}</div><h2>${escForge(entry.name)}</h2>${traits ? `<p>${traits}</p>` : ''}</div>
    </header>`;
  }

  const { have, total } = countSetPiecesCrafted(entry.key);
  const refine = getSetRefineBonus(set);
  const skillTiers = set.skillFlatTiers ? `<p>Урон навыков и периодических эффектов · ${formatSetSkillFlatTiers(set)}</p>` : '';
  const partials = (set.partBonuses || []).map((part, i) => `<p>${i + 2} части · ${escForge(part.text)}</p>`).join('');
  const pieces = jewelry && set.isFullSetEquipped ? '<p class="forge-book-meta">2 кольца · 2 серьги · 1 ожерелье</p>' : '';
  return `<header class="forge-book-banner" data-theme="${theme}">
    <div>
      <div class="forge-book-meta">Т${tier} · ${subtitle}</div>
      <h2>${escForge(set.name)}</h2>
      <p><strong>Полный комплект</strong> · ${escForge(set.bonusText)}</p>
      ${pieces}
      ${refine ? `<p><strong>Все части +${refine.level}</strong> · ${escForge(refine.text)}</p>` : ''}
      ${skillTiers || partials ? `<details class="forge-book-bonuses"><summary>Бонусы за части</summary>${skillTiers}${partials}</details>` : ''}
      <p class="forge-book-progress">Собрано ${have} из ${total}</p>
    </div>
    ${image}
  </header>`;
}

function renderForgeBookIndex(category, tiers, activeTier, activeKey) {
  return [...tiers].map(([tier, entries]) => {
    const expanded = tier === activeTier;
    const entriesHtml = expanded ? `<div class="forge-book-entries">${[...entries.values()].map(entry =>
      `<button type="button" class="forge-book-entry" data-book-entry="${escForge(entry.key)}" aria-pressed="${entry.key === activeKey}">
        <span class="forge-book-thumb" aria-hidden="true">${getRecipeIconHtml(forgeBookCover(category, entry))}</span>
        <span>${escForge(entry.name)}</span>
      </button>`).join('')}</div>` : '';
    return `<button type="button" class="forge-book-tier" data-book-tier="${tier}" aria-expanded="${expanded}">
      <span>Тир ${tier}</span><span class="forge-book-chevron" aria-hidden="true">${expanded ? '⌄' : '›'}</span>
    </button>${entriesHtml}`;
  }).join('');
}

function renderForgeArmorParts(recipes) {
  return `<div class="forge-book-parts-label">Детали комплекта</div>
    <div class="forge-book-parts">${recipes.map(r => {
      const stats = r.result.stats || {};
      const label = FORGE_ARMOR_SLOTS[r.result.type] || r.name;
      return `<button type="button" class="forge-book-part" data-book-part="${escForge(r.id)}" aria-label="Рецепт · ${escForge(r.name)}">
        <span class="forge-book-part-art" aria-hidden="true">${getRecipeIconHtml(r)}</span>
        <span>${escForge(label)}</span>
        <span class="forge-book-meta">${stats.pDef || 0} защ.${stats.mDef ? `<span> · ${stats.mDef} маг. защ.</span>` : ''}</span>
      </button>`;
    }).join('')}</div>`;
}

function renderForgeBook(pane, category, recipes) {
  const tiers = getForgeBookTiers(category, recipes);
  const selection = forgeBookSelections[category] ??= { tier: 0, key: '', menuOpen: false };
  if (!tiers.has(selection.tier)) selection.tier = [...tiers.keys()].at(-1);
  const entries = tiers.get(selection.tier);
  if (!entries.has(selection.key)) selection.key = entries.keys().next().value;
  const entry = entries.get(selection.key);
  const previous = pane.querySelector('.forge-book');
  const sameEntry = previous?.dataset.tier === String(selection.tier) && previous.dataset.entry === selection.key;
  const sheetTop = sameEntry ? previous.querySelector('.forge-book-sheet').scrollTop : 0;
  const indexTop = previous?.querySelector('.forge-book-index').scrollTop || 0;

  const book = document.createElement('div');
  book.className = 'forge-book';
  book.dataset.category = category;
  book.dataset.tier = selection.tier;
  book.dataset.entry = selection.key;
  const indexId = 'forge-book-index-' + category;
  book.innerHTML = `<button type="button" class="forge-book-toggle" aria-controls="${indexId}" aria-expanded="${selection.menuOpen}">
      <span>Т${selection.tier} · ${escForge(entry.name)}</span><span class="forge-book-chevron" aria-hidden="true">⌄</span>
    </button>
    <nav id="${indexId}" class="forge-book-index${selection.menuOpen ? ' expanded' : ''}" aria-label="Тиры и рецепты">
      ${renderForgeBookIndex(category, tiers, selection.tier, selection.key)}
    </nav>
    <section class="forge-book-sheet">
      ${renderForgeBookHeader(category, selection.tier, entry)}
      ${category === 'armor' ? renderForgeArmorParts(entry.recipes) : ''}
    </section>`;
  const sheet = book.querySelector('.forge-book-sheet');
  const index = book.querySelector('.forge-book-index');
  const toggle = book.querySelector('.forge-book-toggle');
  sheet.append(buildForgeRecipeList(entry.recipes, category));
  const active = document.activeElement;
  const focusedRecipe = active?.closest('.forge-book-recipe');
  const restoreCraftFocus = sameEntry && previous.contains(focusedRecipe) && active.closest('.recipe-action');
  if (sameEntry) {
    if (previous.querySelector('.forge-book-bonuses[open]')) sheet.querySelector('.forge-book-bonuses').open = true;
    for (const info of previous.querySelectorAll('.forge-book-recipe-info[open]')) {
      const recipeId = info.closest('[data-recipe-id]').dataset.recipeId;
      sheet.querySelector(`[data-recipe-id="${CSS.escape(recipeId)}"] .forge-book-recipe-info`).open = true;
    }
  }
  pane.replaceChildren(book);
  sheet.scrollTop = sheetTop;
  index.scrollTop = indexTop;
  if (restoreCraftFocus) {
    const card = sheet.querySelector(`[data-recipe-id="${CSS.escape(focusedRecipe.dataset.recipeId)}"]`);
    card.tabIndex = -1;
    (card.querySelector('.recipe-action button:not(:disabled)') || card).focus({ preventScroll: true });
  }

  toggle.onclick = () => {
    selection.menuOpen = !selection.menuOpen;
    toggle.setAttribute('aria-expanded', selection.menuOpen);
    index.classList.toggle('expanded', selection.menuOpen);
  };
  index.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.bookTier) {
      const tier = Number(button.dataset.bookTier);
      if (tier === selection.tier) return;
      selection.tier = tier;
      renderForgePane(category);
      pane.querySelector(`[data-book-tier="${tier}"]`).focus({ preventScroll: true });
    } else if (button.dataset.bookEntry) {
      selection.key = button.dataset.bookEntry;
      selection.menuOpen = false;
      renderForgePane(category);
      const mobile = pane.querySelector('.forge-book-toggle');
      const focus = mobile.getClientRects().length ? mobile : pane.querySelector('.forge-book-entry[aria-pressed="true"]');
      focus.focus({ preventScroll: true });
    }
  };
  sheet.onclick = event => {
    const shortcut = event.target.closest('[data-book-part]');
    if (!shortcut) return;
    const card = sheet.querySelector(`[data-recipe-id="${CSS.escape(shortcut.dataset.bookPart)}"]`);
    card.tabIndex = -1;
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: 'nearest' });
  };
}

// ---------- РИСОВАНИЕ РЕЦЕПТОВ ----------
function renderForgeAll() {
  const unlocked = ilgradOpen();
  FORGE_TABS.forEach(category => renderForgePane(category, unlocked));
}

function buildForgeRecipeList(recipes, category) {
  const list = document.createElement('div');
  list.className = 'recipe-list';
  for (const recipe of recipes) list.appendChild(buildRecipeCard(recipe, category));
  return list;
}

function renderForgePane(category, unlocked = ilgradOpen()) {
  const pane = document.getElementById('forge-pane-' + category);
  if (!pane) return;
  const recipes = (RECIPES[category] || []).filter(r => !r.requiresIlgrad || unlocked);
  if (!recipes.length) {
    pane.innerHTML = '<div class="trader-empty">Рецепты в разработке</div>';
    return;
  }
  if (FORGE_BOOK_TABS.includes(category)) renderForgeBook(pane, category, recipes);
  else pane.replaceChildren(buildForgeRecipeList(recipes, category));
}

// ---------- ИКОНКА ДЛЯ РЕЦЕПТА (SVG или PNG) ----------
function getRecipeIconHtml(recipe) {
  if (recipe.result && recipe.result.icon && typeof recipe.result.icon === 'string' && recipe.result.icon.startsWith('img/')) {
    return `<img src="${recipe.result.icon}" alt="" style="width:100%;height:100%;object-fit:contain;">`;
  }
  if (recipe.result && recipe.result.iconKey && SVG[recipe.result.iconKey]) return SVG[recipe.result.iconKey];
  if (recipe.iconKey && SVG[recipe.iconKey]) return SVG[recipe.iconKey];
  return SVG.gold;
}

// ========================================================
//  v0.32: КАРТОЧКА СНАРЯЖЕНИЯ — понятнее для новичка
//  Тир — бейджем в углу, «(двуруч.)» — в названии, главный стат — крупно
//  со стрелкой сравнения с надетым, мелкие статы — одной строкой,
//  хват / стойка / подгонка / фишки тира — в «ⓘ подробнее».
// ========================================================
const FORGE_GEAR_TYPES = ['weapon', 'shield', 'helmet', 'armorTop', 'armorBottom', 'gloves', 'boots', 'ring', 'earring', 'necklace'];
const FORGE_MAIN_STATS = {
  pAtk: { key: 'pAtk', label: 'атака' },
  mAtk: { key: 'mAtk', label: 'маг. атака' },
  pDef: { key: 'pDef', label: 'защита' },
  mDef: { key: 'mDef', label: 'маг. защита' },
  blockChance: { key: 'blockChance', label: 'блок', unit: '%' },
};

// Главный стат вещи: оружие — атака (у посохов — маг.), щит — блок, доспех — защита, бижутерия — маг. защита.
function getForgeMainStat(res) {
  return FORGE_MAIN_STATS[getCraftQualityStat(res)];
}

// С чем сравнивать: оружие — с основной рукой (туда оно и наденется, вторая рука не в счёт),
// кольца и серьги — со слабейшей из двух (её и заменишь; свободный слот — не с чем сравнивать).
function getForgeCompareItem(res, key) {
  const eq = state.player.equipment;
  if (res.type === 'weapon') return eq.weapon || null;
  if (res.type === 'shield') return getEquippedShield();
  if (res.type === 'ring' || res.type === 'earring') {
    const a = eq[res.type + '1'], b = eq[res.type + '2'];
    if (!a || !b) return null;
    return getItemStat(a, key) <= getItemStat(b, key) ? a : b;
  }
  return eq[res.type] || null;
}

// Мелкие статы одной строкой (без главного).
function getForgeMinorStats(res, mainKey) {
  const st = res.stats || {};
  const out = [];
  if (st.pAtk && mainKey !== 'pAtk') out.push(`атака +${st.pAtk}`);
  if (st.mAtk && mainKey !== 'mAtk') out.push(`маг. атака +${st.mAtk}`);
  if (st.pDef && mainKey !== 'pDef') out.push(`защита +${st.pDef}`);
  if (st.mDef && mainKey !== 'mDef') out.push(`маг. защита +${st.mDef}`);
  if (st.hpBonus) out.push(`HP +${st.hpBonus}`);
  if (st.mpBonus) out.push(`мана +${st.mpBonus}`);
  if (st.mpRegenIn) out.push(`+${st.mpRegenIn} MP/сек в бою`);
  if (st.flatDamageReduce) out.push(`поглощение ${st.flatDamageReduce}`);
  if (st.critChance) out.push(`крит +${st.critChance}%`);
  if (st.atbSpeedMod) { const pct = Math.round(st.atbSpeedMod * 100); out.push(`скорость ${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`); }
  return out;
}

function buildGearRecipeCard(r, category, matsHtml, actionHtml) {
  const res = r.result;
  const main = getForgeMainStat(res);
  const value = (res.stats || {})[main.key] || 0;
  const max = getItemStat({ ...res, craftQuality: MAX_CRAFT_QUALITY }, main.key);
  const unit = main.unit || '';

  // Сравниваем надетую вещь с ближайшей границей диапазона крафта.
  let cmpHtml = '';
  const cmpItem = getForgeCompareItem(res, main.key);
  const cur = getItemStat(cmpItem, main.key);
  if (cmpItem && cur > 0) {
    const title = `Надето: ${escForge(cmpItem.name)} — ${cur}${unit}. Диапазон крафта без надбавки редкости.`;
    const closest = Math.min(max, Math.max(value, cur));
    const diff = Math.round((closest - cur) * 100) / 100;
    cmpHtml = diff > 0 ? `<span class="recipe-cmp up" title="${title}">▲ +${diff}${unit}</span>`
      : diff < 0 ? `<span class="recipe-cmp down" title="${title}">▼ −${Math.abs(diff)}${unit}</span>`
      : `<span class="recipe-cmp same" title="${title}">${max > value ? 'надетое в диапазоне' : '= как надетое'}</span>`;
  }

  // Подробности — по «ⓘ»
  const details = [];
  if (r.rollJewelrySkills) details.push('При ковке выпадают случайный активный навык для +15 и пассивный для +25. Каждый получает +1 ранг при надетом украшении.');
  if (isTwoHandGripWeapon(res)) details.push(`Хват: +${TWO_HAND_GRIP_SKILL_BONUS}% к урону навыков, уворот −${TWO_HAND_EVASION_PENALTY}. Щит не надеть.`);
  else if (res.type === 'weapon' && res.twoHanded) details.push('Двуручное: щит не надеть.');
  if (res.type === 'shield') details.push(`Стойка: −${SHIELD_STANCE_DAMAGE_CUT}% входящего урона, уворот −${SHIELD_EVASION_PENALTY}.`);
  if (res.type === 'weapon' && !res.twoHanded && canDualWield(res)) details.push('Одноручное: можно со щитом или вторым оружием.');
  else if (res.type === 'weapon' && !res.twoHanded) details.push('Одноручное: можно со щитом.');
  if (r.tier) details.push(`Подгонка до +${getMaxRefine(r.tier)}.`);
  if (r.tier >= 3 && res.type === 'weapon') {
    const t3Text = getTierTraitBonusText({ name: res.name, tier: r.tier });
    if (t3Text) details.push(`★ Тир ${r.tier}: ${t3Text}.`);
  }

  const hand = (res.type === 'weapon' && res.twoHanded && !/двуруч/i.test(r.name)) ? ' <span class="recipe-hand">(двуруч.)</span>' : '';
  const tier = r.tier ? `<span class="recipe-tier t${r.tier}" title="Тир ${r.tier}">Т${r.tier}</span>` : '';
  // v0.33: требование уровня — рядом с тиром; красным, пока герой не дорос (сковать можно заранее)
  const reqLevel = getItemReqLevel({ type: res.type, tier: r.tier });
  const req = reqLevel
    ? `<span class="recipe-req${state.player.level >= reqLevel ? '' : ' locked'}" title="Надеть можно с ${reqLevel} уровня">${state.player.level >= reqLevel ? '' : '🔒 '}с ${reqLevel} ур.</span>`
    : '';
  const minor = getForgeMinorStats(res, main.key);
  const infoBtn = details.length ? `<span class="recipe-info" onclick="this.closest('.recipe-card').classList.toggle('open')">ⓘ подробнее</span>` : '';

  const book = FORGE_BOOK_TABS.includes(category);
  const stats = `<div class="recipe-main"><b title="Диапазон качества крафта без надбавки редкости">${FORGE_NUMBER.format(value)}${max > value ? '–' + FORGE_NUMBER.format(max) : ''}${unit}</b><span>${main.label}</span>${cmpHtml}${book ? '' : infoBtn}</div>`;
  const minorHtml = minor.length ? `<div class="recipe-minor">${minor.join(' · ')}</div>` : '';
  const detailsHtml = details.map(d => `<div>${d}</div>`).join('');
  const art = `<div class="recipe-result">${getRecipeIconHtml(r)}</div>`;
  if (book) {
    const copies = getForgeJewelryCopies(SETS[r.setId], res.type);
    const kind = category === 'weapons' ? (res.twoHanded ? 'Двуручное' : 'Одноручное')
      : category === 'jewelry' && SETS[r.setId]?.isFullSetEquipped ? `В комплекте ×${copies}` : '';
    const info = details.length
      ? `<details class="forge-book-recipe-info"><summary>Подробнее</summary><div>${detailsHtml}</div></details>` : '';
    return `<div class="forge-book-recipe-top">
      <div class="forge-book-recipe-summary">
        ${kind ? `<div class="forge-book-meta">${kind}</div>` : ''}
        <div class="recipe-name">${escForge(r.name)}</div>
        ${stats}${minorHtml}${req}
      </div>
      ${art}
    </div>
    ${info}
    <div class="recipe-materials">${matsHtml}</div>
    <div class="recipe-action">${actionHtml}</div>`;
  }

  return `${art}<div class="recipe-body">
    <div class="recipe-head"><div class="recipe-name">${r.name}${hand}</div>${req}${tier}</div>
    ${stats}
    ${minorHtml}
    ${detailsHtml ? `<div class="recipe-details">${detailsHtml}</div>` : ''}
    <div class="recipe-materials">${matsHtml}</div>
    <div class="recipe-action">${actionHtml}</div></div>`;
}

function escForge(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }

function addForgeSource(list, name, detail, icon, openSource) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'forge-source';
  button.innerHTML = `
    <span class="forge-source-icon" aria-hidden="true">${icon}</span>
    <span class="forge-source-text"><strong>${escForge(name)}</strong><small>${escForge(detail)}</small></span>
    <span class="forge-source-arrow" aria-hidden="true">›</span>`;
  button.onclick = () => openSource(button);
  list.append(button);
}

function openForgeMaterialSources(trigger) {
  const name = trigger.dataset.material;
  const dialog = document.getElementById('forge-sources');
  const body = document.getElementById('forge-sources-body');
  const list = document.getElementById('forge-sources-list');
  const preview = document.getElementById('forge-source-preview');
  document.getElementById('forge-sources-material').innerHTML = `${getMatIcon(name)}<span>${escForge(name)}</span>`;
  list.replaceChildren();
  list.hidden = false;
  preview.replaceChildren();
  preview.hidden = true;

  const unlocked = ilgradOpen();
  const monsters = ALL_HUNT_MONSTERS.filter(m => m.drops.some(d => d.name === name && d.chance > 0));
  const recipes = RECIPES.resources.filter(r => r.result.name === name);
  for (const monster of monsters) {
    const loc = getMonsterLocation(monster.id);
    if (loc === 'outskirts' && !unlocked) continue;

    addForgeSource(list, monster.name, LOCATION_NAMES[loc], `<img src="${escForge(monster.art)}" alt="">`, sourceButton => {
      const nav = document.createElement('div');
      nav.className = 'forge-source-nav';
      nav.innerHTML = `<button type="button" class="btn">← К источникам</button><span>${escForge(LOCATION_NAMES[loc])}</span>`;
      const back = nav.querySelector('button');
      const scrollTop = body.scrollTop;
      back.onclick = () => {
        preview.hidden = true;
        list.hidden = false;
        sourceButton.focus({ preventScroll: true });
        body.scrollTop = scrollTop;
      };
      preview.replaceChildren(nav, buildMonsterCard(monster, 'normal', loc === 'mine', { preview: true, highlightDrop: name }));
      list.hidden = true;
      preview.hidden = false;
      body.scrollTop = 0;
      back.focus({ preventScroll: true });
    });
  }
  for (const recipe of recipes) {
    if (recipe.requiresIlgrad && !unlocked) continue;

    addForgeSource(list, 'Открыть рецепт', 'Кузница · Ресурсы', getRecipeIconHtml(recipe), () => {
      dialog.close();
      switchForgeTab('resources');
      const card = document.querySelector(`#forge-pane-resources [data-recipe-id="${CSS.escape(recipe.id)}"]`);
      card.tabIndex = -1;
      card.focus({ preventScroll: true });
      card.scrollIntoView({ block: 'center' });
    });
  }

  if (!list.childElementCount) {
    list.textContent = monsters.length || recipes.length ? 'Источник откроется позже.' : 'Источник пока неизвестен.';
  }
  trigger.focus({ preventScroll: true });
  dialog.showModal();
  body.scrollTop = 0;
}

function buildRecipeCard(r, category) {
  const can = canCraft(r);
  const price = r.price || 0;
  const canAfford = state.player.gold >= price;
  const canCraftFinal = can && canAfford;

  const card = document.createElement('div');
  card.className = 'recipe-card' + (canCraftFinal ? ' can-craft' : '');
  card.dataset.recipeId = r.id;

  const matsHtml = r.materials.map(m => {
    const inStore = countMaterialInStorage(m.name);
    const have = countMaterialInInventory(m.name) + inStore;
    const cls = have >= m.qty ? 'have' : 'lack';
    const storeHtml = inStore > 0 ? `<span class="mat-store" title="Из них на складе: ${inStore}">🏦${inStore}</span>` : '';
    const name = escForge(m.name);
    return `<div class="recipe-mat ${cls}">
      <button type="button" class="recipe-mat-source" data-material="${name}" onclick="openForgeMaterialSources(this)" aria-label="${name} — где добыть" title="Где добыть" aria-haspopup="dialog">
        ${getMatIcon(m.name)}<span>${name}</span><span class="recipe-mat-arrow" aria-hidden="true">›</span>
      </button>
      ${storeHtml}<span class="mat-count">${have} / ${m.qty}</span>
    </div>`;
  }).join('');

  const lines = [];
  const st = r.result.stats || {};
  if (st.pDef) lines.push(`<div class="recipe-bonus">+${st.pDef} защиты</div>`);
  if (st.pAtk) lines.push(`<div class="recipe-bonus">+${st.pAtk} атаки</div>`);
  if (st.mAtk) lines.push(`<div class="recipe-bonus magic-stat">+${st.mAtk} маг. атаки</div>`);
  if (st.mDef) lines.push(`<div class="recipe-bonus magic">+${st.mDef} маг. защиты</div>`);
  if (st.mpBonus) lines.push(`<div class="recipe-bonus mana">+${st.mpBonus} маны</div>`);
  if (st.mpRegenIn) lines.push(`<div class="recipe-bonus mana">+${st.mpRegenIn} MP/сек в бою</div>`);
  if (st.hpBonus) lines.push(`<div class="recipe-bonus food-effect">+${st.hpBonus} HP</div>`);
  if (st.blockChance) lines.push(`<div class="recipe-bonus">Блок ${st.blockChance}% · Поглощение ${st.flatDamageReduce}</div>`);
  if (st.critChance) lines.push(`<div class="recipe-bonus crit">Крит +${st.critChance}%</div>`);
  if (st.atbSpeedMod) {
    const pct = Math.round(st.atbSpeedMod * 100);
    lines.push(`<div class="recipe-bonus speed-malus">Скорость атаки: ${pct > 0 ? '+' : ''}${pct}%</div>`);
  }
  if (r.result.twoHanded) lines.push(`<div class="recipe-bonus two-handed">Двуручное</div>`);
  if (r.result.type === 'shield') lines.push(`<div class="recipe-bonus">Стойка: −${SHIELD_STANCE_DAMAGE_CUT}% входящего урона, уворот −${SHIELD_EVASION_PENALTY}</div>`);
  if (isTwoHandGripWeapon(r.result)) lines.push(`<div class="recipe-bonus two-handed">Хват: +${TWO_HAND_GRIP_SKILL_BONUS}% к урону навыков, уворот −${TWO_HAND_EVASION_PENALTY}</div>`);
  if (r.tier >= 3) lines.push(`<div class="recipe-bonus" style="color:#a0d080;">Тир ${r.tier} · подгонка до +${getMaxRefine(r.tier)}</div>`);
  if (r.tier >= 3 && r.result.type === 'weapon') {
    const t3Text = getTierTraitBonusText({ name: r.result.name, tier: r.tier });
    if (t3Text) lines.push(`<div class="recipe-bonus" style="color:#a0d080;">★ ${t3Text}</div>`);
  }
  if (r.result.food) {
    const dish = r.result.food.dish && DISHES[r.result.food.dish];
    // v0.35.1: блюдо — только бонус; еда — сытость своего вида (FOOD_KINDS)
    if (dish) {
      lines.push(`<div class="recipe-bonus food-effect">${dish.icon} ${dish.text} на ${buffShopDur(DISH_DURATION)}</div>`);
      lines.push(`<div class="recipe-bonus food-duration">Не насыщает · то же блюдо продлевает, другое заменяет</div>`);
    } else {
      const k = FOOD_KINDS[getFoodKindId(r.result)];
      lines.push(`<div class="recipe-bonus food-effect">${k.icon} Восстановление: ${foodKindText(k)}</div>`);
      lines.push(`<div class="recipe-bonus food-duration">${buffShopDur(getFoodDuration(r.result))} · та же еда складывается, другая заменяет</div>`);
    }
  }

  // Цена крафта.
  const priceColor = canAfford ? '' : ' style="color:#e08080;"';
  const priceHtml = `<div class="recipe-price"${priceColor}>🪙 ${FORGE_BOOK_TABS.includes(category) ? FORGE_NUMBER.format(price) : price}</div>`;

  // Кнопка.
  let btnHtml;
  if (!can) {
    btnHtml = `<button class="btn" disabled>Не хватает материалов</button>`;
  } else if (!canAfford) {
    btnHtml = `<button class="btn" disabled>Мало Оболов</button>`;
  } else if (isBatchCraftRecipe(r)) {
    // v0.18: материалы и еда — крафт пачкой 1 / 10 / 100.
    const max = getMaxCraftable(r);
    btnHtml = `<div class="craft-qty">
      <span class="craft-qty-max">Можно: ${max}</span>
      <button class="btn success" onclick="craftItemBatch('${category}', '${r.id}', 1)">⚒ 1</button>
      <button class="btn success" onclick="craftItemBatch('${category}', '${r.id}', 10)">×10</button>
      <button class="btn success" onclick="craftItemBatch('${category}', '${r.id}', 100)">×100</button>
    </div>`;
  } else {
    btnHtml = `<button class="btn success" onclick="craftItem('${category}', '${r.id}')">⚒ Создать</button>`;
  }

  // v0.32: снаряжение — новая карточка; ресурсы и еда — как было
  if (FORGE_GEAR_TYPES.includes(r.result.type)) {
    card.classList.add('gear');
    if (FORGE_BOOK_TABS.includes(category)) card.classList.add('forge-book-recipe');
    card.innerHTML = buildGearRecipeCard(r, category, matsHtml, priceHtml + btnHtml);
    return card;
  }
  card.innerHTML = `<div class="recipe-result">${getRecipeIconHtml(r)}</div><div class="recipe-body"><div class="recipe-name">${r.name}</div><div class="recipe-materials">${matsHtml}</div>${lines.join('')}<div class="recipe-action">${priceHtml}${btnHtml}</div></div>`;
  return card;
}

// ---------- ПРОВЕРКА: ПОМЕСТИТСЯ ЛИ ПРЕДМЕТ В ИНВЕНТАРЬ ----------
function canAddItemToInventory(resType, resName) {
  const p = state.player;
  const STACKABLE_TYPES = ['material', 'consumable', 'food'];
  const isStackable = STACKABLE_TYPES.includes(resType);

  if (isStackable) {
    const existing = p.inventory.find(i => i.name === resName);
    if (existing) return true;
  }

  return p.inventory.length < invMaxSlots();
}

// ---------- СОЗДАНИЕ ПРЕДМЕТА ----------
function craftItem(category, recipeId) {
  const recipe = RECIPES[category].find(r => r.id === recipeId);
  if (!recipe || !canCraft(recipe)) return;
  if (recipe.rollJewelrySkills && !ilgradOpen()) return;

  const res = recipe.result;
  const price = recipe.price || 0;

  // Проверка Оболов.
  if (state.player.gold < price) {
    showToast('🪙', 'Мало Оболов');
    logLoot(`🪙 Мало Оболов для «${res.name}».`, 'log-info');
    return;
  }

  // Проверка места в инвентаре (ДО списания). Если нет места —
  // ничего не списываем.
  if (!canAddItemToInventory(res.type, res.name)) {
    showToast('📦', 'Инвентарь переполнен — крафт невозможен');
    logLoot(`📦 Инвентарь переполнен — «${res.name}» не создан.`, 'log-info');
    return;
  }

  // ---- Списываем материалы (инвентарь, потом склад) ----
  // v0.38: Рука мастера — с шансом материалы не тратятся
  // Материалы обрабатываются за полную цену и в одиночном, и в пакетном крафте.
  const scSaved = res.type !== 'material' && typeof subclassForgeSaveMaterials === 'function' && subclassForgeSaveMaterials();
  const cost = scSaved ? null : takeMaterials(recipe.materials, 1);
  if (!scSaved && !cost) return;
  if (scSaved) logLoot(`⚒ Рука мастера: материалы на «${res.name}» не потрачены.`, 'log-info');

  // ---- Списываем Оболы СРАЗУ (до броска редкости и фильтра) ----
  state.player.gold -= price;

  const drop = {
    name: res.name, type: res.type, qty: 1,
    stats: res.stats, sellPrice: res.sellPrice,
    setId: res.setId, twoHanded: res.twoHanded,
    food: res.food,
    tier: recipe.tier || null,      // ← НОВОЕ (v0.07)
  };
  const hasRarity = FORGE_GEAR_TYPES.includes(res.type);
  let rarityId = 'white';
  let bonusStats = {};

  if (hasRarity) {
    rarityId = typeof subclassForgeRarity === 'function' ? subclassForgeRarity() : rollRarity(CRAFT_RARITY_OVERRIDES);
    const rarity = RARITIES[rarityId];
    const profile = getRarityStatProfile(res);
    bonusStats = rollRarityStats(rarity.statPoints, profile);
    drop.rarity = rarityId;
    drop.bonusStats = bonusStats;
  }

  const craftFilterLevel = state.player.craftFilterLevel || 0;

  // ---- Фильтр крафта: материалы сгорели, Оболы списаны, предмет не создан ----
  if (hasRarity && !passesFilter(rarityId, craftFilterLevel)) {
    const rarity = RARITIES[rarityId];
    if (!commitForgeMaterials(cost)) return;
    logLoot(`⚒ Крафт ниже порога: ${res.name} (${rarity.name}) — материалы и Оболы сгорели (−${price})`, 'log-info');
    showToast('⚒', `${res.name} (${rarity.name}) — сгорел (−${price} 🪙)`);

    renderForgeAll(); updateInventoryFooter(); updateForgeGold();
    if (typeof markDeed === 'function') markDeed('forge.burned');   // v0.31: тема у кузнеца
    saveAfterCraft(cost);
    return;
  }

  if (hasRarity && res.stats?.[getCraftQualityStat(res)] > 0) {
    drop.craftQuality = Math.floor(Math.random() * (MAX_CRAFT_QUALITY + 1));
  }
  if (recipe.rollJewelrySkills) {
    drop.jewelrySkills = {
      active: rollJewelrySkill(getJewelrySkillPool(state.player, 'active')),
      passive: rollJewelrySkill(getJewelrySkillPool(state.player, 'passive')),
    };
  }

  // ---- Иконка ----
  if (res.icon && typeof res.icon === 'string' && res.icon.startsWith('img/')) {
    drop.icon = `<img src="${res.icon}" alt="" style="width:100%;height:100%;object-fit:contain;">`;
  } else if (res.iconKey && SVG[res.iconKey]) {
    drop.icon = SVG[res.iconKey];
  } else {
    drop.icon = SVG.gold;
  }

  if (!addToInventory(drop)) { cost?.transfer?.cancel(); return; }
  if (!commitForgeMaterials(cost)) return;
  window.gameSfx?.('forge_create');

  // ---- Лог с учётом редкости и цены ----
  const rarity = RARITIES[rarityId];
  const bonusText = formatRarityBonus(bonusStats);
  const qualityText = drop.craftQuality === undefined ? '' : ` · качество +${drop.craftQuality}%`;
  let logLine = `⚒ Создано: ${res.name}`;
  if (rarityId !== 'white') {
    logLine += ` (${rarity.name})`;
    if (bonusText) logLine += ` · ${bonusText}`;
  }
  logLine += `${qualityText} (−${price} 🪙)`;
  logLoot(logLine, rarityId === 'white' ? 'log-craft' : 'log-craft rarity-' + rarityId);

  renderInventory(); renderForgeAll(); updateInventoryFooter(); updateForgeGold();

  if (rarityId === 'white') {
    showToast('⚒', `Создано: ${res.name}${qualityText} (−${price} 🪙)`);
  } else {
    showToast('✨', `Создано: ${res.name} (${rarity.name})${bonusText ? ' · ' + bonusText : ''}${qualityText} (−${price} 🪙)`);
  }

  if (typeof markDeed === 'function') markDeed('forge.crafted');   // v0.31: тема у кузнеца
  if (typeof rapportService === 'function') rapportService('smith');   // v0.32: отношения
  saveAfterCraft(cost);
}

// ========================================================
//  КРАФТ ПАЧКОЙ (v0.18)
//  Для рецептов, чей результат складывается в стопку
//  (материалы, еда): кнопки 1 / 10 / 100.
//  Если на 10/100 не хватает — делаем сколько можно.
// ========================================================

const BATCH_CRAFT_TYPES = ['material', 'food', 'consumable'];

function isBatchCraftRecipe(recipe) {
  return !!(recipe && recipe.result && BATCH_CRAFT_TYPES.includes(recipe.result.type));
}

// Сколько штук можно сделать прямо сейчас (материалы + Оболы).
function getMaxCraftable(recipe) {
  let max = Infinity;
  recipe.materials.forEach(m => {
    max = Math.min(max, Math.floor(countMaterial(m.name) / m.qty));
  });
  const price = recipe.price || 0;
  if (price > 0) max = Math.min(max, Math.floor(state.player.gold / price));
  return isFinite(max) ? Math.max(0, max) : 0;
}

// Списать материал в количестве qty: сначала из инвентаря, недостающее — со склада.
// Возвращает, сколько взято со склада, или −1 при нехватке.
function takeMaterial(name, qty, arr) {
  const inv = state.player.inventory;
  let need = qty;
  while (need > 0) {
    const item = inv.find(i => i.name === name && i.qty > 0);
    if (!item) break;
    const take = Math.min(item.qty, need);
    item.qty -= take; need -= take;
    if (item.qty <= 0) inv.splice(inv.indexOf(item), 1);
  }

  // v0.25: остаток — со склада
  let fromStore = 0;
  if (need > 0 && arr) {
    for (let i = 0; i < arr.length && need > 0; i++) {
      const s = arr[i];
      if (s.name !== name || !STORAGE_STACKABLE_TYPES.includes(s.type)) continue;
      const take = Math.min(s.qty || 1, need);
      s.qty = (s.qty || 1) - take; need -= take; fromStore += take;
    }
    for (let i = arr.length - 1; i >= 0; i--) {
      if (arr[i].qty === 0) arr.splice(i, 1);
    }
  }
  return need ? -1 : fromStore;
}

// Одно чтение и одна запись для всех ингредиентов рецепта или поручения.
function takeMaterials(materials, n) {
  const totals = new Map();
  for (const m of materials) totals.set(m.name, (totals.get(m.name) || 0) + m.qty * n);
  const usesStore = [...totals].some(([name, qty]) => countMaterialInInventory(name) < qty);
  const transfer = usesStore ? beginStorageTransfer() : null;
  if (usesStore && !transfer) return null;
  const fromStore = [];
  for (const [name, qty] of totals) {
    const got = takeMaterial(name, qty, transfer?.items);
    if (got < 0) {
      transfer?.cancel();
      showToast('⚠', 'Недостаточно материалов. Списание отменено.');
      return null;
    }
    if (got > 0) fromStore.push(name + ' ×' + got);
  }
  return { transfer, fromStore };
}

// Если перенос уже записал героя, достаточно отложить запись достижений.
function saveAfterCraft(cost) {
  if (cost?.transfer) saveCurrentSlotSoon();
  else saveCurrentSlot();
}

function commitForgeMaterials(cost) {
  if (!cost?.transfer) return true;
  if (!cost.transfer.commit()) return false;
  logLoot('🏦 Со склада в кузницу: ' + cost.fromStore.join(', '), 'log-info');
  return true;
}

function craftItemBatch(category, recipeId, count) {
  const recipe = (RECIPES[category] || []).find(r => r.id === recipeId);
  if (!recipe) return;
  if (!isBatchCraftRecipe(recipe)) { craftItem(category, recipeId); return; }

  const n = Math.min(count, getMaxCraftable(recipe));
  if (n <= 0) {
    showToast('⚒', 'Не хватает материалов или Оболов');
    return;
  }
  if (n === 1) { craftItem(category, recipeId); return; }

  const res = recipe.result;
  if (!canAddItemToInventory(res.type, res.name)) {
    showToast('📦', 'Инвентарь переполнен — крафт невозможен');
    return;
  }

  const p = state.player;
  const price = recipe.price || 0;

  const cost = takeMaterials(recipe.materials, n);
  if (!cost) return;
  p.gold -= price * n;

  // Первая штука — обычным путём (правильная иконка и поля), остальное — в ту же стопку.
  const drop = {
    name: res.name, type: res.type, qty: 1,
    stats: res.stats, sellPrice: res.sellPrice,
    food: res.food, tier: recipe.tier || null,
    icon: (res.icon && typeof res.icon === 'string' && res.icon.startsWith('img/'))
      ? `<img src="${res.icon}" alt="" style="width:100%;height:100%;object-fit:contain;">`
      : (res.iconKey && SVG[res.iconKey]) ? SVG[res.iconKey] : SVG.gold,
  };
  if (!addToInventory(drop)) { cost.transfer?.cancel(); return; }
  const stack = p.inventory.find(i => i.name === res.name);
  if (stack) stack.qty += n - 1;
  if (!commitForgeMaterials(cost)) return;
  window.gameSfx?.('forge_create');

  const total = price * n;
  logLoot(`⚒ Создано: ${res.name} ×${n} (−${total} 🪙)`, 'log-craft');
  showToast('⚒', `Создано: ${res.name} ×${n}${n < count ? ` (больше не хватило)` : ''} (−${total} 🪙)`);

  renderInventory(); renderForgeAll(); updateInventoryFooter(); updateForgeGold();
  if (typeof updateTopStatus === 'function') updateTopStatus();
  if (typeof markDeed === 'function') markDeed('forge.crafted');   // v0.31: тема у кузнеца
  if (typeof rapportService === 'function') rapportService('smith');   // v0.32: отношения
  saveAfterCraft(cost);
}

