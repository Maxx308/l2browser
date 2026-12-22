// Сравниваем снимки после JSON-сериализации. У jsonb порядок ключей не гарантирован.
// Вложенные даты, порядок предметов, состояние боя и неизвестные поля значимы.
function saveValueEqual(a, b) {
  if (a === b) return true;
  if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length &&
    keys.every(k => Object.hasOwn(b, k) && saveValueEqual(a[k], b[k]));
}

function sameSave(a, b, slot) {
  if (!a || !b) return false;
  if (slot === STORAGE_CLOUD_SLOT) {
    if (!Array.isArray(a.items) || !Array.isArray(b.items)) return false;
  } else if (!a.player || !b.player || (a.uid && b.uid && a.uid !== b.uid)) return false;
  function content({ updatedAt, uid, cloudSeen, storageTransferId, ...rest }) { return rest; }
  return saveValueEqual(content(a), content(b));
}

function saveChoiceSection(slot, local, row, time) {
  const storage = slot === STORAGE_CLOUD_SLOT;
  const remote = row?.data;
  const section = document.createElement('section');
  function add(parent, tag, text, cls) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    node.textContent = text;
    parent.append(node);
    return node;
  }
  const head = add(section, 'h3', storage ? 'Общий склад' : 'Герой ' + (slot + 1));
  if (sameSave(local, remote, slot)) {
    add(head, 'small', 'Совпадает');
    return section;
  }
  const grid = add(section, 'div', '', 'save-grid');
  function line(label, a, b, cls = '') {
    add(grid, 'span', label);
    return [a,b].map(value => add(grid, 'div', value ?? '—', cls));
  }
  line('', 'Устройство', 'Облако', 'save-source');
  const sides = [local, remote];
  const num = n => Number.isFinite(n) ? n.toLocaleString('ru-RU') : '—';
  if (!storage) {
    const players = sides.map(x => x?.player);
    const names = line('', ...players.map(p => p ? p.name || 'Герой' : 'Нет записи'), 'save-name');
    players.forEach((p,i) => {
      if (!p) return;
      const src = getHeroPortrait(p.raceId, p.classId, p.subclass);
      if (src) {
        const image = new Image();
        image.alt = '';
        image.src = src;
        names[i].prepend(image);
      }
      add(names[i], 'small', [RACES[p.raceId]?.name, SUBCLASSES[p.subclass]?.name || CLASSES[p.classId]?.name].filter(Boolean).join(' · '));
    });
    for (const [label,key] of [['Уровень','level'],['Опыт','xp'],['Оболы','gold']]) {
      line(label, ...players.map(p => num(p?.[key])));
    }
    if (players.some(p => p?.matriarchSlain)) line('Глава I', ...players.map(p => !p ? '—' : p.matriarchSlain ? 'Пройдена' : 'В пути'));
  } else {
    line('Занято', ...sides.map(x => x?.items ? num(x.items.filter(Boolean).length) : 'Нет записи'));
    line('Предметы', ...sides.map(x => x?.items ? num(x.items.reduce((n,i) => n + (i ? Number(i.qty ?? 1) : 0), 0)) : '—'));
  }
  const stamps = [time, row?.updatedAt];
  const cells = line('Запись', ...stamps.map(cloudFormatDate), 'save-date');
  const delta = Date.parse(stamps[0]) - Date.parse(stamps[1]);
  if (Number.isFinite(delta) && Math.abs(delta) >= 1000) add(cells[delta > 0 ? 0 : 1], 'small', 'Новее по времени');
  if (remote) {
    const fields = storage ? {items:'содержимое склада'} : {
      inventory:'рюкзак', equipment:'снаряжение', quests:'поручения', learnedSkills:'навыки',
      currentLocation:'локация', monsterKills:'убийства', cardAlbum:'карты', hp:'здоровье', mp:'мана',
      xp:'опыт', gold:'оболы', level:'уровень', matriarchSlain:'финал главы'
    };
    const [a,b] = storage ? sides : sides.map(x => x.player);
    const diff = Object.keys(fields).filter(k => !saveValueEqual(a?.[k], b?.[k])).map(k => fields[k]);
    if (!storage && !saveValueEqual(local.battle, remote.battle)) diff.push('бой');
    add(section, 'p', diff.length ? 'Различия — ' + diff.join(', ') : 'Есть различия в других данных сохранения.', 'save-diff');
  }
  return section;
}

function missingSaveChoice(entries, slots) {
  return [...entries.keys()].some(s => {
    const data = slots[s]?.data;
    return s === STORAGE_CLOUD_SLOT ? !validStorage(data?.items) :
      !data?.player || typeof data.player !== 'object' || Array.isArray(data.player);
  });
}

function askSaveChoice(entries, slots, times) {
  const dialog = document.getElementById('save-choice');
  if (dialog.open) return Promise.resolve(null);
  const list = dialog.querySelector('.save-list');
  list.replaceChildren(...Array.from(entries, ([slot, data]) => saveChoiceSection(slot, data, slots[slot], times.get(slot))));
  const incomplete = missingSaveChoice(entries, slots);
  dialog.querySelector('[value="cloud"]').disabled = incomplete;
  dialog.querySelector('.save-note').textContent = incomplete
    ? 'В облаке есть не все записи. Можно оставить данные устройства или отложить выбор.'
    : (entries.size > 1 ? 'Выбор действует на все записи ниже. ' : '') +
      'Выбранная версия заменит другую. Перед заменой игра сохранит резервную копию на устройстве.';
  dialog.returnValue = '';
  return new Promise(resolve => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue || null), {once:true});
    dialog.showModal();
    list.scrollTop = 0;
  });
}

// Проверяем заново после диалога. За это время другая вкладка могла сохранить игру.
async function checkedSaveChoice(uid, entries, slots, times, queue) {
  const snapshot = () => [...entries.keys()].map(s =>
    localStorage.getItem(s === STORAGE_CLOUD_SLOT ? storageKey() : SLOT_KEY_PREFIX + s));
  const before = snapshot();
  const choice = await askSaveChoice(entries, slots, times);
  if (!['local','cloud'].includes(choice) || cloudUser?.id !== uid) return null;
  if (choice === 'cloud' && missingSaveChoice(entries, slots)) return null;
  const fresh = await cloudFetchAllSlots();
  if (cloudUser?.id !== uid) return null;
  if (!fresh.ok || !saveValueEqual(queue, readSaveQueue(uid)) || !saveValueEqual(before, snapshot()) ||
      [...entries.keys()].some(s => !saveValueEqual(slots[s], fresh.slots[s]))) {
    showToast('⚠', 'Не удалось подтвердить версии. Откройте сравнение ещё раз.');
    if (fresh.ok) cloudSlotsCache = fresh.slots;
    return null;
  }
  return choice;
}
