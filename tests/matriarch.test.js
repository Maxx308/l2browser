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
for (const name of ['matriarch','battle-aoe']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/systems',name+'.js'),'utf8'),ctx);
}
ctx.matSpawn = part => b.monsters.push({part,hp:100});
function hit(m,...numbers) {
  const result=ctx.aoeApply(numbers.map(dmg=>({m,dmg})));
  ctx.matUpdate();
  ctx.matUpdate();
  return result.total;
}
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
