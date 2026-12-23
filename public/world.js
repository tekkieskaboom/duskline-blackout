(function(root,factory){
 const w=factory();if(typeof module==='object')module.exports=w;else root.WORLD=w;
})(globalThis,function(){
 'use strict';
 const W=250,H=46,tiles=new Uint8Array(W*H),rooms=[],props=[],lights=[];
 function rect(x,y,w,h,t){for(let j=y;j<y+h;j++)tiles.fill(t,j*W+x,j*W+x+w);}
 function room(x,y,w,h,name,t=1){rect(x,y,w,h,t);rooms.push({x,y,w,h,name});}
 room(2,3,11,11,'ICU  /  04');room(15,4,5,34,'NORTH SPINE');
 room(3,17,10,7,'ISOLATION');room(3,27,10,12,'SECURITY');
 room(22,3,16,10,'SERVICE STAIRS',2);room(22,16,12,10,'TRIAGE');
 room(22,29,12,11,'SURGERY');room(36,16,9,24,'AMBULANCE BAY',2);
 room(47,3,22,40,'SERVICE YARD',3);room(69,4,5,13,'ALLEY',3);
 room(76,4,8,13,'FIREHOUSE 9',4);
 for(const a of [[13,7,2,3],[13,19,2,3],[13,32,2,3],[20,19,2,3],[20,34,2,3],[26,26,3,3],[27,13,3,3],[34,19,2,3],[34,34,2,3],[45,27,2,4],[74,9,2,3]])rect(...a,1);
 // Two lanes around a wrecked transport, a barricade and a motor pool.
 for(const a of [[52,9,4,13],[58,26,5,12],[48,35,6,4],[62,5,3,9],[67,18,2,10],[24,6,6,2],[29,32,2,5],[39,20,2,5]])rect(...a,0);
 // Disconnected tile ranges keep collision, pathfinding and sight on one floor.
 const levels=[{x:0,w:86,name:'G'},{x:86,w:44,name:'B1'},{x:130,w:80,name:'B2'},{x:210,w:40,name:'B1 EAST'}];
 const level=x=>x<86?0:x<130?1:x<210?2:3;
 room(89,4,12,11,'B1 / LANDING',2);
 room(89,18,15,23,'LAUNDRY');
 room(107,24,19,17,'LINEN DEPOT');
 room(111,4,15,17,'WEST STAIRS',2);
 room(133,4,14,16,'B2 / INTAKE',2);
 room(133,23,16,18,'PUMP ROOM',2);
 room(152,25,18,16,'STEAM TUNNEL',2);
 room(155,3,15,19,'GENERATOR HALL',2);
 for(const a of [[94,15,4,3],[104,32,3,4],[117,21,4,3],[139,20,4,3],[149,29,3,4],[159,22,4,3]])rect(...a,2);
 // Power opens the east fire door beside the starter. The two B1 wings are isolated.
 room(173,3,14,15,'SWITCHGEAR',2);
 room(175,21,15,21,'COOLING PLANT',2);
 room(193,23,14,17,'EAST RISER',2);
 room(213,26,15,15,'B1 / MORGUE');
 room(231,16,16,23,'PATHOLOGY');
 room(215,4,19,10,'DECONTAMINATION',2);
 for(const a of [[170,6,3,3],[180,18,4,3],[190,34,3,3],[228,30,3,3],[237,8,5,8],[234,8,3,4]])rect(...a,2);
 const machinery=[[92,22,3,9],[98,28,3,9],[112,29,10,3],[115,11,3,6],[137,11,6,3],[137,26,3,10],[143,31,3,7],[156,30,9,4],[161,10,3,9],[177,8,6,3],[178,25,3,11],[184,27,3,9],[196,28,7,3]];
 for(const a of machinery)rect(...a,0);
 const obstacles=new Uint8Array(W*H);
 function prop(kind,x,y){
  const w=kind==='truck'?2:1,h=kind==='truck'?4:kind==='bed'?2:1;
  if(kind!=='blood'){
   x+=w%2*.5;y+=h%2*.5;
   for(let j=y-h/2;j<y+h/2;j++)for(let i=x-w/2;i<x+w/2;i++)obstacles[i+j*W]=1;
  }
  props.push({kind,x,y,w,h});
 }
 for(const [x,y] of [[4,9],[9,18],[11,28],[31,31],[23,18],[37,26],[43,37],[81,8]])prop('cart',x,y);
 for(const [x,y] of [[4,5],[8,5],[4,12],[8,12],[5,19],[9,22],[24,18],[31,18],[24,24],[31,24],[25,32],[25,37]])prop('bed',x,y);
 for(const [x,y] of [[4,30],[5,30],[6,30],[11,36],[18,5],[16,27],[23,5],[34,11],[37,37],[37,17],[79,6],[82,14]])prop('rack',x,y);
 for(const [x,y] of [[49,16],[50,24],[60,20],[64,32],[56,39],[60,7]])prop('truck',x,y);
 for(const [x,y] of [[9,10],[16,13],[18,23],[10,30],[26,21],[28,15],[37,30],[41,26],[42,35],[50,30],[59,23],[68,13]])prop('blood',x,y);
 for(const [x,y] of [[6,7],[11,11],[17,9],[17,20],[17,32],[7,34],[6,21],[25,20],[30,23],[26,33],[33,8],[25,10],[40,18],[40,36],[42,30],[50,28],[59,15],[65,23],[71,10],[80,10]])lights.push({x,y});
 for(const [x,y] of [[97,9],[96,34],[107,26],[116,37],[123,13],[145,17],[134,33],[155,38],[157,11]])prop('cart',x,y);
 for(const [x,y] of [[90,20],[91,20],[100,22],[101,22],[110,39],[111,39],[123,35],[112,9],[138,5],[144,26],[167,35],[168,35],[156,16]])prop('rack',x,y);
 for(const [x,y] of [[94,15],[96,27],[107,34],[119,18],[143,15],[142,31],[157,27],[166,10]])prop('blood',x,y);
 for(const [x,y] of [[92,7],[96,18],[91,34],[103,35],[117,34],[119,22],[122,7],[136,7],[141,21],[147,29],[154,32],[161,24],[166,14],[167,5]])lights.push({x,y});
 for(const [x,y] of [[174,15],[188,24],[201,37],[224,29],[224,36],[235,23],[240,23],[235,31],[240,31],[229,10]])prop('cart',x,y);
 for(const x of [216,219,222])for(const y of [29,36])prop('bed',x,y);
 for(const y of [18,27,35])for(const x of [233,234,243,244])prop('rack',x,y);
 for(const [x,y] of [[174,7],[182,20],[182,32],[200,35],[204,25],[218,32],[238,26],[239,10],[220,8]])lights.push({x,y});
 for(const [x,y] of [[203,27],[217,34],[228,31],[239,20]])prop('blood',x,y);
 // The generator occupies the back wall. Its starter faces the open aisle.
 for(let y=3;y<5;y++)for(let x=165;x<168;x++)obstacles[y*W+x]=1;
 const goals=[
  {x:6.5,y:36.5,title:'Recover the access card',location:'Security',action:'Take access card'},
  {x:166.5,y:5.5,title:'Start the backup generator',location:'B2 / Generator hall',action:'Start generator'},
  {x:43.5,y:28.5,title:'Override the bay door',location:'Ambulance bay',action:'Override shutter'},
  {x:43.5,y:28.5,title:'Hold the ambulance bay',location:'Shutter opening',action:''},
  {x:80.5,y:10.5,title:'Reach Firehouse 9',location:'Across the yard',action:'Seal safehouse'}
 ];
 const links=[];
 function connect(x,y,u,v,from,to,min=1){
  for(const [a,b,tx,ty,dest] of [[x,y,u,v,to],[u,v,x,y,from]]){
   const up=a!==x,action=(up?'Climb to ':'Descend to ')+dest;
   links.push({x:a+.5,y:b+.5,tx:tx+.5,ty:ty+.5,min,up,title:action,action,location:dest});
  }
 }
 connect(35,5,92,7,'Ground','B1');
 connect(122,7,136,7,'B1','B2');
 connect(215,38,204,25,'B1 East','B2 East',2);
 connect(42,18,217,6,'Ambulance bay','B1 East',2);
 function objective(p,stage){
  const n=level(p.x);
  if(stage===1&&n!==2)return links[n*2];
  if(stage>=2&&n){
   if(n===1)return links[1];
   return n===2?links[5]:links[7];
  }
  return goals[stage];
 }
 function passage(p,stage){
  return links.find(o=>stage>=o.min&&Math.hypot(o.x-p.x,o.y-p.y)<1.8&&!crossesWall(p.x,p.y,o.x,o.y,stage));
 }
 const pickups=[[11,6,'med'],[6,20,'ammo'],[10,35,'shotgun'],[18,29,'ammo'],[25,23,'med'],[27,36,'rifle'],[32,10,'ammo'],[38,34,'med'],[42,32,'ammo'],[56,24,'ammo'],[66,15,'med'],[96,20,'ammo'],[110,35,'med'],[119,17,'ammo'],[135,17,'ammo'],[146,28,'med'],[161,27,'ammo'],[185,14,'ammo'],[194,35,'med'],[226,33,'ammo'],[245,19,'med']].map(([x,y,type],id)=>({x:x+.5,y:y+.5,type,id}));
 function solid(x,y,stage=0){return terrain(x,y,stage)||!!obstacles[cell(x,y)];}
 function terrain(x,y,stage=0){
  return x<0||y<0||x>=W||y>=H||!tiles[Math.floor(x)+Math.floor(y)*W]||
   (stage<2&&x>=170&&x<173&&y>=6&&y<9)||(stage<1&&y>=13&&y<16&&x>=27&&x<30)||(stage<4&&x>=45&&x<47&&y>=27&&y<31);
 }
 function blocked(x,y,r=.27,stage=0){return solid(x-r,y-r,stage)||solid(x+r,y-r,stage)||solid(x-r,y+r,stage)||solid(x+r,y+r,stage);}
 function move(p,dx,dy,r=.27,stage=0){
  if(!blocked(p.x+dx,p.y,r,stage))p.x+=dx;
  if(!blocked(p.x,p.y+dy,r,stage))p.y+=dy;
 }
 function ray(x,y,a,len,stage){
  const dx=Math.cos(a),dy=Math.sin(a),sx=dx<0?-1:1,sy=dy<0?-1:1;
  let i=Math.floor(x),j=Math.floor(y),t=0;
  const ax=1/Math.max(1e-8,Math.abs(dx)),ay=1/Math.max(1e-8,Math.abs(dy));
  let tx=(sx<0?x-i:i+1-x)*ax,ty=(sy<0?y-j:j+1-y)*ay;
  while(t<len){
   if(solid(i,j,stage))return t;
   if(tx<ty){i+=sx;t=tx;tx+=ax;}else{j+=sy;t=ty;ty+=ay;}
  }
  return len;
 }
 function crossesWall(x,y,a,b,stage){const d=Math.hypot(a-x,b-y);return ray(x,y,Math.atan2(b-y,a-x),d,stage)<d;}
 const cell=(x,y)=>Math.floor(y)*W+Math.floor(x);
 const cache=new Map();
 function field(x,y,stage){
  const goal=cell(x,y),key=goal+stage*W*H;
  if(cache.has(key))return cache.get(key);
  const q=new Uint16Array(W*H),d=new Int16Array(W*H).fill(-1);
  q[0]=goal;d[goal]=0;
  for(let h=0,n=1;h<n;h++){
   const i=q[h];
   for(const j of [i+1,i-1,i+W,i-W])if(d[j]===-1&&!solid(j%W,Math.floor(j/W),stage)){d[j]=d[i]+1;q[n++]=j;}
  }
  if(cache.size>48)cache.clear();cache.set(key,d);return d;
 }
 function route(p,goal,stage,max=180){
  const d=field(goal.x,goal.y,stage),path=[];
  let i=cell(p.x,p.y);
  while(d[i]>0&&path.length<max){
   i=[i+1,i-1,i+W,i-W].find(j=>d[j]===d[i]-1);
   path.push({x:i%W+.5,y:Math.floor(i/W)+.5});
  }
  return path;
 }
 function roomAt(x,y){return rooms.findIndex(b=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h);}
 const safe=p=>p.x>=76&&p.x<84&&p.y>=4&&p.y<17;
 const cast=[
  ['Mara Vega','Paramedic','Scalpel fan','Hurl five blades in a 7 m cone','First aid restores 55 HP',14],
  ['Cal Bell','Firefighter','Axe sweep','Cleave a 2.6 m arc for 150 damage','25% bite resistance',16],
  ['June Park','Bike courier','Spin kick','Strike every zombie within 2 m','Sprint drains 33% less',11],
  ['Leon Brooks','Deputy','Riot shotgun','Blast every zombie in a 70-degree cone within 4 tiles for 160 damage.','35% faster reloads',15],
  ['Theo Reed','Mechanic','Pipe bomb','Blast a 3.2 m radius up to 6 m ahead','Extra 24 rounds per ammo box',23]
 ].map(([name,job,skill,desc,passive,cool])=>({name,job,skill,desc,passive,cool}));
 // Milliseconds from activation. Impact cues are shared with the server.
 cast.forEach((role,i)=>{
  role.motion=[580,540,640,600,720][i];
  role.impact=[200,200,300,200,600][i];
 });
 cast[3].blast={range:4,halfAngle:35*Math.PI/180,damage:160};
 const roll={time:.4,speed:7,cost:24,cool:1.5};
 const bios=[
  "Mara spent eleven years on the night shift bringing patients to Mercy General. She still counts heads after every doorway. When her voice gets very quiet, listen.",
  "Cal runs movie night at Firehouse 9. His entire collection fits in a milk crate of beat-up action tapes from the nineties. He saves his worst one-liners for the moments when he's scared stiff.",
  "June delivers medicine by bike. She can tell you which streets flood and which shortcuts cost you a wheel. When panic sets in, she breaks the trip down into turns she can manage.",
  "Leon was a school crossing guard before he took the deputy exam. He still waits for the last person to cross. His orders get shorter when he's worried.",
  "Theo built his first radio from a busted baby monitor. Now he keeps Mercy General running. He talks too fast when he's nervous, which is usually right before he figures something out."
 ];
 cast.forEach((role,i)=>role.bio=bios[i]);
 // One line per survivor in room order. Columns are Mara, Cal, June, Leon and Theo.
 const dialogue=[
  ["Check yourself for bites. Even the little ones.","Visiting hours are over.","Okay, June. Out of bed. Out of here.","One way out of this ward. Stay close.","Those monitors still have juice."],
  ["Stay where I can see you in this hall.","Long hallway. Short life expectancy.","Straight down the hall to Security.","Watch the side rooms.","I know this place better from a wiring diagram."],
  ["Isolation was supposed to keep us safe.","Somebody really blew quarantine.","Nope. This room's a dead end.","Only one way back out. Remember it.","One exit? Oh, that's bad design."],
  ["That badge opens the stairwell.","Time to upgrade my clearance.","One little card for a whole extra trip.","Get the access card. Then head north.","The card unlocks the stairs."],
  ["Two flights down. Pace yourself.","Going down?","Two floors. I can do two floors.","Clear the landing first.","The generator is on B2."],
  ["I used to bring my patients right here.","Triage? They're all critical.","Which way was the bay again? Right. East.","Check between the beds.","Leave a path between those beds."],
  ["Mind the beds. Give yourself room to turn.","The doctor is out. Way out.","I hate taking corners around these beds.","Watch the gaps between the beds.","Plenty of ways to get boxed in here."],
  ["Stay together until that shutter clears.","Going up. Everybody else stays down.","The yard's right through that shutter.","Cover both ends of the bay.","Twenty-two seconds. I timed it."],
  ["Use the ambulances for cover.","Dead traffic. My kind of rush hour.","I could really use my bike right now.","Watch the gaps between vehicles.","All these rigs and we're still walking."],
  ["We're close. Keep breathing.","Last stretch. Make it count.","Straight through. I can do that.","Keep the alley clear behind us.","Nearly there. Save some breath."],
  ["Everybody inside? Let me check you over.","Home sweet home. Wipe your feet.","Next time I'm charging for mileage.","Count heads before you seal it.","Get clear of the door before we seal it."]
 ];
 dialogue.push(
  ["One floor left.","Next stop, basement.","Across laundry, then down.","Check the landing.","B1. We're halfway down."],
  ["I used to send my scrubs down here.","Time to clean house.","Cut between the machines.","Check those blind corners.","I hate the way sound carries in here."],
  ["Keep moving through the depot.","Fresh sheets. Rotten company.","North to the stairs.","Check the aisles.","The stairs are just north of here."],
  ["Watch your step.","Basement. Great.","One more flight.","Keep the stairs clear.","B2 is just below us."],
  ["We made it to B2.","Welcome to rock bottom.","South through the pumps.","Sweep the intake.","The plant is on this level."],
  ["Keep those hands away from your face.","No pressure.","Right turn past the pumps.","Watch both lanes.","These pumps feed the whole hospital."],
  ["Stay clear of those pipes.","Some like it hot.","North at the bend.","Check the far end.","The engine room is just north."],
  ["That's the backup unit.","Let's wake the dead. Again.","Start it and run.","Cover the entrance.","That engine will wake up both floors."]
 );
 dialogue.push(
  ["Don't touch the panels.","Shockingly, it works.","The east door opened!","Through the fire door.","The generator tripped the maglock."],
  ["Keep an eye on the gaps.","Cool. More pipes.","Cut through the middle.","Watch the far aisle.","These fans are drowning them out."],
  ["Stairs ahead. Anyone hurt?","I call shotgun on the stairs.","That gets us up a floor.","Take the east stairs.","Next stop, B1 East."],
  ["I know those gurneys.","Dead end. Sorry.","Please tell me that was a wheel.","Check under the beds.","Why is the morgue so warm?"],
  ["Pathology. We're getting close.","Anybody need a second opinion?","North, past the carts.","Keep the aisle clear.","Decon should be up ahead."],
  ["The bay's one flight up.","Going up. Last call.","Almost out of here.","Form up on the stairs.","This stairwell serves the bay."]
 );
 function nearestPickup(p,items,stage){
  let best=null,range=1.8;
  for(const item of items){
   const d=Math.hypot(p.x-item.x,p.y-item.y);
   if(d<range&&!crossesWall(p.x,p.y,item.x,item.y,stage)){best=item;range=d;}
  }
  return best;
 }
 return {stairSeconds:1.2,introDuration:18,levels,level,machinery,links,objective,passage,nearestPickup,dialogue,cast,terrain,roll,W,H,tiles,props,lights,rooms,goals,pickups,solid,blocked,move,ray,crossesWall,cell,field,route,roomAt,safe};
});
