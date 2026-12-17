// Очередь хранит только уведомления. Сами карты уже зачислены в альбом.
const CARD_FIND_LAYOUT = `<style>
*{box-sizing:border-box}
button{color:inherit;cursor:pointer;font:inherit;touch-action:manipulation;border:0;border-radius:4px;padding:0}
button:focus-visible{outline:2px solid ivory;outline-offset:4px}
button:disabled{cursor:default}
h1,p{margin:0;font-weight:normal}
dialog{font:17px/1.4 Georgia,serif;overscroll-behavior:contain}
dialog{max-width:none;max-height:none;width:100%;height:100%;padding:0;border:0;color:#efe0c7;background:radial-gradient(ellipse at center,#281905aa,#0b080bd9 62%,#060609ee);overflow:auto}
dialog::backdrop{background:#05040a8a;backdrop-filter:blur(4px)}
.scene{min-height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;text-align:center;isolation:isolate;overflow:hidden;padding:26px 12px;position:relative}

.label{display:flex;align-items:center;gap:14px;letter-spacing:4px;color:#f0c27b}
.label:before,.label:after{content:'';width:min(14vw,108px);height:1px;background:linear-gradient(90deg,transparent,#d99544)}
.label:after{transform:rotate(180deg)}

h1{font-size:clamp(30px,min(6vw,6.6vh),60px);line-height:1.13;color:#ffe1a0;text-shadow:0 2px 4px #130a03,0 0 28px #ffa72e60;margin:11px 0 8px}
#sub{color:#d7c6ae;font-size:clamp(15px,2.1vh,19px)}

.stage{width:min(56vw,31vh,270px);aspect-ratio:2/3;position:relative;margin:clamp(26px,4.6vh,52px) 0;perspective:1200px;isolation:isolate}
.stage:before,.stage:after{content:'';position:absolute;inset:-40% -90%;z-index:-1;background:radial-gradient(ellipse,#ffdb86 0%,#ea931c88 28%,#96501b37 46%,transparent 68%);pointer-events:none}
.stage:after{background:repeating-conic-gradient(#ffca610f 0deg,transparent 4deg,transparent 11deg,#ffbb3826 12deg,transparent 13deg);mask-image:radial-gradient(#000 12%,transparent 67%);animation:spin 80s linear infinite}

#flip{width:100%;height:100%;position:relative;border:0;background:none;padding:0;display:block;animation:float 3s ease-in-out infinite}
#rotor{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .85s cubic-bezier(.25,.68,.22,1)}
.turned #rotor{transform:rotateY(180deg)}
.turned #flip{animation:none}

.face{position:absolute;inset:0;backface-visibility:hidden;border-radius:6%;overflow:hidden;border:2px solid #ffd281;box-shadow:0 0 0 3px #714216,0 0 0 4px #f3bf66,0 0 32px #ffae4166,inset 0 0 26px #000;background:radial-gradient(ellipse,#295162,#0c212d 56%,#050f18);display:block}
.back svg{width:100%;height:100%;display:block}
.back:after{content:'';position:absolute;inset:0;background:linear-gradient(115deg,transparent 38%,#fffbda38,transparent 62%);animation:shine 4s infinite}

.front{transform:rotateY(180deg);background:radial-gradient(ellipse,#7a493d,#210f18 68%);outline:1px solid #e8ab57;outline-offset:-7px}
.front img{width:100%;height:89%;object-fit:contain;filter:drop-shadow(0 4px 8px #000)}
.front strong{position:absolute;bottom:0;left:0;width:100%;padding:15% 0 10%;background:linear-gradient(transparent,#140b0afc 47%);font-size:clamp(16px,3vh,25px);color:#ffe2a2;font-weight:normal}
.front small{position:absolute;left:5%;top:4%;color:#ffe1a3;background:#160e0bda;padding:2px 6px;border:1px solid #ab7838;letter-spacing:1px}

.spark{position:absolute;pointer-events:none;color:#ffdd88;text-shadow:0 0 6px #fb3,0 0 15px #f81;animation:rise var(--t) linear infinite;opacity:0}
.burst{animation:burst 1.25s ease-out forwards}

@keyframes rise{0%{transform:translateY(50px) scale(.25)}
35%,72%{opacity:1}
100%{transform:translateY(-100px) scale(.4);opacity:0}
}
@keyframes burst{0%{opacity:1}
100%{opacity:0;transform:translate(var(--x),var(--y)) scale(.2)}
}
@keyframes spin{to{transform:rotate(360deg)}
}
@keyframes shine{0%,30%{transform:translateX(-110%)}
75%,100%{transform:translateX(110%)}
}
@keyframes float{50%{transform:translateY(-7px)}
}

#effect{max-width:460px;margin:0 auto 17px;color:#fae3b1;font-size:18px;text-wrap:balance}
.gold{background:linear-gradient(#ffe5a4,#e2a947 76%,#c88a37);color:#382009;font-weight:bold;min-width:215px;box-shadow:0 0 25px #e4922633,inset 0 0 0 2px #f7d180;border:1px solid #89551a;padding:12px 23px;font-size:18px}
.link{background:none;border:none;color:#d0ba9b;font-size:15px;padding:13px 10px 0}
.link:hover{text-decoration:underline}
#progress{font-size:14px;color:#ffd47e;margin-top:10px}


@media(max-width:640px){
.label{letter-spacing:2px;font-size:11px}
#effect{font-size:16px}
h1{font-size:clamp(26px,7.8vw,40px)}
.scene{padding:19px 12px}
}
@media(prefers-reduced-motion:reduce){
*{animation:none!important;transition:none!important}
.spark{opacity:.55}.burst{display:none}
}
</style>
<dialog id="modal" aria-labelledby="title"><div class="scene">
<div class="label" id="label"></div><h1 id="title"></h1><p id="sub"></p>
<div class="stage" id="stage"><button id="flip" type="button" aria-label="Перевернуть карту"><span id="rotor"><span class="face back"><svg viewBox="0 0 240 360" xmlns="http://www.w3.org/2000/svg"><defs>
<linearGradient id="gold" x2=".28" y2="1"><stop stop-color="#ffe9a7"/><stop offset=".35" stop-color="#ad6926"/><stop offset=".6" stop-color="#fff0b0"/><stop offset="1" stop-color="#c5863a"/></linearGradient>
<pattern id="grid" width="24" height="36" patternUnits="userSpaceOnUse"><path d="M12 0L24 18 12 36 0 18Z" stroke="#abcfcc" stroke-opacity=".16" fill="none"/><circle cx="12" cy="18" r="1" fill="#edc46f66"/></pattern>
<g id="c" stroke="url(#gold)" fill="none"><path d="M5 95V16Q5 5 16 5H110L61 10 39 15 15 39 10 61Z M12 46Q44 41 45 12 M14 76Q16 49 48 43T76 14 M15 83L51 48 92 15" stroke-width="2"/><path d="M13 13L30 15 15 30Z M23 32L35 25 32 37Z M16 52Q40 50 51 24Q49 50 16 52 M48 47Q78 48 80 20Q85 51 48 47" fill="url(#gold)"/></g>
<g id="ray"><path d="M0 -88L12 -13 0 0 -12 -13Z" fill="#86502a" stroke="#ffdc87"/><path d="M0 -88V0L-12 -13Z" fill="url(#gold)"/></g>
<g id="half"><use href="#c"/><use href="#c" transform="translate(240 0) scale(-1 1)"/><path d="M120 10L145 44 120 86 95 44Z M120 27L132 44 120 65 108 44Z M25 178L120 37 215 178" stroke="url(#gold)" fill="none"/><path fill="url(#gold)" d="M120 20L124 40 136 44 124 48 120 70 116 48 104 44 116 40Z"/></g></defs>
<rect width="240" height="360" fill="url(#grid)"/><rect x="11" y="11" width="218" height="338" rx="6" fill="none" stroke="#d79e51"/><use href="#half"/><use href="#half" transform="translate(0 360) scale(1 -1)"/>
<g transform="translate(120 180)"><circle r="93" fill="none" stroke="#c68e4d"/><circle r="84" fill="#0b1c28" stroke="url(#gold)" stroke-width="4"/><circle r="77" stroke="#fac568" stroke-width="5" stroke-dasharray="1 4.04" fill="none"/><circle r="69" fill="#163340" stroke="#e9b55d"/>
<use href="#ray" transform="rotate(0) scale(1)"/><use href="#ray" transform="rotate(22.5) scale(0.54)"/><use href="#ray" transform="rotate(45) scale(0.76)"/><use href="#ray" transform="rotate(67.5) scale(0.54)"/><use href="#ray" transform="rotate(90) scale(1)"/><use href="#ray" transform="rotate(112.5) scale(0.54)"/><use href="#ray" transform="rotate(135) scale(0.76)"/><use href="#ray" transform="rotate(157.5) scale(0.54)"/><use href="#ray" transform="rotate(180) scale(1)"/><use href="#ray" transform="rotate(202.5) scale(0.54)"/><use href="#ray" transform="rotate(225) scale(0.76)"/><use href="#ray" transform="rotate(247.5) scale(0.54)"/><use href="#ray" transform="rotate(270) scale(1)"/><use href="#ray" transform="rotate(292.5) scale(0.54)"/><use href="#ray" transform="rotate(315) scale(0.76)"/><use href="#ray" transform="rotate(337.5) scale(0.54)"/>
<circle r="29" fill="#0d202c" stroke="url(#gold)" stroke-width="3"/><path d="M0 -25L16 0 0 25 -16 0Z" fill="#53bdb3" stroke="#ffdc86" stroke-width="2"/><path d="M0 -23L0 0 -14 0Z" fill="#defff5"/><path d="M0 23V0H14Z" fill="#155d67"/></g></svg></span><span class="face front"><img id="portrait" alt=""><small id="num"></small><strong id="name"></strong></span></span></button></div>
<p id="effect" hidden></p><button class="gold" id="action"></button><button class="link" id="later">Посмотреть позже</button><div id="progress"></div></div></dialog>`;

const cardFinds = (() => {
  const title = document.title;
  let active = null;

  function sync() {
    const n = state.player.cardFinds.length;
    document.title = !n ? title : (n === 1 ? '🃏 Найдена карта!' : '🃏 Новые карты (' + n + ')') + ' — Андервуд';
    const tab = document.querySelector('.tab[data-tab="inventory"]');
    if (tab) {
      if (n) tab.dataset.cards = '✦ ' + n;
      else delete tab.dataset.cards;
    }
    for (const button of document.querySelectorAll('.album-slot')) {
      button.classList.toggle('has-card-finds', n > 0);
    }
    if (active) active.update();
  }

  function show(fromAlbum = false) {
    const queue = state.player.cardFinds;
    if (!queue.length || document.hidden || state.activeSlotIndex == null ||
        document.getElementById('pioneer-reward') ||
        document.getElementById('start-screen')?.classList.contains('active')) return;
    if (active) return;
    const host = document.createElement('div');
    host.id = 'card-find';
    document.body.append(host);
    const root = host.attachShadow({mode:'open'});
    root.innerHTML = CARD_FIND_LAYOUT;
    const $ = id => root.getElementById(id);
    const modal = $('modal'), stage = $('stage');
    const reduced = matchMedia('(prefers-reduced-motion:reduce)').matches;
    let viewed = 0, revealed = false, busy = false;

    function spark(burst) {
      const el = document.createElement('i');
      el.className = burst ? 'spark burst' : 'spark';
      el.textContent = Math.random() < .25 ? '✦' : '•';
      el.setAttribute('aria-hidden', 'true');
      const angle = Math.random() * Math.PI * 2;
      const distance = .6 + Math.random() * .55;
      const x = Math.cos(angle) * distance, y = Math.sin(angle) * distance;
      el.style.left = 50 + x * (burst ? 32 : 90) + '%';
      el.style.top = 50 + y * (burst ? 27 : 51) + '%';
      el.style.fontSize = 7 + Math.random() * 12 + 'px';
      el.style.setProperty('--x', x * 245 + 'px');
      el.style.setProperty('--y', y * 245 + 'px');
      el.style.setProperty('--t', 3 + Math.random() * 4 + 's');
      el.style.animationDelay = (burst ? 0 : -Math.random() * 7) + 's';
      stage.append(el);
      if (burst) setTimeout(() => el.remove(), 1400);
    }
    for (let i = 0; i < 80; i++) spark(false);

    function update() {
      const total = viewed + queue.length;
      const number = revealed ? viewed : viewed + 1;
      $('progress').textContent = total > 1 ? 'Карта ' + number + ' из ' + total : '';
      $('action').textContent = !revealed ? 'Перевернуть карту' : queue.length ? 'Следующая карта'
        : fromAlbum ? 'Открыть альбом' : 'Продолжить';
      $('later').hidden = busy || !queue.length;
    }

    function draw() {
      const item = queue[0];
      const card = ALL_HUNT_MONSTERS.find(m => m.id === item.id);
      revealed = false;
      $('rotor').style.transition = 'none';
      stage.classList.remove('turned');
      void stage.offsetWidth;
      $('rotor').style.transition = '';
      $('name').textContent = card.name;
      $('portrait').src = card.art;
      $('num').textContent = '№ ' + String(ALBUM_CARD_IDS.indexOf(item.id) + 1).padStart(3, '0');
      $('label').textContent = LOCATION_NAMES[item.loc] || 'Андервуд';
      $('title').textContent = 'Невероятная находка!';
      $('sub').textContent = item.expedition ? 'Из экспедиции вы привезли карту монстра.'
        : 'Во время охоты вам выпала карта монстра.';
      $('effect').textContent = ALBUM_EFFECTS[item.id];
      $('effect').hidden = true;
      $('flip').disabled = false;
      update();
      if (!modal.open) modal.showModal();
      $('action').focus({preventScroll:true});
    }

    function close() {
      modal.close();
      host.remove();
      active = null;
    }

    async function proceed() {
      if (busy) return;
      if (revealed) {
        if (queue.length) return draw();
        close();
        if (fromAlbum) openMonsterAlbum();
        return;
      }
      const item = queue[0];
      busy = true;
      $('flip').disabled = true;
      $('later').hidden = true;
      stage.classList.add('turned');
      if (!reduced) await new Promise(resolve => setTimeout(resolve, 370));
      if (!modal.open) return;
      if (!reduced) for (let i = 0; i < 62; i++) spark(true);
      $('title').textContent = 'Карта в альбоме';
      $('sub').textContent = item.repeat ? 'Ещё один экземпляр' : 'Новая находка';
      $('effect').hidden = false;
      if (!reduced) await new Promise(resolve => setTimeout(resolve, 500));
      if (!modal.open) return;
      if (document.hidden || queue !== state.player.cardFinds || queue[0] !== item) return close();
      queue.shift();
      viewed++;
      busy = false;
      revealed = true;
      sync();
      saveCurrentSlot();
      $('action').focus({preventScroll:true});
    }

    active = {update};
    modal.onkeydown = event => event.stopPropagation();
    modal.oncancel = event => {
      event.preventDefault();
      if (!busy) close();
    };
    $('action').onclick = $('flip').onclick = proceed;
    $('later').onclick = close;
    draw();
  }

  function notify() {
    sync();
    show();
  }

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && state.player.cardFinds.length) show();
  });
  return {notify, show};
})();
