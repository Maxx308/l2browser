// Подсказка читает текущий шаг из журнала. Прогресс хранится только в поручении.
const QUEST_GUIDE_NPCS = {
  firstSteps: 'elder', smithBeard: 'smith', traderBox: 'trader',
  hostessBorka: 'hostess', refinerGift: 'refiner', mentorStone: 'mentor',
  lielShard: 'guildmage', ilgradCount: 'commander', ilgradArmor: 'commander', ilgradScouts: 'commander',
};

function questGuideCanTrack(q) {
  if (q?.id === 'winter' && !winterSeasonOpen() && (getQuestProgress('winter')?.toys || 0) < 100) return false;
  return !!q && !questLost(q) && !isQuestDone(q.id) &&
    (isQuestStarted(q.id) || isQuestOffered(q.id) || (q.id === 'firstSteps' && isQuestAvailable(q.id)));
}

function trackedQuestForGuide() {
  const id = state.player.trackedQuest || 'firstSteps';
  const q = Object.hasOwn(QUESTS, id) ? QUESTS[id] : null;
  return questGuideCanTrack(q) ? q : null;
}

function trackQuestGuide(id) {
  if (!Object.hasOwn(QUESTS, id) || !questGuideCanTrack(QUESTS[id])) return;
  state.player.trackedQuest = id;
  updateQuestGuide();
  renderChronicle();
  document.querySelector('.quest-track[aria-pressed="true"]')?.focus({ preventScroll: true });
  saveCurrentSlotSoon();
}

function setQuestGuideEnabled(enabled) {
  state.player.questGuideEnabled = enabled;
  updateQuestGuide();
  saveCurrentSlotSoon();
}

function syncQuestGuideSetting() {
  const checkbox = document.getElementById('quest-guide-setting');
  if (checkbox) checkbox.checked = state.player.questGuideEnabled !== false;
}

function questGuideStage(q) {
  const progress = getQuestProgress(q.id);
  const city = q.place === 'Ильград' ? 'ilgrad' : 'town';
  const npc = QUEST_GUIDE_NPCS[q.id];
  const visit = (text, who = npc, loc = city) => ({text, npc: who, loc, count: 0, total: 1});
  const bag = text => ({text, bag: true, count: 0, total: 1});
  if (q.id === 'winter') {
    return {
      text: winterGoal(), count: progress?.toys || 0, total: 100,
      loc: isTownLoc(state.player.currentLocation) ? state.player.currentLocation : homeTown(),
      selector: '#winter-city',
    };
  }
  if (!progress) {
    if (q.bag) return bag('Поговорить с Заплечником');
    return visit(q.id === 'firstSteps' ? 'Поговорить со Старейшиной' : 'Взять поручение · ' + q.giver);
  }

  const stage = progress.stage;
  if (q.id === 'firstSteps' && (stage === 'need_potion' || stage === 'need_mixture')) {
    return visit(q.steps.find(step => step.stage === stage).text, 'trader');
  }
  if (q.id === 'mentorStone' && stage === 'to_liel') {
    return visit('Показать камень эльфийке в Гильдии магов', 'guildmage');
  }

  if (q.needs && stage === (q.needsStage || q.stages[0])) {
    const need = q.needs.find((_, i) => !questNeedMet(q.id, i));
    if (need) {
      const monsters = getMonstersByLocation(need.loc)
        .filter(m => m.drops.some(drop => drop.name === need.name)).map(m => m.id);
      return {text: 'Собрать · ' + need.name, detail: need.where, loc: need.loc, monsters,
        count: countMaterial(need.name), total: need.qty};
    }
    const delivery = q.steps.filter(step => step.stage === stage).at(-1)?.text;
    const text = typeof delivery === 'string' ? delivery : 'Отнести собранное · ' + q.giver;
    if (q.bag) return bag(text);
    return visit(text, q.id === 'ilgradArmor' ? 'garsha' : q.id === 'mentorStone' ? 'guildmage' : npc);
  }

  if (q.find?.stage === stage) {
    const { loc, monsters, count } = q.find;
    const step = q.steps.find(step => step.stage === stage);
    const text = typeof step?.text === 'string' ? step.text : 'Найти жетоны разведчиков';
    return {text, loc: loc || getMonsterLocation(monsters?.[0]), monsters,
      count: progress.found || 0, total: count || 1};
  }

  if (q.id === 'ilgradCount' && typeof ILGRAD_COUNT !== 'undefined') {
    const target = ILGRAD_COUNT.find(([id, , amount]) => ilgradCountGot(id) < amount);
    if (target) {
      const [id, label, total] = target;
      return {text: 'Убить · ' + label, loc: 'outskirts', monsters: [id], count: ilgradCountGot(id), total};
    }
  }

  if (q.bag) {
    const scene = q.scenes?.find(s => s.id === stage);
    const kill = scene?.kill || (stage === 'work' ? q.kill : null);
    if (kill) {
      const { what, loc, monster } = kill;
      const tally = bagKillProgress(kill, progress);
      const next = tally.targets.find(target => target.count < target.n && target.monsters);
      return {text: what, loc: loc || (monster ? getMonsterLocation(monster) : null),
        monsters: monster ? [monster] : next?.monsters || [], count: tally.count, total: tally.total,
        requirements: tally.targets};
    }
    if (scene) {
      if (q.threshold) return state.player.currentLocation === 'ilgrad'
        ? bag(scene.text) : {text: scene.text, loc: 'ilgrad', count: 0, total: 1};
      if (scene.npc) return visit(scene.text, scene.npc, 'ilgrad');
      return {text: scene.text, loc: scene.place || 'outskirts', scene: true, count: 0, total: 1};
    }
    if (q.turnInInside && stage === 'ready') {
      const here = state.player.currentLocation;
      if (here === BAG_INTERIOR) return {text: 'Поговорить с Заплечником внутри', loc: here,
        selector: '#bag-interior-turn-in', count: 0, total: 1};
      const entrance = here === 'outskirts' && state.player.bag?.interiorVisited ? here : 'ilgrad';
      return {text: 'Войти к Заплечнику и сдать поручение', loc: entrance, scene: true, count: 0, total: 1};
    }
    return bag('Поговорить с Заплечником');
  }

  const step = q.steps.find(s => s.stage === stage && typeof s.text === 'string');
  return visit(step?.text || 'Доложить · ' + q.giver);
}

// Подсвечиваем первый доступный переход, если к цели нельзя пройти напрямую.
function questGuideNextLocation(from, destination) {
  const links = Object.keys(TRAVEL_TIMES).map(key => key.split('->'));
  const visited = new Set([from]);
  const queue = [{loc: from, first: null}];
  for (const {loc, first} of queue) {
    for (const [start, end] of links) {
      if (start !== loc || visited.has(end) || travelTime(loc, end) === undefined) continue;
      const next = first || end;
      if (end === destination) return next;
      visited.add(end);
      queue.push({loc: end, first: next});
    }
  }
  return destination;
}

function questGuideDestination(step) {
  const here = state.player.currentLocation;
  if (step.bag) return {tab: 'inventory', selector: '.equip-slot[data-slot="bag"]', label: 'Снаряжение · Заплечник'};
  const label = LOCATION_NAMES[step.loc] || '';
  if (step.loc && step.loc !== here) {
    const next = questGuideNextLocation(here, step.loc);
    return {tab: 'map', selector: '.map-card[data-loc="' + next + '"]',
      label: next === step.loc ? label : label + ' · через ' + LOCATION_NAMES[next]};
  }
  if (step.npc) {
    const name = NPCS[step.npc]?.name || '';
    return {tab: 'hunt', selector: '#city-grid-' + here + ' [data-guide-npc="' + step.npc + '"]',
      label: [label, name].filter(Boolean).join(' · ')};
  }
  if (step.selector) return {tab: 'hunt', selector: step.selector, label};
  if (step.scene) {
    return {tab: 'hunt', selector: '#bag-chapter-actions button', label};
  }
  const mobs = (step.monsters || []).flatMap(id =>
    ['.monster-card[data-id="' + id + '"]', '#monsters-grid [data-id="' + id + '"]']);
  return {tab: 'hunt', selector: mobs.length ? mobs.join(',') : '#monsters-grid', label: label || 'Охота'};
}

function updateQuestGuide() {
  const panel = document.getElementById('quest-guide');
  if (!panel) return;
  const p = state.player;
  const q = p.classId && state.activeSlotIndex != null && p.questGuideEnabled !== false &&
    !document.querySelector('.screen-overlay.active') ? trackedQuestForGuide() : null;
  panel.hidden = !q;
  let targets = [];
  if (q) {
    const step = questGuideStage(q);
    const destination = questGuideDestination(step);
    const count = Math.max(0, Math.min(step.total, step.count));
    setText(document.getElementById('quest-guide-name'), q.name);
    setText(document.getElementById('quest-guide-goal'), heroText(step.text));
    setText(document.getElementById('quest-guide-count'), count + '/' + step.total);
    const place = document.getElementById('quest-guide-place');
    const requirements = step.requirements || [];
    const detail = requirements.length === 1 ? bagKillTargetText(requirements[0]) : step.detail;
    setText(place, [destination.label, detail].filter(Boolean).join(' · '));
    renderQuestGuideRequirements(requirements);
    document.getElementById('quest-guide-progress').value = count / step.total;
    targets = [...document.querySelectorAll(destination.selector)];
  }
  for (const el of document.querySelectorAll('.quest-guide-target')) {
    if (!targets.includes(el)) el.classList.remove('quest-guide-target');
  }
  for (const el of targets) el.classList.add('quest-guide-target');
}

function renderQuestGuideRequirements(requirements) {
  const details = document.getElementById('quest-guide-requirements');
  details.hidden = requirements.length < 2;
  if (details.hidden) {
    details.open = false;
    return;
  }
  const remaining = requirements.filter(target => target.count < target.n);
  const completed = requirements.length - remaining.length;
  const first = remaining[0];
  setText(details.querySelector('summary'), first
    ? bagKillTargetText(first) + ' · цели ' + completed + '/' + requirements.length
    : 'Дополнительные цели выполнены · ' + completed + '/' + requirements.length);
  const list = details.querySelector('ul');
  const signature = requirements.map(bagKillTargetText).join('\n');
  if (list.dataset.progress === signature) return;
  list.dataset.progress = signature;
  list.replaceChildren(...requirements.map(target => {
    const row = document.createElement('li');
    row.textContent = bagKillTargetText(target);
    return row;
  }));
}

function openQuestGuideJournal() {
  switchTab('chronicle');
  switchChronicleSection('quests');
  const current = document.querySelector('.quest-track[aria-pressed="true"]');
  if (current) {
    const group = current.closest('details');
    if (group) group.open = true;
    current.scrollIntoView({ block: 'center' });
    current.focus({ preventScroll: true });
  }
}

function goToQuestGuideTarget() {
  const q = trackedQuestForGuide();
  if (!q) return;
  const destination = questGuideDestination(questGuideStage(q));
  if (!document.querySelector('.tab.active[data-tab="' + destination.tab + '"]')) switchTab(destination.tab);
  updateQuestGuide();
  const target = [...document.querySelectorAll(destination.selector)].find(el => el.getClientRects().length);
  target?.scrollIntoView({ block: 'center', inline: 'nearest' });
}

// Нужны также изменения запасов на складе и счётчики боёв, у которых стадия не меняется.
setInterval(() => { if (!document.hidden) updateQuestGuide(); }, 650);
document.addEventListener('visibilitychange', () => { if (!document.hidden) updateQuestGuide(); });
