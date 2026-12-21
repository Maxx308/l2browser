'use strict';
// Проверка порогов изучения, титулов и наград на настоящих данных.
// Запуск: node tests/hunt-progression.test.js
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.join(__dirname, '..');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'js/app.manifest.json'), 'utf8'));
const context = vm.createContext({console, window: {}, state: {player: {classId: 'warrior', monsterKills: {}, huntRewardChoices: {}}}});
const run = s => vm.runInContext(s, context);
const load = file => vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, {filename: file});
for (const file of manifest.files.filter(f => f.startsWith('js/data/') && !f.endsWith('fall-lines.js'))) load(file);
for (const file of ['js/systems/townsfolk.js','js/systems/bag.js','js/data/fall-lines.js','js/systems/monster-kills.js','js/systems/hunt-rewards.js']) load(file);
const json = s => JSON.parse(run('JSON.stringify(' + s + ')'));
assert.deepEqual(json('KILL_THRESHOLDS'), {hp:0,atk:20,drop:50,gold:150,title:400});
assert.equal(run('HUNT_REWARD_KILLS'),4000);
assert.deepEqual(json('LORE_BEAST_KILL_STEPS'), [1,5,20,50,150,400]);
assert.deepEqual(json('LORE_LOCATION_KILL_STEPS'), {field:[10,40,200,400,1000],mine:[20,100,400,1000,2000],outskirts:[20,80,300,800,1500]});
assert.equal(run("isStatUnlocked('silkworm','normal','hp')"), true);
for (const [stat, n] of Object.entries({atk:20,drop:50,gold:150,title:400})) {
  run('state.player.monsterKills.silkworm_normal='+ (n-1));
  assert.equal(run(`isStatUnlocked('silkworm','normal','${stat}')`),false);
  run('state.player.monsterKills.silkworm_normal='+n);
  assert.equal(run(`isStatUnlocked('silkworm','normal','${stat}')`),true);
}
assert.equal(run("getMonsterTitle('silkworm','normal')"),'hunter');
assert.equal(run("getTitleDropMultiplier('silkworm','normal')"),1.5);
run("MONSTERS.forEach(m=>state.player.monsterKills[killKey(m.id,'normal')]=400)");
assert.equal(run("getMonsterTitle('silkworm','normal')"),'glorious');
assert.equal(run("getTitleDropMultiplier('silkworm','normal')"),2);
run("MONSTERS.forEach(m=>ALL_VARIANTS.forEach(v=>state.player.monsterKills[killKey(m.id,v)]=400))");
assert.equal(run("getMonsterTitle('silkworm','normal')"),'magnificent');
assert.equal(run("getTitleDropMultiplier('silkworm','normal')"),3);
assert.equal(run('getHuntDropBonus().multiplier'),1.05);
assert.equal(run("huntRewardVariantDone('silkworm','normal')"),false);
run("state.player.monsterKills.silkworm_normal=3999");
assert.equal(run("huntRewardVariantDone('silkworm','normal')"),false);
run("state.player.monsterKills.silkworm_normal=4000");
assert.equal(run("huntRewardVariantDone('silkworm','normal')"),true);
assert.equal(run("huntRewardMonsterDone('silkworm')"),false);
run("ALL_VARIANTS.forEach(v=>state.player.monsterKills[killKey('silkworm',v)]=4000)");
assert.equal(run("huntRewardMonsterDone('silkworm')"),true);
run("state.player.huntRewardChoices.silkworm='STR'");
assert.equal(run("huntRewardStatBonuses(state.player).STR"),1);
assert.equal(run("huntRewardLocationDone('field')"),false);
run("MONSTERS.forEach(m=>ALL_VARIANTS.forEach(v=>state.player.monsterKills[killKey(m.id,v)]=4000))");
assert.equal(run("huntRewardLocationDone('field')"),true);
// Условия энциклопедии берут общий счётчик всех подтипов.
for (const [i,n] of [1,5,20,50,150,400].entries()) {
  run(`state.player.monsterKills={silkworm_normal:${n-1}}`);
  assert.equal(run(`LORE_ARTICLES['beast.silkworm'].parts[${i}].when()`),false);
  run('state.player.monsterKills.silkworm_normal++');
  assert.equal(run(`LORE_ARTICLES['beast.silkworm'].parts[${i}].when()`),true);
}
for (const [loc, id, keys, thresholds] of [
  ['field','silkworm',['grass','trails','stones','missing','century'],[10,40,200,400,1000]],
  ['mine','goblin',['tiers','miners','depth','silence','lastshift'],[20,100,400,1000,2000]],
  ['outskirts','undeadMilitia',['ring','slobody','pyres','fog','line'],[20,80,300,800,1500]],
]) for (let i=0;i<keys.length;i++) {
  const part = `Object.values(LORE_ARTICLES).flatMap(a=>a.parts).find(p=>p.key==='place.${loc}.${keys[i]}')`;
  run(`state.player.monsterKills={${id}_normal:${thresholds[i]-1}}`);
  assert.equal(run(part+'.when()'),false);
  run(`state.player.monsterKills.${id}_normal++`);
  assert.equal(run(part+'.when()'),true);
}
// Особые сюжетные ограничения и задания не меняются.
assert.equal(run("QUESTS.bag21.kill.n"),1000);
assert.equal(run("QUESTS.bag30.kill.n"),6000);
console.log('Пороги охоты: карточки, титулы, награды, энциклопедия — OK');
