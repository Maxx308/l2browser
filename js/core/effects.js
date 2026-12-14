// ========================================================
//  ЯДРО: ПАНЕЛЬ ЭФФЕКТОВ
//  Рисует чипы эффектов в ДВЕ панели:
//    #effects-panel         — вне боя (город/инвентарь)
//    #effects-panel-battle  — внутри боя (overlay)
//
//  + Чип активной микстуры (с счётчиком зарядов).
//  + Цвет по типу микстуры.
//  + Пульсация при низких зарядах.
// ========================================================

function renderEffectsPanel() {
  const p = state.player;
  const eff = state.battle.activeEffects;
  const chips = [];

  // Сытность (еда)
  if (p.foodTimer > 0) {
    // v0.35.1: сытость своего вида — значок и скорость от еды
    const k = typeof currentFoodKind === 'function' ? currentFoodKind(p) : null;
    const icon = k ? k.icon : '🍖';
    const title = k ? `${k.name}: ${foodKindText(k)}` : 'Сытность';
    chips.push(`<div class="effect-chip food" title="${title}"><span class="ec-icon">${icon}</span><span class="ec-name">Сытность${k && k.hp > 1 ? ' +' + k.hp : ''}${k && k.mp ? ' · мана' : ''}</span><span class="ec-value">${formatTime(p.foodTimer)}</span></div>`);
  }
  // v0.20: блюдо
  if (p.dish && p.dish.timer > 0 && DISHES[p.dish.id]) {
    const d = DISHES[p.dish.id];
    chips.push(`<div class="effect-chip food" title="${d.name}: ${d.text}"><span class="ec-icon">${d.icon}</span><span class="ec-name">${d.text}</span><span class="ec-value">${formatTime(p.dish.timer)}</span></div>`);
  }

  // Активная микстура
  const activeMix = state.battle.activeEffects.mixture;
  if (activeMix) {
    const data = MIXTURE_EFFECTS[activeMix.id];
    if (data) {
      // Короткое имя для чипа.
      const shortNames = {
        atkMixture:   'Атака',
        atkMixture2:  'Атака II',
        atkMixture3:  'Атака III',
        luckMixture:  'Удача',
        defMixture:   'Крепость',
        wardMixture:  'Оберег',
        reposeMixture: 'Упокоение',
      };
      const shortName = shortNames[data.id] || data.name;

      // Цвет по типу микстуры.
      let cssClass = 'mixture';
      if (data.atkPercent) cssClass = 'mixture-atk';
      else if (data.luckPercent) cssClass = 'mixture-luck';
      else if (data.defPercent || data.magicDefPercent) cssClass = 'mixture-def';

      // Пульсация при низких зарядах.
      // Для playerAttacks/enemyAttacks — < 10. Для battles — < 5.
      let pulseClass = '';
      const threshold = (data.chargeType === 'battles') ? 5 : 10;
      if (activeMix.chargesLeft <= threshold) pulseClass = ' low';

      // SVG-иконка микстуры.
      const iconSvg = SVG[data.icon] || '⚗';

      chips.push(`<div class="effect-chip ${cssClass}${pulseClass}" title="${data.desc}"><span class="ec-icon">${iconSvg}</span><span class="ec-name">${shortName}</span><span class="ec-value">(${activeMix.chargesLeft})</span></div>`);
    }
  }

  // Баффы гильдии
  Object.keys(p.guildBuffs).forEach(buffId => {
    const active = p.guildBuffs[buffId];
    if (!active || active.timer <= 0) return;
    const buff = GUILD_BUFFS[buffId];
    if (!buff) return;

    let icon = '🔮', cssClass = 'combat';
    if (buffId === 'berserk') { icon = '🩸'; cssClass = 'berserk'; }
    else if (buffId === 'eloquence') { icon = '💬'; cssClass = 'eloquence'; }
    else if (buffId === 'quietStep') { icon = '🤫'; }   // v0.29
    else if (buffId === 'provoker') { icon = '📯'; }
    if (buff.iconPng) icon = buffIconHtml(buff);         // v0.30: PNG-значок вместо эмодзи

    chips.push(`<div class="effect-chip ${cssClass}"><span class="ec-icon">${icon}</span><span class="ec-name">${buff.name}</span><span class="ec-value">${formatTime(active.timer)}</span></div>`);
  });

  // Баффы таверны
  if (p.tavernBuffs) {
    Object.keys(p.tavernBuffs).forEach(buffId => {
      const active = p.tavernBuffs[buffId];
      if (!active || active.timer <= 0) return;
      const buff = tavernBuffView(TAVERN_BUFFS[buffId]);   // v0.37: в Ильграде — названия Храма
      if (!buff) return;

      let icon = '🍺';
      if (buffId === 'rest')  icon = '🛏';
      if (buffId === 'relax') icon = '🍺';
      if (buff.iconPng) icon = buffIconHtml(buff);   // v0.30

      chips.push(`<div class="effect-chip tavern"><span class="ec-icon">${icon}</span><span class="ec-name">${buff.name}</span><span class="ec-value">${formatTime(active.timer)}</span></div>`);
    });
  }

  const html = chips.length === 0
    ? ''
    : '<div class="effects-panel-title">ЭФФЕКТЫ</div>' + chips.join('');

  // v0.36.2: функция зовётся 10 раз в секунду, а таймеры меняются раз в секунду.
  // Пересобираем панель, только когда её содержимое действительно изменилось
  // (раньше значки эффектов создавались заново 20 раз в секунду).
  // Основная панель (вне боя) и панель в бою (внутри overlay).
  setText(document.getElementById('bx-boost-count'), String(chips.length));
  ['effects-panel', 'effects-panel-battle'].forEach(id => {
    const panel = document.getElementById(id);
    if (!panel) return;
    if (panel.__effectsHtml === html && (html === '') === (panel.childElementCount === 0)) return;
    panel.__effectsHtml = html;
    panel.classList.toggle('active', chips.length > 0);
    panel.innerHTML = html;
  });
}
