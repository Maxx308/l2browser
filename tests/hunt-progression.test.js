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
// Отдельный баланс поручений Заплечника; пороги охоты не меняют его уровни.
assert.equal(run("BAG_QUESTS.length"),30);
assert.equal(run("QUESTS.bag21.kill.n"),200);
assert.equal(run("QUESTS.bag30.kill.n"),1000);
assert.deepEqual(json("BAG_QUESTS.slice(20).map(q=>q.kill.n)"),[200,300,400,450,500,550,600,700,800,1000]);
assert.equal(run("BAG_QUESTS.slice(20).reduce((sum,q)=>sum+q.kill.n,0)"),5500);
assert.deepEqual(json("[QUESTS.bag4.kill.n,QUESTS.bag5.kill.n,QUESTS.bag7.kill.n,QUESTS.bag10.kill.n,QUESTS.bag15.scenes.find(s=>s.id==='trials').kill.n]"),[50,5,15,5,100]);
assert.deepEqual(json("BAG_QUESTS.map(q=>q.minLevel)"),[2,3,4,5,6,7,9,11,14,17,20,21,22,23,24,25,26,27,29,30,30,30,31,32,33,34,36,37,39,40]);
assert.deepEqual(json("BAG_QUESTS.slice(20).map(q=>bagKillTargets(q.kill).map(t=>t.n))"),[[],[30],[50,50,50],[50],[75,75],[30],[100,20],[75,75,40],[15,15,15,15,15],[100,10,10]]);
assert.equal(run("QUESTS.bag30.turnInInside"),true);
// Новые пороги применяются к сохранениям без выдачи наград и сброса накопленных убийств.
run("state.player.bag={level:21}; state.player.quests={bag21:{stage:'done',n:1000},bag22:{stage:'work',n:1234,eliteKills:29}}");
run("bagSyncSavedKillQuests(state.player)");
assert.deepEqual(json("state.player.quests.bag22"),{stage:'work',n:1234,eliteKills:29});
run("state.player.quests.bag22.eliteKills++; bagSyncSavedKillQuests(state.player)");
assert.deepEqual(json("state.player.quests.bag22"),{stage:'ready',n:1234,eliteKills:30});
assert.deepEqual(json("state.player.quests.bag21"),{stage:'done',n:1000});
assert.equal(run("state.player.bag.level"),21);
run("state.player.quests={bag15:{stage:'trials',n:120}}; bagSyncSavedKillQuests(state.player)");
assert.deepEqual(json("state.player.quests.bag15"),{stage:'fastening'});
run("state.player.quests={bag30:{stage:'work',n:2000,eliteKills:200,killTargets:{bloodyKnight:12,bloodyLich:9}}}; bagSyncSavedKillQuests(state.player)");
assert.equal(run("state.player.quests.bag30.stage"),'work');
run("state.player.quests.bag30.killTargets.bloodyLich++; bagSyncSavedKillQuests(state.player); bagSyncSavedKillQuests(state.player)");
assert.deepEqual(json("state.player.quests.bag30"),{stage:'ready',n:2000,eliteKills:200,killTargets:{bloodyKnight:12,bloodyLich:10}});
console.log('Поручения Заплечника: новые пороги и совместимость сохранений — OK');
console.log('Пороги охоты: карточки, титулы, награды, энциклопедия — OK');

// Проверяем пороги в бою и экспедиции, включая повторные находки.
load('js/systems/card-album.js');
Object.assign(context, {startBattle(){}, onMonsterDeath(){}, closeBattle(){}, onPlayerDeath(){},
  toggleAuto(){}, checkHealPotion(){}, tickMixtureCharge(){}, setInterval(){}});
load('js/systems/expeditions.js');
context.state.player.cardFinds = [];
for (const [variantId, rate, label] of [
  ['normal', 0.000231, '0,0231%'], ['ancient', 0.0003, '0,03%'], ['bloody', 0.00039, '0,039%']
]) {
  const mob = {id:'wolf', variantId};
  assert(context.albumDropRow(mob, true).includes(label));
  run('Math.random = () => ' + rate);
  assert.equal(context.rollAlbumCard(mob), null);
  assert.equal(context.expAwardCards(mob, variantId, 1).length, 0);
  run('Math.random = () => ' + (rate - 1e-10));
  assert.equal(context.rollAlbumCard(mob).id, mob.id);
  assert.equal(context.expAwardCards(mob, variantId, 1).length, 1);
}
assert.equal(context.state.player.cardAlbum.wolf.count, 6);
assert.equal(context.state.player.cardFinds.length, 6);
console.log('Шансы карт в бою, экспедициях и карточках — OK');
