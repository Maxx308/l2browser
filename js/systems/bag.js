// ========================================================
//  СИСТЕМЫ: ЗАПЛЕЧНИК РАСТЁТ (v0.35.1)
//  Поручения сумки — js/data/bag-quests.js (BAG_QUESTS, лежат и в QUESTS — для журнала).
//  state.player.bag = { level, v: 2 } — level = сколько поручений выполнено (+1 ячейка за каждое).
//  Нажатие на сумку в снаряжении — разговор (DIALOGUES.bagtalk), красная точка — он чего-то хочет.
//  «Убей» считается здесь (bagOnKill, из onMonsterDeath), «принеси» — как у жителей (сумка + склад).
// ========================================================

function bagLevel() {
  const b = state.player && state.player.bag;
  return (b && b.level) || 0;
}
// Сколько ячеек дал Заплечник.
function bagSlotBonus() { return bagLevel(); }

// Картинка и описание по уровню (BAG_LOOKS).
function bagLook() {
  const lvl = bagLevel();
  let look = BAG_LOOKS[0];
  BAG_LOOKS.forEach(l => { if (lvl >= l.from) look = l; });
  return look;
}
function bagLookImg() { return bagLook().img; }

// Номер текущего поручения (первое не выполненное); BAG_QUESTS.length — всё сделано.
function bagQuestIndex() {
  const i = BAG_QUESTS.findIndex(b => !isQuestDone(b.id));
  return i < 0 ? BAG_QUESTS.length : i;
}

function bagCanOfferQuest(q) {
  return state.player.level >= q.minLevel && (!q.available || q.available());
}

// Что сейчас с поручением: none (ещё не знакомы) / wait (рано) / offer / active / ready / alldone.
function bagQuestState() {
  if (typeof bagMet !== 'function' || !bagMet()) return { status: 'none' };
  const i = bagQuestIndex();
  if (i >= BAG_QUESTS.length) return { status: 'alldone' };
  const q = BAG_QUESTS[i];
  const pr = getQuestProgress(q.id);
  if (!pr) return { q, status: bagCanOfferQuest(q) ? 'offer' : 'wait' };
  if (q.scenes) return { q, status: pr.stage === 'ready' ? 'ready' : 'active' };
  if (q.kill) return { q, status: pr.stage === 'ready' ? 'ready' : 'active' };
  return { q, status: questNeedsReady(q.id) ? 'ready' : 'active' };
}
function bagHasNews() {
  const s = bagQuestState().status;
  return s === 'offer' || s === 'ready';
}

function bagKillTargets(kill) {
  const targets = kill.targets || [];
  if (!kill.elite) return targets;
  return [{ label: 'Древние или Кровавые', n: kill.elite, variants: ['ancient', 'bloody'] }, ...targets];
}

function bagKillTargetCount(target, progress) {
  const value = target.id ? progress?.killTargets?.[target.id] : progress?.eliteKills;
  return Math.max(0, Math.min(Number(value) || 0, target.n));
}

function bagKillProgress(kill, progress) {
  return {
    count: Math.min(progress?.n || 0, kill.n),
    total: kill.n,
    targets: bagKillTargets(kill).map(target => ({ ...target, count: bagKillTargetCount(target, progress) })),
  };
}

// При загрузке старого сейва проверяем новые пороги без сброса счётчиков
// и без автоматической сдачи (награду герой получает в обычном диалоге).
function bagSyncSavedKillQuests(player) {
  for (const q of BAG_QUESTS) {
    const pr = player.quests?.[q.id];
    if (!pr || pr.stage === 'done' || pr.stage === 'ready') continue;
    const scene = q.scenes?.find(s => s.id === pr.stage);
    const kill = scene?.kill || (pr.stage === 'work' ? q.kill : null);
    if (!kill || !bagKillComplete(kill, pr)) continue;
    if (scene) {
      pr.stage = q.scenes[q.scenes.indexOf(scene) + 1]?.id || 'ready';
      delete pr.n; // как при обычном переходе на следующий сюжетный шаг
    } else pr.stage = 'ready';
  }
}

function bagKillComplete(kill, progress) {
  const tally = bagKillProgress(kill, progress);
  return tally.count >= tally.total && tally.targets.every(target => target.count >= target.n);
}

function bagKillTargetText(target) {
  return target.label + ': ' + target.count + ' из ' + target.n;
}

function bagKillText(id) {
  const q = QUESTS[id];
  const progress = bagKillProgress(q.kill, getQuestProgress(id));
  const text = q.kill.what + ': ' + progress.count + ' из ' + progress.total;
  return [text, ...progress.targets.map(bagKillTargetText)].join(' · ');
}

// Подходит ли убитый под «убей».
function bagKillFits(k, m) {
  if (k.loc && getMonsterLocation(m.id) !== k.loc) return false;
  if (k.monster && m.id !== k.monster) return false;
  if (k.variant && (m.variantId || 'normal') !== k.variant) return false;
  if (k.night) {
    const tpl = MONSTERS.find(x => x.id === m.id);
    if (!tpl || !tpl.night || typeof worldTime !== 'function' || worldTime(true).phase.id !== 'night') return false;
  }
  return true;
}

// Из onMonsterDeath (battle-rewards.js).
function bagOnKill(m) {
  if (m.fled || m.summoned) return;
  const { status, q } = bagQuestState();
  if (status !== 'active') return;
  const pr = getQuestProgress(q.id);
  const scene = q.scenes?.find(s => s.id === pr?.stage);
  const kill = scene?.kill || (pr?.stage === 'work' ? q.kill : null);
  if (!kill || !bagKillFits(kill, m)) return;
  pr.n = Math.max(Number(pr.n) || 0, Math.min(kill.n, (Number(pr.n) || 0) + 1));
  for (const target of bagKillTargets(kill)) {
    if (target.monsters && !target.monsters.includes(m.id)) continue;
    if (target.variants && !target.variants.includes(m.variantId || 'normal')) continue;
    const count = Math.min(target.n, bagKillTargetCount(target, pr) + 1);
    // В раннем задании общий счёт сильных врагов уже лежит в eliteKills.
    if (target.id) (pr.killTargets ||= {})[target.id] = Math.max(Number(pr.killTargets[target.id]) || 0, count);
    else pr.eliteKills = Math.max(Number(pr.eliteKills) || 0, count);
  }
  if (bagKillComplete(kill, pr)) {
    if (scene) bagAdvanceScene(q, scene);
    else setQuestStage(q.id, 'ready');
    showToast('🎒', scene ? 'Заплечник: «Пора показать застёжку»' : 'Заплечник: «Готово. Поговорим?»');
    updateBagDot();
  } else if (typeof isChronicleOpen === 'function' && isChronicleOpen()) {
    renderChronicle();
  }
}

// Красная точка на сумке в снаряжении.
function updateBagDot() {
  const slot = document.querySelector('.equip-slot[data-slot="bag"]');
  if (slot) slot.classList.toggle('has-news', bagHasNews());
  if (typeof renderBagChapterAction === 'function') renderBagChapterAction();
}

// Взяться за поручение.
function bagStartQuest(q) {
  if (!q || isQuestStarted(q.id)) return;
  startQuest(q.id);
  const pr = getQuestProgress(q.id);
  if (q.kill) pr.n = 0;
  updateBagDot();
  saveCurrentSlot();
}

// Сдать поручение: забрать «принеси», +1 уровень и ячейка, новый вид на 10/20/30.
let __bagDone = null;   // последнее сданное — для текста ответа
function bagFinishQuest(q) {
  const st = bagQuestState();
  if (st.status !== 'ready' || st.q !== q) return;
  if (q.turnInInside && state.player.currentLocation !== BAG_INTERIOR) return;
  const lookBefore = bagLook();
  const level = BAG_QUESTS.filter(b => b === q || isQuestDone(b.id)).length;
  if (q.needs && !takeQuestNeeds(q.id, 'done', level)) return;
  const p = state.player;
  p.bag.level = level;
  completeQuest(q.id);
  if (q.id === 'bag8' && typeof bumpChronicleCounter === 'function') bumpChronicleCounter('trust', 1);
  __bagDone = q;

  const lvl = p.bag.level;
  logCombat(`🎒 Заплечник подрос: уровень ${lvl}. Ячеек в сумке: ${invMaxSlots()} (+1).`, 'log-entry levelup');
  showToast('🎒', `Заплечник: уровень ${lvl} · +1 ячейка`);
  if (typeof annalsFirst === 'function') annalsFirst('bag.grew');
  if (typeof unlockLore === 'function') unlockLore('bag.grow');
  if (bagLook() !== lookBefore) {
    showToast('🎒', 'Заплечник выглядит иначе');
    if (typeof annalsFirst === 'function') annalsFirst('bag.look.' + bagLook().from);
    if (typeof unlockLore === 'function') unlockLore('bag.look' + bagLook().from);
  }

  if (typeof renderInventory === 'function') renderInventory();
  if (typeof updateInventoryFooter === 'function') updateInventoryFooter();
  if (typeof renderEquipSlots === 'function') renderEquipSlots();
  updateBagDot();
  if (q.turnInInside) renderBagInterior();
  saveCurrentSlot();
}

// «Не отдам» (камешек): доверие −1 один раз, поручение остаётся.
function bagRefuse(q) {
  const pr = getQuestProgress(q.id);
  if (!pr || pr.refused) return;
  pr.refused = true;
  if (typeof bumpChronicleCounter === 'function') bumpChronicleCounter('trust', -1);
  saveCurrentSlot();
}

// ---- Разговор с Заплечником (нажатие на сумку) ----
function bagTalkHead() {
  return `*Уровень ${bagLevel()} · ячеек в сумке: ${invMaxSlots()}*\n\n`;
}
function bagTalkProgress(q) {
  if (q.scenes) return bagSceneProgress(q, q.scenes.find(s => s.id === questStage(q.id)));
  if (q.kill) return bagKillText(q.id);
  return q.needs.map((n, j) => questNeedText(q.id, j)).join('\n');
}

DIALOGUES.bagtalk = {
  start: 'hello',
  nodes: {
    hello: {
      text: () => {
        const st = bagQuestState(), q = st.q;
        if (st.status === 'offer')  return bagTalkHead() + q.ask;
        if (st.status === 'active') return bagTalkHead() + q.nag + '\n\n*' + bagTalkProgress(q) + '*';
        if (st.status === 'ready' && q.turnInInside && state.player.currentLocation !== BAG_INTERIOR) {
          return bagTalkHead() + 'Дело сделано. Давай поговорим внутри. Открою проход в Ильграде.';
        }
        if (st.status === 'ready')  return bagTalkHead() + (q.scenes || q.kill ? 'Ну? Я же чувствую — дело сделано.' : 'Ну? Я же чувствую — всё при тебе.');
        if (st.status === 'wait')   return bagTalkHead() + BAG_WAIT;
        if (st.status === 'alldone') return bagTalkHead() + BAG_ALL_DONE;
        return bagTalkHead() + BAG_IDLE[Math.floor(Math.random() * BAG_IDLE.length)];
      },
      options: () => {
        const st = bagQuestState(), q = st.q;
        if (st.status === 'offer') return [
          { text: 'Ладно', next: 'yes' },
          { text: 'Потом', action: 'close' },
        ];
        if (st.status === 'ready') {
          if (q.turnInInside && state.player.currentLocation !== BAG_INTERIOR) {
            return [
              ...(bagCanEnter() ? [{ text: 'Войти к Заплечнику', onSelect: openBagThreshold }] : []),
              { text: 'Потом', action: 'close' },
            ];
          }
          const opts = [{ text: q.give, next: 'done' }];
          if (q.refuse && !getQuestProgress(q.id).refused) opts.push({ text: q.refuse, next: 'refuse' });
          return opts.concat([{ text: 'Потом', action: 'close' }]);
        }
        const sceneOption = typeof bagChapterDialogueOption === 'function' ? bagChapterDialogueOption(q) : null;
        return sceneOption ? [sceneOption, { text: 'Потом', action: 'close' }] : [{ text: 'Ладно', action: 'close' }];
      },
    },
    yes: {
      onEnter: () => { const st = bagQuestState(); if (st.status === 'offer') bagStartQuest(st.q); },
      text: () => { const q = BAG_QUESTS[bagQuestIndex()]; return q ? q.yes : ''; },
      options: [{ text: 'Договорились', action: 'close' }],
    },
    done: {
      onEnter: () => { const st = bagQuestState(); if (st.status === 'ready') bagFinishQuest(st.q); },
      text: () => (__bagDone ? __bagDone.thanks : '') + `\n\n*Заплечник подрос: уровень ${bagLevel()} · ячеек в сумке: ${invMaxSlots()}.*`,
      options: [{ text: 'Носи на здоровье', action: 'close' }],
    },
    refuse: {
      onEnter: () => { const st = bagQuestState(); if (st.q && st.q.refuse) bagRefuse(st.q); },
      text: () => { const q = BAG_QUESTS[bagQuestIndex()]; return (q && q.refuseReply) || ''; },
      options: [{ text: 'Потом поговорим', action: 'close' }],
    },
  },
};

function openBagTalk() {
  if (typeof __activeDialogue !== 'undefined' && __activeDialogue) return;
  if (typeof hideTooltip === 'function') hideTooltip();
  openDialogue('bagtalk', 'hello');
}

const BAG_INTERIOR = 'bag-interior';
let bagChapterReply = '';

function bagIlgradReached() {
  const p = state.player;
  return !!(p?.ilgradOpen && p.underwoodFallen);
}

function registerBagIlgradChapter(quests) {
  LOCATION_NAMES[BAG_INTERIOR] = 'Внутри Заплечника';
  quests.forEach(q => {
    q.available = bagIlgradReached;
    BAG_QUESTS.push(q);
    registerBagQuest(q);
    (q.scenes || []).filter(s => s.npc).forEach(s => {
      OWNER_CHATS[s.npc].topics.push({
        id: q.id + '_' + s.id,
        afterFall: true,
        q: s.button,
        a: s.reply,
        when: () => state.player.currentLocation === 'ilgrad' && questStage(q.id) === s.id,
        act: () => bagAdvanceScene(q, s),
      });
    });
  });
}

function bagActiveScene() {
  const { status, q } = bagQuestState();
  if (status !== 'active' || !q.scenes) return {};
  return { q, scene: q.scenes.find(s => s.id === questStage(q.id)) };
}

function bagSceneProgress(q, scene) {
  if (!scene) return '';
  if (!scene.kill || scene.id !== questStage(q.id)) return scene.text;
  const progress = bagKillProgress(scene.kill, getQuestProgress(q.id));
  return scene.text + ' · ' + progress.count + ' из ' + progress.total;
}

function bagAdvanceScene(q, scene) {
  const progress = getQuestProgress(q.id);
  if (progress?.stage !== scene.id) return;
  const index = q.scenes.indexOf(scene);
  delete progress.n;
  setQuestStage(q.id, q.scenes[index + 1]?.id || 'ready');
}

function bagChapterOnVictory(monsters) {
  const { q, scene } = bagActiveScene();
  if (!scene || state.player.currentLocation !== 'outskirts') return;
  if (scene.fight) {
    const marked = monsters.find(m => m.bagQuestEncounter === q.id + ':' + scene.id);
    if (!marked || marked.hp > 0 || marked.fled) return;
  } else return;
  bagAdvanceScene(q, scene);
  if (scene.find) {
    logLoot('🎒 Найдено: ' + scene.find, 'log-loot');
    showToast('🎒', 'Найдено: ' + scene.find);
  } else showToast('🎒', 'Поручение Заплечника обновлено');
}

function bagCanAct() {
  return !state.travel.active && !state.battle.active;
}

function bagOpenChapterScene() {
  const { q, scene } = bagActiveScene();
  if (!scene || __activeDialogue || !bagCanAct() || state.player.currentLocation !== scene.place) return;
  if (scene.fight) {
    const template = OUTSKIRTS_MONSTERS.find(m => m.id === scene.fight);
    if (!template || !state.player.classId) return;
    cancelWaitingForResume('поручение Заплечника');
    state.battle.repeatBattle = false;
    startBattle(template, 'normal');
    const first = state.battle.monsters[0];
    if (first) {
      first.bagQuestEncounter = q.id + ':' + scene.id;
      if (scene.foeName) {
        first.name = scene.foeName;
        const label = document.getElementById('monster-fighter-name');
        if (label) label.textContent = first.name;
        packUpdateTitle();
      }
    }
  } else if (scene.choices) openDialogue(scene.speaker || 'bagtalk', scene.node || 'chapterScene');
}

function bagChooseChapterAction(choice) {
  const { q, scene } = bagActiveScene();
  if (!scene?.choices.includes(choice) || !bagCanAct() || state.player.currentLocation !== scene.place) return;
  if (!choice.retry) {
    if (choice.value) getQuestProgress(q.id).choice = choice.value;
    bagAdvanceScene(q, scene);
  }
  bagChapterReply = choice.reply;
  openDialogue(scene.speaker || 'bagtalk', scene.node ? scene.node + 'Reply' : 'chapterReply');
}

const bagChapterSceneNode = {
  text: () => bagActiveScene().scene?.prompt || '',
  options: () => (bagActiveScene().scene?.choices || []).map(choice => ({
    text: choice.button,
    onSelect: () => bagChooseChapterAction(choice),
  })).concat({ text: 'Потом', action: 'close' }),
};
const bagChapterReplyNode = {
  text: () => bagChapterReply,
  options: [{ text: 'Дальше', action: 'close' }],
};
DIALOGUES.bagtalk.nodes.chapterScene = bagChapterSceneNode;
DIALOGUES.bagtalk.nodes.chapterReply = bagChapterReplyNode;

function bagChapterDialogueOption(q) {
  if (!q?.threshold || questStage(q.id) !== q.scenes[0].id) return null;
  if (state.player.currentLocation === BAG_INTERIOR) {
    return { text: 'Осмотреться', onSelect: () => { bagFinishThreshold(); switchTab('hunt'); } };
  }
  if (!bagCanEnter()) return null;
  return { text: 'Открыть проход', onSelect: openBagThreshold };
}

function bagCanEnter() {
  const p = state.player;
  if (!BAG_QUESTS.some(q => q.threshold) || !bagIlgradReached() || p.level < 30 || !bagCanAct()) return false;
  return p.currentLocation === 'ilgrad' || (p.bag?.interiorVisited && p.currentLocation === 'outskirts');
}

function openBagThreshold() {
  if (!bagCanEnter() || __activeDialogue) return;
  if (state.player.bag?.interiorVisited) enterBagInterior();
  else openDialogue('bagtalk', 'threshold');
}

DIALOGUES.bagtalk.nodes.threshold = {
  text: '*Ремни на плече ослабевают.*\n\nХочешь посмотреть, что там дальше? Я, кажется, могу открыть шире.\n\n*Рядом с тобой открывается проход в полный рост. За порогом виден каменный пол.*',
  options: [
    { text: 'Войти', onSelect: enterBagInterior },
    { text: 'Потом', action: 'close' },
  ],
};

function bagFinishThreshold() {
  const { q, scene } = bagActiveScene();
  if (!q?.threshold || !scene || state.player.currentLocation !== BAG_INTERIOR) return;
  getQuestProgress(q.id).stage = 'ready';
  bagFinishQuest(q);
}

function enterBagInterior() {
  if (!bagCanEnter()) return;
  const p = state.player;
  if (document.getElementById('battle-window')?.classList.contains('active')) closeBattle();
  cancelWaitingForResume('вход к Заплечнику');
  state.battle.repeatBattle = false;
  state.battle.lastTarget = null;
  p.bag ||= makeFreshBag();
  p.bag.interiorExit = p.currentLocation;
  p.bag.interiorVisited = true;
  p.currentLocation = BAG_INTERIOR;
  if (!bagMet()) {
    learnChronicleFact('bag_name');
    unlockBagLore(null);
  }
  bagFinishThreshold();
  updateTopStatus();
  updateMapUI();
  switchTab('hunt');
  saveCurrentSlot();
}

function leaveBagInterior() {
  const p = state.player;
  if (p.currentLocation !== BAG_INTERIOR) return;
  p.currentLocation = p.bag?.interiorExit === 'outskirts' ? 'outskirts' : 'ilgrad';
  updateTopStatus();
  updateMapUI();
  switchTab('hunt');
  saveCurrentSlot();
}

function renderBagInterior() {
  const panel = document.getElementById('panel-hunt');
  if (!panel) return false;
  let room = document.getElementById('bag-interior-view');
  const inside = state.player.currentLocation === BAG_INTERIOR;
  if (!inside) {
    if (room) room.hidden = true;
    return false;
  }
  if (!room) {
    room = document.createElement('section');
    room.id = 'bag-interior-view';
    room.className = 'bag-interior-view';
    room.innerHTML = '<header class="city-header"><h2 class="city-title">Внутри Заплечника</h2></header>'
      + '<p>Под ногами камень. За пустым залом виднеется ещё один проём. Позади открыт проход наружу.</p>'
      + '<details><summary>Подойти к дальнему проёму</summary>'
      + '<p>За проёмом открывается широкий двор. Здесь хватило бы места и на дом, и на склад. Дальше за двором свет теряется.</p></details>'
      + '<button type="button" class="map-travel-btn" id="bag-interior-turn-in" onclick="openBagTalk()" hidden>Поговорить с Заплечником</button>'
      + '<button type="button" class="map-travel-btn" onclick="leaveBagInterior()">Выйти</button>';
    panel.prepend(room);
  }
  if (room.hidden) room.querySelector('details').open = false;
  room.hidden = false;
  const {status, q} = bagQuestState();
  room.querySelector('#bag-interior-turn-in').hidden = status !== 'ready' || !q?.turnInInside;
  return true;
}

function renderBagChapterAction() {
  const panel = document.getElementById('panel-hunt');
  if (!panel) return;
  const { scene } = bagActiveScene();
  const loc = state.player.currentLocation;
  const fieldAction = scene?.place === loc && (scene.fight || scene.choices);
  const threshold = state.player.bag?.interiorVisited && bagCanEnter();
  let actions = document.getElementById('bag-chapter-actions');
  if (!actions && !fieldAction && !threshold) return;
  if (!actions) {
    actions = document.createElement('div');
    actions.id = 'bag-chapter-actions';
    actions.className = 'bag-chapter-actions';
    panel.prepend(actions);
  }
  actions.hidden = !fieldAction && !threshold;
  if (actions.hidden) {
    actions.replaceChildren();
    return;
  }
  const buttons = [];
  const addButton = (text, onClick) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'bag-chapter-button';
    button.textContent = text;
    button.onclick = onClick;
    buttons.push(button);
  };
  if (fieldAction) addButton(scene.button, bagOpenChapterScene);
  if (threshold) addButton('Войти к Заплечнику', openBagThreshold);
  if (actions.textContent !== buttons.map(button => button.textContent).join('')) actions.replaceChildren(...buttons);
}
