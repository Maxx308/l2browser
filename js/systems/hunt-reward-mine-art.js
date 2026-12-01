// Утверждённые портреты и фон Копей. Рендереры используют общий цикл наград.

const huntMinePortraitEffects = (() => {
  const {glow} = huntPortraitArt;
  const tau = 2 * Math.PI;

  function pulse(time, peak, span) {
    return Math.exp(-(((time - peak) / span) ** 2));
  }

  function flecks(ctx, seconds, count, area, rgb, strength) {
    const [left, top, span, rise] = area;
    for (let i = 0; i < count; i++) {
      const at = (seconds * (.13 + i % 4 * .026) + i * .618) % 1;
      const x = left + (i * .38197 % 1) * span + 28 * at + 9 * Math.sin(seconds * 1.6 + i);
      const y = top - rise * at + 9 * Math.cos(at * tau + i);
      const visibility = strength * Math.sin(at * Math.PI);
      const size = 2.5 + i % 4;
      glow(ctx, x, y, size * 1.9, rgb, visibility * .46);
      glow(ctx, x, y, size * .62, '247,238,218', visibility * .71);
    }
  }

  function crystalGlints(ctx, seconds, positions, rgb, duration) {
    const at = (seconds + .08) % duration;
    positions.forEach(([x, y, size], i) => {
      const flash = pulse(at, .82 + i * .52, .24);
      if (flash < .025) return;
      glow(ctx, x, y, size * 4, rgb, flash * .76);
      ctx.lineWidth = 1.55;
      ctx.strokeStyle = 'rgba(' + rgb + ',' + flash * .91 + ')';
      ctx.beginPath();
      ctx.moveTo(x - size, y + size * .24);
      ctx.lineTo(x + size, y - size * .24);
      ctx.moveTo(x - size * .22, y - size * .66);
      ctx.lineTo(x + size * .22, y + size * .66);
      ctx.stroke();
      glow(ctx, x, y, size * .45, '255,232,209', flash * .88);
    });
  }

  function driftingMist(ctx, seconds, y, rgb, intensity) {
    ctx.save();
    ctx.scale(1,.24);
    for (let i = 0; i < 3; i++) {
      const at = (seconds * (.10 + i * .019) + i * .34) % 1;
      glow(ctx, at * 695 - 136, (y + i * 32) / .24, 157 + i * 18, rgb,
        intensity * Math.sin(at * Math.PI));
    }
    ctx.restore();
  }

  return {pulse, flecks, crystalGlints, driftingMist};
})();

const huntGoblinArt = (() => {
  const width = 450;
  const height = 562;
  const tau = 2 * Math.PI;

  const {make, glow} = huntPortraitArt;

  const {pulse, flecks, crystalGlints} = huntMinePortraitEffects;

  const amber = '255,167,59';
  const violet = '188,123,255';
  const cyan = '103,228,246';
  const scarlet = '255,50,39';
  const scenes = {
    copper: {
      eyes: [[.421,.249,5],[.517,.239,6]], color: amber, effects: copperEffects,
      patches: [
        {x: .139, y: .151, rx: .116, ry: .142, direction: 'x', motion: lanternSway},
        {x: .169, y: .932, rx: .116, ry: .062, direction: 'x', motion: waterSway}
      ]
    },
    mushroom: {
      eyes: [[.371,.242,6],[.479,.232,6]], color: violet, effects: mushroomEffects,
      patches: [
        {x: .157, y: .111, rx: .175, ry: .094, direction: 'y', motion: mushroomSway}
      ]
    },
    garnet: {
      eyes: [[.344,.237,6],[.455,.225,7]], color: scarlet, effects: garnetEffects,
      patches: [
        {x: .570, y: .425, rx: .123, ry: .049, direction: 'y', motion: scarfSway},
        {x: .544, y: .718, rx: .051, ry: .083, direction: 'y', motion: scarfSway}
      ]
    }
  };

  function lanternSway(seconds, at) {
    return 11 * Math.sin(seconds * 1.51) * at ** 1.3;
  }
  function waterSway(seconds, at) {
    return 6 * Math.sin(seconds * 2.4 - at * 9.2);
  }
  function mushroomSway(seconds, at) {
    return 5 * Math.sin(seconds * 1.35 - at * 2) * Math.sin(Math.PI * at);
  }
  function scarfSway(seconds, at) {
    return (7 * Math.sin(seconds * 2.1 - at * 2.5) + 2.2 * Math.sin(seconds * 4.6)) * Math.sin(Math.PI * at);
  }

  function eyes(ctx, scene, seconds) {
    const at = (seconds + .15) % 6.4;
    const flash = Math.exp(-(((at - 1.05) / .47) ** 2));
    for (const [x, y, radius] of scene.eyes) {
      const px = x * width;
      const py = y * height;
      glow(ctx, px, py, radius * 4.8, scene.color, .76 * flash);
      glow(ctx, px, py, radius * 1.28, scene.color, .84 * flash);
      glow(ctx, px - radius * .24, py - radius * .41, radius * .57, '255,249,224', .91 * flash);
    }
  }

  function copperEffects(ctx, seconds) {
    const x = .139 * width + lanternSway(seconds,.58);
    const y = .174 * height;
    const flicker = .6 + .24 * Math.sin(seconds * 7.7) + .14 * Math.sin(seconds * 11.3);
    glow(ctx, x, y + 13, 99, amber, .26 + .40 * flicker);
    glow(ctx, x, y, 32, amber, .83 * flicker);
    glow(ctx, x + 2 * Math.sin(seconds * 8.1), y - 1, 9, '255,234,171', .94 * flicker);
    glow(ctx, 51, 300, 49, amber, .35 * flicker);
    crystalGlints(ctx, seconds, [[426,126,8],[417,215,9],[431,294,7],[398,422,8],[344,494,9],[119,307,8]], amber, 5.1);
    flecks(ctx, seconds, 24, [22,370,133,315], amber, .77);
    for (let i = 0; i < 10; i++) {
      const shine = .5 + .5 * Math.sin(seconds * 3.1 + i * .7);
      glow(ctx, 54 + i * 4.6, 467 + i * 7.7, 5 + i % 3 * 2, amber, .56 * shine * flicker);
    }
  }

  function mushroomEffects(ctx, seconds) {
    const fungi = [[65,49,43,violet],[34,132,24,violet],[67,148,17,cyan],[405,127,30,violet],
      [431,190,19,violet],[408,239,17,cyan],[404,470,34,cyan],[342,520,21,violet],[417,501,17,cyan]];
    fungi.forEach(([x,y,r,rgb], i) => {
      const beat = .5 + .5 * Math.sin(seconds * 1.78 - i * .81);
      glow(ctx, x, y, r * 2, rgb, .18 + .29 * beat);
      glow(ctx, x, y, r * .69, rgb, .47 * beat);
    });
    ctx.save();
    ctx.scale(1,.27);
    for (let i = 0; i < 3; i++) {
      const at = (seconds * (.095 + i * .019) + i * .34) % 1;
      glow(ctx, at * 665 - 102, (312 + i * 57) / .27, 127, '153,169,209', .31 * Math.sin(at * Math.PI));
    }
    ctx.restore();
    flecks(ctx, seconds, 16, [11,406,91,313], violet, .79);
    flecks(ctx, seconds, 14, [337,519,85,330], cyan, .74);
    for (let i = 0; i < 4; i++) {
      const fall = (seconds * .64 + i * .281) % 1;
      const x = 338 + i * 25;
      const y = 44 + fall ** 2 * (128 + i * 20);
      ctx.lineWidth = 1.4;
      ctx.strokeStyle = 'rgba(201,229,255,' + .59 * Math.sin(Math.PI * fall) + ')';
      ctx.beginPath();
      ctx.moveTo(x,y - 11 * fall);
      ctx.lineTo(x + .45,y);
      ctx.stroke();
    }
  }

  function garnetEffects(ctx, seconds) {
    glow(ctx, 57, 73, 68, amber, .20 + .13 * Math.sin(seconds * 5.8));
    glow(ctx, 403, 179, 94, scarlet, .18 + .12 * Math.sin(seconds * 1.39));
    crystalGlints(ctx, seconds, [[390,111,9],[432,152,10],[420,418,11],[312,486,10],[206,506,9],
      [105,501,9],[48,518,10]], scarlet, 5.2);
    flecks(ctx, seconds, 24, [14,490,374,412], '255,128,66', .74);
    const phase = (seconds + .2) % 5.2;
    const edge = pulse(phase, 2.94, .36);
    glow(ctx, 345 - 21 * (phase - 2.94), 460 + 27 * (phase - 2.94), 13, '255,146,94', .76 * edge);
  }

  return (variant, image) => make(scenes[{normal: 'copper', ancient: 'mushroom', bloody: 'garnet'}[variant]], image,
    (ctx, scene, seconds) => {
      scene.effects(ctx, seconds);
      eyes(ctx, scene, seconds);
    });
})();

const huntKoboldArt = (() => {
  const width = 450;
  const height = 562;
  const tau = 2 * Math.PI;

  const {make, glow} = huntPortraitArt;

  const {pulse, flecks, crystalGlints} = huntMinePortraitEffects;

  const amber = '255,166,45';
  const tin = '190,224,242';
  const cyan = '103,230,245';
  const scarlet = '255,52,28';
  const scenes = {
    tin: {
      eyes: [[.349,.276,8]], color: amber, effects: tinEffects,
      patches: [
        {x: .151, y: .157, rx: .092, ry: .142, direction: 'x', motion: lanternSway},
        {x: .925, y: .788, rx: .073, ry: .187, direction: 'x', motion: waterSway}
      ]
    },
    slate: {
      eyes: [[.330,.259,8]], color: cyan, effects: slateEffects,
      patches: [
        {x: .095, y: .655, rx: .094, ry: .127, direction: 'x', motion: waterSway},
        {x: .314, y: .925, rx: .301, ry: .073, direction: 'x', motion: waterSway},
        {x: .865, y: .163, rx: .057, ry: .072, direction: 'x', motion: lanternSway}
      ]
    },
    cinder: {
      eyes: [[.319,.277,8]], color: scarlet, effects: cinderEffects,
      patches: [
        {x: .623, y: .120, rx: .073, ry: .099, direction: 'y', motion: ridgeSway},
        {x: .545, y: .631, rx: .063, ry: .094, direction: 'y', motion: ridgeSway}
      ]
    }
  };

  function lanternSway(seconds, at) {
    return 10 * Math.sin(seconds * 1.46) * at ** 1.2;
  }
  function waterSway(seconds, at) {
    return 10 * Math.sin(seconds * 2.06 - at * 10) + 3 * Math.sin(seconds * 3.7 + at * 5);
  }
  function ridgeSway(seconds, at) {
    return (5.2 * Math.sin(seconds * 1.75 - at * 2) + 2.4 * Math.sin(seconds * 4.3 + at)) * Math.sin(Math.PI * at);
  }

  function eyes(ctx, scene, seconds) {
    const at = (seconds + .15) % 6.4;
    const flash = Math.exp(-(((at - 1.05) / .47) ** 2));
    for (const [x, y, radius] of scene.eyes) {
      const px = x * width;
      const py = y * height;
      glow(ctx, px, py, radius * 4.8, scene.color, .76 * flash);
      glow(ctx, px, py, radius * 1.28, scene.color, .84 * flash);
      glow(ctx, px - radius * .24, py - radius * .41, radius * .57, '255,249,224', .91 * flash);
    }
  }

  function tinEffects(ctx, seconds) {
    const x = .151 * width + lanternSway(seconds, .61);
    const y = height * .184;
    const flicker = .62 + .22 * Math.sin(seconds * 7.7) + .14 * Math.sin(seconds * 11.4);
    glow(ctx, x, y, 94, amber, .20 + .46 * flicker);
    glow(ctx, x, y, 31, amber, .79 * flicker);
    glow(ctx, x + 2 * Math.sin(seconds * 9.1), y, 9, '255,241,179', .93 * flicker);
    for (const [lx, ly, phase] of [[421,108,1],[334,126,2],[374,141,4]]) {
      const light = .25 + .18 * Math.sin(seconds * 5.3 + phase);
      glow(ctx, lx, ly, 33, amber, light);
      glow(ctx, lx, ly, 7, '255,217,146', .62 + .31 * Math.sin(seconds * 6.8 + phase));
    }
    for (let i = 0; i < 10; i++) {
      const glint = .5 + .5 * Math.sin(seconds * 3.6 - i * .71);
      glow(ctx, 418 + Math.sin(i * 2.6) * 9, 255 + i * 21, 6 + i % 4 * 1.5, amber, .52 * glint * flicker);
    }
    crystalGlints(ctx, seconds, [[64,332,8],[20,340,7],[26,426,10],[38,466,6],[106,489,9],[148,519,8]], tin, 5.3);
    flecks(ctx, seconds, 18, [12,321,194,282], amber, .76);
  }

  function ripple(ctx, x, y, progress) {
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = 'rgba(' + cyan + ',' + .80 * (1 - progress) + ')';
    ctx.beginPath();
    ctx.ellipse(x, y, 2 + progress * 26, 1 + progress * 5, -.06, 0, tau);
    ctx.stroke();
  }

  function slateEffects(ctx, seconds) {
    const vein = .5 + .5 * Math.sin(seconds * 1.31);
    for (const [x, y, radius] of [[43,144,57],[32,82,44],[394,404,35],[345,531,62]]) {
      glow(ctx, x, y, radius, cyan, .13 + .25 * vein);
    }
    crystalGlints(ctx, seconds, [[39,142,7],[45,72,7],[183,22,6],[394,405,8],[360,491,8],[337,532,8]], cyan, 5.6);
    for (let i = 0; i < 5; i++) {
      const at = (seconds * (.45 + .055 * i) + .382 * i) % 1;
      const x = [53,64,109,159,220][i];
      const ground = [351,393,502,527,510][i];
      if (at < .46) {
        const y = ground - 59 + (at / .46) ** 2 * 59;
        glow(ctx, x, y, 3.4, '201,249,255', .75);
      } else {
        ripple(ctx, x, ground, (at - .46) / .54);
      }
    }
    for (let i = 0; i < 14; i++) {
      const drift = Math.sin(seconds * 2.9 - i * .73);
      glow(ctx, (i < 7 ? 62 : 148) + drift * 11, 311 + i * 16, 4 + i % 5, cyan, .17 + .24 * (.5 + .5 * drift));
    }
    flecks(ctx, seconds, 10, [18,379,81,353], cyan, .52);
  }

  function cinderEffects(ctx, seconds) {
    const at = (seconds + .15) % 6.4;
    const glowBeat = .5 + .5 * Math.sin(seconds * 1.58);
    glow(ctx, 409, 83, 99, scarlet, .13 + .25 * glowBeat);
    glow(ctx, 110, 60, 56, '255,131,50', .24 + .15 * Math.sin(seconds * 6.8));

    const crest = [[113,121],[130,109],[147,99],[167,91],[190,104],[206,117],[230,99],[253,73],[276,47]];
    const sweep = (at - .74) / 1.46;
    crest.forEach(([x,y],i) => {
      const flash = pulse(sweep, i / (crest.length - 1), .17);
      if (flash > .035) {
        glow(ctx, x, y, 25, scarlet, .61 * flash);
        glow(ctx, x, y, 7, '255,137,68', .65 * flash);
      }
    });

    crystalGlints(ctx, seconds, [[447,29,8],[421,71,7],[408,107,10],[382,152,7],[313,507,11],[287,526,10]], scarlet, 5.4);
    flecks(ctx, seconds, 17, [14,397,155,329], '255,125,55', .73);
    flecks(ctx, seconds, 16, [328,541,101,429], scarlet, .78);
  }

  return (variant, image) => make(scenes[{normal: 'tin', ancient: 'slate', bloody: 'cinder'}[variant]], image,
    (ctx, scene, seconds) => {
      scene.effects(ctx, seconds);
      eyes(ctx, scene, seconds);
    });
})();

const huntArachnidArt = (() => {
  const width = 450;
  const height = 562;
  const tau = 2 * Math.PI;

  const {make, glow} = huntPortraitArt;

  const {pulse, flecks, crystalGlints} = huntMinePortraitEffects;

  const amber = '255,178,68';
  const cyan = '98,213,255';
  const scarlet = '255,50,27';
  const scenes = {
    copper: {
      eyes: [[.330,.383,5],[.349,.380,4],[.388,.379,4],[.418,.376,7],[.435,.391,5],[.486,.384,4]],
      color: amber, effects: copperEffects,
      patches: [
        {x: .147, y: .151, rx: .071, ry: .101, direction: 'x', motion: lanternSway},
        {x: .299, y: .527, rx: .061, ry: .096, direction: 'x', motion: leftJaw},
        {x: .437, y: .524, rx: .063, ry: .098, direction: 'x', motion: rightJaw},
        {x: .170, y: .835, rx: .136, ry: .075, direction: 'x', motion: waterSway}
      ]
    },
    fossil: {
      eyes: [[.381,.359,5],[.413,.358,5],[.440,.359,5],[.489,.360,6],[.526,.355,5],[.567,.353,5]],
      color: cyan, effects: fossilEffects,
      patches: [
        {x: .380, y: .506, rx: .064, ry: .111, direction: 'x', motion: leftJaw},
        {x: .551, y: .510, rx: .065, ry: .108, direction: 'x', motion: rightJaw},
        {x: .341, y: .842, rx: .263, ry: .146, direction: 'x', motion: waterSway},
        {x: .543, y: .736, rx: .104, ry: .080, direction: 'x', motion: waterSway}
      ]
    },
    garnet: {
      eyes: [[.358,.436,5],[.412,.419,7],[.431,.437,7],[.481,.437,7],[.513,.413,7],[.523,.432,5],[.568,.432,5]],
      color: scarlet, effects: garnetEffects,
      patches: [
        {x: .357, y: .572, rx: .068, ry: .110, direction: 'x', motion: rapidLeftJaw},
        {x: .574, y: .571, rx: .067, ry: .110, direction: 'x', motion: rapidRightJaw}
      ]
    }
  };

  function lanternSway(seconds, at) {
    return 9 * Math.sin(seconds * 1.55) * at ** 1.15;
  }
  function waterSway(seconds, at) {
    return 9 * Math.sin(seconds * 2.12 - at * 10.7) + 3 * Math.sin(seconds * 3.7 + at * 6);
  }
  function leftJaw(seconds, at) {
    return -(2 + 6 * pulse(seconds % 5.4, 1.1, .62)) * Math.sin(Math.PI * at);
  }
  function rightJaw(seconds, at) { return -leftJaw(seconds, at); }
  function rapidLeftJaw(seconds, at) {
    return -(1 + 11 * pulse(seconds % 5.4, 1.1, .27)) * Math.sin(Math.PI * at);
  }
  function rapidRightJaw(seconds, at) { return -rapidLeftJaw(seconds, at); }

  function eyes(ctx, scene, seconds) {
    const at = seconds % 5.4;
    scene.eyes.forEach(([x,y,radius], index) => {
      const start = scene.color === cyan ? .58 + index * .14 : .89 + index * .037;
      const flash = pulse(at, start, .34);
      const px = x * width;
      const py = y * height;
      glow(ctx, px, py, radius * 4.0, scene.color, .60 * flash);
      glow(ctx, px, py, radius * 1.22, scene.color, .93 * flash);
      glow(ctx, px - 1, py - 1, radius * .60, '255,248,223', .90 * flash);
    });
  }

  function silkSweep(ctx, seconds, path, color) {
    const [x0, y0, cx, cy, x1, y1] = path;
    const progress = (seconds * .39) % 1;
    for (let i = 0; i < 9; i++) {
      const at = progress - i * .022;
      if (at < 0) continue;
      const rest = 1 - at;
      const x = rest * rest * x0 + 2 * rest * at * cx + at * at * x1;
      const y = rest * rest * y0 + 2 * rest * at * cy + at * at * y1 + 4 * Math.sin(seconds * 2) * Math.sin(at * Math.PI);
      const strength = (1 - i / 10) * Math.sin(Math.PI * at);
      glow(ctx, x, y, 9, color, .48 * strength);
      glow(ctx, x, y, 2.8, '255,238,200', .82 * strength);
    }
  }

  function copperEffects(ctx, seconds) {
    const x = .147 * width + lanternSway(seconds, .62);
    const y = height * .163;
    const flicker = .62 + .22 * Math.sin(seconds * 7.4) + .14 * Math.sin(seconds * 11.4);
    glow(ctx, x, y, 94, amber, .24 + .42 * flicker);
    glow(ctx, x, y, 25, amber, .88 * flicker);
    glow(ctx, x, y, 9, '255,239,169', .94 * flicker);
    silkSweep(ctx, seconds, [19,107,118,182,148,126], amber);
    silkSweep(ctx, seconds + .49, [69,55,115,92,188,20], amber);
    crystalGlints(ctx, seconds, [[66,440,8],[102,465,7],[98,480,9],[56,490,7],[140,425,8]], amber, 5.2);
    flecks(ctx, seconds, 20, [6,341,157,280], amber, .67);
  }

  function waterDrop(ctx, x, origin, surface, at) {
    if (at < .50) {
      const y = origin + (at * 2) ** 2 * (surface - origin);
      glow(ctx, x, y, 3.5, '192,243,255', .84);
      return;
    }
    const progress = (at - .50) * 2;
    ctx.lineWidth = 1.3;
    ctx.strokeStyle = 'rgba(' + cyan + ',' + .87 * (1 - progress) + ')';
    ctx.beginPath();
    ctx.ellipse(x, surface, 3 + progress * 32, 1 + progress * 6, 0, 0, tau);
    ctx.stroke();
  }

  function fossilEffects(ctx, seconds) {
    glow(ctx, 283, 12, 127, cyan, .21 + .10 * Math.sin(seconds * .71));
    ctx.save();
    ctx.scale(1,.23);
    for (let i = 0; i < 3; i++) {
      const drift = (seconds * (.11 + i * .017) + i * .34) % 1;
      glow(ctx, drift * 688 - 118, (347 + i * 29) / .23, 164, '136,194,221', .36 * Math.sin(drift * Math.PI));
    }
    ctx.restore();
    const drops = [[191,344,419],[225,345,419],[174,295,399],[269,300,455],[139,263,463]];
    drops.forEach(([x, origin, surface], i) => {
      waterDrop(ctx,x,origin,surface,(seconds * (.49 + .035 * i) + i * .381) % 1);
    });
    for (let i = 0; i < 15; i++) {
      const glint = .5 + .5 * Math.sin(seconds * 3.2 - i * .62);
      glow(ctx, 185 + Math.sin(i * 2.27) * 75, 418 + i * 9, 6 + i % 5, cyan, .30 * glint);
    }
  }

  function garnetEffects(ctx, seconds) {
    const at = seconds % 5.4;
    const surge = pulse(at, 1.23, .52);
    glow(ctx, 196, 235, 110, scarlet, .12 + .40 * surge);
    glow(ctx, 131, 55, 68, amber, .27 + .13 * Math.sin(seconds * 6.4));
    const legs = [[144,257],[126,236],[103,207],[78,185],[55,162],[39,218],[24,259],[263,231],[302,198],[343,184],[370,233],[389,273],[381,313],[362,352]];
    legs.forEach(([x,y],i) => {
      const step = pulse(at, 1.34 + (i % 7) * .13, .18);
      if (step > .03) {
        glow(ctx, x, y, 26, scarlet, .57 * step);
        glow(ctx, x, y, 6, '255,127,61', .73 * step);
      }
    });
    crystalGlints(ctx, seconds, [[388,85,7],[416,73,8],[415,397,8],[311,434,10],[280,458,10],[180,516,8],[86,534,8]], scarlet, 5.4);
    flecks(ctx, seconds, 22, [22,478,387,393], '255,103,46', .72);
  }

  return (variant, image) => make(scenes[{normal: 'copper', ancient: 'fossil', bloody: 'garnet'}[variant]], image,
    (ctx, scene, seconds) => {
      scene.effects(ctx, seconds);
      eyes(ctx, scene, seconds);
    });
})();

const huntCaveBatArt = (() => {
  const width = 450;
  const height = 562;
  const tau = 2 * Math.PI;

  const {make, glow} = huntPortraitArt;

  const {pulse, flecks, crystalGlints, driftingMist} = huntMinePortraitEffects;

  const amber = '255,176,63';
  const cyan = '100,221,255';
  const scarlet = '255,47,37';
  const scenes = {
    rafters: {
      eyes: [[.289,.456,4],[.341,.461,5],[.359,.443,5],[.385,.424,5]],
      color: amber, effects: raftersEffects,
      patches: [
        {x: .102, y: .227, rx: .105, ry: .151, direction: 'y', motion: wingFlutter},
        {x: .871, y: .248, rx: .123, ry: .154, direction: 'y', motion: wingFlutter}
      ]
    },
    slate: {
      eyes: [[.259,.527,4],[.326,.544,5],[.347,.526,6],[.370,.507,6]],
      color: cyan, effects: slateEffects,
      patches: [
        {x: .117, y: .258, rx: .107, ry: .143, direction: 'y', motion: wingFlutter},
        {x: .930, y: .248, rx: .070, ry: .141, direction: 'y', motion: wingFlutter},
        {x: .290, y: .815, rx: .210, ry: .098, direction: 'x', motion: waterSway},
        {x: .532, y: .924, rx: .414, ry: .075, direction: 'x', motion: waterSway}
      ]
    },
    garnet: {
      eyes: [[.257,.430,4],[.267,.447,4],[.324,.448,6],[.343,.432,6],[.370,.411,7]],
      color: scarlet, effects: garnetEffects,
      patches: [
        {x: .107, y: .230, rx: .105, ry: .158, direction: 'y', motion: wingJolt},
        {x: .864, y: .264, rx: .137, ry: .134, direction: 'y', motion: wingJolt}
      ]
    }
  };

  function wingFlutter(seconds, at) {
    return (4.7 * Math.sin(seconds * 2.17 - at * 2.7) + 2.4 * Math.sin(seconds * 4.08 + at)) * Math.sin(Math.PI * at);
  }
  function wingJolt(seconds, at) {
    const beat = pulse(seconds % 5.6, 1.16, .34);
    return wingFlutter(seconds, at) + 11 * beat * Math.sin(Math.PI * at);
  }
  function waterSway(seconds, at) {
    return 9 * Math.sin(seconds * 2.12 - at * 10.7) + 3 * Math.sin(seconds * 3.7 + at * 6);
  }

  function eyes(ctx, scene, seconds) {
    const at = seconds % 5.4;
    scene.eyes.forEach(([x,y,radius], index) => {
      const start = scene.color === cyan ? .58 + index * .14 : .89 + index * .037;
      const flash = pulse(at, start, .34);
      const px = x * width;
      const py = y * height;
      glow(ctx, px, py, radius * 4.0, scene.color, .60 * flash);
      glow(ctx, px, py, radius * 1.22, scene.color, .93 * flash);
      glow(ctx, px - 1, py - 1, radius * .60, '255,248,223', .90 * flash);
    });
  }

  function raftersEffects(ctx, seconds) {
    [[42,311,60],[127,441,55],[258,412,37]].forEach(([x,y,size], i) => {
      const flicker = .65 + .21 * Math.sin(seconds * 7.1 + i) + .13 * Math.sin(seconds * 11.3 + i * 2);
      glow(ctx, x, y, size, amber, .56 * flicker);
      glow(ctx, x, y, 7, '255,234,160', .83 * flicker);
    });
    driftingMist(ctx, seconds, 374, '147,194,227', .36);
    flecks(ctx, seconds, 19, [20,452,165,272], amber, .58);
    crystalGlints(ctx, seconds, [[66,92,8],[111,137,7],[173,157,9],[288,96,8],[333,113,8],
      [358,145,7]], amber, 5.6);
  }

  function drippingSaliva(ctx, seconds, [x, fang, pool, delay, rate]) {
    const beat = (seconds * rate + delay) % 1;
    const release = .22;
    const impact = .48;
    if (beat < release) {
      const gather = beat / release;
      glow(ctx,x,fang + 2, 7, cyan,.42 * gather);
      ctx.beginPath();
      ctx.ellipse(x,fang + 1,1 + 1.3 * gather,1.5 + 2.7 * gather,0,0,tau);
      ctx.fillStyle = 'rgba(213,247,255,' + (.24 + .64 * gather) + ')';
      ctx.fill();
      return;
    }
    if (beat < impact) {
      const fall = (beat - release) / (impact - release);
      const y = fang + (pool - fang) * fall ** 1.85;
      glow(ctx,x,y,9,cyan,.71);
      ctx.beginPath();
      ctx.ellipse(x,y,2.2,3 + 4 * fall,0,0,tau);
      ctx.fillStyle = 'rgba(218,250,255,.93)';
      ctx.fill();
      return;
    }
    const spread = (beat - impact) / (1 - impact);
    glow(ctx,x,pool, 19 + spread * 19, cyan, .65 * (1 - spread) ** 1.8);
    if (spread < .31) {
      for (let i = 0; i < 5; i++) {
        glow(ctx,x + (i - 2) * 44 * spread,pool - 11 * Math.sin(spread * Math.PI / .31) - i % 3,4.5,
          '205,246,255',.80 * (1 - spread / .31));
      }
    }
    for (let i = 0; i < 3; i++) {
      const progress = spread - i * .16;
      if (progress <= 0 || progress >= 1) continue;
      const radius = 4 + progress * (52 - i * 7);
      ctx.strokeStyle = 'rgba(148,237,255,' + (.88 - i * .11) * (1 - progress) + ')';
      ctx.lineWidth = 1.2 + (1 - progress) * .55;
      ctx.beginPath();
      ctx.ellipse(x,pool,radius,2 + radius * .175,-.025,0,tau);
      ctx.stroke();
    }
  }

  function slateEffects(ctx, seconds) {
    glow(ctx,136,46,104,cyan,.17 + .11 * Math.sin(seconds * .72));
    driftingMist(ctx,seconds,337,'147,197,224',.29);
    for (let i = 0; i < 16; i++) {
      const phase = .5 + .5 * Math.sin(seconds * 3.1 - i * .65);
      glow(ctx,145+Math.sin(i * 2.17)*95,407 + i*8.8,6 + i%5,cyan,.37 * phase);
    }
    drippingSaliva(ctx,seconds,[120,385,415,.11,.46]);
    drippingSaliva(ctx,seconds,[152,386,439,.32,.41]);
  }

  function garnetEffects(ctx, seconds) {
    const at = seconds % 5.6;
    const surge = pulse(at,1.25,.55);
    glow(ctx,152,227,89,scarlet,.12 + .42 * surge);
    const wings = [[121,165],[97,144],[75,157],[46,130],[22,102],
      [268,159],[302,133],[323,112],[357,123],[392,128],[425,142]];
    wings.forEach(([x,y],i) => {
      const phase = i < 5 ? i : i - 5;
      const glowBeat = pulse(at,1.24+phase*.15,.24);
      if(glowBeat > .03) {
        glow(ctx,x,y,31,scarlet,.59*glowBeat);
        glow(ctx,x,y,7,'255,111,64',.62*glowBeat);
      }
    });
    driftingMist(ctx,seconds,402,'138,179,213',.29);
    crystalGlints(ctx,seconds,[[416,432,8],[380,474,8],[374,510,9],[300,530,8],[233,535,9]],
      scarlet,5.6);
    flecks(ctx,seconds,18,[12,520,410,366],'255,123,72',.58);
  }

  return (variant, image) => make(scenes[{normal: 'rafters', ancient: 'slate', bloody: 'garnet'}[variant]], image,
    (ctx, scene, seconds) => {
      scene.effects(ctx, seconds);
      eyes(ctx, scene, seconds);
    });
})();

const huntGolemArt = (() => {
  const width = 450;
  const height = 562;
  const tau = 2 * Math.PI;

  const {make, glow} = huntPortraitArt;

  const {pulse, flecks, crystalGlints, driftingMist} = huntMinePortraitEffects;

  const amber = '255,169,59';
  const cyan = '87,233,255';
  const scarlet = '255,47,36';
  const scenes = {
    ore: {
      eyes: [[.374,.170,7],[.435,.166,8]], color: amber, effects: oreEffects,
      patches: [
        {x: .246, y: .569, rx: .028, ry: .043, direction: 'x', motion: lanternSway},
        {x: .277, y: .105, rx: .084, ry: .060, direction: 'y', motion: rubbleSway},
        {x: .552, y: .047, rx: .093, ry: .046, direction: 'y', motion: rubbleSway}
      ]
    },
    keeper: {
      eyes: [[.408,.147,8],[.465,.141,9]], color: cyan, effects: keeperEffects,
      patches: [
        {x: .036, y: .612, rx: .033, ry: .061, direction: 'y', motion: fallsSway},
        {x: .068, y: .783, rx: .068, ry: .053, direction: 'y', motion: fallsSway},
        {x: .280, y: .884, rx: .280, ry: .065, direction: 'x', motion: waterSway},
        {x: .591, y: .928, rx: .334, ry: .067, direction: 'x', motion: waterSway}
      ]
    },
    garnet: {
      eyes: [[.364,.229,8],[.430,.221,9]], color: scarlet, effects: garnetEffects,
      patches: []
    }
  };

  function lanternSway(seconds, at) {
    return 8 * Math.sin(seconds * 1.45) * at;
  }
  function rubbleSway(seconds, at) {
    return (5.5 * Math.sin(seconds * 1.63 - 2 * at) + 2.6 * Math.sin(seconds * 3.9)) * Math.sin(Math.PI * at);
  }
  function fallsSway(seconds, at) {
    return 6 * Math.sin(seconds * 4.4 - at * 8) + 3 * Math.sin(seconds * 7.9 + at * 2);
  }
  function waterSway(seconds, at) {
    return 9 * Math.sin(seconds * 2.2 - at * 10.9) + 3 * Math.sin(seconds * 3.7 + at * 6);
  }

  function eyes(ctx, scene, seconds) {
    const at = seconds % 5.4;
    scene.eyes.forEach(([x,y,radius], index) => {
      const start = scene.color === cyan ? .58 + index * .14 : .89 + index * .037;
      const flash = pulse(at, start, .34);
      const px = x * width;
      const py = y * height;
      glow(ctx, px, py, radius * 4.0, scene.color, .60 * flash);
      glow(ctx, px, py, radius * 1.22, scene.color, .93 * flash);
      glow(ctx, px - 1, py - 1, radius * .60, '255,248,223', .90 * flash);
    });
  }

  function rockFlake(ctx, x, y, size, angle, alpha) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#292523';
    ctx.beginPath();
    ctx.moveTo(-size,0);
    ctx.lineTo(-size*.28,-size*.78);
    ctx.lineTo(size*.70,-size*.6);
    ctx.lineTo(size,size*.30);
    ctx.lineTo(size*.12,size*.85);
    ctx.fill();
    ctx.fillStyle = '#776656';
    ctx.beginPath();
    ctx.moveTo(-size,0);
    ctx.lineTo(-size*.28,-size*.78);
    ctx.lineTo(size*.70,-size*.6);
    ctx.lineTo(size*.13,size*.21);
    ctx.fill();
    ctx.restore();
  }

  function oreEffects(ctx, seconds) {
    const lamp = .62 + .23 * Math.sin(seconds * 7.65) + .12 * Math.sin(seconds * 11.1);
    const x = width * .246 + lanternSway(seconds,.56), y = height * .572;
    glow(ctx,x,y,61,amber,.56*lamp);
    glow(ctx,x,y,7,'255,232,164',.93*lamp);
    glow(ctx,125,341,32,amber,.30*lamp);
    driftingMist(ctx,seconds,353,'147,183,203',.24);
    for (let i=0; i<18; i++) {
      const fall = (seconds * (.22 + .025 * (i % 4)) + .618 * i) % 1;
      const px = 40 + (i * .38197 % 1) * 334 + fall * Math.cos(i * 4.1) * 51;
      const py = 12 + (i % 5) * 14 + fall ** 1.7 * (100 + i % 7 * 11);
      rockFlake(ctx,px,py,2+i%5,i+fall*9,.83*Math.sin(Math.PI*fall));
    }
    crystalGlints(ctx,seconds,[[175,131,8],[193,224,9],[201,245,8],[225,260,8],[260,270,8],
      [338,181,9],[395,309,9],[400,387,8]],amber,5.6);
  }

  function waterImpact(ctx, seconds, [x, lip, surface, rate, phase]) {
    const at = (seconds * rate + phase) % 1;
    if (at < .48) {
      const y = lip + (surface - lip) * (at / .48) ** 1.72;
      glow(ctx,x,y,6,cyan,.72);
      ctx.fillStyle = 'rgba(198,247,254,.88)';
      ctx.fillRect(x - .8,y - 2,1.6,5);
      return;
    }
    const spread = (at - .48) / .52;
    glow(ctx,x,surface,16+spread*12,cyan,.58*(1-spread));
    for(let i=0;i<2;i++) {
      const ring = spread-i*.25;
      if(ring <= 0 || ring >= 1) continue;
      ctx.strokeStyle='rgba(169,245,255,'+(.82-i*.16)*(1-ring)+')';
      ctx.lineWidth=1.45;
      ctx.beginPath();
      ctx.ellipse(x,surface,4+ring*47,1.7+ring*8.1,-.02,0,tau);
      ctx.stroke();
    }
  }

  function keeperEffects(ctx, seconds) {
    glow(ctx,92,468,98,cyan,.20+.11*Math.sin(seconds*1.1));
    driftingMist(ctx,seconds,366,'155,216,232',.31);
    const cascades = [[17,319,48],[20,439,27],[139,428,32],[190,456,32],[203,458,38],[239,457,41],
      [288,477,32],[323,496,21]];
    cascades.forEach(([x,y,len],i)=>{
      for (let j=0;j<5;j++) {
        const flow=(seconds*(.91+i%3*.19)+j*.21+i*.17)%1;
        const py=y+len*flow;
        const strength=.57*Math.sin(flow*Math.PI);
        ctx.strokeStyle='rgba(150,229,244,'+strength+')';
        ctx.lineWidth=1+j%2*.45;
        ctx.beginPath();
        ctx.moveTo(x+j*1.6,py-6);
        ctx.lineTo(x+j*1.6+.8*flow,py+3);
        ctx.stroke();
      }
    });
    [[188,477,500,.58,.11],[239,480,506,.47,.28],[289,486,516,.55,.54],[321,500,525,.43,.37],
      [65,453,472,.52,.18]].forEach(drop=>waterImpact(ctx,seconds,drop));
    for (let i=0;i<19;i++) {
      const beat=.5+.5*Math.sin(seconds*3.2-i*.61);
      const x=178+Math.sin(i*2.43)*143;
      glow(ctx,x,468+i*4.2,5+i%4*2,cyan,.54*beat**2);
    }
  }

  function runAlongCrack(ctx, seconds, path, start, rgb) {
    const progress = ((seconds % 5.7) - start) / 1.72;
    const steps = path.length - 1;
    for(let i=0; i<=42; i++) {
      const at=i/42;
      const light=pulse(progress,at,.137)*Math.sin(at*Math.PI);
      if(light<.026) continue;
      const segment=Math.min(steps-1,Math.floor(at*steps));
      const t=at*steps-segment;
      const [ax,ay]=path[segment];
      const [bx,by]=path[segment+1];
      const x=ax+(bx-ax)*t, y=ay+(by-ay)*t;
      glow(ctx,x,y,19,rgb,.62*light);
      glow(ctx,x,y,4.7,'255,135,73',.77*light);
    }
  }

  function garnetEffects(ctx, seconds) {
    const beat=seconds%5.7;
    const power=.92*pulse(beat,1.24,.48)+.27*pulse(beat,2.11,.25);
    glow(ctx,197,246,118,scarlet,.13+.57*power);
    glow(ctx,197,246,35,scarlet,.81*power);
    glow(ctx,197,246,11,'255,191,121',.89*power);
    runAlongCrack(ctx,seconds,[[197,246],[169,233],[124,226],[78,232],[52,245],[41,277],[47,305],[34,337],[25,354]],1.37,scarlet);
    runAlongCrack(ctx,seconds,[[197,246],[231,255],[272,231],[315,225],[354,229],[384,249],[361,279],[338,315],[329,337]],1.43,scarlet);
    runAlongCrack(ctx,seconds,[[354,266],[358,291],[375,314],[392,347],[401,369],[381,408],[372,432]],2.12,scarlet);
    crystalGlints(ctx,seconds,[[21,47,8],[48,56,8],[338,116,9],[381,100,9],[95,117,8],[128,459,9],
      [27,486,9],[354,526,8],[412,519,10]],scarlet,5.7);
    driftingMist(ctx,seconds,407,'189,100,104',.25);
    flecks(ctx,seconds,20,[20,495,404,384],'255,102,56',.62);
  }

  return (variant, image) => make(scenes[{normal: 'ore', ancient: 'keeper', bloody: 'garnet'}[variant]], image,
    (ctx, scene, seconds) => {
      scene.effects(ctx, seconds);
      eyes(ctx, scene, seconds);
    });
})();

const huntMineArt = (() => {
  const settings = {
    map: {
      width: 640, height: 360, speed: 1, strength: 1,
      torches: [[.656,.202,.033],[.801,.296,.029],[.882,.379,.018],[.961,.436,.013],[.961,.512,.011]],
      ore: [[.480,.479],[.523,.447],[.555,.421],[.609,.438],[.671,.446],[.724,.451],[.778,.473]],
      rails: [[.875,.637],[.915,.572],[.900,.711],[.835,.792],[.869,.877]]
    },
    battle: {
      width: 480, height: 480, speed: .78, strength: .65,
      torches: [[.207,.108,.047],[.655,.329,.033],[.799,.379,.027],[.879,.427,.018],[.956,.456,.014],[.964,.494,.012]],
      ore: [[.441,.479],[.493,.472],[.553,.460],[.610,.457],[.688,.477],[.736,.473],[.319,.831]],
      rails: [[.913,.633],[.883,.689],[.859,.758],[.800,.797],[.721,.844]]
    }
  };

  function makeCanvas(w, h) {
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    return el;
  }

  function glow(ctx,x,y,rx,ry,rgb,opacity) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(rx,ry);
    const halo = ctx.createRadialGradient(0,0,0,0,0,1);
    halo.addColorStop(0, 'rgba(' + rgb + ',' + opacity + ')');
    halo.addColorStop(.42, 'rgba(' + rgb + ',' + opacity * .50 + ')');
    halo.addColorStop(1, 'rgba(' + rgb + ',0)');
    ctx.fillStyle = halo;
    ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }

  function torch(ctx, x, y, size, time, strength) {
    const flutter = .60 + .22 * Math.sin(time * 7.5) + .13 * Math.sin(time * 11.4);
    const sway = size * .23 * Math.sin(time * 5.7);
    glow(ctx,x,y - size*.25,size*5.1,size*6.6,'255,131,38',strength*(.23+.32*flutter));
    glow(ctx,x+sway*.22,y-size*.37,size*1.68,size*2.05,'255,170,56',strength*.60*flutter);
    ctx.fillStyle = 'rgba(255,144,42,' + strength * (.34+.51*flutter) + ')';
    ctx.beginPath();
    ctx.moveTo(x-size*.32,y);
    ctx.quadraticCurveTo(x-size*.67,y-size*.55,x+sway,y-size*(.66+flutter));
    ctx.quadraticCurveTo(x+size*.66,y-size*.79,x+size*.34,y);
    ctx.fill();
    glow(ctx,x+sway*.30,y-size*.24,size*.44,size*.73,'255,229,152',strength*.86*flutter);
  }

  function oreAndRails(ctx, cfg, time) {
    const {width,height,ore,rails,strength} = cfg;
    ore.forEach(([px,py],i) => {
      const at = (time*.35 + i*.15) % 1;
      const shine = Math.sin(Math.PI*at)**11;
      if (shine < .025) return;
      const x = width*px, y = height*py;
      glow(ctx,x,y,15+i%3*3,7+i%3,'255,152,49',strength*.70*shine);
      glow(ctx,x,y,3.7,2.2,'255,233,169',strength*.89*shine);
    });
    rails.forEach(([px,py],i) => {
      const flicker = (.5+.5*Math.sin(time*4.1-i*.73))**2;
      const x = width*px + 4*Math.sin(time*1.22+i), y = height*py;
      glow(ctx,x,y,8+i*2.3,2.4,'242,166,86',.68*strength*flicker);
    });
  }

  function air(ctx, cfg, time) {
    const {width,height,strength} = cfg;
    for (let i=0;i<2;i++) {
      const drift=(time*(.086+i*.027)+i*.41)%1;
      glow(ctx,width*(.64+drift*.36),height*(.53+i*.098),width*.19,height*(.030+i*.016),
        '156,161,168',strength*.30*Math.sin(Math.PI*drift));
    }
    for (let i=0;i<25;i++) {
      const travel=(time*(.125+.027*(i%4))+i*.618)%1;
      const x=width*(.055+(i*.38197%1)*.86)+25*travel+7*Math.sin(time*1.65+i);
      const y=height*(.76-(.23+i%5*.074)*travel);
      const opacity=strength*Math.sin(Math.PI*travel);
      if(i%4===0) {
        glow(ctx,x,y,4+i%3,5+i%4,'255,160,52',opacity*.52);
        glow(ctx,x,y,1.8,2.5,'255,223,135',opacity*.89);
      } else {
        glow(ctx,x,y,1.6+i%3*.51,1.4+i%3*.42,'208,189,159',opacity*.63);
      }
    }
  }

  function drawScene({ctx,config}, time) {
    const {width,height,torches,strength}=config;
    ctx.clearRect(0,0,width,height);
    for (const [index,[x,y,size]] of torches.entries()) {
      torch(ctx,width*x,height*y,width*size,time+index*1.47,strength);
    }
    oreAndRails(ctx,config,time);
    air(ctx,config,time);
  }

  return mode => {
    const config = settings[mode];
    const canvas = makeCanvas(config.width, config.height);
    const ctx = canvas.getContext('2d');
    return {canvas, frame: seconds => drawScene({ctx, config}, seconds * config.speed)};
  };
})();
