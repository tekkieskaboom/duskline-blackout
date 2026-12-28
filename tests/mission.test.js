'use strict';
const assert=require('node:assert/strict'),{Game,TICK}=require('../game'),W=require('../public/world');
// Flood each area only after reaching its entrance from the preceding area.
function connectedAreas(map,stage){
 map.setClubPower(false);
 const reached=map.field(6,8,stage).slice();
 for(const link of map.neighborhood.club.forward){
  assert(reached[map.cell(link.x,link.y)]>=0,link.title);
  assert.equal(map.passage(link,stage),link);
  if(link.breaker){
   assert.equal(map.field(map.neighborhood.club.up.tx,map.neighborhood.club.up.ty,stage)[map.cell(map.neighborhood.club.jump.x,map.neighborhood.club.jump.y)],-1);
   map.setClubPower(true);continue;
  }
  assert(!map.blocked(link.tx,link.ty,.27,stage));
  const next=map.field(link.tx,link.ty,stage,true);
  for(let i=0;i<next.length;i++)if(next[i]>=0)reached[i]=next[i];
 }
 return reached;
}
for(const courts of [false,true]){
const game=new Game(),p=game.join('Solo','').p;
game.lobbyAction(p,{type:'choose',role:3});
game.lobbyAction(p,{type:'mission',courts});
game.start();
const W=game.world;
if(courts){
 const access=connectedAreas(W,4);
 W.setClubPower(false);
 assert.equal(W.field(p.x,p.y,1)[W.cell(W.goals[2].x,W.goals[2].y)],-1);
 for(const {x,y} of W.pickups)assert(access[W.cell(x,y)]>=0);
 for(const {door,dy,dw} of W.neighborhood.lots){
  for(let x=door;x<door+dw;x++)assert(access[W.cell(x,dy)]>=0);
 }
 for(const {x,y,w,h,side} of W.neighborhood.entries){
  for(let i=0;i<(side?h:w);i++){
   const u=x+(side?w/2:i+.5),v=y+(side?i+.5:h/2);
   for(const offset of [-1,0,1])assert(!W.blocked(u+(side?offset:0),v+(side?0:offset),.27,0),'Blocked entry '+u+','+v);
  }
 }
 for(const [x,y] of W.neighborhood.water)assert(W.solid(x,y,4));
 for(const [x,y] of [[28,21],[60,33],[68,33],[12,10]])assert(access[W.cell(x,y)]>=0);
 for(const item of W.props)assert(W.solid(item.x,item.y,4),item.kind);
 for(let y=1;y<W.H-1;y++)for(let x=1;x<W.W;x++){
  if(!W.solid(x,y,4))assert(access[W.cell(x,y)]>=0,'Unreachable lot '+x+','+y);
 }
}
const range=z=>Math.hypot(z.x-p.x,z.y-p.y);
let stage=-1,supply;
// Allow the full cross-town battery search and a southern club entrance.
const limit=courts?420:230;
for(let i=0;i<30*limit&&game.phase==='playing';i++){
 if(stage!==game.stage){
  stage=game.stage;console.log('Stage',stage,'at',Math.floor(game.elapsed),'s',p.hp,'HP',game.kills,'kills');
 }
 let goal=W.objective(p,stage);
 if(!courts&&stage===1&&!W.level(p.x)&&game.loot.some(o=>o.type==='shotgun'))goal=W.pickups[2];
 // Finish a short detour even when rounding a door briefly hides the pickup.
 if(!supply||!game.loot.includes(supply)||W.level(supply.x)!==W.level(p.x)||range(supply)>8)
  supply=p.reserve<75&&game.loot.find(o=>o.type==='ammo'&&W.level(o.x)===W.level(p.x)&&range(o)<5&&!W.covered(p,o)&&!game.wall(p,o));
 if(supply&&p.reserve<75&&(courts||stage!==3))goal=supply;
 const next=W.route(p,goal,stage,1)[0]||goal;
 const enemies=game.zombies.filter(z=>range(z)<9&&!game.wall(p,z)).sort((a,b)=>range(a)-range(b));
 const enemy=enemies[0],d=enemy?range(enemy):99;
 const theta=Math.atan2(next.y-p.y,next.x-p.x);
 const aim=enemy?Math.atan2(enemy.y-p.y,enemy.x-p.x):theta;
 const walking=(courts||stage!==3)&&d>3&&range(goal)>(supply===goal?.45:1);
 if(enemy&&!p.special&&(enemies.length>=3||enemy.type===2))game.lobbyAction(p,{type:'special'});
 if(d<2&&!p.shove)game.lobbyAction(p,{type:'shove'});
 if(p.hp<60&&p.meds)game.lobbyAction(p,{type:'heal'});
 if(range(goal)<=1.2&&(courts||stage!==3))game.lobbyAction(p,{type:'interact'});
 if(p.weapon!=='pistol')game.lobbyAction(p,{type:'weapon',weapon:'pistol'});
 if(!enemy&&p.guns.pistol<10)game.lobbyAction(p,{type:'reload'});
 if(!p.guns.pistol&&!p.reserve&&d<1.4)game.lobbyAction(p,{type:'melee'});
 // Back away while firing when the full crowd reaches the ballroom doorway.
 const retreat=courts&&game.ballroomReleased&&W.level(p.x)===2&&d<5;
 game.lobbyAction(p,{type:'input',x:retreat?-Math.cos(aim):walking?Math.cos(theta):0,y:retreat?-Math.sin(aim):walking?Math.sin(theta):0,a:aim,fire:!!enemy});
 game.step(TICK);
}
if(courts){
 assert.equal(game.phase,'cutscene');
 assert(game.frame(p).departing);
 for(let i=0;i<game.world.outroDuration*30;i++)game.step(TICK);
 assert.equal(game.phase,'ended');
}else{
 assert.equal(game.phase,'cutscene');assert.equal(game.frame(p).scene,'roof');
 const time=game.elapsed;
 while(game.sceneTime<20.95)game.step(TICK);
 assert.equal(game.phase,'cutscene');assert.equal(game.elapsed,time);
game.step(TICK);assert.equal(game.phase,'ended');assert.match(game.result,/Roof reached/);
}
console.log(game.result,p.x,p.y,p.hp,p.reserve,game.kills);
assert(game.kills>10);
}
// A teammate may trail behind, loot a room, or backtrack after the van is running.
{
 const room=new Game(),a=room.join('Lead','').p,b=room.join('Scout','').p;
 room.lobbyAction(a,{type:'mission',courts:true});room.start();
 const map=room.world,{club}=map.neighborhood;
 const use=(player,{x,y})=>{
  Object.assign(player,{x,y,interact:0});
  room.lobbyAction(player,{type:'interact'});
 };
 const travel=(player,link)=>{
  assert(map.passage(player,room.stage)===link||map.route(player,link,room.stage).length);
  const hp=player.hp;
  use(player,link);
  if(link.stairs){
   assert.equal(player.aim,Math.PI/2);
   const cue=room.events.findLast(e=>e.type==='stairsUp'||e.type==='stairsDown');
   assert.equal(cue.type,map.level(link.x)===2?'stairsDown':'stairsUp');
   assert.deepEqual([cue.actor,cue.x,cue.y],[player.id,link.tx,link.ty]);
  }
  if(link.jump){
   const bin=map.neighborhood.dumpster;
   assert.equal(player.x,bin.x);assert.equal(player.y,bin.y);
   assert.equal(player.hp,hp);
   assert(room.frame(player).landing);
   assert(map.solid(bin.x-1,bin.y,2)&&map.solid(bin.x+1,bin.y,2));
   assert(!map.blocked(bin.x,bin.y+1,.27,2));
   for(let i=0;i<20;i++)room.step(TICK);
   assert(!room.frame(player).landing);
  }
  if(link.breaker){
   assert(map.neighborhood.club.powered);
   assert.equal(player.x,link.x);assert.equal(player.y,link.y);
  }else{
   assert.equal(player.x,link.tx);assert.equal(player.y,link.ty);
  }
 };
 // Walk every lane of every opening, including two clear tiles on each approach.
 for(const {x,y,w,h} of club.doors){
  for(let i=0;i<Math.max(w,h);i++)for(let d=-2;d<=2;d++){
   const u=x+(w===1?d:i)+.5,v=y+(h===1?d:i)+.5;
   assert(!map.blocked(u,v,.27,2),'Blocked club doorway '+u+','+v);
  }
 }
 const occupied=new Set();
 for(const {kind,x,y,w,h} of club.fixtures){
  if(['desk','bed','banquet','roundTable'].includes(kind)){
   const mid=x+w/2;
   assert(map.canSee(mid,y-.5,mid,y+h+.5,2),kind+' blocked vision');
   assert(map.canSee(mid,y+h+.5,mid,y-.5,2));
   assert(map.crossesWall(mid,y-.5,mid,y+h+.5,2),kind+' lost collision');
  }
  const roomId=map.roomAt(x,y);
  assert(roomId>=0,kind+' placed in doorway');
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
   const cell=map.cell(i,j);
   assert.equal(map.roomAt(i,j),roomId,kind+' crosses room boundary');
   assert(map.tiles[cell]&&map.solid(i,j,2),kind+' needs collision on an interior tile');
   assert(!occupied.has(cell),kind+' overlaps another fixture');
   occupied.add(cell);
  }
 }
 for(const [x,y] of club.guards.flat())assert(!map.blocked(x,y,.27,2));
 for(const ids of club.supplies){
  assert.equal(room.loot.filter(item=>ids.includes(item.id)).length,1);
  for(const id of ids){
   const item=map.pickups[id];
   assert(!map.passage(item,2));
   assert(!map.blocked(item.x,item.y,.27,2));
  }
 }
 assert(!map.passage(map.links[0],1));
 use(a,map.goals[0]);use(a,map.goals[1]);
 const cues=room.frame(b).events.filter(e=>e.type==='gateOpen'||e.type==='repair');
 assert.deepEqual(cues.map(e=>e.type),['repair','gateOpen']);
 assert.deepEqual([cues[1].x,cues[1].y],[map.goals[1].x,map.goals[1].y]);
 assert(!room.frame(b).clubPower);
 assert(!map.passage(club.jump,2));
 assert(map.solid(club.glass.x,club.glass.y,2));
 assert.equal(map.level(club.breaker.x),3);
 assert(!room.frame(b).breakerSeen);
 assert.equal(map.roofAt(map.links[2].x,map.links[2].y).name,'GRAND ATRIUM');
 assert(map.neighborhood.lots.length>=36&&map.neighborhood.lamps.length>=24);
 assert(club.interiors.flat().length>=42);
 // Scout waits upstairs through the blackout while Lead finds the breaker.
 travel(b,map.links[0]);travel(b,map.links[2]);
 const waiting={x:club.ballroom.x+32.5,y:club.ballroom.y+9.5};
 const swarm=room.zombies.filter(z=>z.ballroom);
 assert.equal(swarm.length,34);
 const gala=['tuxedo','ivoryTux','rubyGown','sapphireGown'];
 for(const uniform of gala)assert(swarm.some(z=>z.uniform===uniform));
 assert(!room.zombies.some(z=>!z.ballroom&&gala.includes(z.uniform)));
 assert(swarm.every(z=>map.roofAt(z.x,z.y)===club.ballroom&&!z.alert));
 assert(club.powerDoors.every(d=>map.solid(d.x,d.y,2)));
 assert(!map.route(b,swarm[0],2).length);
 assert(map.route(b,club.forward[2],2).length);
 assert(club.guestRooms.includes(club.exitRoom));
 assert.equal(map.objective(b,2),club.inspect);
 assert.equal(club.inspect.title,'Find an exit');
 const secondFloor=room.zombies.filter(z=>map.level(z.x)===2&&!z.ballroom);
 for(const [uniform,location] of [['businessman','BOARDROOM'],['businesswoman','MEETING ROOM'],['guest','GUEST BEDROOM 202']]){
  const z=secondFloor.find(z=>z.uniform===uniform);
  assert(z&&map.rooms[map.roomAt(z.x,z.y)].name===location);
 }
 room.step(TICK);assert(!room.frame(a).outageKnown);
 Object.assign(b,waiting);
 room.step(TICK);
 assert(room.frame(a).outageKnown&&room.frame(b).outageKnown);
 assert.equal(map.objective(b,2),club.forward[2]);
 assert(!map.route(b,club.jump,2).length);
 // With the balcony still locked, even the public gallery must be unreachable.
 const gallery=club.interiors[1].find(r=>r.name==='GUEST GALLERY');
 for(const stair of [map.links[3],map.links[4]])assert(!map.route(stair,gallery,2).length);
 assert(!map.sightAt(b.x).daylight);
 room.noise(b);
 assert(swarm.every(z=>!z.alert));
 assert(map.route(b,club.forward[2],2).length);
 // Return to the service stairs before the power comes on.
 Object.assign(b,{x:club.forward[2].x,y:club.forward[2].y});
 for(const link of club.forward){
  assert.equal(map.objective(a,room.stage),link===club.forward[1]?club.restore:link);
  travel(a,link);
  if(link.breaker){
   assert(room.frame(b).clubPower);
   assert.equal(room.frame(b).alarmAge,0);
   room.noise(b);
   const positions=swarm.map(z=>[z.x,z.y]);
   for(let i=0;i<60;i++)for(const z of swarm)room.zombieStep(z,TICK,[a,b]);
   assert.deepEqual(swarm.map(z=>[z.x,z.y]),positions);
   assert(!room.ballroomReleased&&swarm.every(z=>!z.alert));
   Object.assign(b,waiting);
   room.step(TICK);
   assert(room.ballroomReleased&&swarm.every(z=>z.alert));
   assert(club.doorSlides[2]>0&&club.doorSlides[2]<1);
   for(let i=0;i<16;i++)room.updateClubDoors([b]);
   assert.deepEqual(club.doorSlides,[0,0,1,0]);
   const lead=swarm[0],distance=Math.hypot(b.x-lead.x,b.y-lead.y);
   room.zombieStep(lead,TICK,[a,b]);
   assert(Math.hypot(b.x-lead.x,b.y-lead.y)<distance);
   assert(map.route(b,club.jump,2).some(q=>map.roofAt(q.x,q.y)===club.ballroom));
   // Losing sight of the squad never sends guests down the stairs.
   for(let i=0;i<30;i++)room.zombieStep(lead,TICK,[a]);
   assert.equal(map.level(lead.x),2);
   assert.equal(room.zombies.filter(z=>z.ballroom).length,swarm.length);
   assert(map.sightAt(b.x).daylight);
   assert.equal(map.objective(b,2),club.jump);
   assert(map.route(b,club.jump,2).length);
   assert(!map.passage(a,2));
  }
 }
 // Stairs and the entrance remain bidirectional; the balcony is one-way.
 for(const i of [4,5,3,1])travel(b,map.links[i]);
 assert(room.frame(b).clubPower);
 assert(map.solid(club.glass.x,club.glass.y,2));
 const bedrooms=club.interiors[1].filter(r=>r.name.startsWith('GUEST BEDROOM'));
 assert.equal(bedrooms.length,7);
 for(const r of bedrooms){
  const openings=club.doors.filter(d=>d.x+d.w>=r.x&&d.x<=r.x+r.w&&d.y+d.h>=r.y&&d.y<=r.y+r.h);
  assert.equal(openings.filter(d=>d!==club.glass).length,1,r.name+' must have one interior door');
  assert.equal(openings.includes(club.glass),r===club.exitRoom);
 }
 for(const stair of [map.links[3],map.links[4]]){
  const path=map.route(stair,club.jump,2);
  const rooms=new Set(path.map(p=>map.roofAt(p.x,p.y)?.name));
  for(const name of ['GRAND BALLROOM','RECEPTION LOUNGE',club.exitRoom.name,club.balcony.name])
   assert(rooms.has(name),'Escape route must visit '+name);
  assert(rooms.has('BRIDAL SALON')||rooms.has('PORTRAIT GALLERY'));
 }
 assert(!map.passage(club.breaker,2));
 assert(!map.passage(a,2)); // No path back up from the street.
 assert.equal(room.visitedFloors.size,3);
 const count=room.zombies.length;
 assert(map.route(a,map.goals[2],2).length);
 const beforeInstall=room.eventId;
 use(a,map.goals[2]);assert.equal(room.stage,3);
 use(a,map.goals[3]);assert(a.boarded);
 const vanEvents=room.frame(b).events.filter(e=>e.id>beforeInstall&&['batteryInstall','repair'].includes(e.type));
 assert.deepEqual(vanEvents.map(e=>e.type),['batteryInstall','repair']);
 assert.deepEqual([vanEvents[0].x,vanEvents[0].y],[map.goals[2].x,map.goals[2].y]);
 // Late arrivals can skip the basement once another player has restored power.
 for(const link of [map.links[0],map.links[2],club.jump]){
  assert.equal(map.objective(b,3),link);
  travel(b,link);
  if(map.level(b.x)){
   const item=room.loot.find(o=>map.level(o.x)===map.level(b.x));
   use(b,item);
   assert(!room.frame(a).loot.includes(item.id));
  }
 }
 assert.equal(room.zombies.length,count);
 use(b,map.goals[3]);assert.equal(room.phase,'cutscene');
 room.start();assert(!room.world.neighborhood.club.powered);assert(room.world.neighborhood.club.powerDoors.every(d=>room.world.solid(d.x,d.y,2)));
 assert.equal(room.frame(a).alarmAge,null);assert(!room.frame(a).outageKnown);
 console.log('PASS: split squad, shared provisions, return doors and late boarding.');
}
// Roofs are local to each viewer and never reveal the adjoining garage.
{
 const map=W.createWorld(true);
 for(const lot of map.neighborhood.lots){
  const x=lot.door+.5,y=lot.dy+.5;
  const outside={x,y:y+.1*lot.front},inside={x,y:y-.1*lot.front};
  const item={x,y:y-lot.front};
  assert.equal(map.roofAt(x,inside.y),lot,lot.name);
  assert.equal(map.roofAt(x,outside.y),null,lot.name);
  assert(map.covered(outside,item));
  assert.equal(map.nearestPickup(outside,[item],0),null);
  assert(!map.covered(inside,item));
  assert(map.covered(outside,item));
 }
 const home={x:8.5,y:6.5},garage={x:11.5,y:6.5};
 assert(map.covered(home,garage)&&map.covered(garage,home));
 for(const spot of map.neighborhood.batteries)assert(map.roofAt(spot.x,spot.y));
 assert.equal(W.roofAt(home.x,home.y),null);
}
// The battery travels with the squad. Each living player must board personally.
{
 const room=new Game(),a=room.join('Driver','').p,b=room.join('Passenger','').p;
 room.lobbyAction(a,{type:'mission',courts:true});
 room.start();room.zombies=[];
 const map=room.world;
 const use=(p,index)=>{
  const {x,y}=map.goals[index];
  Object.assign(p,{x,y,interact:0});
  room.lobbyAction(p,{type:'interact'});
 };
 assert.equal(room.frame(a).battery,null);
 for(const spot of map.neighborhood.batteries){
  assert(map.neighborhood.lots.some(l=>spot.x>l.x&&spot.x<l.x+l.w-1&&spot.y>l.y&&spot.y<l.y+l.h-1));
  assert(map.field(a.x,a.y,0)[map.cell(spot.x,spot.y)]>=0);
 }
 use(a,1);assert.equal(room.stage,0);
 Object.assign(a,{x:map.goals[0].x,y:map.goals[0].y});
 room.step(TICK);
 assert.deepEqual(room.frame(b).battery,map.goals[0]);
 use(a,0);assert.equal(room.stage,1);
 assert(map.solid(45,28,room.stage));
 const beforeGate=room.zombies.length;
 use(b,1);assert.equal(room.stage,2);
 assert(room.zombies.length>beforeGate);
 assert(!map.solid(45,28,room.stage));
 use(b,2);assert.equal(room.stage,3);
 use(a,3);assert.equal(room.phase,'playing');
 assert(room.frame(b).players[0][18]);
 room.hurt(a,100);assert.equal(a.hp,100);
 for(let j=0;j<12;j++)room.step(TICK);
 room.lobbyAction(a,{type:'interact'});assert(!a.boarded);
 use(b,3);assert.equal(room.phase,'playing');
 use(a,3);assert.equal(room.phase,'cutscene');
 room.step(2);
 assert.equal(room.frame(a).time,room.frame(b).time);
 assert.throws(()=>room.lobbyAction(b,{type:'skipScene'}),/host/);
 room.lobbyAction(a,{type:'skipScene'});
 assert.equal(room.phase,'ended');
 assert.match(room.result,/Everyone is aboard/);
}
const shoveGame=new Game(),survivor=shoveGame.join('Scout','').p;
shoveGame.start();shoveGame.zombies=[];
Object.assign(survivor,{x:12,y:6,aim:0});
shoveGame.spawn(12.6,6,0);shoveGame.spawn(11.2,6,0);
shoveGame.lobbyAction(survivor,{type:'shove'});
const [front,back]=shoveGame.zombies;
assert(front.stun>0&&front.x<13&&!W.blocked(front.x,front.y,.24));
assert.equal(back.stun,0);assert.equal(back.x,11.2);
console.log('PASS: directional shove stops at walls and leaves rear enemies alone.');

{
 const room=new Game(),p=room.join('Builder','').p;
 assert(!room.world.pickups.some(o=>o.type==='nailgun'));
 room.lobbyAction(p,{type:'mission',courts:true});
 room.start();room.zombies=[];
 Object.assign(room.world.goals[0],room.world.neighborhood.batteries[1]); // Keep the battery clear of the tool pickup.
 const equip=type=>{
  const item=room.loot.find(o=>o.type===type);
  Object.assign(p,{x:item.x,y:item.y,interact:0,cd:0});
  room.interact(p);
  assert.equal(p.weapon,type);
  Object.assign(p,{x:17.5,y:53.5,aim:0});
 };
 const target=(x,y)=>({x,y,hp:200,type:0});
 equip('nailgun');
 const near=target(19,53.5),far=target(23.5,53.5),beyond=target(26.5,53.5),off=target(20,54.5);
 room.zombies=[near,far,beyond,off];room.shoot(p);
 assert.deepEqual(room.zombies.map(z=>z.hp),[181,181,200,200]);
 assert.equal(p.guns.nailgun,35);
 assert(p.cd>require('../game').GUNS.pistol.cool);
 room.shoot(p);assert.equal(p.guns.nailgun,35);
 Object.assign(p,{x:1.5,y:48.5,cd:0});
 room.zombies=[target(2.5,48.5),target(4.5,48.5)];room.shoot(p);
 assert.deepEqual(room.zombies.map(z=>z.hp),[181,200]);
 room.reload(p);assert(p.rl>0);
 room.lobbyAction(p,{type:'weapon',weapon:'pistol'});
 Object.assign(p,{x:17.5,y:53.5,cd:0});
 room.zombies=[far,near];room.shoot(p);
 assert.equal(near.hp,156);assert.equal(far.hp,181);
}

{
 const map=W.createWorld(true),site=map.neighborhood;
 const reach=(d,p)=>d[map.cell(p.x,p.y)]>=0;
 assert.equal(map.props.filter(o=>o.cargo==='PIZZA').length,1);
 const {x:edge,y:lane}=site.outbound;
 for(let y=lane;y<lane+4;y++){
  assert.equal(map.tiles[map.cell(edge-1,y)],3);
  assert(map.solid(edge,y,4));
 }
 const kinds=new Set(map.props.filter(o=>o.paint).map(o=>o.kind));
 assert.deepEqual(kinds,new Set(['delivery','pickup','jeep','sedan']));
 for(const zone of site.zones)for(const [x,y,w,h] of zone){
  for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++){
   assert.equal(map.tiles[map.cell(i,j)],3);
   assert(!map.solid(i,j,0));
  }
 }
 function checkLowCover(x,y,dx,dy){
  const a=x-dx,b=y-dy,u=x+dx,v=y+dy;
  assert(map.solid(x,y,0));
  assert(map.crossesWall(a,b,u,v,0));
  assert(map.canSee(a,b,u,v,0));
  assert(map.canSee(u,v,a,b,0));
 }
 checkLowCover(4.5,11.5,1,0); // Mailbox
 assert(!map.canSee(2.5,31.5,4.5,31.5,0)); // Guard office
 assert(!map.canSee(44.5,28.5,47.5,28.5,0)); // Closed gate
 const crossings=new Map();
 for(let id=0;id<site.layouts;id++){
  map.setRoadblocks(id);
  for(const [x,y,w,h] of site.barriers){
   checkLowCover(x+Math.ceil(w/2)-.5,y+Math.ceil(h/2)-.5,w===1?1:0,h===1?1:0);
  }
  assert(site.fallen.length);
  for(const [x,y,w,h] of site.fallen){
   for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)assert(map.solid(i,j,2));
  }
  for(const {x,y,w,h,side} of site.entries){
   for(let i=0;i<(side?h:w);i++)for(let offset=-1;offset<=1;offset++){
    assert(!map.blocked(x+(side?w/2+offset:i+.5),y+(side?i+.5:h/2+offset),.27,2));
   }
  }
  const route=map.route(map.goals[1],map.links[0],2);
  const key=route.map(p=>map.cell(p.x,p.y)).join(',');
  const pattern=id%site.storms.length;
  if(crossings.has(key))assert.equal(crossings.get(key),pattern,'Identical routes after restart');
  crossings.set(key,pattern);
  const before=map.field(6,8,0),after=connectedAreas(map,2);
  assert(site.batteries.every(p=>reach(before,p))&&reach(before,map.goals[1]));
  assert(!reach(before,map.goals[2]));
  assert(!reach(before,map.links[0]));
  assert(!reach(map.field(6,8,2),map.goals[2]),'Direct route bypasses club');
  assert([...map.pickups,...map.goals].every(p=>reach(after,p)),'Blocked objective or pickup '+id);
  for(let y=1;y<map.H-1;y++)for(let x=1;x<map.W;x++){
   if(!map.solid(x,y,2))assert(after[map.cell(x,y)]>=0,'Stranded tile '+id+' '+x+','+y);
  }
 }
 const room=new Game(),p=room.join('Driver','').p;
 room.lobbyAction(p,{type:'mission',courts:true});
 room.start();const first=room.frame(p).layout;
 room.start();const next=room.frame(p).layout;
 assert.notEqual(first,next);
 assert.notEqual(first%site.storms.length,next%site.storms.length);
 assert(crossings.size>=site.storms.length);
 map.setRoadblocks(next);
 assert.deepEqual(site.barriers,room.world.neighborhood.barriers);
 console.log('PASS: all',site.layouts,'roadblock layouts and session changes.');
}

// Host and reconnecting clients agree on all positions without sending the hidden goal.
{
 const game=new Game(),team=Array.from({length:5},(_,i)=>game.join('Resident '+i,'').p);
 game.lobbyAction(team[0],{type:'mission',courts:true});
 let previous;
 for(let i=0;i<6;i++){
  game.start();
  const w=game.world,frame=game.frame(team[0]),battery=w.goals[0];
  const copy=W.createWorld(true,undefined,JSON.parse(JSON.stringify(frame.run)));
  assert.deepEqual(copy.pickups,w.pickups);
  assert.deepEqual(copy.neighborhood.club.doors,w.neighborhood.club.doors);
  assert.deepEqual(copy.links,w.links);
  assert.deepEqual(copy.goals.slice(1),w.goals.slice(1));
  assert.equal(frame.battery,null);
  if(previous){
   assert.notEqual(frame.run.firstFloor,previous.neighborhood.run.firstFloor);
   assert.notEqual(frame.run.basement,previous.neighborhood.run.basement);
   assert.notEqual(frame.run.reception,previous.neighborhood.run.reception);
   assert.notEqual(frame.run.balcony,previous.neighborhood.run.balcony);
   assert.notEqual(frame.run.breaker,previous.neighborhood.run.breaker);
   assert.notEqual(frame.run.location,previous.neighborhood.run.location);
   for(const type of ['ammo','med','nailgun','shotgun','rifle'])
    assert(w.pickups.some(o=>o.type===type&&(o.x!==previous.pickups[o.id].x||o.y!==previous.pickups[o.id].y)));
  }
  previous=w;
  const access=w.field(battery.x,battery.y,0);
  assert.equal(new Set(team.map(p=>w.roofAt(p.x,p.y))).size,5);
  for(const p of team){
   assert(access[w.cell(p.x,p.y)]>=0);
   assert.notEqual(w.roofAt(p.x,p.y),w.roofAt(battery.x,battery.y));
   assert(Math.hypot(p.x-battery.x,p.y-battery.y)>=12);
   assert(game.zombies.every(z=>Math.hypot(p.x-z.x,p.y-z.y)>6));
  }
  assert.equal(new Set(game.loot.map(p=>w.cell(p.x,p.y))).size,game.loot.length);
  const reached=connectedAreas(w,2);
  for(const item of game.loot)assert(reached[w.cell(item.x,item.y)]>=0&&!w.blocked(item.x,item.y,.27,2));
 }
}
for(let location=0;location<5;location++){
 const map=W.createWorld(true,undefined,{layout:0,location,seed:413+location});
 const door=map.links[0],exit=map.neighborhood.dumpster,auto=map.goals[2];
 for(let i=0;i<map.neighborhood.layouts;i++){
  map.setRoadblocks(i);
  const fromGate=map.field(43,28,2);
  assert(fromGate[map.cell(door.x,door.y)]>=0);
  assert(fromGate[map.cell(auto.x,auto.y)]<0);
  assert(map.field(exit.x,exit.y,2)[map.cell(auto.x,auto.y)]>=0);
  assert(map.field(6,8,0)[map.cell(door.x,door.y)]<0);
 }
}
console.log('PASS: shared loot, split starts, battery separation and all 405 club and street combinations.');

// Each open ballroom threshold has its own four-tile approach.
for(let i=0;i<3;i++){
 const room=new Game(),p=room.join('Scout','').p;
 room.lobbyAction(p,{type:'mission',courts:true});
 room.start();room.stage=2;room.fillBallroom();
 const club=room.world.neighborhood.club,d=club.ballroomDoors[i];
 const approach=distance=>{
  p.x=d.x+d.w/2+(d.w===1?(d.x<club.ballroom.x?-distance:distance):0);
  p.y=d.y+d.h/2-(d.h===1?distance:0);
  room.updateClubDoors([p]);
 };
 approach(3);
 assert(!room.ballroomReleased);
 room.enterFloor(p,club.breaker);
 // A player already at the door when a teammate restores power also counts.
 assert(room.ballroomReleased);
 room.start();room.stage=2;room.fillBallroom();
 assert(!room.ballroomReleased);
 room.enterFloor(p,club.breaker);
 approach(4.1);assert(!room.ballroomReleased);
 approach(4);assert(room.ballroomReleased);
 assert(room.zombies.filter(z=>z.ballroom).every(z=>z.alert));
 // Test the actual sensor from both sides, not the route planner.
 const w=room.world,doors=w.neighborhood.club.powerDoors,door=doors[i];
 const cx=door.x+door.w/2,cy=door.y+door.h/2,dx=door.w===1?1:0,dy=1-dx;
 const sight=()=>w.canSee(cx-2*dx,cy-2*dy,cx+2*dx,cy+2*dy,2);
 const hit=()=>w.crossesWall(cx-2*dx,cy-2*dy,cx+2*dx,cy+2*dy,2);
 const moveTo=distance=>{
  p.x=cx+dx*distance;p.y=cy+dy*distance;
  for(let tick=0;tick<16;tick++)room.updateClubDoors([p]);
 };
 const slides=()=>room.frame(p).doorSlides;
 for(const side of [-1,1]){
  moveTo(side*5);
  const start=room.eventId;
  assert(!sight()&&hit()&&w.blocked(cx,cy,.27,2));
  assert.deepEqual(slides(),[0,0,0,0]);
  p.x=cx+dx*3*side;p.y=cy+dy*3*side;
  for(let tick=0;tick<8;tick++)room.updateClubDoors([p]);
  assert(slides()[i]>0&&slides()[i]<1&&sight()&&!hit());
  assert(w.solid(door.x,door.y,2));
  moveTo(3*side);
  assert.deepEqual(slides(),doors.map((_,j)=>Number(i===j)));
  assert(!w.solid(door.x,door.y,2));
  moveTo(side*5);
  assert.deepEqual(room.events.filter(e=>e.id>start).map(e=>e.type),['doorOpen','doorClose']);
 }
 moveTo(3);
 const guest=room.zombies.find(z=>z.ballroom);
 guest.x=cx;guest.y=cy;
 moveTo(5);assert.equal(slides()[i],1);
 guest.x=cx-2*dx;guest.y=cy-2*dy;
 moveTo(5);assert.equal(slides()[i],0);
 assert(!sight()&&hit());
}

// Shooting clears low cover. Walking, reaching and staircase access do not.
{
 const game=new Game(),p=game.join('Marksman','').p;
 game.lobbyAction(p,{type:'mission',courts:true});
 game.start();game.stage=2;
 const map=game.world;
 map.setRoadblocks(0);
 function shootAcross(x,y,tx,ty,weapon,clear){
  game.zombies=[];
  Object.assign(p,{x,y,aim:Math.atan2(ty-y,tx-x),weapon,cd:0,rl:0});
  p.guns[weapon]=3;
  const z=game.spawn(tx,ty);
  assert(z&&map.crossesWall(x,y,tx,ty,2));
  assert.equal(map.canSee(x,y,tx,ty,2),clear);
  const hp=z.hp;
  game.shoot(p);
  assert.equal(z.hp<hp,clear,weapon+' at '+tx+','+ty);
 }
 for(const weapon of ['pistol','rifle','shotgun','nailgun']){
  shootAcross(16.5,10.5,16.5,12.5,weapon,true); // barricade
  shootAcross(67.5,23.5,69.5,23.5,weapon,true); // fallen tree
  shootAcross(58.5,30.5,58.5,32.5,weapon,true); // picnic table
  shootAcross(14.5,8.5,17.5,8.5,weapon,false); // sedan
 }
 for(const {x,y,w,h,kind} of map.neighborhood.club.fixtures){
  if(['chair','roundTable','banquet'].includes(kind))
   assert.equal(map.sightRay(x+.5,y+.5,0,w-.5,2),w-.5);
 }
 const stairs=map.links.filter(l=>l.stairs);
 assert.equal(stairs.length,4);
 for(const stair of stairs){
  const {x,y}=stair;
  for(const side of [-1,1]){
   const from={x:x+side*3,y};
   shootAcross(from.x,y,x,y,'pistol',true);
   assert(!map.passage(from,2));
   const path=map.route(from,stair,2);
   assert(path.some(point=>point.y===y+2));
   assert.equal(map.passage(path.at(-1),2),stair);
   for(let j=-3;j<=1;j++)assert(map.solid(x+side*2,y+j,2));
  }
  for(let i=-2;i<=2;i++)assert(map.solid(x+i,y-3,2));
  for(let i=-1;i<=1;i++)assert(!map.blocked(x+i,y+1,.27,2));
  assert(map.canSee(x,y-4,x,y,2));
  assert.equal(map.passage({x,y:y+1},2),stair);
 }
 console.log('PASS: gunfire over low cover, solid vehicles and front access to every stairwell.');
}

// The ballroom is scripted. Minute arrivals must stay hidden and unalerted.
for(let size=1;size<=5;size++){
 const room=new Game(),squad=Array.from({length:size},(_,i)=>room.join('Resident '+i,'').p);
 room.lobbyAction(squad[0],{type:'mission',courts:true});
 room.start();
 const w=room.world,club=w.neighborhood.club;
 room.fillBallroom();
 const swarm=room.zombies.filter(z=>z.ballroom);
 assert.equal(swarm.length,30+4*(size-1));
 for(const z of swarm){
  assert(!w.blocked(z.x,z.y,.27,2));
  for(const other of swarm)if(other!==z)assert(Math.hypot(z.x-other.x,z.y-other.y)>=2);
 }
 assert(Math.max(...swarm.map(z=>z.y))-Math.min(...swarm.map(z=>z.y))>=10);
 assert(swarm.every(z=>!z.alert&&w.roofAt(z.x,z.y)===club.ballroom));
 const verify=added=>{
  assert.equal(added.length,size+1);
  for(const z of added){
   const r=w.roofAt(z.x,z.y);
   assert(r&&r!==club.ballroom&&r!==club.balcony&&!z.alert&&z.rise===null);
   assert(squad.some(p=>w.field(p.x,p.y,room.stage)[w.cell(z.x,z.y)]>=0));
   for(const p of squad){
    assert.notEqual(w.roofAt(p.x,p.y),r);
    assert(Math.hypot(z.x-p.x,z.y-p.y)>10);
    assert(!w.canSee(p.x,p.y,z.x,z.y,room.stage));
   }
  }
 };
 const before=room.nextZombie;
 room.elapsed=60-2*TICK;
 room.step(TICK);assert.equal(room.nextZombie,before);
 room.step(TICK);verify(room.zombies.filter(z=>z.id>before));
 room.step(TICK);assert.equal(room.nextZombie,before+size+1);
 room.stage=2;
 const stair=w.links.find(l=>l.stairs&&w.level(l.x)===2);
 for(const p of squad){p.x=stair.x;p.y=stair.y;}
 if(size>1){squad[1].x=club.breaker.x;squad[1].y=club.breaker.y;}
 room.elapsed=120-TICK;
 const previous=room.nextZombie;
 room.step(TICK);
 const added=room.zombies.filter(z=>z.id>previous);
 verify(added);
 assert(added.every(z=>z.uniform));
 const z=added[0];
 room.zombieStep(z,TICK,squad);assert(!z.alert);
 const near=[1,-1].map(dx=>({x:z.x+dx,y:z.y})).find(p=>!w.blocked(p.x,p.y,.27,2));
 if(near){room.zombieStep(z,TICK,[near]);assert(z.alert);}
}
console.log('PASS: ballroom scaling and concealed minute arrivals for squads of 1-5.');

{
 const g=new Game(),a=g.join('Scout','').p,b=g.join('Partner','').p;
 g.lobbyAction(a,{type:'mission',courts:true});g.start();g.zombies=[];
 assert.equal(g.frame(a).clubSeen,false);
 assert.equal(g.frame(b).battery,null);
 const battery=g.world.goals[0],entry=g.world.links[0];
 Object.assign(a,{x:battery.x,y:battery.y});g.step(TICK);
 assert.deepEqual(g.frame(b).battery,battery);
 assert.equal(g.frame(b).clubSeen,false);
 g.stage=2;
 Object.assign(b,{x:entry.x,y:entry.y});g.step(TICK);
 assert.equal(g.frame(a).clubSeen,true);
 assert.equal(g.frame(b).clubSeen,true);
 assert.equal(g.frame(a).battery,null);
 const {breaker,up}=g.world.neighborhood.club;
 Object.assign(b,{x:up.x,y:up.y});g.step(TICK);
 assert.equal(g.frame(a).balconySeen,false);
 assert.equal(g.frame(a).breakerSeen,false);
 Object.assign(b,{x:breaker.x,y:breaker.y});g.step(TICK);
 assert(g.frame(a).breakerSeen&&g.frame(b).breakerSeen);
 g.enterFloor(b,breaker);
 const {glass,balcony}=g.world.neighborhood.club;
 Object.assign(a,{x:up.tx,y:up.ty});g.step(TICK);
 assert(!g.frame(a).balconySeen&&!g.frame(b).balconySeen);
 Object.assign(a,{x:glass.x+glass.w/2-2*balcony.side,y:glass.y+glass.h/2-(balcony.side?0:2)});
 g.step(TICK);
 assert(g.frame(a).balconySeen&&g.frame(b).balconySeen);
 const deckId=g.world.rooms.indexOf(balcony);
 assert(deckId>=0&&!g.frame(b).exploredRooms.includes(deckId));
 const {jump}=g.world.neighborhood.club;
 Object.assign(a,{x:jump.x,y:jump.y});g.step(TICK);
 assert(g.frame(b).exploredRooms.includes(deckId));
 g.start();
 assert.equal(g.frame(a).breakerSeen,false);
 assert.equal(g.frame(b).clubSeen,false);
 assert.equal(g.frame(a).battery,null);
}
// Each floor rolls independently. Check every public plan with every
// engineering plan, including clearance around the moving stair railings.
{
 const routes=new Set(),stairs=new Set();
 const count=W.createWorld(true).neighborhood.club.wingLayouts;
 for(let firstFloor=0;firstFloor<count;firstFloor++)for(let basement=0;basement<count;basement++){
  const map=W.createWorld(true,undefined,{firstFloor,basement,layout:0,location:0,seed:82});
  const club=map.neighborhood.club,entry=map.links[1],atrium=map.links[2];
  const route=map.route(entry,atrium,2),visited=route.map(p=>map.roofAt(p.x,p.y)?.name);
  assert.equal(visited.at(-1),'GRAND ATRIUM');
  assert(!visited.includes('KITCHEN'));
  assert(map.route(atrium,entry,2).length);
  routes.add([...new Set(visited)].join('/'));
  stairs.add(map.cell(atrium.x,atrium.y));
  for(const start of [entry,club.up]){
   const reached=map.field(start.x,start.y,2),floor=map.level(start.x);
   for(const r of club.interiors[floor-1])assert(reached[map.cell(r.x+1,r.y+1)]>=0,r.name);
   for(const [x,y] of club.guards[floor-1])assert(reached[map.cell(x,y)]>=0);
   for(const item of map.pickups)if(map.level(item.x)===floor)assert(reached[map.cell(item.x,item.y)]>=0);
  }
  for(const {x,y,w,h} of club.doors){
   if(map.level(x)===2)continue;
   for(let lane=0;lane<Math.max(w,h);lane++)for(let step=-2;step<=2;step++){
    assert(!map.blocked(x+.5+(w===1?step:lane),y+.5+(h===1?step:lane),.27,2));
   }
  }
 }
 assert.equal(routes.size,count);
 assert.equal(stairs.size,count);
 console.log('PASS: '+count*count+' independent first-floor and basement plan pairs.');
}
// Every B1 room other than the stair landing can host a working cabinet.
{
 const base=W.createWorld(true).neighborhood.club;
 const rooms=base.breakerSites.map(()=>new Set());
 for(let basement=0;basement<base.wingLayouts;basement++){
  const names=new Set();
  for(let breaker=0;breaker<base.breakerSites.length;breaker++){
   const map=W.createWorld(true,undefined,{basement,location:breaker%5,layout:0,seed:129+breaker,breaker});
   const club=map.neighborhood.club,lever=club.breaker,stairs=club.up;
   const {x,y}=lever,room=map.roofAt(x,y);
   assert(room&&room!==map.roofAt(stairs.x,stairs.y));
   rooms[breaker].add(room.name);
   assert(!names.has(room.name));names.add(room.name);
   assert.equal(map.roofAt(x,y+2),room);
   assert(map.solid(x,y+2,2));
   assert(!map.blocked(x,y,.27,2)&&!map.blocked(x,y+1,.27,2));
   assert.equal(map.passage(lever,2),lever);
   assert(map.route(stairs,lever,2).length,room.name);
   assert(!map.pickups.some(p=>map.passage(p,2)===lever));
   for(const [i,j] of club.guards[2])assert(!map.blocked(i,j,.27,2));
   for(const f of club.fixtures)assert(!(x>=f.x&&x<f.x+f.w&&y+2>=f.y&&y+2<f.y+f.h));
   map.setClubPower(true);
   assert(!map.passage(lever,2));
   assert(map.route(lever,stairs,2).length);
  }
  assert.equal(names.size,base.interiors[2].length-1);
 }
 assert(rooms.every(set=>set.size===1));
 console.log('PASS: '+rooms.length*base.wingLayouts+' basement breaker placements and return routes.');
}
// Every powered exit must be reachable only through the ballroom and its own suite.
{
 const names=new Set(),plans=new Set();
 const layouts=W.createWorld(true).neighborhood.club.receptionLayouts;
 for(let reception=0;reception<layouts;reception++)for(let balcony=0;balcony<7;balcony++){
  const map=W.createWorld(true,undefined,{reception,balcony,seed:190+balcony,location:balcony%5,layout:0});
  const {club,dumpster}=map.neighborhood,{jump,exitRoom,glass}=club;
  names.add(exitRoom.name);
  plans.add(JSON.stringify(club.doors.filter(d=>map.level(d.x)===2&&d.y>=31&&d.y<=44)));
  assert.equal(jump.action,'Jump!');
  for(const [x,y] of club.guards[1])assert(!map.blocked(x,y,.27,2));
  for(const {x,y,w,h} of club.doors.filter(d=>map.level(d.x)===2&&d.y>=31&&d.y<=44)){
   for(let lane=0;lane<Math.max(w,h);lane++)for(let step=-2;step<=2;step++){
    assert(!map.blocked(x+.5+(w===1?step:lane),y+.5+(h===1?step:lane),.27,2));
   }
  }
  assert.equal(map.rooms[map.roomAt(jump.x,jump.y)],club.balcony);
  assert.equal(map.roofAt(jump.x,jump.y),club.balcony);
  assert.deepEqual([jump.tx,jump.ty],[dumpster.x,dumpster.y]);
  for(const stair of [map.links[3],map.links[4]]){
   assert(!map.route(stair,exitRoom,2).length);
   assert(!map.route(stair,jump,2).length);
  }
  map.setClubPower(true);
  for(const stair of [map.links[3],map.links[4]]){
   const path=map.route(stair,jump,2);
   const visited=new Set(path.map(q=>map.roofAt(q.x,q.y)));
   assert(visited.has(club.ballroom)&&visited.has(club.balcony));
   const rooms=new Set([...visited].map(r=>r?.name));
   assert(rooms.has('RECEPTION LOUNGE'));
   assert(rooms.has(reception<2?'BRIDAL SALON':reception<4?'COCKTAIL BAR':'PORTRAIT GALLERY'));
   const field=map.field(stair.x,stair.y,2,true);
   for(const r of club.guestRooms)assert(field[map.cell(r.x,r.y)]>=0);
   assert.deepEqual(club.guestRooms.filter(r=>visited.has(r)),[exitRoom]);
   assert.equal(map.passage(path.at(-1),2),jump);
  }
  const sensor=new Game();sensor.world=map;sensor.stage=2;
  const cx=glass.x+glass.w/2,cy=glass.y+glass.h/2,dx=club.balcony.side,dy=dx?0:1;
  const approach=(offset,ticks=16)=>{
   const p={x:cx+offset*dx,y:cy+offset*dy};
   for(let i=0;i<ticks;i++)sensor.updateClubDoors([p]);
  };
  const ray=[cx-2*dx,cy-2*dy,cx+2*dx,cy+2*dy,2];
  for(const side of [-1,1]){
   approach(side*5);
   assert(!map.canSee(...ray)&&map.crossesWall(...ray)&&map.blocked(cx,cy,.27,2));
   approach(side*3,8);
   assert(map.canSee(...ray)&&!map.crossesWall(...ray)&&map.solid(glass.x,glass.y,2));
   approach(side*3);
   assert.deepEqual(club.doorSlides,[0,0,0,1]);
   assert(!sensor.ballroomReleased);
  }
  assert.deepEqual(sensor.events.map(e=>e.type),['doorOpen','doorClose','doorOpen']);
  for(let lane=0;lane<3;lane++)for(let step=-2;step<=2;step++){
   const x=glass.x+.5+(glass.w===1?step:lane),y=glass.y+.5+(glass.h===1?step:lane);
   assert(!map.blocked(x,y,.27,2),exitRoom.name+' balcony door blocked');
  }
 }
 assert.equal(names.size,7);
 assert.equal(plans.size,layouts);
 console.log('PASS: '+(7*layouts)+' balcony routes through the powered ballroom.');
}
// Room history is shared, persists between floors and resets with a new run.
{
 const g=new Game(),a=g.join('Scout','').p,b=g.join('Partner','').p;
 g.lobbyAction(a,{type:'mission',courts:true});g.start();g.stage=2;
 const w=g.world,club=w.neighborhood.club;
 const explored=p=>g.frame(p).exploredRooms.map(i=>w.rooms[i].name);
 assert.deepEqual(explored(a),[]);
 g.enterFloor(a,w.links[0]);
 assert.deepEqual(explored(b),['GRAND FOYER']);
 g.enterFloor(b,w.links[0]);g.zombies=[];
 const door=club.doors.find(d=>w.level(d.x)===1&&d.y===26);
 Object.assign(b,{x:door.x+1.5,y:door.y+.6});g.step(TICK);
 assert.deepEqual(explored(a),['GRAND FOYER']);
 b.y=door.y+.4;g.step(TICK);
 assert.deepEqual(explored(a),['GRAND FOYER','GYM']);
 g.enterFloor(a,w.links[2]);g.enterFloor(a,w.links[4]);
 assert.deepEqual(explored(b),['GRAND FOYER','GYM','WEST GALLERY','DRY STORAGE']);
 assert.deepEqual(explored(a),explored(b));
 g.start();
 assert.deepEqual(explored(b),[]);
}
// Outdoor tiles are shared from spawn, stop at a closed gate and survive floor changes.
{
 const g=new Game(),a=g.join('Scout','').p,b=g.join('Partner','').p;
 g.lobbyAction(a,{type:'mission',courts:true});g.start();g.zombies=[];
 function mapped(p,x,y){
  const spans=g.frame(p).streetRuns;
  for(let i=0;i<spans.length;i+=3){
   if(Math.floor(y)===spans[i+1]&&x>=spans[i]&&x<spans[i]+spans[i+2])return true;
  }
  return false;
 }
 assert(mapped(a,b.x,b.y)&&mapped(b,a.x,a.y));
 const lot=g.world.roofAt(a.x,a.y);
 assert(mapped(b,lot.x+1,lot.y+1)&&mapped(b,lot.x+lot.w-2,lot.y+lot.h-2));
 const start=g.frame(a).streetRuns;
 assert.equal(start,g.frame(b).streetRuns);
 Object.assign(a,{x:43.5,y:28.5});g.step(TICK);
 assert(mapped(b,43,28)&&mapped(b,45,28));
 assert(!mapped(b,48,28));
 g.stage=2;g.step(TICK);
 assert(mapped(b,48,28)&&!mapped(b,56,28));
 const shared=g.frame(a).streetRuns;
 g.enterFloor(a,g.world.links[0]);
 assert.equal(g.frame(b).streetRuns,shared);
 g.enterFloor(a,g.world.neighborhood.club.jump);
 assert(mapped(b,a.x,a.y)&&mapped(b,48,28));
 g.start();
 assert(!mapped(a,48,28));
}
