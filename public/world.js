(function(root,factory){
 const w=factory(false);if(typeof module==='object')module.exports=w;else root.WORLD=w;
})(globalThis,function createWorld(courts){
 'use strict';
 if(!courts)return hospital();
 const W=174,H=66,tiles=new Uint8Array(W*H),rooms=[],props=[],lights=[];
 function rect(x,y,w,h,t){for(let j=y;j<y+h;j++)tiles.fill(t,j*W+x,j*W+x+w);}
 const LOW_COVER=2; // Solid to movement and weapons, transparent to sight.
 const obstacles=new Uint8Array(W*H);
 const levels=[{x:0,w:106,name:'CEDAR'}],level=()=>0;
 const goals=[],links=[],machinery=[],cast=[],dialogue=[];
 const objective=(p,stage)=>goals[stage],passage=()=>undefined;
 const pickups=[[11,6,'med'],[6,20,'ammo'],[10,35,'shotgun'],[18,29,'ammo'],[25,23,'med'],[27,36,'rifle'],[32,10,'ammo'],[38,34,'med'],[42,32,'ammo'],[56,24,'ammo'],[66,15,'med']].map(([x,y,type],id)=>({x:x+.5,y:y+.5,type,id}));
 const pack={rounds:48,cooldown:30};
 let neighborhood=null;
 {
  // One plan drives pavement, collision, sight lines and the minimap.
  const site={roads:[],lots:[],water:[],drives:[],entries:[]};
  rect(1,1,84,44,4);
  function road(x,y,w,h){
   site.roads.push({x,y,w,h});
   rect(x-1,y-1,w+2,h+2,2);
  }
  road(15,2,5,42);road(2,13,42,4);road(2,25,34,4);
  road(36,13,5,29);road(15,40,26,4);road(38,27,16,4);
  road(50,3,5,40);road(51,14,32,4);road(64,3,4,21);road(50,40,13,4);
  for(const a of site.roads)rect(a.x,a.y,a.w,a.h,3);
  rect(45,1,2,44,0);rect(45,27,2,4,3);
  function asset(kind,x,y,w=1,h=1){
   props.push({kind,x:x+w/2,y:y+h/2,w,h});
   for(let j=y;j<y+h;j++)obstacles.fill(kind==='mail'?LOW_COVER:1,j*W+x,j*W+x+w);
  }
  function entry(x,y,w,h,side=false){
   rect(x,y,w,h,2);
   site.entries.push({x,y,w,h,side});
  }
  function lot(x,y,w,h,name,door,front=1,garage=false){
   const dy=front===1?y+h-1:y,dw=garage?w-2:2;
   site.lots.push({x,y,w,h,name,door,dy,dw,front,garage});
   rect(x,y,w,h,0);rect(x+1,y+1,w-2,h-2,garage?2:1);
   entry(door,dy,dw,1);
   let end=dy+front;
   while(end>0&&end<H-1&&tiles[end*W+door]===4)end+=front;
   const length=Math.abs(end-dy)-1;
   if(length){
    const start=Math.min(dy,end)+1;
    rect(door,start,dw,length,2);site.drives.push([door,start,dw,length]);
   }
  }
  lot(2,3,8,8,'104',6);lot(10,3,4,6,'104A',11,1,true);
  lot(2,18,11,6,'LAUNDRY',7,-1);lot(3,31,10,9,'SECURITY',7,-1);
  lot(21,2,9,8,'108',25);lot(30,3,4,7,'108A',31,1,true);
  lot(21,31,11,8,'PIZZA',26,-1);
  lot(56,3,7,8,'112',59);lot(69,2,5,7,'114A',70,1,true);
  lot(75,3,10,10,'CLUBHOUSE',79);entry(75,9,1,3,true);
  lot(56,19,8,7,'116',59,-1);lot(70,19,11,6,'118',74,-1);
  // Side entrances and attached garages have interior connecting doors.
  for(const a of [[9,6,2,2],[29,6,2,2],[5,23,2,1],[12,34,1,2],[31,34,1,2],[63,22,1,2]])entry(...a,a[3]>1);
  rect(33,3,3,2,0);rect(34,5,4,8,2);
  rect(22,18,12,6,5);rect(41,22,4,16,2);
  for(let y=25;y<45;y++)for(let x=62;x<85;x++){
   const radius=Math.hypot((x-75)/10.6,(y-35)/8.4)+.06*Math.sin(x+y*.7);
   if(radius<1){rect(x,y,1,1,0);site.water.push([x,y,radius]);}
  }
  rect(55,32,9,3,2);rect(64,32,5,2,6);rect(57,29,7,7,6);rect(60,35,2,5,2);
  site.water=site.water.filter(([x,y])=>!tiles[x+y*W]);
  for(const x of [57,63])for(const y of [29,35])asset('post',x,y);
  for(const [x,y] of [[4,5],[4,19],[10,36],[23,4],[29,35],[57,5],[57,22],[77,21],[82,7]])asset('sofa',x,y,1,2);
  for(const [x,y] of [[11,4],[31,4],[70,4]])asset('bench',x,y,2,1);
  for(const [x,y] of [[4,11],[9,30],[23,11],[29,30],[57,12],[73,12],[61,18],[72,18],[81,13]])asset('mail',x,y);
  for(const [x,y] of [[2,12],[13,22],[3,42],[13,38],[21,20],[33,23],[33,37],[41,7],[43,16],[48,6],[48,35],[56,27],[58,38],[66,27],[70,26],[82,27],[63,41],[81,43],[83,20]])asset('tree',x,y);
  for(const [x,y,w,h] of [[15,6,2,4],[9,13,4,2],[16,21,2,4],[4,26,4,2],[22,15,4,2],[36,20,2,4],[41,33,2,4],[23,41,4,2],[52,8,2,4],[50,20,2,4],[56,15,4,2],[65,6,2,4],[72,14,4,2],[51,34,2,4]])asset('sedan',x,y,w,h);
  asset('swings',23,19,4,1);asset('slide',30,20,2,3);
  asset('table',58,31,2,1);asset('table',7,5,2,1);asset('table',24,34,2,1);
  for(const [x,y] of [[6,8],[17,12],[17,27],[7,34],[7,20],[25,20],[35,8],[40,28],[42,35],[50,28],[53,16],[61,33],[67,13],[80,10]])lights.push({x,y});
  const zones=[[2,3,12,8,'104 / CEDAR'],[15,2,5,42,'CEDAR AVE'],[2,18,11,6,'LAUNDRY'],[3,31,10,9,'GUARD OFFICE'],[34,2,10,10,'POWER COURT'],[22,18,12,6,'PLAYGROUND'],[21,31,11,8,'PIZZA SHOP'],[36,20,9,19,'CAR PARK'],[47,1,9,44,'MARKET ST'],[56,14,28,4,'MURAL LANE'],[75,3,10,10,'CLUBHOUSE'],[57,29,7,7,'LAKE GAZEBO'],[21,2,13,8,'108 / CEDAR'],[56,3,7,8,'112 / MARKET'],[69,3,5,8,'114 / GARAGE'],[56,19,8,7,'116 / MURAL'],[70,19,11,6,'118 / MURAL']];
  for(const [x,y,w,h,name] of zones)rooms.push({x,y,w,h,name});
  // Mural Lane continues past the town boundary to a roadside repair shop.
  rect(85,6,20,17,4);road(83,14,22,4);rect(105,13,1,6,0);
  // The scenic stretch beyond the county line stays outside collision and navigation.
  site.outbound={x:105,y:14,length:16};
  lot(89,6,14,8,'AUTO SHOP',90,1,true);
  asset('van',95,8,2,4);asset('bench',90,7,2,1);asset('bench',100,7,2,1);
  lights.push({x:96,y:10},{x:87,y:16});
  rooms.push({x:89,y:6,w:14,h:8,name:'COUNTY AUTO'},{x:85,y:6,w:20,h:17,name:'COUNTY ROAD'});
  // South loop. Keep the town fence continuous through the new blocks.
  rect(1,45,84,20,4);rect(45,45,2,20,0);
  for(const a of [[15,44,5,18],[36,44,5,18],[2,53,39,4],[16,60,24,3],
   [50,43,5,19],[50,54,33,4],[78,46,5,15],[51,60,31,3]]){
   road(...a);rect(...a,3);
  }
  for(const a of site.roads)rect(a.x,a.y,a.w,a.h,3);
  lot(3,45,10,7,'HARDWARE',7);
  lot(22,46,8,6,'120',25);lot(30,46,5,6,'120A',31,1,true);
  entry(29,48,2,2,true);
  lot(3,58,10,6,'TIMBER',7,-1);
  lot(57,46,9,7,'BOAT WORKS',58,1,true);
  lot(68,46,8,7,'122',71);
  for(const [x,y] of [[4,46],[9,46],[4,59],[9,62],[31,47],[58,47],[63,47]])asset('bench',x,y,2,1);
  for(const [x,y] of [[23,47],[73,48]])asset('sofa',x,y,1,2);
  for(const [x,y] of [[12,44],[21,45],[34,58],[43,60],[48,51],[56,60],[67,48],[83,63]])asset('tree',x,y);
  for(const [x,y] of [[22,54],[37,54],[61,54],[68,60]])asset('sedan',x,y,4,2);
  for(const [x,y] of [[7,49],[17,55],[7,61],[26,49],[38,60],[52,52],[60,49],[72,50],[80,56]])lights.push({x,y});
  for(const [x,y,w,h,name] of [[3,45,10,7,'CEDAR HARDWARE'],[3,58,10,6,'LUMBERYARD'],[22,46,13,6,'120 / SOUTH'],[57,46,9,7,'BOAT WORKS'],[68,46,8,7,'122 / SOUTH'],[1,45,84,20,'SOUTH LOOP']])rooms.push({x,y,w,h,name});
  const styles=['sedan','delivery','jeep','pickup'];
  const paints=['#cf5632','#d8d2b8','#64794c','#327399','#e3b038','#663b52','#44998b','#953632','#8595a6'];
  const deliveries=['PIZZA','POST','PARTS','TOOLS','FREIGHT'];
  props.filter(o=>o.kind==='sedan').forEach((o,i)=>{
   o.kind=styles[i%styles.length];o.paint=paints[i%paints.length];
   if(o.kind==='delivery')o.cargo=deliveries.shift()||'CARGO';
  });
  // One transverse barricade per district. Leave a lane or a sidewalk open.
  site.zones=[
   [[15,11,4,1],[28,13,1,4],[10,25,1,3]],
   [[36,32,4,1],[30,40,1,4],[16,37,4,1]],
   [[15,49,4,1],[36,50,4,1],[27,60,1,3]],
   [[50,12,4,1],[61,14,1,4],[79,14,1,3]]
  ];
  site.layouts=3**site.zones.length;
  site.barriers=[];
  site.batteries=[[12,6],[8,20],[5,33],[27,5],[31,7],[28,36],[26,48],[32,49],[6,60]].map(([x,y])=>({x:x+.5,y:y+.5}));
  neighborhood=site;
  for(const [id,x,y] of [[0,11,7],[1,6,21],[4,26,22],[6,32,8],[9,60,33],[10,67,16]])Object.assign(pickups[id],{x:x+.5,y:y+.5});
  for(const [type,spots] of [
   ['ammo',[[11,8],[24,6],[9,32],[29,21],[5,48],[10,60],[24,50],[39,51],[58,8],[77,7],[61,49],[74,50],[92,10]]],
   ['shotgun',[[11,49],[71,7],[70,49]]],
   ['rifle',[[25,5],[27,49],[81,10]]],
   ['nailgun',[[12,5],[7,47],[63,49]]],
   ['med',[[17,51],[38,58],[71,51]]]
  ])for(const [x,y] of spots)pickups.push({id:pickups.length,type,x:x+.5,y:y+.5});
  goals.splice(0,5,
   {...site.batteries[0],title:'Find a working car battery',location:'Search buildings and garages',action:'Take car battery'},
   {x:43.5,y:28.5,title:'Open the town gate',location:'Car park',action:'Release gate'},
   {x:95.5,y:7.5,title:'Install the battery',location:'County Auto · beyond town',action:'Install battery'},
   {x:94.5,y:10.5,title:'Board the van',location:'County Auto',action:'Enter van'});
 }
 function solid(x,y,stage=0){return terrain(x,y,stage)||!!obstacles[cell(x,y)];}
 function terrain(x,y,stage=0){
  return x<0||y<0||x>=W||y>=H||!tiles[Math.floor(x)+Math.floor(y)*W]||
   (stage<2&&x>=45&&x<47&&y>=27&&y<31);
 }
 function blocked(x,y,r=.27,stage=0){return solid(x-r,y-r,stage)||solid(x+r,y-r,stage)||solid(x-r,y+r,stage)||solid(x+r,y+r,stage);}
 function move(p,dx,dy,r=.27,stage=0){
  if(!blocked(p.x+dx,p.y,r,stage))p.x+=dx;
  if(!blocked(p.x,p.y+dy,r,stage))p.y+=dy;
 }
 function ray(x,y,a,len,stage,sight=false){
  const dx=Math.cos(a),dy=Math.sin(a),sx=dx<0?-1:1,sy=dy<0?-1:1;
  let i=Math.floor(x),j=Math.floor(y),t=0;
  const ax=1/Math.max(1e-8,Math.abs(dx)),ay=1/Math.max(1e-8,Math.abs(dy));
  let tx=(sx<0?x-i:i+1-x)*ax,ty=(sy<0?y-j:j+1-y)*ay;
  while(t<len){
   if(solid(i,j,stage)&&!(sight&&obstacles[cell(i,j)]===LOW_COVER))return t;
   if(tx<ty){i+=sx;t=tx;tx+=ax;}else{j+=sy;t=ty;ty+=ay;}
  }
  return len;
 }
 function sightRay(x,y,a,len,stage){return ray(x,y,a,len,stage,true);}
 function canSee(x,y,u,v,stage){
  const d=Math.hypot(u-x,v-y);
  return sightRay(x,y,Math.atan2(v-y,u-x),d,stage)>=d;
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
 function setRoadblocks(id){
  const n=neighborhood;
  if(!n||!Number.isInteger(id)||id<0||id>=n.layouts)throw Error('Invalid street layout');
  if(n.layout===id)return;
  const mark=([x,y,w,h],value)=>{
   for(let j=y;j<y+h;j++)obstacles.fill(value,j*W+x,j*W+x+w);
  };
  n.barriers.forEach(b=>mark(b,0));
  n.layout=id;
  n.barriers=n.zones.map((zone,i)=>zone[Math.floor(id/3**i)%3]);
  n.barriers.forEach(b=>mark(b,LOW_COVER));
  cache.clear();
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
 const safe=()=>false;
 const roll={time:.4,speed:7,cost:24,cool:1.5};
 {
  const residents=[
   ['Rosa Ortiz','Stay-at-home mom','Rosa runs the courtyard first-aid table at every block party. Her kids are already at the clubhouse. She promised to bring the neighbors.','First Aid Circle','Packed bag · Start with 2 first-aid kits','Heal yourself and nearby allies for 35 HP within 5 m. No kit required.',24],
   ['Arthur Bennett','Retired businessman','Arthur sold his hardware stores last spring. He still keeps the old splitting axe behind the till and knows which gates stick.','Axe Throw','Tool grip · Melee hits deal 55 damage','Throw 10 m for 145 damage. Recover with E to halve the remaining cooldown.',14],
   ['Nico Tran','Pizza delivery driver','Nico was three stops from clocking out when the street went dark. He knows every shortcut between the buildings.','Express Delivery','Second wind · Regenerate 22 stamina per second','Refill stamina and reset dodge cooldown for the squad within 6 m.',16],
   ['Imani Brooks','Security guard','Imani patrols Cedar Courts on nights. She knows how to release the town gate by hand.','Floodlight','Knockdown · Shoves stun for 1.5 seconds','Enemies in a 7 m flashlight cone wander for 2 seconds without attacking.',15],
   ['Priya Shah','College student visiting home','Home for break, Priya was helping her dad fix the courtyard lights. Her engineering club never tested a circuit under this much pressure.','Chain Reaction',`Expanded Backpack · Teammates press E for +${pack.rounds} ammo. Shared ${pack.cooldown}s cooldown.`,'Shock up to 4 enemies for 90 damage each. Starts within 5 m and jumps 3 m.',18]
  ];
  residents.forEach(([name,job,bio,skill,passive,desc,cool],i)=>{
   cast[i]={name,job,bio,skill,passive,desc,cool,motion:650};
  });
  dialogue.splice(0,dialogue.length,...[
   ['The kids made it out.','Mind the glass.','My car is outside.','Check the garages.','I just got home.'],
   ['Stay in the light.','Past the mailboxes.','Watch both ends.','Keep off the road.','The lamps are dying.'],
   ['Still warm.','Check the dryers.','I left my tips here.','Watch the back door.','Hear that rattling?'],
   ['Look by the desk.','Found the office.','No sign of the guard dog.','Check the shelves.','Look for a battery.'],
   ['Keep clear of the wires.','Watch the corners.','That smells expensive.','Cover the panel.','I can start this.'],
   ['Empty swings. Good.','Take the side path.','Shortcut to the lot.','Stay low.','Did that swing move?'],
   ['Back door is open.','Still smells good.','My last shift. Ever.','Check the counter.','No time to eat.'],
   ['Hold together.','Pull the release.','Gate on the right.','Cover the gate.','There’s a manual release.'],
   ['Watch the parked cars.','Stay out of the road.','Left at the mural.','Check the blind spots.','I see the lights.'],
   ['Nearly there.','Follow the paint.','Last turn.','Watch our backs.','Shop past the sign.'],
   ['Anyone seen my kids?','Keep heading east.','Delivery complete.','Past the town line.','The shop is close.'],
   ['Stay back from the lake.','I built these benches.','Ammo by the picnic table.','Check the shoreline.','I used to study here.']
  ]);
 }
 function nearestPickup(p,items,stage){
  let best=null,range=1.8;
  for(const item of items){
   const d=Math.hypot(p.x-item.x,p.y-item.y);
   if(d<range&&!crossesWall(p.x,p.y,item.x,item.y,stage)){best=item;range=d;}
  }
  return best;
 }
 return {pack,createWorld,setRoadblocks,courts,neighborhood,outroDuration:8,introDuration:18,levels,level,machinery,links,objective,passage,nearestPickup,dialogue,cast,terrain,roll,W,H,tiles,props,lights,rooms,goals,pickups,solid,blocked,move,ray,sightRay,canSee,crossesWall,cell,field,route,roomAt,safe};
 function hospital(){
 const span=54,W=span*4,H=46,tiles=new Uint8Array(W*H),obstacles=new Uint8Array(W*H);
 const rooms=[],props=[],lights=[],doors=[],dialogue=[],signs=[];
 const levels=['G','2F','3F','4F'].map((name,i)=>({name,x:i*span,w:span}));
 const level=x=>Math.floor(x/span);
 let base=0;
 function rect(x,y,w,h,t=1){for(let j=y;j<y+h;j++)tiles.fill(t,j*W+base+x,j*W+base+x+w);}
 function room(x,y,w,h,name,t,lines,role){
  rect(x,y,w,h,t);rooms.push({x:base+x,y,w,h,name,role});
  dialogue.push(lines.split('|'));lights.push({x:base+x+w/2,y:y+2});
  signs.push([base+x+w/2,y-.55,name]);
 }
 function hall(...rects){for(const a of rects)rect(...a);}
 function lock(x,y,w,h,stage,label){rect(x,y,w,h);doors.push([base+x,y,w,h,stage,label]);}
 function put(kind,...points){
  for(const [u,v,w=1,h=kind==='bed'||kind==='bench'?2:1] of points){
   const x=base+u;
   if(kind!=='blood')for(let j=v;j<v+h;j++)obstacles.fill(1,j*W+x,j*W+x+w);
   props.push({kind,x:x+w/2,y:v+h/2,w,h});
  }
 }
 // Ground: two waiting areas flank the public entrance. Triage and the
 // visitor corridor both lead to the secure passage behind reception.
 room(12,18,30,23,'MAIN LOBBY',1,"Check each other for bites.|Visiting hours are over.|The front doors just folded!|Get clear of the glass!|Elevators are out. Stairs only.",'patient');
 room(2,18,8,16,'TRIAGE',4,"I worked this desk yesterday.|No time for paperwork.|Left through triage.|Clear the cubicles.|That desk is wrecked.",'nurse');
 room(2,3,11,12,'SECURITY',3,"We need that badge.|Time to upgrade my clearance.|Grab the pass!|Take the card. East stairs.|This opens the stairwell.",'janitor');
 room(15,3,25,12,'ADMISSIONS',1,"Watch the counters.|Take a number.|East stairs, straight ahead.|Keep the aisle clear.|The card reader is on the right.",'doctor');
 room(43,3,9,12,'STAIR A',2,"Pace yourselves.|Up we go.|Two steps at a time.|Check the landing.|Imaging is above us.",'janitor');
 room(44,18,8,21,'EMERGENCY',4,"These bays are full.|Somebody call a doctor.|No way out here.|Check behind the curtains.|Stay off the cables.",'doctor');
 hall([22,41,10,3],[10,24,2,5],[5,15,4,3],[13,7,2,4],[16,15,5,3],[33,15,5,3],[42,22,2,4],[42,34,2,3]);
 lock(40,7,3,4,1,'STAFF ONLY');
 put('reception',[22,23,10,2]);put('desk',[21,21,2,3],[31,21,2,3],[25,7,7,2],[3,4,6,1],[4,21,3,1]);
 for(const x of [15,18,35,38])for(const y of [27,32,36])put('bench',[x,y]);
 put('plant',[13,19],[40,19],[20,38],[33,38],[17,5],[38,12]);
 put('vending',[13,35,1,2],[13,37,1,2]);put('kiosk',[20,26],[33,26],[19,10],[22,10]);
 put('bed',[3,25],[8,30],[45,20],[49,26],[45,30],[49,35]);
 put('cart',[48,23],[5,32],[11,12],[34,5]);put('rack',[8,5],[10,4],[11,4],[3,13]);
 put('blood',[29,38],[15,23],[25,33],[8,12],[37,10],[46,24]);
 // Second floor: a diagnostic suite with a loop around a nurses' island.
 base=span;
 room(42,3,10,10,'STAIR A / 2F',2,"Second floor.|No elevator music. Nice.|Keep moving.|Clear right.|We need the west stairs.",'janitor');
 room(22,3,18,10,'RADIOLOGY',3,"Past the scanners.|I can see right through you.|Cut around the scanner.|Watch both sides.|The magnets are off. I hope.",'doctor');
 room(3,3,17,10,'INFUSION',4,"Someone left mid-treatment.|I hate needles.|Mind the IV stands.|Between the beds.|Bags are still hanging.",'patient');
 room(13,16,29,14,'NURSES STATION',1,"Look for supplies.|No one at the desk.|We can go either way.|Cover the other aisle.|Two ways around the desk.",'nurse');
 room(44,16,8,24,'WARD 201',4,"Check those beds.|Room service!|Dead end past the beds.|Watch the curtains.|This wing is sealed.",'patient');
 room(2,16,9,14,'WARD 202',4,"Stay close.|This ward is a nightmare.|West side!|Clear each bed.|Movement on the left.",'patient');
 room(13,33,28,9,'PHARMACY',3,"Grab what you can.|Prescription for pain.|Left for the stairs.|Check behind the shelves.|Look for sealed packs.",'nurse');
 room(2,33,9,9,'STAIR B',2,"Take a breath.|One more round.|Up to surgery.|Clear above!|Third floor next.",'janitor');
 hall([40,6,2,4],[20,7,2,3],[8,13,4,3],[26,13,4,3],[46,13,4,3],[11,20,2,4],[42,22,2,4],[6,30,3,3],[17,30,4,3],[35,30,4,3],[11,36,2,4],[41,35,3,3]);
 put('scanner',[25,6,4,4],[34,6,4,4]);put('desk',[20,21,12,2],[20,23,2,3],[30,23,2,3],[25,35,8,1]);
 for(const x of [5,10,15])put('bed',[x,5],[x,10]);
 for(const y of [18,24,30,36])put('bed',[45,y],[50,y]);
 put('bed',[3,18],[8,18],[3,26],[8,26]);put('iv',[6,5],[11,10],[46,18],[49,30],[4,26]);
 for(const x of [16,21,35,39])put('shelves',[x,34,1,4]);
 put('cart',[13,28],[33,25],[39,5],[12,9]);put('blood',[24,17],[8,21],[18,39],[36,11]);
 // Third floor: scrub-in, two operating theatres and a sterile spine.
 base=2*span;
 room(2,30,11,12,'STAIR B / 3F',2,"Surgery floor.|Time to scrub in.|North from here.|Check the corners.|Find the fire release.",'janitor');
 room(2,16,11,11,'SCRUB ROOM',3,"Don't touch your face.|Clean hands. Dirty job.|Through the washroom.|Stay together.|Ignore the sinks.",'nurse');
 room(2,3,15,10,'PRE-OP',4,"Pre-op is full.|No anesthesia today.|East to the controls.|Sweep the beds.|Follow the red signs.",'patient');
 room(19,3,12,12,'FIRE CONTROL',2,"Hit the release.|Open sesame.|There! The panel!|Cover the switch.|Release the east fire door.",'janitor');
 room(16,18,15,14,'OPERATING ROOM 1',4,"Stay off the table.|The doctor is out.|Watch the lights.|Clear the theatre.|All that equipment is still on.",'doctor');
 room(34,3,18,12,'OPERATING ROOM 2',4,"Watch the instruments.|Second opinion? Run.|Through the theatre!|Push south.|That door opened.",'doctor');
 room(34,18,18,12,'SURGICAL ICU',3,"Those monitors are flat.|Bad day for a checkup.|South, past the beds.|Both lanes. Watch them.|Stay clear of the leads.",'nurse');
 room(17,34,24,8,'STERILE SUPPLY',1,"Check the supply carts.|Stock up.|Stairs to the right.|Check the aisles.|Sealed kits here.",'janitor');
 room(43,33,9,9,'STAIR C',2,"Last flight.|Still got legs?|Almost there.|Up to four.|Top floor ahead.",'nurse');
 hall([6,27,4,3],[5,13,4,3],[17,6,2,4],[13,21,3,4],[22,15,4,3],[36,15,4,3],[47,15,3,3],[36,30,4,4],[46,30,4,3],[41,36,2,4]);
 lock(31,7,3,4,2,'FIRE DOOR');
 put('sink',[3,17,7,1],[3,25,7,1]);put('bed',[4,5],[10,5],[14,10],[35,19],[41,19],[49,19],[35,26],[41,26],[49,26]);
 put('theatre',[21,23,5,3],[40,8,5,3]);put('monitor',[20,23],[45,9],[36,19],[42,19],[48,26],[48,19],[42,26]);
 put('desk',[20,11,5,1],[26,4,4,1]);put('iv',[11,5],[14,9],[41,25]);put('cart',[29,21],[37,11],[25,27],[47,23]);
 put('shelves',[20,36,5,1],[28,39,5,1]);put('blood',[7,24],[23,21],[41,11],[43,28]);
 // Fourth floor: connected laboratories, central specimen processing and isolation.
 base=3*span;
 room(41,31,11,11,'STAIR C / 4F',2,"Fourth floor.|Last stop.|This way!|Watch the lab doors.|Override is in pathology.",'janitor');
 room(22,31,17,11,'BLOOD BANK',4,"Those bags need refrigeration.|Drinks are on me.|Cut through here.|Keep the fridges clear.|Backup power is failing.",'nurse');
 room(3,31,17,11,'SPECIMEN INTAKE',1,"Do not open anything.|No samples, thanks.|Turn north.|Hold the left flank.|That's a lot of samples.",'janitor');
 room(35,4,17,24,'MICROBIOLOGY',3,"Keep your gloves on.|Something grew.|Across the lab.|Watch the benches.|The hoods are off.",'doctor');
 room(14,13,18,15,'PATHOLOGY',4,"Stay together for the override.|Let's raise the roof.|Cover the doors!|Watch every entrance.|Start the roof override.",'doctor');
 room(3,15,9,13,'ISOLATION',3,"Leave those curtains shut.|No visitors.|Don't stop here.|Watch the beds.|The locks are blinking.",'patient');
 room(14,3,18,7,'DECONTAMINATION',1,"Everybody through!|Shower later.|Left to the hatch!|Count heads.|Roof access is west.",'nurse');
 room(2,3,10,8,'ROOF ACCESS',2,"Is everyone here?|Fresh air. Finally.|Open it!|All together now.|Hatch is right there.",'janitor');
 hall([39,35,2,4],[20,35,2,4],[7,28,3,3],[24,28,4,3],[45,28,4,3],[32,17,3,4],[12,21,2,4],[12,5,2,3]);
 lock(21,10,4,3,4,'ROOF LOCK');
 put('lab',[38,8,9,2],[38,15,9,2],[38,23,9,2],[16,17,4,2],[26,22,4,2],[6,34,8,2]);
 put('shelves',[23,32,1,5],[36,36,1,5],[29,32,5,1]);put('bed',[4,17],[9,17],[4,24]);put('iv',[5,17]);
 put('sink',[26,4,5,1],[16,4,4,1]);put('cart',[16,37],[30,26],[39,13],[16,24]);put('blood',[24,32],[7,23],[43,21],[23,9]);
 const goals=[
  {x:4.5,y:11.5,title:'Recover the access card',location:'Security',action:'Take access card'},
  {x:26.5,y:7.5,title:'Release the east fire door',location:'3F / Fire control',action:'Release fire door'},
  {x:23.5,y:20.5,title:'Override the roof lock',location:'4F / Pathology',action:'Start roof override'},
  {x:23.5,y:20.5,title:'Hold off the infected',location:'Roof override',action:''},
  {x:6.5,y:6.5,title:'Get everyone onto the roof',location:'4F / Roof access',action:'Open roof hatch'}
 ];
 goals.forEach((g,i)=>g.x+=[0,2,3,3,3][i]*span);
 const links=[];
 function connect(x,y,u,v,from,to,min=1){
  for(const [a,b,tx,ty,dest] of [[x,y,u,v,to],[u,v,x,y,from]]){
   const up=a===x,action=(up?'Climb to ':'Descend to ')+dest;
   links.push({x:a+.5,y:b+.5,tx:tx+.5,ty:ty+.5,min,up,title:action,action,location:dest});
  }
 }
 connect(47,7,101,7,'Ground','2F');
 connect(60,37,114,37,'2F','3F');
 connect(155,37,209,37,'3F','4F',2);
 function objective(p,stage){
  const n=level(p.x);
  if(stage>=1&&n<2)return links[n*2];
  if(stage>=2&&n===2)return links[4];
  return goals[stage];
 }
 function passage(p,stage){
  return links.find(o=>stage>=o.min&&Math.hypot(o.x-p.x,o.y-p.y)<1.8&&!crossesWall(p.x,p.y,o.x,o.y,stage));
 }
 const pickups=[[14,21,'med'],[6,19,'ammo'],[10,9,'shotgun'],[17,8,'ammo'],[46,29,'med'],[36,9,'rifle'],[32,18,'ammo'],[94,8,'ammo'],[69,21,'med'],[79,27,'ammo'],[73,39,'ammo'],[115,20,'med'],[130,8,'ammo'],[135,29,'med'],[145,13,'ammo'],[153,25,'ammo'],[194,37,'med'],[186,24,'ammo'],[181,20,'ammo'],[204,19,'med']].map(([x,y,type],id)=>({x:x+.5,y:y+.5,type,id}));
 function solid(x,y,stage=0){return terrain(x,y,stage)||!!obstacles[cell(x,y)];}
 function terrain(x,y,stage=0){
  return x<0||y<0||x>=W||y>=H||!tiles[Math.floor(x)+Math.floor(y)*W]||
   doors.some(([u,v,w,h,min])=>stage<min&&x>=u&&x<u+w&&y>=v&&y<v+h);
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
 const safe=p=>p.x>=164&&p.x<174&&p.y>=3&&p.y<11;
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
 function nearestPickup(p,items,stage){
  let best=null,range=1.8;
  for(const item of items){
   const d=Math.hypot(p.x-item.x,p.y-item.y);
   if(d<range&&!crossesWall(p.x,p.y,item.x,item.y,stage)){best=item;range=d;}
  }
  return best;
 }
 return {createWorld,courts:false,sightRay:ray,canSee:(...args)=>!crossesWall(...args),stairSeconds:1.2,introDuration:18,endingDuration:21,levels,level,doors,signs,links,objective,passage,nearestPickup,dialogue,cast,terrain,roll,W,H,tiles,props,lights,rooms,goals,pickups,solid,blocked,move,ray,crossesWall,cell,field,route,roomAt,safe};

 }
});
