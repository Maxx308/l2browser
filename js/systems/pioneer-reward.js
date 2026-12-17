// Компенсация за охоту до появления альбома. Решение сохраняется отдельно для каждого героя.
function grantPioneerReward() {
  const p = state.player;
  if (p.pioneerRewardChecked || !p.classId || state.activeSlotIndex == null) return null;
  const kills = getPlayerKillsTotal();
  const count = Number.isSafeInteger(kills) ? Math.floor(kills / 35000) : 0;
  const cards = [];
  for (let i = 0; i < count; i++) {
    const index = Math.floor(Math.random() * ALBUM_CARD_IDS.length);
    const id = ALBUM_CARD_IDS[index];
    const monster = ALL_HUNT_MONSTERS.find(m => m.id === id);
    cards.push({ id, name: monster.name, art: monster.art, effect: ALBUM_EFFECTS[id],
      n: String(index + 1).padStart(2, '0') });
  }

  // Карты и отметка попадают в один снимок. Повторный вход не зависит от анимации.
  for (const { id } of cards) {
    const entry = p.cardAlbum[id] ||= { count: 0 };
    entry.count++;
    entry.unread = true;
  }
  p.pioneerRewardChecked = true;
  saveCurrentSlot();
  return cards.length ? { kills, cards } : null;
}

const PIONEER_LAYOUT = `<style>
*{box-sizing:border-box}
#reward{position:fixed;inset:0;width:100%;height:100%;max-width:none;max-height:none;margin:0;background:#090609bc;backdrop-filter:blur(4px);border:0;outline:none;color:#f9eacf;font:17px/1.45 Georgia,serif;text-align:center;padding:16px;overscroll-behavior:contain}
#reward[open]{display:flex;overflow:auto}
main{margin:auto}
#reward::backdrop{background:transparent}
button{color:inherit;font:inherit;cursor:pointer;background:none;border:0;padding:0;touch-action:manipulation}
button:focus-visible{outline:2px solid #ffdf97;outline-offset:3px}
main{width:min(920px,100%);min-width:0}
section,#detail{background:radial-gradient(ellipse at 50% 0%,#50332266,transparent 58%),linear-gradient(120deg,#1d1716f7,#0f0d10fc 50%,#1d1513fa);border:1px solid #be904e;outline:1px solid #845a31;outline-offset:-7px;box-shadow:0 12px 70px #000,0 0 0 4px #150f0b,inset 0 0 30px #000;position:relative;padding:32px 38px 29px;border-radius:6px}
.corner{position:absolute;width:62px;left:1px;top:1px;pointer-events:none}
.corner.b{left:auto;right:1px;transform:scaleX(-1)}.corner.c{top:auto;bottom:1px;transform:scaleY(-1)}.corner.d{inset:auto 1px 1px auto;transform:rotate(180deg)}
small,.cap,.number{font: bold 11px/1.4 Georgia;letter-spacing:3px;text-transform:uppercase;color:#d0a76e}
.cap{display:flex;align-items:center;justify-content:center;gap:14px}
.cap:before,.cap:after{content:'';width:90px;height:1px;background:linear-gradient(90deg,transparent,#bc8c49)}
.cap:after{transform:rotate(180deg)}
h1,h2{font-weight:normal;margin:9px 0;line-height:1.1;color:#ffda8b;font-size:clamp(27px,4.4vw,46px);text-shadow:0 2px 6px #000}
p{margin:12px auto;color:#d8cab3;max-width:595px;text-wrap:pretty}
.stats{color:#e4cda9;display:flex;align-items:center;justify-content:center;gap:15px;margin:20px auto 10px;font-size:16px}
.stats b{font-size:21px;color:#ffda8b;font-weight:normal}.stats i{font-size:11px;color:#a9743f}
#slots{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;padding:8px 0 14px;perspective:1200px}
.slot{aspect-ratio: .81;position:relative;display:grid;place-items:center;isolation:isolate;border:1px solid #70513388;border-radius:6px;background:radial-gradient(ellipse,#ad671743,transparent 72%),linear-gradient(#23181360,#120f10);transition:.24s;min-width:0}
.slot:hover,.slot:focus-visible{border-color:#e1ae5e;box-shadow:0 0 19px #fd932026,inset 0 0 24px #f8911924;transform:translateY(-4px)}
.slot:before{content:'✦';position:absolute;top:2%;color:#95703d}
.chest{width:98%;filter:drop-shadow(0 10px 6px #000);margin-top:-3%}
.number{position:absolute;bottom:5%;font-size:13px;color:#ddaf70;letter-spacing:2px}
.lid{transform-origin:50% 29%;transition:transform .32s ease-in}
.opening .lid{transform:translateY(-13px) scaleY(.65)}
.opening:after{content:'';position:absolute;inset:0;background:radial-gradient(ellipse,#fff,#ffbf49aa 24%,transparent 65%);animation:flash .65s both;pointer-events:none}
@keyframes flash{0%{opacity:0;transform:scale(.3)}65%{opacity:1}100%{opacity:0;transform:scale(1.7)}}
.star{position:absolute;width:3px;height:3px;box-shadow:0 0 7px #ffae00;background:#ffdd85;border-radius:50%;pointer-events:none;animation:float 3s infinite both}
@keyframes float{0%{opacity:0}50%{opacity:1}100%{transform:translateY(-60px);opacity:0}}
.card{position:absolute;inset:0;display:grid;grid-template-rows:1fr auto;align-items:center;justify-items:center;border:2px ridge #d4ae69;border-radius:5px;background:radial-gradient(ellipse,#70513a,#2a2120 63%,#171217);box-shadow:inset 0 0 0 3px #241711,inset 0 0 0 4px #8f693e;animation:reveal .55s both}
@keyframes reveal{from{transform:rotateY(95deg) scale(.5);filter:brightness(3)}to{transform:none;filter:none}}
.card img{width:93%;height:100%;position:absolute;inset:3% 3.5% auto;height:76%;object-fit:contain;filter:drop-shadow(0 4px 5px #100a07)}
.card strong{grid-row:2;font-weight:normal;font-size:clamp(14px,1.8vw,19px);color:#ffe0a2;background:linear-gradient(90deg,transparent,#120f0e 15% 85%,transparent);width:95%;padding:5px 0 8px;line-height:1.1;margin-bottom:3%;border-top:1px solid #956b3c}
.card sup{position:absolute;left:7px;top:7px;font:12px Georgia;background:#1a110ce6;border:1px solid #996f3c;color:#ffdd95;padding:3px 7px}
#note{color:#c4aa85;font-size:15px;min-height:22px;margin:1px 0 17px}
.actions{display:flex;justify-content:center;gap:14px}
.btn{padding:12px 24px;min-width:190px;background:linear-gradient(#453225,#231910);border:1px solid #af8146;border-radius:4px;color:#f9d99d;box-shadow:inset 0 0 0 3px #291b10,0 3px 6px #0009;font-size:18px}
.primary{background:linear-gradient(#ffdf94,#dca14a 65%,#c38535);color:#321e0c;border-color:#ffe7ab;box-shadow:inset 0 0 0 3px #935c2488,0 0 17px #e995222b;font-weight:bold}
.btn:hover{filter:brightness(1.16)}button:disabled{pointer-events:none;opacity:.65}
#detail{position:fixed;width:min(380px,92vw);color:#f7dcb1;padding:26px 26px 30px;background:radial-gradient(ellipse at top,#453124,#130e0c 80%)}
#detail::backdrop{background:#050304ca;backdrop-filter:blur(4px)}
#detail img{width:100%;height:min(33vh,260px);object-fit:contain;filter:drop-shadow(0 0 22px #ffc16c44);animation:reveal .45s}
#detail p{font-size:16px}#detail h2{font-size:30px}
#close{position:absolute;top:9px;right:10px;color:#e3ba7b;width:38px;height:38px;font-size:26px}
[hidden]{display:none!important}
@media(max-width:680px){
#reward{padding:12px 10px}section{padding:23px 15px 20px}.corner{width:34px}.cap{font-size:10px;letter-spacing:2px;gap:6px}.cap:before,.cap:after{width:26px}h1{font-size:clamp(24px,6.6vw,36px)}p{font-size:14px;margin:9px auto}.stats{gap:7px;font-size:13px;margin:10px 0 4px;flex-wrap:wrap}.stats b{font-size:16px}
#slots{grid-template-columns:repeat(2,1fr);gap:8px;max-width:400px;margin:auto;padding-bottom:8px}.slot{aspect-ratio:1.05}.number{font-size:11px;bottom:3%}.chest{width:80%}.card img{height:71%}.actions{gap:8px}.btn{padding:11px 6px;min-width:0;font-size:15px;flex:1}#note{font-size:13px;margin-bottom:11px}#detail .btn{width:100%}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
#slots{display:flex;flex-wrap:wrap;justify-content:center}
.slot{width:calc((100% - 42px)/4)}
@media(max-width:680px){.slot{width:calc((100% - 8px)/2)}}
#reward:focus{outline:none}
</style>
<dialog id="reward" aria-labelledby="heading"><main><section id="panel">
<div class="cap">Андервуд</div>
<h1 id="heading">Награда первопроходцам</h1>
<p><span id="hero"></span>, спасибо за охоту в Андервуде до появления карт монстров!<br>За каждые 35 000 убийств тебя ждёт сундук со случайной картой.</p>
<div class="stats"><span>Монстров убито <b id="kills"></b></span><i>◆</i><span>Сундуков <b id="count"></b></span></div>
<div id="slots"></div><div id="note" role="status"></div>
<div class="actions"><button id="one" class="btn primary">Открыть сундук</button><button id="all" class="btn">Открыть все</button></div>
</section>
</main>
<dialog id="detail"><button id="close" aria-label="Закрыть">×</button><small id="caption"></small><img id="portrait" alt=""><h2 id="name"></h2><p id="effect"></p><button id="ok" class="btn primary">Продолжить</button></dialog></dialog>`;
const PIONEER_CHEST = `<svg viewBox="0 0 200 162" class="chest" aria-hidden="true">
<defs>
<linearGradient id="gold" x2="0" y2="1"><stop stop-color="#ffe7a2"/><stop offset=".18" stop-color="#d89c42"/><stop offset=".5" stop-color="#764321"/><stop offset=".77" stop-color="#ffce71"/><stop offset="1" stop-color="#86501f"/></linearGradient>
<linearGradient id="wood" x2="0" y2="1"><stop stop-color="#461411"/><stop offset=".32" stop-color="#af4522"/><stop offset=".6" stop-color="#6c1b13"/><stop offset="1" stop-color="#29100e"/></linearGradient>
<linearGradient id="gem" x2=".8" y2="1"><stop stop-color="white"/><stop offset=".25" stop-color="#95fff6"/><stop offset=".52" stop-color="#0b9fbb"/><stop offset="1" stop-color="#0a2146"/></linearGradient></defs>
<ellipse fill="#090404" cx="100" cy="142" rx="82" ry="7"/>
<g stroke="#28150e" stroke-width="2" fill="url(#gold)" stroke-linejoin="round">
<path d="M24 128h26v17H25zM150 128h26v17h-25z"/>
<path fill="url(#wood)" d="M20 78h160l-5 60H25Z"/>
<path d="M24 104h152M24 120h152" stroke="#35120a"/>
<path d="M19 80h14l4 55H23Zm162 0h-14l-4 55h14Z"/>
<path d="M21 129h158l-2 12H23z"/>
<path d="M48 80h17l2 58H50zm87 0h17l-2 58h-17z"/>
<path fill="#180b0b" d="M20 81q75-25 160 0l-5 11H25z"/>
<path fill="#ffc451" d="M29 81q13-19 25-6 14-18 25-5 9-16 29-8 9-6 22 3 21-4 33 16Z"/>
<g class="lid"><path d="M16 79Q18 32 41 26Q100 19 159 26Q182 32 184 79Z"/>
<path fill="url(#wood)" d="M25 75Q26 39 44 31Q100 25 156 31Q174 39 175 75Z"/>
<path fill="none" stroke="#320e08" d="M29 51Q100 46 171 51M26 65Q100 62 174 65"/>
<path d="M41 76Q41 43 50 24L70 22Q60 40 61 76ZM159 76Q159 43 150 24L130 22Q140 40 139 76Z"/>
<path d="M15 71Q100 68 185 71V83H15Z"/>
<path d="M75 41l25-13 25 13-25-3Z"/>
</g>
<path d="M17 84h166v10H17Z"/>
<path d="M21 94l22 4-9 10-10 13zm158 0-22 4 9 10 10 13z"/>
<path d="M70 74l18-7 12-13 12 13 18 7-7 12 1 17-24 19-24-19 1-17z"/>
<path fill="#371e14" stroke="#ffc96b" d="M100 65l18 13-2 22-16 13-16-13-2-22Z"/>
<path stroke="#e8b254" stroke-width="3" fill="url(#gem)" d="M100 70l12 16-12 20-12-20Z"/>
<path fill="#eaffff" stroke="none" d="M100 74l-2 12-6 1Z"/>
</g>
<g fill="#ffe198" stroke="#502410" stroke-width="1.7"><circle cx="57" cy="35" r="3"/><circle cx="52" cy="60" r="3"/><circle cx="58" cy="110" r="3"/><circle cx="143" cy="35" r="3"/><circle cx="148" cy="60" r="3"/><circle cx="142" cy="110" r="3"/><circle cx="31" cy="134" r="3"/><circle cx="169" cy="134" r="3"/><circle cx="26" cy="77" r="3"/><circle cx="174" cy="77" r="3"/></g></svg>`;

function showPioneerReward({ kills, cards }, onFinish) {
  const host = document.createElement('div');
  host.id = 'pioneer-reward';
  document.body.append(host);
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = PIONEER_LAYOUT;
  const $ = id => root.getElementById(id);
  const buttons = [];
  const drops = cards.map(() => null);
  const numbers = ['I','II','III','IV','V','VI','VII','VIII','IX','X'];
  let busy = false;
  $('hero').textContent = state.player.name;
  $('kills').textContent = kills.toLocaleString('ru-RU');
  $('count').textContent = cards.length;
  $('reward').addEventListener('keydown', e => e.stopPropagation());
  function finish() {
    if (!$('reward').open) return;
    $('reward').close();
    host.remove();
    onFinish();
  }
  $('reward').addEventListener('cancel', event => {
    event.preventDefault();
    finish();
  });
  for(let c of ['a','b','c','d'])$('panel').insertAdjacentHTML('beforeend','<svg class="corner '+c+'" viewBox="0 0 62 62"><path fill="none" stroke="#dcaf66" d="M3 56V3h53L36 8H8v28L3 56M8 32l11-13L32 8M11 11l4 4-4 4-4-4Z"/><path fill="#ffe3a1" d="M21 13l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z"/></svg>');

  cards.forEach((card, i) => {
    const b = document.createElement('button');
    b.className = 'slot';
    b.setAttribute('aria-label', 'Открыть сундук ' + (i + 1));
    b.innerHTML = PIONEER_CHEST.replaceAll('id="', 'id="c' + i).replaceAll('url(#', 'url(#c' + i)
      + '<span class="number">' + (numbers[i] || i + 1) + '</span>';
    for (let k = 0; k < 11; k++) {
      const spark = document.createElement('i');
      spark.className = 'star';
      spark.style.cssText = 'left:' + (10 + Math.random()*80) + '%;top:' + (27 + Math.random()*55) + '%;animation-delay:-' + Math.random()*3 + 's';
      b.append(spark);
    }
    b.onclick = () => drops[i] ? inspect(i) : reveal([i], true);
    buttons.push(b);
    $('slots').append(b);
  });

  function update() {
    const n = drops.filter(Boolean).length;
    const left = cards.length - n;
    $('note').textContent = !left ? 'В альбоме ' + n + ' из ' + n + '. Нажми на карту, чтобы прочитать её эффект.'
      : n ? 'Открыто ' + n + ' из ' + cards.length : left === 1 ? 'Нажми на сундук, чтобы увидеть карту.' : 'Выбери сундук или открой все сразу';
    $('one').textContent = !left ? 'Завершить' : left === 1 && n ? 'Открыть последний' : 'Открыть сундук';
    $('all').hidden = left < 2;
    $('all').textContent = n ? 'Открыть остальные' : 'Открыть все';
    $('one').disabled = $('all').disabled = busy;
  }

  const wait = ms => new Promise(resolve => setTimeout(resolve, matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : ms));
  async function reveal(ids, single) {
    if (busy) return;
    busy = true;
    update();
    $('note').textContent = 'Открываем…';
    await Promise.all(ids.map(async (i, k) => {
      await wait(k * Math.min(300, 1500 / ids.length));
      const b = buttons[i];
      b.classList.add('opening');
      await wait(420);
      const c = drops[i] = cards[i];
      b.innerHTML = '<span class="card"><img alt="" src="' + c.art + '"><sup>№ ' + c.n + '</sup><strong>' + c.name + '</strong></span>';
      b.setAttribute('aria-label', c.name + ' — посмотреть эффект');
      await wait(420);
      b.classList.remove('opening');
    }));
    busy = false;
    update();
    if (single && $('reward').open) inspect(ids[0]);
  }

  function inspect(i) {
    if (busy) return;
    const c = drops[i];
    const qty = drops.filter(d => d?.id === c.id).length;
    $('caption').textContent = 'В альбоме · № ' + c.n + (qty > 1 ? ' · ×' + qty : '');
    $('portrait').src = c.art;
    $('name').textContent = c.name;
    $('effect').textContent = c.effect;
    $('detail').showModal();
  }

  $('one').onclick = () => {
    const i = drops.indexOf(null);
    if (i < 0) finish();
    else reveal([i], true);
  };
  $('all').onclick = () => reveal(drops.flatMap((card, i) => card ? [] : [i]), false);
  $('close').onclick = $('ok').onclick = () => $('detail').close();
  update();
  $('reward').showModal();
}
