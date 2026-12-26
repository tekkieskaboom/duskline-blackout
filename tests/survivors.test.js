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
assert.equal(lines[0].text,W.dialogue[0][squad.find(p=>p.id===lines[0].actor).role]);
assert.equal(game.events.filter(e=>e.type==='kill').length,7);
console.log('PASS: five offensive Q attacks, cooldowns, impact timing, passives and dialogue.');
for(const prop of W.props){
 if(prop.kind==='blood')continue;
 assert(W.blocked(prop.x,prop.y,.24,4),prop.kind);
 assert(W.field(7,8,4)[W.cell(prop.x,prop.y)]===-1);
}
Object.assign(june,{x:6.5,y:4.5});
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
for(const p of party)Object.assign(p,{x:7,y:8});
assert.equal(speak().length,2);
for(const p of party)Object.assign(p,{x:8,y:33});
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
room.zombies=[];room.spawn(28,12,0,false,0);
Object.assign(a,{x:28,y:17});room.noise(a);wait(1);assert.equal(room.zombies[0].rise,-1);
room.stage=1;room.noise(a);wait(1);assert(room.zombies[0].rise>0);
room.zombies=[];room.spawn(28,19,0,false,0);wait(1);assert(room.zombies[0].rise>0);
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

{
 const room=new Game(),squad=Array.from({length:5},(_,i)=>room.join('Resident '+i,'').p);
 const [rosa,arthur,nico,imani,priya]=squad;
 room.lobbyAction(rosa,{type:'mission',courts:true});room.start();
 const use=p=>room.lobbyAction(p,{type:'special'});
 for(const p of squad)Object.assign(p,{x:17.5,y:53.5,aim:0});
 const enemy=(x,y=53.5)=>({x,y,hp:200,type:0,stun:0});
 room.zombies=[];
 assert.equal(rosa.meds,2);use(rosa);assert.equal(rosa.special,0);
 rosa.hp=60;arthur.hp=80;priya.hp=40;priya.x=24;
 use(rosa);use(rosa);
 assert.deepEqual([rosa.hp,arthur.hp,priya.hp,rosa.meds],[95,100,40,2]);
 nico.stamina=20;room.step(.1);assert.equal(nico.stamina,22.2);
 imani.rollCD=1;priya.stamina=10;use(nico);
 assert.deepEqual([nico.stamina,imani.rollCD,priya.stamina],[100,0,10]);
 room.zombies=[enemy(18.5),enemy(21),enemy(16),enemy(23)];
 room.melee(arthur);assert.equal(room.zombies[0].hp,145);
 use(arthur);
 assert.equal(room.zombies[0].hp,145);
 room.stepAxes(.45);
 assert.deepEqual(room.zombies.map(z=>z.hp),[0,200,200,200]);
 assert(room.axes[0].landed);
 use(imani);assert.deepEqual(room.zombies.map(z=>z.confused||0),[0,2,0,2]);
 const wandering=room.zombies[1],start=wandering.x;
 wandering.cd=0;wandering.stun=0;
 for(let i=0;i<60;i++)room.zombieStep(wandering,TICK,[imani]);
 assert(Math.hypot(wandering.x-start,wandering.y-53.5)>.00001);
 assert(wandering.confused<1e-8);
 room.zombies=[enemy(18.5)];
 room.lobbyAction(imani,{type:'shove'});assert.equal(imani.shove,2.5);
 const knocked=room.zombies[0],stop=knocked.x;
 assert.equal(knocked.knockdown,1.5);assert.equal(knocked.stun,1.5);
 for(let i=0;i<45;i++)room.zombieStep(knocked,TICK,[imani]);
 assert.equal(knocked.x,stop);assert(knocked.stun<1e-8);
 priya.x=17.5;priya.weapon='nailgun';priya.guns.nailgun=36;
 room.zombies=[enemy(19)];room.shoot(priya);assert.equal(room.zombies[0].hp,181);
 room.zombies=[19,21,23,25,27].map(x=>enemy(x));
 use(priya);assert.deepEqual(room.zombies.map(z=>z.hp),[110,110,110,110,200]);
 for(const p of squad)assert.equal(p.special,room.world.cast[p.role].cool-(p===rosa?.1:0));
 room.zombies=[enemy(4.5,48.5)];
 room.interact(imani);assert.equal(room.axes.length,1);
 room.interact(arthur);assert.equal(room.axes.length,0);assert.equal(arthur.special,7);
 Object.assign(arthur,{x:2.5,y:48.5,special:0});
 use(arthur);room.stepAxes(1);
 assert.equal(room.zombies[0].hp,200);assert(room.axes[0].landed&&room.axes[0].x<3);
 for(const p of [imani,priya]){
  Object.assign(p,{x:2.5,y:48.5,special:0});use(p);assert.equal(p.special,0);
 }
 room.world.setRoadblocks(0);
 function throwAt(x,y,a,z){
  room.axes=[];room.zombies=z?[z]:[];
  Object.assign(arthur,{x,y,special:0,interact:0,aim:a});
  arthur.input.a=a;
  use(arthur);
  for(let i=0;i<32;i++)room.stepAxes(TICK);
  const axe=room.axes[0];
  assert(axe.landed&&!room.world.solid(axe.x,axe.y,room.stage));
  return axe;
 }
 const behind=enemy(16.5,12.3);
 const drop=throwAt(16.5,10.6,Math.PI/2,behind);
 assert.equal(behind.hp,55);assert(drop.y>=12);
 arthur.y=12.5;room.interact(arthur);
 assert.equal(room.axes.length,0);assert.equal(arthur.special,7);
 const sheltered=enemy(17.5,8.5);
 assert(throwAt(14.5,8.5,0,sheltered).x<15);
 assert.equal(sheltered.hp,200);
 const missed=throwAt(26.5,11.5,Math.PI);
 assert(missed.x>=19&&missed.x<19.2);
 for(const stair of room.world.links.filter(o=>o.stairs)){
  const z=enemy(stair.x,stair.y);
  throwAt(stair.x-3,stair.y,0,z);
  assert.equal(z.hp,55);
 }
 console.log('PASS: Cedar Courts passives, abilities, cover, targeting and cooldowns.');
}

{
 const room=new Game(),[a,b,pack]=['A','B','Priya'].map(name=>room.join(name,'').p);
 room.lobbyAction(a,{type:'mission',courts:true});
 room.lobbyAction(pack,{type:'choose',role:4});room.start();
 room.loot=[];room.zombies=[];
 const use=p=>{p.interact=0;room.lobbyAction(p,{type:'interact'});};
 for(const p of [a,b,pack])Object.assign(p,{x:17.5,y:53.5,reserve:0});
 assert(!room.frame(pack).packNear);use(pack);assert.equal(pack.reserve,0);
 assert(room.frame(a).packNear);use(a);use(b);
 assert.deepEqual([a.reserve,b.reserve,pack.reserve],[48,0,0]);
 assert.equal(room.frame(b).packWait,30);
 room.elapsed+=29.9;use(b);assert.equal(b.reserve,0);
 room.elapsed+=.1;use(b);assert.equal(b.reserve,48);
 room.elapsed+=30;pack.x=20;use(a);assert.equal(a.reserve,48);
 Object.assign(a,{x:2.5,y:48.5});Object.assign(pack,{x:4.1,y:48.5});
 assert(!room.nearbyPack(a));
 pack.x=2.5;pack.connected=false;assert(!room.nearbyPack(a));
 pack.connected=true;pack.down=true;assert(!room.nearbyPack(a));
 room.start();assert.equal(room.frame(a).packWait,0);
}
