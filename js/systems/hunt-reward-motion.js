const HUNT_MOTION_SETTING = 'l2browser_hunt_reward_motion';
const huntMotionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
const HUNT_MOTION_PORTRAITS = {
  silkworm: huntSilkwormArt, ent: huntEntArt, bandit: huntBanditArt, frog: huntFrogArt, wolf: huntWolfArt,
  goblin: huntGoblinArt, kobold: huntKoboldArt, arachnid: huntArachnidArt, caveBat: huntCaveBatArt, golem: huntGolemArt,
  ...huntOutskirtsPortraits,
};
const HUNT_MOTION_LOCATIONS = {
  field: huntFieldArt,
  mine: huntMineArt,
  outskirts: huntOutskirtsArt,
};
const huntMotionLayers = new Map();
const huntMotionObserver = new IntersectionObserver(entries => {
  for (const entry of entries) {
    const layer = huntMotionLayers.get(entry.target);
    if (layer) layer.visible = entry.isIntersecting;
  }
  requestHuntMotionFrame();
});
let huntMotionFrame = 0;
let huntMotionLast = -Infinity;
let huntMotionTarget = null;
let huntMotionStage = null;
let huntMotionEnabled = true;
try { huntMotionEnabled = localStorage.getItem(HUNT_MOTION_SETTING) !== 'off'; } catch {}

function huntCanAnimate() {
  return huntMotionEnabled && !huntMotionPreference.matches;
}

function updateHuntMotionSetting() {
  const input = document.getElementById('hunt-motion-setting');
  if (input) input.checked = huntMotionEnabled;
}

function setHuntMotionSetting(enabled) {
  huntMotionEnabled = enabled;
  try { localStorage.setItem(HUNT_MOTION_SETTING, enabled ? 'on' : 'off'); } catch {}
  updateHuntMotionSetting();
  syncHuntRewardMotion();
}

function huntMotionAddPortrait(next, element) {
  const art = element?.dataset.huntRewardArt;
  if (!art) return;
  const {huntRewardId: id, huntRewardVariant: variant} = element.dataset;
  const make = HUNT_MOTION_PORTRAITS[id];
  if (typeof make === 'function') next.set(element, {art, create: image => make(variant, image)});
}

function huntMotionAddLocation(next, element, loc, mode) {
  if (!element || !Object.hasOwn(HUNT_MOTION_LOCATIONS, loc) || !huntRewardLocationDone(loc)) return;
  const art = mode === 'battle' ? BX_LOCATION_BG[loc] : `img/locations/map/${loc}.webp`;
  next.set(element, {art, create: image => HUNT_MOTION_LOCATIONS[loc](mode, image)});
}

function syncHuntBattleRewardMotion(stage, target) {
  const portrait = target && BX.cards.get(target)?.pic;
  if (huntMotionStage === stage && huntMotionTarget === portrait) return;
  huntMotionStage = stage;
  huntMotionTarget = portrait;
  syncHuntRewardMotion();
}

function syncHuntRewardMotion() {
  const next = new Map();
  if (huntCanAnimate() && !document.getElementById('start-screen')?.classList.contains('active')) {
    const battle = document.querySelector('#battle-window.active #bx-stage');
    if (battle) {
      huntMotionAddLocation(next, document.getElementById('bx-bg'), battle.dataset.loc, 'battle');
      if (huntMotionTarget && battle.contains(huntMotionTarget)) huntMotionAddPortrait(next, huntMotionTarget);
    } else {
      for (const card of document.querySelectorAll('#panel-map.active .map-card[data-loc]:not(.map-locked)')) {
        huntMotionAddLocation(next, card, card.dataset.loc, 'map');
      }
      huntMotionAddPortrait(next, document.querySelector(
        '#panel-hunt.active .slot-current .slot-front .monster-portrait-img[data-hunt-reward-art]'
      ));
    }
  }

  for (const [element, layer] of huntMotionLayers) {
    if (next.get(element)?.art === layer.art) continue;
    huntMotionObserver.unobserve(element);
    layer.renderer?.canvas.remove();
    huntMotionLayers.delete(element);
  }

  for (const [element, {art, create}] of next) {
    if (huntMotionLayers.has(element)) continue;
    const layer = {art, create, visible: false, renderer: null, start: null};
    huntMotionLayers.set(element, layer);
    huntMotionObserver.observe(element);
  }
  if (!huntMotionLayers.size && huntMotionFrame) {
    cancelAnimationFrame(huntMotionFrame);
    huntMotionFrame = 0;
  }
  requestHuntMotionFrame();
}

function prepareHuntMotionLayer(element, layer) {
  if (layer.renderer || layer.image) return;
  const image = layer.image = new Image();
  image.onload = () => {
    if (huntMotionLayers.get(element) !== layer) return;
    layer.renderer = layer.create(image);
    layer.renderer.canvas.className = 'hunt-reward-motion';
    layer.renderer.canvas.setAttribute('aria-hidden', 'true');
    layer.renderer.canvas.style.objectPosition = getComputedStyle(element).backgroundPosition;
    requestHuntMotionFrame();
  };
  image.src = layer.art;
}

function requestHuntMotionFrame() {
  if (document.hidden || !huntCanAnimate()) return;
  for (const [element, layer] of huntMotionLayers) {
    if (!layer.visible || !element.isConnected) continue;
    prepareHuntMotionLayer(element, layer);
    if (layer.renderer && !huntMotionFrame) huntMotionFrame = requestAnimationFrame(drawHuntMotionFrame);
  }
}

function drawHuntMotionFrame(now) {
  huntMotionFrame = 0;
  if (!huntCanAnimate()) {
    syncHuntRewardMotion();
    return;
  }
  if (document.hidden) return;
  const interval = 1000 / 24;
  const elapsed = now - huntMotionLast;
  if (elapsed >= interval) {
    for (const [element, layer] of huntMotionLayers) {
      if (!layer.visible || !element.isConnected || !layer.renderer) continue;
      layer.start ??= now;
      layer.renderer.frame((now - layer.start) / 1000);
      if (!layer.renderer.canvas.isConnected) element.prepend(layer.renderer.canvas);
    }
    huntMotionLast = Number.isFinite(elapsed) ? now - elapsed % interval : now;
  }
  requestHuntMotionFrame();
}

huntMotionPreference.addEventListener('change', syncHuntRewardMotion);
document.addEventListener('visibilitychange', requestHuntMotionFrame);
