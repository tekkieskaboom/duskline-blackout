(function(root,factory){
 const w=factory();if(typeof module==='object')module.exports=w;else root.WORLD=w;
})(globalThis,function(){
 'use strict';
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
 return {stairSeconds:1.2,introDuration:18,endingDuration:21,levels,level,doors,signs,links,objective,passage,nearestPickup,dialogue,cast,terrain,roll,W,H,tiles,props,lights,rooms,goals,pickups,solid,blocked,move,ray,crossesWall,cell,field,route,roomAt,safe};
});
