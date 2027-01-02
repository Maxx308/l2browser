const activityGuestKey = 'uw.activity.guest';
const activityMergeKey = uid => 'uw.activity.merge.' + uid;
let activityOwnerId = null;
let activityLast = 0;
let activityTimer;

function queueGuestActivity(uid) {
  try {
    const token = localStorage.getItem(activityGuestKey);
    if (token) {
      localStorage.setItem(activityMergeKey(uid), token);
      localStorage.removeItem(activityGuestKey);
    }
  } catch {}
}

async function recordActivity(force = false) {
  try {
    const p = state.player;
    if (!supabaseClient || !Number.isInteger(state.activeSlotIndex) || state.activeSlotIndex < 0 ||
        !p?.name || !p.classId || (!cloudUser && !cloudIsGuest())) return;
    if (!force && (document.hidden || Date.now() - activityLast < 10000)) return;
    const uid = cloudUser?.id || null;
    const key = uid ? activityMergeKey(uid) : activityGuestKey;
    let token = localStorage.getItem(key);
    if (!uid && !token) {
      token = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2,'0')).join('');
      localStorage.setItem(key,token);
    }
    activityLast = Date.now();
    const { error } = await supabaseClient.rpc('uw_record_activity', {
      nick:p.name, race_id:p.raceId || null, profession:p.classId, hero_level:p.level || 1,
      guest_token:token, expected_uid:uid
    });
    if (!error && uid && token && localStorage.getItem(key) === token) localStorage.removeItem(key);
  } catch { /* Offline play must remain available. */ }
}

function startPlayerActivity() {
  clearInterval(activityTimer);
  recordActivity(true);
  activityTimer = setInterval(() => recordActivity(), 120000);
}
document.addEventListener('visibilitychange', () => {
  if (activityTimer) recordActivity(true);
});

function resetPlayerAccess() {
  activityOwnerId = null;
  const btn = document.getElementById('players-tab');
  if (btn) btn.hidden = true;
  if (__lbSortBy === 'players') {
    __lbSortBy = 'level';
    const list = document.getElementById('leaderboard-list');
    if (list) list.textContent = '';
  }
}

async function checkPlayerAccess() {
  resetPlayerAccess();
  if (cloudUser?.email?.toLowerCase() !== CLOUD_ADMIN_EMAILS[0]) return;
  const uid = cloudUser.id;
  try {
    const {data,error} = await supabaseClient.rpc('uw_activity_owner');
    if (!error && data === true && cloudUser?.id === uid) {
      activityOwnerId = uid;
      document.getElementById('players-tab').hidden = false;
    }
  } catch {}
}

function playerActivityHtml(rows, now = new Date()) {
  const today = new Date(now).setHours(0,0,0,0);
  const day = offset => new Date(now.getFullYear(),now.getMonth(),now.getDate()-offset).getTime();
  const guests = rows.filter(r => r.guest).length;
  const visits = rows.filter(r => !r.from_save);
  const since = start => visits.filter(r => Date.parse(r.seen) >= start).length;
  const stats = [['Всего',rows.length],['Аккаунты',rows.length-guests],['Гости',guests],
    ['Сегодня',since(today)],['За 7 дней',since(day(6))]];
  const header = '<div class="activity-stats">'+stats.map(([label,n]) =>
    `<div><b>${n}</b>${label}</div>`).join('')+'</div>';
  return header + (rows.map(r => {
    const date = new Date(r.seen);
    const when = date >= today ? 'Сегодня' : date >= day(1) ? 'Вчера' : date.toLocaleDateString('ru-RU');
    const time = date.toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit'});
    const race = hasOwnKey(RACES,r.race) ? RACES[r.race].name : r.race;
    const job = hasOwnKey(CLASSES,r.class_id) ? CLASSES[r.class_id].name : r.class_id;
    const detail = [race,job,r.lvl && 'ур. '+r.lvl].filter(Boolean).join(' · ');
    const mins = Math.floor(r.seconds/60);
    const duration = mins ? Math.floor(mins/60)+' ч '+mins%60+' мин' : 'менее минуты';
    return `<div class="activity-row"><div><b>${escapeHtml(r.hero)}</b> · ${r.guest?'Гость':'Аккаунт'}
      <br>${escapeHtml(detail)}</div><div>${r.from_save?'Сохранение':'Последний визит'}
      <br><b>${when}, ${time}</b>${r.from_save?'':'<br>В игре ≈ '+duration}</div></div>`;
  }).join('') || '<div class="leaderboard-empty">Пока нет игроков</div>');
}

async function renderPlayerActivity(list, request) {
  const uid = activityOwnerId;
  if (!uid || uid !== cloudUser?.id) return;
  let html = '<div class="leaderboard-empty">Не удалось загрузить игроков. Нажмите «Обновить».</div>';
  try {
    const {data,error} = await supabaseClient.rpc('uw_list_players');
    if (!error && Array.isArray(data)) html = playerActivityHtml(data);
  } catch {}
  if (request === leaderboardRequest && uid === cloudUser?.id && uid === activityOwnerId &&
      __lbSortBy === 'players') list.innerHTML = html;
}
