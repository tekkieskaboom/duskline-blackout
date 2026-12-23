'use strict';
const assert=require('node:assert/strict'),{Game,TICK}=require('../game'),W=require('../public/world');
const g=new Game(),p=g.join('Medic','').p;g.start();
assert(g.zombies.length>=24);
assert.equal(W.field(80,10,0)[W.cell(p.x,p.y)],-1);
assert.equal(W.field(35,5,0)[W.cell(p.x,p.y)],-1);
for(const item of W.pickups){
 assert(!W.blocked(item.x,item.y,.27,4),item.type+' intersects scenery');
 assert(W.field([7,92,136][W.level(item.x)],8,4)[W.cell(item.x,item.y)]>=0);
}
g.zombies=[];
function travel(goal){
 const path=W.route(p,goal,g.stage);assert(path.length);
 for(const node of path){
  let n=0;
  while(Math.hypot(node.x-p.x,node.y-p.y)>.1){
   assert(++n<30,'stuck '+JSON.stringify(node));
   const a=Math.atan2(node.y-p.y,node.x-p.x);
   g.lobbyAction(p,{type:'input',x:Math.cos(a),y:Math.sin(a),a,sprint:true});g.step(TICK);
  }
 }
 g.lobbyAction(p,{type:'input',x:0,y:0,a:0});g.interact(p);
}
assert(!W.passage(W.links[0],0));assert(!W.passage(W.links[5],1));
for(const [stage,floor] of [[1,0],[1,1],[1,2],[2,2],[2,0],[3,0]]){
 travel(W.objective(p,g.stage));assert.equal(g.stage,stage);assert.equal(W.level(p.x),floor);
 if(floor&&g.visitedFloors.size===floor&&stage===1)assert(g.zombies.length>0);
 g.zombies=[];
}
g.step(TICK);assert(g.zombies.length>0);
g.lobbyAction(p,{type:'shove'});assert(g.frame(p).shove>0);
for(let n=0;n<665;n++){g.zombies=[];g.step(TICK);}
assert.equal(g.stage,4);travel(W.goals[4]);assert.equal(g.phase,'ended');assert.match(g.result,/Evacuation/);
console.log('PASS: route through every objective, pickups, door locks, alarm, shove and evacuation.');

const rifle=W.pickups.find(o=>o.type==='rifle');
for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1]]){
 const room=new Game(),player=room.join('Scout').p;room.start();room.zombies=[];
 Object.assign(player,{x:rifle.x+dx,y:rifle.y+dy});
 assert(!W.blocked(player.x,player.y));
 assert.equal(W.nearestPickup(player,room.loot,0),rifle);
 room.lobbyAction(player,{type:'interact'});
 assert.equal(player.weapon,'rifle');assert(!room.loot.includes(rifle));
 room.shoot(player);assert.equal(player.guns.rifle,29);
}
console.log('PASS: unobstructed pickups and carbine equip/fire from all four directions.');

const rescue=new Game(),first=rescue.join('A').p,second=rescue.join('B').p;
rescue.start();rescue.stage=1;rescue.zombies=[];
function use(p,i){
 const {x,y}=W.links[i];Object.assign(p,{x,y,interact:0});rescue.lobbyAction(p,{type:'interact'});
}
use(first,0);assert.equal(W.level(first.x),1);assert.equal(W.level(second.x),0);
const population=rescue.zombies.length;
use(second,0);assert.equal(rescue.zombies.length,population);
use(first,2);assert.equal(W.level(first.x),2);assert(rescue.wall(first,second));
use(first,5);assert.equal(W.level(first.x),2);
use(first,3);use(first,1);assert.equal(W.level(first.x),0);
rescue.zombies=[];rescue.hurt(second,200);rescue.step(TICK);
assert.equal(rescue.frame(first).players[1][17],rescue.frame(second).players[1][17]);
use(first,0);first.interact=0;rescue.interact(first);assert(!second.down);
rescue.hurt(first,200);rescue.hurt(second,200);
for(let i=0;i<36;i++)rescue.step(TICK);
assert.equal(rescue.phase,'playing');assert(rescue.frame(first).players[0][17]<39);
for(let i=0;i<16;i++)rescue.step(TICK);
assert.equal(rescue.phase,'ended');
console.log('PASS: split squad, return stairs, locked lift, rescue and full wipe animation.');
