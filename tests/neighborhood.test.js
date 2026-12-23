'use strict';
const assert=require('node:assert/strict'),{Game,TICK}=require('../game'),W=require('../public/world');
const g=new Game(),p=g.join('Medic','').p;g.start();
assert(g.zombies.length>=24);
assert.equal(W.field(W.goals[4].x,W.goals[4].y,3)[W.cell(W.goals[2].x,W.goals[2].y)],-1);
assert.equal(W.field(W.links[0].x,W.links[0].y,0)[W.cell(p.x,p.y)],-1);
for(const item of W.pickups){
 assert(!W.blocked(item.x,item.y,.27,4),item.type+' intersects scenery');
 const start=[p,W.links[1],W.links[3],W.links[5]][W.level(item.x)];
 assert(W.field(start.x,start.y,4)[W.cell(item.x,item.y)]>=0);
}
assert.equal(W.rooms[W.roomAt(p.x,p.y)].name,'MAIN LOBBY');
assert(W.props.some(o=>o.kind==='reception'&&Math.hypot(o.x-p.x,o.y-p.y)<9));
for(const sprite of [11,12,13,14]){
 const z=g.zombies.find(z=>z.sprite===sprite);
 assert(z&&g.frame(p).z.some(row=>row[0]===z.id&&row[8]===sprite));
 g.hit(p,z,z.hp);assert.equal(g.events.at(-1).sprite,sprite);
}
for(const [floor,start] of [p,W.links[1],W.links[3],W.links[5]].entries()){
 const d=W.field(start.x,start.y,4),bounds=W.levels[floor];
 for(let x=bounds.x;x<bounds.x+bounds.w;x++)for(let y=0;y<W.H;y++){
  if(!W.solid(x,y,4))assert(d[W.cell(x,y)]>=0,'Isolated tile at '+x+','+y);
 }
}
g.zombies=[];
for(const stair of W.links){
 assert(!W.blocked(stair.x,stair.y,.27,stair.min),'stair landing blocked: '+stair.title);
 assert(!W.passage(stair,stair.min-1));assert.equal(W.passage(stair,stair.min),stair);
}
const release=W.goals[1],east=W.objective(release,2);
assert.equal(W.route(release,east,1).length,0);
const outward=W.route(release,east,2);
assert(outward.length>40&&outward.every(point=>point.x>=release.x));
const recovery={x:east.tx,y:east.ty},panel=W.objective(recovery,2);
assert.equal(panel,W.goals[2]);
assert(W.route(recovery,panel,2).length>30);
assert.equal(W.route(panel,W.goals[4],3).length,0);
assert(W.route(panel,W.goals[4],4).length>20);
assert(g.zombies.length===0);
g.skipCutscenes=true;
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
 if(p.stairs){
  const floor=W.level(p.x);
  for(let i=0;i<36;i++)g.step(TICK);
  assert(!p.stairs);assert.equal(W.level(p.x)-floor,1);
 }
}
assert(!W.passage(W.links[0],0));assert(!W.passage(W.links[4],1));
for(const [stage,floor] of [[1,0],[1,1],[1,2],[2,2],[2,3],[3,3]]){
 travel(W.objective(p,g.stage));assert.equal(g.stage,stage);assert.equal(W.level(p.x),floor);
 if(floor&&g.visitedFloors.size===floor&&stage===1)assert(g.zombies.length>0);
 g.zombies=[];
}
g.step(TICK);assert(g.zombies.length>0);
g.lobbyAction(p,{type:'shove'});assert(g.frame(p).shove>0);
for(let n=0;n<665;n++){g.zombies=[];g.step(TICK);}
assert.equal(g.stage,4);travel(W.goals[4]);assert.equal(g.phase,'ended');assert.match(g.result,/Roof reached/);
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
 for(let j=0;j<36;j++)rescue.step(TICK);
}
use(first,0);assert.equal(W.level(first.x),1);assert.equal(W.level(second.x),0);
const population=rescue.zombies.length;
use(second,0);assert.equal(rescue.zombies.length,population);
use(first,2);assert.equal(W.level(first.x),2);assert(rescue.wall(first,second));
assert.equal(W.objective(first,2),W.links[4]);
use(first,3);use(first,1);assert.equal(W.level(first.x),0);
rescue.zombies=[];rescue.hurt(second,200);rescue.step(TICK);
assert.equal(rescue.frame(first).players[1][17],rescue.frame(second).players[1][17]);
use(first,0);first.interact=0;rescue.interact(first);assert(!second.down);
rescue.hurt(first,200);rescue.hurt(second,200);
for(let i=0;i<36;i++)rescue.step(TICK);
assert.equal(rescue.phase,'playing');assert(rescue.frame(first).players[0][17]<39);
for(let i=0;i<16;i++)rescue.step(TICK);
assert.equal(rescue.phase,'ended');
console.log('PASS: split squad, return stairs, no lift shortcut, rescue and full wipe animation.');

const group=new Game(),scout=group.join('Scout').p,guard=group.join('Guard').p;
group.start();group.stage=2;group.zombies=[];
Object.assign(guard,W.goals[2]);Object.assign(scout,{x:W.links[1].x,y:W.links[1].y});
group.interact(guard);assert.equal(group.stage,2);
group.interact(scout);
for(let i=0;i<12;i++)group.step(TICK);
assert.equal(W.level(scout.x),1);assert.equal(group.frame(scout).stairs.to,'Ground');
group.hurt(scout,150);assert(!scout.stairs);assert.equal(W.level(scout.x),1);
group.remove([...group.players.keys()][0]);guard.interact=0;
group.interact(guard);assert.equal(group.stage,3);
console.log('PASS: regroup on 4F, interrupted climb and departed teammate.');
