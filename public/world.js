(function(root,factory){
 const w=factory(false);if(typeof module==='object')module.exports=w;else root.WORLD=w;
})(globalThis,function createWorld(courts,lighting,run){
 'use strict';
 const clubWidth=54,clubStart=124,deckMargin=10;
 const second=clubStart+clubWidth,basement=second+clubWidth+2*deckMargin;
 const W=courts?basement+clubWidth:174,H=courts?134:46,tiles=new Uint8Array(W*H),rooms=[],props=[],lights=[];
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
 const levels=[{x:0,w:86,name:'G'},{x:86,w:44,name:'B1'},{x:130,w:44,name:'B2'}];
 const level=x=>courts?(x<clubStart?0:x<second?1:x<basement?2:3):x<86?0:x<130?1:2;
 room(89,4,12,11,'B1 / LANDING',2);
 room(89,18,15,23,'LAUNDRY');
 room(107,24,19,17,'LINEN DEPOT');
 room(111,4,15,17,'WEST STAIRS',2);
 room(133,4,14,16,'B2 / INTAKE',2);
 room(133,23,16,18,'PUMP ROOM',2);
 room(152,25,18,16,'STEAM TUNNEL',2);
 room(155,3,15,19,'GENERATOR HALL',2);
 for(const a of [[94,15,4,3],[104,32,3,4],[117,21,4,3],[139,20,4,3],[149,29,3,4],[159,22,4,3]])rect(...a,2);
 const machinery=[[92,22,3,9],[98,28,3,9],[112,29,10,3],[115,11,3,6],[137,11,6,3],[137,26,3,10],[143,31,3,7],[156,30,9,4],[161,10,3,9]];
 for(const a of machinery)rect(...a,0);
 const LOW_COVER=2; // Blocks movement and reach, but allows sight and gunfire.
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
 for(const [x,y] of [[4,30],[5,30],[6,30],[11,36],[18,5],[16,27],[23,5],[34,11],[37,37],[42,18],[79,6],[82,14]])prop('rack',x,y);
 for(const [x,y] of [[49,16],[50,24],[60,20],[64,32],[56,39],[60,7]])prop('truck',x,y);
 for(const [x,y] of [[9,10],[16,13],[18,23],[10,30],[26,21],[28,15],[37,30],[41,26],[42,35],[50,30],[59,23],[68,13]])prop('blood',x,y);
 for(const [x,y] of [[6,7],[11,11],[17,9],[17,20],[17,32],[7,34],[6,21],[25,20],[30,23],[26,33],[33,8],[25,10],[40,18],[40,36],[42,30],[50,28],[59,15],[65,23],[71,10],[80,10]])lights.push({x,y});
 for(const [x,y] of [[97,9],[96,34],[107,26],[116,37],[123,13],[145,17],[134,33],[155,38],[157,11]])prop('cart',x,y);
 for(const [x,y] of [[90,20],[91,20],[100,22],[101,22],[110,39],[111,39],[123,35],[112,9],[138,5],[144,26],[167,35],[168,35],[156,16]])prop('rack',x,y);
 for(const [x,y] of [[94,15],[96,27],[107,34],[119,18],[143,15],[142,31],[157,27],[166,10]])prop('blood',x,y);
 for(const [x,y] of [[92,7],[96,18],[91,34],[103,35],[117,34],[119,22],[122,7],[136,7],[141,21],[147,29],[154,32],[161,24],[166,14],[167,5]])lights.push({x,y});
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
   const lift=min===2,action=(lift?'Ride lift to ':'Take stairs to ')+dest;
   links.push({x:a+.5,y:b+.5,tx:tx+.5,ty:ty+.5,min,lift,title:action,action,location:dest});
  }
 }
 connect(35,5,92,7,'Ground','B1');
 connect(122,7,136,7,'B1','B2');
 connect(42,19,157,6,'Ambulance bay','B2',2);
 function objective(p,stage){
  const n=level(p.x);
  if(courts){
   const club=neighborhood.club;
   if(stage>=2&&(n||p.x<neighborhood.countyX)){
    if(n===1&&!club.powered)return club.outageKnown?club.restore:club.search;
    if(n===3)return club.powered?club.up:club.breaker;
    if(n===2){
     if(club.powered)return club.jump;
     if(!club.outageKnown)return club.inspect;
    }
    return club.forward[n];
   }
   return goals[stage];
  }
  if(stage===1&&n!==2)return links[n*2];
  if(stage>=2&&n)return links[n===1?1:5];
  return goals[stage];
 }
 function activeLink(o,stage){
  if(stage<o.min)return false;
  if(o.breaker)return !neighborhood.club.powered;
  if(o.jump)return neighborhood.club.powered;
  return true;
 }
 function passage(p,stage){
  return links.find(o=>activeLink(o,stage)&&Math.hypot(o.x-p.x,o.y-p.y)<1.8&&!crossesWall(p.x,p.y,o.x,o.y,stage));
 }
 const pickups=[[11,6,'med'],[6,20,'ammo'],[10,35,'shotgun'],[18,29,'ammo'],[25,23,'med'],[27,36,'rifle'],[32,10,'ammo'],[38,34,'med'],[42,32,'ammo'],[56,24,'ammo'],[66,15,'med'],[96,20,'ammo'],[110,35,'med'],[119,17,'ammo'],[135,17,'ammo'],[146,28,'med'],[161,27,'ammo']].map(([x,y,type],id)=>({x:x+.5,y:y+.5,type,id}));
 const pack={rounds:48,cooldown:30};
 let neighborhood=null;
 if(courts){
  tiles.fill(0);obstacles.fill(0);
  rooms.length=props.length=lights.length=links.length=machinery.length=0;
  levels.splice(0,3,{x:0,w:106,name:'CEDAR'});
  // One plan drives pavement, collision, sight lines and the minimap.
  // A run describes the shared scenery and loot, never the undiscovered battery.
  const streets=['Mural Lane','South Loop','Birch North','Birch Market','Birch South'];
  const location=run?.location??0,dy=[0,40,63,85,100][location],dx=dy?10:0;
  const countyX=85+dx;
  const site={roads:[],lots:[],water:[],drives:[],entries:[],run,streets,countyX,dx,dy};
  levels[0].w+=dx;
  rect(1,1,84,44,4);
  // Optional turning radii at the north/west and south/east ends.
  function road(x,y,w,h,start=0,end=0){
   site.roads.push({x,y,w,h,start,end});
   rect(x-1,y-1,w+2,h+2,2);
  }
  road(15,2,5,42,3.05);road(2,13,42,4,2.55,2);road(2,25,34,4,2.55);
  road(36,13,5,29);road(15,40,26,4);road(38,27,16,4);
  road(50,3,5,40,3.05);road(51,14,32,4,0,dy?2.55:0);
  road(64,3,4,21,2.55,2.55);road(50,40,13,4,0,2.55);
  for(const a of site.roads)rect(a.x,a.y,a.w,a.h,3);
  rect(45,1,2,44,0);rect(45,27,2,4,3);
  function asset(kind,x,y,w=1,h=1){
   props.push({kind,x:x+w/2,y:y+h/2,w,h});
   for(let j=y;j<y+h;j++)obstacles.fill(['mail','table','bench','sofa'].includes(kind)?LOW_COVER:1,j*W+x,j*W+x+w);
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
  // Solid facade and walkable portico. Only the main doors lead inside.
  if(dx){
   // A small public green occupies the former frontage on Mural Lane.
   rect(75,2,9,8,5);
   asset('swings',76,3,4,1);asset('slide',81,4,2,3);
   asset('bench',77,8,2,1);asset('tree',83,2);
  }
  site.clubFootprint=[[75+dx,1+dy,10,9],[85+dx,1+dy,4,5]];
  for(const section of site.clubFootprint)rect(...section,0);
  rect(75+dx,10+dy,10,3,2);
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
  for(const [x,y] of [[4,5],[4,19],[10,36],[23,4],[29,35],[57,5],[57,22],[77,21],[83+dx,10+dy]])asset('sofa',x,y,1,2);
  for(const [x,y] of [[11,4],[31,4],[70,4]])asset('bench',x,y,2,1);
  for(const [x,y] of [[4,11],[9,30],[23,11],[29,30],[57,12],[73,12],[61,18],[72,18],[81,13]])asset('mail',x,y);
  for(const [x,y] of [[2,12],[13,22],[3,42],[13,38],[21,20],[33,23],[33,37],[41,7],[43,16],[48,6],[48,35],[56,27],[58,38],[66,27],[70,26],[82,27],[63,41],[81,43],[83,20]])asset('tree',x,y);
  for(const [x,y,w,h] of [[15,6,2,4],[9,13,4,2],[16,21,2,4],[4,26,4,2],[22,15,4,2],[36,20,2,4],[41,33,2,4],[23,41,4,2],[52,8,2,4],[50,20,2,4],[56,15,4,2],[65,6,2,4],[72,14,4,2],[51,34,2,4]])asset('sedan',x,y,w,h);
  asset('swings',23,19,4,1);asset('slide',30,20,2,3);
  asset('table',58,31,2,1);asset('table',7,5,2,1);asset('table',24,34,2,1);
  for(const [x,y] of [[6,8],[17,12],[17,27],[7,34],[7,20],[25,20],[35,8],[40,28],[42,35],[50,28],[53,16],[61,33],[67,13],[80+dx,10+dy]])lights.push({x,y});
  const zones=[[2,3,12,8,'104 / CEDAR'],[15,2,5,42,'CEDAR AVE'],[2,18,11,6,'LAUNDRY'],[3,31,10,9,'GUARD OFFICE'],[34,2,10,10,'POWER COURT'],[22,18,12,6,'PLAYGROUND'],[21,31,11,8,'PIZZA SHOP'],[36,20,9,19,'CAR PARK'],[47,1,9,44,'MARKET ST'],[56,14,28,4,'MURAL LANE'],[75+dx,1+dy,10,12,'COUNTRY CLUB'],[57,29,7,7,'LAKE GAZEBO'],[21,2,13,8,'108 / CEDAR'],[56,3,7,8,'112 / MARKET'],[69,3,5,8,'114 / GARAGE'],[56,19,8,7,'116 / MURAL'],[70,19,11,6,'118 / MURAL']];
  for(const [x,y,w,h,name] of zones)rooms.push({x,y,w,h,name});
  // Keep the balcony, dumpster and County Auto on one continuous road.
  if(dx)rect(85,dy+10,10,13,4);
  rect(countyX,dy+6,20,17,4);
  road(83,dy+14,22+dx,4);rect(105+dx,dy+13,1,6,0);
  site.outbound={x:105+dx,y:14+dy,length:16};
  lot(89+dx,6+dy,14,8,'AUTO SHOP',90+dx,1,true);
  asset('van',95+dx,8+dy,2,4);asset('bench',90+dx,7+dy,2,1);asset('bench',100+dx,7+dy,2,1);
  lights.push({x:96+dx,y:10+dy},{x:87+dx,y:16+dy});
  rooms.push({x:89+dx,y:6+dy,w:14,h:8,name:'COUNTY AUTO'},{x:countyX,y:6+dy,w:20,h:17,name:'COUNTY ROAD'});
  // South loop. Keep the town fence continuous through the new blocks.
  rect(1,45,84,20,4);rect(45,45,2,20,0);
  for(const a of [[15,44,5,18],[36,44,5,18],[2,53,39,4,2.55],[16,60,24,3],
   [50,43,5,19],[50,54,33,4],[78,46,5,15,3.05],[51,60,31,3]]){
   road(...a);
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
  // South of the loop, the gate fence continues to the edge of town.
  rect(1,65,84,H-66,4);rect(45,65,2,H-66,0);
  for(const segment of [[15,61,5,70],[36,61,5,70],[50,61,5,70],[78,61,5,70],
   [2,76,39,4,2.55],[15,89,26,4],[2,103,39,4],[2,129,39,3],
   [50,77,33,4],[50,99,33,4],[50,114,33,4],[50,129,33,3],
   [3,104,4,26],[64,80,4,20],[24,106,4,24]]){
   road(...segment);
  }
  for(const r of site.roads)rect(r.x,r.y,r.w,r.h,3);
  const blocks=[
   [3,67,10,7,'124'],[22,66,8,8,'126'],[30,67,5,7,'126A'],
   [3,83,10,9,'CLINIC',-1],[22,81,11,6,'MARKET',-1],
   [22,95,8,6,'128'],[30,95,5,6,'128A'],
   [9,109,12,8,'LIBRARY',-1],[9,120,11,7,'130'],
   [29,110,6,7,'132',-1],[29,120,6,7,'132A'],
   [57,66,10,8,'134'],[69,67,7,8,'136'],
   [57,84,6,9,'138',-1],[69,83,7,7,'BAKERY',-1],
   [69,92,7,6,'CAFE'],[57,105,8,7,'140'],[65,105,5,7,'140A'],
   [71,105,5,7,'142'],[58,120,9,7,'FLORIST',-1],[69,120,7,7,'144']
  ];
  for(const [x,y,w,h,name,front=1] of blocks){
   const garage=/^\d+A$/.test(name),door=garage?x+1:x+Math.floor(w/2)-1;
   lot(x,y,w,h,name,door,front,garage);
   rooms.push({x,y,w,h,name:/^\d/.test(name)?name+' / '+(x<45?'MAPLE':'BIRCH'):name});
   const rear=front===1?y+1:y+h-2;
   if(garage)asset('bench',x+1,rear,2,1);
   else{
    asset('sofa',x+1,front===1?rear:rear-1,1,2);
    if(w>=7)asset('table',x+w-3,rear,2,1);
    asset('mail',x+(w===5?0:1),front===1?y+h:y-1);
   }
  }
  for(const [x,y] of [[29,69],[29,97],[64,107]])entry(x,y,2,2,true);
  rooms.push({x:2,y:94,w:12,h:8,name:'MAPLE GREEN'},{x:1,y:65,w:44,h:68,name:'MAPLE DISTRICT'},
   {x:47,y:65,w:38,h:68,name:'BIRCH DISTRICT'});
  rect(3,94,10,8,5);
  asset('swings',4,95,4,1);asset('slide',10,97,2,3);asset('bench',5,100,2,1);
  for(const [x,y] of [[4,74],[13,81],[4,93],[13,100],[22,118],[8,124],[34,88],[42,107],
   [48,72],[66,75],[76,91],[57,96],[61,96],[77,108],[56,122],[77,126]])asset('tree',x,y);
  for(const [x,y] of [[7,77],[25,90],[10,104],[30,130],[59,78],[71,100],[61,115],[70,130]])asset('sedan',x,y,4,2);
  for(const [x,y] of [[16,83],[37,69],[37,110],[25,120],[51,88],[79,105],[51,121]])asset('sedan',x,y,2,4);
  site.lamps=[];
  for(const x of [14,35,55,77]){
   for(const y of (x<45?[9,32,51,72,85,99,115,126]:[6,20,49,71,87,96,110,124])){
    if(!tiles[y*W+x]||obstacles[y*W+x]||site.lots.some(l=>x>=l.x&&x<l.x+l.w&&y>=l.y&&y<l.y+l.h))continue;
    const light={x:x+.5,y:y+.5};
    site.lamps.push(light);lights.push(light);
   }
  }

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
   [[50,12,4,1],[61,14,1,4],[77,14,1,4]]
  ];
  // Each storm closes a different crossing between the gate and the club.
  site.storms=[
   {barrier:[68,14,1,4],trees:[[68,18,1,11],[33,24,1,7]]},
   {barrier:[50,18,5,1],trees:[[64,25,1,7],[34,12,1,6]]},
   {barrier:[65,14,1,4],trees:[[69,21,1,8],[14,36,7,1]]}
  ];
  site.fallen=[];
  site.layouts=3**site.zones.length;
  site.barriers=[];
  site.batteries=[[12,6],[8,20],[5,33],[27,5],[31,7],[28,36],[26,48],[32,49],[6,60],[6,70],[32,69],[25,84],[32,99],[14,112],[31,124]].map(([x,y])=>({x:x+.5,y:y+.5}));
  neighborhood=site;
  pickups.splice(11);
  for(const [id,x,y] of [[0,11,7],[1,6,21],[4,26,22],[6,32,8],[9,60,33],[10,67,16]])Object.assign(pickups[id],{x:x+.5,y:y+.5});
  for(const [type,spots] of [
   ['ammo',[[11,8],[24,6],[9,32],[29,21],[5,48],[10,60],[24,50],[39,51],[58,8],[76,11],[61,49],[74,50],[92,10]]],
   ['shotgun',[[11,49],[71,7],[70,49]]],
   ['rifle',[[25,5],[27,49],[82,11]]],
   ['nailgun',[[12,5],[7,47],[63,49]]],
   ['med',[[17,51],[38,58],[71,51]]]
  ])for(const [x,y] of spots)pickups.push({id:pickups.length,type,x:x+.5,y:y+.5});
  for(const [type,sites] of [
   ['ammo',[[8,71],[26,68],[7,87],[32,98],[16,114],[18,123],[32,115],[62,70],[72,85],[60,108],[74,122]]],
   ['med',[[5,86],[28,84],[13,122],[60,90],[72,95],[62,124]]],
   ['nailgun',[[32,71],[32,122],[67,109]]],['shotgun',[[24,98],[72,73]]],['rifle',[[16,111],[73,109]]]
  ])for(const [x,y] of sites)pickups.push({id:pickups.length,x:x+.5,y:y+.5,type});
  // The county line has no walkable shoulder. Keep sight open over the barricades.
  site.closure=[[countyX,6+dy,1,6],[countyX,12+dy,1,6],[countyX,18+dy,1,5]];
  for(let y=6+dy;y<23+dy;y++)obstacles[y*W+countyX]=LOW_COVER;
  site.club={interiors:[],doors:[],fixtures:[],supplies:[],guards:[],exits:[]};
  const club=site.club;
  function floor(name,guards){
   const left=[clubStart,second,basement][club.guards.length];
   const inset=left===second?deckMargin:0,x=left+inset;
   levels.push({x:left,inset,w:clubWidth+2*inset,h:91,name});
   club.interiors.push([]);
   club.guards.push(guards.map(([u,v,uniform])=>[x+u+.5,v+.5,uniform]));
   return x;
  }
  // Each room offers two provision sites. The server selects one per run.
  function hall(x,y,w,h,name,style=1){
   room(x,y,w,h,name,style);
   club.interiors[level(x)-1].push(rooms[rooms.length-1]);
   lights.push({x:x+w/2,y:y+h/2});
   club.supplies.push([[x+1,y+1,'ammo'],[x+w-2,y+h-2,'med']].map(([i,j,type])=>{
    const item={id:pickups.length,x:i+.5,y:j+.5,type};
    pickups.push(item);return item.id;
   }));
  }
  const lowFurniture=new Set(['desk','bed','billiards','banquet','roundTable','workbench','buffet','island','pool','chair','planter','bench','couch','lounger','nightstand','dresser']);
  function fixture(kind,x,y,w,h,turn=0){
   club.fixtures.push({kind,x,y,w,h,turn});
   for(let j=y;j<y+h;j++)obstacles.fill(lowFurniture.has(kind)?LOW_COVER:1,j*W+x,j*W+x+w);
  }
  // Furnish the southern shops with the same footprint and cover rules as the club.
  for(const [kind,x,y,w,h] of [
   ['bookcase',10,111,1,3],['bookcase',19,111,1,4],['desk',12,114,3,1],
   ['rack',24,83,1,2],['rack',31,83,1,2],['buffet',71,88,2,1],
   ['cabinet',4,85,1,2],['bed',9,85,3,4],['planter',60,124,1,1],
   ['planter',64,122,1,1],['planter',63,125,1,1],['roundTable',73,94,2,2]
  ])fixture(kind,x,y,w,h);
  site.shopFixtures=club.fixtures.splice(0);
  // Record the full opening so every lane can be checked on both sides.
  function doors(base,...openings){
   for(const [x,y,w=1,h=3] of openings){
    rect(base+x,y,w,h,2);
    club.doors.push({x:base+x,y,w,h});
   }
  }
  function plants(base,...spots){
   for(const [x,y] of spots)fixture('planter',base+x,y,1,1);
  }
  const g=floor('CLUB 1F',[
   [8,19,'golfer'],[24,12,'golfer'],[41,29,'chef'],[48,9,'golfer'],[16,35,'waiter'],[30,24,'waiter']
  ]);
  hall(g+2,27,19,17,'GRAND FOYER');
  hall(g+2,2,19,24,'GYM',2);
  hall(g+22,2,30,17,'INDOOR POOL',3);
  hall(g+22,20,16,24,'DINING ROOM');
  hall(g+39,20,13,24,'KITCHEN',2);
  doors(g,[9,26,4,1],[21,9,1,4],[30,19,4,1],[38,26,1,4],[38,36,1,4]);
  fixture('desk',g+8,32,6,2);
  for(const x of [6,11,16])fixture('treadmill',g+x,7,2,5);
  fixture('weights',g+13,18,4,2);
  fixture('pool',g+30,7,14,7);
  for(const y of [24,31,38])for(const x of [25,33])fixture('banquet',g+x,y,2,2);
  fixture('range',g+49,23,2,9);fixture('island',g+44,28,2,4);
  plants(g,[2,28],[20,28],[2,43],[20,43],[22,2],[51,2],[51,18],[22,20],
   [37,20],[22,43],[37,43],[2,25],[20,25]);
  for(const x of [2,19])fixture('couch',g+x,35,2,4);
  fixture('bookcase',g+14,27,5,1);
  fixture('locker',g+7,2,8,1);
  fixture('bench',g+2,15,1,4);
  for(const x of [27,34,41])fixture('lounger',g+x,3,3,1);
  fixture('buffet',g+22,27,1,4);
  fixture('buffet',g+37,31,1,4);
  fixture('cabinet',g+44,20,5,1);
  fixture('rack',g+51,35,1,3);

  const u=floor('CLUB 2F',[
   [14,10,'businessman'],[25,5,'businesswoman'],[24,76,'guest'],
   [39,11,'businessman'],[37,39,'guest'],[45,33,'waiter']
  ]);
  hall(u+2,2,15,12,'BOARDROOM');
  hall(u+18,2,16,12,'MEETING ROOM');
  hall(u+35,2,17,12,'CONFERENCE ROOM');
  hall(u+2,15,9,29,'WEST GALLERY');
  hall(u+12,15,30,16,'GRAND BALLROOM',4);
  hall(u+43,15,9,29,'SERVICE LANDING');
  // Three reception plans, each with a west or east approach. Only the
  // ballroom connects to this suite, so the power doors still gate the wing.
  club.receptionLayouts=6;
  const reception=run?.reception??0,fromWest=reception%2===0;
  if(reception<2){
   // Adjoining suites with a connecting door at the far end of the partition.
   hall(u+12,32,14,12,'BRIDAL SALON');
   hall(u+27,32,15,12,'RECEPTION LOUNGE');
   doors(u,[fromWest?18:32,31,4,1],[26,fromWest?35:39,1,3],[fromWest?28:23,44,3,1]);
   fixture('dresser',u+13,34,3,1);
   fixture('couch',u+13,38,1,4);
   fixture('roundTable',u+17,37,2,2);
   fixture('chair',u+16,38,1,1,-1);
   fixture('chair',u+19,38,1,1,1);
   fixture('buffet',u+38,34,3,1);
   fixture('couch',u+34,41,4,1);
   fixture('roundTable',u+35,37,2,2);
   plants(u,[23,34],[40,39],[29,34]);
  }else if(reception<4){
   // Staggered doors lead across the bar into the opposite guest corridor.
   hall(u+12,32,9,12,'BRIDAL SALON');
   hall(u+22,32,10,12,'COCKTAIL BAR');
   hall(u+33,32,9,12,'RECEPTION LOUNGE');
   doors(u,[fromWest?14:37,31,3,1],[21,fromWest?39:34,1,3],
    [32,fromWest?34:39,1,3],[fromWest?34:17,44,3,1]);
   fixture('dresser',u+12,34,1,4);
   fixture('couch',u+14,40,3,1);
   fixture('roundTable',u+15,36,2,2);
   fixture('buffet',u+25,33,4,1);
   for(const x of [25,27,29])fixture('chair',u+x,35,1,1);
   fixture('couch',u+25,42,4,1);
   fixture('roundTable',u+37,36,2,2);
   fixture('couch',u+40,39,1,4);
   plants(u,[12,42],[20,32],[22,43],[31,32],[33,43],[41,34]);
  }else{
   // A long reception hall doubles back through the portrait gallery.
   hall(u+12,32,30,5,'RECEPTION LOUNGE');
   hall(u+12,38,30,6,'PORTRAIT GALLERY');
   doors(u,[fromWest?15:36,31,3,1],[fromWest?37:14,37,3,1],[fromWest?23:28,44,3,1]);
   for(const x of [19,31]){
    fixture('buffet',u+x,32,4,1);
    fixture('bench',u+x,41,3,1);
   }
   fixture('couch',u+25,36,4,1);
   plants(u,[12,32],[41,32],[12,43],[41,43],[24,38],[29,38]);
  }
  // Formal board table and a smaller conference table.
  for(const [x,width] of [[5,9],[40,5]]){
   fixture('desk',u+x,7,width,2);
   for(let col=0;col<width;col+=2){
    fixture('chair',u+x+col,6,1,1);
    fixture('chair',u+x+col,9,1,1,2);
   }
   fixture('chair',u+x-1,8,1,1,-1);
   fixture('chair',u+x+width,8,1,1,1);
  }
  // Breakout seating faces the presentation wall across a central aisle.
  fixture('whiteboard',u+23,2,6,1);
  for(const x of [21,29]){
   fixture('roundTable',u+x,7,2,2);
   fixture('chair',u+x-1,8,1,1,-1);
   fixture('chair',u+x+2,8,1,1,1);
   fixture('couch',u+x-1,10,4,1,2);
  }
  plants(u,[2,2],[16,2],[18,2],[33,2],[35,2],[51,2],[2,16],[10,29],[43,16],[51,31],
   [12,15],[41,15],[12,30],[41,30],[19,15],[36,15]);
  fixture('bookcase',u+16,5,1,4);
  fixture('bookcase',u+51,4,1,4);
  fixture('couch',u+48,6,2,4);
  fixture('couch',u+2,25,2,4);
  fixture('couch',u+50,27,2,4);
  fixture('couch',u+14,15,4,1);
  fixture('couch',u+12,25,1,4);
  fixture('couch',u+41,16,1,4);
  fixture('bookcase',u+2,32,1,3);
  fixture('bookcase',u+43,29,1,4);
  for(const x of [16,36])for(const y of [19,26])fixture('banquet',u+x,y,2,2);
  fixture('piano',u+30,15,4,2);
  // The northern meeting suite bypasses the sealed ballroom during the outage.
  doors(u,[6,14,4,1],[17,10,1,3],[34,10,1,3],[45,14,4,1]);
  club.ballroomDoors=[[11,20,1,4],[24,14,4,1],[42,22,1,4]].map(([x,y,w,h])=>({x:u+x,y,w,h}));
  // Sign centers are shared by the painted plaques and the sight check.
  for(const door of club.ballroomDoors){
   const vertical=door.w===1;
   door.sign={x:door.x+door.w/2+(vertical?(door.x<u+20?-2.9:2.9):0),y:door.y-(vertical?.5:.85)};
  }
  const west=club.ballroomDoors[0].sign;
  club.inspect={x:west.x,y:west.y+2.5,title:'Find an exit',inspect:true};
  club.outageKnown=false;
  club.ballroom=club.interiors[1].find(r=>r.name==='GRAND BALLROOM');

  const b=floor('CLUB B1',[
   [15,31,'maintenance'],[24,12,'maintenance'],[33,21,'maintenance'],
   [49,34,'maintenance'],[9,10,'maintenance'],[31,37,'maintenance']
  ]);
  hall(b+2,24,17,20,'DRY STORAGE',2);
  hall(b+2,2,17,21,'MAINTENANCE',2);
  hall(b+20,2,16,16,'SWITCHGEAR',2);
  hall(b+20,19,16,25,'TRANSFORMER ROOM',2);
  hall(b+37,2,15,20,'NORTH STORE',2);
  hall(b+37,23,15,21,'SOUTH STORE',2);
  for(const x of [6,12,41,46])fixture('crates',b+x,29,2,5);
  for(const x of [41,46])fixture('crates',b+x,9,2,5);
  for(const x of [6,13])fixture('boiler',b+x,12,3,4);
  for(const y of [7,24,32])for(const x of [22,31])fixture('panel',b+x,y,3,3);
  for(const [x,y,w,h] of [[2,5,1,5],[4,24,6,1],[18,31,1,6],[37,8,1,6],[41,2,5,1],
   [41,23,7,1],[37,39,1,5],[35,5,1,6],[20,37,1,5]])fixture('rack',b+x,y,w,h);
  fixture('workbench',b+7,2,6,1);
  fixture('workbench',b+21,43,5,1);
  fixture('locker',b+2,42,3,1);

  // Slots are numbered west to east in each row of the 3x3 south wing.
  // Each plan assigns a slot to each furnished room and closes selected
  // interior connections. The remaining doors form a connected floor.
  const plans=[
   {slots:[0,1,2,3,4,5,6,7,8],closed:['14','34','58']},
   {slots:[2,0,5,7,3,8,1,6,4],closed:['12','36','45']},
   {slots:[3,7,0,2,8,1,5,4,6],closed:['03','45','67']},
   {slots:[4,2,6,8,1,0,7,5,3],closed:['14','34','78']},
   {slots:[5,3,4,6,0,7,8,2,1],closed:['01','25','47']},
   {slots:[7,8,3,1,5,6,4,0,2],closed:['12','34','47']}
  ];
  club.wingLayouts=plans.length;
  const publicPlan=run?.firstFloor??0,servicePlan=run?.basement??0;
  function wing(base,names,style,index){
   const {slots,closed}=plans[index];
   const connected=(a,b)=>!closed.includes(String(a)+b);
   for(let i=0;i<9;i++){
    const col=i%3,row=Math.floor(i/3),x=2+17*col,y=45+15*row;
    hall(base+x,y,16,14,names[slots.indexOf(i)],style);
    if(col&&connected(i-1,i))doors(base,[x-1,y+6,1,3]);
    if(row&&connected(i-3,i))doors(base,[x+6,y-1,4,1]);
   }
   // Translate the original furnishing coordinates with their room. This
   // also moves that room's guard, stair landing or breaker interaction.
   function point(x,y){
    const col=Math.floor((x-2)/17),row=Math.floor((y-45)/15);
    const slot=slots[row*3+col];
    return [x+17*(slot%3-col),y+15*(Math.floor(slot/3)-row)];
   }
   function put(kind,x,y,...size){
    const [i,j]=point(x,y);
    fixture(kind,base+i,j,...size);
   }
   return {point,put};
  }
  const lobby=wing(g,['GRAND ATRIUM','PALM LOUNGE','TEA ROOM','READING ROOM','BILLIARDS','WINE BAR',
   'PRO SHOP','MEMBERS HALL','SUN ROOM'],1,publicPlan);
  // The kitchen is never the only way into the guest areas.
  if(publicPlan!==3&&publicPlan!==5)doors(g,[9,44,4,1]);
  if(publicPlan!==1&&publicPlan!==4)doors(g,[26,44,4,1]);
  if(publicPlan===3||publicPlan===4)doors(g,[21,40,1,3]);
  if(publicPlan===2||publicPlan===5)doors(g,[21,22,1,3]);
  for(const [x,y] of [[3,47],[16,47],[3,57],[24,48],[30,48],[20,56],[34,56],[42,77],[47,76]])
   lobby.put('planter',x,y,1,1);
  lobby.put('couch',4,51,2,4);lobby.put('desk',13,51,3,2);
  for(const x of [21,29]){
   lobby.put('couch',x,49,4,1);lobby.put('couch',x,54,4,1);
   lobby.put('roundTable',x+1,51,2,2);
  }
  for(const x of [39,46])for(const y of [48,54]){
   lobby.put('roundTable',x,y,2,2);
   for(const d of [-1,2])lobby.put('chair',x+d,y+1,1,1,d<0?-1:1);
  }
  for(const x of [3,14]){
   lobby.put('bookcase',x===3?4:x,63,2,5);lobby.put('desk',x,70,3,1);
   lobby.put('chair',x+1,71,1,1);
  }
  for(const x of [21,29])for(const y of [63,69])lobby.put('billiards',x,y,4,2);
  lobby.put('buffet',47,63,2,8);
  for(const y of [63,69])lobby.put('cabinet',51,y,1,3);
  for(const y of [64,66,68,70])lobby.put('chair',46,y,1,1,1);
  lobby.put('piano',38,62,4,2);lobby.put('couch',38,70,4,1);
  for(const x of [4,13])lobby.put('rack',x,78,2,6);
  lobby.put('desk',8,86,4,1);
  for(const x of [22,30])for(const y of [78,84])lobby.put('bench',x,y,3,1);
  lobby.put('piano',25,77,4,2);
  for(const x of [38,43,48])for(const y of [79,85])lobby.put('lounger',x,y,3,1);

  // Each bedroom is a destination off a corridor. Only the selected room opens outside.
  hall(u+22,45,10,15,'GUEST GALLERY',2);
  hall(u+22,61,10,9,'GUEST LIBRARY');
  hall(u+22,71,10,11,'GUEST BEDROOM 202');
  doors(u,[25,60,4,1],[25,70,3,1]);
  plants(u,[22,48],[31,48],[22,58],[31,58]);
  fixture('bench',u+23,55,2,1);
  fixture('bench',u+29,55,2,1);
  fixture('bookcase',u+22,62,1,6);
  fixture('bookcase',u+31,62,1,6);
  fixture('couch',u+29,64,1,4);
  fixture('bed',u+28,74,3,4);
  fixture('nightstand',u+27,74,1,1);
  fixture('dresser',u+22,80,3,1);
  for(const west of [true,false]){
   const x=west?2:39,aisle=west?16:33;
   hall(u+aisle,45,5,44,west?'WEST GUEST HALL':'EAST GUEST HALL',2);
   doors(u,[west?21:32,51,1,4]);
   for(let i=0;i<3;i++){
    const y=45+i*15,number=(west?[201,203,204]:[205,206,207])[i];
    hall(u+x,y,13,14,'GUEST BEDROOM '+number);
    doors(u,[west?15:38,y+5,1,3]);
    const bed=x+(west?2:8);
    fixture('bed',u+bed,y+4,3,4);
    fixture('nightstand',u+bed-1,y+4,1,1);
    fixture('dresser',u+x+5,y+2,3,1);
    fixture('couch',u+x+5,y+11,3,1);
    plants(u,[x+2,y+11],[x+10,y+2]);
   }
  }

  const service=wing(b,['PARTS STORE','GENERATOR HALL','LAUNDRY','WORKSHOP','PIPE GALLERY','COLD STORE',
   'ARCHIVES','PUMP ROOM','SERVICE BAY'],2,servicePlan);
  // Vary access from the landing, the storage rooms and the utility corridor.
  doors(b,[19,7,1,4],[26,18,4,1],[36,34,1,4]);
  doors(b,servicePlan%2?[19,27,1,3]:[11,23,4,1]);
  doors(b,[[36,19,1,3],[36,14,1,3],[48,22,3,1]][servicePlan%3]);
  const entrances=[[9,29,43],[9,43],[29,43],[9,29],[43],[9]];
  for(const x of entrances[servicePlan])doors(b,[x,44,4,1]);
  for(const x of [4,13,38,47])for(const y of [48,54,63,69,78,84]){
   service.put(x<19?(y<60?'crates':y<75?'workbench':'rack'):(y<60?'locker':y<75?'rack':'crates'),x,y,3,2);
  }
  for(const x of [21,30])for(const y of [48,54,63,69,78,84]){
   service.put(y<60?'panel':'boiler',x,y,3,3);
  }
  for(const [base,x,y,uniform] of [[g,26,52,'waiter'],[g,10,66,'golfer'],[g,43,82,'guest'],
   [u,11,52,'guest'],[u,41,67,'businesswoman'],[u,41,83,'guest'],
   [b,10,51,'maintenance'],[b,26,67,'maintenance'],[b,44,81,'maintenance']]){
   const [i,j]=base===g?lobby.point(x,y):base===b?service.point(x,y):[x,y];
   club.guards[level(base)-1].push([base+i+.5,j+.5,uniform]);
  }


  function passagePair(x,y,tx,ty,title,back,stairs=false){
   for(const [i,j,a,d,action] of [[x,y,tx,ty,title],[tx,ty,x,y,back]])
    links.push({x:i+.5,y:j+.5,tx:a+.5,ty:d+.5,min:2,stairs,action,title:action,location:action});
  }
  passagePair(79+dx,10+dy,g+11,41,'Enter Country Club','Return to Cedar Courts');
  const [ax,ay]=lobby.point(10,54);
  passagePair(g+ax,ay,u+6,40,'Up to the west gallery','Down to the Grand Atrium',true);
  passagePair(u+47,37,b+8,40,'Take service stairs to B1','Return to 2F landing',true);
  // Guard the back and both sides. Leave a three-tile opening facing south.
  for(const stair of links.filter(o=>o.stairs)){
   const x=Math.floor(stair.x),y=Math.floor(stair.y);
   for(let j=-3;j<=1;j++)for(let i=-2;i<=2;i++){
    if(j===-3||Math.abs(i)===2)obstacles[(y+j)*W+x+i]=LOW_COVER;
   }
  }
  links[4].title='Find the main breaker in B1';
  // Keep the next stairway as the route target without revealing the outage.
  club.search={...links[2],title:club.inspect.title};
  club.restore={...links[2],title:links[4].title};
  // The only route beyond the barricades is a one-way drop from 2F.
  club.powered=false;
  // Place the glass door on the selected bedroom's outside wall. The
  // same six-tile deck faces west, south or east, with its jump at the rail.
  club.guestRooms=club.interiors[1].filter(r=>r.name.startsWith('GUEST BEDROOM '));
  const suite=club.exitRoom=club.guestRooms[run?.balcony??0];
  const side=suite.x===u+2?-1:suite.x===u+39?1:0;
  const doorX=side<0?suite.x-1:side>0?suite.x+suite.w:suite.x+3;
  const doorY=side?suite.y+8:suite.y+suite.h;
  club.glass={x:doorX,y:doorY,w:side?1:3,h:side?3:1};
  club.powerDoors=[...club.ballroomDoors,club.glass];
  club.doorSlides=club.powerDoors.map(()=>0);
  club.doorCells=new Set();
  for(const d of club.powerDoors)for(let y=d.y;y<d.y+d.h;y++)for(let x=d.x;x<d.x+d.w;x++)club.doorCells.add(y*W+x);
  club.exitNumber=suite.name.slice(-3);
  club.balcony={x:side?doorX+(side<0?-6:1):doorX-3,y:side?doorY-3:doorY+1,
   w:side?6:9,h:side?9:6,side,name:'ROOM '+club.exitNumber+' BALCONY'};
  const deck=club.balcony;
  rect(deck.x,deck.y,deck.w,deck.h,2);
  rooms.push(deck);
  club.interiors[1].push(deck);
  club.up=links[5];
  // B1 interaction points, one per room except the stair landing. The
  // cabinet occupies the tile two rows south of its interaction point.
  club.breakerSites=[[27,40],[5,17],[27,11],[44,15],[49,37]];
  for(const y of [54,69,84])for(const x of [8,25,42])club.breakerSites.push(service.point(x,y));
  const [bx,by]=club.breakerSites[run?.breaker??0];
  club.breaker={x:b+bx+.5,y:by+.5,min:2,breaker:true,title:'Find the main breaker in B1',action:'Restore club power'};
  obstacles[b+bx+(by+2)*W]=1;
  // The filled center is a walkable landing. High sides and the back rim
  // keep the survivor on the pile until they step off the street-facing lip.
  site.dumpster={x:87.5+dx,y:7.5+dy};
  for(const [dx,dy] of [[-1,-1],[0,-1],[1,-1],[-1,0],[1,0]]){
   const {x,y}=site.dumpster;
   obstacles[Math.floor(y+dy)*W+Math.floor(x+dx)]=LOW_COVER;
  }
  club.jump={x:deck.x+deck.w/2+side*2.5,y:deck.y+(side?4.5:5.5),tx:site.dumpster.x,ty:site.dumpster.y,min:2,jump:true,title:'Find the balcony exit',action:'Jump!'};
  links.push(club.breaker,club.jump);
  club.forward=[links[0],links[2],links[4],club.breaker,club.up,club.jump];
  goals.splice(0,5,
   {...site.batteries[0],title:'Find a working car battery',location:'Search buildings and garages',action:'Take car battery'},
   {x:43.5,y:28.5,title:'Open the town gate',location:'Car park',action:'Release gate'},
   {x:95.5+dx,y:7.5+dy,title:'Install the battery',location:'County Auto · beyond town',action:'Install battery'},
   {x:94.5+dx,y:10.5+dy,title:'Board the van',location:'County Auto',action:'Enter van'});
 }
 function solid(x,y,stage=0){return terrain(x,y,stage)||!!obstacles[cell(x,y)];}
 function terrain(x,y,stage=0){
  return x<0||y<0||x>=W||y>=H||!tiles[Math.floor(x)+Math.floor(y)*W]||
   (!courts&&stage<1&&y>=13&&y<16&&x>=27&&x<30)||(stage<(courts?2:4)&&x>=45&&x<47&&y>=27&&y<31);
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
 function field(x,y,stage,automatic=false){
  // Plan a survivor's approach through powered sensors. Enemy paths use
  // the physical gap, so they cannot navigate through a closed panel.
  const doors=automatic&&neighborhood?.club.powered?neighborhood.club.doorCells:null;
  const goal=cell(x,y),key=goal+(stage+(doors?10:0))*W*H;
  if(cache.has(key))return cache.get(key);
  const q=new Uint16Array(W*H),d=new Int16Array(W*H).fill(-1);
  q[0]=goal;d[goal]=0;
  for(let h=0,n=1;h<n;h++){
   const i=q[h];
   for(const j of [i+1,i-1,i+W,i-W])if(d[j]===-1&&(doors?.has(j)||!solid(j%W,Math.floor(j/W),stage))){d[j]=d[i]+1;q[n++]=j;}
  }
  if(cache.size>48)cache.clear();cache.set(key,d);return d;
 }
 // Glass thresholds open from the center out. The cached floor
 // stays intact while the collision and sight grid follow the moving leaves.
 function setDoorSlide(index,slide,force=false){
  const club=neighborhood.club,d=club.powerDoors[index],width=Math.max(d.w,d.h);
  const opening=v=>v>=.95?width:v>=.45?width-2:0;
  const previous=opening(club.doorSlides[index]);
  club.doorSlides[index]=slide;
  const lanes=opening(slide);
  if(!force&&lanes===previous)return;
  for(let i=0;i<width;i++){
   const x=d.x+(d.w===1?0:i),y=d.y+(d.h===1?0:i);
   obstacles[cell(x,y)]=club.powered&&Math.abs(i-(width-1)/2)>=lanes/2?1:0;
  }
  cache.clear();
 }
 function setClubPower(on){
  const club=neighborhood?.club;
  if(!club||club.powered===on)return;
  club.powered=on;
  club.powerDoors.forEach((_,i)=>setDoorSlide(i,0,true));
  for(const door of club.powerDoors){
   if(on)club.doors.push(door);
   else club.doors.splice(club.doors.indexOf(door),1);
   rect(door.x,door.y,door.w,door.h,on?2:0);
  }
  cache.clear();
 }
 function setRoadblocks(id){
  const n=neighborhood;
  if(!n||!Number.isInteger(id)||id<0||id>=n.layouts)throw Error('Invalid street layout');
  if(n.layout===id)return;
  const mark=([x,y,w,h],value)=>{
   for(let j=y;j<y+h;j++)obstacles.fill(value,j*W+x,j*W+x+w);
  };
  for(const b of [...n.barriers,...n.fallen])mark(b,0);
  n.layout=id;
  n.barriers=n.zones.map((zone,i)=>zone[Math.floor(id/3**i)%3]);
  const storm=n.storms[id%n.storms.length];
  n.barriers.push(storm.barrier);
  // Additional detours span the long north-south avenues, leaving alternate streets open.
  const south=[
   [[14,73,7,1],[35,85,7,1],[14,98,7,1]],
   [[35,119,7,1],[23,103,1,4],[24,116,4,1]],
   [[49,68,7,1],[49,94,7,1],[49,109,7,1]],
   [[77,74,7,1],[77,94,7,1],[77,112,7,1]]
  ].map((choices,i)=>choices[Math.floor(id/3**i)%3]);
  n.barriers.push(south[0],south[3]);
  n.fallen=[...storm.trees,south[1],south[2]];
  for(const b of [...n.barriers,...n.fallen])mark(b,LOW_COVER);
  cache.clear();
 }
 function route(p,goal,stage,max=180){
  const d=field(goal.x,goal.y,stage,goal.jump),path=[];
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
  ["That's the backup unit.","Let's wake the dead. Again.","There's our ride back up.","Cover the entrance.","That lift runs on emergency power."]
 );
 if(courts){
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
 // Each doorway changes visibility at its midpoint, including garage side doors.
 function roofAt(x,y){
  if(!neighborhood)return null;
  if(x>=clubStart){
   const club=neighborhood.club;
   const floor=club.interiors[level(x)-1];
   if(!floor)return null;
   // A doorway spans a wall tile. Assign each half to the adjacent room
   // so a viewer crossing slowly never loses both rooms together.
   if(tiles[cell(x,y)]===2){
    const door=club.doors.find(d=>x>=d.x&&x<d.x+d.w&&y>=d.y&&y<d.y+d.h);
    if(door){
     if(door.w===1)x+=x<door.x+.5?-1:1;
     else y+=y<door.y+.5?-1:1;
    }
   }
   return floor.find(r=>x>=r.x&&x<r.x+r.w&&y>=r.y&&y<r.y+r.h)||null;
  }
  for(const l of neighborhood.lots){
   if(x>=l.x+.5&&x<l.x+l.w-.5&&y>=l.y+.5&&y<l.y+l.h-.5)return l;
  }
  return null;
 }
 function covered(viewer,item){
  const roof=roofAt(item.x,item.y);
  return !!roof&&roof!==roofAt(viewer.x,viewer.y);
 }
 // Shared by the host's discovery checks and the client's visibility mask.
 // Keep the night profile for future unpowered rooms and time-of-day changes.
 const profiles={
  day:{daylight:true,near:16,range:16,halfAngle:0},
  night:{daylight:false,near:3.5*Math.SQRT2,range:12,halfAngle:32*Math.PI/180}
 };
 const sightCone=courts?(lighting==='night'?profiles.night:profiles.day):{daylight:false,near:0,range:12,halfAngle:.468};
 function sightAt(x){
  return courts&&level(x)&&!neighborhood.club.powered?profiles.night:sightCone;
 }
 function inPlayerSight(viewer,angle,x,y,stage){
  const sightCone=sightAt(viewer.x);
  const dx=x-viewer.x,dy=y-viewer.y,d=Math.hypot(dx,dy);
  const ahead=!sightCone.daylight&&d<=sightCone.range&&dx*Math.cos(angle)+dy*Math.sin(angle)>=d*Math.cos(sightCone.halfAngle);
  return (d<=sightCone.near||ahead)&&canSee(viewer.x,viewer.y,x,y,stage);
 }
 function nearestPickup(p,items,stage){
  let best=null,range=1.8;
  for(const item of items){
   const d=Math.hypot(p.x-item.x,p.y-item.y);
   if(d<range&&!covered(p,item)&&!crossesWall(p.x,p.y,item.x,item.y,stage)){best=item;range=d;}
  }
  return best;
 }
 // Use identical tile choices on the host and on each client, including reconnects.
 if(courts&&run){
  setRoadblocks(run.layout);
  let seed=run.seed;
  function pick(length){
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   return Math.floor(seed/4294967296*length);
  }
  const reserved=[...links,...goals,...neighborhood.batteries];
  const outdoor=pickups.filter(o=>!level(o.x));
  function choose(item,spots){
   const i=pick(spots.length),spot=spots[i];
   if(!spot)throw Error('No free pickup location for '+item.id);
   Object.assign(item,spot);
   reserved.push(spot);
  }
  function clear(x,y){
   return !blocked(x,y,.3,2)&&reserved.every(o=>Math.abs(o.x-x)>=2||Math.abs(o.y-y)>=2);
  }
  // Keep a mix of supplies in each district, with a bias toward searching interiors.
  const pools=new Map();
  for(const item of outdoor){
   const shop=item.x>=85,left=item.x<45;
   const key=shop?'shop':(left?'west':'east')+Math.floor(item.y/33);
   if(!pools.has(key)){
    const homes=[],outside=[],start=shop?neighborhood.dy+7:Math.floor(item.y/33)*33;
    for(let j=start;j<start+(shop?6:33);j++){
     for(let i=shop?neighborhood.countyX+5:left?2:48;i<(shop?neighborhood.countyX+17:left?44:84);i++){
      const x=i+.5,y=j+.5;
      if(!clear(x,y)||neighborhood.entries.some(e=>x>e.x-1&&x<e.x+e.w+1&&y>e.y-1&&y<e.y+e.h+1))continue;
      const roof=roofAt(x,y);
      if(roof)homes.push({x,y});
      else if(!shop&&tiles[cell(x,y)]!==3)outside.push({x,y});
     }
    }
    pools.set(key,{homes,outside});
   }
   const {homes,outside}=pools.get(key);
   const indoor=shop||pick(4)!==0;
   const free=({x,y})=>clear(x,y);
   const preferred=(indoor?homes:outside).filter(free);
   choose(item,preferred.length?preferred:(indoor?outside:homes).filter(free));
  }
  const guards=neighborhood.club.guards.flat();
  for(const ids of neighborhood.club.supplies){
   const r=roofAt(pickups[ids[0]].x,pickups[ids[0]].y);
   const options=[];
   for(let y=r.y+1.5;y<r.y+r.h-1;y++)for(let x=r.x+1.5;x<r.x+r.w-1;x++){
    if(clear(x,y)&&!guards.some(([i,j])=>x===i&&y===j))options.push({x,y});
   }
   for(const id of ids)choose(pickups[id],options.filter(({x,y})=>clear(x,y)));
  }
 }
 return {setClubPower,setDoorSlide,activeLink,sightAt,roofAt,covered,sightCone,inPlayerSight,pack,createWorld,setRoadblocks,courts,neighborhood,outroDuration:8,introDuration:18,levels,level,machinery,links,objective,passage,nearestPickup,dialogue,cast,terrain,roll,W,H,tiles,props,lights,rooms,goals,pickups,solid,blocked,move,ray,sightRay,canSee,crossesWall,cell,field,route,roomAt,safe};
});
