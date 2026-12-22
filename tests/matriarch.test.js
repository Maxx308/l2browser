// node tests/matriarch.test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const f = {hero:1,phase:1,turn:0,warning:null};
const q = {part:'queen',hp:12000,maxHp:12000};
const b = {active:true,matka:f,monsters:[q]};
const ctx = vm.createContext({
  state:{battle:b}, BX:{cards:new Map()}, window:{}, heroCardAction:null,
  document:{getElementById:()=>({classList:{toggle(){}}})},
  setText(){}, logCombat(){}, spawnFloatDamage(){}, onMonsterDeath(m){m.dead=true},
});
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
assert.deepEqual([q.pDef,q.mDef],[460,308]);
assert.equal(ctx.aoePhysHit(q,1,0).dmg,700);
assert.equal(ctx.aoeMagHit(q,1).dmg,652);
assert.equal(ctx.getCritMultiplier('daggers',q),1.6);
assert.equal(ctx.getCritMultiplier('daggers',shell),2.2);
assert.equal(ctx.getCritMultiplier('swords'),1.8);
const finalBoss={...ctx.matTemplate('parasite'),part:'parasite'};
assert.deepEqual([finalBoss.pDef,finalBoss.mDef],[270,160]);
ctx.state.player.critMultBonus=0.4;
assert.equal(ctx.getCritMultiplier('daggers',finalBoss),1.8);
ctx.state.player.critMultBonus=0;
b.monsters.pop();
ctx.matUpdate();
assert.deepEqual([q.pDef,q.mDef],[280,190]);
assert.equal(hit(q,9000),1800);
assert.equal(hit(q,3500),0);
f.hero++;
assert.equal(hit(q,3500),1800);
assert.equal(q.hp,8400);
assert.equal(f.phase,2);
assert.equal(hit(q,99999),0);
f.hero++;
assert.equal(hit(q,1000,1000,1000),1800);
ctx.matHeal(q,180);
assert.equal(hit(q,9000),0);
f.hero++;
hit(q,99999);
f.hero++;
assert.equal(hit(q,99999),780);
assert.equal(q.hp,4200);
assert.equal(f.phase,3);
assert.equal(f.warning,f.hero);
assert.equal(hit(q,100),0);
for (let i=0;i<3;i++) { f.hero++; hit(q,99999); }
assert(q.dead);
const parasite = {part:'parasite',hp:4400,maxHp:4400};
b.monsters=[parasite];
f.phase=5;
f.echo={name:'Эхо'};
for (let i=0;i<4;i++) {
  f.hero++;
  assert.equal(hit(parasite,99999,99999),1100);
  assert.equal(parasite.hp,3300-i*1100);
}
assert(parasite.dead);
for (const part of [undefined,'shell','blood','nest','larva','elite']) {
  const m={part,hp:9000};
  assert.equal(hit(m,8000),8000);
}
console.log('Матка — фазы, серии ударов, лечение и Паразит проверены');
