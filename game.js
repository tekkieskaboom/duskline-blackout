'use strict';
const crypto=require('crypto'),W=require('./public/world');
const TICK=1/30,MAX=5;
const NAMES=['Mara','Ellis','Rook','Vera','Silas'];
const COLORS=['#ca774a','#91a9b2','#bda05c','#869b66','#af8091'];
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),round=n=>Math.round(n*100)/100;
const GUNS={pistol:{name:'Sidearm',damage:25,cap:18,cool:.19,range:10,reload:1.3},shotgun:{name:'Pump shotgun',damage:18,cap:5,cool:.85,range:6.6,reload:1.85},rifle:{name:'Carbine',damage:34,cap:30,cool:.11,range:14,reload:1.65},
 nailgun:{name:'Nail gun',damage:19,cap:36,cool:.32,range:8,reload:1.15,pierces:true}};

// Extra survivors bring another weapon, ammo reserve and area attack.
// Put most of the extra health on brutes. A sprint can still outrun a runner.
const tiers=Array.from({length:MAX},(_,n)=>({
 hp:[46+3*n,34+4*n,155+25*n],
 speed:[1.72,3.55,1.48].map(speed=>speed*(1+.04*n)),
 wave:4+2*n,interval:4-.22*n,rush:4+2*n
}));
// Fixed ambush positions against walls, beds or vehicles. Angles face the open aisle.
const sleepers=new Map([[14,32],[34,36],[46,26],[16,27],[4,12],[59,9],[100,25],[118,10],[150,25],[166,23]].map(([x,y])=>[x+','+y,Math.PI]));
const packs=[
 [[17,23],[36,33],[8,7],[20,13],[50,32],[9,19],[47,10]],
 [[39,21],[15,30],[6,24],[25,11],[37,7],[48,31],[49,6]],
 [[12,26],[8,11],[21,5],[35,23],[46,21],[32,13],[24,40]],
 [[18,21],[37,35],[5,29],[21,10],[38,4],[10,6],[31,38]]
];
const uniforms={patient:11,doctor:12,nurse:13,janitor:14};

const courtSleepers=new Map([
 ['23,19',Math.PI/2],['44,17',Math.PI],['51,24',0],['15,35',0],
 ['73,14',Math.PI],['91,25',Math.PI],['114,13',Math.PI],
 ['146,15',Math.PI],['140,34',0],['164,13',0]
]);
const courtPacks=[
 [ [16,11],[11,19],[8,34],[24,22],[31,9],[39,30],[58,14] ],
 [ [17,7],[6,22],[9,37],[30,19],[26,9],[43,33],[68,11] ],
 [ [18,15],[4,20],[6,32],[27,24],[34,8],[37,28],[54,27] ],
 [ [16,10],[11,21],[10,29],[23,20],[30,5],[42,31],[71,13] ]
];

class Game{
 constructor(){
  this.world=W;this.skipCutscenes=false;this.players=new Map();this.phase='lobby';this.host=null;this.counter=0;this.tick=0;this.resetWorld();
 }
 resetWorld(){
  this.scene=null;
  if(this.world.courts)this.world.setClubPower(false);this.alarmAt=null;this.ballroomReleased=false;
  if(this.world.courts)this.world.neighborhood.club.outageKnown=false;
  this.lastStreetCell=new Map();
  this.streetTiles=this.world.courts?new Uint8Array(this.world.levels[0].w*this.world.H):null;
  this.streetRuns=null;
  this.departing=false;this.balconySeen=false;this.breakerSeen=false;this.batterySeen=false;this.clubSeen=false;this.visitedFloors=new Set();this.exploredRooms=new Set();this.wipeAt=0;this.roomVisits=new Map();this.nextLine=1;this.lastSpeaker=null;
  this.tier=tiers[0];this.packReadyAt=0;this.axes=[];this.pending=[];this.elapsed=0;this.stage=0;this.hold=0;this.wave=0;this.waveIndex=0;this.nextZombie=0;
  this.zombies=[];this.loot=this.world.pickups.slice();this.events=[];this.eventId=0;this.kills=0;this.result='';
 }
 join(name,resume){
  if(typeof resume==='string'&&this.players.has(resume)){let p=this.players.get(resume);p.connected=true;p.last=Date.now();this.chooseHost();return{token:resume,p};}
  if(this.players.size>=MAX)throw Error('Squad is full (5 survivors).');
  if(this.phase!=='lobby')throw Error('A run is in progress. Rejoin using your previous session.');
  const token=crypto.randomBytes(20).toString('hex');let id=++this.counter;
  const role=this.world.cast.findIndex((_,i)=>![...this.players.values()].some(a=>a.role===i));
  const p={id,role,name:String(name||NAMES[(id-1)%5]).trim().slice(0,20)||'Survivor',color:COLORS[(id-1)%5],connected:true,last:Date.now(),ready:false,x:24+(id%3-1)*.8,y:19+(id%2)*.8};
  this.resetPlayer(p);this.players.set(token,p);if(!this.host)this.host=p.id;return{token,p};
 }
 resetPlayer(p){Object.assign(p,{landingUntil:0,stairs:null,boarded:false,hp:100,stamina:100,rest:0,winded:false,sprinting:false,down:false,dead:false,bleed:0,x:this.world.courts?6+(p.id%3)*.8:26+(p.id%3)*.85,y:this.world.courts?8+(p.id%2)*.9:31+(p.id%2)*.95,aim:0,guns:{pistol:18},weapon:'pistol',reserve:74,meds:this.world.courts&&p.role===0?2:1,special:0,rolling:0,rollCD:0,rollAngle:0,kills:0,cd:0,rl:0,interact:0,input:{x:0,y:0,a:0,fire:false},lastAttack:0});}
 disconnect(t){let p=this.players.get(t);if(p){p.stairs=null;p.connected=false;p.last=Date.now();p.input={x:0,y:0,a:p.aim,fire:false};this.chooseHost();}}
 remove(t){let p=this.players.get(t);if(!p)return;this.players.delete(t);this.chooseHost();}
 chooseHost(){if(![...this.players.values()].some(p=>p.id===this.host&&p.connected))this.host=[...this.players.values()].find(p=>p.connected)?.id||null;}
 prune(){for(const [t,p] of this.players)if(!p.connected&&Date.now()-p.last>180000)this.remove(t);}
 lobbyAction(p,msg){
  const t=msg.type;if(t==='input'){if(this.phase!=='playing')return;const x=Number(msg.x),y=Number(msg.y),a=Number(msg.a);p.input={at:Number.isFinite(msg.at)?msg.at:0,tick:this.tick,x:Number.isFinite(x)?clamp(x,-1,1):0,y:Number.isFinite(y)?clamp(y,-1,1):0,a:Number.isFinite(a)?clamp(a,-Math.PI,Math.PI):p.aim,sprint:msg.sprint===true,fire:msg.fire===true};return;}
  if(t==='choose'&&this.phase==='lobby'){
   if(!Number.isInteger(msg.role)||!this.world.cast[msg.role]||[...this.players.values()].some(a=>a!==p&&a.role===msg.role))throw Error('Survivor unavailable.');
   p.role=msg.role;p.ready=false;return;
  }
  if(t==='ready'&&this.phase==='lobby'){p.ready=!p.ready;return;}
  if(t==='mission'&&this.phase==='lobby'){
   if(p.id!==this.host)throw Error('Only the host can change missions.');
   if(typeof msg.courts!=='boolean'||msg.courts===this.world.courts)return;
   this.world=msg.courts?W.createWorld(true):W;
   this.resetWorld();
   for(const member of this.players.values())member.ready=false;
   return;
  }
  if(t==='cutscenes'&&this.phase==='lobby'){
   if(p.id!==this.host)throw Error('Only the host can change cutscenes.');
   this.skipCutscenes=msg.skip===true;return;
  }
  if(t==='skipScene'&&this.phase==='cutscene'){
   if(p.id!==this.host)throw Error('Only the host can skip the cutscene.');
   this.finishScene();return;
  }
  if(t==='start'&&this.phase==='lobby'){if(p.id!==this.host)throw Error('Only the room host can begin.');if(![...this.players.values()].filter(a=>a.connected).every(a=>a.id===this.host||a.ready))throw Error('All connected survivors must ready up.');
   if(this.skipCutscenes)this.start();
   else this.beginScene('opening');
   return;
  }
  if(t==='lobby'&&this.phase==='ended'){if(p.id!==this.host)throw Error('Only the room host can return to lobby.');this.phase='lobby';this.resetWorld();for(const a of this.players.values()){this.resetPlayer(a);a.ready=false;}return;}
  if(this.phase!=='playing'||p.down||p.dead)return;
  if(p.boarded){
   if(t==='interact'&&p.interact<=0){p.boarded=false;p.interact=.35;}
   return;
  }
  if(p.rolling>0||p.stairs||p.landingUntil>this.elapsed)return;
  if(t==='roll'){
   if(p.rollCD>0||p.stamina<this.world.roll.cost||p.winded||this.pending.some(e=>e.p===p&&e.role!==4))return;
   const {x,y,a}=p.input;
   p.rollAngle=x||y?Math.atan2(y,x):a;
   p.rolling=this.world.roll.time;p.rollCD=this.world.roll.cool;p.stamina-=this.world.roll.cost;p.rest=.95;
   p.sprinting=false;p.cd=Math.max(p.cd,this.world.roll.time);
   this.event('roll',p.x,p.y,'',{actor:p.id,a:p.rollAngle});return;
  }
  if(t==='special'&&!p.special)return this.special(p);
  if(t==='interact')return this.interact(p);
  if(t==='reload')return this.reload(p);
  if(t==='melee')return this.melee(p);
  if(t==='heal'){if(p.meds<=0||p.hp>=100)throw Error('No first aid needed or available.');p.meds--;p.hp=Math.min(100,p.hp+(!this.world.courts&&p.role===0?55:38));this.event('heal',p.x,p.y,'',{actor:p.id});return;}
  if(t==='weapon'){if(!GUNS[msg.weapon]||!Object.hasOwn(p.guns,msg.weapon))return;p.weapon=msg.weapon;p.rl=0;return;}

  if(t==='shove'&&!(p.shove>0)){
   p.shove=2.5;
   for(const z of this.zombies){
    const a=Math.atan2(z.y-p.y,z.x-p.x);
    if(z.hp<=0||dist(z,p)>1.8||Math.cos(a-p.aim)<.25||this.wall(p,z))continue;
    z.alert=true;
    if(this.world.courts&&p.role===3){
     z.rise=null;z.knockdown=1.5;z.stun=1.5;
    }else z.stun=Math.max(z.stun||0,z.type===2?.36:1.1);
    const force=z.type===2?.04:.13;
    for(let i=0;i<10;i++)this.world.move(z,Math.cos(a)*force,Math.sin(a)*force,.24,this.stage);
   }
   this.event('shove',p.x,p.y,'',{actor:p.id,a:p.aim});
  }
 }
 residentAbility(p){
  const {role,x,y}=p,a=p.input.a??p.aim,skill=this.world.cast[role];
  const targets=[],dx=Math.cos(a),dy=Math.sin(a);
  const point=o=>({x:round(o.x),y:round(o.y)});
  if(role===1){
   p.special=skill.cool;
   this.axes.push({owner:p.id,x,y,a,travel:0,windup:.2,landed:false});
   this.event('ability',x,y,'',{actor:p.id,role,a,targets});
   return;
  }
  if(role===0||role===2){
   for(const ally of this.fighters()){
    if(ally.boarded||dist(p,ally)>(role===0?5:6)||this.wall(p,ally))continue;
    if(role===0){
     if(ally.hp>=100)continue;
     ally.hp=Math.min(100,ally.hp+35);
    }else{
     if(ally.stamina>=100&&!ally.rollCD&&!ally.winded)continue;
     ally.stamina=100;ally.rollCD=0;ally.winded=false;ally.rest=0;
    }
    targets.push(point(ally));
   }
  }else if(role===4){
   let from=p;
   const struck=new Set();
   for(let i=0;i<4;i++){
    let next=null,range=i?3:5;
    for(const z of this.zombies){
     const d=dist(from,z);
     if(z.hp<=0||struck.has(z)||d>range||this.wall(from,z))continue;
     next=z;range=d;
    }
    if(!next)break;
    struck.add(next);targets.push(point(next));this.hit(p,next,90);from=next;
   }
  }else{
   for(const z of this.zombies){
    if(z.hp<=0)continue;
    const u=z.x-x,v=z.y-y,forward=u*dx+v*dy;
    const d=Math.hypot(u,v);
    if(d>7||forward<d*Math.cos(Math.PI/4)||!this.world.canSee(x,y,z.x,z.y,this.stage))continue;
    z.alert=true;z.rise=null;z.confused=2;z.turnIn=0;
    targets.push(point(z));
   }
  }
  if(!targets.length){
   this.event('notice',x,y,skill.skill+' — '+(role===0?'No injured survivors nearby.':role===2?'Squad already rested.':'No enemies in reach.'),{recipient:p.id});
   return;
  }
  p.special=skill.cool;
  this.event('ability',x,y,'',{actor:p.id,role,a,targets});
 }
 stepAxes(dt){
  for(const axe of this.axes){
   if(axe.landed)continue;
   let time=dt;
   if(axe.windup>0){
    const owner=[...this.players.values()].find(p=>p.id===axe.owner);
    if(owner){axe.x=owner.x;axe.y=owner.y;}
    time-=axe.windup;axe.windup=Math.max(0,-time);
    if(time<=0)continue;
   }
   const dx=Math.cos(axe.a),dy=Math.sin(axe.a);
   const step=Math.min(10-axe.travel,time*16);
   const wall=this.world.sightRay(axe.x,axe.y,axe.a,step+.08,this.stage);
   let reach=Math.max(0,wall-.08),target=null;
   // Sweep this tick's segment against enemy hit circles, keeping the first contact.
   for(const z of this.zombies){
    if(z.hp<=0)continue;
    const x=z.x-axe.x,y=z.y-axe.y,r=z.type===2?.61:.42;
    const along=x*dx+y*dy,across=x*dy-y*dx;
    if(along<0||Math.abs(across)>r)continue;
    const hit=Math.max(0,along-Math.sqrt(r*r-across*across));
    if(hit>reach||!this.world.canSee(axe.x,axe.y,z.x,z.y,this.stage))continue;
    reach=hit;target=z;
   }
   axe.x+=dx*reach;axe.y+=dy*reach;axe.travel+=reach;
   if(target||wall<step+.08||axe.travel>=10-1e-8){
    // A hit circle can overlap cover. Drop at the victim's feet in that
    // case, or back up along a missed throw to the last clear spot.
    if(this.world.solid(axe.x,axe.y,this.stage)){
     if(target){
      axe.x=target.x;axe.y=target.y;
     }else{
      while(axe.travel>0&&this.world.solid(axe.x,axe.y,this.stage)){
       const back=Math.min(.1,axe.travel);
       axe.x-=dx*back;axe.y-=dy*back;axe.travel-=back;
      }
     }
    }
    axe.landed=true;
    const owner=[...this.players.values()].find(p=>p.id===axe.owner);
    if(target)this.hit(owner,target,145);
    this.event('bash',axe.x,axe.y);
   }
  }
 }
 special(p){
  if(this.world.courts)return this.residentAbility(p);
  const role=p.role,skill=this.world.cast[role];
  let x=p.x,y=p.y;
  const a=p.input.a??p.aim;
  if(role===4){
   const reach=Math.max(0,this.world.ray(x,y,a,6,this.stage)-.1);
   x+=reach*Math.cos(a);y+=reach*Math.sin(a);
  }
  this.pending.push({p,role,x,y,a,at:this.elapsed+skill.impact/1000});
  p.cd=Math.max(p.cd,[.38,.35,.47,.6,.3][role]);
  p.special=skill.cool;
  this.event('special',p.x,p.y,'',{actor:p.id,role,a,tx:x,ty:y});
 }
 resolveSpecial({p,role,x,y,a}){
  // The axe follows Cal's feet. A released bomb stays on its original trajectory.
  if(role!==4){
   if(p.down||p.dead||!p.connected)return;
   x=p.x;y=p.y;
  }
  if(role===3){
   const {range,halfAngle,damage}=this.world.cast[role].blast;
   const dx=Math.cos(a),dy=Math.sin(a),limit=Math.cos(halfAngle);
   // One hit per target. Pellet trails show the spread without stacking damage.
   for(const z of this.zombies){
    const d=dist(p,z);
    if(z.hp<=0||d>range||(z.x-x)*dx+(z.y-y)*dy<d*limit||this.wall(p,z))continue;
    this.hit(p,z,damage);
   }
   const rays=Array.from({length:13},(_,i)=>{
    const angle=a+halfAngle*(i-6)/6;
    return {angle,reach:this.world.ray(x,y,angle,range,this.stage)};
   });
   this.noise({x,y});
   this.event('impact',x,y,'',{actor:p.id,role,a,rays});
   return;
  }
  const rays=(role===0?[-.48,-.24,0,.24,.48]:[]).map(off=>{
   const angle=a+off,reach=this.world.ray(x,y,angle,7,this.stage);
   return {angle,reach};
  });
  for(const ray of rays){
   const dx=Math.cos(ray.angle),dy=Math.sin(ray.angle);
   let first=null;
   for(const z of this.zombies){
    const u=z.x-x,v=z.y-y,d=u*dx+v*dy;
    if(z.hp<=0||d<0||d>ray.reach||Math.abs(u*dy-v*dx)>.36||this.wall(p,z))continue;
    first=z;ray.reach=d;
   }
   if(first)this.hit(p,first,58);
  }
  if(role===4)this.noise({x,y});
  this.event('impact',x,y,'',{actor:p.id,role,a,rays});
  if(rays.length)return;
  for(const z of this.zombies){
   if(z.hp<=0||dist({x,y},z)>3.2||this.wall({x,y},z))continue;
   if(role===1&&dist(p,z)<2.6&&Math.cos(Math.atan2(z.y-y,z.x-x)-a)>-.1)this.hit(p,z,150);
   if(role===2&&dist(p,z)<=2)this.hit(p,z,80);
   if(role===4&&dist({x,y},z)<3.2)this.hit(p,z,180);
  }
 }
 beginScene(scene){
  this.phase='cutscene';this.scene=scene;this.sceneTime=0;
 }
 finishScene(){
  if(this.departing||this.scene==='roof')this.phase='ended';
  else this.start();
 }
 start(){
  if(this.world.courts){
   const {layout,layouts,streets,storms,run,club}=this.world.neighborhood;
   const choose=list=>list[crypto.randomInt(list.length)];
   const wingPlan=previous=>choose(Array.from({length:club.wingLayouts},(_,i)=>i).filter(i=>i!==previous));
   const next={
    firstFloor:wingPlan(run?.firstFloor),basement:wingPlan(run?.basement),
    reception:choose(Array.from({length:club.receptionLayouts},(_,i)=>i).filter(i=>i!==run?.reception)),
    balcony:choose(club.guestRooms.map((_,i)=>i).filter(i=>i!==run?.balcony)),
    breaker:choose(club.breakerSites.map((_,i)=>i).filter(i=>i!==run?.breaker)),
    location:choose(streets.map((_,i)=>i).filter(i=>i!==run?.location)),
    layout:choose(Array.from({length:layouts},(_,i)=>i).filter(i=>layout==null||i%storms.length!==layout%storms.length)),
    seed:crypto.randomInt(1,0x100000000)
   };
   this.world=W.createWorld(true,undefined,next);
  }
  this.resetWorld();this.phase='playing';
  for(const p of this.players.values()){this.resetPlayer(p);p.shove=0;}
  if(this.world.courts){
   const {club}=this.world.neighborhood;
   this.loot=this.loot.filter(item=>!this.world.level(item.x));
   for(const options of club.supplies)this.loot.push(this.world.pickups[options[crypto.randomInt(options.length)]]);
   this.scatterSurvivors();
   for(const p of this.fighters())this.exploreStreet(p);
  }
  this.scaleTo(this.fighters().length);
  if(this.world.courts){
   const locations=[[15,8],[18,5],[17,34],[23,19],[29,9],[40,38],[44,17],[51,24],[55,28],[66,17],[72,10],[17,13],[16,18],[7,20],[11,18],[18,27],[15,35],[9,32],[7,29],[23,22],[27,17],[31,20],[27,34],[32,36],[24,10],[32,6],[36,9],[39,17],[42,23],[38,27],[41,35],[50,27],[53,32],[58,22],[61,17],[65,12],[70,8],[73,14],[65,31],[57,12],[60,30]];
   locations.push([6,49],[11,50],[17,46],[17,59],[5,61],[10,54],[23,50],[31,50],[33,55],[38,48],[40,59],[52,48],[54,56],[60,50],[65,55],[70,48],[79,54],[74,61]);
   for(const [x,y] of locations)this.placeResident(x+.5,y+.5,x>50&&x%5===0?2:x>14&&(y%3===0||y%5===0)?1:0);
   for(let i=0;i<this.fighters().length-1;i++){
    courtPacks[i].forEach(([x,y],j)=>this.spawn(x+.5,y+.5,j===5?2:(j+i)%3===0?1:0));
   }
   for(const [x,y] of [[6,69],[23,73],[18,77],[31,83],[39,86],[10,90],[5,98],[20,104],[16,113],[32,123],
    [53,70],[69,79],[57,87],[71,97],[78,113],[66,121],[72,125],[55,130]]){
    this.spawn(x+.5,y+.5,y%5===0?2:x%3===0?1:0,false,undefined,undefined,90);
   }
   const team=[...this.players.values()];
   this.zombies=this.zombies.filter(z=>team.every(p=>dist(z,p)>6&&this.world.roofAt(z.x,z.y)!==this.world.roofAt(p.x,p.y)));
   this.event('notice',7,8,'Search buildings and garages for a working car battery.');
   return;
  }
  const locations=[[24,42],[29,42],[14,32],[34,36],[46,26],[16,27],[4,12],[6,23],[7,16],[17,10],[22,12],[30,10],[35,6],[39,11],[48,8],[49,23],[48,34],[37,19],[12,22],[8,27],[4,6],[10,10],[27,4],[31,18],[17,36],[39,29]];
  locations.forEach(([x,y],i)=>this.placeResident(x+.5,y+.5,i===13?2:i>6&&i%4===0?1:0));
  // The lobby barricade has failed. The first attackers already know where we are.
  for(const z of this.zombies)if(z.y>41)z.alert=true;
  for(let i=0;i<this.fighters().length-1;i++){
   packs[i].forEach(([x,y],j)=>this.spawn(x+.5,y+.5,j===5?2:(j+i)%3===0?1:0));
  }
  this.event('notice',26,31,'Lobby breached! Grab the access card and take the stairs.');
 }
 scatterSurvivors(){
  const w=this.world,site=w.neighborhood,access=w.field(6,8,0);
  const choose=list=>list[crypto.randomInt(list.length)];
  const pickable=({x,y})=>access[w.cell(x,y)]>=0;
  const starts=[];
  // Spread the team between buildings on the town side of the locked gate.
  for(const lot of site.lots){
   if(lot.x>=45||lot.garage)continue;
   const tiles=[];
   for(let x=lot.x+1.5;x<lot.x+lot.w-1;x++)for(let y=lot.y+1.5;y<lot.y+lot.h-1;y++){
    const point={x,y};
    if(pickable(point)&&Math.abs(y-lot.dy)>1.5&&this.loot.every(o=>dist(o,point)>1.8))tiles.push(point);
   }
   if(tiles.length)starts.push({lot,point:choose(tiles)});
  }
  const battery=choose(site.batteries.filter(pickable));
  Object.assign(w.goals[0],battery);
  const eligible=starts.filter(s=>s.lot!==w.roofAt(battery.x,battery.y)&&dist(battery,s.point)>=12);
  const assigned=[];
  for(const p of this.players.values()){
   const options=eligible.filter(s=>assigned.every(t=>dist(s.point,t.point)>=14));
   const spawn=choose(options.length?options:eligible.filter(s=>!assigned.includes(s)));
   Object.assign(p,spawn.point);
   assigned.push(spawn);
  }
 }
 fighters(){
  return [...this.players.values()].filter(p=>p.connected&&!p.down&&!p.dead);
 }
 scaleTo(count){
  const next=tiers[Math.max(0,count-1)];
  if(next===this.tier)return;
  // Keep each zombie's remaining health fraction when a teammate leaves or revives.
  for(const z of this.zombies){
   if(z.hp>0)z.hp=z.hp/this.tier.hp[z.type]*next.hp[z.type];
  }
  this.tier=next;
 }
 reinforce(){
  const squad=this.fighters();
  this.scaleTo(squad.length);
  if(this.stage===2){
   // The alarm draws a wave into both upper wings, even for a solo run.
   const packs=[
    [[144,6],[146,14],[153,18],[151,25],[143,28],[149,21],[146,32],[155,30],[159,10],[157,13],[148,5]],
    [[193,37],[173,38],[168,21],[182,23],[202,12],[209,20],[186,34],[176,32],[199,25],[169,18]]
   ];
   for(const pack of packs){
    let left=4+squad.length;
    for(const [u,v] of pack){
     const x=u+.5,y=v+.5;
     if([...this.players.values()].some(p=>p.connected&&!p.dead&&(dist(p,{x,y})<6||!this.wall(p,{x,y}))))continue;
     if(this.world.blocked(x,y,.27,this.stage)||this.zombies.some(z=>dist(z,{x,y})<.8))continue;
     this.spawn(x,y,left%4===0?1:0,true);
     if(!--left)break;
    }
   }
  }
  if(squad.length<2)return;
  // Approach from the halls beyond the card room.
  if(this.stage!==1)return;
  const doors=[[18,19],[30,28],[38,22],[26,39]];
  for(let i=0;i<4*(squad.length-1);i++){
   const [u,v]=doors[i%4],x=u+.5-Math.floor(i/8),y=v+.5+Math.floor(i/4)%2;
   if(squad.some(p=>Math.hypot(x-p.x,y-p.y)<6||!this.wall(p,{x,y})))continue;
   if(this.zombies.some(z=>Math.hypot(x-z.x,y-z.y)<.6))continue;
   this.spawn(x,y,i%6===5?2:i%3===0?1:0,true);
  }
 }
 placeResident(x,y,type,uniform){
  this.spawn(x,y,type,false,(this.world.courts?courtSleepers:sleepers).get(Math.floor(x)+','+Math.floor(y)),uniform);
 }
 spawn(x,y,type=0,alert=false,seatAngle,uniform,limit=70){
  if(this.world.blocked(x,y,.27,this.stage)||(this.zombies.length>=limit&&this.zombies.filter(z=>this.world.level(z.x)===this.world.level(x)).length>=limit))return;
  const role=this.world.rooms[this.world.roomAt(x,y)]?.role;
  const sprite=this.world.courts?undefined:type===2?7:type===1?6:uniforms[role]??[5,8,9,10][this.nextZombie%4];
  const z={sprite,id:++this.nextZombie,x,y,hp:this.tier.hp[type],type,uniform,aim:seatAngle??Math.PI,rise:seatAngle==null?null:-1,cd:.45,alert,stun:0};
  this.zombies.push(z);return z;
 }
 wall(a,b){return this.world.crossesWall(a.x,a.y,b.x,b.y,this.stage);}
 event(type,x,y,text='',other={}){this.events.push({id:++this.eventId,time:round(this.elapsed),type,x:round(x),y:round(y),text,...other});if(this.events.length>48)this.events.shift();}

 reinforceCourts(alive,all){
  if(!alive.length)return;
  const w=this.world,{lots,club}=w.neighborhood;
  const players=all.filter(p=>p.connected&&!p.dead);
  const occupied=new Set(players.map(p=>w.roofAt(p.x,p.y)));
  const routes=alive.map(p=>w.field(p.x,p.y,this.stage));
  const floors=new Set(alive.map(p=>w.level(p.x)));
  // Leave room for arrivals in the expanded southern districts.
  const limit=floor=>floor?82:102;
  const groups=[];
  for(const r of [...lots,...club.interiors.flat()]){
   const floor=w.level(r.x);
   if(!floors.has(floor)||occupied.has(r)||r===club.ballroom||r===club.balcony)continue;
   if(this.zombies.filter(z=>w.level(z.x)===floor).length>=limit(floor))continue;
   const spots=[];
   for(let j=1;j<r.h-1;j++)for(let i=1;i<r.w-1;i++){
    const x=r.x+i+.5,y=r.y+j+.5;
    if(w.blocked(x,y,.27,this.stage)||w.roofAt(x,y)!==r)continue;
    if(!routes.some(field=>field[w.cell(x,y)]>=0))continue;
    spots.push({x,y});
   }
   if(spots.length)groups.splice(crypto.randomInt(groups.length+1),0,{floor,spots});
  }
  // Try one arrival per room before reusing any of the safe rooms.
  let remaining=alive.length+1;
  while(groups.length&&remaining){
   const {floor,spots}=groups.shift();
   while(spots.length){
    const [point]=spots.splice(crypto.randomInt(spots.length),1);
    const {x,y}=point;
    if(players.some(p=>w.level(p.x)===floor&&(dist(p,point)<=10||w.canSee(p.x,p.y,x,y,this.stage))))continue;
    if(w.links.some(link=>dist(link,point)<3)||this.zombies.some(z=>dist(z,point)<1.5))continue;
    const uniforms=club.guards[floor-1];
    const uniform=floor?uniforms[crypto.randomInt(uniforms.length)][2]:undefined;
    if(!this.spawn(x,y,crypto.randomInt(4)===0?1:0,false,undefined,uniform,limit(floor)))break;
    remaining--;
    if(spots.length)groups.push({floor,spots});
    break;
   }
  }
 }
 fillBallroom(){
  const {ballroom}=this.world.neighborhood.club;
  const count=30+4*(this.fighters().length-1);
  const guests=['tuxedo','rubyGown','ivoryTux','sapphireGown','waiter','tuxedo','sapphireGown','ivoryTux','rubyGown','chef','rubyGown'];
  // Sample open floor around the banquet tables, leaving room at each
  // entrance. Place each guest as far as possible from the previous guests.
  const candidates=[];
  for(let y=1.5;y<ballroom.h-1;y++)for(let x=1.5;x<ballroom.w-1;x++){
   const spot={x:ballroom.x+x,y:ballroom.y+y};
   if(this.world.blocked(spot.x,spot.y,.56,2))continue;
   if(this.world.neighborhood.club.ballroomDoors.some(d=>Math.hypot(spot.x-d.x-d.w/2,spot.y-d.y-d.h/2)<3))continue;
   candidates.push(spot);
  }
  let next={x:ballroom.x+ballroom.w-3.5,y:ballroom.y+8.5};
  for(let i=0;i<count;i++){
   const z=this.spawn(next.x,next.y,i%6===0?1:0,false,undefined,guests[i%guests.length]);
   if(z){
    z.ballroom=i+1;
    z.aim=(i*2.4)%(2*Math.PI);
   }
   let best=0,pick;
   for(const spot of candidates){
    spot.space=Math.min(spot.space??Infinity,dist(spot,next));
    if(spot.space>best){best=spot.space;pick=spot;}
   }
   next=pick;
  }
 }
 exploreStreet(p){
  const w=this.world,cell=w.cell(p.x,p.y);
  // Moving to a new tile or opening the gate can expose new sight lines.
  const key=cell*2+Number(this.stage>=2);
  if(this.lastStreetCell.get(p)===key)return;
  this.lastStreetCell.set(p,key);
  const radius=9,cx=Math.floor(p.x),cy=Math.floor(p.y),lot=w.roofAt(p.x,p.y);
  const width=w.levels[0].w;
  const reveal=(x,y)=>{
   const id=y*width+x;
   if(!this.streetTiles[id]){
    this.streetTiles[id]=1;
    this.streetRuns=null;
   }
  };
  if(lot)for(let y=lot.y;y<lot.y+lot.h;y++)for(let x=lot.x;x<lot.x+lot.w;x++)reveal(x,y);
  for(let y=Math.max(0,cy-radius);y<=Math.min(w.H-1,cy+radius);y++){
   for(let x=Math.max(0,cx-radius);x<=Math.min(width-1,cx+radius);x++){
    if(this.streetTiles[y*width+x])continue;
    const dx=x+.5-p.x,dy=y+.5-p.y,d=Math.hypot(dx,dy);
    if(d>radius)continue;
    // Include the near face of a wall or vehicle, never tiles behind it.
    const reach=w.sightRay(p.x,p.y,Math.atan2(dy,dx),d,this.stage);
    if(reach>=d||w.cell(p.x+dx*(reach+.001)/d,p.y+dy*(reach+.001)/d)===w.cell(x,y))reveal(x,y);
   }
  }
 }
 streetSnapshot(){
  if(!this.world.courts)return;
  if(this.streetRuns)return this.streetRuns;
  // Compact horizontal spans, shared by every peer until exploration changes.
  const spans=[],width=this.world.levels[0].w;
  for(let y=0;y<this.world.H;y++){
   for(let x=0;x<width;){
    if(!this.streetTiles[y*width+x]){x++;continue;}
    const start=x;
    while(x<width&&this.streetTiles[y*width+x])x++;
    spans.push(start,y,x-start);
   }
  }
  return this.streetRuns=spans;
 }
 exploreRoom(p){
  if(!this.world.courts)return;
  if(!this.world.level(p.x))return this.exploreStreet(p);
  const room=this.world.roofAt(p.x,p.y);
  if(room)this.exploredRooms.add(this.world.rooms.indexOf(room));
 }
 enterFloor(p,link){
  if(this.pending.some(e=>e.p===p))return;
  if(link===this.world.neighborhood?.club.forward[0]){
   this.clubSeen=true;
   this.event('clubEntry',link.tx,link.ty);
  }
  if(link.breaker){
   this.world.setClubPower(true);
   this.alarmAt=this.elapsed;
   this.updateClubDoors(this.fighters());
   this.event('clubBreaker',link.x,link.y);
   this.event('notice',p.x,p.y,'Power restored. Approach the automatic ballroom doors. Search the 2F guest rooms for a balcony.');
   return;
  }
  p.x=link.tx;p.y=link.ty;p.interact=.6;
  if(this.world.courts&&link.stairs){
   p.aim=p.input.a=Math.PI/2;
   // Both the Atrium and B1 stairs climb to the second floor.
   this.event(this.world.level(link.tx)===2?'stairsUp':'stairsDown',p.x,p.y,'',{actor:p.id});
  }
  if(link.jump){
   this.balconySeen=true;
   p.landingUntil=this.elapsed+.62;
   this.event('balconyJump',p.x,p.y,'',{actor:p.id});
  }
  const n=this.world.level(p.x);
  this.exploreRoom(p);
  if(!n||(!this.world.courts&&n===3)||this.visitedFloors.has(n))return;
  this.visitedFloors.add(n);
  if(this.world.courts){
   if(n===2)this.fillBallroom();
   const guards=this.world.neighborhood.club.guards[n-1];
   guards.slice(0,Math.min(6,2+this.fighters().length)).concat(guards.slice(6)).forEach(([x,y,uniform],i)=>this.placeResident(x,y,i%3===1?1:0,uniform));
   return;
  }
  const ambush=n===1?
   [[92,7],[100,25],[83,17],[70,23],[82,26],[66,7],[86,36],[59,9],[73,38],[102,34],[62,19],[70,27],[89,19],[81,11],[89,27],[84,34],[99,18]]:
   [[115,22],[118,10],[126,23],[119,7],[133,15],[135,20],[137,9],[130,28],[115,13],[121,5],[128,8],[116,27],[123,22],[127,11],[138,25],[112,19],[131,20],[128,4]];
  const count=ambush.length-8+2*(this.fighters().length-1);
  ambush.slice(0,count).forEach(([x,y],i)=>this.placeResident(x+.5,y+.5,i===6||i===13?2:i%3===1?1:0));
 }
 checkVan(){
  if(!this.world.courts||this.stage!==3)return false;
  const team=[...this.players.values()].filter(a=>a.connected&&!a.dead);
  if(!team.length||team.some(a=>!a.boarded))return false;
  this.departing=true;this.sceneTime=0;
  this.phase=this.skipCutscenes?'ended':'cutscene';
  this.result='Evacuation complete. Everyone is aboard. The van pulls away.';
  return true;
 }
 courtsAction(p){
  const goal=this.world.goals[this.stage];
  const cue=['repair','gateOpen','batteryInstall','repair'][this.stage];
  this.event(cue,goal.x,goal.y);
  if(this.stage===3){
   p.boarded=true;p.sprinting=false;p.x=goal.x;p.y=goal.y;
   if(!this.checkVan())this.event('notice',p.x,p.y,p.name+' boarded. Waiting for the squad.');
   return;
  }
  this.stage++;
  if(this.stage===2){
   for(let i=0;i<this.tier.rush;i++)this.spawn(48.5+i%2,25.5+Math.floor(i/2),1,true);
  }
  this.event('notice',p.x,p.y,['','Battery secured. Release the town gate.','Road blocked. Search east of the gate for the Country Club.','Engine running. Everyone must board the van.'][this.stage]);
 }
 nearbyPack(p){
  if(!this.world.courts||p.role===4||!p.connected||p.down||p.dead||p.boarded)return false;
  return this.fighters().some(a=>a.role===4&&!a.boarded&&dist(p,a)<1.8&&!this.wall(p,a));
 }
 packWait(){return Math.max(0,Math.ceil(this.packReadyAt-this.elapsed-1e-8));}
 interact(p){
  if(p.interact>0)return;p.interact=.28;
  const near=o=>dist(p,o)<1.8&&!this.wall(p,o);
  const friend=[...this.players.values()].find(a=>a.connected&&a.down&&near(a));
  if(friend){friend.down=false;friend.bleed=0;friend.hp=45;this.event('notice',p.x,p.y,friend.name+' revived');return;}
  const link=this.world.passage(p,this.stage);
  if(link){
   if(this.world.courts)return this.enterFloor(p,link);
   if(!p.stairs&&!this.pending.some(e=>e.p===p)){
    p.stairs={link,time:0};p.sprinting=false;
   }
   return;
  }
  const goal=this.world.goals[this.stage];
  if(near(goal)&&!this.world.covered(p,goal)&&(this.world.courts||this.stage!==3)){
   if(this.world.courts)return this.courtsAction(p);
   if(this.stage===2&&[...this.players.values()].some(a=>a.connected&&!a.dead&&this.world.level(a.x)!==3)){
    this.event('notice',p.x,p.y,'Get everyone to 4F before starting the override.');return;
   }
   if(this.stage===4){
    if([...this.players.values()].some(a=>a.connected&&!a.dead&&!this.world.safe(a))){
     this.event('notice',p.x,p.y,'Gather everyone inside Roof Access, west of decontamination.');return;
    }
    this.result='Roof reached. No sign of rescue.';
    if(this.skipCutscenes)this.phase='ended';
    else this.beginScene('roof');
    return;
   }
   this.stage++;
   if(this.stage<=2)this.reinforce();
   if(this.stage===3){this.hold=22;this.wave=0;this.waveIndex=0;}
   this.event('notice',p.x,p.y,['','Card acquired. Take the service stairs up to 2F.','East fire door open. Push through to the stairs to 4F.','Roof override started. Hold for 22 seconds!'][this.stage]);
   this.event('repair',p.x,p.y);return;
  }
  if(this.world.courts&&p.role===1){
   const index=this.axes.findIndex(o=>o.landed&&o.owner===p.id&&near(o)&&!this.world.covered(p,o));
   if(index>=0){
    this.axes.splice(index,1);p.special*=.5;
    this.event('loot',p.x,p.y,'Axe recovered · '+Math.ceil(p.special)+'s remaining');
    return;
   }
  }
  const item=this.world.nearestPickup(p,this.loot,this.stage);
  if(!item){
   if(this.nearbyPack(p)&&!this.packWait()){
    const {rounds,cooldown}=this.world.pack;
    this.packReadyAt=this.elapsed+cooldown;
    p.reserve+=rounds;
    this.event('loot',p.x,p.y,'+'+rounds+' ammo from Priya’s backpack',{recipient:p.id});
   }
   return;
  }
  if(item.type==='med')p.meds++;
  else if(item.type==='ammo')p.reserve+=!this.world.courts&&p.role===4?72:48;
  else{p.guns[item.type]=GUNS[item.type].cap;p.weapon=item.type;p.rl=0;}
  this.loot.splice(this.loot.indexOf(item),1);
  this.event('loot',p.x,p.y,({ammo:!this.world.courts&&p.role===4?'+72 ammo':'+48 ammo',med:'+1 first aid',rifle:'Carbine equipped',shotgun:'Shotgun equipped',nailgun:'Nail gun equipped · 4'})[item.type]);
 }
 reload(p){const g=GUNS[p.weapon];if(p.rl<=0&&p.reserve>0&&p.guns[p.weapon]<g.cap){p.rl=g.reload*(!this.world.courts&&p.role===3?.65:1);this.event('reload',p.x,p.y);}}
 noise(p){
  for(const z of this.zombies){
   if((z.ballroom&&!this.ballroomReleased)||z.alert||this.world.level(p.x)!==this.world.level(z.x)||dist(z,p)>=13)continue;
   if(z.rise===-1&&this.world.field(p.x,p.y,this.stage)[this.world.cell(z.x,z.y)]<0)continue;
   z.alert=true;
  }
 }
 shoot(p){
  const g=GUNS[p.weapon];
  if(p.cd>0||p.rl>0||p.guns[p.weapon]<=0){if(p.guns[p.weapon]<=0)this.reload(p);return;}p.guns[p.weapon]--;p.cd=g.cool;
  this.noise(p);

  const rays=p.weapon==='shotgun'?[-.18,-.09,0,.09,.18]:[0];
  for(const off of rays){
   const a=p.aim+off,dx=Math.cos(a),dy=Math.sin(a);
   let target=null,best=this.world.sightRay(p.x,p.y,a,g.range,this.stage);
   for(const z of this.zombies){
    if(z.hp<=0)continue;
    const vx=z.x-p.x,vy=z.y-p.y,t=vx*dx+vy*dy,perp=Math.abs(vx*dy-vy*dx);
    if(t<=.08||t>=best||perp>=(z.type===2?.56:.34)||!this.world.canSee(p.x,p.y,z.x,z.y,this.stage))continue;
    // A nail keeps the full ray to the first obstacle. Other rounds stop at the nearest enemy.
    if(g.pierces)this.hit(p,z,g.damage);
    else{best=t;target=z;}
   }
   if(target)this.hit(p,target,g.damage);
   if(off===0)this.event('shot',p.x,p.y,'',{a:round(a),range:round(best),actor:p.id,gun:p.weapon});
  }
 }
 melee(p){if(p.cd>0)return;p.cd=.65;let best=this.zombies.filter(z=>z.hp>0&&!this.wall(p,z)&&dist(p,z)<1.5&&Math.cos(Math.atan2(z.y-p.y,z.x-p.x)-p.aim)>.15).sort((a,b)=>dist(a,p)-dist(b,p))[0];this.event('melee',p.x,p.y,'',{actor:p.id,a:round(p.aim)});if(best)this.hit(p,best,this.world.courts&&p.role===1?55:34);}
 hit(p,z,dmg){z.alert=true;z.hp-=dmg;if(z.hp<=0){if(p)p.kills++;this.kills++;this.event('kill',z.x,z.y,'',{enemy:z.id,kind:z.type,sprite:z.sprite,uniform:z.uniform,a:z.aim,seated:z.rise!=null&&z.rise<.55});}else this.event('hit',z.x,z.y,'',{enemy:z.id});}
 hurt(p,dmg,enemy){
  if(p.boarded||p.down||p.dead||p.rolling>.09||!(dmg>0))return;
  const lost=Math.min(p.hp,Math.round(dmg*(!this.world.courts&&p.role===1?.75:1)));
  if(!lost)return;
  p.hp-=lost;
  this.event('bite',p.x,p.y,'',{enemy,actor:p.id,role:p.role,lost});
  if(!p.hp){
   p.stairs=null;p.rolling=0;p.sprinting=false;p.down=true;p.rl=0;p.bleed=40;p.input.fire=false;
   this.event('notice',p.x,p.y,p.name+' is down!');
  }
 }
 // Only the ballroom sensors release the waiting guests.
 updateClubDoors(alive,dt=TICK){
  const w=this.world,club=w.neighborhood.club;
  if(!club.powered)return;
  club.powerDoors.forEach((d,i)=>{
   const near=alive.some(p=>{
    if(w.level(p.x)!==2)return false;
    const x=clamp(p.x,d.x+.5,d.x+d.w-.5),y=clamp(p.y,d.y+.5,d.y+d.h-.5);
    if(Math.hypot(p.x-x,p.y-y)>4)return false;
    // Test the approach up to the near face, not through the closed glass.
    const sx=d.w===1?Math.sign(p.x-x):0,sy=d.h===1?Math.sign(p.y-y):0;
    return w.canSee(p.x,p.y,x+sx*.51,y+sy*.51,this.stage);
   });
   if(near&&d!==club.glass&&!this.ballroomReleased){
    this.ballroomReleased=true;
    for(const z of this.zombies)if(z.ballroom)z.alert=true;
   }
   const slide=club.doorSlides[i];
   if(!near&&!slide)return;
   const crossing=o=>o.x>d.x-.28&&o.x<d.x+d.w+.28&&o.y>d.y-.28&&o.y<d.y+d.h+.28;
   if(!near&&(this.zombies.some(z=>z.hp>0&&crossing(z))||
      [...this.players.values()].some(p=>p.connected&&!p.dead&&crossing(p))))return;
   const next=clamp(slide+dt*(near?2:-2),0,1);
   if(next===slide) return;
   const motion=near?'doorOpen':'doorClose';
   if(d.motion!==motion)this.event(motion,d.x+d.w/2,d.y+d.h/2);
   d.motion=motion;
   w.setDoorSlide(i,next);
  });
 }
 zombieStep(z,dt,alive){
  if(z.ballroom&&!this.ballroomReleased)return;
  z.cd-=dt;
  const knocked=z.knockdown>1e-8;
  z.stun=Math.max(0,z.stun-dt);
  if(z.knockdown)z.knockdown=Math.max(0,z.knockdown-dt);
  if(z.confused>1e-8){
   z.confused=Math.max(0,z.confused-dt);
   if(knocked||z.stun>0)return;
   if(z.turnIn<=0){
    z.aim=Math.random()*Math.PI*2;z.turnIn=.25+Math.random()*.35;
   }
   z.turnIn-=dt;
   const x=z.x,y=z.y,speed=this.tier.speed[z.type]*.75;
   this.world.move(z,Math.cos(z.aim)*speed*dt,Math.sin(z.aim)*speed*dt,.24,this.stage);
   if(x===z.x&&y===z.y)z.turnIn=0;
   return;
  }
  if(knocked||z.stun>0)return;
  if(z.rise!=null){
   if(z.rise<0){
    if(!z.alert&&!alive.some(p=>!p.down&&this.world.level(p.x)===this.world.level(z.x)&&dist(z,p)<(p.sprinting?5:2.65)&&!this.wall(z,p)))return;
    z.alert=true;z.rise=0;
   }
   z.rise+=dt/(z.type===1?.82:1.22);
   if(z.rise<1)return;
   z.rise=null;z.cd=.24;
  }
  let target=null,best=Infinity;
  for(const p of alive){
   if(this.world.level(p.x)!==this.world.level(z.x))continue;
   const d=dist(p,z);
   if(!z.alert&&(d>10||this.wall(z,p)))continue;
   const cost=this.world.field(p.x,p.y,this.stage)[this.world.cell(z.x,z.y)];
   if(cost>=0&&cost+d*.1<best){best=cost+d*.1;target=p;}
  }
  if(!target)return;
  z.alert=true;
  if(dist(z,target)<.82&&!this.wall(z,target)){
   if(z.cd<=0){this.hurt(target,[14,10,28][z.type],z.id);z.cd=.83;}return;
  }
  const dest=this.wall(z,target)?this.world.route(z,target,this.stage,1)[0]||target:target;
  z.aim=Math.atan2(dest.y-z.y,dest.x-z.x);
  const speed=this.tier.speed[z.type];
  let dx=Math.cos(z.aim),dy=Math.sin(z.aim);
  for(const o of this.zombies){
   if(o===z||this.world.level(o.x)!==this.world.level(z.x))continue;
   const a=z.x-o.x,b=z.y-o.y,d=a*a+b*b;
   if(d<.43&&d>.001){dx+=a*.33/d;dy+=b*.33/d;}
  }
  const len=Math.max(1,Math.hypot(dx,dy));
  this.world.move(z,dx*speed*dt/len,dy*speed*dt/len,.24,this.stage);
 }
 dialogueStep(alive){
  // Let the squad enter together before choosing. Every client gets the same speaker.
  const rooms=new Map();
  for(const p of alive){
   const area=this.world.roomAt(p.x,p.y);
   if(!this.world.dialogue[area]||this.roomVisits.get(area)===Infinity)continue;
   if(!rooms.has(area))rooms.set(area,[]);
   rooms.get(area).push(p);
   if(!this.roomVisits.has(area))this.roomVisits.set(area,this.elapsed+.65);
  }
  if(this.elapsed<this.nextLine)return;
  for(const [area,party] of rooms){
   if(this.elapsed<this.roomVisits.get(area))continue;
   this.roomVisits.set(area,Infinity);
   // Never ask for an item or a switch the squad has already used.
   const task=this.world.goals.findIndex(o=>this.world.roomAt(o.x,o.y)===area);
   if(task>=0&&this.stage>task)continue;
   const options=party.length>1?party.filter(p=>p.id!==this.lastSpeaker):party;
   const p=options[Math.floor(Math.random()*options.length)];
   this.event('talk',p.x,p.y,this.world.dialogue[area][p.role],{actor:p.id,area});
   this.lastSpeaker=p.id;this.nextLine=this.elapsed+4.6;
   break;
  }
 }
 step(dt){
  if(this.phase==='cutscene'){
   this.sceneTime+=dt;
   if(this.sceneTime+1e-8>=(this.scene==='roof'?this.world.endingDuration:this.departing?this.world.outroDuration:this.world.introDuration))this.finishScene();
   return;
  }
  if(this.phase!=='playing')return;
  this.tick++;
  const all=[...this.players.values()];
  if(!all.some(p=>p.connected))return;
  const minute=Math.floor((this.elapsed+1e-8)/60);
  this.elapsed+=dt;
  if(this.checkVan())return;
  const alive=all.filter(p=>p.connected&&!p.down&&!p.dead&&!p.boarded);
  const club=this.world.neighborhood?.club;
  if(club&&!this.clubSeen){
   const entry=club.forward[0];
   this.clubSeen=alive.some(p=>this.world.level(p.x)===0&&dist(p,entry)<=10&&
    this.world.inPlayerSight(p,p.input.a,entry.x,entry.y,this.stage));
   if(this.clubSeen)this.event("notice",entry.x,entry.y,"Country Club marked on the squad map.");
  }
  if(club&&this.stage===2&&!club.powered&&!club.outageKnown){
   club.outageKnown=alive.some(p=>this.world.level(p.x)===2&&club.ballroomDoors.some(({sign})=>
    this.world.inPlayerSight(p,p.input.a,sign.x,sign.y,this.stage)));
   if(club.outageKnown)this.event('notice',0,0,'Ballroom locked by power outage. Find the main breaker in the basement.');
  }
  if(club&&club.powered&&!this.balconySeen){
   const {x,y,w,h}=club.glass,{side}=club.balcony;
   this.balconySeen=alive.some(p=>this.world.level(p.x)===2&&
    (this.world.roofAt(p.x,p.y)===club.balcony||this.world.inPlayerSight(p,p.input.a,x+w/2-side*.51,y+h/2-(side?0:.51),this.stage)));
   if(this.balconySeen)this.event('notice',x,y,'Balcony exit found in Room '+club.exitNumber+'.');
  }
  if(club&&this.stage===2&&!club.powered&&!this.breakerSeen){
   const {x,y}=club.breaker;
   this.breakerSeen=alive.some(p=>this.world.level(p.x)===3&&this.world.inPlayerSight(p,p.input.a,x,y,this.stage));
   if(this.breakerSeen)this.event('notice',x,y,'Main breaker found in B1 '+this.world.roofAt(x,y).name+'.');
  }
  if(this.world.courts&&this.stage===0&&!this.batterySeen){
   const battery=this.world.goals[0];
   this.batterySeen=alive.some(p=>dist(p,battery)<5&&(this.world.covered(p,battery)
    ?this.world.inPlayerSight(p,p.aim,battery.x,battery.y,this.stage)
    :this.world.canSee(p.x,p.y,battery.x,battery.y,this.stage)));
   if(this.batterySeen)this.event('notice',battery.x,battery.y,'Working battery spotted. Check the minimap.');
  }
  this.scaleTo(alive.length);
  if(!alive.length&&!all.some(p=>p.connected&&p.boarded)){
   if(!this.wipeAt)this.wipeAt=this.elapsed+1.55;
   for(const p of all)if(p.down&&p.connected)p.bleed=Math.max(0,p.bleed-dt);
   if(this.elapsed<this.wipeAt)return;
   this.phase='ended';this.result=this.world.courts?'Squad lost. Cedar Courts has fallen.':'Squad lost. The hospital remains under quarantine.';return;}
  this.wipeAt=0;this.dialogueStep(alive);
  for(const p of all){if(!p.connected||p.dead)continue;if(p.boarded){p.interact=Math.max(0,p.interact-dt);continue;}p.special=Math.max(0,p.special-dt);p.rollCD=Math.max(0,p.rollCD-dt);p.shove=Math.max(0,p.shove-dt);p.cd=Math.max(0,p.cd-dt);p.interact=Math.max(0,p.interact-dt);if(p.down){p.bleed-=dt;if(p.bleed<=0){p.down=false;p.dead=true;}continue;}
   if(p.stairs){
    const trip=p.stairs;
    trip.time+=dt;
    if(!trip.crossed&&trip.time>=this.world.stairSeconds/2-1e-8){
     trip.crossed=true;this.enterFloor(p,trip.link);
    }
    if(trip.time>=this.world.stairSeconds-1e-8){p.stairs=null;p.interact=.4;}
    continue;
   }
   if(p.rl>0){p.rl-=dt;if(p.rl<=0){let g=GUNS[p.weapon],n=Math.min(g.cap-p.guns[p.weapon],p.reserve);p.reserve-=n;p.guns[p.weapon]+=n;p.rl=0;}}let {x,y,a,fire}=p.input;p.aim=a;let l=Math.hypot(x,y);if(l>1){x/=l;y/=l;}const running=l>.1&&p.input.sprint&&!p.winded&&p.stamina>0;
   if(p.landingUntil>this.elapsed){p.sprinting=false;continue;}
   if(p.rolling>0){
    const d=this.world.roll.speed*Math.min(dt,p.rolling);
    this.world.move(p,d*Math.cos(p.rollAngle),d*Math.sin(p.rollAngle),.27,this.stage);
    p.rolling=Math.max(0,p.rolling-dt-1e-10);
    continue;
   }
   const speed=running?4.55:2.7,px=p.x,py=p.y;
   this.world.move(p,x*speed*dt,y*speed*dt,.27,this.stage);
   p.sprinting=!!running&&(p.x!==px||p.y!==py);
   if(p.sprinting){
    p.stamina=Math.max(0,p.stamina-(!this.world.courts&&p.role===2?12:18)*dt);p.rest=.85;
    if(!p.stamina)p.winded=true;
   }else{
    p.rest=Math.max(0,p.rest-dt);
    if(!p.rest)p.stamina=Math.min(100,p.stamina+(this.world.courts&&p.role===2?22:14)*dt);
    if(p.stamina>=25)p.winded=false;
   }
   if(fire)this.shoot(p);}
  if(club)for(const p of alive)this.exploreRoom(p);

  if(!this.world.courts&&this.stage===3){
   this.hold-=dt;this.wave-=dt;
   if(this.wave<=0){
    const round=this.waveIndex++;
    for(let i=0;i<this.tier.wave;i++){
     const x=[170,189,198][(round+i)%3]+Math.floor(i/6),y=[22,36,19][(round+i)%3]+Math.floor(i/3)%2;
     if(alive.every(p=>Math.hypot(p.x-x,p.y-y)>2.4))this.spawn(x+.5,y+.5,i===1&&round===1?2:i%3===0?1:0,true);
    }
    this.wave=this.tier.interval;
   }
   if(this.hold<=0){this.stage=4;this.hold=0;
    for(let i=0;i<this.tier.rush;i++){
     const x=177.5+i%4,y=5.5+Math.floor(i/4)*1.5;
     if(alive.every(p=>Math.hypot(x-p.x,y-p.y)>2.4))this.spawn(x,y,1,true);
    }
    this.event('notice',185,20,'Roof access unlocked! North through decontamination!');}
  }
  for(let i=this.pending.length-1;i>=0;i--){
   if(this.pending[i].at<=this.elapsed+1e-8)this.resolveSpecial(this.pending.splice(i,1)[0]);
  }
  if(club)this.updateClubDoors(alive,dt);
  this.stepAxes(dt);
  for(const z of this.zombies)if(z.hp>0)this.zombieStep(z,dt,alive);
  this.zombies=this.zombies.filter(z=>z.hp>0);
  if(this.world.courts&&this.elapsed+1e-8>=(minute+1)*60)this.reinforceCourts(alive,all);
 }
 lobbyView(p){return{courts:this.world.courts,type:'lobby',skipCutscenes:this.skipCutscenes,phase:this.phase,host:this.host,you:p.id,players:[...this.players.values()].map(a=>({id:a.id,role:a.role,name:a.name,color:a.color,ready:a.ready,connected:a.connected}))};}
 frame(p){
  if(this.phase==='cutscene')return {courts:this.world.courts,type:'cutscene',scene:this.scene,departing:this.departing,time:this.sceneTime,host:this.host,you:p.id};
  const effects={};
  for(const z of this.zombies){
   if(z.knockdown>0||z.confused>0)effects[z.id]={down:round(z.knockdown||0),dazed:round(z.confused||0)};
   if(z.uniform)(effects[z.id]??={}).uniform=z.uniform;
  }
  return {streetRuns:this.streetSnapshot(),exploredRooms:this.world.courts?[...this.exploredRooms]:undefined,packNear:this.nearbyPack(p),packWait:this.packWait(),effects,axes:this.axes.map(o=>({...o})),layout:this.world.neighborhood?.layout,run:this.world.neighborhood?.run,clubPower:this.world.neighborhood?.club.powered,doorSlides:this.world.neighborhood?.club.doorSlides.slice(),balconySeen:this.balconySeen,breakerSeen:this.breakerSeen,outageKnown:this.world.neighborhood?.club.outageKnown,landing:p.landingUntil>this.elapsed,alarmAge:this.alarmAt===null?null:round(this.elapsed-this.alarmAt),clubSeen:this.clubSeen,battery:this.batterySeen&&this.stage===0?this.world.goals[0]:null,courts:this.world.courts,type:this.phase==='ended'?'ended':'state',phase:this.phase,stairs:p.stairs?{to:p.stairs.link.location,up:p.stairs.link.up,progress:round(p.stairs.time/this.world.stairSeconds)}:null,stage:this.stage,hold:Math.ceil(this.hold),elapsed:Math.floor(this.elapsed),shove:Math.ceil(p.shove),bleed:Math.ceil(p.bleed),host:this.host,you:p.id,players:[...this.players.values()].map(a=>[a.id,a.name,round(a.x),round(a.y),Math.ceil(a.hp),a.down?1:a.dead?2:0,round(a.aim),a.color,a.connected?1:0,a.kills,a.weapon,a.rl,a.role,Math.ceil(a.special),round(a.rolling),!!a.sprinting,a.rollAngle,round(a.bleed),!!a.boarded]),z:this.zombies.map(z=>[z.id,round(z.x),round(z.y),z.type,round(z.aim),Math.ceil(z.hp),z.stun>0,z.rise==null?null:round(z.rise),z.sprite]),loot:this.loot.map(o=>o.id),inputAt:p.input.at||0,inputAge:Math.max(0,this.tick-(p.input.tick||0)),rollCD:round(p.rollCD),vx:p.rolling?this.world.roll.speed*Math.cos(p.rollAngle):p.input.x*(p.sprinting?4.55:2.7),vy:p.rolling?this.world.roll.speed*Math.sin(p.rollAngle):p.input.y*(p.sprinting?4.55:2.7),stamina:Math.ceil(p.stamina),winded:p.winded,sprinting:p.sprinting,weapon:p.weapon,guns:p.guns,reserve:p.reserve,meds:p.meds,reloading:p.rl>0,events:this.events,kills:this.kills,result:this.result};}
}
module.exports={Game,TICK,GUNS};
