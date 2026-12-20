// Кадры утверждённых превью. Запуск и пауза слоёв — в hunt-reward-motion.js.

const huntSilkwormArt = (() => {
  const width = 400;
  const height = 500;
  const tau = 2 * Math.PI;
  const distortionStrength = .1;

  const scenes = {
    morning: {
      rgb: '255,193,70', head: .30, phase: 0, cycle: 4.6, sway: 22, effect: morningLight,
      eyes: [[.181,.45,9],[.35,.446,13]],
      claws: [[.23,.627,.53],[.409,.676,.27],[.544,.704,.27],[.66,.73,.22],[.773,.751,.12],[.866,.763,.14]]
    },
    moon: {
      rgb: '125,190,255', head: .27, phase: 2, cycle: 5.8, sway: 19, effect: moonLight,
      eyes: [[.145,.534,9],[.327,.522,14]],
      claws: [[.273,.77,.56],[.409,.791,.48],[.533,.785,.29],[.606,.77,.30],[.699,.755,.30],[.76,.745,.23]]
    },
    red: {
      rgb: '255,65,42', head: .29, phase: .8, cycle: 4.2, sway: 27, effect: crimsonLight,
      eyes: [[.176,.438,9],[.34,.427,14]],
      claws: [[.259,.705,.40],[.382,.738,.34],[.506,.767,.45],[.63,.798,.34],[.747,.826,.25],[.865,.858,.18]]
    }
  };

  function createCanvas() {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    return canvas;
  }

  function glow(ctx, x, y, radius, rgb, opacity) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, 'rgba(' + rgb + ',' + opacity + ')');
    gradient.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function drawLiving({art, ctx, scene, layer, layerCtx}, seconds) {
    if (!art.complete || !art.naturalWidth) return;
    const t = seconds * tau / scene.cycle + scene.phase;
    const {head, sway, rgb, effect} = scene;
    const attack = effect === crimsonLight ? Math.max(0, Math.sin(t)) ** 9 : 0;
    const ready = effect === crimsonLight ? Math.max(0, Math.sin(t + .9)) ** 5 : 0;
    const lift = .60 * Math.sin(t) + .23 * Math.sin(2 * t + .7) + .95 * attack - .47 * ready;
    const zoom = 1.055 + .033 * attack * distortionStrength;
    const croppedWidth = art.naturalWidth / zoom;
    const croppedHeight = art.naturalHeight / zoom;
    const offsetX = (art.naturalWidth - croppedWidth) * (.5 + .29 * Math.cos(t) * distortionStrength);
    const offsetY = (art.naturalHeight - croppedHeight) * .5;
    const strip = 8;

    function verticalCrop(x) {
      const nearHead = Math.exp(-((x / width - head) ** 2) / .0625);
      const rise = sway * lift * nearHead * distortionStrength;
      const top = Math.max(0, offsetY + rise / height * croppedHeight * .65);
      const bottom = Math.min(art.naturalHeight, offsetY + croppedHeight - rise / height * croppedHeight * .28);
      return [top, bottom - top];
    }

    function horizontalCrop(y) {
      const level = y / height;
      const ease = Math.sin(Math.PI * level);
      const feelers = 1 - Math.min(1, level * 1.4);
      const shift = (Math.sin(t - 2 * level) * 17 + Math.sin(2 * t - level) * 12 * feelers
        + 27 * attack - 13 * ready) * ease * distortionStrength;
      const margin = Math.abs(shift) + 1;
      return [margin + shift, width - 2 * margin];
    }

    for (let x = 0; x < width; x += strip) {
      const [top, sourceHeight] = verticalCrop(x);
      layerCtx.drawImage(art, offsetX + x / width * croppedWidth, top,
        strip / width * croppedWidth, sourceHeight, x, 0, strip, height);
    }

    ctx.globalCompositeOperation = 'source-over';
    for (let y = 0; y < height; y += strip) {
      const [left, sourceWidth] = horizontalCrop(y);
      const bandHeight = Math.min(height - y, strip);
      ctx.drawImage(layer, left, y, sourceWidth, bandHeight, 0, y, width, bandHeight);
    }

    function project([sourceX, sourceY]) {
      const layerX = (sourceX * art.naturalWidth - offsetX) / croppedWidth * width;
      const [top, sourceHeight] = verticalCrop(Math.floor(layerX / strip) * strip);
      const y = (sourceY * art.naturalHeight - top) / sourceHeight * height;
      const [left, sourceWidth] = horizontalCrop(Math.floor(y / strip) * strip);
      return [(layerX - left) / sourceWidth * width, y];
    }

    ctx.globalCompositeOperation = 'screen';
    effect(ctx, t, rgb, attack, seconds);
    lightEyesAndClaws(ctx, scene, project, seconds);
    ctx.globalCompositeOperation = 'source-over';
  }

  function lightEyesAndClaws(ctx, {rgb, eyes, claws}, project, seconds) {
    const beat = seconds % 4.8;
    const flash = Math.exp(-(((beat - .52) / .40) ** 2));
    for (const eye of eyes) {
      const [x, y] = project(eye);
      const iris = eye[2];
      glow(ctx, x, y, iris * 6, rgb, .08 + .88 * flash);
      glow(ctx, x, y, iris * 2.9, rgb, .1 + .89 * flash);
      glow(ctx, x, y, iris * 1.65, '255,251,236', flash);
      glow(ctx, x, y, iris, '255,255,255', flash);
      if (flash > .18) {
        ctx.save();
        ctx.translate(x, y);
        ctx.scale(2.8, .17);
        glow(ctx, 0, 0, iris * 1.5, rgb, flash);
        glow(ctx, 0, 0, iris, '255,255,255', flash * .9);
        ctx.restore();
      }
    }

    claws.forEach((claw, index) => {
      const peak = 1.25 + index * .43;
      const elapsed = Math.abs(beat - peak);
      if (elapsed >= .215) return;
      const charge = Math.cos(elapsed / .215 * Math.PI / 2) ** .75;
      const [x, y] = project(claw);
      glow(ctx, x, y, 54, rgb, .94 * charge);
      glow(ctx, x, y, 26, rgb, .92 * charge);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(claw[2]);
      ctx.scale(.53, 1.55);
      glow(ctx, 0, 0, 28, rgb, charge);
      glow(ctx, 0, 0, 17, '255,243,215', charge);
      glow(ctx, 0, 0, 10, '255,255,255', charge);
      ctx.restore();
    });
  }

  function lightRay(ctx, x, y, endX, endY, span, rgb, opacity) {
    const ray = ctx.createLinearGradient(x, y, endX, endY);
    ray.addColorStop(0, 'rgba(' + rgb + ',0)');
    ray.addColorStop(.35, 'rgba(' + rgb + ',' + opacity + ')');
    ray.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(x - 10, y);
    ctx.lineTo(endX - span, endY);
    ctx.lineTo(endX + span, endY);
    ctx.lineTo(x + 10, y);
    ctx.fill();
  }

  function silkPulse(ctx, [x0, y0, bendX, bendY, x1, y1], progress, rgb, strength) {
    const tail = Math.max(0, progress - .34);
    const point = u => [
      ((1 - u) ** 2 * x0 + 2 * u * (1 - u) * bendX + u ** 2 * x1) * width,
      ((1 - u) ** 2 * y0 + 2 * u * (1 - u) * bendY + u ** 2 * y1) * height
    ];
    const b = point(progress);
    for (let index = 0; index <= 12; index++) {
      const amount = index / 12;
      const [x, y] = point(tail + (progress - tail) * amount);
      glow(ctx, x, y, 2 + 8 * amount, rgb, strength * amount * .52);
    }
    glow(ctx, ...b, 12, rgb, strength * .78);
    glow(ctx, ...b, 3, '255,249,229', strength);
  }

  function motes(ctx, seconds, rgb, count, speed, size) {
    for (let index = 0; index < count; index++) {
      const travel = (seconds * speed * (1 + .12 * (index % 5)) + index * .3819) % 1;
      const x = (((index * .618) % 1) * 1.24 - .12) * width + 31 * travel + 9 * Math.sin(index + seconds * 2);
      const y = height * (.96 - travel * .87);
      const opacity = (.29 + .22 * (index % 3)) * Math.sin(travel * Math.PI);
      const radius = size + index % 4;
      glow(ctx, x, y, radius * 2.1, rgb, opacity * .48);
      glow(ctx, x, y, radius * .65, rgb, opacity);
    }
  }

  function morningLight(ctx, t, rgb, attack, seconds) {
    const sun = .5 + .5 * Math.sin(t);
    glow(ctx, 346, 59, 208, rgb, .21 + .26 * sun);
    lightRay(ctx, 356, -35, 64 + 50 * Math.sin(t), 375, 51, rgb, .12 + sun * .16);
    lightRay(ctx, 384, -12, 145 + 64 * Math.cos(t), 317, 32, rgb, .12 + sun * .17);
    silkPulse(ctx, [.99,.24,.77,.46,.43,.37], (seconds / 2.3) % 1, rgb, .72);
    silkPulse(ctx, [.08,.64,.32,.66,.67,.82], (seconds / 2.7 + .4) % 1, rgb, .65);
    motes(ctx, seconds, rgb, 23, .24, 3);
  }

  function moonLight(ctx, t, rgb, attack, seconds) {
    glow(ctx, 326, 30, 120, rgb, .23 + .17 * (.5 + .5 * Math.sin(t)));
    ctx.save();
    ctx.scale(1, .23);
    for (let index = 0; index < 3; index++) {
      const progress = (seconds / (4.5 + index) + index / 3) % 1;
      glow(ctx, -157 + progress * 700, (361 + index * 38) / .23, 176, rgb, .42 * Math.sin(progress * Math.PI));
    }
    ctx.restore();
    silkPulse(ctx, [.55,.18,.84,.23,.98,.49], (seconds / 2.45) % 1, rgb, .83);
    silkPulse(ctx, [.98,.67,.79,.84,.57,.92], (seconds / 2.9 + .5) % 1, rgb, .87);
    motes(ctx, seconds, rgb, 16, .16, 3.6);
  }

  function crimsonLight(ctx, t, rgb, attack, seconds) {
    glow(ctx, 324, 137, 166, rgb, .11 + .39 * attack);
    const run = (seconds / 1.65) % 1;
    const intensity = .54 + .46 * attack;
    silkPulse(ctx, [.47,.32,.82,.37,.99,.06], run, rgb, intensity);
    silkPulse(ctx, [.61,.43,.90,.40,1,.29], (run + .23) % 1, rgb, intensity);
    silkPulse(ctx, [.64,.53,.90,.44,1,.43], (run + .46) % 1, rgb, intensity);
    motes(ctx, seconds, rgb, 25, .36, 3.5 + 2 * attack);
  }

  return (variant, image) => {
    const canvas = createCanvas();
    const layer = createCanvas();
    const card = {art: image, ctx: canvas.getContext('2d'), scene: scenes[{normal: 'morning', ancient: 'moon', bloody: 'red'}[variant]], layer, layerCtx: layer.getContext('2d')};
    return {canvas, frame: seconds => drawLiving(card, seconds * .7)};
  };
})();

const huntEntArt = (() => {
  const width = 450;
  const height = 562;
  const tau = 2 * Math.PI;
  const cycle = 7.2;

  const scenes = {
    oak: {
      light: '182,243,92', eye: '255,192,56', leaf: '222,222,100',
      eyes: [[.368,.200],[.432,.190]],
      tracks: [
        [[.49,.30],[.63,.32],[.74,.38],[.80,.46],[.74,.50]],
        [[.44,.40],[.40,.49],[.35,.61],[.29,.77],[.17,.85]],
        [[.57,.56],[.57,.64],[.60,.75],[.66,.83],[.84,.87]]
      ],
      fingertips: [[.633,.454],[.700,.440],[.764,.465],[.773,.508]],
      forest: [[.082,.407,.082,.177,12], [.951,.520,.054,.145,10], [.953,.714,.054,.098,8]],
      air: 'foliage'
    },
    lichen: {
      light: '114,199,255', eye: '140,211,255', leaf: '150,197,220',
      eyes: [[.358,.190],[.410,.183]],
      tracks: [
        [[.29,.38],[.22,.49],[.14,.58],[.091,.66],[.076,.74]],
        [[.66,.31],[.77,.39],[.84,.50],[.846,.61],[.813,.70]],
        [[.48,.56],[.53,.67],[.53,.76],[.59,.85],[.74,.91]]
      ],
      fingertips: [[.722,.701],[.772,.747],[.818,.769],[.878,.770],[.911,.744]],
      forest: [[.088,.365,.087,.166,11], [.953,.323,.055,.138,9], [.148,.865,.117,.063,7]],
      air: 'mist'
    },
    thorns: {
      light: '255,61,29', eye: '255,43,22', leaf: '239,69,36',
      eyes: [[.356,.242],[.417,.236]],
      tracks: [
        [[.45,.30],[.56,.34],[.69,.37],[.80,.43],[.84,.53],[.82,.63]],
        [[.33,.34],[.25,.44],[.17,.53],[.10,.63],[.08,.71]],
        [[.45,.24],[.53,.17],[.56,.11],[.65,.095],[.79,.13]]
      ],
      fingertips: [[.674,.697],[.736,.774],[.812,.800],[.894,.785],[.950,.735]],
      forest: [[.077,.363,.077,.147,14], [.966,.333,.052,.142,12], [.085,.847,.081,.055,8]],
      air: 'embers'
    }
  };

  function makeCanvas(canvasWidth, canvasHeight) {
    const canvas = document.createElement('canvas');
    canvas.width = canvasWidth;
    canvas.height = canvasHeight;
    canvas.setAttribute('aria-hidden', 'true');
    return canvas;
  }

  function makeForestPatch([centerX, centerY, radiusX, radiusY, amplitude], index) {
    const left = Math.max(0, Math.floor((centerX - radiusX) * width));
    const top = Math.floor((centerY - radiusY) * height);
    const patchWidth = Math.min(width, Math.ceil((centerX + radiusX) * width)) - left;
    const patchHeight = Math.ceil((centerY + radiusY) * height) - top;
    const mask = makeCanvas(patchWidth, patchHeight);
    const maskCtx = mask.getContext('2d');
    maskCtx.translate(centerX * width - left, centerY * height - top);
    maskCtx.scale(radiusX * width, radiusY * height);
    const edge = maskCtx.createRadialGradient(0, 0, 0, 0, 0, 1);
    edge.addColorStop(0, '#fff');
    edge.addColorStop(.36, '#fff');
    edge.addColorStop(1, '#fff0');
    maskCtx.fillStyle = edge;
    maskCtx.fillRect(-1, -1, 2, 2);
    const layer = makeCanvas(patchWidth, patchHeight);
    return {left, top, patchWidth, patchHeight, mask, layer, ctx: layer.getContext('2d'), amplitude, phase: index * 1.7};
  }

  function swayForest({forestCtx, image, patches}, seconds) {
    forestCtx.clearRect(0, 0, width, height);
    const scaleX = image.naturalWidth / width;
    const scaleY = image.naturalHeight / height;
    for (const {left, top, patchWidth, patchHeight, mask, layer, ctx, amplitude, phase} of patches) {
      const gust = .74 * Math.sin(seconds * 1.12 + phase) + .26 * Math.sin(seconds * 2.6 + phase);
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, patchWidth, patchHeight);
      for (let y = 0; y < patchHeight; y += 8) {
        const bandHeight = Math.min(8, patchHeight - y);
        const crownSway = amplitude * gust * (1 - y / patchHeight) ** 1.25;
        const sourceX = Math.max(0, Math.min(width - patchWidth, left - crownSway));
        ctx.drawImage(image, sourceX * scaleX, (top + y) * scaleY, patchWidth * scaleX,
          bandHeight * scaleY, 0, y, patchWidth, bandHeight);
      }
      ctx.globalCompositeOperation = 'destination-in';
      ctx.drawImage(mask, 0, 0);
      forestCtx.drawImage(layer, left, top);
    }
  }

  function glow(ctx, x, y, radius, rgb, opacity) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
    gradient.addColorStop(0, 'rgba(' + rgb + ',' + opacity + ')');
    gradient.addColorStop(.32, 'rgba(' + rgb + ',' + opacity * .39 + ')');
    gradient.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
  }

  function wave(time, peak, spread) {
    return Math.exp(-(((time - peak) / spread) ** 2));
  }

  function lightEyes(ctx, scene, time) {
    const flash = wave(time, .75, .50) + .18 * wave(time, 4.85, .38);
    for (const [x, y] of scene.eyes) {
      const px = x * width;
      const py = y * height;
      glow(ctx, px, py, 63, scene.eye, .64 * flash);
      glow(ctx, px, py, 23, scene.eye, .24 + .75 * flash);
      glow(ctx, px, py, 9, '255,251,226', .08 + .90 * flash);
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(2.5, .16);
      glow(ctx, 0, 0, 16, scene.eye, flash * .85);
      ctx.restore();
    }
  }

  function runThroughBark(ctx, path, progress, rgb) {
    const intervals = path.length - 1;
    for (let i = 0; i <= 36; i++) {
      const sample = i / 36;
      const opacity = wave(progress, sample, .13) * Math.sin(Math.PI * sample);
      if (opacity < .04) continue;
      const segment = Math.min(intervals - 1, Math.floor(sample * intervals));
      const mix = sample * intervals - segment;
      const [x0,y0] = path[segment];
      const [x1,y1] = path[segment + 1];
      const x = (x0 + (x1 - x0) * mix) * width;
      const y = (y0 + (y1 - y0) * mix) * height;
      glow(ctx, x, y, 18, rgb, opacity * .47);
      glow(ctx, x, y, 4.3, rgb, opacity * .74);
    }
  }

  function lightHands(ctx, scene, time) {
    scene.fingertips.forEach(([x, y], index) => {
      const flash = wave(time, 2.75 + index * .41, .17);
      if (flash < .04) return;
      glow(ctx, x * width, y * height, 34, scene.light, .84 * flash);
      glow(ctx, x * width, y * height, 7, '255,248,229', .87 * flash);
    });
  }

  function drawAtmosphere(ctx, {air, light, leaf}, seconds) {
    const mist = air === 'mist';
    const embers = air === 'embers';
    if (mist) {
      ctx.save();
      ctx.scale(1, .23);
      for (let i = 0; i < 4; i++) {
        const track = (seconds * .10 + i * .27) % 1;
        glow(ctx, -190 + track * 850, (376 + 41 * i) / .23, 213, light, .53 * Math.sin(Math.PI * track));
      }
      ctx.restore();
    }

    for (let i = 0; i < 27; i++) {
      const speed = (mist ? .12 : .16) + .025 * (i % 5);
      const travel = (seconds * speed + i * .618) % 1;
      const drift = embers ? 160 : 98;
      const x = ((i * .38197 % 1) * 1.22 - .14) * width + drift * travel + 19 * Math.sin(travel * tau + i);
      const y = (mist || (embers && i % 3 !== 0) ? 1 - travel * .91 : .07 + travel * .89) * height;
      const alpha = Math.sin(travel * Math.PI);
      if (mist || (embers && i % 3 !== 0)) {
        glow(ctx, x, y, 6 + i % 4, light, .71 * alpha);
        glow(ctx, x, y, 2.3 + i % 3, '255,248,205', .76 * alpha);
      } else {
        const size = 5 + i % 6;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(i + travel * tau * 2);
        const breadth = 3 + i % 4;
        ctx.fillStyle = 'rgba(' + leaf + ',' + .76 * alpha + ')';
        ctx.beginPath();
        ctx.moveTo(-size, 0);
        ctx.quadraticCurveTo(-size * .45, -breadth * 1.7, size, -1);
        ctx.quadraticCurveTo(size * .2, breadth * 1.5, -size, 0);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function render(card, seconds) {
    const {ctx, scene} = card;
    const time = seconds % cycle;
    ctx.clearRect(0, 0, width, height);
    swayForest(card, seconds);
    ctx.drawImage(card.forest, 0, 0);
    drawAtmosphere(ctx, scene, seconds);
    lightEyes(ctx, scene, time);
    scene.tracks.forEach((path, index) => runThroughBark(ctx, path, (time - 1.25 - index * .26) / 1.92, scene.light));
    lightHands(ctx, scene, time);
  }

  return (variant, image) => {
    const canvas = makeCanvas(width, height);
    const forest = makeCanvas(width, height);
    const scene = scenes[{normal: 'oak', ancient: 'lichen', bloody: 'thorns'}[variant]];
    const card = {image, scene, ctx: canvas.getContext('2d'), forest, forestCtx: forest.getContext('2d'), patches: scene.forest.map(makeForestPatch)};
    return {canvas, frame: seconds => render(card, seconds)};
  };
})();

const huntPortraitArt = (() => {
  function createCanvas(w, h) {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    canvas.setAttribute('aria-hidden', 'true');
    return canvas;
  }

  function createPatch({x, y, rx, ry, direction, motion}, width, height) {
    const left = Math.max(0, Math.floor((x - rx) * width));
    const top = Math.max(0, Math.floor((y - ry) * height));
    const w = Math.min(width, Math.ceil((x + rx) * width)) - left;
    const h = Math.min(height, Math.ceil((y + ry) * height)) - top;
    const mask = createCanvas(w, h);
    const maskCtx = mask.getContext('2d');
    maskCtx.translate(x * width - left, y * height - top);
    maskCtx.scale(rx * width, ry * height);
    const edge = maskCtx.createRadialGradient(0, 0, 0, 0, 0, 1);
    edge.addColorStop(0, '#fff');
    edge.addColorStop(.52, '#fff');
    edge.addColorStop(1, '#fff0');
    maskCtx.fillStyle = edge;
    maskCtx.fillRect(-1, -1, 2, 2);
    const layer = createCanvas(w, h);
    return {layer, layerCtx: layer.getContext('2d'), mask, left, top, w, h, direction, motion};
  }

  function clamp(value, max) { return Math.min(Math.max(0, value), max); }

  function drawPatch(ctx, image, patch, seconds, width, height) {
    const {layer, layerCtx, mask, left, top, w, h, direction, motion} = patch;
    const scaleX = image.naturalWidth / width;
    const scaleY = image.naturalHeight / height;
    layerCtx.globalCompositeOperation = 'source-over';
    layerCtx.clearRect(0, 0, w, h);
    const alongX = direction === 'y';
    const length = alongX ? w : h;
    for (let strip = 0; strip < length; strip += 5) {
      const band = Math.min(5, length - strip);
      const x = alongX ? strip : 0;
      const y = alongX ? 0 : strip;
      const bandW = alongX ? band : w;
      const bandH = alongX ? h : band;
      const anchor = alongX && patch.cape ? clamp((left + x - width * .72) / (width * .28), 1) : (strip + band / 2) / length;
      const offset = motion(seconds, anchor);
      const sourceX = clamp(left + x - (alongX ? 0 : offset), width - bandW);
      const sourceHeight = alongX && !patch.cape ? bandH / (1 + offset * .009) : bandH;
      const sourceY = clamp(top + y + (bandH - sourceHeight) / 2 - (alongX ? offset * (patch.cape ? 1 : .4) : 0), height - sourceHeight);
      layerCtx.drawImage(image, sourceX * scaleX, sourceY * scaleY, bandW * scaleX, sourceHeight * scaleY, x, y, bandW, bandH);
    }
    layerCtx.globalCompositeOperation = 'destination-in';
    layerCtx.drawImage(mask, 0, 0);
    ctx.drawImage(layer, left, top);
  }

  function glow(ctx, x, y, radius, rgb, alpha) {
    const light = ctx.createRadialGradient(x, y, 0, x, y, radius);
    light.addColorStop(0, 'rgba(' + rgb + ',' + alpha + ')');
    light.addColorStop(.36, 'rgba(' + rgb + ',' + alpha * .44 + ')');
    light.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = light;
    ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
  }

  function make(scene, image, drawEffects, width = 450, height = 562) {
    const canvas = createCanvas(width, height);
    const ctx = canvas.getContext('2d');
    const patches = scene.patches.map(patch => createPatch(patch, width, height));
    return {canvas, frame(seconds) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.clearRect(0, 0, width, height);
      for (const patch of patches) drawPatch(ctx, image, patch, seconds, width, height);
      drawEffects(ctx, scene, seconds);
    }};
  }
  return {make, glow, createCanvas};
})();

const huntBanditArt = (() => {
  const width = 450;
  const height = 562;
  const tau = 2 * Math.PI;
  const {make, glow} = huntPortraitArt;

  const amber = '255,155,53';
  const gold = '255,218,146';
  const scenes = {
    watch: {
      effects: watchEffects,
      patches: [{x: .228, y: .709, rx: .132, ry: .134, direction: 'x', motion: lanternSway}]
    },
    oath: {effects: oathEffects, patches: []},
    hood: {
      effects: hoodEffects,
      patches: [
        {x: .727, y: .091, rx: .226, ry: .083, direction: 'x', motion: cloudsDrift},
        {x: .872, y: .248, rx: .128, ry: .092, direction: 'y', motion: capeSway, cape: true},
        {x: .948, y: .397, rx: .054, ry: .115, direction: 'y', motion: capeSway, cape: true}
      ]
    }
  };

  function lanternSway(seconds, anchor) { return 9 * Math.sin(seconds * 1.64) * anchor; }
  function cloudsDrift(seconds, anchor) { return 13 * Math.sin(seconds * .46 + anchor); }
  function capeSway(seconds, anchor) {
    return (8 * Math.sin(seconds * 2.35 - anchor * 2.4) + 3 * Math.sin(seconds * 4.1 + anchor)) * anchor;
  }

  function flame(ctx, x, y, size, seconds) {
    const strength = .65 + .20 * Math.sin(seconds * 7.3) + .14 * Math.sin(seconds * 11.1);
    const bend = size * .20 * Math.sin(seconds * 6.4);
    glow(ctx, x, y, size * 7.7, amber, .54 * strength);
    glow(ctx, x, y, size * 2.25, amber, .78 * strength);
    ctx.fillStyle = 'rgba(255,178,74,' + (.38 + strength * .46) + ')';
    ctx.beginPath();
    ctx.moveTo(x - size * .24, y + size * .42);
    ctx.quadraticCurveTo(x - size * .54, y - size * .15, x + bend, y - size * (.51 + strength));
    ctx.quadraticCurveTo(x + size * .45, y - size * .18, x + size * .25, y + size * .42);
    ctx.fill();
    glow(ctx, x, y, size * .73, gold, .88 * strength);
  }

  function watchEffects(ctx, seconds) {
    const x = width * .233 + lanternSway(seconds, .63);
    flame(ctx, x, height * .744, 13, seconds);
    flame(ctx, width * .120, height * .304, 5, seconds + 1.3);
    for (let ripple = 0; ripple < 3; ripple++) {
      const phase = (seconds * 1.1 + ripple * .34) % 1;
      ctx.strokeStyle = 'rgba(255,187,92,' + .56 * (1 - phase) + ')';
      ctx.lineWidth = 1.35;
      ctx.beginPath();
      ctx.ellipse(41 + ripple * 8, 445 + ripple * 32, 3 + phase * 18, 1 + phase * 4, -.08, 0, tau);
      ctx.stroke();
    }
    for (let i = 0; i < 58; i++) {
      const fall = (seconds * (1.01 + .09 * (i % 5)) + i * .618) % 1;
      const rainX = (i * .38197 % 1) * (width + 78) - 11 - 71 * fall;
      const y = fall * (height + 32) - 15;
      const len = 10 + i % 7 * 2.7;
      ctx.strokeStyle = 'rgba(185,217,237,' + (.18 + i % 4 * .085) * Math.sin(Math.PI * fall) + ')';
      ctx.lineWidth = i % 4 === 0 ? 1.55 : .85;
      ctx.beginPath();
      ctx.moveTo(rainX + len * .23, y - len);
      ctx.lineTo(rainX, y);
      ctx.stroke();
    }
  }

  function oathEffects(ctx, seconds) {
    flame(ctx, width * .100, height * .193, 14, seconds);
    flame(ctx, width * .194, height * .361, 7, seconds + 1.9);
    flame(ctx, width * .110, height * .438, 4, seconds + 4);
    const ray = .56 + .35 * Math.sin(seconds * .71);
    glow(ctx, 350 + 34 * Math.sin(seconds * .62), 81, 115, '154,192,225', .24 * ray);
    for (let i = 0; i < 23; i++) {
      const drift = (seconds * (.13 + i % 3 * .03) + i * .619) % 1;
      const x = 311 - drift * 180 + (i % 5) * 21;
      const y = 20 + drift * 294 + 11 * Math.sin(seconds * .8 + i);
      glow(ctx, x, y, 2.5 + i % 4 * 1.3, '223,208,182', .70 * Math.sin(Math.PI * drift));
    }
    const progress = (seconds + .35) % 4.9;
    const intensity = Math.exp(-(((progress - 1.4) / .39) ** 2));
    const glintX = width * .589 - 19 * (progress - 1.4);
    glow(ctx, glintX, height * .279, 29, amber, .62 * intensity);
    glow(ctx, glintX, height * .279, 7, '255,245,208', .93 * intensity);
  }

  function hoodEffects(ctx, seconds) {
    const wind = .56 + .44 * Math.sin(seconds * 1.38 + .55);
    glow(ctx, 336 + 24 * Math.sin(seconds * .61), 91, 153, '255,57,34', .13 + .25 * wind);
    for (let i = 0; i < 17; i++) {
      const progress = (seconds * (.19 + .025 * (i % 4)) + i * .618) % 1;
      const x = progress * (width + 96) - 55;
      const y = 42 + (i * .38197 % 1) * height * .82 + 28 * Math.sin(i + progress * tau);
      const size = 5 + i % 5;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(i + progress * tau * 2.3);
      const color = i % 3 === 0 ? '255,126,61' : '166,41,26';
      ctx.fillStyle = 'rgba(' + color + ',' + (.68 + .17 * wind) * Math.sin(Math.PI * progress) + ')';
      ctx.beginPath();
      ctx.moveTo(-size, 0);
      ctx.quadraticCurveTo(-size * .44, -size * .84, size, 0);
      ctx.quadraticCurveTo(size * .30, size * .73, -size, 0);
      ctx.fill();
      ctx.restore();
    }
    const flash = (seconds + .4) % 5.1;
    const intensity = Math.exp(-(((flash - 1.85) / .49) ** 2));
    const angle = Math.max(0, Math.min((flash - 1.25) / 1.20, 1));
    glow(ctx, width * (.848 - .052 * angle), height * (.677 + .145 * angle), 13, '255,194,141', .88 * intensity);
  }

  return (variant, image) => make(scenes[{normal: 'watch', ancient: 'oath', bloody: 'hood'}[variant]], image,
    (ctx, scene, seconds) => { scene.effects(ctx, seconds); });
})();

const huntFrogArt = (() => {
  const width = 450;
  const height = 562;
  const tau = 2 * Math.PI;
  const {make, glow} = huntPortraitArt;

  const amber = '255,184,63';
  const silver = '154,199,232';
  const scarlet = '255,56,34';
  const scenes = {
    marsh: {
      eyes: [[.294,.203,17], [.583,.204,21]], color: amber, effects: marshEffects,
      patches: [
        {x: .451, y: .419, rx: .200, ry: .116, direction: 'y', motion: breathe},
        {x: .500, y: .844, rx: .462, ry: .093, direction: 'x', motion: waterSway},
        {x: .088, y: .173, rx: .077, ry: .131, direction: 'x', motion: forestSway}
      ]
    },
    moss: {
      eyes: [[.223,.201,12], [.462,.200,19]], color: silver, effects: mossEffects,
      patches: [
        {x: .359, y: .407, rx: .142, ry: .111, direction: 'y', motion: breathe},
        {x: .487, y: .933, rx: .397, ry: .063, direction: 'x', motion: waterSway},
        {x: .096, y: .237, rx: .085, ry: .126, direction: 'x', motion: forestSway}
      ]
    },
    red: {
      eyes: [[.243,.223,13], [.515,.221,20]], color: scarlet, effects: redEffects,
      patches: [
        {x: .383, y: .423, rx: .153, ry: .109, direction: 'y', motion: breathe},
        {x: .510, y: .882, rx: .461, ry: .103, direction: 'x', motion: waterSway},
        {x: .210, y: .067, rx: .196, ry: .065, direction: 'x', motion: forestSway}
      ]
    }
  };

  function breathe(seconds, at) {
    const swelling = .5 + .5 * Math.sin(seconds * 1.64 - .65);
    return (swelling * 2 - 1) * 10 * Math.sin(Math.PI * at);
  }
  function waterSway(seconds, at) {
    return 11 * Math.sin(seconds * 2.25 - at * 9.8) + 4 * Math.sin(seconds * 1.55 + at * 11.2);
  }
  function forestSway(seconds, at) {
    return (1 - at) * (8 * Math.sin(seconds * 1.15 + at) + 3 * Math.sin(seconds * 2.05));
  }

  function eyes(ctx, scene, seconds) {
    const at = (seconds + .15) % 6.4;
    const flash = Math.exp(-(((at - 1.05) / .54) ** 2));
    for (const [x, y, radius] of scene.eyes) {
      const px = x * width;
      const py = y * height;
      glow(ctx, px, py, radius * 3.7, scene.color, .72 * flash);
      glow(ctx, px, py, radius * 1.28, scene.color, .84 * flash);
      glow(ctx, px - radius * .24, py - radius * .41, radius * .34, '255,249,224', .87 * flash);
    }
  }

  function ripple(ctx, x, y, radius, progress, rgb, alpha) {
    ctx.strokeStyle = 'rgba(' + rgb + ',' + alpha * (1 - progress) + ')';
    ctx.lineWidth = 1 + (1 - progress) * .9;
    ctx.beginPath();
    ctx.ellipse(x, y, 3 + radius * progress, 1 + radius * .21 * progress, -.02, 0, tau);
    ctx.stroke();
  }

  function shimmer(ctx, rgb, seconds, x, y, span) {
    for (let i = 0; i < 22; i++) {
      const phase = (seconds * (.38 + i % 6 * .046) + i * .3819) % 1;
      const flash = Math.sin(phase * Math.PI) ** 3;
      const drift = Math.sin(seconds * 1.8 + i) * 12;
      ctx.strokeStyle = 'rgba(' + rgb + ',' + flash * (.22 + i % 4 * .09) + ')';
      ctx.lineWidth = 1 + i % 3 * .36;
      ctx.beginPath();
      const cx = x + ((i * .6181) % 1 - .5) * span + drift;
      const cy = y + ((i * .3412) % 1) * 92;
      ctx.moveTo(cx - flash * 13, cy);
      ctx.lineTo(cx + 5 + flash * 14, cy);
      ctx.stroke();
    }
  }

  function marshEffects(ctx, seconds) {
    const sunlight = .5 + .5 * Math.sin(seconds * 1.02);
    glow(ctx, 59 + 27 * Math.sin(seconds * .58), 46, 154, amber, .15 + .27 * sunlight);
    const ray = ctx.createLinearGradient(37, 24, 151, 351);
    ray.addColorStop(0, 'rgba(255,216,135,0)');
    ray.addColorStop(.28, 'rgba(255,216,135,' + (.15 + .16 * sunlight) + ')');
    ray.addColorStop(1, 'rgba(255,216,135,0)');
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(36, 7);
    ctx.lineTo(122 + 37 * Math.sin(seconds * .63), 332);
    ctx.lineTo(204 + 37 * Math.sin(seconds * .63), 332);
    ctx.lineTo(63, 7);
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const at = (seconds * .48 + i * .28) % 1;
      ripple(ctx, [77, 344, 122, 300][i], [387, 430, 455, 488][i], 43 + i * 4, at, amber, .76);
    }
    shimmer(ctx, '255,192,88', seconds, 171, 435, 297);
  }

  function mossEffects(ctx, seconds) {
    ctx.save();
    ctx.scale(1, .21);
    for (let i = 0; i < 3; i++) {
      const bank = (seconds * (.10 + i * .025) + i * .35) % 1;
      glow(ctx, bank * 810 - 176, (317 + i * 64) / .21, 211, silver, .47 * Math.sin(bank * Math.PI));
    }
    ctx.restore();
    for (let i = 0; i < 6; i++) {
      const x = [118, 197, 270, 314, 352, 398][i];
      const stream = (seconds * (.60 + .07 * (i % 3)) + i * .382) % 1;
      if (stream < .52) {
        glow(ctx, x, 469 + (stream / .52) ** 2 * 40, 3, '218,237,249', .79);
      } else {
        ripple(ctx, x, 509, 26 + i % 3 * 4, (stream - .52) / .48, silver, .67);
      }
    }
    shimmer(ctx, silver, seconds, 215, 475, 284);
  }

  function redEffects(ctx, seconds) {
    const gust = .5 + .5 * Math.sin(seconds * 1.39);
    glow(ctx, 330 + 21 * Math.sin(seconds * .65), 69, 165, scarlet, .14 + .26 * gust);
    for (let i = 0; i < 19; i++) {
      const at = (seconds * (.18 + i % 5 * .027) + i * .617) % 1;
      const x = at * (width + 86) - 38;
      const y = 29 + (i * .38197 % 1) * 360 + 40 * at + 17 * Math.sin(at * tau + i);
      const size = 5 + i % 5;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(i + at * tau * 2);
      const color = i % 3 ? '175,42,37' : '238,105,58';
      ctx.fillStyle = 'rgba(' + color + ',' + .83 * Math.sin(at * Math.PI) + ')';
      ctx.beginPath();
      ctx.moveTo(-size, 0);
      ctx.quadraticCurveTo(-size * .63, -size * .75, size, 0);
      ctx.quadraticCurveTo(size * .26, size * .70, -size, 0);
      ctx.fill();
      ctx.restore();
    }
    for (let i = 0; i < 4; i++) {
      const at = (seconds * (.37 + .065 * i) + i * .31) % 1;
      ripple(ctx, 72 + 103 * i, 434 + 22 * i, 37 + i * 4, at, scarlet, .84);
    }
    shimmer(ctx, '255,96,56', seconds, 223, 439, 334);
  }

  return (variant, image) => make(scenes[{normal: 'marsh', ancient: 'moss', bloody: 'red'}[variant]], image,
    (ctx, scene, seconds) => { scene.effects(ctx, seconds); eyes(ctx, scene, seconds); });
})();

const huntWolfArt = (() => {
  const width = 450;
  const height = 562;
  const tau = 2 * Math.PI;
  const {make, glow} = huntPortraitArt;

  const amber = '255,178,58';
  const ice = '149,207,255';
  const scarlet = '255,62,35';
  const scenes = {
    trail: {
      eyes: [[.247,.393,7],[.360,.390,8]], color: amber, effects: trailEffects,
      patches: [
        {x: .572, y: .351, rx: .100, ry: .152, direction: 'y', motion: ruffSway},
        {x: .966, y: .241, rx: .036, ry: .149, direction: 'x', motion: forestSway},
        {x: .062, y: .152, rx: .061, ry: .144, direction: 'x', motion: forestSway},
        {x: .444, y: .893, rx: .126, ry: .082, direction: 'x', motion: waterSway}
      ]
    },
    frost: {
      eyes: [[.167,.345,8],[.267,.343,8]], color: ice, effects: frostEffects,
      patches: [
        {x: .485, y: .321, rx: .121, ry: .139, direction: 'y', motion: ruffSway},
        {x: .945, y: .230, rx: .056, ry: .154, direction: 'x', motion: forestSway},
        {x: .052, y: .078, rx: .052, ry: .076, direction: 'x', motion: forestSway}
      ]
    },
    red: {
      eyes: [[.193,.383,8],[.303,.381,8]], color: scarlet, effects: redEffects,
      patches: [
        {x: .500, y: .347, rx: .124, ry: .152, direction: 'y', motion: ruffSway},
        {x: .926, y: .219, rx: .074, ry: .128, direction: 'x', motion: forestSway},
        {x: .103, y: .065, rx: .104, ry: .065, direction: 'x', motion: forestSway}
      ]
    }
  };

  function ruffSway(seconds, at) {
    const gust = 5.8 * Math.sin(seconds * 2.3 - at * 2.4) + 2.4 * Math.sin(seconds * 3.9 + at * 2);
    return gust * Math.sin(Math.PI * at);
  }
  function waterSway(seconds, at) {
    return 11 * Math.sin(seconds * 2.25 - at * 9.8) + 4 * Math.sin(seconds * 1.55 + at * 11.2);
  }
  function forestSway(seconds, at) {
    return (1 - at) * (8 * Math.sin(seconds * 1.15 + at) + 3 * Math.sin(seconds * 2.05));
  }

  function eyes(ctx, scene, seconds) {
    const at = (seconds + .15) % 6.4;
    const flash = Math.exp(-(((at - 1.05) / .54) ** 2));
    for (const [x, y, radius] of scene.eyes) {
      const px = x * width;
      const py = y * height;
      glow(ctx, px, py, radius * 3.7, scene.color, .72 * flash);
      glow(ctx, px, py, radius * 1.28, scene.color, .84 * flash);
      glow(ctx, px - radius * .24, py - radius * .41, radius * .34, '255,249,224', .87 * flash);
    }
  }

  function breath(ctx, seconds, x, y, color, opacity) {
    for (let i = 0; i < 6; i++) {
      const progress = (seconds * .28 + i * .061) % 1;
      if (progress > .70) continue;
      const a = progress / .70;
      const strength = opacity * Math.sin(a * Math.PI) ** 1.35;
      const drift = 61 * a;
      const px = x - drift + 7 * Math.sin(i * 2.39 + a * 4);
      const py = y + 18 * a + 10 * Math.sin(i * 1.70 + a * 5);
      glow(ctx, px, py, 8 + 26 * a + i % 3 * 2, color, strength * (.55 + i % 3 * .12));
    }
  }

  function trailEffects(ctx, seconds) {
    const shift = Math.sin(seconds * .62);
    const shaft = ctx.createLinearGradient(416, 26, 218, 307);
    shaft.addColorStop(0, 'rgba(255,203,130,0)');
    shaft.addColorStop(.32, 'rgba(255,203,130,' + (.14 + .07 * shift) + ')');
    shaft.addColorStop(1, 'rgba(255,203,130,0)');
    ctx.fillStyle = shaft;
    ctx.beginPath();
    ctx.moveTo(430, 14);
    ctx.lineTo(402, 30);
    ctx.lineTo(253 + shift * 22, 306);
    ctx.lineTo(211 + shift * 32, 306);
    ctx.fill();
    breath(ctx, seconds, 136, 304, '184,205,208', .21);

    for (let i = 0; i < 16; i++) {
      const phase = (seconds * (.39 + i % 5 * .057) + i * .3819) % 1;
      const shimmer = Math.sin(phase * Math.PI) ** 3;
      const x = 166 + (i * .6181 % 1) * 58 + 19 * Math.sin(seconds * 2 + i);
      const y = 457 + (i * .3412 % 1) * 100;
      glow(ctx, x, y, 7 + i % 4 * 2, amber, .36 * shimmer);
      ctx.strokeStyle = 'rgba(255,217,161,' + shimmer * .50 + ')';
      ctx.lineWidth = 1 + i % 3 * .32;
      ctx.beginPath();
      ctx.moveTo(x - 9 * shimmer, y);
      ctx.lineTo(x + 7 + shimmer * 10, y);
      ctx.stroke();
    }
  }

  function frostEffects(ctx, seconds) {
    glow(ctx, width * .781, height * .057, 107, ice, .23 + .11 * Math.sin(seconds * .76));
    ctx.save();
    ctx.scale(1, .23);
    for (let i = 0; i < 3; i++) {
      const progress = (seconds * (.13 + i * .026) + i * .37) % 1;
      glow(ctx, 748 * progress - 145, (384 + i * 34) / .23, 166, ice,
        .36 * Math.sin(progress * Math.PI));
    }
    ctx.restore();
    breath(ctx, seconds, 93, 258, '205,228,250', .67);

    for (let i = 0; i < 46; i++) {
      const fall = (seconds * (.14 + .024 * (i % 6)) + i * .618) % 1;
      const x = ((i * .382 % 1) * 1.29 - .14) * width - 122 * fall + 14 * Math.sin(fall * tau + i);
      const y = fall * (height + 30) - 15;
      const size = 2.1 + .75 * (i % 5);
      glow(ctx, x, y, size * 1.65, ice, .28 * Math.sin(fall * Math.PI));
      glow(ctx, x, y, size * .63, '241,250,255', .74 * Math.sin(fall * Math.PI));
    }
  }

  function redEffects(ctx, seconds) {
    const gust = .5 + .5 * Math.sin(seconds * 1.39);
    glow(ctx, 346 + 15 * Math.sin(seconds * .65), 92, 118, scarlet, .13 + .24 * gust);
    for (let i = 0; i < 22; i++) {
      const progress = (seconds * (.17 + i % 5 * .028) + i * .617) % 1;
      const x = progress * (width + 102) - 51;
      const y = 12 + (i * .382 % 1) * 430 + 37 * progress + 22 * Math.sin(progress * tau + i);
      const size = 5 + i % 6;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(i + progress * tau * 2);
      const color = i % 3 ? '170,36,33' : '234,91,56';
      ctx.fillStyle = 'rgba(' + color + ',' + .88 * Math.sin(progress * Math.PI) + ')';
      ctx.beginPath();
      ctx.moveTo(-size, 0);
      ctx.quadraticCurveTo(-size * .61, -size * .83, size, 0);
      ctx.quadraticCurveTo(size * .27, size * .68, -size, 0);
      ctx.fill();
      ctx.restore();
    }
  }

  return (variant, image) => make(scenes[{normal: 'trail', ancient: 'frost', bloody: 'red'}[variant]], image,
    (ctx, scene, seconds) => { scene.effects(ctx, seconds); eyes(ctx, scene, seconds); });
})();

const huntFieldArt = (() => {
  const width = 640;
  const height = 360;
  const trees = [
    [.087,.233,.075,.176,6],
    [.302,.389,.064,.162,5],
    [.889,.392,.052,.171,7],
    [.950,.190,.050,.164,5]
  ];
  const settings = {map: {wind: 1, brightness: 1, speed: 1}, battle: {wind: .58, brightness: .55, speed: .76}};

  function makeCanvas(w, h) {
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    return el;
  }

  function bound(value, max) { return Math.min(Math.max(0, value), max); }

  function treePatch([x, y, rx, ry, amplitude], index) {
    const left = Math.max(0, Math.floor((x - rx) * width));
    const top = Math.max(0, Math.floor((y - ry) * height));
    const w = Math.min(width, Math.ceil((x + rx) * width)) - left;
    const h = Math.min(height, Math.ceil((y + ry) * height)) - top;
    const mask = makeCanvas(w,h);
    const ctx = mask.getContext('2d');
    ctx.translate(x * width - left, y * height - top);
    ctx.scale(rx * width, ry * height);
    const gradient = ctx.createRadialGradient(0,0,0,0,0,1);
    gradient.addColorStop(0, '#fff');
    gradient.addColorStop(.4, '#fff');
    gradient.addColorStop(1, '#fff0');
    ctx.fillStyle = gradient;
    ctx.fillRect(-1,-1,2,2);
    const layer = makeCanvas(w,h);
    return {left, top, w, h, mask, layer, ctx: layer.getContext('2d'), amplitude, phase: index * 1.81};
  }

  function drawTrees({ctx,image,patches}, time, strength) {
    const scaleX = image.naturalWidth / width;
    const scaleY = image.naturalHeight / height;
    for (const patch of patches) {
      const {left,top,w,h,mask,layer,amplitude,phase} = patch;
      const layerCtx = patch.ctx;
      const gust = .72 * Math.sin(time * 1.17 + phase) + .28 * Math.sin(time * 2.62 + phase);
      layerCtx.globalCompositeOperation = 'source-over';
      layerCtx.clearRect(0,0,w,h);
      for (let y = 0; y < h; y += 6) {
        const band = Math.min(6,h-y);
        const bend = amplitude * strength * gust * (1 - y / h) ** 1.12;
        const sourceX = bound(left - bend, width - w);
        layerCtx.drawImage(image, sourceX * scaleX,(top+y) * scaleY,w * scaleX,band * scaleY,0,y,w,band);
      }
      layerCtx.globalCompositeOperation = 'destination-in';
      layerCtx.drawImage(mask,0,0);
      ctx.drawImage(layer,left,top);
    }
  }

  function glow(ctx,x,y,rx,ry,rgb,opacity) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(rx,ry);
    const halo = ctx.createRadialGradient(0,0,0,0,0,1);
    halo.addColorStop(0, 'rgba(' + rgb + ',' + opacity + ')');
    halo.addColorStop(.46, 'rgba(' + rgb + ',' + opacity * .51 + ')');
    halo.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = halo;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }

  function drawAir(ctx,time,strength) {
    const sun = .57 + .43 * Math.sin(time * .43);
    glow(ctx,235 + 152 * Math.sin(time * .23),184,207,73,'255,215,103',(.13 + .27 * sun) * strength);
    const ray = ctx.createLinearGradient(215,-8,372,235);
    ray.addColorStop(0, 'rgba(255,235,157,0)');
    ray.addColorStop(.37, 'rgba(255,235,157,' + (.08 + .15 * sun) * strength + ')');
    ray.addColorStop(1, 'rgba(255,235,157,0)');
    const wind = Math.sin(time * .58) * 32;
    ctx.fillStyle = ray;
    ctx.beginPath();
    ctx.moveTo(181,-3);
    ctx.lineTo(223,-3);
    ctx.lineTo(437+wind,247);
    ctx.lineTo(320+wind,247);
    ctx.fill();

    for (let i = 0; i < 3; i++) {
      const drift = (time * (.092 + i * .017) + i * .29) % 1;
      glow(ctx,218 + 405 * drift,185 + i * 24,150,15 + i * 5,
        '202,223,227', .43 * strength * Math.sin(Math.PI * drift));
    }
    for (let i = 0; i < 11; i++) {
      const glint = (time * (.39 + i % 4 * .07) + i * .3819) % 1;
      const flash = Math.sin(Math.PI * glint) ** 3;
      const y = 207 + i * 4.6;
      const x = 421 + i * 7.35 + 8 * Math.sin(time * 1.65 + i);
      glow(ctx,x,y,7 + i % 4 * 2,2.4,'226,241,246',.65 * flash * strength);
    }
  }

  return (mode, image) => {
    const canvas = makeCanvas(width, height);
    const ctx = canvas.getContext('2d');
    const patches = trees.map(treePatch);
    const {speed, wind, brightness} = settings[mode];
    return {canvas, frame(seconds) {
      const time = seconds * speed;
      ctx.clearRect(0, 0, width, height);
      drawTrees({ctx, image, patches}, time, wind);
      drawAir(ctx, time, brightness);
    }};
  };
})();
