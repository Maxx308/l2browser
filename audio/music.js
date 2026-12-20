/* UNDERWOOD: музыка городов. Отдельный модуль — не вмешивается в сохранения героя. */
(() => {
  'use strict';
  const STORAGE = 'underwood_music_settings_v1';
  const DEFAULT = { enabled: true, volume: 30 };
  const FADE_SEC = 0.65;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  const trackUrl = new URL('city.ogg', document.currentScript.src).href;
  const toggle = document.getElementById('music-enabled');
  const slider = document.getElementById('music-volume');
  const value = document.getElementById('music-volume-value');
  const status = document.getElementById('music-status');
  if (!toggle || !slider || !value || !status) return;

  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE) || 'null');
      if (saved && typeof saved === 'object') {
        return {
          enabled: typeof saved.enabled === 'boolean' ? saved.enabled : DEFAULT.enabled,
          volume: typeof saved.volume === 'number' && Number.isFinite(saved.volume)
            ? Math.round(Math.max(0, Math.min(100, saved.volume))) : DEFAULT.volume
        };
      }
    } catch (_) { /* недоступное хранилище не мешает игре */ }
    return { ...DEFAULT };
  }
  let settings = loadSettings();
  let ctx = null, gain = null, buffer = null, source = null;
  let pending = null, resumePending = null, stopTimer = null;
  let target = -1, retryAt = 0;
  let canPlay = false;

  function saveSettings() {
    try { localStorage.setItem(STORAGE, JSON.stringify(settings)); } catch (_) {}
  }
  function updateControls() {
    toggle.checked = settings.enabled;
    slider.value = String(settings.volume);
    value.textContent = settings.volume + '%';
    slider.style.setProperty('--music-level', settings.volume + '%');
    slider.setAttribute('aria-valuetext', settings.volume + '%');
    slider.disabled = !settings.enabled;
  }
  function inTown() {
    if (document.getElementById('start-screen')?.classList.contains('active') ||
        document.getElementById('create-screen')?.classList.contains('active')) return false;
    // state и isTownLoc объявлены в игровом бандле. Музыка не должна зависеть от открытой вкладки.
    if (typeof state === 'undefined' || !state.player) return false;
    const loc = state.player.currentLocation;
    return typeof isTownLoc === 'function' ? isTownLoc(loc) : loc === 'town' || loc === 'ilgrad';
  }
  function shouldPlay() {
    return settings.enabled && settings.volume > 0 && !document.hidden && inTown();
  }
  function ramp(next, seconds) {
    if (!ctx || !gain || target === next) return;
    target = next;
    const param = gain.gain;
    const when = ctx.currentTime;
    if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(when);
    else { const from = param.value; param.cancelScheduledValues(when); param.setValueAtTime(from, when); }
    param.linearRampToValueAtTime(next, when + seconds);
  }
  function clearStopTimer() {
    if (stopTimer !== null) { clearTimeout(stopTimer); stopTimer = null; }
  }
  function stopNow() {
    clearStopTimer();
    if (source) {
      try { source.stop(); } catch (_) {}
      try { source.disconnect(); } catch (_) {}
      source = null;
    }
    if (ctx && gain) {
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.setValueAtTime(0, ctx.currentTime);
    }
    target = 0;
  }
  function fadeOut() {
    if (!source) return;
    if (!ctx || ctx.state !== 'running' || document.hidden) { stopNow(); return; }
    ramp(0, FADE_SEC);
    if (stopTimer === null) stopTimer = setTimeout(() => {
      stopTimer = null;
      if (!shouldPlay()) stopNow();
      else sync();
    }, FADE_SEC * 1000 + 80);
  }
  function start() {
    if (!buffer || source || !ctx || ctx.state !== 'running' || !shouldPlay()) return;
    try {
      const next = ctx.createBufferSource();
      next.buffer = buffer;
      next.loop = true;
      next.loopStart = 0;
      next.loopEnd = buffer.duration;
      next.connect(gain);
      next.start();
      source = next;
      target = -1;
      ramp(settings.volume / 100, FADE_SEC);
      status.textContent = 'Музыка звучит в городах.';
    } catch (_) { retryAt = Date.now() + 15000; stopNow(); status.textContent = 'Не удалось воспроизвести музыку. Попробуем ещё раз.'; }
  }
  function loadTrack() {
    if (pending || buffer || !ctx || Date.now() < retryAt) return;
    status.textContent = 'Загрузка музыки…';
    pending = (async () => {
      try {
        const response = await fetch(trackUrl, { credentials: 'same-origin' });
        if (!response.ok) throw new Error('Audio HTTP ' + response.status);
        buffer = await ctx.decodeAudioData(await response.arrayBuffer());
        status.textContent = 'Музыка звучит в городах.';
      } catch (_) {
        retryAt = Date.now() + 15000;
        status.textContent = 'Музыка временно недоступна. Попробуем ещё раз.';
      } finally { pending = null; }
      sync();
    })();
  }
  function sync() {
    if (!shouldPlay()) { fadeOut(); return; }
    clearStopTimer();
    if (!ctx || ctx.state !== 'running') return;
    if (source) { ramp(settings.volume / 100, 0.12); return; }
    if (buffer) { if (Date.now() >= retryAt) start(); }
    else loadTrack();
  }
  function unlock() {
    if (!settings.enabled || settings.volume <= 0 || !AudioContext) return;
    try {
      if (!ctx) {
        ctx = new AudioContext();
        gain = ctx.createGain();
        gain.gain.value = 0;
        gain.connect(ctx.destination);
        ctx.addEventListener('statechange', sync);
      }
      if (ctx.state === 'running') { canPlay = true; sync(); return; }
      if (!resumePending) {
        resumePending = ctx.resume().then(() => { canPlay = ctx.state === 'running'; sync(); }, () => {}).finally(() => { resumePending = null; });
      }
    } catch (_) { status.textContent = 'Этот браузер не смог запустить музыку.'; }
  }
  toggle.addEventListener('change', () => {
    settings.enabled = toggle.checked;
    saveSettings(); updateControls();
    if (settings.enabled) unlock();
    sync();
  });
  slider.addEventListener('input', () => {
    settings.volume = Number(slider.value);
    saveSettings(); updateControls();
    if (settings.volume > 0) unlock();
    sync();
  });
  updateControls();
  if (!AudioContext) { status.textContent = 'Этот браузер не поддерживает фоновую музыку.'; return; }
  // Первый тап/клик или клавиша разблокируют аудио на мобильных браузерах. Повторный жест
  // также восстановит прерванный AudioContext после сворачивания страницы на iOS.
  const onGesture = event => {
    if (event.isTrusted && (!canPlay || !ctx || ctx.state !== 'running' || shouldPlay())) unlock();
  };
  document.addEventListener('click', onGesture, true);
  document.addEventListener('pointerup', onGesture, true);
  document.addEventListener('keydown', onGesture, true);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopNow();
    else { if (ctx && canPlay && ctx.state !== 'running') unlock(); sync(); }
  });
  // Локация может меняться при завершении перехода без события click. Дешёвая проверка
  // четырежды в секунду не зависит от открытой панели и не меняет игровой цикл.
  setInterval(sync, 250);
})();
