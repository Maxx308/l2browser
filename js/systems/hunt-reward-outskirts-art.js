// Утверждённые эффекты Окраин. Превью и игра используют те же точки на исходных портретах.
const huntOutskirtsPortraits = (() => {
  const {make, glow} = huntPortraitArt;
  const width = 400;
  const height = 500;
  const warmWhite = '255,240,208';

  function pulse(time, center, span) {
    return Math.exp(-(((time - center) / span) ** 2));
  }

  function portrait(scenes) {
    for (const scene of Object.values(scenes)) {
      scene.patches = [];
      if (scene.patch) {
        const [left, top, w, h, travel] = scene.patch;
        scene.patches.push({
          x: (left + w / 2) / width, y: (top + h / 2) / height,
          rx: w / 2 / width, ry: h / 2 / height, direction: 'x',
          motion: (time, at) => at * travel * (Math.sin(time * 2.7 - at * 2) + .32 * Math.sin(time * 4.3 - at * 5))
        });
      }
    }
    return (variant, image) => make(scenes[variant], image, (ctx, scene, seconds) => {
      ctx.save();
      scene.effects(ctx, seconds, seconds % 6.4, scene);
      ctx.restore();
    }, width, height);
  }

  function eyes(ctx, scene, power) {
    for (const [x,y] of scene.eyes) {
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(-.43);
      ctx.scale(1,.7);
      glow(ctx,0,0,10,scene.color,.53 * power);
      glow(ctx,0,0,5,scene.color,.97 * power);
      glow(ctx,0,0,2.7,warmWhite,.95 * power);
      ctx.restore();
    }
  }

  function ring(ctx,x,y,radius,ratio,color,power) {
    ctx.strokeStyle = 'rgba('+color+','+Math.max(0,power)+')';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.ellipse(x,y,radius,radius*ratio,0,0,Math.PI*2);
    ctx.stroke();
  }

  function haze(ctx,x,y,radius,ratio,color,power) {
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(1,ratio);
    glow(ctx,0,0,radius,color,power);
    ctx.restore();
  }

  const undeadMilitia = (() => {
    const amber = '255,161,65';
    const green = '82,255,177';
    const red = '255,48,53';
    const scenes = {
      watch: {eyes: [[184,102],[202,98]], color: amber, patch: [242,119,123,83,4.2], effects: drawWatch},
      oath: {eyes: [[155,77],[184,75]], color: green, patch: [269,111,125,94,4.8], effects: drawOath},
      banner: {eyes: [[179,82],[204,74]], color: red, patch: [261,0,139,170,7.5], effects: drawBanner}
    };

    function drawWatch(ctx, time, cycle, scene) {
      ctx.globalCompositeOperation = 'screen';
      ctx.lineWidth = 1.2;
      for (let i=0; i<43; i++) {
        const y = (i*127.17 + time*(182 + i%5*35)) % 540 - 20;
        const x = (35 + i*73.83 + y*.27) % 432 - 16;
        ctx.strokeStyle = `rgba(171,209,244,${.16 + i%5*.065})`;
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.lineTo(x+3+i%3,y+10+i%6);
        ctx.stroke();
      }
      const flicker = .66 + .14 * Math.sin(time*5.2) + .10 * Math.sin(time*13.8);
      glow(ctx,353,75,65,amber,.62*flicker);
      glow(ctx,353,76,15,warmWhite,.64*flicker);
      glow(ctx,375,446,42,amber,.34*flicker);
      ctx.lineWidth = 1.1;
      for (let i=0; i<7; i++) {
        const age = (time*.93 + i*.371) % 1;
        const x = 357 + i*8 % 36;
        const y = 410 + i*29 % 85;
        ctx.strokeStyle = `rgba(255,195,104,${.5 * (1-age)})`;
        ctx.beginPath();
        ctx.ellipse(x,y,2+14*age,1+3.1*age,-.04,0,Math.PI*2);
        ctx.stroke();
      }
      eyes(ctx,scene,.13 + .84*pulse(cycle,.92,.38) + .48*pulse(cycle,4.3,.44));
    }

    function drawOath(ctx, time, cycle, scene) {
      ctx.globalCompositeOperation = 'screen';
      eyes(ctx,scene,.18 + .81*pulse(cycle,1.19,.46) + .66*pulse(cycle,4.55,.49));
      const links = [[198,159],[226,153],[248,169],[260,192],[269,221]];
      links.forEach(([x,y],i) => {
        const power = pulse(cycle,1.41+i*.24,.27);
        glow(ctx,x,y,25,green,.56*power);
        glow(ctx,x,y,8,'148,255,204',.55*power);
      });
      for (let i=0; i<5; i++) {
        const at = (time*.13 + i*.21) % 1;
        const x = 12 + at * 102;
        const y = 212 + (i*63 % 203) + 10*Math.sin(time*.7+i);
        ctx.save();
        ctx.translate(x,y);
        ctx.scale(1,.21);
        glow(ctx,0,0,82,'142,184,218',.3*Math.sin(at*Math.PI));
        ctx.restore();
      }
      motes(ctx,time,green,238,440,148,220,15);
    }

    function drawBanner(ctx, time, cycle, scene) {
      ctx.globalCompositeOperation = 'screen';
      eyes(ctx,scene,.16 + .83*pulse(cycle,.69,.36) + .72*pulse(cycle,3.95,.49));
      motes(ctx,time,red,12,510,388,255,26);
      const progress = (cycle - .89) / 1.28;
      for (let i=0; i<=16; i++) {
        const at = i/16;
        const power = pulse(progress,at,.16);
        const x = 277 + (34-277)*at;
        const y = 384 + (481-384)*at;
        glow(ctx,x,y,21,red,.70*power);
        glow(ctx,x,y,5,warmWhite,.83*power);
      }
      glow(ctx,34,481,33,red,.73*pulse(cycle,2.14,.20));
    }

    function motes(ctx, time, color, left, bottom, spread, rise, count) {
      for (let i=0; i<count; i++) {
        const age = (time*(.17+i%6*.019) + i*.618) % 1;
        const x = left + i*.379 % 1 * spread + age*30 + 9*Math.sin(time*1.6+i);
        const y = bottom - rise*age - i*11 % 62;
        const strength = Math.sin(age*Math.PI) * (.44 + i%4*.13);
        glow(ctx,x,y,4+i%4,color,strength*.72);
        glow(ctx,x,y,1.7,warmWhite,strength*.74);
      }
    }

    return portrait({normal: scenes.watch, ancient: scenes.oath, bloody: scenes.banner});
  })();

  const boneHound = (() => {
    const amber = '255,152,52';
    const blue = '87,218,255';
    const red = '255,48,57';
    const scenes = {
      chain: {eyes: [[96,190],[66,196]], color: amber, patch: [147,214,44,77,5.6], effects: drawChain},
      frost: {eyes: [[97,151]], color: blue, effects: drawFrost},
      scarlet: {eyes: [[91,199],[47,200]], color: red, patch: [167,188,86,142,5.2], effects: drawScarlet}
    };

    function drawChain(ctx,time,cycle,scene) {
      ctx.globalCompositeOperation = 'screen';
      const flicker = .66 + .19*Math.sin(time*6) + .09*Math.sin(time*13);
      glow(ctx,130,31,53,amber,.62*flicker);
      glow(ctx,130,31,12,warmWhite,.63*flicker);
      haze(ctx,80,434,62,.32,amber,.42*flicker);
      eyes(ctx,scene,.09 + .85*pulse(cycle,.98,.46) + .62*pulse(cycle,4.2,.43));
      for (let i=0; i<36; i++) {
        const y = (i*117.3 + time*(177+i%5*35))%530-16;
        const x = (454+i*79.17-y*.31)%428-13;
        ctx.strokeStyle = 'rgba(177,211,240,'+(.14+i%5*.048)+')';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.lineTo(x-3-i%3,y+10+i%6);
        ctx.stroke();
      }
      const age = (time*.63+.28)%1;
      for (let i=0; i<3; i++) {
        const wave = age-i*.15;
        if (wave > 0) ring(ctx,172,425,5+38*wave,.23,'205,220,232',.57*(1-wave));
      }
      if (age < .67) {
        for (let i=0; i<13; i++) {
          const x = 170 + (i*11%29-14) + (i*19%81-40)*age;
          const y = 425 - (14+i%6*5)*Math.sin(age/.67*Math.PI);
          glow(ctx,x,y,2.4+i%2,warmWhite,.69*(1-age/.67));
        }
      }
    }

    function drawFrost(ctx,time,cycle,scene) {
      ctx.globalCompositeOperation = 'screen';
      const breath = pulse(cycle,1.34,.66) + .78*pulse(cycle,4.55,.65);
      for (let i=0; i<7; i++) {
        const age = (time*.91+i*.147)%1;
        const x = 76-age*(66+i%3*13);
        const y = 209+age*(8+i%4*6)+Math.sin(time*2+i)*5;
        haze(ctx,x,y,9+30*age,.46,'154,212,248',.41*breath*Math.sin(age*Math.PI));
      }
      eyes(ctx,scene,.17 + .82*pulse(cycle,1.09,.39) + .54*pulse(cycle,4.3,.51));
      for (let i=0; i<17; i++) {
        const age = (time*.35+i*.618)%1;
        const x = 12+i*37%378+Math.sin(time+i)*13;
        const y = 55+i*71%346+age*31;
        glow(ctx,x,y,2.6+i%3,blue,.56*Math.sin(age*Math.PI));
      }
      for (let i=0; i<3; i++) {
        const fall = (time*.58+i*.29)%1;
        const x = 73+i*12;
        if (fall < .73) {
          const y = 232+174*(fall/.73)**2;
          glow(ctx,x,y,3,'188,232,255',.83);
          glow(ctx,x,y-4,2,blue,.45);
        } else {
          const wave = (fall-.73)/.27;
          ring(ctx,x,406,3+19*wave,.23,'169,217,248',.75*(1-wave));
        }
      }
    }

    function drawScarlet(ctx,time,cycle,scene) {
      ctx.globalCompositeOperation = 'screen';
      eyes(ctx,scene,.14 + .85*pulse(cycle,.83,.4) + .72*pulse(cycle,4.67,.51));
      const spines = [[76,126],[111,95],[140,69],[171,53],[207,45],[241,58],[273,79]];
      spines.forEach(([x,y],i) => {
        const power = pulse(cycle,1.05+i*.255,.30) + .56*pulse(cycle,4.9+i*.12,.21);
        glow(ctx,x,y,23,red,.74*power);
        glow(ctx,x,y,7,'255,106,108',.92*power);
      });
      for (let i=0; i<6; i++) {
        const age = (time*.115+i*.17)%1;
        const x = 28+age*344;
        const y = 351+i*29;
        haze(ctx,x,y,62+i%3*10,.29,'143,57,79',.37*Math.sin(age*Math.PI));
      }
      for (let i=0; i<18; i++) {
        const age = (time*(.17+i%4*.037)+i*.618)%1;
        const x = 22+i*59%370+32*age;
        const y = 462-i*13%82-age*133;
        const power = Math.sin(age*Math.PI);
        glow(ctx,x,y,4+i%3,red,.69*power);
        glow(ctx,x,y,1.7,warmWhite,.61*power);
      }
    }

    return portrait({normal: scenes.chain, ancient: scenes.frost, bloody: scenes.scarlet});
  })();

  const ghoul = (() => {
    const amber = '255,168,75';
    const blue = '81,244,238';
    const ember = '255,79,31';
    const scenes = {
      ditch: {eyes: [[136.1,101.7],[165.1,87.7]], color: amber, patch: [178,204,97,145,5.3], effects: drawDitch},
      grave: {eyes: [[119.3,45.9],[142.7,35.1]], color: blue, effects: drawGrave},
      ember: {eyes: [[112.5,64.1],[140.3,51.1]], color: ember, patch: [204,118,90,128,4.0], effects: drawEmber}
    };

    function drawDitch(ctx,time,cycle,scene) {
      ctx.globalCompositeOperation = 'screen';
      const flicker = .66 + .19*Math.sin(time*6) + .09*Math.sin(time*13);
      glow(ctx,76,80,54,amber,.62*flicker);
      glow(ctx,76,80,11,warmWhite,.65*flicker);
      haze(ctx,121,450,67,.29,amber,.47*flicker);
      eyes(ctx,scene,.1 + .88*pulse(cycle,.85,.39) + .64*pulse(cycle,4.62,.45));
      [[267,175],[296,114],[342,129],[366,175]].forEach(([x,y],i) => {
        const power = .07 + .64*pulse(cycle,1.04+i*.16,.23);
        glow(ctx,x,y,12,amber,power*.8);
        glow(ctx,x,y,3,warmWhite,power*.68);
      });
      ctx.lineWidth = 1.15;
      for (let i=0; i<43; i++) {
        const y = (i*117.3 + time*(177+i%5*35))%530-16;
        const x = (454+i*79.17-y*.31)%428-13;
        ctx.strokeStyle = 'rgba(177,211,240,'+(.15+i%5*.05)+')';
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.lineTo(x-3-i%3,y+10+i%6);
        ctx.stroke();
      }
      for (let i=0; i<9; i++) {
        const age = (time*.78 + i*.38197)%1;
        const x = 56+i*29%238;
        const y = 425+i*13%56;
        ring(ctx,x,y,3+19*age,.26,'226,196,160',.58*(1-age));
        if (age < .24) glow(ctx,x + (i%2 ? -1 : 1)*15*age,y-50*age,2.4,warmWhite,.77*(1-age/.24));
      }
    }

    function drawGrave(ctx,time,cycle,scene) {
      ctx.globalCompositeOperation = 'screen';
      eyes(ctx,scene,.14 + .85*pulse(cycle,1.04,.42) + .67*pulse(cycle,4.68,.46));
      const crack = [[305,227],[298,245],[279,265],[264,281],[254,312],[239,341],[229,373],[209,400],[198,433]];
      ctx.lineCap = 'round';
      ctx.lineWidth = 1.2;
      for (let i=0; i<crack.length-1; i++) {
        const [x,y] = crack[i];
        const [nextX,nextY] = crack[i+1];
        const strength = pulse(cycle,1.38+i*.19,.39);
        glow(ctx,x,y,21,blue,.56*strength);
        ctx.strokeStyle = 'rgba(161,250,242,'+(.52*strength)+')';
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.lineTo(nextX,nextY);
        ctx.stroke();
      }
      for (let i=0; i<11; i++) {
        const age = (time*(.21 + i%3*.045)+i*.38197)%1;
        const x = 73+i*43%280 + Math.sin(age*5.2+i)*29;
        const y = 503-i*19%126 - age*96;
        const power = Math.sin(age*Math.PI)*(.38+.27*pulse(cycle,2.4,.74));
        haze(ctx,x,y,27+i%4*10,.42,blue,.37*power);
        glow(ctx,x+9,y-7,3.8,blue,.66*power);
      }
      [[317,217],[325,225],[345,221],[258,280],[256,301],[249,324]].forEach(([x,y],i) => {
        const power = pulse(cycle,1.33+i*.15,.27);
        glow(ctx,x,y,13,blue,.57*power);
      });
    }

    function drawEmber(ctx,time,cycle,scene) {
      ctx.globalCompositeOperation = 'screen';
      eyes(ctx,scene,.16 + .83*pulse(cycle,.78,.39) + .62*pulse(cycle,4.69,.55));
      const arm = [[338,216],[333,233],[323,251],[313,268],[297,287],[285,303],[274,320]];
      for (let i=0; i<arm.length; i++) {
        const [x,y] = arm[i];
        const power = pulse(cycle,1.02+i*.18,.36) + .52*pulse(cycle,4.83+i*.123,.30);
        glow(ctx,x,y,23,ember,.69*power);
        glow(ctx,x,y,6,'255,157,63',.90*power);
      }
      [[224,379],[268,392],[312,400],[349,385]].forEach(([x,y],i) => {
        const power = pulse(cycle,2.25+i*.23,.31) + .52*pulse(cycle,5.50+i*.16,.28);
        glow(ctx,x,y,20,ember,.75*power);
        glow(ctx,x,y,5,warmWhite,.94*power);
      });
      const flare = .58+.17*Math.sin(time*6.2)+.10*Math.sin(time*11.3);
      glow(ctx,319,451,68,'255,105,24',.54*flare);
      glow(ctx,341,452,23,amber,.62*flare);
      for (let i=0; i<30; i++) {
        const age = (time*(.19+i%6*.041)+i*.618)%1;
        const x = 195+i*47%184 + age*41+8*Math.sin(age*11+i);
        const y = 481-i*13%47-age*(175+i%4*22);
        const power = Math.sin(age*Math.PI);
        glow(ctx,x,y,3.8+i%4,ember,.72*power);
        glow(ctx,x,y,1.8,warmWhite,.76*power);
      }
    }

    return portrait({normal: scenes.ditch, ancient: scenes.grave, bloody: scenes.ember});
  })();

  const weeper = (() => {
    const amber = '255,168,75';
    const jade = '75,248,207';
    const red = '255,52,81';
    const scenes = {
      gate: {eyes: [[91.9,101.25],[119.9,89.29]], color: '166,239,231', patch: [140,60,177,116,7.1], effects: drawGate},
      crypt: {eyes: [[87.69,120.09],[112.88,107.75]], color: jade, effects: drawCrypt},
      scarlet: {eyes: [[176.43,99.09],[199.22,95.09]], color: red, patch: [242,79,151,143,6.7], effects: drawScarlet}
    };

    function drawGate(ctx,time,cycle,scene) {
      ctx.globalCompositeOperation = 'screen';
      const flicker = .66 + .19*Math.sin(time*6) + .09*Math.sin(time*13);
      glow(ctx,347,122,53,amber,.63*flicker);
      glow(ctx,347,122,11,warmWhite,.65*flicker);
      haze(ctx,82,451,33,.43,amber,.3*flicker);
      eyes(ctx,scene,.10 + .89*pulse(cycle,.85,.39) + .64*pulse(cycle,4.62,.45));
      ctx.lineWidth = 1.15;
      for (let i=0; i<43; i++) {
        const y = (i*117.3 + time*(177+i%5*35))%530-16;
        const x = (454+i*79.17-y*.31)%428-13;
        ctx.strokeStyle = 'rgba(177,211,240,'+(.15+i%5*.05)+')';
        ctx.beginPath();
        ctx.moveTo(x,y);
        ctx.lineTo(x-3-i%3,y+10+i%6);
        ctx.stroke();
      }
      for (let i=0; i<6; i++) {
        const age = (time*.17+i*.38197)%1;
        const x = 25+i*49 + age*85;
        const y = 459-i*29%119 - age*26;
        haze(ctx,x,y,47+i%3*11,.38,'140,184,199',.26*Math.sin(age*Math.PI));
      }
    }

    function drawCrypt(ctx,time,cycle,scene) {
      ctx.globalCompositeOperation = 'screen';
      const flash = pulse(cycle,1.04,.46) + .8*pulse(cycle,4.64,.52);
      eyes(ctx,scene,.14 + .85*flash);
      const reflection = .13 + .24*pulse(cycle,1.23,.57) + .18*pulse(cycle,4.85,.64);
      for (let i=0; i<6; i++) {
        const x = 104 + 7*Math.sin(time*2.7 + i*2.3);
        haze(ctx,x,404+i*10,8+i*2.2,.20,jade,reflection*(.74 + .26*Math.sin(time*4 - i*.83)));
      }
      const drops = [[180,373,389],[211,369,390],[237,381,394],[86,314,359],[126,323,377]];
      drops.forEach(([x,fromY,waterY],i) => {
        const age = (time*(.54 + i*.027) + i*.367)%1;
        if (age < .48) {
          const y = fromY + (waterY-fromY)*(age/.48)**2;
          glow(ctx,x,y,2.4,'193,255,233',.77);
          glow(ctx,x,y-3,1.8,jade,.48);
          return;
        }
        const wave = (age-.48)/.52;
        ring(ctx,x,waterY,3+34*wave,.25,'131,255,222',.75*(1-wave));
        if (wave > .18) ring(ctx,x,waterY,2+34*(wave-.18),.25,jade,.37*(1-wave));
      });
      for (let i=0; i<7; i++) {
        const age = (time*.15+i*.179)%1;
        haze(ctx,14+age*357,322+i*17%52,42+i%4*12,.29,'147,216,205',.18*Math.sin(age*Math.PI));
      }
    }

    function drawScarlet(ctx,time,cycle,scene) {
      ctx.globalCompositeOperation = 'screen';
      eyes(ctx,scene,.14 + .85*pulse(cycle,.80,.41) + .72*pulse(cycle,4.43,.44));
      for (let i=0; i<4; i++) {
        const age = (cycle - .89 - i*.24)/1.21;
        if (age <= 0 || age >= 1) continue;
        const power = Math.sin(age*Math.PI)*(1-i*.11);
        const radius = 13+age*192;
        ctx.lineWidth = 1.35;
        ctx.strokeStyle = 'rgba(255,73,109,'+(.62*power)+')';
        ctx.shadowColor = 'rgba(255,54,93,.7)';
        ctx.shadowBlur = 6;
        ctx.beginPath();
        ctx.ellipse(191,126+age*31,radius,radius*.32,-.05,-.33,1.11);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(191,126+age*31,radius,radius*.32,-.05,2.22,3.54);
        ctx.stroke();
        ctx.shadowBlur = 0;
        glow(ctx,191+radius*.93,129+age*41,10,red,.44*power);
        glow(ctx,191-radius*.94,136+age*38,10,red,.43*power);
      }
      for (let i=0; i<8; i++) {
        const age = (time*.15+i*.185)%1;
        const x = 23+i*47%348 + (i%2 ? 85 : -67)*age;
        const y = 451-i*29%148 - age*42;
        haze(ctx,x,y,61+i%3*11,.28,'188,58,87',.32*Math.sin(age*Math.PI));
      }
    }

    return portrait({normal: scenes.gate, ancient: scenes.crypt, bloody: scenes.scarlet});
  })();

  const boneColossus = (() => {
    const violet = '190,100,255';
    const blue = '72,217,255';
    const red = '255,37,59';
    const scenes = {
      violet: {
        eyes: [[134.04,38.02],[154.73,30.51]], color: violet, core: [126,149],
        ribs: [[140,153],[151,169],[181,181],[189,198],[218,214],[104,207],[116,230]],
        patch: [242,155,37,126,4.0], effects: drawViolet
      },
      basalt: {
        eyes: [[128.02,42],[149.25,33.51]], color: blue, core: [126,153],
        ribs: [[142,158],[162,176],[183,179],[205,184],[209,207],[224,223],[113,222],[125,241]],
        effects: drawBasalt
      },
      scarlet: {
        eyes: [[133.53,37.99],[152.96,30.04]], color: red, core: [135,134],
        ribs: [[150,137],[170,145],[187,154],[197,171],[199,191],[118,180],[116,207]],
        patch: [252,67,61,126,3.8], effects: drawScarlet
      }
    };

    function chest(ctx,scene,cycle,start,span) {
      const [x,y] = scene.core;
      const power = .12 + .85*pulse(cycle,start,span) + .58*pulse(cycle,4.52,.47);
      glow(ctx,x,y,55,scene.color,.47*power);
      glow(ctx,x,y,22,scene.color,.86*power);
      glow(ctx,x,y,7,warmWhite,.79*power);
      eyes(ctx,scene,.12 + .82*pulse(cycle,start-.20,.38) + .60*pulse(cycle,4.32,.42));
    }

    function runLight(ctx,points,color,cycle,start,delay,spread) {
      points.forEach(([x,y],i) => {
        const power = pulse(cycle,start+i*delay,.32);
        glow(ctx,x,y,spread,color,.64*power);
        glow(ctx,x,y,spread*.30,color,.90*power);
      });
    }

    function drawViolet(ctx,time,cycle,scene) {
      ctx.globalCompositeOperation = 'screen';
      chest(ctx,scene,cycle,1.10,.53);
      runLight(ctx,scene.ribs,violet,cycle,1.29,.17,21);
      runLight(ctx,[[266,329],[308,353],[340,365],[361,362]],violet,cycle,2.4,.15,16);
      for(let i=0;i<9;i++){
        const age = (time*(.21+i%3*.033)+i*.38197)%1;
        const x = 108+i*29%120 + 13*Math.sin(age*5+i);
        const y = 247-i*17%55-age*84;
        const power = Math.sin(age*Math.PI)*(.23+.47*pulse(cycle,1.86,.75));
        glow(ctx,x,y,3.8+i%3,violet,power);
      }
    }

    function drawBasalt(ctx,time,cycle,scene) {
      ctx.globalCompositeOperation = 'screen';
      chest(ctx,scene,cycle,.89,.34);
      runLight(ctx,scene.ribs,blue,cycle,1.02,.105,20);
      const knuckles = [[262,344],[297,359],[325,365],[347,373],[313,405],[269,421]];
      runLight(ctx,knuckles,blue,cycle,1.82,.14,18);
      runLight(ctx,knuckles,blue,cycle,4.93,.11,15);
      for(let i=0;i<23;i++){
        const age=(time*(.23+i%5*.05)+i*.618)%1;
        const onHand = i%3!==0;
        const x = (onHand?247+i*17%92:82+i*13%65) + age*(i%2===0?37:-27);
        const y = (onHand?327+i*19%113:146+i*11%63) + age*(25+i%5*11);
        const power = Math.sin(age*Math.PI)*(.27+.66*pulse(cycle,onHand?2.36:1.15,.85));
        glow(ctx,x,y,4+i%3,blue,.79*power);
        glow(ctx,x,y,1.6,'214,250,255',.85*power);
      }
    }

    function drawScarlet(ctx,time,cycle,scene) {
      ctx.globalCompositeOperation = 'screen';
      chest(ctx,scene,cycle,.91,.45);
      runLight(ctx,scene.ribs,red,cycle,1.02,.14,22);
      runLight(ctx,[[165,127],[195,119],[229,126],[265,163],[285,213],[295,251],[302,289]],red,cycle,1.19,.15,20);
      const knuckles = [[268,313],[310,324],[346,330],[368,325],[348,361],[321,369],[292,373]];
      runLight(ctx,knuckles,red,cycle,2.17,.205,19);
      runLight(ctx,knuckles,red,cycle,4.99,.16,15);
      for(let i=0;i<18;i++){
        const age=(time*(.19+i%5*.041)+i*.618)%1;
        const x=268+i*15%101+age*18+6*Math.sin(age*6+i);
        const y=408-i*17%77-age*(35+i%4*11);
        const power=Math.sin(age*Math.PI)*(.33+.61*pulse(cycle,2.92,.84));
        glow(ctx,x,y,3.3+i%3,red,.71*power);
        glow(ctx,x,y,1.6,warmWhite,.63*power);
      }
    }

    return portrait({normal: scenes.violet, ancient: scenes.basalt, bloody: scenes.scarlet});
  })();

  return {undeadMilitia, boneHound, ghoul, weeper, boneColossus};
})();

const huntOutskirtsArt = (() => {
  const {createCanvas: makeCanvas} = huntPortraitArt;
  const settings = {
    map: {width: 640, height: 360, speed: 1, strength: 1},
    battle: {width: 640, height: 360, speed: .82, strength: .60}
  };
  const banners = [
    {x: 59, y: 95, width: 84, height: 179, travel: 6.2},
    {x: 390, y: 115, width: 61, height: 89, travel: 3.9}
  ];

  function prepareBanner({x,y,width,height,travel}) {
    const layer = makeCanvas(width,height);
    const mask = makeCanvas(width,height);
    const ctx = mask.getContext('2d');
    ctx.scale(width,height);
    const edge = ctx.createRadialGradient(.5,.52,.06,.5,.53,.58);
    edge.addColorStop(0,'#fff');
    edge.addColorStop(.58,'#fff');
    edge.addColorStop(1,'#fff0');
    ctx.fillStyle = edge;
    ctx.fillRect(0,0,1,1);
    return {x,y,width,height,travel,layer,ctx:layer.getContext('2d'),mask};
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

  function swayBanners({ctx,base,banners},time) {
    for (const banner of banners) {
      const {x,y,width,height,travel,layer,ctx:stripCtx,mask} = banner;
      stripCtx.globalCompositeOperation = 'source-over';
      stripCtx.clearRect(0,0,width,height);
      for (let row=0; row<height; row+=4) {
        const step = Math.min(4,height-row);
        const t = row/height;
        const shift = travel*t*(Math.sin(time*2.35-t*5.2) + .28*Math.sin(time*4.12-t*8));
        stripCtx.drawImage(base,x-shift,y+row,width,step,0,row,width,step);
      }
      stripCtx.globalCompositeOperation = 'destination-in';
      stripCtx.drawImage(mask,0,0);
      ctx.drawImage(layer,x,y);
    }
  }

  function wind(ctx,time,strength) {
    const clouds = [
      [.02,.60,100,10],[.20,.53,74,9],[.35,.67,124,13],
      [.46,.62,116,8],[.63,.69,130,16],[.73,.63,102,12]
    ];
    clouds.forEach(([phase,y,rx,ry],i) => {
      const at = (time*(.071+i%3*.014)+phase)%1;
      const x = -115 + at*850;
      const height = 360*y + 5*Math.sin(at*6+i);
      const tint = '158,185,208';
      const opacity = strength*Math.sin(at*Math.PI);
      glow(ctx,x,height,rx,ry,tint,.28*opacity);
      glow(ctx,x+rx*.31,height+5,rx*.74,ry*.57,'193,209,221',.16*opacity);
    });

    for (let i=0; i<28; i++) {
      const y = (i*56.1+time*(124+i%5*21))%380-10;
      const x = (840+i*127.3-y*.32)%666-9;
      ctx.strokeStyle = 'rgba(185,205,224,' + strength*(.10+i%4*.035) + ')';
      ctx.lineWidth = .85;
      ctx.beginPath();
      ctx.moveTo(x,y);
      ctx.lineTo(x-3-i%2,y+7+i%4);
      ctx.stroke();
    }
  }

  function camp(ctx,time,strength) {
    torch(ctx,565,217,8,time,strength);
    const flicker=.54+.22*Math.sin(time*6.5)+.12*Math.sin(time*12.3);
    glow(ctx,200,241,26,34,'255,149,50',.50*strength*flicker);
    glow(ctx,200,241,5,8,'255,219,140',.82*strength*flicker);
    for(let i=0;i<16;i++){
      const progress=(time*(.22+i%5*.039)+i*.618)%1;
      const x=561+i*7%14+progress*34+4*Math.sin(progress*8+i);
      const y=216-progress*(27+i%4*10);
      const power=strength*Math.sin(progress*Math.PI);
      glow(ctx,x,y,2.7+i%2,3.8,'255,156,56',.59*power);
      glow(ctx,x,y,1.1,1.3,'255,221,153',.81*power);
    }
    for (const [i,[x,y]] of [[373,324],[408,292],[469,281],[419,300],[446,319]].entries()) {
      const progress=(time*(.66+i*.06)+i*.38197)%1;
      ctx.lineWidth=.85;
      ctx.strokeStyle='rgba(198,218,232,'+.52*strength*(1-progress)+')';
      ctx.beginPath();
      ctx.ellipse(x,y,2+14*progress,1+3.1*progress,0,0,Math.PI*2);
      ctx.stroke();
    }
  }

  function drawScene(scene,time) {
    const {ctx,config}=scene;
    ctx.clearRect(0,0,config.width,config.height);
    swayBanners(scene,time);
    camp(ctx,time,config.strength);
    wind(ctx,time,config.strength);
  }

  return (mode, image) => {
    const config = settings[mode];
    const canvas = makeCanvas(config.width, config.height);
    const base = makeCanvas(config.width, config.height);
    base.getContext('2d').drawImage(image, 0, 0, config.width, config.height);
    const scene = {ctx: canvas.getContext('2d'), base, config, banners: banners.map(prepareBanner)};
    return {canvas, frame: seconds => drawScene(scene, seconds * config.speed)};
  };
})();
