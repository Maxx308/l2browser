// Порядок записей задаёт постоянные номера карт. Перевёртыш собственной карты не имеет.
const ALBUM_EFFECTS = {
  silkworm: 'Скорость действий противников снижается на 3% от оставшейся.',
  ent: 'Каждую секунду в бою восстанавливает 1% текущего здоровья.',
  bandit: 'Множитель критического урона увеличивается на 0,1.',
  frog: 'Раз за атакующее действие наносит урон Огнём, Льдом или Молнией: 1 + уровень владения выбранной стихией. Даёт опыт стихии.',
  wolf: '10% шанс ещё одного врага в начале боя. Шанс подкрепления +5 п. п. «Тихий шаг» отключает карту.',
  goblin: '5% шанс получить копию материала, в том числе редкого. Копии повторно не дублируются.',
  kobold: 'Урон всех приспешников увеличивается на 5%.',
  arachnid: 'Бонус магии Смерти увеличивается на 5 процентных пунктов.',
  caveBat: 'Скорость действий героя увеличивается на 2%.',
  golem: 'Физическая и магическая атака +5%. Скорость действий −3% от оставшейся.',
  undeadMilitia: '5% шанс пережить смертельный удар с 1 HP. Каждая карта спасает один раз за бой.',
  boneHound: 'За каждое физическое попадание по герою враг получает чистый урон в размере бонусного КОН.',
  ghoul: 'Раз за атаку восстанавливает HP в размере 1 + уровень Смерти и даёт опыт стихии. Не действует на мёртвых, конструкты, бесплотных и древа.',
  weeper: '1% шанс избежать физического или магического удара независимо от точности врага.',
  boneColossus: 'КОН +5.',
  melkari: 'Общий лимит врагов за бой +1. Одновременный лимит прежний. «Тихий шаг» отключает карту.',
  sinewWeaver: 'Бонус магии Жизни увеличивается на 5 процентных пунктов.',
  deathKnight: 'Максимальное здоровье всех приспешников увеличивается на 10%.',
  lich: 'Интеллект +5.',
};

const ALBUM_LAYOUT = `<style>

*{box-sizing:border-box}.album{margin:0;color:#f8e6bf;background:radial-gradient(ellipse at 50% 45%,var(--glow),#100e10 75%);font:16px Georgia,serif;min-height:100dvh;display:grid;align-content:safe center;justify-items:center;gap:12px;padding:12px 0;--glow:#664736;--paper:#e2c99a;--ink:#54351f;--hide:#602e19;--gold:#eab968;--accent:#925329;--round:5%;--light:#ffcc69}


button{color:inherit;font:inherit;cursor:pointer;background:none;border:none;padding:0;touch-action:manipulation}
button:focus-visible{outline:2px solid #fff;outline-offset:3px}
footer,header{display:flex;align-items:center;justify-content:center;gap:12px}



header{width:100%;color:var(--gold);gap:18px}h1{font-size:clamp(20px,3vh,30px);font-weight:normal;letter-spacing:.04em;margin:0}header span{font-size:14px;border-left:1px solid;padding-left:16px}
main{width:min(94vw,calc((100svh - 174px)*1.57),1150px);min-width:min(94vw,608px);aspect-ratio:1.57;display:flex;position:relative;padding:1.15%;padding:min(1.05vw,12px);background:linear-gradient(90deg,#0004,transparent 4% 46%,#0007 50%,transparent 54% 96%,#0004),var(--hide);box-shadow:0 20px 34px #000b,inset 0 0 0 2px #ffffff21,inset 0 0 0 5px #0003;border:1px solid var(--accent);border-radius:2%;perspective:1600px;touch-action:pan-y}
section{width:50%;position:relative;container-type:inline-size;color:var(--ink);background:linear-gradient(90deg,#0002,transparent 6% 88%,#0004),url("data:image/svg+xml,%3Csvg viewBox='0 0 170 170' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence baseFrequency='.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Cpath fill='%23888' filter='url(%23n)' opacity='.16' d='M0 0H170V170H0z'/%3E%3C/svg%3E") 0 0/160px,var(--paper);box-shadow:inset 0 0 22px #210e0966,0 2px #8c6747,0 4px #bc9867,0 6px #402115;border-radius:2% 5% 4% 1% / 1% 2% 2% 1%}
section+section{transform-origin:left;background-image:linear-gradient(90deg,#0005,transparent 12% 94%,#0002),linear-gradient(115deg,#ffffff0a,#0001);border-left:1px solid #0008}
section:before{content:'';position:absolute;inset:1.7%;border:1px solid var(--accent);outline:1px solid var(--accent);outline-offset:3px;opacity:.55;pointer-events:none}
.grid{position:absolute;inset:8% 6% 7%;display:grid;grid-template:repeat(3,1fr)/repeat(3,1fr);gap:2.6% 4%}
h2,.folio{position:absolute;width:100%;margin:0;text-align:center;top:3%;font:small-caps 3.6cqw Georgia;letter-spacing:.12em}
.folio{top:auto;bottom:2.6%;font-size:3cqw}
.slot,.face{position:relative;min-height:0;min-width:0;overflow:hidden;border-radius:var(--round);box-shadow:0 2px 5px #10090aba,0 0 0 1px #311b0d;background:radial-gradient(ellipse at 50% 35%,#886347,#20161b 80%);isolation:isolate;transition:box-shadow .2s,transform .2s}


.slot:after,.face:after{content:'';position:absolute;inset:2.5%;border:1px solid var(--gold);border-radius:inherit;box-shadow:inset 0 0 9px #0008,0 0 0 2px #0004;pointer-events:none}

.slot:hover,.slot.chosen{z-index:2;transform:translateY(-3%) scale(1.045);box-shadow:0 0 0 2px var(--gold),0 0 18px 4px var(--light)}
img{width:100%;height:100%;object-fit:cover;position:absolute;inset:0;z-index:-1}
.slot strong{position:absolute;bottom:0;left:0;width:100%;background:linear-gradient(transparent,#100b12ee 40%);padding:16% 1% 7%;color:#fff1cf;font:3cqw Georgia;text-shadow:0 1px 3px #000}
.slot i{position:absolute;right:5%;top:5%;border:1px solid var(--gold);border-radius:50%;padding:3%;background:#22151c;color:var(--gold);font:3.1cqw Georgia;z-index:1}
.slot.empty{background:#140e1820;box-shadow:inset 0 2px 7px #130a1b55;border:1px dashed var(--accent)}
.empty img{opacity:.34;filter:grayscale(1) contrast(1.6);mask-image:linear-gradient(black 55%,transparent 90%)}
.empty:after{border-color:var(--accent);opacity:.4;box-shadow:none}
.empty strong{background:none;color:var(--ink);text-shadow:none;font-size:3.6cqw}
.spent img{filter:grayscale(1);opacity:.65}
.end{grid-area:1/1/4/4;display:grid;place-content:center;text-align:center;gap:3cqw;font-size:4cqw}
.end b{font:12cqw Georgia}.end img{position:relative;height:45cqw;width:45cqw;object-fit:contain;opacity:.35;filter:sepia(1);margin:auto}
footer{color:var(--gold);gap:20px;font-size:15px}footer button,.close{width:40px;height:40px;border:1px solid #ffffff40;border-radius:50%;font-size:25px;background:#0004}button:disabled{opacity:.25;cursor:default}
dialog{background:transparent;border:none;overflow:visible;padding:0;width:min(80vw,44svh,380px);color:#ffebc5}
dialog::backdrop{background:#080610ce;backdrop-filter:blur(5px)}
.face{aspect-ratio:.66;box-shadow:0 0 35px color-mix(in srgb,var(--light) 44%,transparent),0 0 0 2px var(--gold);container-type:inline-size}
.face img{height:65%;object-position:center}
.info{position:absolute;inset:48% 0 0;background:linear-gradient(transparent,#100b16 21%);padding:11% 7% 5%;text-align:center;display:flex;flex-direction:column;justify-content:space-evenly}
.info h3{margin:0;font:7.8cqw Georgia;color:var(--gold)}.info p{margin:0;font:4.65cqw/1.26 Georgia}.info small{font:3.8cqw Georgia;color:var(--gold)}
.close{position:absolute;top:-18px;right:-18px;background:#21171d;color:var(--gold)}
@media(max-width:680px),(max-aspect-ratio:4/5){main{width:min(96vw,calc((100svh - 168px)*.79));min-width:min(96vw,300px);aspect-ratio:.79;padding:7px}section{width:100%}nav button{padding:8px 10px;font-size:13px}header{gap:9px}header span{padding-left:9px;font-size:12px}.album{gap:10px}}

:host{all:initial}
#cover{padding:0;border:0;max-width:none;max-height:none;width:100%;height:100%;background:#100e10;overscroll-behavior:contain}
.album{--u:1px}
.exit{color:var(--gold);border:1px solid #ffffff50;border-radius:20px;padding:8px 18px;font-size:15px}
.album .empty img{opacity:.42;filter:grayscale(1) contrast(1.7)}
button:hover:not(:disabled){color:white}
@media(max-height:500px){.album{gap:4px;padding:4px 0}main{min-width:0;width:min(94vw,calc((100svh - 140px)*1.57))}}

.choosing { gap:7px; padding:7px 0; }
.intent { text-align:center; font-size:15px; color:var(--gold); max-width:94vw; }
.intent p { margin:3px 0; color:#edd9b8; font-size:14px; }
.choosing .slot:is(.empty,.spent) { opacity:.62; }
.choosing #detail { width:min(80vw,40svh,360px); }
.decision { position:relative; width:min(91vw,430px); left:50%; transform:translateX(-50%); text-align:center; color:#ffe0b0; font-size:15px; }
.decision p { margin:10px 0; }
.decision button { border:1px solid #bc9456; border-radius:6px; padding:10px; background:#221914; margin:2px; }
.decision .commit { color:#291807; background:linear-gradient(#ffdf9a,#bd8341); font-weight:bold; }
.decision .burn { background:linear-gradient(#b6583e,#72291e); color:#fff1d2; }
@media(max-height:520px) and (orientation:landscape) {
  .choosing #detail[open] { display:flex; align-items:center; width:85vw; gap:15px; }
  .choosing .face { width:37svh; flex:none; }
  .decision { width:auto; left:auto; transform:none; }
}
</style>
<dialog id="cover" aria-label="Альбом карт монстров"><div class="album">
<header><h1>Альбом монстров</h1><span id="score"></span></header>
<main></main>
<footer><button id="prev" aria-label="Назад">‹</button><span id="pages" aria-live="polite"></span><button id="next" aria-label="Далее">›</button></footer>
<button class="exit">Закрыть альбом</button>
<dialog id="detail" aria-labelledby="name"><div class="face"></div><button class="close" aria-label="Закрыть">×</button></dialog>
</div></dialog>`;

// Альбом — кнопка без itemId и без обработчиков перетаскивания.
// cardAlbum[id] = { count, unread }. Нулевая запись сохраняет открытие карты.
function createAlbumSlot() {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'inv-slot album-slot';
  button.title = 'Альбом карт монстров';
  button.setAttribute('aria-label', button.title);
  button.style.width = '100%';
  button.innerHTML = `<svg viewBox="0 0 64 64" width="100%" height="100%" aria-hidden="true">
    <g transform="rotate(-9 32 32)" stroke-linejoin="round">
      <path d="M11 8H54V58H13Q7 57 9 50V13Z" fill="#34170e" stroke="#180d0a" stroke-width="3"/>
      <path d="M13 46H52V56H13Q7 51 13 46" fill="#efd29a" stroke="#a06a34"/>
      <path d="M13 52H51M14 54H51" stroke="#ba9057"/>
      <path d="M35 52V63L39 59L43 63V52" fill="#b12829"/>
      <rect x="9" y="5" width="45" height="44" rx="4" fill="#71341c" stroke="#ffda84" stroke-width="2"/>
      <path d="M15 6V48" stroke="#391707" stroke-width="5"/>
      <path d="M10 13H18M10 17H18M10 38H18M10 42H18" stroke="#e9b65b" stroke-width="2"/>
      <rect x="20" y="9" width="30" height="36" rx="2" fill="#47201a" stroke="#e4ab58"/>
      <path fill="#f3c567" d="M20 9h9l-9 9M50 9h-9l9 9M20 45h9l-9-9M50 45h-9l9-9"/>
      <g transform="rotate(10 34 27)" stroke="#ffda79"><rect x="27" y="17" width="14" height="20" rx="2" fill="#461f32"/>
      <path d="M34 20L38 27L34 34L30 27Z" fill="#ce872b"/></g>
      <rect x="45" y="23" width="12" height="9" rx="2" fill="#c38431" stroke="#ffe8aa"/>
      <circle cx="49" cy="27.5" r="2" fill="#71311a"/>
    </g></svg>`;
  if (Object.values(state.player.cardAlbum || {}).some(entry => entry?.unread)) {
    button.style.boxShadow = 'inset 0 0 12px #ffd058, 0 0 10px #ffc14e';
    button.title += ' · Новые карты';
  }
  button.classList.toggle('has-card-finds', state.player.cardFinds.length > 0);
  button.onclick = () => state.player.cardFinds.length ? cardFinds.show(true) : openMonsterAlbum();
  return button;
}

function openMonsterAlbum(picker = null) {
  if (document.getElementById('monster-album')) return;
  const host = document.createElement('div');
  host.id = 'monster-album';
  document.body.append(host);
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = ALBUM_LAYOUT;
  const find = selector => root.querySelector(selector);
  const cover = find('#cover'), detail = find('#detail'), face = find('.face'), book = find('main');
  const single = matchMedia('(max-width:680px),(max-aspect-ratio:4/5)');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const collection = state.player.cardAlbum || {};
  const decision = document.createElement('div');
  if (picker) {
    find('.album').classList.add('choosing');
    const intent = document.createElement('div');
    intent.className = 'intent';
    intent.textContent = picker.heading;
    const hint = document.createElement('p');
    hint.textContent = picker.hint;
    intent.append(hint);
    find('header').before(intent);
    find('.exit').textContent = 'В мастерскую';
    decision.className = 'decision';
    detail.append(decision);
  }
  const cards = Object.keys(ALBUM_EFFECTS).map(id => ALL_HUNT_MONSTERS.find(m => m.id === id));
  const places = ['Зелёная поляна','Копи','Окраины Ильграда','Чрево зверя'];
  const num = i => String(i+1).padStart(3,'0');
  const pages = Math.ceil(cards.length / 9);
  let page = 0, selected, closing = false;
  find('#score').textContent = 'Собрано ' + cards.filter(m => collection[m.id]).length + ' / ' + cards.length;
  let unread = false;
  for (const entry of Object.values(collection)) {
    if (entry?.unread) { entry.unread = false; unread = true; }
  }
  if (unread) {
    document.querySelectorAll('.album-slot').forEach(slot => slot.replaceWith(createAlbumSlot()));
    saveCurrentSlot();
  }

  function draw(direction = 0) {
    const step = single.matches ? 1 : 2;
    book.replaceChildren();
    for (let j = page; j < page + step; j++) {
      const section = document.createElement('section');
      const first = j*9, end = Math.min(first+9, cards.length);
      const label = first >= end ? 'Конец коллекции' :
        'Карты ' + num(first) + (end-first > 1 ? ' – ' + num(end-1) : '');
      section.innerHTML = `<h2>✧ ${label} ✧</h2><div class="grid"></div><div class="folio">──── ✦ ${j+1} ✦ ────</div>`;
      const grid = section.querySelector('.grid');
      if (first >= end) {
        const mimic = ALL_HUNT_MONSTERS.find(m => m.id === 'shapeshifter');
        grid.innerHTML = `<div class="end"><img alt="" src="${mimic.art}"><span>Перевёртыш</span>
          <small>Вместо собственной карты оставляет<br>случайную карту другого монстра.</small></div>`;
      } else for (let i=first; i<first+9; i++) {
        const m = cards[i];
        if (!m) {
          const blank = document.createElement('div');
          blank.className = 'slot empty';
          blank.style.pointerEvents = 'none';
          grid.append(blank);
          continue;
        }
        const entry = collection[m.id];
        const count = Math.max(0, Math.floor(Number(entry?.count) || 0));
        const button = document.createElement('button');
        button.className = 'slot ' + (!entry ? 'empty' : count ? '' : 'spent');
        button.setAttribute('aria-label', m.name + (entry ? ' ×'+count : ' — не найдена'));
        button.innerHTML = `<img alt="" src="${m.art}"><strong>${entry ? m.name : '№ '+num(i)}</strong>` +
          (entry ? '<i>×'+count+'</i>' : '');
        button.onclick = () => {
          selected = button;
          button.classList.add('chosen');
          face.innerHTML = `<img alt="" style="${!entry ? 'filter:brightness(.16)' : !count ? 'filter:grayscale(1)' : ''}" src="${m.art}">
            <div class="info"><small>№ ${num(i)} · ${places[Math.floor(i/5)]}</small>
            <h3 id="name">${m.name}</h3><p>${ALBUM_EFFECTS[m.id]}</p>
            <small>${entry ? 'В наличии · '+count : 'Ещё не найдена'}</small></div>`;
          if (picker) {
            decision.innerHTML = '<p></p><button class="back">Назад</button>';
            decision.querySelector('p').textContent = count ? picker.warning : 'Нет свободных экземпляров. Выберите другую карту.';
            decision.querySelector('.back').onclick = dismiss;
            if (count) {
              const commit = document.createElement('button');
              commit.className = picker.burn ? 'commit burn' : 'commit';
              commit.textContent = picker.burn ? 'Пожертвовать ×1' : 'Установить ×1';
              commit.onclick = () => {
                if (closing || commit.disabled) return;
                commit.disabled = true;
                if (!picker.commit(m.id)) {
                  decision.querySelector('p').textContent = 'Выбор устарел. Откройте веху заново.';
                  return;
                }
                detail.close();
                closeAlbum();
              };
              decision.append(commit);
            }
          }
          detail.showModal();
          zoom(false);
        };
        grid.append(button);
      }
      book.append(section);
    }
    find('#pages').textContent = step === 1 ? 'Страница '+(page+1)+' из '+pages :
      'Страницы '+(page+1)+'–'+(page+2)+' из '+(pages+pages%2);
    find('#prev').disabled = page === 0;
    find('#next').disabled = page+step >= pages;
    if (direction && !motion.matches) {
      const leaf = direction > 0 ? book.lastChild : book.firstChild;
      leaf.style.transformOrigin = direction > 0 ? 'left' : 'right';
      leaf.animate([{transform:'rotateY('+direction*70+'deg)',opacity:.25},{transform:'none',opacity:1}],
        {duration:380,easing:'ease-out'});
    }
  }

  function turn(direction) {
    const target = page + direction*(single.matches ? 1 : 2);
    if (!detail.open && target >= 0 && target < pages) { page = target; draw(direction); }
  }
  function zoom(reverse) {
    face.getAnimations().forEach(a => a.finish());
    const r = selected.getBoundingClientRect(), f = face.getBoundingClientRect();
    const x = r.x+r.width/2-f.x-f.width/2, y = r.y+r.height/2-f.y-f.height/2;
    return face.animate([{transform:`translate(${x}px,${y}px) scale(${r.width/f.width})`},{transform:'none'}],
      {direction:reverse?'reverse':'normal',duration:motion.matches?0:280,easing:'ease-in-out'});
  }
  async function dismiss() {
    if (closing) return;
    closing = true;
    if (selected.isConnected) await zoom(true).finished;
    detail.close();
    selected.classList.remove('chosen');
    closing = false;
  }
  detail.onclick = e => { if (!face.contains(e.target) && !decision.contains(e.target)) dismiss(); };
  detail.oncancel = e => { e.preventDefault(); dismiss(); };
  function closeAlbum() {
    cover.close();
    single.onchange = null;
    host.remove();
  }
  find('.exit').onclick = closeAlbum;
  find('#prev').onclick = () => turn(-1);
  find('#next').onclick = () => turn(1);
  cover.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'ArrowRight') turn(1);
    if (e.key === 'ArrowLeft') turn(-1);
  };
  let start;
  book.ontouchstart = e => { start = e.touches[0]; };
  book.ontouchend = e => {
    if (!start) return;
    const t = e.changedTouches[0], dx = start.clientX-t.clientX;
    if (Math.abs(dx)>45 && Math.abs(dx)>Math.abs(start.clientY-t.clientY)) {
      if (e.cancelable) e.preventDefault();
      turn(Math.sign(dx));
    }
  };
  single.onchange = () => { if (!single.matches) page -= page%2; draw(); };
  cover.oncancel = e => { e.preventDefault(); closeAlbum(); };
  draw();
  cover.showModal();
}

// Один независимый бросок на убийство. В обычный список drops карты
// не попадают: там действуют множители, дополнительные броски и фильтры.
const ALBUM_DROP_RATE = { normal: 0.000077, ancient: 0.0001, bloody: 0.00013 };
const ALBUM_CARD_IDS = Object.keys(ALBUM_EFFECTS);
const ALBUM_DROP_ICON = `<svg class="svg-icon" width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
  <g transform="rotate(10 12 12)" stroke="#ffda88">
    <rect x="4" y="1" width="16" height="22" rx="2" fill="#38203d"/>
    <rect x="6" y="3" width="12" height="18" rx="1" fill="#57345e"/>
    <path d="M12 5l2 5 3 2-3 2-2 5-2-5-3-2 3-2Z" fill="#f3bd61"/>
  </g></svg>`;

function albumDropRow(monster, unlocked) {
  const rate = ALBUM_DROP_RATE[monster.variantId];
  const mimic = monster.id === 'shapeshifter';
  if (!rate || (!mimic && !Object.hasOwn(ALBUM_EFFECTS, monster.id))) return '';
  const label = mimic ? 'Случайная карта' : 'Карта монстра';
  const percent = (rate * 100).toLocaleString('ru-RU', { maximumFractionDigits: 4 });
  return `<div class="row" title="Сразу в альбом. Бонусы добычи не влияют на шанс.">${ALBUM_DROP_ICON}<span>${label}</span>
    <span class="chance${unlocked ? '' : ' chance-hidden'}">${unlocked ? percent : '???'}%</span></div>`;
}

function rollAlbumCard(monster, expedition = false) {
  if (monster.fled || monster.summoned) return null;
  const rate = ALBUM_DROP_RATE[monster.variantId];
  if (!rate || Math.random() >= rate) return null;
  const id = monster.id === 'shapeshifter'
    ? ALBUM_CARD_IDS[Math.floor(Math.random() * ALBUM_CARD_IDS.length)]
    : monster.id;
  if (!Object.hasOwn(ALBUM_EFFECTS, id)) return null;
  const card = ALL_HUNT_MONSTERS.find(m => m.id === id);
  if (!card) return null;
  const album = state.player.cardAlbum ||= {};
  const repeat = !!album[id];
  const entry = album[id] ||= { count: 0, unread: false };
  entry.count++;
  // Сохраняем место встречи с Перевёртышем, даже если карта из другой локации.
  state.player.cardFinds.push({ id, loc: getMonsterLocation(monster.id), expedition, repeat });
  window.gameSfx?.('rare_card');
  return card;
}
