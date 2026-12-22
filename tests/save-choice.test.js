// node tests/save-choice.test.js — только изолированные снимки, без браузерного хранилища и сети.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = name => fs.readFileSync(path.join(__dirname, '../js/systems', name + '.js'), 'utf8');
const cloud = source('cloud');
const context = vm.createContext({
  STORAGE_CLOUD_SLOT: 100, STORAGE_SYNCED_KEY: 'storage', SLOT_CLOUD_SEEN: {}, cloudSlotsCache: {},
  cloudUser:{id:'user'}, localStorage:{setItem(){}}, storeSaveQueue(){}, readSlotUpdatedAt(){}, getStorageLocalUpdatedAt(){},
});
vm.runInContext(source('save-choice') + '\n' +
  cloud.slice(cloud.indexOf('function queuedSaves('), cloud.indexOf('async function resolveSaveQueue(')), context);
const {sameSave,acceptMatchingQueue} = context;
const a = {player:{name:'А',level:40,gold:100,xp:17,inventory:[1,2]},battle:{turn:1},v:4};
const b = {v:4,battle:{turn:1},player:{inventory:[1,2],level:40,xp:17,name:'А',gold:100}};
assert(sameSave({...a,uid:'user',updatedAt:'1',cloudSeen:true}, {...b,updatedAt:'2'},0));
assert(!sameSave({...a,uid:'user'}, {...b,uid:'other'},0));
for (const diff of [{gold:99},{xp:18},{inventory:[2,1]},{quests:{id:3}},{matriarchSlain:true}]) {
  assert(!sameSave(a,{...b,player:{...b.player,...diff}},0));
}
assert(!sameSave(a,{...b,battle:{turn:2}},0));
assert(!sameSave(a,null,0));
const storage = {items:[{name:'Меч',type:'weapon',qty:1}],updatedAt:'1'};
const queue = {conflict:true,versions:{},jobs:[
  {changes:[{slot:0,data:{player:{level:39}}}]},
  {changes:[{slot:0,data:a},{slot:100,data:storage}]}
]};
const rows = {0:{revision:'r1',data:b}};
assert(!acceptMatchingQueue('user',queue,rows));
rows[100]={revision:'r2',data:{items:[]}};
assert(!acceptMatchingQueue('user',queue,rows));
assert.equal(queue.jobs.length,2);
assert(queue.conflict);
rows[100].data = {...storage,updatedAt:'2'};
assert(!acceptMatchingQueue('other',queue,rows));
assert(acceptMatchingQueue('user',queue,rows));
assert.equal(queue.jobs.length,0);
assert(!queue.conflict);
assert.deepEqual(queue.versions,{0:'r1',100:'r2'});
console.log('Сравнение прогресса и связанных записей героя и склада — OK');
