const FOOD_SLOT_COUNT = 3;

function mealKey(item) {
  if (item?.type !== 'food') return '';
  return Object.hasOwn(DISHES, item.food?.dish) ? 'dish:' + item.food.dish : 'food:' + getFoodKindId(item);
}

function mealDefinition(key) {
  const [type, id] = String(key).split(':');
  if (type === 'food' && Object.hasOwn(FOOD_KINDS, id)) return FOOD_KINDS[id];
  if (type === 'dish' && Object.hasOwn(DISHES, id)) return DISHES[id];
  return null;
}

function normalizeMealSlots(p) {
  const old = [
    {key: 'food:' + (Object.hasOwn(FOOD_KINDS, p.foodKind) ? p.foodKind : 'cookedMeat'), timer: p.foodTimer},
    {key: 'dish:' + p.dish?.id, timer: p.dish?.timer},
  ];
  const entries = Array.isArray(p.mealSlots) ? p.mealSlots : old;
  const seen = new Set();
  p.mealSlots = Array.from({length: FOOD_SLOT_COUNT}, (_, i) => {
    const meal = entries[i];
    if (!meal || !mealDefinition(meal.key) || !(Number.isFinite(meal.timer) && meal.timer > 0) || seen.has(meal.key)) return null;
    seen.add(meal.key);
    return {key: meal.key, timer: Math.min(MAX_BUFF_DURATION, meal.timer), repeat: meal.repeat === true};
  });
  // Старые поля больше не участвуют в расчёте эффектов.
  delete p.foodKind;
  delete p.foodTimer;
  delete p.dish;
}

function activeMeals(p = state.player) {
  return p.mealSlots.filter(meal => meal && meal.timer > 0);
}

function mealRegen(p, inBattle) {
  let hp = 0, mp = 0;
  for (const meal of activeMeals(p)) {
    if (!meal.key.startsWith('food:')) continue;
    const def = mealDefinition(meal.key);
    hp += def.hp + (inBattle ? 0 : (def.restHp || 0));
    mp += def.mp || 0;
  }
  return {hp, mp};
}

function mealStock(key) {
  return state.player.inventory.filter(item => item.qty > 0 && mealKey(item) === key);
}

function mealApply(item, index, auto = false) {
  const p = state.player;
  const itemIndex = p.inventory.indexOf(item);
  if (itemIndex < 0 || !(item.qty > 0)) return false;
  const key = mealKey(item);
  const def = mealDefinition(key);
  if (!def) return false;
  const previous = p.mealSlots[index];
  const same = previous?.key === key;
  const timer = (same ? previous.timer : 0) + getFoodDuration(item);
  if (timer > MAX_BUFF_DURATION) {
    showToast(def.icon, 'Порция не помещается в предел 12 часов');
    return false;
  }
  p.mealSlots[index] = {key, timer, repeat: same && previous.repeat};
  if (--item.qty <= 0) p.inventory.splice(itemIndex, 1);
  logCombat(def.icon + (auto ? ' Автоохота · ' : ' Съедено · ') + def.name, 'log-entry food');
  if (!auto) {
    const loreKey = loreFoodKey(item);
    unlockLoreMany([loreKey, key.startsWith('food:') ? 'satiety' : null]);
    if (loreKey && typeof annalsFirst === 'function') annalsFirst(loreKey);
  }
  return true;
}

function refreshMealEffects() {
  recalcStats();
  updateCharacterPanel();
  renderInventory();
  renderEffectsPanel();
}

function useFood(item) {
  const p = state.player;
  const key = mealKey(item);
  if (!p.classId || !key || !p.inventory.includes(item) || p.expedition) return false;
  const same = p.mealSlots.findIndex(slot => slot?.key === key);
  const index = same >= 0 ? same : p.mealSlots.indexOf(null);
  if (index < 0) {
    showMealDialog('replace', item);
    return false;
  }
  if (!mealApply(item, index)) return false;
  refreshMealEffects();
  if (same < 0) expPaceStamp();
  saveCurrentSlot();
  return true;
}

function advanceMealTimers(seconds, allowRepeat = false) {
  const p = state.player;
  let changed = false;
  p.mealSlots.forEach((meal, index) => {
    if (!meal || meal.timer <= 0) return;
    meal.timer = Math.max(0, meal.timer - seconds);
    if (meal.timer > 0) return;
    const autoHunt = allowRepeat && meal.repeat && p.hp > 0 && expCurrentHuntKey();
    const next = autoHunt ? mealStock(meal.key)[0] : null;
    if (!next || !mealApply(next, index, true)) {
      p.mealSlots[index] = null;
      const def = mealDefinition(meal.key);
      logCombat(def.icon + ' Эффект закончился · ' + def.name, 'log-entry food');
    }
    changed = true;
  });
  return changed;
}

function mealIcon(key) {
  const [, id] = key.split(':');
  const recipe = RECIPES.consumables.find(r => r.id === id);
  return recipe?.result.icon || '';
}

function mealTime(timer) {
  const sec = Math.max(0, Math.ceil(timer));
  return Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0');
}

function renderMealSlots() {
  const root = document.getElementById('meal-slots');
  if (!root) return;
  state.player.mealSlots.forEach((meal, index) => {
    const button = root.children[index];
    const def = meal && mealDefinition(meal.key);
    button.classList.toggle('empty', !def);
    button.setAttribute('aria-label', def ? def.name : 'Свободная ячейка еды');
    const art = def ? mealIcon(meal.key) : '';
    button.innerHTML = (art ? '<img alt="" src="' + art + '">' : '<span class="meal-empty-icon">＋</span>') +
      '<span><strong>' + (def?.name || 'Свободно') + '</strong><span class="meal-timer"></span></span>';
    button.onclick = () => {
      if (state.player.mealSlots[index]) showMealDialog(index);
      else {
        const search = document.getElementById('inv-search');
        if (search) search.value = '';
        document.querySelector('.inv-filters button[data-kind="food"]')?.click();
      }
    };
  });
  updateMealTimers();
}

function updateMealTimers() {
  const p = state.player;
  document.querySelectorAll('#meal-slots .meal-timer').forEach((el, i) => {
    const meal = p.mealSlots[i];
    const value = meal ? mealTime(meal.timer) + (meal.repeat ? ' ↻' : '') : '';
    if (el.textContent !== value) el.textContent = value;
  });
  const dialog = document.getElementById('meal-dialog');
  if (!dialog?.open) return;
  dialog.querySelectorAll('[data-meal-timer]').forEach(el => {
    const meal = p.mealSlots[Number(el.dataset.mealTimer)];
    el.textContent = meal ? mealTime(meal.timer) : 'Свободно';
  });
  if (dialog.dataset.mealKey && !p.mealSlots.some(meal => meal?.key === dialog.dataset.mealKey)) {
    dialog.close();
    return;
  }
  const stock = dialog.querySelector('[data-meal-stock]');
  if (stock) stock.textContent = mealStock(stock.dataset.mealStock).reduce((sum, item) => sum + item.qty, 0);
}

function showMealDialog(index, incoming) {
  const dialog = document.getElementById('meal-dialog');
  const p = state.player;
  const heading = document.getElementById('meal-dialog-title');
  const body = document.getElementById('meal-dialog-body');
  body.replaceChildren();
  delete dialog.dataset.mealKey;
  const add = (tag, text, parent = body) => {
    const el = document.createElement(tag);
    el.textContent = text;
    parent.append(el);
    return el;
  };
  if (index === 'replace') {
    heading.textContent = 'Какое блюдо заменить?';
    add('p', 'Съесть «' + mealDefinition(mealKey(incoming)).name + '». Оставшееся время выбранного блюда пропадёт.');
    p.mealSlots.forEach((meal, i) => {
      const row = add('button', '');
      row.type = 'button';
      row.className = 'btn meal-replace';
      add('span', meal ? mealDefinition(meal.key).name : 'Занять свободную ячейку', row);
      add('time', '', row).dataset.mealTimer = i;
      row.onclick = () => {
        dialog.close();
        if (p.expedition || !p.inventory.includes(incoming)) return;
        // Пока окно открыто, автобой продолжает обновлять эффекты.
        if (p.mealSlots[i] && p.mealSlots[i]?.key !== meal?.key) return useFood(incoming);
        if (!p.mealSlots[i] || p.mealSlots.some(slot => slot?.key === mealKey(incoming))) return useFood(incoming);
        if (mealApply(incoming, i)) {
          refreshMealEffects();
          expPaceStamp();
          saveCurrentSlot();
        }
      };
    });
  } else {
    const meal = p.mealSlots[index];
    if (!meal) return;
    const def = mealDefinition(meal.key);
    dialog.dataset.mealKey = meal.key;
    heading.textContent = def.name;
    const art = mealIcon(meal.key);
    if (art) {
      const icon = document.createElement('img');
      icon.src = art;
      icon.alt = '';
      heading.prepend(icon);
    }
    add('p', def.text || foodKindText(def));
    const metrics = add('div', '');
    metrics.className = 'meal-metrics';
    const remaining = add('div', 'Осталось', metrics);
    add('strong', '', remaining).dataset.mealTimer = index;
    const stock = add('div', 'Порций в сумке', metrics);
    add('strong', '', stock).dataset.mealStock = meal.key;
    const label = add('label', '');
    label.className = 'meal-repeat';
    const checkbox = add('input', '', label);
    checkbox.type = 'checkbox';
    checkbox.checked = meal.repeat;
    add('strong', 'Повторять на автоохоте', label);
    add('p', 'Когда эффект закончится на автоохоте, герой съест одну порцию из сумки.');
    checkbox.onchange = () => {
      const current = p.mealSlots[index];
      if (!current || current.key !== meal.key) return dialog.close();
      current.repeat = checkbox.checked;
      updateMealTimers();
      saveCurrentSlot();
    };
  }
  if (!dialog.open) dialog.showModal();
  updateMealTimers();
}
