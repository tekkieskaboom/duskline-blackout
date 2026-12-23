'use strict';
const assert=require('node:assert/strict'),{Game,TICK}=require('../game');
const game=new Game();
const squad=Array.from({length:5},(_,i)=>game.join('Player '+i).p);
const [medic,cal,june,leon,theo]=squad;
const act=(p,type='special',extra={})=>game.lobbyAction(p,{type,...extra});
assert.deepEqual(squad.map(p=>p.role),[0,1,2,3,4]);
assert.throws(()=>act(medic,'choose',{role:1}));
assert.throws(()=>act(medic,'choose',{role:-1}));
game.start();game.zombies=[];
for(const p of squad)Object.assign(p,{x:7,y:8,aim:0});
act(cal,'choose',{role:4});assert.equal(cal.role,1);
const W=require('../public/world');
const advance=ticks=>{for(let i=0;i<ticks;i++)game.step(TICK);};
game.hurt(cal,20);assert.equal(cal.hp,85);
medic.hp=39;act(medic,'heal');assert.equal(medic.hp,94);
for(const [role,p] of squad.entries()){
 game.zombies=[];
 game.spawn(8.35,8);game.spawn(role===3?10:5.7,8);
 const oldHP=p.hp,oldStamina=p.stamina;
 act(p);act(p);assert.equal(game.pending.length,1);
 advance(W.cast[role].impact*30/1000-1);
 assert.equal(p.kills,0);
 advance(1);
 assert.equal(p.kills,role===3||role===2?2:role===4?0:1);
 assert.equal(p.hp,oldHP);assert.equal(p.stamina,oldStamina);
}
assert(game.frame(theo).players.every(a=>a[13]>0));
game.zombies=[];advance(720);
assert(squad.every(p=>!p.special));
game.spawn(12,8,2);act(theo);advance(17);assert.equal(theo.kills,0);
advance(1);assert.equal(theo.kills,0);
assert.equal(game.zombies[0].hp,75,'five-player brute survives 180 bomb damage');
game.hit(theo,game.zombies[0],75);assert.equal(theo.kills,1);
game.loot=[{x:7,y:8,type:'ammo'}];game.interact(theo);assert.equal(theo.reserve,146);
leon.guns.pistol=10;game.reload(leon);assert(leon.rl<1);
const lines=game.events.filter(e=>e.type==='talk');
assert.equal(lines.length,1);
assert.equal(new Set(W.dialogue.flat()).size,W.rooms.length*W.cast.length);
assert.equal(lines[0].text,W.dialogue[W.roomAt(7,8)][squad.find(p=>p.id===lines[0].actor).role]);
assert.equal(game.events.filter(e=>e.type==='kill').length,7);
console.log('PASS: five offensive Q attacks, cooldowns, impact timing, passives and dialogue.');
for(const prop of W.props){
 if(prop.kind==='blood')continue;
 assert(W.blocked(prop.x,prop.y,.24,4),prop.kind);
 assert(W.field(7,8,4)[W.cell(prop.x,prop.y)]===-1);
}
Object.assign(june,{x:6.5,y:5.5});
act(june,'input',{x:1,y:0,a:Math.PI});act(june,'roll');
assert.equal(june.stamina,76);
const voices=()=>game.events.filter(e=>e.type==='bite'&&e.actor===june.id);
game.hurt(june,30);assert.equal(june.hp,100);assert.equal(voices().length,0);
advance(12);assert(!june.rolling&&june.x>7&&june.x<8);
act(june,'roll');assert(!june.rolling);
game.hurt(june,30);assert.equal(june.hp,70);assert.equal(voices()[0].role,2);assert.equal(voices()[0].lost,30);
advance(48);Object.assign(june,{x:7,y:8});
act(june,'input',{x:0,y:0,a:Math.PI});act(june,'roll');advance(12);
assert(Math.abs(june.x-4.2)<.01);
advance(60);june.stamina=10;act(june,'roll');assert(!june.rolling);
console.log('PASS: prop collision, dodge direction, invulnerability, stamina and cooldown.');

const team=new Game(),party=Array.from({length:5},(_,i)=>team.join('P'+i).p);
team.start();team.zombies=[];
const speak=()=>{for(let n=0;n<180;n++)team.step(TICK);return team.events.filter(e=>e.type==='talk');};
const first=speak();assert.equal(first.length,1);
for(const p of party)Object.assign(p,{x:17,y:10});
const second=speak();assert.equal(second.length,2);
assert.notEqual(first[0].actor,second[1].actor);
for(const p of party)Object.assign(p,{x:26,y:31});
assert.equal(speak().length,2);
for(const p of party)Object.assign(p,{x:7,y:8});
team.stage=1;assert.equal(speak().length,2);
console.log('PASS: one shared speaker per area, rotation and completed objective suppression.');

const room=new Game(),a=room.join('A').p,b=room.join('B').p;
room.start();
assert.equal(room.zombies.filter(z=>z.rise===-1).length,5);
room.zombies=[];
Object.assign(a,{x:7,y:8});Object.assign(b,{x:6,y:8});
room.spawn(11,8,0,false,Math.PI);
const sleeper=room.zombies[0];
const wait=n=>{while(n--)room.step(TICK);};
wait(60);assert.equal(sleeper.rise,-1);
room.lobbyAction(a,{type:'input',x:1,y:0,a:0,sprint:true});
wait(1);assert(sleeper.rise>0);
assert.equal(room.frame(a).z[0][7],room.frame(b).z[0][7]);
room.lobbyAction(a,{type:'input',x:0,y:0,a:0});
a.x=10.6;wait(32);assert.equal(a.hp,100);assert.equal(sleeper.x,11);
wait(16);assert.equal(sleeper.rise,null);assert(a.hp<100);
room.zombies=[];a.x=7;room.spawn(11,8,0,false,Math.PI);a.aim=Math.PI;
room.shoot(a);wait(1);assert(room.zombies[0].rise>0);
room.hit(a,room.zombies[0],100);
assert(room.events.some(e=>e.type==='kill'&&e.seated));
room.zombies=[];room.spawn(43.5,8,0,false,0);
Object.assign(a,{x:39,y:8});room.noise(a);wait(1);assert.equal(room.zombies[0].rise,-1);
room.stage=1;room.noise(a);wait(1);assert(room.zombies[0].rise>0);
room.zombies=[];room.spawn(38,8,0,false,0);wait(1);assert(room.zombies[0].rise>0);
console.log('PASS: seated ambushes, walking, sprint, noise, locked doors, co-op rise timing and attack delay.');

{
 const test=new Game(),deputy=test.join('Leon').p;
 deputy.role=3;test.start();
 function blast(y,targets){
  test.zombies=[];
  Object.assign(deputy,{x:7,y,aim:0,special:0});
  for(const [x,dy] of targets)test.spawn(x,y+dy,2);
  assert.equal(test.zombies.length,targets.length);
  const health=test.zombies.map(z=>z.hp);
  const ammo={...deputy.guns};
  test.special(deputy);
  test.resolveSpecial(test.pending.pop());
  assert.deepEqual(deputy.guns,ammo);
  assert.equal(deputy.special,15);
  const impact=test.events.at(-1);
  assert.equal(impact.type,'impact');
  assert.equal(impact.rays.length,13);
  assert(impact.rays.every(r=>r.reach<=4));
  return test.zombies.map((z,i)=>health[i]-z.hp);
 }
 // Center, both flanks, beyond range, outside the cone and behind Leon.
 assert.deepEqual(blast(8,[[11,0],[10,1.8],[10,-1.8],[11.1,0],[8,1.2],[6,0]]),[160,160,160,0,0,0]);
 assert.deepEqual(blast(5.5,[[9.5,0]]),[0]);
 assert.equal(test.events.at(-1).rays[6].reach,1);
 console.log('PASS: riot shotgun spread, range, cover, cooldown and ammunition.');
}
