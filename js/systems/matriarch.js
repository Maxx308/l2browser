// Финал первой главы. Участники не входят в справочник охоты и не дают обычной добычи.
const MAT_PARTS = {
  queen: ['Матка', 120000, 185, 560, 380, 0],
  blood: ['Левое сердце', 1700, 0, 75, 65, 3],
  shell: ['Правое сердце', 1900, 0, 95, 75, 4],
  nest: ['Выводковая железа', 1400, 0, 60, 55, 5],
  larva: ['Личинка', 720, 105, 50, 45, 7],
  elite: ['Гвардеец Матки', 1550, 155, 110, 85, 7],
  parasite: ['Древний Паразит', 44000, 205, 540, 320, 6],
};
const MAT_RESISTANCE_CAP = 60;
const MAT_RESISTANCE_STEP = 5;
const MAT_DAMAGE_NAMES = {
  ...Object.fromEntries(Object.values(WEAPON_SKILLS).map(item => [item.id, item.name])),
  ...Object.fromEntries(Object.values(ELEMENTS).map(item => [item.id, item.name])),
  bleed: 'Кровотечение', poison: 'Яд', magic: 'Обычная магия',
  physical: 'Физический урон', allies: 'Удары союзников',
};

function matNormalizeProgress(player) {
  const saved = player.matriarchProgress;
  const count = value => Number.isSafeInteger(value) && value > 0 ? value : 0;
  const wins = Math.max(count(saved?.wins), player.matriarchSlain ? 1 : 0);
  const bonuses = {}, resistances = {};
  for (const stat of Object.keys(HUNT_REWARD_STATS)) {
    const value = count(saved?.bonuses?.[stat]);
    if (value) bonuses[stat] = Math.min(value, wins);
  }
  for (const kind of Object.keys(MAT_DAMAGE_NAMES)) {
    const value = count(saved?.resistances?.[kind]);
    if (value) resistances[kind] = Math.min(value, MAT_RESISTANCE_CAP);
  }
  return { wins, bonuses, resistances };
}

function matTemplate(part) {
  const [name,baseHp,baseAtk,pDef,mDef,pic] = MAT_PARTS[part];
  const boss = part === 'queen' || part === 'parasite';
  const wins = boss ? state.player?.matriarchProgress?.wins || 0 : 0;
  const hp = Math.round(baseHp * 1.15 ** wins);
  const atk = Math.round(baseAtk * 1.02 ** wins);
  return { ...BELLY_COMMON_STATS, id:'mat_'+part, name,hp,atk,pDef,mDef,level:40,
    attackType:part === 'parasite' ? 'hybrid' : 'physical', tags:['flesh','cave'],
    art:'img/matriarch/'+pic+'.webp', goldChance:0 };
}
function matSpawn(part) {
  const b = state.battle, t = matTemplate(part);
  const m = buildMonsterInstance(t,'normal');
  Object.assign(m,{part,templateId:t.id,atb:0,index:b.monsters.length,summoned:true});
  if (part === 'elite') m.art = BELLY_MONSTERS.find(t=>t.id==='deathKnight').art;
  b.monsters.push(m);
  return m;
}
function matFind(part) {
  return state.battle.monsters.find(m=>m.part===part && m.hp>0);
}
function matMessage(text) {
  logCombat('◆ '+text,'log-entry separator');
}
function matDialog(title,text,label,action,pic=0) {
  const d = document.getElementById('mat-dialog');
  d.querySelector('#mat-progress').hidden = true;
  d.querySelector('img').src = 'img/matriarch/'+pic+'.webp';
  d.querySelector('h2').textContent = title;
  d.querySelector('p').textContent = text;
  const btn = d.querySelector('button');
  btn.textContent = label;
  btn.onclick = () => { d.close(); if (action) action(); };
  d.querySelectorAll('button')[1].hidden = !action;
  if (!d.open) d.showModal();
}
function matOffer() {
  const progress = state.player.matriarchProgress;
  const queen = matTemplate('queen'), parasite = matTemplate('parasite');
  const resists = Object.entries(progress.resistances)
    .sort((a,b) => b[1] - a[1])
    .map(([kind, pct]) => '<span>' + MAT_DAMAGE_NAMES[kind] + ' · ' + pct + '%</span>');
  const bonuses = Object.entries(progress.bonuses)
    .map(([stat, value]) => HUNT_REWARD_STATS[stat] + ' +' + value);
  matDialog('Прародительница Бездны',
    'Под Ильградом роют последний ход. Останови Матку, пока он не вышел под дома.\n\nЛевое сердце лечит её, правое укрепляет панцирь. Железа рождает личинок. В ручном бою нажми на орган, чтобы выбрать цель. При угрозе «Схлопывания» выбери «Защиту».\n\nПанцирь Матки пропускает до 15% её здоровья за ход героя. Смена фазы останавливает удар. Матка и Древний Паразит вдвое снижают дополнительный урон критов.\n\nРекомендуется Т5. При поражении опыт сохраняется, потраченные зелья не возвращаются.',
    'Войти в логово',matStart);
  const panel = document.getElementById('mat-progress');
  panel.innerHTML = '<strong>Побед над Маткой: ' + progress.wins + '</strong>' +
    '<div class="mat-boss-stats">Матка · ' + queen.hp.toLocaleString('ru-RU') + ' HP · атака ' + queen.atk +
    '<br>Древний Паразит · ' + parasite.hp.toLocaleString('ru-RU') + ' HP · атака ' + parasite.atk + '</div>' +
    '<strong>Сопротивления Матки</strong><div class="mat-resists">' + (resists.join('') || 'Пока нет') + '</div>' +
    (bonuses.length ? '<div class="mat-bonuses">Награды героя · ' + bonuses.join(' · ') + '</div>' : '') +
    '<div class="mat-bonuses">Победи обоих противников, чтобы навсегда получить +1 к случайной характеристике. Матка получит +5 п. п. сопротивления к виду урона, который снял ей больше всего HP. Предел — 60%.</div>';
  panel.hidden = false;
  document.getElementById('mat-dialog').scrollTop = 0;
}
function matStart() {
  const b=state.battle, p=state.player;
  if (p.currentLocation!=='belly' || !p.classId || p.expedition || state.travel.active || b.active || p.hp<=0 || b.breakthrough) return;
  b.waitingForResume=false;
  b.waitingTemplate=null;
  b.repeatBattle=false;
  b.matka={phase:1,turn:0,hero:0,skills:{},damage:{},hunger:0,warning:null,rupture:0};
  startBattle(matTemplate('queen'),'normal');
  b.lastTarget=null;
  b.packTemplate=null;
  b.monsters[0].part='queen';
  b.matka.queenAttack = b.monsters[0].atk;
  b.monsters[0].summoned=true;
  for (const part of ['blood','shell','nest']) matSpawn(part);
  document.getElementById('battle-window').classList.add('mat-battle');
  window.gameSfx?.('mat_roar');
  matMessage('Матка просыпается. Сначала выбери, какой орган уничтожить.');
  matUpdate();
  updateBattleUI();
  gameAudio.sync();
}
function matClear() {
  state.battle.matka=null;
  document.getElementById('mat-silence')?.remove();
  document.getElementById('battle-window').classList.remove('mat-battle');
  document.getElementById('mat-status').textContent='';
}
function matVictoryReward(player, damage) {
  const progress = player.matriarchProgress;
  const stats = Object.keys(HUNT_REWARD_STATS);
  const stat = stats[Math.floor(Math.random() * stats.length)];
  progress.wins++;
  progress.bonuses[stat] = (progress.bonuses[stat] || 0) + 1;
  const reward = HUNT_REWARD_STATS[stat] + ' +1 навсегда';
  logLoot('Победа над Маткой · ' + reward, 'log-loot');
  const dominant = Object.keys(damage).sort((a,b) => damage[b] - damage[a])[0];
  if (!dominant) return reward;
  const previous = progress.resistances[dominant] || 0;
  const next = Math.min(MAT_RESISTANCE_CAP, previous + MAT_RESISTANCE_STEP);
  progress.resistances[dominant] = next;
  const description = MAT_DAMAGE_NAMES[dominant] + ' · ' + previous + '% → ' + next + '%';
  return reward + '\n' + (next === previous ? 'Предел сопротивления Матки · ' + MAT_DAMAGE_NAMES[dominant] + ' ' + next + '%' :
    'Сопротивление Матки · ' + description);
}

function matEnd(won) {
  const fight = state.battle.matka;
  if (!fight) return;
  const p=state.player, first=won && !p.matriarchSlain;
  if (first) {
    p.matriarchSlain=true;
    p.gold+=25000;
    logLoot('Первая победа над Маткой · 25 000 оболов','log-loot');
  }
  let reward;
  if (won) {
    reward = matVictoryReward(p, fight.damage);
    recalcStats();
  } else {
    p.hp=p.maxHp;
    p.mp=p.maxMp;
    matMessage('Ты выбрался из логова. Опыт сохранён.');
  }
  if (BSESS.peek) leaveBattlePeek(true);
  closeBattle();
  updateTopStatus();
  updateCharacterPanel();
  if (won) {
    window.gameSfx?.('rare_card');
    matDialog(first ? 'Глава I завершена' : 'Победа над Маткой · ' + p.matriarchProgress.wins,
      (first ? 'Золотой глаз гаснет. Впервые за много дней земля под Ильградом неподвижна. Последний прокладчик застыл в двух шагах от фундамента первого дома.' +
        '\n\nТы получил 25 000 оболов и звание «Гроза Бездны».\n\n' : '') +
      reward + '\n\nВ следующем бою у Матки и Паразита будет на 15% больше здоровья и на 2% больше атаки.',
      'Продолжить игру',null,8);
  } else matDialog('Отступление','Матка осталась в глубине. Здоровье и мана восстановлены. Можно сразу вернуться в бой.','Попробовать снова',matStart,2);
}
function matRemember(skill,data) {
  const fight=state.battle.matka;
  if (!fight || fight.phase>3 || !skill) return;
  const type=skill.isHeal ? 'heal' : skill.id==='doubleStrike' ? 'double' :
    skill.element || isMage() ? 'magic' : 'physical';
  const record=fight.skills[skill.id] ||= {id:skill.id,name:skill.name,type,area:!!skill.aoe,count:0,
    power:Math.max(1.15,Math.min(1.75,Number(data?.multiplier || data?.mult)||1.3))};
  record.count++;
}
// Одна граница на ход героя, общая для серии, помощников, тиков и ответных ударов.
// Повторная проверка не тратит урон: учитываем только реально снятое здоровье.
function matPhaseFloor(m, phase) {
  return Math.floor(m.maxHp * (phase === 1 ? 70 : phase === 2 ? 35 : 0) / 100);
}
function matDamageKind(kinds, sourceAlly) {
  if (kinds.includes('bleed')) return 'bleed';
  if (kinds.includes('poison')) return 'poison';
  if (kinds.includes('magic')) return ELEMENT_ORDER.find(id => kinds.includes(id)) || 'magic';
  if (kinds.includes('life')) return 'life';
  if (sourceAlly) return 'allies';
  const weapon = state.player.equipment.weapon;
  return getWeaponCategory(weapon?.name) || 'physical';
}

function matDamage(m, damage, kind, hit) {
  const f = state.battle.matka;
  if (!f || (m.part !== 'queen' && m.part !== 'parasite') || damage <= 0) return damage;
  if (m.shellTurn !== f.hero) {
    m.shellTurn = f.hero;
    const queen = m.part === 'queen';
    const limit = Math.floor(m.maxHp * (queen ? 15 : 25) / 100);
    m.shellFloor = Math.max(m.hp - limit, queen ? matPhaseFloor(m, f.phase) : 0);
    m.shellRemaining = m.hp - m.shellFloor;
  }
  const available = Math.max(0, m.hp - m.shellFloor);
  // Повторная проверка суммы серии и карт только ограничивает урон.
  if (!kind || m.part !== 'queen') return Math.min(damage, available);
  const pct = state.player.matriarchProgress.resistances[kind] || 0;
  const reduced = Math.max(1, Math.floor(damage * (hit?.multiplier ?? 1) * (100 - pct) / 100));
  // Удары одной массовой атаки рассчитываются до списания HP.
  const dealt = Math.max(0, Math.min(reduced, available, m.shellRemaining, hit?.nonlethal ? m.hp - 1 : m.hp));
  if (dealt > 0) {
    m.shellRemaining -= dealt;
    f.damage[kind] = (f.damage[kind] || 0) + dealt;
  }
  return dealt;
}

function matUpdate() {
  const b=state.battle, f=b.matka;
  if (!f || !b.active) return;
  const q=matFind('queen');
  if (q) {
    if (f.phase<3 && q.hp<=matPhaseFloor(q,f.phase)) {
      q.hp=matPhaseFloor(q,f.phase);
      q.shellTurn=f.hero;
      q.shellFloor=q.hp;
      q.shellRemaining=0;
      f.phase++;
      f.turn=0;
      q.art='img/matriarch/'+(f.phase-1)+'.webp';
      const card=BX.cards.get(q);
      if (card) card.pic.style.backgroundImage='url('+q.art+')';
      matMessage(f.phase===2?'Голод. Матка расколола панцирь и ищет пищу.':'Агония. Защита героя слабеет с каждым ударом.');
      window.gameSfx?.('mat_roar');
      if (f.phase===2 && !matFind('larva')) matSpawn('larva');
      if (f.phase===3) {
        matSpawn('elite');
        // Даже при быстром переходе герой должен успеть ответить на Схлопывание.
        if (f.warning===null && !f.collapsed) {
          f.warning=f.hero;
          f.guarded=false;
          window.gameSfx?.('mat_warn');
          matMessage('Стены сходятся! На следующем ходу встань в защиту.');
        }
      }
    }
    const shell=matFind('shell');
    q.pDef=MAT_PARTS.queen[3]+(shell?360:0);
    q.mDef=MAT_PARTS.queen[4]+(shell?236:0);
  }
  const status=document.getElementById('mat-status');
  const label=['','I · Пробуждение','II · Голод','III · Агония','Матка повержена','IV · Древний Паразит'][f.phase];
  const organs=['blood','shell','nest'].filter(matFind).map(part=>({blood:'Лечение',shell:'Броня',nest:'Личинки'})[part]);
  const info=f.phase===1?(organs.join(' · ') || 'Органы уничтожены'):
    f.phase===2?'Убей личинок до пожирания':
    f.phase===3?'Пробитие брони '+f.rupture+'% · урон +'+f.turn*8+'%':
    f.phase===4?'Тишина…':'Эхо · '+f.echo.name+' · панцирь 25% за ход';
  const warning=f.warning!==null;
  const boss=q || matFind('parasite');
  const blocked=boss && boss.shellTurn===f.hero && boss.hp<=boss.shellFloor;
  if (blocked && boss.shellNotice!==f.hero) {
    boss.shellNotice=f.hero;
    matMessage('Панцирь закрыт до следующего хода героя.');
  }
  status.classList.toggle('danger',warning);
  setText(status,label+' — '+(warning?'Схлопывание! Выбери «Защиту»':info)+(blocked && !warning?' · панцирь закрыт':'')+(f.hunger?' · лечение −50%':''));
}
function matDeath(m) {
  const b=state.battle, f=b.matka;
  if (!f || !m?.part || m._deathProcessed || !b.monsters.includes(m)) return;
  if (m.part==='queen' && f.phase<3) {
    // Крупный крит не может перескочить сразу несколько стадий.
    m.hp=matPhaseFloor(m,f.phase);
    matUpdate();
    return;
  }
  m.hp=0;
  m._deathProcessed=true;
  clearMonsterDebuffs(m.index);
  if (m.part==='parasite') { matEnd(state.player.hp>0); return; }
  if (m.part==='queen') {
    for (const other of b.monsters) { other.hp=0; other._deathProcessed=true; }
    f.phase=4;
    f.warning=null;
    f.hunger=0;
    f.pause=4;
    const veil=document.createElement('div');
    veil.id='mat-silence';
    veil.innerHTML='<strong>Матка повержена</strong><span>Стены Чрева замерли.</span>';
    bxStage().appendChild(veil);
    b.manualWait=null;
    b.manualTarget=null;
    b.focusIdx=null;
    b.debuffs.monsters={};
    matMessage('Матка повержена. Стены Чрева перестали сокращаться…');
    window.gameSfx?.('monster_defeat');
    matUpdate();
    return;
  }
  matMessage('Уничтожено · '+m.name);
  matUpdate();
  updateBattleUI();
}
function matReveal() {
  const b=state.battle, f=b.matka;
  document.getElementById('mat-silence')?.remove();
  f.phase=5;
  f.turn=0;
  f.echo=Object.values(f.skills).sort((a,b)=>b.count-a.count)[0] ||
    {name:'Обычный удар',type:isMage()?'magic':'physical',power:1.35};
  b.monsters=[];
  b.monstersATB=0;
  b.debuffs.monsters={};
  b.playerATB=Math.max(b.playerATB,.75);
  const parasite=matSpawn('parasite');
  const p=state.player;
  p.mp=Math.min(p.maxMp,p.mp+Math.ceil(p.maxMp*.3));
  matMessage('Из разорванного сердца вырвалась искра. Восстановлено до 30% маны.');
  parasite.atbMult=1.2;
  parasite.atb=.5;
  matMessage('Из расколотой короны выползает Древний Паразит. Он запомнил твой приём «'+f.echo.name+'».');
  window.gameSfx?.('mat_roar');
  document.getElementById('battle-title-text').textContent=state.player.name+' vs '+parasite.name;
  switchMonsterUI(parasite);
  matUpdate();
  updateBattleUI();
}
function matHealing(amount) {
  return state.battle.matka?.hunger ? Math.ceil(amount/2) : amount;
}
function matHeal(m,n) {
  const amount=Math.max(0,Math.min(n,m.maxHp-m.hp));
  if (amount) {
    m.hp+=amount;
    if (m.shellTurn===state.battle.matka.hero) m.shellFloor+=amount;
    spawnFloatDamage('fighter-monster',amount,'heal',{mon:m});
    matMessage(m.name+' восстанавливает '+amount+' HP.');
  }
}
function matStrike(m,mult,type,area=false) {
  if (!state.battle.matka || m.hp<=0) return;
  const skill={name:'Натиск',mult,attackType:type,area,noWeapon:true};
  if (area) for (const ally of alliesList()) allyTakeHit(ally,m,skill);
  monsterStrike(m,skill);
}
function matTurn(m) {
  const b=state.battle, f=b.matka;
  if (!f || f.phase===4) return;
  if (m.part==='blood') {
    const queen=matFind('queen');
    if (queen) matHeal(queen,180);
    return;
  }
  if (m.part==='shell') return;
  if (m.part==='nest') {
    if ((m.beats=(m.beats||0)+1)%3===0 && b.monsters.filter(x=>x.part==='larva' && x.hp>0).length<2) matSpawn('larva');
    return;
  }
  if (m.part==='parasite') {
    const e=f.echo;
    if (++f.turn%2) return matStrike(m,1,'hybrid');
    matMessage('Эхо · '+e.name);
    if (e.type==='heal') return matHeal(m,420);
    if (e.type==='double') {
      matStrike(m,.9,'physical');
      return matStrike(m,.9,'physical');
    }
    const before=state.player.hp;
    matStrike(m,e.power,e.type,e.area);
    if (b.matka===f && state.player.hp<before) {
      if (e.id==='fireball') addDebuff('player','bleed',{damage:30,turnsLeft:2});
      if (e.id==='iceArrow' || e.id==='discharge') b.playerATB=Math.max(0,b.playerATB-.25);
    }
    return;
  }
  if (m.part!=='queen') return matStrike(m,1,'physical');
  if (f.warning!==null) {
    if (f.hero===f.warning) { m.atb=.96; return; }
    f.warning=null;
    f.collapsed=true;
    matMessage('Схлопывание!');
    matStrike(m,f.guarded?1:2.55,'physical',true);
    f.guarded=false;
    matUpdate();
    return;
  }
  f.turn++;
  if (f.phase===1 && !f.regrown && f.turn%6===0) {
    const part=['blood','shell','nest'].find(k=>!matFind(k));
    if (part) {
      f.regrown=true;
      const organ=matSpawn(part);
      organ.hp=Math.ceil(organ.maxHp/2);
      matMessage('Матка отрастила орган «'+organ.name+'». Второй раз ей это не удастся.');
      matUpdate();
      return;
    }
  }
  if (f.phase===3) {
    f.rupture=Math.min(60,f.turn*6);
    m.armorIgnore=f.rupture/100;
    m.atk=Math.floor(f.queenAttack*(1+.08*f.turn));
    if (f.turn%5===0 && !matFind('elite')) matSpawn('elite');
  }
  if (f.phase>=2 && f.turn%3===0) {
    f.warning=f.hero;
    f.guarded=false;
    matMessage('Стены сходятся! На следующем ходу встань в защиту.');
    window.gameSfx?.('mat_warn');
    matUpdate();
    return;
  }
  if (f.phase===2 && f.turn%2===0) {
    const larva=matFind('larva');
    if (larva) { matDeath(larva); matHeal(m,600); }
    f.hunger=2;
    addDebuff('player','bleed',{damage:34,turnsLeft:3});
    matMessage('Укус · кровотечение и ослабление лечения на два хода.');
  }
  matStrike(m,1,'physical',f.phase===3);
  if (f.phase===2 && f===b.matka && m.hp>0) matStrike(m,.65,'magic');
  matUpdate();
}
