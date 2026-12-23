'use strict';
const crypto=require('crypto'),W=require('./public/world');
const TICK=1/30,MAX=5;
const NAMES=['Mara','Ellis','Rook','Vera','Silas'];
const COLORS=['#ca774a','#91a9b2','#bda05c','#869b66','#af8091'];
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n)),dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),round=n=>Math.round(n*100)/100;
const GUNS={pistol:{name:'Sidearm',damage:25,cap:18,cool:.19,range:10,reload:1.3},shotgun:{name:'Pump shotgun',damage:18,cap:5,cool:.85,range:6.6,reload:1.85},rifle:{name:'Carbine',damage:34,cap:30,cool:.11,range:14,reload:1.65}};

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

class Game{
 constructor(){
  this.skipCutscenes=false;this.players=new Map();this.phase='lobby';this.host=null;this.counter=0;this.tick=0;this.resetWorld();
 }
 resetWorld(){
  this.visitedFloors=new Set();this.wipeAt=0;this.roomVisits=new Map();this.nextLine=1;this.lastSpeaker=null;
  this.tier=tiers[0];this.pending=[];this.elapsed=0;this.stage=0;this.hold=0;this.wave=0;this.waveIndex=0;this.nextZombie=0;
  this.zombies=[];this.loot=W.pickups.slice();this.events=[];this.eventId=0;this.kills=0;this.result='';
 }
 join(name,resume){
  if(typeof resume==='string'&&this.players.has(resume)){let p=this.players.get(resume);p.connected=true;p.last=Date.now();this.chooseHost();return{token:resume,p};}
  if(this.players.size>=MAX)throw Error('Squad is full (5 survivors).');
  if(this.phase!=='lobby')throw Error('A run is in progress. Rejoin using your previous session.');
  const token=crypto.randomBytes(20).toString('hex');let id=++this.counter;
  const role=W.cast.findIndex((_,i)=>![...this.players.values()].some(a=>a.role===i));
  const p={id,role,name:String(name||NAMES[(id-1)%5]).trim().slice(0,20)||'Survivor',color:COLORS[(id-1)%5],connected:true,last:Date.now(),ready:false,x:24+(id%3-1)*.8,y:19+(id%2)*.8};
  this.resetPlayer(p);this.players.set(token,p);if(!this.host)this.host=p.id;return{token,p};
 }
 resetPlayer(p){Object.assign(p,{stairs:null,hp:100,stamina:100,rest:0,winded:false,sprinting:false,down:false,dead:false,bleed:0,x:26+(p.id%3)*.85,y:31+(p.id%2)*.95,aim:0,guns:{pistol:18},weapon:'pistol',reserve:74,meds:1,special:0,rolling:0,rollCD:0,rollAngle:0,kills:0,cd:0,rl:0,interact:0,input:{x:0,y:0,a:0,fire:false},lastAttack:0});}
 disconnect(t){let p=this.players.get(t);if(p){p.stairs=null;p.connected=false;p.last=Date.now();p.input={x:0,y:0,a:p.aim,fire:false};this.chooseHost();}}
 remove(t){let p=this.players.get(t);if(!p)return;this.players.delete(t);this.chooseHost();}
 chooseHost(){if(![...this.players.values()].some(p=>p.id===this.host&&p.connected))this.host=[...this.players.values()].find(p=>p.connected)?.id||null;}
 prune(){for(const [t,p] of this.players)if(!p.connected&&Date.now()-p.last>180000)this.remove(t);}
 lobbyAction(p,msg){
  const t=msg.type;if(t==='input'){if(this.phase!=='playing')return;const x=Number(msg.x),y=Number(msg.y),a=Number(msg.a);p.input={at:Number.isFinite(msg.at)?msg.at:0,tick:this.tick,x:Number.isFinite(x)?clamp(x,-1,1):0,y:Number.isFinite(y)?clamp(y,-1,1):0,a:Number.isFinite(a)?clamp(a,-Math.PI,Math.PI):p.aim,sprint:msg.sprint===true,fire:msg.fire===true};return;}
  if(t==='choose'&&this.phase==='lobby'){
   if(!Number.isInteger(msg.role)||!W.cast[msg.role]||[...this.players.values()].some(a=>a!==p&&a.role===msg.role))throw Error('Survivor unavailable.');
   p.role=msg.role;p.ready=false;return;
  }
  if(t==='ready'&&this.phase==='lobby'){p.ready=!p.ready;return;}
  if(t==='cutscenes'&&this.phase==='lobby'){
   if(p.id!==this.host)throw Error('Only the host can change cutscenes.');
   this.skipCutscenes=msg.skip===true;return;
  }
  if(t==='skipScene'&&this.phase==='cutscene'){
   if(p.id!==this.host)throw Error('Only the host can skip a scene.');
   this.finishScene();return;
  }
  if(t==='start'&&this.phase==='lobby'){if(p.id!==this.host)throw Error('Only the room host can begin.');if(![...this.players.values()].filter(a=>a.connected).every(a=>a.id===this.host||a.ready))throw Error('All connected survivors must ready up.');
   if(this.skipCutscenes)this.start();
   else this.beginScene('opening');
   return;
  }
  if(t==='lobby'&&this.phase==='ended'){if(p.id!==this.host)throw Error('Only the room host can return to lobby.');this.phase='lobby';this.resetWorld();for(const a of this.players.values()){this.resetPlayer(a);a.ready=false;}return;}
  if(this.phase!=='playing'||p.down||p.dead)return;
  if(p.rolling>0||p.stairs)return;
  if(t==='roll'){
   if(p.rollCD>0||p.stamina<W.roll.cost||p.winded||this.pending.some(e=>e.p===p&&e.role!==4))return;
   const {x,y,a}=p.input;
   p.rollAngle=x||y?Math.atan2(y,x):a;
   p.rolling=W.roll.time;p.rollCD=W.roll.cool;p.stamina-=W.roll.cost;p.rest=.95;
   p.sprinting=false;p.cd=Math.max(p.cd,W.roll.time);
   this.event('roll',p.x,p.y,'',{actor:p.id,a:p.rollAngle});return;
  }
  if(t==='special'&&!p.special)return this.special(p);
  if(t==='interact')return this.interact(p);
  if(t==='reload')return this.reload(p);
  if(t==='melee')return this.melee(p);
  if(t==='heal'){if(p.meds<=0||p.hp>=100)throw Error('No first aid needed or available.');p.meds--;p.hp=Math.min(100,p.hp+(p.role===0?55:38));this.event('heal',p.x,p.y,'',{actor:p.id});return;}
  if(t==='weapon'){if(!GUNS[msg.weapon]||!Object.hasOwn(p.guns,msg.weapon))return;p.weapon=msg.weapon;p.rl=0;return;}

  if(t==='shove'&&!(p.shove>0)){
   p.shove=2.5;
   for(const z of this.zombies){
    const a=Math.atan2(z.y-p.y,z.x-p.x);
    if(z.hp<=0||dist(z,p)>1.8||Math.cos(a-p.aim)<.25||this.wall(p,z))continue;
    z.alert=true;
    z.stun=z.type===2?.36:1.1;
    const force=z.type===2?.04:.13;
    for(let i=0;i<10;i++)W.move(z,Math.cos(a)*force,Math.sin(a)*force,.24,this.stage);
   }
   this.event('shove',p.x,p.y,'',{actor:p.id,a:p.aim});
  }
 }
 special(p){
  const role=p.role,skill=W.cast[role];
  let x=p.x,y=p.y;
  const a=p.input.a??p.aim;
  if(role===4){
   const reach=Math.max(0,W.ray(x,y,a,6,this.stage)-.1);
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
   const {range,halfAngle,damage}=W.cast[role].blast;
   const dx=Math.cos(a),dy=Math.sin(a),limit=Math.cos(halfAngle);
   // One hit per target. Pellet trails show the spread without stacking damage.
   for(const z of this.zombies){
    const d=dist(p,z);
    if(z.hp<=0||d>range||(z.x-x)*dx+(z.y-y)*dy<d*limit||this.wall(p,z))continue;
    this.hit(p,z,damage);
   }
   const rays=Array.from({length:13},(_,i)=>{
    const angle=a+halfAngle*(i-6)/6;
    return {angle,reach:W.ray(x,y,angle,range,this.stage)};
   });
   this.noise({x,y});
   this.event('impact',x,y,'',{actor:p.id,role,a,rays});
   return;
  }
  const rays=(role===0?[-.48,-.24,0,.24,.48]:[]).map(off=>{
   const angle=a+off,reach=W.ray(x,y,angle,7,this.stage);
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
  if(this.scene==='roof')this.phase='ended';
  else this.start();
 }
 start(){
  this.resetWorld();this.phase='playing';
  for(const p of this.players.values()){this.resetPlayer(p);p.shove=0;}
  this.scaleTo(this.fighters().length);
  const locations=[[24,42],[29,42],[14,32],[34,36],[46,26],[16,27],[4,12],[6,23],[7,16],[17,10],[22,12],[30,10],[35,6],[39,11],[48,8],[49,23],[48,34],[37,19],[12,22],[8,27],[4,6],[10,10],[27,4],[31,18],[17,36],[39,29]];
  locations.forEach(([x,y],i)=>this.placeResident(x+.5,y+.5,i===13?2:i>6&&i%4===0?1:0));
  // The lobby barricade has failed. The first attackers already know where we are.
  for(const z of this.zombies)if(z.y>41)z.alert=true;
  for(let i=0;i<this.fighters().length-1;i++){
   packs[i].forEach(([x,y],j)=>this.spawn(x+.5,y+.5,j===5?2:(j+i)%3===0?1:0));
  }
  this.event('notice',26,31,'Lobby breached! Grab the access card and take the stairs.');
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
     if(W.blocked(x,y,.27,this.stage)||this.zombies.some(z=>dist(z,{x,y})<.8))continue;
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
 placeResident(x,y,type){
  this.spawn(x,y,type,false,sleepers.get(Math.floor(x)+','+Math.floor(y)));
 }
 spawn(x,y,type=0,alert=false,seatAngle){
  if(W.blocked(x,y,.27,this.stage)||(this.zombies.length>=70&&this.zombies.filter(z=>W.level(z.x)===W.level(x)).length>=70))return;
  const role=W.rooms[W.roomAt(x,y)]?.role;
  const sprite=type===2?7:type===1?6:uniforms[role]??[5,8,9,10][this.nextZombie%4];
  this.zombies.push({id:++this.nextZombie,x,y,sprite,hp:this.tier.hp[type],type,aim:seatAngle??Math.PI,rise:seatAngle==null?null:-1,cd:.45,alert,stun:0});
 }
 wall(a,b){return W.crossesWall(a.x,a.y,b.x,b.y,this.stage);}
 event(type,x,y,text='',other={}){this.events.push({id:++this.eventId,time:round(this.elapsed),type,x:round(x),y:round(y),text,...other});if(this.events.length>48)this.events.shift();}

 enterFloor(p,link){
  if(this.pending.some(e=>e.p===p))return;
  p.x=link.tx;p.y=link.ty;p.interact=.6;
  const n=W.level(p.x);
  if(!n||n===3||this.visitedFloors.has(n))return;
  this.visitedFloors.add(n);
  const ambush=n===1?
   [[92,7],[100,25],[83,17],[70,23],[82,26],[66,7],[86,36],[59,9],[73,38],[102,34],[62,19],[70,27],[89,19],[81,11],[89,27],[84,34],[99,18]]:
   [[115,22],[118,10],[126,23],[119,7],[133,15],[135,20],[137,9],[130,28],[115,13],[121,5],[128,8],[116,27],[123,22],[127,11],[138,25],[112,19],[131,20],[128,4]];
  const count=ambush.length-8+2*(this.fighters().length-1);
  ambush.slice(0,count).forEach(([x,y],i)=>this.placeResident(x+.5,y+.5,i===6||i===13?2:i%3===1?1:0));
 }
 interact(p){
  if(p.interact>0)return;p.interact=.28;
  const near=o=>dist(p,o)<1.8&&!this.wall(p,o);
  const friend=[...this.players.values()].find(a=>a.connected&&a.down&&near(a));
  if(friend){friend.down=false;friend.bleed=0;friend.hp=45;this.event('notice',p.x,p.y,friend.name+' revived');return;}
  const link=W.passage(p,this.stage);
  if(link){
   if(!p.stairs&&!this.pending.some(e=>e.p===p)){
    p.stairs={link,time:0};p.sprinting=false;
   }
   return;
  }
  const goal=W.goals[this.stage];
  if(near(goal)&&this.stage!==3){
   if(this.stage===2&&[...this.players.values()].some(a=>a.connected&&!a.dead&&W.level(a.x)!==3)){
    this.event('notice',p.x,p.y,'Get everyone to 4F before starting the override.');return;
   }
   if(this.stage===4){
    if([...this.players.values()].some(a=>a.connected&&!a.dead&&!W.safe(a))){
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
  const item=W.nearestPickup(p,this.loot,this.stage);
  if(!item)return;
  if(item.type==='med')p.meds++;
  else if(item.type==='ammo')p.reserve+=p.role===4?72:48;
  else{p.guns[item.type]=GUNS[item.type].cap;p.weapon=item.type;p.rl=0;}
  this.loot.splice(this.loot.indexOf(item),1);
  this.event('loot',p.x,p.y,({ammo:p.role===4?'+72 ammo':'+48 ammo',med:'+1 first aid',rifle:'Carbine equipped',shotgun:'Shotgun equipped'})[item.type]);
 }
 reload(p){const g=GUNS[p.weapon];if(p.rl<=0&&p.reserve>0&&p.guns[p.weapon]<g.cap){p.rl=g.reload*(p.role===3?.65:1);this.event('reload',p.x,p.y);}}
 noise(p){
  for(const z of this.zombies){
   if(z.alert||W.level(p.x)!==W.level(z.x)||dist(z,p)>=13)continue;
   if(z.rise===-1&&W.field(p.x,p.y,this.stage)[W.cell(z.x,z.y)]<0)continue;
   z.alert=true;
  }
 }
 shoot(p){const g=GUNS[p.weapon];if(p.cd>0||p.rl>0||p.guns[p.weapon]<=0){if(p.guns[p.weapon]<=0)this.reload(p);return;}p.guns[p.weapon]--;p.cd=g.cool;
  this.noise(p);
  let rays=p.weapon==='shotgun'?[-.18,-.09,0,.09,.18]:[0];for(let off of rays){let a=p.aim+off,dx=Math.cos(a),dy=Math.sin(a),target=null,best=W.ray(p.x,p.y,a,g.range,this.stage);for(const z of this.zombies){if(z.hp<=0)continue;let vx=z.x-p.x,vy=z.y-p.y,t=vx*dx+vy*dy,perp=Math.abs(vx*dy-vy*dx);if(t>.08&&t<best&&perp<(z.type===2?.56:.34)&&!this.wall(p,z)){best=t;target=z;}}if(target)this.hit(p,target,g.damage);if(off===0)this.event('shot',p.x,p.y,'',{a:round(a),range:round(best),actor:p.id,gun:p.weapon});}}
 melee(p){if(p.cd>0)return;p.cd=.65;let best=this.zombies.filter(z=>z.hp>0&&!this.wall(p,z)&&dist(p,z)<1.5&&Math.cos(Math.atan2(z.y-p.y,z.x-p.x)-p.aim)>.15).sort((a,b)=>dist(a,p)-dist(b,p))[0];this.event('melee',p.x,p.y,'',{actor:p.id,a:round(p.aim)});if(best)this.hit(p,best,34);}
 hit(p,z,dmg){z.alert=true;z.hp-=dmg;if(z.hp<=0){p.kills++;this.kills++;this.event('kill',z.x,z.y,'',{enemy:z.id,kind:z.type,sprite:z.sprite,a:z.aim,seated:z.rise!=null&&z.rise<.55});}else this.event('hit',z.x,z.y,'',{enemy:z.id});}
 hurt(p,dmg,enemy){
  if(p.down||p.dead||p.rolling>.09||!(dmg>0))return;
  const lost=Math.min(p.hp,Math.round(dmg*(p.role===1?.75:1)));
  if(!lost)return;
  p.hp-=lost;
  this.event('bite',p.x,p.y,'',{enemy,actor:p.id,role:p.role,lost});
  if(!p.hp){
   p.stairs=null;p.rolling=0;p.sprinting=false;p.down=true;p.rl=0;p.bleed=40;p.input.fire=false;
   this.event('notice',p.x,p.y,p.name+' is down!');
  }
 }
 zombieStep(z,dt,alive){
  z.cd-=dt;z.stun=Math.max(0,z.stun-dt);if(z.stun)return;
  if(z.rise!=null){
   if(z.rise<0){
    if(!z.alert&&!alive.some(p=>!p.down&&W.level(p.x)===W.level(z.x)&&dist(z,p)<(p.sprinting?5:2.65)&&!this.wall(z,p)))return;
    z.alert=true;z.rise=0;
   }
   z.rise+=dt/(z.type===1?.82:1.22);
   if(z.rise<1)return;
   z.rise=null;z.cd=.24;
  }
  let target=null,best=Infinity;
  for(const p of alive){
   if(W.level(p.x)!==W.level(z.x))continue;
   const d=dist(p,z);
   if(!z.alert&&(d>10||this.wall(z,p)))continue;
   const cost=W.field(p.x,p.y,this.stage)[W.cell(z.x,z.y)];
   if(cost>=0&&cost+d*.1<best){best=cost+d*.1;target=p;}
  }
  if(!target)return;
  z.alert=true;
  if(dist(z,target)<.82&&!this.wall(z,target)){
   if(z.cd<=0){this.hurt(target,[14,10,28][z.type],z.id);z.cd=.83;}return;
  }
  const dest=this.wall(z,target)?W.route(z,target,this.stage,1)[0]||target:target;
  z.aim=Math.atan2(dest.y-z.y,dest.x-z.x);
  const speed=this.tier.speed[z.type];
  let dx=Math.cos(z.aim),dy=Math.sin(z.aim);
  for(const o of this.zombies){
   if(o===z||W.level(o.x)!==W.level(z.x))continue;
   const a=z.x-o.x,b=z.y-o.y,d=a*a+b*b;
   if(d<.43&&d>.001){dx+=a*.33/d;dy+=b*.33/d;}
  }
  const len=Math.max(1,Math.hypot(dx,dy));
  W.move(z,dx*speed*dt/len,dy*speed*dt/len,.24,this.stage);
 }
 dialogueStep(alive){
  // Let the squad enter together before choosing. Every client gets the same speaker.
  const rooms=new Map();
  for(const p of alive){
   const area=W.roomAt(p.x,p.y);
   if(!W.dialogue[area]||this.roomVisits.get(area)===Infinity)continue;
   if(!rooms.has(area))rooms.set(area,[]);
   rooms.get(area).push(p);
   if(!this.roomVisits.has(area))this.roomVisits.set(area,this.elapsed+.65);
  }
  if(this.elapsed<this.nextLine)return;
  for(const [area,party] of rooms){
   if(this.elapsed<this.roomVisits.get(area))continue;
   this.roomVisits.set(area,Infinity);
   // Never ask for an item or a switch the squad has already used.
   const task=W.goals.findIndex(o=>W.roomAt(o.x,o.y)===area);
   if(task>=0&&this.stage>task)continue;
   const options=party.length>1?party.filter(p=>p.id!==this.lastSpeaker):party;
   const p=options[Math.floor(Math.random()*options.length)];
   this.event('talk',p.x,p.y,W.dialogue[area][p.role],{actor:p.id,area});
   this.lastSpeaker=p.id;this.nextLine=this.elapsed+4.6;
   break;
  }
 }
 step(dt){
  if(this.phase==='cutscene'){
   this.sceneTime+=dt;
   if(this.sceneTime+1e-8>=(this.scene==='roof'?W.endingDuration:W.introDuration))this.finishScene();
   return;
  }
  if(this.phase!=='playing')return;
  this.tick++;
  const all=[...this.players.values()];
  if(!all.some(p=>p.connected))return;
  this.elapsed+=dt;
  const alive=all.filter(p=>p.connected&&!p.down&&!p.dead);
  this.scaleTo(alive.length);
  if(!alive.length){
   if(!this.wipeAt)this.wipeAt=this.elapsed+1.55;
   for(const p of all)if(p.down&&p.connected)p.bleed=Math.max(0,p.bleed-dt);
   if(this.elapsed<this.wipeAt)return;
   this.phase='ended';this.result='Squad lost. The hospital remains under quarantine.';return;}
  this.wipeAt=0;this.dialogueStep(alive);
  for(const p of all){if(!p.connected||p.dead)continue;p.special=Math.max(0,p.special-dt);p.rollCD=Math.max(0,p.rollCD-dt);p.shove=Math.max(0,p.shove-dt);p.cd=Math.max(0,p.cd-dt);p.interact=Math.max(0,p.interact-dt);if(p.down){p.bleed-=dt;if(p.bleed<=0){p.down=false;p.dead=true;}continue;}
   if(p.stairs){
    const trip=p.stairs;
    trip.time+=dt;
    if(!trip.crossed&&trip.time>=W.stairSeconds/2-1e-8){
     trip.crossed=true;this.enterFloor(p,trip.link);
    }
    if(trip.time>=W.stairSeconds-1e-8){p.stairs=null;p.interact=.4;}
    continue;
   }
   if(p.rl>0){p.rl-=dt;if(p.rl<=0){let g=GUNS[p.weapon],n=Math.min(g.cap-p.guns[p.weapon],p.reserve);p.reserve-=n;p.guns[p.weapon]+=n;p.rl=0;}}let {x,y,a,fire}=p.input;p.aim=a;let l=Math.hypot(x,y);if(l>1){x/=l;y/=l;}const running=l>.1&&p.input.sprint&&!p.winded&&p.stamina>0;
   if(p.rolling>0){
    const d=W.roll.speed*Math.min(dt,p.rolling);
    W.move(p,d*Math.cos(p.rollAngle),d*Math.sin(p.rollAngle),.27,this.stage);
    p.rolling=Math.max(0,p.rolling-dt-1e-10);
    continue;
   }
   const speed=running?4.55:2.7,px=p.x,py=p.y;
   W.move(p,x*speed*dt,y*speed*dt,.27,this.stage);
   p.sprinting=!!running&&(p.x!==px||p.y!==py);
   if(p.sprinting){
    p.stamina=Math.max(0,p.stamina-(p.role===2?12:18)*dt);p.rest=.85;
    if(!p.stamina)p.winded=true;
   }else{
    p.rest=Math.max(0,p.rest-dt);
    if(!p.rest)p.stamina=Math.min(100,p.stamina+14*dt);
    if(p.stamina>=25)p.winded=false;
   }
   if(fire)this.shoot(p);}

  if(this.stage===3){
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
  for(const z of this.zombies)if(z.hp>0)this.zombieStep(z,dt,alive);
  this.zombies=this.zombies.filter(z=>z.hp>0);
 }
 lobbyView(p){return{type:'lobby',skipCutscenes:this.skipCutscenes,phase:this.phase,host:this.host,you:p.id,players:[...this.players.values()].map(a=>({id:a.id,role:a.role,name:a.name,color:a.color,ready:a.ready,connected:a.connected}))};}
 frame(p){
  if(this.phase==='cutscene')return {type:'cutscene',scene:this.scene,time:this.sceneTime,host:this.host,you:p.id};
  return {type:this.phase==='ended'?'ended':'state',phase:this.phase,stairs:p.stairs?{to:p.stairs.link.location,up:p.stairs.link.up,progress:round(p.stairs.time/W.stairSeconds)}:null,stage:this.stage,hold:Math.ceil(this.hold),elapsed:Math.floor(this.elapsed),shove:Math.ceil(p.shove),bleed:Math.ceil(p.bleed),host:this.host,you:p.id,players:[...this.players.values()].map(a=>[a.id,a.name,round(a.x),round(a.y),Math.ceil(a.hp),a.down?1:a.dead?2:0,round(a.aim),a.color,a.connected?1:0,a.kills,a.weapon,a.rl,a.role,Math.ceil(a.special),round(a.rolling),!!a.sprinting,a.rollAngle,round(a.bleed)]),z:this.zombies.map(z=>[z.id,round(z.x),round(z.y),z.type,round(z.aim),Math.ceil(z.hp),z.stun>0,z.rise==null?null:round(z.rise),z.sprite]),loot:this.loot.map(o=>o.id),inputAt:p.input.at||0,inputAge:Math.max(0,this.tick-(p.input.tick||0)),rollCD:round(p.rollCD),vx:p.rolling?W.roll.speed*Math.cos(p.rollAngle):p.input.x*(p.sprinting?4.55:2.7),vy:p.rolling?W.roll.speed*Math.sin(p.rollAngle):p.input.y*(p.sprinting?4.55:2.7),stamina:Math.ceil(p.stamina),winded:p.winded,sprinting:p.sprinting,weapon:p.weapon,guns:p.guns,reserve:p.reserve,meds:p.meds,reloading:p.rl>0,events:this.events,kills:this.kills,result:this.result};}
}
module.exports={Game,TICK,GUNS};
