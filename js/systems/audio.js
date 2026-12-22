// Настройки устройства не входят в сохранения героев.
const gameAudio = (() => {
  const key = 'underwood.audio.v1';
  const cfg = { master:80, music:30, battle:50, reward:65, background:false, muted:false };
  const battle = ('sword_slash sword_hit axe_hit mace_hit dagger_hit spear_hit bow_release crossbow_release ' +
    'shield_block miss critical magic_fire magic_ice magic_lightning magic_heal magic_death monster_defeat').split(' ');
  const reward = ['loot_chord','level_up','rare_card'];
  const buffers = new Map(), voices = new Set(), last = new Map(), buses = {};
  let ctx, music, offset = 0, entered = false, away = false, wanted = false;
  let generation = 0, nextHit = 0, quietUntil = 0;
  function apply(values) {
    for (const k of Object.keys(cfg)) {
      const v = values?.[k];
      if (typeof cfg[k] === 'boolean' && typeof v === 'boolean') cfg[k] = v;
      else if (typeof cfg[k] === 'number' && Number.isFinite(v)) cfg[k] = Math.round(Math.max(0, Math.min(100,v)));
    }
  }
  try { apply(JSON.parse(localStorage.getItem(key))); } catch {}
  function audible() {
    return entered && !away && !cfg.muted && cfg.master && (!document.hidden || cfg.background);
  }
  function load(id) {
    if (!buffers.has(id)) {
      const url = (id === 'city' || id === 'matriarch') ? 'audio/'+id+'.mp3' : 'audio/sfx/' + id + '.mp3';
      buffers.set(id, fetch(url).then(r => {
        if (!r.ok) throw Error(r.status);
        return r.arrayBuffer();
      }).then(data => ctx.decodeAudioData(data)).catch(() => {
        buffers.delete(id);
        return null;
      }));
    }
    return buffers.get(id);
  }
  function unlock() {
    if (cfg.muted || !cfg.master || ctx?.state === 'running') return;
    try {
      if (!ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        ctx = new Audio();
        for (const k of ['master','music','battle','reward']) {
          buses[k] = ctx.createGain();
          buses[k].gain.value = 0;
          buses[k].connect(k === 'master' ? ctx.destination : buses.master);
        }
        ctx.onstatechange = refresh;
      }
      if (ctx.state !== 'running') ctx.resume().then(refresh).catch(()=>{});
      refresh();
    } catch {} // Игра доступна и без аудиоустройства.
  }
  function sync() {
    if (!ctx) return;
    const ready = audible() && cfg.music && ctx.state === 'running' && !state.travel.active && !state.player.expedition;
    const track = ready && (state.battle.matka && state.battle.active ?
      (state.battle.matka.phase !== 4 && 'matriarch') : (!state.battle.active && isTownLoc() && 'city'));
    if (track === wanted) return;
    wanted = track;
    if (music) {
        const t = ctx.currentTime;
        if (music.track === 'city') offset = (t - music.startAt) % music.source.buffer.duration;
        music.fade.gain.setTargetAtTime(0,t,.045);
        music.source.stop(t+.25);
        music = null;
    }
    if (state.battle.matka && cfg.battle && ready) ['mat_warn','mat_roar'].forEach(load);
    if (!track) return;
    load(track).then(buffer => {
      if (wanted !== track || music || !buffer) return;
      const source = ctx.createBufferSource(), fade = ctx.createGain();
      source.buffer = buffer;
      source.loop = true;
      fade.gain.value = 0;
      source.connect(fade).connect(buses.music);
      const t = ctx.currentTime;
      fade.gain.setTargetAtTime(1,t,.15);
      const from = track === 'city' ? offset : 0;
      source.start(t,from);
      music = {track,source,fade,startAt:t-from};
    });
  }
  function refresh() {
    if (!ctx) return;
    const on = audible();
    for (const k of Object.keys(buses)) buses[k].gain.setTargetAtTime(on ? cfg[k]/100 : 0,ctx.currentTime,.012);
    if (!on) {
      generation++;
      for (const s of voices) s.stop(ctx.currentTime+.04);
      voices.clear();
    }
    sync();
    if (on && ctx.state === 'running') {
      if (cfg.battle) battle.forEach(load);
      if (cfg.reward) reward.forEach(load);
    }
  }
  async function play(id, test = false) {
    const group = reward.includes(id) ? 'reward' : 'battle';
    if (!ctx || !audible() || !cfg[group] || (group === 'battle' && !battle.includes(id) && !['mat_roar','mat_warn'].includes(id))) return;
    const stamp = generation, time = performance.now();
    const buffer = await load(id);
    const now = performance.now();
    if (!buffer || stamp !== generation || !audible() || !cfg[group] || ctx.state !== 'running') return;
    const important = id === 'mat_warn' || id === 'mat_roar' || id === 'level_up' || id === 'rare_card';
    if (!test) {
      if (now-time > (important ? 1600 : 240)) return;
      const gap = important ? 1100 : id === 'loot_chord' ? 850 : id === 'monster_defeat' ? 440 : 165;
      if (now-(last.get(id) ?? -Infinity) < gap) return;
      if (!important && (now < quietUntil || voices.size >= 4)) return;
      if (!important && group === 'battle' && id !== 'monster_defeat' && now < nextHit) return;
      if (important) quietUntil = now+620;
      if (group === 'battle') nextHit = now+110;
      last.set(id,now);
    }
    const s = ctx.createBufferSource();
    s.buffer = buffer;
    if (group === 'battle') s.playbackRate.value = .965 + Math.random()*.07;
    s.connect(buses[group]);
    voices.add(s);
    s.onended = () => voices.delete(s);
    s.start();
  }
  if (typeof window !== 'undefined' && window.addEventListener) {
    for (const ev of ['pointerdown','keydown','touchend','click']) window.addEventListener(ev,unlock,true);
    document.addEventListener('visibilitychange',refresh);
    window.addEventListener('pagehide',()=>{ away = true; refresh(); });
    window.addEventListener('pageshow',()=>{ away = false; refresh(); });
    window.gameSfx = id => play(id);
  }
  return {
    sync,
    enter() { entered = true; refresh(); },
    leave() { entered = false; refresh(); },
    get: () => ({...cfg}),
    set(values) {
      apply(values);
      try { localStorage.setItem(key,JSON.stringify(cfg)); } catch {}
      unlock();
      refresh();
    },
    test() {
      unlock();
      if (cfg.battle) play('sword_hit',true);
      if (cfg.reward) setTimeout(()=>play('loot_chord',true),cfg.battle ? 430 : 0);
    }
  };
})();
