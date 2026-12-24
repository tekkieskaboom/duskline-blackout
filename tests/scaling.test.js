'use strict';
const assert=require('node:assert/strict'),{Game,TICK}=require('../game'),W=require('../public/world');
function room(size){
 const g=new Game(),players=Array.from({length:size},(_,i)=>g.join('P'+i));
 g.start();return {g,players};
}
let prev;
for(let size=1;size<=5;size++){
 const {g,players}=room(size);
 const initial=g.zombies.length;
 const positions=new Set(g.zombies.map(z=>z.x+','+z.y));
 assert.equal(positions.size,initial);
 const stats=g.tier;
 if(prev){
  assert.equal(initial,prev.initial+7);
  for(let i=0;i<3;i++){
   assert(stats.speed[i]>prev.stats.speed[i]);assert(stats.hp[i]>prev.stats.hp[i]);
  }
  assert(stats.interval<prev.stats.interval);
 }else{
  assert.deepEqual(stats.hp,[46,34,155]);assert.deepEqual(stats.speed,[1.72,3.55,1.48]);
 }
 assert(stats.speed[1]<4.55);
 const counts=[];
 for(const stage of [1,2]){
  g.zombies=[];g.stage=stage-1;
  for(const {p} of players)Object.assign(p,W.goals[g.stage],{interact:0});
  g.interact(players[0].p);counts.push(g.zombies.length);
  for(const z of g.zombies)assert(g.wall(players[0].p,z));
  if(stage===2)for(const floor of [3,2]){
   const wave=g.zombies.filter(z=>W.level(z.x)===floor);
   assert.equal(wave.length,4+size);
   assert(wave.every(z=>z.alert&&!W.blocked(z.x,z.y,.27,2)));
  }
 }
 g.zombies=[];g.stage=3;g.hold=22;
 for(const {p} of players)Object.assign(p,W.goals[3]);
 for(let i=0;i<665&&g.stage===3;i++){
  g.zombies=[];g.step(TICK);
  if(g.stage===3)counts[2]=(counts[2]||0)+g.zombies.length;
 }
 counts.push(g.zombies.length);
 if(prev)counts.forEach((count,i)=>assert(count>prev.counts[i],JSON.stringify({size,counts,previous:prev.counts})));
 else assert.deepEqual(counts,[0,10,24,4]);
 console.log('Squad',size,'starting population',initial,'card, fire door, override, roof',counts);
 prev={initial,stats,counts};
}
const {g,players:[one,two]}=room(2);
g.zombies=[];g.spawn(10,8,2);
const z=g.zombies[0];g.hit(one.p,z,90);
assert.equal(z.hp,90);
g.disconnect(two.token);g.step(TICK);assert.equal(z.hp,77.5);
g.join('rejoin',two.token);g.step(TICK);assert.equal(z.hp,90);
g.hurt(two.p,150);g.step(TICK);assert.equal(z.hp,77.5);
g.interact(one.p);g.step(TICK);assert.equal(z.hp,90);
two.p.dead=true;g.step(TICK);assert.equal(z.hp,77.5);
console.log('PASS: squad scaling, disconnect, rejoin, incapacitation, revival and death.');

// Movement must actually use the tier, including for zombies already in play.
for(let n=1;n<=5;n++){
 const {g,players}=room(n);
 for(const {p} of players)Object.assign(p,{x:7,y:8});
 for(const type of [0,1,2]){
  g.zombies=[];g.spawn(11,8,type,true);
  const monster=g.zombies[0];
  g.step(TICK);
  assert(Math.abs(11-monster.x-g.tier.speed[type]*TICK)<1e-8);
  assert.equal(monster.hp,g.tier.hp[type]);
 }
}
const lobby=new Game(),host=lobby.join('Host'),absent=lobby.join('Absent');
lobby.disconnect(absent.token);lobby.start();
assert.equal(lobby.zombies.length,26);
assert.equal(lobby.tier.hp[0],46);
console.log('PASS: actual movement and spawn HP at all team sizes, offline lobby slots ignored.');
