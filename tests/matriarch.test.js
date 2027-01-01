// node tests/matriarch.test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const f = {hero:1,phase:1,turn:0,warning:null};
const q = {part:'queen'};
const b = {active:true,matka:f,monsters:[q]};
const ctx = vm.createContext({
  state:{battle:b}, BX:{cards:new Map()}, window:{}, heroCardAction:null,
  document:{getElementById:()=>({classList:{toggle(){}}})},
  setText(){}, logCombat(){}, spawnFloatDamage(){}, onMonsterDeath(m){m.dead=true},
});
Object.assign(ctx, { PROFICIENCY_XP_THRESHOLDS: [], PROFICIENCY_DMG_BONUS: [], PROFICIENCY_MAX_LEVEL: 100 });
for (const name of ['weaponSkills','elements','weaponTypes']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/data',name+'.js'),'utf8'),ctx);
}
for (const name of ['matriarch','battle-aoe','battle-skills']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/systems',name+'.js'),'utf8'),ctx);
}
ctx.matSpawn = part => b.monsters.push({part,hp:100});
function hit(m,...numbers) {
  const result=ctx.aoeApply(numbers.map(dmg=>({m,dmg})));
  ctx.matUpdate();
  ctx.matUpdate();
  return result.total;
}
ctx.BELLY_COMMON_STATS={};
Object.assign(q,ctx.matTemplate('queen'));
q.maxHp=q.hp;
assert.equal(q.hp,120000);
ctx.state.player={equipment:{},pAtk:960,mAtk:960,critChance:100};
Object.assign(ctx,{
  getMonsterEvasion:()=>0, getDebuff:()=>null, getPlayerAccuracy:()=>100,
  rollHit:()=>true, monsterTrueDodge:()=>false, getMixtureAtkMult:()=>1,
  getTwoHandGripBonus:()=>0, applyT5HitDamage:(m,d)=>d, applyWoundMult:(m,d)=>d,
  withSkillFlat:d=>d, monsterTagDmg:(m,d)=>d, heroPhysKinds:()=>[],
});
vm.runInContext('Math.random=()=>0.5',ctx);
const shell={...ctx.matTemplate('shell'),part:'shell'};
b.monsters.push(shell);
ctx.matUpdate();
assert.deepEqual([q.pDef,q.mDef],[920,616]);
assert.equal(ctx.aoePhysHit(q,1,0).dmg,56);
assert.equal(ctx.aoeMagHit(q,1).dmg,344);
assert.equal(ctx.getCritMultiplier('daggers',q),1.6);
assert.equal(ctx.getCritMultiplier('daggers',shell),2.2);
assert.equal(ctx.getCritMultiplier('swords'),1.8);
const finalBoss={...ctx.matTemplate('parasite'),part:'parasite'};
assert.deepEqual([finalBoss.pDef,finalBoss.mDef],[540,320]);
ctx.state.player.critMultBonus=0.4;
assert.equal(ctx.getCritMultiplier('daggers',finalBoss),1.8);
ctx.state.player.critMultBonus=0;
b.monsters.pop();
ctx.matUpdate();
assert.deepEqual([q.pDef,q.mDef],[560,380]);
assert.equal(hit(q,90000),18000);
assert.equal(hit(q,35000),0);
f.hero++;
assert.equal(hit(q,35000),18000);
assert.equal(q.hp,84000);
assert.equal(f.phase,2);
assert.equal(hit(q,99999),0);
f.hero++;
assert.equal(hit(q,10000,10000,10000),18000);
ctx.matHeal(q,180);
assert.equal(hit(q,90000),0);
f.hero++;
hit(q,99999);
f.hero++;
assert.equal(hit(q,99999),6180);
assert.equal(q.hp,42000);
assert.equal(f.phase,3);
assert.equal(f.warning,f.hero);
assert.equal(hit(q,100),0);
for (let i=0;i<3;i++) { f.hero++; hit(q,99999); }
assert(q.dead);
const parasite = {...finalBoss,maxHp:finalBoss.hp};
assert.equal(parasite.hp,44000);
b.monsters=[parasite];
f.phase=5;
f.echo={name:'Эхо'};
for (let i=0;i<4;i++) {
  f.hero++;
  assert.equal(hit(parasite,99999,99999),11000);
  assert.equal(parasite.hp,33000-i*11000);
}
assert(parasite.dead);
for (const part of [undefined,'shell','blood','nest','larva','elite']) {
  const m={part,hp:9000};
  assert.equal(hit(m,8000),8000);
}
console.log('Матка — фазы, серии ударов, лечение и Паразит проверены');

// Старая победа задаёт сложность второго боя, без награды задним числом.
for (const name of ['systems/hunt-rewards', 'systems/battle-monster-kit']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', name + '.js'), 'utf8'), ctx);
}
ctx.MONSTER_TAGS = {};
const p = ctx.state.player;
p.matriarchSlain = true;
p.matriarchProgress = ctx.matNormalizeProgress(p);
const progress = p.matriarchProgress;
assert.equal(progress.wins, 1);
assert.deepEqual(Object.keys(progress.bonuses), []);
assert.deepEqual(Object.keys(progress.resistances), []);
assert.equal(ctx.matTemplate('queen').hp, 138000);
assert.equal(ctx.matTemplate('parasite').hp, 50600);
assert.equal(ctx.matTemplate('shell').hp, 1900);
assert.equal(ctx.matTemplate('queen').atk, 189);
assert.equal(ctx.matTemplate('parasite').atk, 209);

// Одна серия, два вида урона. Повторный расчёт суммы не списывает HP дважды.
Object.assign(q, ctx.matTemplate('queen'), { maxHp: 138000, index: 0 });
b.monsters = [q];
Object.assign(f, { hero: 100, phase: 1, damage: {} });
p.equipment.weapon = { name: 'Меч' };
progress.resistances.swords = 10;
progress.resistances.fire = 20;
const sword = ctx.monsterTagDmg(q, 10000, ['physical', 'slash']);
const fire = ctx.monsterTagDmg(q, 20000, ['magic', 'fire']);
assert.equal(sword, 9000);
assert.equal(fire, 11700);
assert.equal(ctx.aoeApply([{ m:q, dmg:sword }, { m:q, dmg:fire }]).total, 20700);
assert.equal(ctx.monsterTagDmg(q, 1000, ['physical', 'bleed']), 0);
assert.equal(f.damage.swords, 9000);
assert.equal(f.damage.fire, 11700);
assert.equal(f.damage.bleed, undefined);
f.hero++;
assert.equal(ctx.monsterTagDmg(q, 1000, ['physical', 'bleed']), 1000);
assert.equal(ctx.monsterTagDmg(q, 1000, ['magic']), 1000);
assert.equal(ctx.monsterTagDmg(q, 1000, ['physical'], {}), 1000);
const nextParasite = { ...ctx.matTemplate('parasite'), part:'parasite', maxHp:50600 };
assert.equal(ctx.monsterTagDmg(nextParasite, 1000, ['magic', 'fire']), 1000);
assert.equal(f.damage.fire, 11700);

Object.assign(ctx, {
  BSESS: {peek:false}, logLoot(){}, recalcStats(){}, updateTopStatus(){},
  updateCharacterPanel(){}, matDialog(){}, closeBattle(){ b.matka = null; },
});
p.gold = 25000;
ctx.matEnd(true);
ctx.matEnd(true);
assert.equal(progress.wins, 2);
assert.equal(p.gold, 25000);
assert.equal(progress.bonuses.INT, 1);
assert.equal(progress.resistances.fire, 25);
assert.equal(progress.resistances.swords, 10);
assert.equal(ctx.matTemplate('queen').hp, 158700);
const afterWin = JSON.stringify(progress);
b.matka = {damage:{swords:5000}};
ctx.matEnd(false);
assert.equal(JSON.stringify(progress), afterWin);
assert.equal(JSON.stringify(ctx.matNormalizeProgress(JSON.parse(JSON.stringify(p)))), afterWin);
for (let i=0; i<20; i++) ctx.matVictoryReward(p, {swords:1000, fire:10});
assert.equal(progress.resistances.swords, 60);
assert.equal(progress.wins, 22);
assert.equal(progress.bonuses.INT, 21);
console.log('Матка — рост сложности, сопротивления, награды и старые сохранения проверены');
