'use strict';
const $=id=>document.getElementById(id), audio=DuskAudio;
let world=WORLD;
const lobby=$('lobby'),game=$('game'),view=$('view'),ctx=view.getContext('2d'),map=$('minimap'),mctx=map.getContext('2d');
let ws=null,roomCode='',name='',token='',myId=0,state=null,latestLobby=null,lastEvent=0,active=false,noticeUntil=0,pressed=new Set(),mouse={x:0,y:0,fire:false},aim=0,playerVisual=new Map(),zVisual=new Map(),fx=[],camera={x:24,y:19},scale=1,cw=1000,ch=650,frameAt=performance.now(),joined=false,retry=null,intentional=false;
const match=location.hash.match(/(?:^#|&)code=([a-f0-9]{16})/i);if(match)$('code').value=match[1].toUpperCase();
try{$('name').value=localStorage.getItem('dusk-name')||'';}catch{}
function status(t){$('entry-status').textContent=t;$('lobby-status').textContent=t;}
function send(type,extra={}){if(ws&&ws.readyState===1)ws.send(JSON.stringify({type,...extra}));}
function startConnect(){if(ws&&ws.readyState<2)return;const protocol=location.protocol==='https:'?'wss:':'ws:';ws=new WebSocket(protocol+'//'+location.host+'/socket');status('Connecting to the private room.');$('connection').textContent='CONNECTING';ws.onopen=()=>send('join',{name,code:roomCode,token});ws.onmessage=e=>{let m;try{m=JSON.parse(e.data);}catch{return;}handle(m);};ws.onerror=()=>status('Could not connect. Check that the host is still running.');ws.onclose=()=>{audio.setConnected(false);$('connection').textContent='DISCONNECTED';mouse.fire=false;pressed.clear();if(!intentional&&joined){if(active)notify('Connection lost - reconnecting to the same session.');retry=setTimeout(startConnect,2500);}else if(!intentional)status('Disconnected. Enter the room again.');};}
$('join-form').addEventListener('submit',e=>{e.preventDefault();roomCode=$('code').value.trim().toUpperCase();name=$('name').value.trim();if(!/^[A-F0-9]{16}$/.test(roomCode)){status('Enter the full 16-character room code.');return;}if(!name){status('Enter a player name.');return;}audio.init();try{localStorage.setItem('dusk-name',name);token=sessionStorage.getItem('dusk-token-'+roomCode)||'';}catch{}intentional=false;startConnect();});
// The server owns the clock. Reconnecting clients jump to the current panel.
const courtsOpening=[
 {at:0,caption:'Cedar Courts  /  8:47 PM',lines:[[.4,'Nico','One large pepperoni for 104?'],[2.6,'Rosa','Get inside. Lock it.']]},
 {at:5,caption:'Market Street',sound:'ZZZT!',lines:[[.3,'Priya','There goes the whole block.'],[2.5,'Imani','County Auto has a van.']]},
 {at:10,caption:'Block A  /  Ground floor',sound:'CRASH!',lines:[[.5,'Arthur','That was the lobby window.']]},
 {at:13,caption:'Emergency channel  /  County Auto',lines:[[.2,'Rosa','What’s wrong with the van?'],[2.6,'Imani','Dead battery. Check the garages.']]}
];
function skyline(page){
 const c=$('skyline').getContext('2d'),sky=c.createLinearGradient(0,0,0,320);
 sky.addColorStop(0,'#252445');sky.addColorStop(1,page===2?'#cb3226':'#ed8954');
 box(c,0,0,640,360,sky);oval(c,425-page*52,102,42,42,'#ffe5ab');
 for(let i=0;i<18;i++)box(c,i*40,130+(i*53)%107,43,230,'#503845');
 for(let i=0;i<6;i++){
  const x=i*130-80-page*15,y=36+(i*89+page*13)%125;
  box(c,x,y,114,360,'#191c29');box(c,x-3,y,120,7,'#101521');
  for(let j=0;j<7;j++)for(let k=0;k<4;k++){
   const lit=page===0&&(j*3+k+i)%4;
   box(c,x+9+k*26,y+16+j*32,15,20,lit?'#eeb875':'#323649');
   box(c,x+9+k*26,y+25+j*32,15,2,'#111722');
  }
 }
 for(let i=0;i<3;i++)line(c,0,30+i*8,640,165+i*6,'#10121c',3);
 box(c,0,304,640,56,'#10131b');
 for(let i=0;i<5;i++)c.drawImage(Figures(i,.4,2+i,'','pistol',0,false,0,true),95+i*76,205,138,138);
}
const opening=[
 {at:0,caption:'Mercy General Lobby  /  02:13 AM',lines:[[0.4,'Mara','Hold still. I just stitched that.'],[2.6,'Cal','Good. Now do the door.']]},
 {at:5,caption:'The last working circuit',sound:'ZZZT!',lines:[[0.3,'June','Theo? Why did the lights go out?'],[2.5,'Theo','Main feed blew. The elevators are dead.']]},
 {at:10,caption:'',sound:'KRAK!',lines:[]},
 {at:13,caption:'Main lobby  /  Barricade breached',lines:[[0.2,'Leon','Front doors are gone! Take the stairs!'],[2.6,'Mara','Get to the roof! They can see us up there!']]}
];
const ending=[
 {at:0,caption:'Mercy General  /  Rooftop',lines:[[.5,'Leon','Shut it! Get something through the handles.'],[2.9,'Cal','I got it. Go flag somebody down.']]},
 {at:5,caption:'',lines:[[.5,'June','Mara? Come look.'],[2.8,'Mara','Where are all the sirens?']]},
 {at:10,caption:'',lines:[[2,'Theo','That blacktop down there... it\'s moving.']]},
 {at:15,caption:'',lines:[[.5,'Leon','I thought it was just the hospital.']]}
];
let panel=-1,bubble=-1;
$('skip-all').onchange=()=>send('cutscenes',{skip:$('skip-all').checked});
$('skip-now').onclick=()=>send('skipScene');
// Project the road, shoulders and van in the same moving camera space.
let departureAt=null;
function departure(now){
 const c=$('skyline').getContext('2d');
 const t=Math.min(world.outroDuration,Math.max(0,(now-departureAt)/1000));
 const u=t/world.outroDuration,rise=u*u*(3-2*u);
 const distance=8*(t-1.4*(1-Math.exp(-t/1.4)));
 const eye=3.2+4.2*rise,horizon=130-33*rise,fork=78-distance;
 const scale=z=>335/z,ground=z=>horizon+eye*scale(z);
 function poly(col,...pts){
  c.fillStyle=col;c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);c.closePath();c.fill();
 }
 function band(y,h,a,b){
  const g=c.createLinearGradient(0,y,0,y+h);g.addColorStop(0,a);g.addColorStop(1,b);box(c,0,y,640,h,g);
 }
 c.save();
 band(0,horizon,'#211b46','#ff9b55');
 glow(c,449,85,109,'#ff7837ab');oval(c,449,84,28,28,'#ffdc91');
 for(let i=0;i<18;i++)box(c,(i*173+40)%640,39+i*23%52,20+i*13%88,1+i%3,'#ffc09a46');
 for(let j=0;j<3;j++){
  const ridge=[];
  for(let x=-10;x<=650;x+=10)ridge.push([x,horizon-23+12*j+9*Math.sin(x*.018+j*4)+5*Math.cos(x*.047+j)]);
  poly(['#925467','#543e59','#302e42'][j],[0,170],...ridge,[640,170]);
 }
 band(horizon,360-horizon,'#493944','#171b25');
 const roadX=(z,side)=>side*Math.max(0,z-fork)*.7;
 function strip(side,a,b,l,r,color){
  const x=(z,k)=>320+(roadX(z,side)+k)*scale(z);
  poly(color,[x(a,l),ground(a)],[x(a,r),ground(a)],[x(b,r),ground(b)],[x(b,l),ground(b)]);
 }
 for(const side of [0,-1,1]){
  const a=side?fork:2,b=side?400:fork;
  strip(side,a,b,-4.2,4.2,'#796054');
  strip(side,a,b,-3.68,3.68,'#303342');
  for(const k of [-3.5,3.4])strip(side,a,b,k,k+.1,'#e1cab3');
  for(let z=6-distance;z<b;z+=6){
   if(z+2.7>a)strip(side,Math.max(z,a),Math.min(z+2.7,b),-.08,.08,'#f9be57');
  }
 }
 // Silhouettes and reflectors pass at different speeds as the camera rises.
 for(let i=35;i>=1;i--)for(const side of [-1,1]){
  const z=i*6+(side>0?3:0)-distance;
  if(z<3)continue;
  const s=scale(z),y=ground(z),x=320+(roadX(z,side)+side*(6.7+i%3))*s;
  c.save();c.translate(x,y);c.scale(s,s);
  if(i<6){
   box(c,-2,-4,4,4,'#211f30');poly('#141726',[-2.5,-4],[0,-5.7],[2.5,-4]);
   for(const k of [-1.5,.7])box(c,k,-3,.75,1,'#e0854c');
  }else{
   const h=3+(i*7%5)*.7;
   box(c,-.15,-h,.3,h,'#131623');
   for(let k=0;k<3;k++)poly(k===0?'#252337':'#141b28',[-1.1-k*.25,-h*.58+k*.75],[0,-h+k*.84],[1.1+k*.25,-h*.58+k*.75]);
  }
  c.restore();
  const post=320+(roadX(z,side)+side*4.35)*s;
  box(c,post,y-.7*s,.11*s,.7*s,'#b19a81');box(c,post,y-.69*s,.12*s,.18*s,'#ffb747');
 }
 // Last sign at the city limit.
 const signZ=23-distance;
 if(signZ>3){
  c.save();c.translate(320-5.9*scale(signZ),ground(signZ));c.scale(scale(signZ)/40,scale(signZ)/40);
  for(const x of [-48,48])box(c,x,-99,5,99,'#827870');
  box(c,-85,-129,170,62,'#e5ddbd');box(c,-82,-126,164,56,'#21524e');
  label(c,'LEAVING',0,-106,13,'#ffe3aa');label(c,'CEDAR COURTS',0,-82,19,'#ffedd4');c.restore();
 }
 const island=fork+9;
 c.save();c.translate(320,ground(island));c.scale(scale(island)/35,scale(island)/35);
 box(c,-3,-102,6,102,'#aaa39a');
 for(const side of [-1,1]){
  c.save();c.scale(side,1);box(c,2,-109,90,36,'#f4e9bc');box(c,5,-106,84,30,'#184d4d');
  box(c,17,-94,51,6,'#fff6dc');poly('#fff6dc',[60,-103],[78,-91],[60,-79]);c.restore();
 }
 c.restore();
 // Rear barn doors, corrugated roof and tail lamps match the gold escape van.
 const z=6.1+5.7*rise,s=scale(z),top=ground(z)-2.42*s,back=ground(z);
 const roof=horizon+(eye-2.42)*scale(z+4.6),half=1.14*s;
 const cx=320+Math.sin(distance*.14)*3;
 oval(c,cx,back-.07*s,half*1.25,.24*s,'#0b1021bf');
 poly('#d8bb83',[cx-half,top],[cx+half,top],[cx+half*.75,roof],[cx-half*.75,roof]);
 for(let j=-3;j<=3;j++)line(c,cx+j*s*.27,top,cx+j*s*.2,roof,'#ae885b',s*.035);
 c.save();c.translate(cx,back);c.scale(s,s);
 for(const side of [-1,1]){
  box(c,side*.86-.16,-.64,.32,.64,'#10121b');
  box(c,side*1.2-.1,-1.94,.2,.34,'#161724');
 }
 c.translate(0,.012*Math.sin(distance*2));
 box(c,-1.14,-2.42,2.28,2.12,'#d99032');box(c,-1.09,-2.35,2.18,1.88,'#f2b94f');
 for(const x of [-.96,.06]){
  box(c,x,-2.16,.9,.84,'#151e31');box(c,x+.05,-2.1,.8,.12,'#73506a');
  box(c,x,-1.22,.9,.055,'#fff0a8');box(c,x,-.72,.9,.07,'#aa682a');
 }
 box(c,-.022,-2.34,.044,1.95,'#65432b');box(c,-.29,-1.09,.25,.08,'#262330');
 box(c,-1.17,-.46,2.34,.22,'#232231');box(c,-.27,-.5,.54,.2,'#e6d8ad');
 for(const side of [-1,1]){
  const x=side*1.02;
  box(c,x-.1,-1.12,.2,.55,'#85232d');box(c,x-.07,-1.05,.14,.29,'#ff5743');
  glow(c,x,-.91,.55,'#ff3218ac');
 }
 c.restore();
 const fade=Math.max(0,1-t*2,(u-.9)*10);
 c.globalAlpha=Math.min(1,fade);box(c,0,0,640,360,'#070914');c.restore();
}
function showComic(m){
 const roof=m.scene==='roof',pages=world.courts?courtsOpening:roof?ending:opening;
 if(panel<0){
  if(roof){
   active=false;pressed.clear();mouse.fire=false;
   audio.setPeriod('roof');
  }
  $('comic').dataset.scene=roof?'roof':'opening';
  $('comic').setAttribute('aria-label',roof?'Rooftop ending':world.courts?'Cedar Courts':'Lobby breach');
 }
 lobby.hidden=true;game.hidden=true;$('comic').hidden=false;
 $('skip-now').hidden=m.host!==m.you;
 const meter=$('comic-progress');meter.value=m.time;
 $('skip-now').textContent=roof?'Skip ending >>':m.departing?'Skip departure »':'Skip intro »';
 if(m.departing){
  active=false;pressed.clear();mouse.fire=false;
  meter.max=world.outroDuration;departureAt=performance.now()-m.time*1000;
  if(panel!==4){
   panel=4;$('comic-frame').dataset.page='departure';
   $('comic-caption').textContent='';$('comic-sound').textContent='';
   $('comic-dialogue').hidden=true;$('fragments').replaceChildren();
   $('comic-count').textContent='CEDAR COURTS  /  COUNTY ROAD';
  }
  return;
 }
 meter.max=roof?world.endingDuration:world.introDuration;meter.value=m.time;
 const i=pages.reduce((last,page,k)=>m.time>=page.at?k:last,0);
 const page=pages[i],age=m.time-page.at;
 if(i!==panel){
  panel=i;bubble=-1;
  const frame=$('comic-frame');
  frame.dataset.page=String(i);
  frame.style.animationDelay='-'+age+'s';
  $('comic-caption').textContent=page.caption;
  $('comic-sound').textContent=page.sound||'';
  $('comic-count').textContent=(world.courts?'CEDAR COURTS':roof?'ROOFTOP':'MERCY GENERAL')+'  /  0'+(i+1);
  if(world.courts)skyline(i);
  $('comic-dialogue').hidden=true;
  const pieces=$('fragments');pieces.replaceChildren();
  if(!roof&&(i===1||i===2)){
   for(let n=0;n<22;n++){
    const shard=document.createElement('i'),theta=n*2.4;
    shard.style.cssText='--x:'+Math.round(Math.cos(theta)*(18+n))+'cqw;--y:'+Math.round(Math.sin(theta)*24+8)+'cqw;--lag:'+(n%6)*.035+'s';
    pieces.append(shard);
   }
   if(age<.6)audio.effect(i===1?'shortCircuit':'breach',0,0,0);
  }
 }
 const line=roof&&m.time>=18?-1:page.lines.reduce((last,cue,k)=>age>=cue[0]?k:last,-1);
 if(line!==bubble){
  bubble=line;
  const box=$('comic-dialogue');box.hidden=line<0;
  if(line>=0){
   const [,speaker,words]=page.lines[line];
   box.dataset.side=String(line);
   $('comic-speaker').textContent=speaker;
   $('comic-line').textContent=words;
  }
 }
}
$('mission').onchange=()=>send('mission',{courts:$('mission').value==='courts'});
function handle(m){
 if(typeof m.courts==='boolean'&&world.courts!==m.courts){
  world=m.courts?WORLD.createWorld(true):WORLD;
  floors=[];itemCache.clear();castKey=stationaryKey=roster='';goal=null;route=[];
  $('hospital-brief').hidden=m.courts;$('courts-brief').hidden=!m.courts;
  $('comic').dataset.courts=String(m.courts);$('skyline').hidden=!m.courts;
 }
 if(m.courts&&(m.type==='state'||m.type==='ended')&&!m.streetRuns)m.streetRuns=state?.streetRuns;
 const current=world.neighborhood?.run;
 if(world.courts&&m.run&&Object.keys(m.run).some(key=>current?.[key]!==m.run[key])){
  world=WORLD.createWorld(true,undefined,m.run);
  floors=[];stationaryKey='';route=[];lastMini=0;
 }
 if(world.courts&&m.layout!=null&&world.neighborhood.layout!==m.layout){
  world.setRoadblocks(m.layout);
  floors=[];stationaryKey='';route=[];
 }
 if(world.courts&&typeof m.outageKnown==='boolean')world.neighborhood.club.outageKnown=m.outageKnown;
 if(world.courts&&typeof m.clubPower==='boolean'&&m.clubPower!==world.neighborhood.club.powered){
  world.setClubPower(m.clubPower);
  floors[2]=null;stationaryKey='';lastMini=0;
 }
 if(world.courts&&m.doorSlides){
  const club=world.neighborhood.club,now=performance.now();
  m.doorSlides.forEach((slide,i)=>{
   const door=club.powerDoors[i];
   if(slide!==club.doorSlides[i]){
    door.from=panelSlide(door,now,club.doorSlides[i]);
    door.changedAt=now;
    world.setDoorSlide(i,slide);
   }
  });
 }
 if(m.type==='cutscene'){toggleAtlas(false);showComic(m);return;}
 if(panel>=0&&['state','ended','lobby'].includes(m.type)){
  departureAt=null;$('comic').hidden=true;panel=-1;bubble=-1;
  if(m.type==='lobby')lobby.hidden=false;
 }
 if(m.type==='welcome'){audio.setConnected(true);joined=true;token=m.token;myId=m.you;try{sessionStorage.setItem('dusk-token-'+roomCode,token);}catch{}$('connection').textContent='CONNECTED';status('Connected.');return;}
 if(m.type==='error'){if(active)notify(m.message);else status(m.message);if(!joined){intentional=true;ws?.close();}return;}
 if(m.type==='left'){intentional=true;joined=false;ws?.close();returnLobby(false);status('');return;}
 if(m.type==='lobby'){latestLobby=m;myId=m.you;returnLobby(true);renderLobby(m);return;}
 if(m.type==='state'||m.type==='ended'){if(!active){active=true;lobby.hidden=true;game.hidden=false;audio.init();resize();let me=m.players.find(p=>p[0]===myId);if(me){camera.x=me[2];camera.y=me[3];}playerVisual.clear();zVisual.clear();lastEvent=0;fx=[];requestAnimationFrame(()=>view.focus());}state=m;myId=m.you;
  if(world.courts)trackExploration(performance.now());
  updateVisual(m);updateHud(m);if(m.type!=='ended')processEvents(m);if(m.type==='ended'){toggleAtlas(false);$('end-screen').hidden=false;$('end-title').textContent=m.result.startsWith('Roof reached')?'The city has fallen.':m.result.startsWith('Evacuation complete')?'You survived.':'Squad lost.';$('end-text').textContent=m.result+' / '+m.kills+' zombies eliminated.';$('back').disabled=m.host!==myId;mouse.fire=false;}return;}
}
function returnLobby(inRoom){
 toggleAtlas(false);
 $('intro').hidden=inRoom;$('profiles').hidden=!inRoom;
 $('room').hidden=!inRoom;
 if(active){active=false;game.hidden=true;lobby.hidden=false;state=null;pressed.clear();mouse.fire=false;$('end-screen').hidden=true;audio.setPeriod('day');}}
let castKey='';
function portrait(node,i){
 node.dataset.role=String(i);node.dataset.resident=String(world.courts);
}
function showProfile(i){
 const k=world.cast[i];
 portrait($('profile-art'),i);
 $('profile-art').setAttribute('aria-label',k.name+' portrait');
 $('profile-index').textContent='SURVIVOR   0'+(i+1)+' / 05';
 $('profile-name').textContent=k.name;
 $('profile-job').textContent=k.job;
 $('profile-story').textContent=k.bio;
 $('profile-passive').textContent=k.passive;
 $('profile-attack').textContent=k.skill+'  /  '+k.cool+'s';
 $('profile-desc').textContent=k.desc;
}
function chooseCast(m){
 const key=JSON.stringify([myId,...m.players.map(p=>[p.id,p.role])]);
 if(key===castKey)return;
 castKey=key;
 const role=m.players.find(p=>p.id===myId)?.role??0;
 showProfile(role);
 $('cast').replaceChildren(...world.cast.map((a,i)=>{
  const b=document.createElement('button');b.type='button';b.textContent=a.name.split(' ')[0];
  const pose=document.createElement('span');
  pose.className='portrait';portrait(pose,i);
  b.setAttribute('aria-pressed',String(i===role));
  b.append(pose);
  b.title=a.job+' / '+a.skill+' - '+a.desc;
  b.style.cssText='--jacket:'+jackets[i];
  b.className=i===role?'selected':'';
  b.disabled=m.players.some(p=>p.id!==myId&&p.role===i);
  b.onclick=()=>{if(i!==role)send('choose',{role:i});};return b;
 }));
}
function renderLobby(m){
 $('mission').value=m.courts?'courts':'mercy';
 $('mission').disabled=m.host!==myId;
 $('skip-all').disabled=m.host!==myId;
 $('skip-all').checked=m.skipCutscenes;
 chooseCast(m);let nodes=[];for(let i=0;i<5;i++){let p=m.players[i],el=document.createElement('div');el.className='slot'+(!p?' open':'');const dot=document.createElement('i'),b=document.createElement('b'),s=document.createElement('small');if(p){dot.style.background=p.color;b.textContent=world.cast[p.role].name.split(' ')[0]+' / '+p.name+(p.id===myId?' (you)':'');s.textContent=!p.connected?'OFFLINE':p.id===m.host?'HOST':p.ready?'READY':'NOT READY';}else{b.textContent='OPEN SLOT';s.textContent='WAITING';}el.append(dot,b,s);nodes.push(el);} $('slots').replaceChildren(...nodes);let me=m.players.find(p=>p.id===myId);$('ready').disabled=m.host===myId;$('ready').textContent=me?.ready?'NOT READY':'READY UP';$('start').disabled=m.host!==myId||m.players.some(p=>p.id!==m.host&&p.connected&&!p.ready);status(m.host===myId?'Invite your friends, then start whenever everyone is ready.':'Waiting for the host to begin.');}
$('ready').onclick=()=>send('ready');$('start').onclick=()=>send('start');$('back').onclick=()=>send('lobby');$('leave').onclick=()=>{intentional=true;clearTimeout(retry);send('leave');try{sessionStorage.removeItem('dusk-token-'+roomCode);}catch{}token='';joined=false;returnLobby(false);ws?.close();};
$('copy').onclick=async()=>{let invite=location.origin+'/#code='+roomCode;try{await navigator.clipboard.writeText(invite);status('Private invite copied.');}catch{status('Copy this invite: '+invite);}};
function notify(s){$('notice').textContent=s;$('notice').classList.add('visible');noticeUntil=performance.now()+3500;}
for(const [key,id,label] of [['music','music','MUSIC'],['sfx','sound','SFX']]){
 const button=$(id),slider=$(key+'-level'),output=$(key+'-value');
 function sync(){
  const {on,level}=audio.settings(key);
  slider.value=level;
  slider.setAttribute('aria-valuetext',level+'%'+(on?'':' muted'));
  button.textContent=label+(on?' ON':' OFF');
  button.setAttribute('aria-pressed',String(!on));
  output.textContent=level+'%';
 }
 button.onclick=()=>{audio.toggle(key);sync();view.focus();};
 slider.oninput=()=>{audio.setVolume(key,Number(slider.value));sync();};
 slider.onpointerup=()=>view.focus();
 sync();
}
$('help').onclick=()=>{toggleAtlas(false);$('controls').hidden=false;clearInput();};$('close-help').onclick=()=>{$('controls').hidden=true;view.focus();};
const audioOnlyEvents=new Set(['batteryInstall','gateOpen','clubBreaker','clubEntry','stairsUp','stairsDown','balconyJump','doorOpen','doorClose']);
function processEvents(m){
 const now=performance.now();
 for(const e of m.events){
  if(e.id<=lastEvent)continue;
  lastEvent=e.id;
  if(m.elapsed-e.time>1.2)continue;
  // The same entrance has separate street and foyer coordinates.
  const floor=world.level(camera.x);
  const source=e.type==='clubEntry'&&floor===0?world.neighborhood.club.forward[0]:e;
  const dx=source.x-camera.x,dy=source.y-camera.y,d=world.level(source.x)===floor?Math.hypot(dx,dy):Infinity;
  if(e.recipient&&e.recipient!==myId)continue;
  if(e.text&&(e.type==='notice'||e.type==='loot'&&d<3))notify(e.text);
  const enemy=zVisual.get(e.enemy),person=playerVisual.get(e.actor);
  if(enemy)enemy[e.type]=now;
  if(e.type==='talk'){
   if(person&&d<13){
    const next={text:e.text,at:now};
    if(person.speech&&now<person.speech.until)person.nextSpeech=next;
    else person.speech=next;
   }
   continue;
  }
  if(person){
   person[e.type]=now;
   if(e.type==='special')person.castAngle=e.a;
   if(e.type==='ability'){
    if(e.role===1){person.special=now;person.castAngle=e.a;}
    if(e.role===0)person.heal=now;
   }
   if(e.type==='shot')person.lastShot=e;
   if(e.type==='reload')person.reloadLength=Math.max(.1,person.data[11]);
  }
  if(d>=14||e.type==='notice')continue;
  const ownHit=e.type==='bite'&&e.actor===myId;
  const sound=e.type==='ability'?['heal','bash','loot','repair','shortCircuit'][e.role]:e.type;
  audio.effect(sound,e.gun??e.role??e.kind,ownHit?0:d,ownHit?0:dx/9);
  if(audioOnlyEvents.has(e.type))continue;
  if(e.type!=='reload'&&e.type!=='heal')fx.push(Object.assign(e,{created:now}));
 }
}
// Remote actors interpolate between snapshots. The local player starts moving
// on keydown, then eases any error back towards the server's position.
let receivedAt=0;
function target(v,x,y){
 v.fromX=v.x;v.fromY=v.y;v.tx=x;v.ty=y;
 if(Math.hypot(x-v.x,y-v.y)>3){v.x=v.fromX=x;v.y=v.fromY=y;}
}
function updateVisual(m){
 receivedAt=performance.now();
 let alive=new Set();for(const p of m.players){alive.add(p[0]);let v=playerVisual.get(p[0]);if(!v){v={x:p[2],y:p[3],data:p};playerVisual.set(p[0],v);}target(v,p[2],p[3]);v.data=p;
 if(p[0]===myId){
  if(p[5]!==2&&world.level(camera.x)!==world.level(p[2])){
   if(world.courts&&world.links.some(o=>o.stairs&&world.level(o.x)===world.level(camera.x)&&world.level(o.tx)===world.level(p[2]))){
    aim=Math.PI/2;mouse.x=cw*.5;mouse.y=ch*.72;
   }
   camera.x=p[2];camera.y=p[3];lastMini=0;
  }
  const dt=Math.min(.2,Math.max(0,(receivedAt-(m.inputAt||receivedAt))/1000));
  const lead=m.stairs?0:Math.max(0,dt-(m.inputAge||0)/30);
  v.errX=p[2]+(m.vx||0)*lead-v.x;v.errY=p[3]+(m.vy||0)*lead-v.y;
 }}for(let id of playerVisual.keys())if(!alive.has(id))playerVisual.delete(id);alive.clear();for(const z of m.z){alive.add(z[0]);let v=zVisual.get(z[0]);if(!v){v={x:z[1],y:z[2],data:z};zVisual.set(z[0],v);}target(v,z[1],z[2]);v.data=z;v.status=m.effects?.[z[0]];}for(let id of zVisual.keys())if(!alive.has(id))zVisual.delete(id);}
const actions={KeyQ:'special',KeyE:'interact',KeyF:'shove',KeyR:'reload',KeyH:'heal',Space:'roll'};
const movementKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowLeft','ArrowDown','ArrowRight','ShiftLeft','ShiftRight']);
function codeFor(e){
 const key=(e.key||'').toUpperCase();
 if(/^[WASD]$/.test(key))return 'Key'+key;
 if(key==='SHIFT'&&!e.code)return 'ShiftLeft';
 return e.code||e.key||'';
}
function movement(){
 const sx=Number(pressed.has('KeyD')||pressed.has('ArrowRight'))-Number(pressed.has('KeyA')||pressed.has('ArrowLeft'));
 const sy=Number(pressed.has('KeyS')||pressed.has('ArrowDown'))-Number(pressed.has('KeyW')||pressed.has('ArrowUp'));
 const len=Math.max(1,Math.hypot(sx,sy));
 return {x:sx/len,y:sy/len,sprint:pressed.has('ShiftLeft')||pressed.has('ShiftRight')};
}
function sendInput(){
 if(!active||state?.phase!=='playing')return;
 const v=playerVisual.get(myId);
 if(v){const w=unproject(mouse.x,mouse.y);aim=Math.atan2(w.y-v.y,w.x-v.x);}
 send('input',{...movement(),a:aim,fire:mouse.fire&&$('controls').hidden,at:performance.now()});
}
let mapOpen=false,mapTarget=null;
const atlas=$('squad-atlas');
function toggleAtlas(open){
 if(open===mapOpen)return;
 mapOpen=open;atlas.hidden=!open;mapTarget=myId;
 if(open){
  clearInput();atlas.focus();drawAtlas();
 }else view.focus();
}
function followMember(i){
 const member=state.players[i];
 if(member&&member[8]&&member[5]!==2){mapTarget=member[0];drawAtlas();}
}
atlas.addEventListener('click',e=>{
 const r=atlas.getBoundingClientRect(),x=(e.clientX-r.left)*1120/r.width,y=(e.clientY-r.top)*850/r.height;
 if(x<720)return;
 if(y>=766)toggleAtlas(false);
 else if(y>=168&&y<538)followMember(Math.floor((y-168)/74));
});
function mapZone(x,y,frame){
 const name=world.rooms[world.roomAt(x,y)]?.name;
 if(name==='COUNTRY CLUB'&&!frame.clubSeen)return 'CEDAR COURTS';
 return name||(world.courts?'CEDAR COURTS':'TRANSFER HALL');
}
function drawAtlas(now=performance.now()){
 const c=atlas.getContext('2d'),team=state.players;
 const live=p=>p[8]&&p[5]!==2;
 const focus=team.find(p=>p[0]===mapTarget&&live(p))||team.find(live)||team[0];
 const floor=world.level(focus[2]),b=world.levels[floor];
 const colors=['#ff92a5','#93d9ff','#ffe47d','#8defcb','#cab1ff'];
 const paper='#fff1d2',brass='#fdc46c',muted='#aabfc0',ink='#09141c';
 function text(str,x,y,size,color=paper,align='left'){
  c.fillStyle=color;c.font='bold '+size+'px Arial';c.textAlign=align;c.textBaseline='middle';c.fillText(str,x,y,x===793?(size===20?215:298):680);
 }
 function badge(x,y,n,color,selected=false){
  if(selected)oval(c,x,y,19,19,paper);
  oval(c,x,y,16,16,ink);oval(c,x,y,13,13,color);text(n,x,y+1,18,ink,'center');
 }
 const showBalcony=floor===2&&state.balconySeen;
 const showBreaker=floor===3&&state.breakerSeen&&!state.clubPower;
 const pins=[];
 function mark(x,y,s,color){
  pins.push({x,y});
  box(c,x-15,y-15,30,30,ink);box(c,x-12,y-12,24,24,color);text(s,x,y+1,17,ink,'center');
 }
 c.save();c.scale(atlas.width/1120,atlas.height/850);
 box(c,0,0,1120,850,ink);box(c,0,0,1120,5,brass);
 box(c,716,5,404,845,'#14232a');
 text('CEDAR COURTS',26,42,30);text(floor?b.name:'STREET MAP',686,43,21,brass,'right');
 const h=b.h||world.H,k=Math.min(660/(floor?b.w:116),738/h),x0=358-(floor?b.w:116)*k/2,y0=83;
 const X=x=>x0+(x-b.x)*k,Y=y=>y0+y*k;
 box(c,18,69,680,765,'#0e2028');
 for(let x=28;x<696;x+=36)box(c,x,70,1,760,'#22333a');
 for(let y=78;y<833;y+=36)box(c,18,y,680,1,'#22333a');
 c.save();c.translate(x0,y0);c.scale(k,k);c.translate(-b.x,0);
 drawPlan(c,b,h,null,now);
 c.restore();
 if(!floor){
  const gate=world.goals[1];
  if(mappedRoom(gate.x,gate.y))mark(X(gate.x),Y(gate.y),'G',state.stage<2?'#ff986c':'#9bb1b3');
  if(state.battery)mark(X(state.battery.x),Y(state.battery.y),'B',brass);
  if(state.clubSeen)mark(X(world.links[0].x),Y(world.links[0].y),'C','#6af4b4');
 }else{
  if(showBalcony){
   const {x,y}=world.neighborhood.club.jump;
   mark(X(x),Y(y),'X','#6af4b4');
  }
  if(showBreaker){
   const {x,y}=world.neighborhood.club.breaker;
   mark(X(x),Y(y),'P',brass);
  }
  for(const o of world.links)if(world.level(o.x)===floor&&o.stairs&&mappedRoom(o.x,o.y))
   mark(X(o.x),Y(o.y),floor===2?'↓':'↑',brass);
 }
 text('LIVE SQUAD',746,50,29);text($('timer').textContent,1088,50,22,brass,'right');
 text('Select a survivor or press 1–5',746,96,19,muted);
 text('to follow their location.',746,122,19,muted);
 const markers=[];
 for(const [i,p] of team.entries()){
  const selected=p===focus,color=live(p)?colors[i]:'#738389',y=168+i*74;
  box(c,734,y,366,68,selected?'#28424b':'#1b3039');
  if(selected)box(c,734,y,4,68,color);
  badge(764,y+34,i+1,color);
  const name=String(p[1]).slice(0,16)+(p[0]===myId?'  (you)':'');
  text(name,793,y+22,20);
  const level=world.level(p[2]),zone=mapZone(p[2],p[3],state);
  const status=!p[8]?'OFFLINE':p[5]===2?'KIA':p[5]===1?'DOWN':p[18]?'ABOARD':p[4]+' HP';
  text(status,1088,y+23,15,p[5]===1?'#ff917d':color,'right');
  text((level?world.levels[level].name+'  /  ':'')+zone,793,y+47,15,muted);
  if(level!==floor||!live(p))continue;
  const x=X(p[2]),v=Y(p[3]);
  let mx=x,my=v;
  for(let j=0;j<24&&pins.concat(markers).some(m=>Math.hypot(mx-m.x,my-m.y)<36);j++){
   const a=j*Math.PI/4,r=39*(1+Math.floor(j/8));
   mx=Math.max(40,Math.min(676,x+Math.cos(a)*r));my=Math.max(93,Math.min(810,v+Math.sin(a)*r));
  }
  if(mx!==x||my!==v)line(c,x,v,mx,my,color,2);
  markers.push({x:mx,y:my,i,color,selected});
 }
 for(const m of markers)badge(m.x,m.y,m.i+1,m.color,m.selected);
 text('MAP KEY',747,570,17,brass);
 const key=floor?[[floor===2?'↓':'↑','Stairs',brass]]:!mappedRoom(world.goals[1].x,world.goals[1].y)?[]:[['G',state.stage<2?'Town gate · locked':'Town gate · open',state.stage<2?'#ff986c':'#9bb1b3']];
 if(!floor&&!key.length&&!state.battery&&!state.clubSeen)text('Explore to reveal landmarks',748,607,18,muted);
 if(showBalcony)key.push(['X','Room '+world.neighborhood.club.exitNumber+' balcony','#6af4b4']);
 if(showBreaker)key.push(['P','Main breaker',brass]);
 if(!floor&&state.battery)key.push(['B','Car battery',brass]);
 if(!floor&&state.clubSeen)key.push(['C','Country Club','#6af4b4']);
 for(const [i,[symbol,title,color]] of key.entries()){
  mark(760,606+i*38,symbol,color);text(title,788,606+i*38,18);
 }
 text('Game continues while the map is open',742,747,16,muted);
 box(c,735,774,365,55,brass);text('CLOSE MAP    /    M  ·  ESC',917,803,19,ink,'center');
 c.restore();
}

function clearInput(){pressed.clear();mouse.fire=false;sendInput();}
window.addEventListener('keydown',e=>{
 if(!active||!$('controls').hidden||e.ctrlKey||e.altKey||e.metaKey)return;
 const code=codeFor(e);
 if(world.courts&&state?.phase==='playing'&&(code==='KeyM'||mapOpen)){
  e.preventDefault();
  if(!e.repeat){
   if(code==='KeyM'||code==='Escape')toggleAtlas(!mapOpen);
   else if(/^Digit[1-5]$/.test(code))followMember(Number(code.slice(-1))-1);
  }
  return;
 }
 if(e.target.type==='range'&&code!=='Space'){
  if(code==='Escape'||code==='Enter')view.focus();
  if(code.startsWith('Arrow')||!code.startsWith('Key')&&!code.startsWith('Digit')&&!code.startsWith('Shift'))return;
 }
 if(e.target.tagName==='BUTTON'&&code==='Space')return;
 if(movementKeys.has(code)){
  e.preventDefault();
  if(!pressed.has(code)){pressed.add(code);sendInput();}
  return;
 }
 if(actions[code]||/^Digit[1234]$/.test(code))e.preventDefault();
 if(e.repeat)return;
 if(code==='Space'||code==='KeyQ')sendInput();
 if(actions[code])send(actions[code]);
 const weapon={Digit1:'pistol',Digit2:'shotgun',Digit3:'rifle',Digit4:'nailgun'}[code];
 if(weapon)send('weapon',{weapon});
});
window.addEventListener('keyup',e=>{if(pressed.delete(codeFor(e)))sendInput();});
window.addEventListener('blur',clearInput);
view.addEventListener('mousemove',e=>{if(mapOpen)return;const r=view.getBoundingClientRect();mouse.x=e.clientX-r.left;mouse.y=e.clientY-r.top;});view.addEventListener('mousedown',e=>{if(mapOpen)return;audio.init();view.focus();if(e.button===0){mouse.fire=true;sendInput();}else if(e.button===2)send('melee');});window.addEventListener('mouseup',e=>{if(e.button===0&&mouse.fire){mouse.fire=false;sendInput();}});view.addEventListener('contextmenu',e=>e.preventDefault());
setInterval(sendInput,50);
let roster='',floors=[],route=[],goal,stationaryKey='',tips='',fpsStart=0,frames=0;
function updateHud(m){
 const me=m.players.find(p=>p[0]===myId);if(!me)return;
 const text=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v;};
 const tracked=me[5]===2?m.players.find(a=>a[8]&&!a[5])||me:me;
 const zone=mapZone(tracked[2],tracked[3],m);
 const p={x:tracked[2],y:tracked[3]};
 const searching=world.courts&&m.stage===0&&!m.battery;
 goal=m.battery||world.objective(p,m.stage);
 $('map-hint').hidden=!world.courts;
 const findingClub=world.courts&&!m.clubSeen&&goal===world.links[0];
 const searchingB1=goal.breaker&&!m.breakerSeen;
 const searching2F=goal.jump&&!m.balconySeen;
 const hideRoute=searching||findingClub||searchingB1||searching2F;
 const key=(hideRoute?'search':m.stage)+'-'+goal.x+'-'+world.cell(p.x,p.y);
 if(key!==stationaryKey){stationaryKey=key;route=hideRoute?[]:world.route(p,goal,m.stage);}
 text('location2',zone);text('phase-name',world.levels[world.level(p.x)].name+(world.courts&&world.level(p.x)?m.clubPower?' / POWER ON':' / NO POWER':' / DAY 1'));
 text('timer',String(Math.floor(m.elapsed/60)).padStart(2,'0')+':'+String(m.elapsed%60).padStart(2,'0'));
 text('step','OBJECTIVE  0'+(m.stage+1)+' / 0'+world.goals.length);
 const team=m.players.filter(a=>a[8]&&a[5]!==2);
 text('objective',goal.jump&&m.balconySeen?'Escape via Room '+world.neighborhood.club.exitNumber:goal.breaker&&m.breakerSeen?'Restore club power':world.courts&&m.stage===3&&!goal.tx?'Board the van  '+team.filter(a=>a[18]).length+'/'+team.length:goal.title);
 text('range',searching2F?'SEARCH THE 2F GUEST ROOMS':searchingB1?'SEARCH THE BASEMENT':findingClub?'SEARCH EAST OF THE GATE':searching?'SEARCH BUILDINGS & GARAGES':world.courts&&(goal.tx||goal.breaker||goal.inspect)?(goal.inspect?'2F WEST GALLERY':goal.breaker?world.roofAt(goal.x,goal.y).name:goal.jump?'2F BALCONY':goal===world.neighborhood.club.forward[2]?'VIA MEETING ROOMS':'CLUB DETOUR')+'  /  '+route.length+' m':world.courts&&m.stage===3?'COUNTY AUTO':world.courts&&m.stage>0?'BATTERY SECURED  /  '+route.length+' m':m.stage===3&&!goal.tx?'ROOF LOCK  /  '+m.hold+' s':goal.location.toUpperCase()+'   /   '+route.length+' m');
 text('hp',me[5]===2?'KIA':me[5]===1?m.bleed+'s':me[4]);$('hpbar').style.width=me[4]+'%';
 $('hpbar').style.background=me[4]<35?'#ff6251':'#5adeb8';
 text('stamina',m.stamina);text('stamina-label',m.winded?'WINDED':m.sprinting?'SPRINT':'STAMINA');$('stamina-bar').style.width=m.stamina+'%';
 text('weapon-name',({pistol:'01 / SIDEARM',shotgun:'02 / SHOTGUN',rifle:'03 / CARBINE',nailgun:'04 / NAIL GUN'})[m.weapon]);
 text('mag',m.guns[m.weapon]);text('reserve',m.reserve);
 text('reload-indicator',m.reloading?'RELOADING':'R / RELOAD');
 text('meds',m.meds);text('shove',m.shove?m.shove+' s':'READY');text('kills',m.kills+(m.kills===1?' kill':' kills'));
 text('dodge','SPACE / ROLL  '+(m.rollCD>0?m.rollCD.toFixed(1)+'s':m.stamina<world.roll.cost||m.winded?'TIRED':'READY'));
 const k=JSON.stringify(m.players.map(a=>[a[0],a[1],a[4],a[5],a[8],a[18],world.level(a[2])]));
 if(k!==roster){
  roster=k;$('squad').replaceChildren(...m.players.map(a=>{
   const d=document.createElement('div');d.className='squadmate';
   const b=document.createElement('b'),s=document.createElement('small');
   b.textContent=world.cast[a[12]].name.split(' ')[0]+' / '+a[1]+' / '+world.levels[world.level(a[2])].name;s.textContent=!a[8]?'OFF':a[18]?'ABOARD':a[5]===1?'DOWN':a[5]===2?'KIA':a[4]+' HP';
   d.append(b,s);return d;
  }));
 }
 const hero=world.cast[me[12]];
 const packStatus=m.packWait?m.packWait+'s':'READY';
 text('identity',hero.name+' / '+hero.job+(world.courts&&me[12]===4?' · PACK '+packStatus:''));
 text('skill','Q  '+hero.skill+'  '+(me[13]?me[13]+'s':'READY'));
 const clubMusic=m.clubPower?'swarm':'club';
 if(m.type==='ended')audio.setPeriod('day');else audio.setPeriod(m.stage,world.courts?(world.level(p.x)?clubMusic:'courts'):null);
 const near=o=>Math.hypot(o.x-p.x,o.y-p.y)<1.8&&!world.crossesWall(o.x,o.y,p.x,p.y,m.stage);
 const passage=world.passage(p,m.stage);
 const actionText=o=>o.jump?o.action:o.action.toUpperCase();
 let hint='';
 if(me[18])hint='ABOARD   /   E TO EXIT';
 else if(me[5])hint=me[5]===1?'DOWNED   /   CALL FOR REVIVE':'KIA   /   SPECTATING';
 else if(m.players.some(a=>a[5]===1&&near({x:a[2],y:a[3]})))hint='E   /   REVIVE';
 else if(passage)hint='E   /   '+actionText(passage);
 else if(!searching&&goal.action&&near(goal)&&!world.covered(p,goal))hint='E   /   '+actionText(goal);
 else if(m.axes?.some(o=>o.owner===myId&&o.landed&&near(o)&&!world.covered(p,o)))hint='E   /   RECOVER AXE · HALVE REMAINING COOLDOWN';
 else{
  const item=world.nearestPickup(p,world.pickups.filter(o=>m.loot.includes(o.id)),m.stage);
  if(!item&&m.packNear)hint=m.packWait?'PRIYA’S PACK   /   '+packStatus:'E   /   PRIYA’S PACK   +'+world.pack.rounds+' AMMO';
  if(item)hint='E   /   TAKE '+({med:'FIRST AID',ammo:'AMMO',rifle:'CARBINE',shotgun:'SHOTGUN',nailgun:'NAIL GUN'})[item.type];
 }
 if(!world.courts&&m.stage===2&&world.level(p.x)===3&&m.players.some(a=>a[8]&&a[5]!==2&&world.level(a[2])!==3)){
  text('objective','Regroup on 4F');
  if(near(goal))hint='WAITING FOR SQUAD BELOW';
 }
 if(m.stairs)hint='';
 text('prompt',hint);$('prompt').style.display=hint?'block':'none';
}
const jackets=['#d75636','#edb53c','#55b7ac','#849fbb','#b27caa'];
const TAU=Math.PI*2,Y=.81;
function resize(){
 lastViewer=null;passageFade=null;
 const r=view.getBoundingClientRect();if(!r.width||!r.height)return;
 const d=Math.min(1.4,window.devicePixelRatio||1);
 cw=r.width;ch=r.height;view.width=Math.round(cw*d);view.height=Math.round(ch*d);ctx.setTransform(d,0,0,d,0,0);
 scale=Math.max(26,Math.min(78,Math.min(cw/22,ch/13)));
 mouse.x=cw*.7;mouse.y=ch*.5;
}
function unproject(x,y){return{x:camera.x+(x-cw*.5)/scale,y:camera.y+(y-ch*.5)/(scale*Y)};}
function box(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h);}
function oval(c,x,y,w,h,col){c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);c.fillStyle=col;c.fill();}
function line(c,x,y,u,v,col,width){c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.strokeStyle=col;c.lineWidth=width;c.stroke();}
function glow(c,x,y,r,col){
 const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col.slice(0,7)+'00');box(c,x-r,y-r,2*r,2*r,g);
}
function label(c,t,x,y,size,col){
 c.font='bold '+size+'px Consolas,monospace';c.fillStyle=col;c.textAlign='center';c.fillText(t,x,y);
}
function prop(c,o){
 const {x,y,kind}=o;c.save();c.translate(x,y);c.scale(.025,.025);
 if(kind==='blood'){
  for(let i=0;i<33;i++){const t=i*2.4+x;oval(c,Math.cos(t)*i,Math.sin(t)*i*1.5,Math.max(1,14-i*.55),Math.max(1,11-i*.43),'#55171adc');}
  line(c,-3,5,22,62,'#5d181b90',6);
 }else{
  c.rotate(Math.sin(y*4+x)*.11);
  const metal=['#263338','#d6e2d9','#83979b','#43575d'];
  function slab(x,y,w,h,d,colors=metal){
   const g=c.createLinearGradient(x,y,x+w,y+h);
   colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));
   box(c,x+3,y+4,w+2,h+d,'#03090e86');box(c,x-1,y-1,w+2,h+d+2,'#101819');
   box(c,x,y+d,w,h,colors[0]);box(c,x,y,w,h,g);
   box(c,x,y,w,1,'#fafbf6a3');box(c,x,y,1,h,'#d2eeed76');
  }
  c.shadowBlur=13;c.shadowOffsetX=12;c.shadowOffsetY=18;c.shadowColor='#01060aca';
  if(kind==='bed'||kind==='bench')box(c,-19,-32,42,72,'#080f16');
  else if(kind==='rack'||kind==='cart')box(c,-18,-16,38,38,'#080f16');
  else box(c,-37,-72,79,158,'#080f16');
  c.shadowBlur=c.shadowOffsetX=c.shadowOffsetY=0;
  if(kind==='bench'){
   const vinyl=['#112931','#498284','#255156'];
   for(const j of [-36,1]){
    slab(-16,j,31,34,4,vinyl);
    slab(-19,j,7,34,5,vinyl);
    slab(-14,j,33,3,4);
    line(c,-6,j+6,-6,j+28,'#89b4a777',1);
   }
   slab(-14,35,33,3,4);
  }else if(kind==='bed'){
   for(const a of [-18,18])for(const b of [-31,31]){
    oval(c,a,b+10,4,6,'#101a20');oval(c,a,b+9,2,3,'#859697');
    line(c,a,b,a,b+6,'#b2bec3',3);
   }
   slab(-21,-45,42,78,6);
   slab(-17,-43,34,71,3,['#807e70','#efe9d6','#c4c3b0']);
   slab(-14,-42,28,15,2,['#adaea3','#fff6e2','#c3c4b6']);
   slab(-18,-24,36,49,4,['#203845','#628c94','#375361']);
   for(let i=-19;i<22;i+=5){
    line(c,-16,i,13,i+Math.sin(i)*5,'#c5ecf021',2);
    line(c,-16,i+2,8,i+Math.sin(i)*5,'#10243444',1);
   }
   for(const j of [-21,18]){
    slab(j,-32,3,48,4);
    for(let i=0;i<4;i++)box(c,j,-30+i*13,3,3,'#394648');
   }
   slab(-20,23,40,5,7);
   line(c,20,-15,31,-49,'#cad5cc',2);
   slab(23,-55,20,17,4);box(c,25,-53,16,12,'#0c1e21');
   for(let i=0;i<14;i++)box(c,26+i,-47+[0,0,0,-1,1,3,-5,2,0,0,0,-1,0,0][i],1,2,'#76ffae');
   glow(c,32,-47,16,'#39ffb336');
   if(x%2||y%3===0)for(let i=0;i<34;i++)oval(c,Math.sin(i*8)*i*.4,-23+Math.cos(i*5)*i*.66,7/(1+i*.21),9/(1+i*.17),'#64170fc0');
  }else if(kind==='cart'){
   for(const i of [-15,15])oval(c,i,15,4,5,'#0c1318');
   slab(-18,-25,36,32,8);
   slab(-15,-22,30,20,3,['#101e21','#254143','#122629']);
   for(let i=0;i<24;i++)box(c,i-12,-12+(i===9?-6:i===10?4:Math.sin(i)*1.4),1,2,'#7dffbc');
   box(c,-11,1,22,3,'#9d4326');glow(c,0,-12,21,'#5dffbd44');
  }else if(kind==='rack'){
   slab(-19,-35,38,23,32);
   for(let i=0;i<4;i++){slab(-17,-11+8*i,34,6,1);box(c,-7,-10+8*i,14,2,'#212425');}
   slab(-14,-31,18,13,3,['#85231d','#b8432a']);box(c,-10,-26,10,3,'#f4e4cb');box(c,-7,-29,3,9,'#f4e4cb');
   for(let i=0;i<3;i++)oval(c,10,-31+i*6,3,3,i?'#e7d9c4':'#cc8341');
  }else{
   for(const a of [-42,32])for(const b of [-66,41])box(c,a,b,12,28,'#080f15');
   slab(-40,-94,80,169,19);
   slab(-37,-92,74,31,4,['#666b69','#dee1d3','#919f99']);
   slab(-36,-60,72,33,7,['#0a2025','#49666d','#112934']);
   for(let i=0;i<2;i++)line(c,-25+i*29,-34,-12+i*29,-52,'#10191a',2);
   slab(-39,-29,78,100,15,['#72776e','#dbded4','#9caaa6']);
   box(c,-35,78,70,6,'#a53220');box(c,-23,12,46,15,'#ad3125');box(c,-8,-3,15,45,'#ad3125');
   for(const j of [-35,20]){
    slab(j,-96,15,5,2);box(c,j,-27,15,6,'#fa4826');glow(c,j,-25,28,'#ff311b78');
    box(c,j,85,15,4,'#d84026');
   }
  }
 }
 c.restore();
}
function streetProjection(c,turned=false){
 const point=([u,v,z])=>[(turned?-v:u)-.17*z,(turned?u:v)-.54*z];
 function face(color,...verts){
  c.beginPath();
  verts.forEach((v,i)=>{const p=point(v);if(i)c.lineTo(...p);else c.moveTo(...p);});
  c.closePath();c.fillStyle=color;c.fill();
  c.strokeStyle=color;c.lineWidth=.013;c.stroke();
 }
 const edge=(a,b,col,width=.035)=>line(c,...point(a),...point(b),col,width);
 const disk=(v,r,col)=>oval(c,...point(v),r,r,col);
 function ramp(a,b,...colors){
  const g=c.createLinearGradient(...point(a),...point(b));
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
  return g;
 }
 function rect(u,v,w,h,z,col){
  face(col,[u,v,z],[u+w,v,z],[u+w,v+h,z],[u,v+h,z]);
 }
 return {point,face,edge,disk,ramp,rect};
}
// Outdoor props use the same camera as the cars. Shadows stay on the ground.
function outdoorProp(c,o,rnd){
 const {kind,x,y,w,h}=o;
 const turned=kind==='barrier'&&h>w;
 c.save();c.translate(x,y);c.lineCap='round';c.lineJoin='round';
 const {point,face,edge,disk,ramp,rect}=streetProjection(c,turned);
 const dark='#141c26',steel='#506272',silver='#c2d2cb',cream='#fff2ca';
 const shade='#050e1c52';
 function block(u,v,a,b,z,t,top,front,side=dark){
  const end=u+a,f=turned?v:v+b;
  face(front,[u,f,z],[end,f,z],[end,f,t],[u,f,t]);
  face(side,[end,v,z],[end,v+b,z],[end,v+b,t],[end,v,t]);
  rect(u,v,a,b,t,top);
  edge([u,v,t],[end,v,t],'#fff7d56b',.028);
 }
 function tube(a,b,r,col,light){
  edge(a,b,dark,r+.04);edge(a,b,col,r);
  edge([a[0],a[1],a[2]+r*.42],[b[0],b[1],b[2]+r*.42],light,r*.27);
 }
 function foot(u,v,size){
  disk([u+.06,v+.06,0],size+.05,shade);
  block(u-size,v-size,2*size,2*size,0,.13,steel,dark);
 }
 function shadow(u,v,z,r){
  edge([u,v,0],[u+.32*z,v+.48*z,0],'#040e1b30',r+.12);
  edge([u,v,0],[u+.32*z,v+.48*z,0],shade,r);
 }
 if(kind==='barrier'){
  const half=Math.max(w,h)/2,ends=[-half+.24,half-.24];
  for(let i=0;i<6;i++)rect(-half+i*.035,-.18+i*.073,half*2,.43,0,'#0c0e181a');
  for(const u of ends){
   block(u-.18,-.46,.36,.92,0,.18,'#55616a',dark);
   block(u-.1,-.12,.2,.24,.14,1.1,steel,'#353945');
   for(const v of [-.34,.34])disk([u,v,.19],.055,silver);
  }
  // Diagonal bands wrap over the top lip onto the traffic-facing panel.
  block(-half,-.19,half*2,.38,.32,1.03,'#ff9141','#d34a19','#792c1e');
  const count=Math.round(half*3),pitch=2*half/count;
  for(let i=0;i<count;i++){
   const u=-half+i*pitch,d=pitch*.43;
   face('#fff6d6',[u,-.19,1.04],[u+d,-.19,1.04],[u+1.45*d,.19,1.04],[u+.45*d,.19,1.04]);
   if(turned)face('#e6d9ae',[u,-.19,1.04],[u+d,-.19,1.04],[u+.58*d,-.19,.33],[u,-.19,.33]);
   else face('#e6d9ae',[u+.45*d,.19,1.04],[u+1.45*d,.19,1.04],[u+2.2*d,.19,.33],[u+1.2*d,.19,.33]);
  }
  edge([-half,.19,.33],[half,.19,.33],dark,.055);
  for(const u of ends){
   disk([u,0,1.11],.18,dark);
   disk([u,0,1.26],.145,'#f6731c');disk([u,0,1.34],.1,'#fff6aa');
   glow(c,...point([u,0,1.31]),.74,'#ff9f3bb8');
  }
 }else if(kind==='mail'){
  shadow(0,.18,1.5,.43);foot(0,.19,.18);
  block(-.09,.12,.18,.17,.09,1.27,'#c59b60','#936037','#573322');
  block(-.48,-.18,.96,.48,.99,1.12,'#d2aa6d','#694832');
  block(-.39,-.24,.8,.47,1.12,1.62,'#426480','#214362','#152e43');
  // Rounded galvanized hood, recessed letter slot and raised red flag.
  for(let j=0;j<8;j++){
   const a=j*Math.PI/8,b=(j+1)*Math.PI/8;
   const rim=(s,u)=>[u,.235*Math.cos(s),1.62+.36*Math.sin(s)];
   face(['#314f6a','#557692','#9bb4c6','#7795aa','#50728d','#41637f','#36566d','#304861'][j],
    rim(a,-.39),rim(a,.41),rim(b,.41),rim(b,-.39));
   face('#213b4c',[.41,0,1.62],rim(a,.41),rim(b,.41));
  }
  edge([-.31,.24,1.48],[.06,.24,1.48],dark,.1);
  edge([-.31,.24,1.54],[.06,.24,1.54],cream,.035);
  edge([.22,.25,1.33],[.22,.25,2.19],'#ff4432',.075);
  face('#f53620',[.22,.25,2.19],[.49,.25,2.19],[.49,.25,1.89],[.22,.25,1.89]);
  disk([.22,.25,1.33],.053,silver);
 }else if(kind==='stop'){
  shadow(0,0,2.2,.18);foot(0,0,.12);
  tube([0,0,0],[0,0,2.1],.096,steel,silver);
  const [a,b]=point([0,0,1.96]);
  for(const [r,dx,dy,color] of [[.62,.07,.08,'#3c2424'],[.61,0,0,'#969b94'],[.58,0,0,cream],[.515,0,0,clubGradient(c,0,b-.5,0,b+.5,'#ff5542','#981c19')]]){
   c.beginPath();
   for(let i=0;i<8;i++){
    const t=(i+.5)*Math.PI/4;c.lineTo(a+dx+r*Math.cos(t),b+dy+r*Math.sin(t));
   }
   c.closePath();c.fillStyle=color;c.fill();
  }
  for(const d of [-1,1])oval(c,a,b+d*.36,.036,.036,silver);
  c.translate(a,b);c.scale(.025,.025);label(c,'STOP',0,5,15,'#fffafa');
 }else if(kind==='swings'){
  edge([-1.1,1,0],[2.36,1,0],shade,.16);
  for(const u of [-1.77,1.77]){
   for(const d of [-1,1]){
    const v=.38*d;
    foot(u,v,.105);edge([u,v,0],[u+.66,1,0],shade,.1);
    tube([u,v,.09],[u,0,2.05],.118,'#b73124','#ff9762');
   }
  }
  for(const u of [-.86,.86]){
   const v=u<0?.18:-.12;
   rect(u-.4,v+.34,.81,.37,0,shade);
   for(const d of [-1,1]){
    const a=u+d*.39;
    edge([a,0,2.03],[a,v,.51],dark,.065);
    edge([a,0,2.03],[a,v,.51],silver,.032);
    for(let i=1;i<7;i++)disk([a,v*i/7,2.03-1.52*i/7],.035,cream);
    disk([a,0,2.07],.101,steel);
   }
   block(u-.46,v-.14,.92,.31,.39,.53,'#224960',dark);
   edge([u-.4,v+.17,.5],[u+.4,v+.17,.5],'#629faf',.046);
  }
  tube([-1.95,0,2.1],[1.95,0,2.1],.165,'#ed9125','#fff8a4');
  for(const u of [-1.78,1.78])disk([u,0,2.1],.13,'#bf3726');
 }else if(kind==='slide'){
  rect(-.74,-1.34,1.65,2.83,0,shade);
  for(const u of [-.7,.7])for(const v of [-1.34,-.5]){
   foot(u,v,.12);tube([u,v,0],[u,v,1.86],.112,'#155275','#71bed1');
  }
  for(let j=0;j<5;j++)edge([.71,-1.32,.22+j*.35],[.71,-.53,.22+j*.35],silver,.084);
  block(-.8,-1.42,1.6,1.04,1.63,1.78,'#4798ac','#1c496f');
  for(const u of [-.67,.67]){
   tube([u,-.47,1.81],[u,-.47,2.55],.086,'#c83c28','#ffd081');
   tube([u,-.47,2.55],[u,-1.24,2.55],.086,'#c83c28','#ffd081');
   edge([u,-1.24,2.55],[u,-1.24,1.77],'#ab3028',.1);
  }
  const slope=[[-.42,1.8],[.02,1.62],[.88,.44],[1.36,.24]];
  for(let i=1;i<slope.length;i++){
   const [a,b]=slope[i-1],[d,e]=slope[i];
   face(ramp([0,a,b],[0,d,e],['#ffe779','#e98a13','#f7ba24'][i-1],['#fdaf20','#ffdc5b','#f58b15'][i-1]),
    [-.56,a,b],[.56,a,b],[.56,d,e],[-.56,d,e]);
   for(const u of [-.56,.56])tube([u,a,b+.09],[u,d,e+.09],.13,'#d64718','#ffac57');
   edge([-.39,a,b],[-.39,d,e],'#fff3aeaa',.05);
  }
 }else if(kind==='tree'){
  shadow(.08,.04,1.65,.83);
  oval(c,.23,.44,.87,.56,shade);
  tube([0,.17,0],[0,0,1.41],.33,'#674427','#af7847');
  for(const d of [-1,1])edge([0,.11,.46],[d*.49,0,1.27],'#503820',.11);
  const autumn=(Math.floor(x)+Math.floor(y))%5===0;
  const greens=autumn?['#e4b058','#af5726','#572f22']:['#b1bd59','#51792d','#1b442c'];
  for(let j=0;j<16;j++){
   const a=j*2.4+x,r=.57*(1-j/16)+rnd()*.16,s=.28+rnd()*.15;
   const [u,v]=point([Math.cos(a)*r,Math.sin(a)*r,1.13+j*.061]);
   const g=c.createRadialGradient(u-.11,v-.14,.02,u,v,s);
   g.addColorStop(0,greens[0]);g.addColorStop(.46,greens[1]);g.addColorStop(1,greens[2]);
   oval(c,u,v,s,s,g);
   for(let i=0;i<22;i++){
    const t=rnd()*Math.PI*2,d=Math.sqrt(rnd())*s;
    const color=Math.cos(t)+Math.sin(t)<-.4?greens[i%2]:greens[1+i%2];
    c.save();c.translate(u+d*Math.cos(t),v+d*Math.sin(t));c.rotate(t);
    oval(c,0,0,.065+rnd()*.07,.058,color+'bd');c.restore();
   }
  }
  for(let i=0;i<12;i++){
   const u=rnd()*.95-.47;
   edge([u,.41,0],[u+.14*Math.sin(i),.41,.17+rnd()*.29],i%2?'#b0b352':'#325732',.061);
  }
 }else if(kind==='bench'){
  for(const u of [-.87,.71])block(u,-.35,.16,.79,0,.78,steel,dark);
  block(-1,-.5,2,1,.61,.79,'#b0794c','#6d402a');
  for(let j=1;j<4;j++)rect(-1,-.5+j*.25,2,.026,.8,'#69452d');
  block(-.84,-.31,.84,.58,.81,1.06,'#d84029','#8c261a');
  edge([-.69,-.04,1.08],[-.28,-.04,1.08],dark,.078);
  edge([.26,-.12,.85],[.81,.2,.85],silver,.09);
  disk([.81,.2,.86],.115,silver);disk([.81,.2,.87],.056,dark);
 }else if(kind==='sofa'&&x===83.5&&y===11){
  // The narrow planter follows the existing solid portico footprint.
  block(-.45,-.92,.9,1.84,0,.65,'#d4b789','#836947');
  rect(-.37,-.84,.74,1.68,.66,'#433324');
  for(let i=0;i<20;i++){
   const u=Math.cos(i*2.4)*.23,v=-.74+i*.08;
   disk([u,v,.8],.19,i%2?'#50743e':'#274533');
   disk([u-.045,v-.025,.87],.1,i%3?'#90a94a':'#f2bc62');
  }
 }else if(kind==='sofa'){
  block(-.46,-.95,.92,1.9,.07,.38,'#445e54','#263933');
  for(const v of [-.84,.03])block(-.35,v,.8,.79,.39,.53,ramp([0,v,.53],[0,v+.79,.53],'#406059','#8caa85','#537063'),'#3e5e54');
  block(-.47,-.96,.22,1.91,.38,.91,'#97b498','#40534a','#4d6658');
  for(const v of [-.96,.81])block(-.48,v,.96,.17,.32,.73,'#72937a','#2e4b42');
  block(-.1,-.67,.42,.45,.54,.63,'#e2af69','#8e6647');
 }else if(kind==='table'){
  rect(-.9,-.35,2,1.12,0,shade);
  for(const u of [-.75,.75]){
   for(const d of [-1,1])tube([u,d*.43,0],[u,-d*.19,.79],.1,'#804328','#bb8a50');
   block(u-.065,-.5,.13,1,.25,.37,'#a5683f','#5c301d');
  }
  for(const v of [-.48,.29])block(-.97,v,1.94,.19,.33,.45,'#c88346','#693621');
  for(let i=0;i<3;i++)block(-1,-.32+i*.22,2,.205,.68,.84,i%2?'#d29657':'#c38448','#75492a');
  disk([.42,.04,.85],.2,'#ddd4b2');disk([.42,.04,.87],.14,'#faf0d3');
  block(-.52,-.16,.31,.32,.85,1.04,'#fee3a4','#993523');
 }else if(kind==='post'){
  shadow(0,0,1.3,.5);
  block(-.32,-.32,.64,.64,0,.27,'#ab8f64','#674633');
  block(-.19,-.19,.38,.38,.27,1.44,'#e4b676','#935331','#523120');
  block(-.26,-.26,.52,.52,1.24,1.44,'#ffc783','#c18c57');
  block(-.31,-.31,.62,.62,1.44,1.6,'#2e796b','#173f3c');
  disk([0,0,1.64],.1,'#ffd988');
 }
 c.restore();
}
// Vehicle coordinates are (across, front-to-back, height). Project height
// after turning the chassis so all vehicles share the same camera and sun.
function streetVehicle(c,o){
 const {kind,x,y}=o,turned=o.w>o.h;
 const truck=kind==='delivery',jeep=kind==='jeep',pickup=kind==='pickup',van=kind==='van';
 const paint=o.paint||'#e7a539',black='#111822',rubber='#0d1117',chrome='#c1c8be';
 const rgb=parseInt(paint.slice(1),16);
 function tint(f){
  const channel=n=>Math.round(f<0?n*(1+f):n+(255-n)*f);
  return 'rgb('+[rgb>>16,rgb>>8&255,rgb&255].map(channel).join(',')+')';
 }
 c.save();c.translate(x,y);c.lineJoin='round';c.lineCap='round';
 const {point,face,edge,disk,ramp,rect}=streetProjection(c,turned);
 // Bevel the corners, then connect corresponding edges of two cross sections.
 function ring(r,a,b,z,k){
  return [[-r+k,a,z],[r-k,a,z],[r,a+k,z],[r,b-k,z],[r-k,b,z],[-r+k,b,z],[-r,b-k,z],[-r,a+k,z]];
 }
 function shell(lo,hi,side,rear,corner){
  for(const i of [1,2,3,4,5]){
   face(i===2?side:i===4?rear:corner,lo[i],lo[i+1],hi[i+1],hi[i]);
  }
 }
 const belt=jeep||pickup?.89:van||truck?.93:.76;
 const height=van?1.79:truck?1.48:jeep?1.54:pickup?1.43:1.29;
 const r=jeep?.88:.93,curve=jeep||truck||van?.09:.2;
 const chassis=ring(.88,-1.93,1.93,.17,.18),waist=ring(r,-1.91,1.91,belt,curve);
 // Contact, cast shadow and rocker panels.
 for(let j=1;j<=9;j++){
  c.save();c.translate(j*.032,j*.05);
  face('#070c1215',...ring(.97,-1.96,1.96,0,.19));c.restore();
 }
 face('#080b10c2',...ring(.96,-1.97,1.97,0,.14));
 face(black,...chassis);
 shell(chassis,waist,ramp([r,0,belt],[r,0,.17],tint(-.15),tint(-.46),black),tint(-.4),tint(-.31));
 edge([r,-1.8,belt-.06],[r,1.8,belt-.06],tint(.28),.045);
 edge([r,-1.77,.26],[r,1.77,.26],black,.11);
 for(const v of [-1.24,1.26]){
  const rad=jeep?.435:.363;
  // The near wheel is seen obliquely. Only a thin strip of the far tire shows.
  rect(-1,v-rad,.2,rad*2,.36,rubber);
  for(const [scale,col] of [[1.13,black],[1,rubber],[.63,'#525963'],[.47,chrome],[.23,'#212939']]){
   const q=rad*scale;
   oval(c,...point([1,v,.37]),turned?q:q*.34,turned?q*.51:q,col);
  }
  edge([.94,v-rad,belt],[.94,v+rad,belt],jeep?black:tint(.16),jeep?.12:.065);
 }
 const deck=ramp([-.94,0,belt],[.94,0,belt],tint(-.19),tint(.35),paint,tint(.08),tint(-.38));
 face(deck,...waist);
 for(const d of [-1,1]){
  edge([d*.74,-1.77,belt],[d*.61,-1.02,belt],d<0?tint(.67):tint(-.31),.042);
  rect(d<0?-.81:.43,-1.89,.38,.16,belt,'#fff1c6');
  rect(d<0?-.84:.53,1.78,.31,.12,belt,'#fa4732');
  edge([d*.73,1.92,.42],[d*.73,1.92,belt-.05],'#981f21',.24);
  edge([d*.73,1.93,.61],[d*.73,1.93,.73],'#ff5038',.13);
 }
 edge([-.82,1.96,.24],[.82,1.96,.24],black,.14);
 edge([-.79,1.96,.32],[.79,1.96,.32],chrome,.042);
 edge([-.17,1.97,.46],[.17,1.97,.46],'#f1d499',.11);
 rect(-.39,-1.91,.78,.12,belt,black);
 if(jeep){
  for(let j=-3;j<=3;j++)rect(j*.13-.036,-1.88,.072,.29,belt,black);
  for(const d of [-1,1])disk([d*.64,-1.76,belt],.135,'#fff6cc');
 }else if(kind==='sedan'&&x%3===0){
  rect(-.58,-1.68,1.16,.41,belt,black);
  for(let j=0;j<6;j++)rect(-.52+j*.18,-1.62,.11,.28,belt,'#66717a');
 }
 // Glazed cab with tapered pillars, windshield reflections and door seams.
 const baseFront=truck||van?-1.53:-1.09;
 const roofFront=van?-.59:truck?-.91:jeep?-.62:-.36;
 const roofBack=truck?-.3:pickup?.2:van?1.74:jeep?1.3:.69;
 const baseBack=truck?-.18:pickup?.42:van?1.83:jeep?1.49:1.29;
 const roofR=van||truck||jeep?.8:.69;
 const sill=ring(.87,baseFront,baseBack,belt,.09),roof=ring(roofR,roofFront,roofBack,height,.1);
 const glass=ramp([0,baseFront,belt],[0,roofFront,height],'#162433','#365772','#81b1bf','#172b3d');
 face(black,...sill);
 shell(sill,roof,ramp(roof[2],sill[2],'#587482','#1f3948','#101d2a'),
  ramp(roof[5],sill[5],'#162737','#486474','#1c3040'),paint);
 face(glass,sill[0],sill[1],roof[1],roof[0]);
 face('#defaff70',[-.58,baseFront,belt],[-.39,baseFront,belt],[.02,roofFront,height],[-.17,roofFront,height]);
 for(const d of [-1,1]){
  edge(sill[d<0?0:1],roof[d<0?0:1],tint(.23),.058);
  edge([d*.85,baseFront+.23,belt],[d*1.04,baseFront+.17,belt+.1],black,.083);
  disk([d*1.02,baseFront+.17,belt+.1],.083,paint);
 }
 edge(sill[0],sill[1],black,.044);
 edge(roof[2],roof[3],tint(.5),.042);
 edge(sill[2],sill[3],black,.04);
 if(!truck){
  const pillar=pickup?.28:van?-.17:.01;
  edge([.88,pillar,belt],[roofR,pillar,height],paint,.095);
  edge([r,pillar,.34],[r,pillar,belt],tint(-.57),.03);
  edge([r,pillar-.23,belt-.15],[r,pillar-.07,belt-.15],chrome,.05);
 }
 if(!van&&!jeep&&!truck){
  edge(roof[4],sill[4],paint,.08);
  edge(roof[5],sill[5],tint(.21),.078);
  if(!pickup)for(let j=1;j<=4;j++){
   const t=j*.19,b=.58+t*.18,v=roofBack+t*(baseBack-roofBack),z=height+t*(belt-height);
   edge([-b,v,z],[b,v,z],'#a4bdc052',.021);
  }
 }
 const roofPaint=jeep?'#35413e':van?'#dbc38f':paint;
 face(roofPaint,...roof);
 face(ramp(roof[0],roof[4],'#ffffff70','#ffffff09','#07122145'),...roof);
 edge(roof[0],roof[1],'#fffbea9c',.047);
 edge(roof[4],roof[5],'#08131c9c',.062);
 if(!van&&x%3===0){
  const pane=(u,t)=>[u,baseFront+t*(roofFront-baseFront),belt+t*(height-belt)];
  for(let j=0;j<6;j++)edge(pane(.29,.45),pane(.29+.18*Math.sin(j*3),.45+.37*Math.cos(j*2)),'#cae0debb',.021);
 }
 if(truck){
  const bottom=ring(.98,-.29,1.91,.47,.04),lid=ring(.98,-.29,1.91,1.9,.04);
  shell(bottom,lid,'#868c85','#756d60','#53565b');
  for(let j=0;j<7;j++)edge([.99,.17+j*.24,.6],[.99,.17+j*.24,1.8],'#535555',.038);
  for(const d of [-1,1]){
   edge([d*.7,1.92,.62],[d*.7,1.92,1.84],chrome,.072);
   edge([d*.15,1.92,1.04],[d*.15,1.92,1.59],black,.052);
   edge([d*.81,1.92,.61],[d*.81,1.92,.91],'#ff3228',.096);
  }
  edge([0,1.92,.6],[0,1.92,1.86],black,.055);
  edge([.99,-.25,.7],[.99,1.85,.7],paint,.15);
  face(ramp(lid[0],lid[4],'#fff6df','#d0cbbc','#aba99f'),...lid);
  for(const v of [-.24,1.69])rect(-.94,v,1.88,.16,1.9,paint);
  for(const u of [-.9,.86])rect(u,-.07,.04,1.74,1.9,'#727571');
  for(let j=0;j<3;j++)rect(-.82,.02+j*.13,1.64,.05,1.9,'#a5a398');
  const brand={PIZZA:'#a63824',POST:'#24568a',PARTS:'#303843',TOOLS:'#935416',FREIGHT:'#286153'};
  rect(-.8,.53,1.6,.7,1.9,brand[o.cargo]||black);
  c.save();c.translate(...point([0,.88,1.9]));if(turned)c.rotate(Math.PI/2);
  c.scale(.025,.025);label(c,o.cargo,0,5,o.cargo.length>5?13:17,'#fff0c6');c.restore();
 }else if(van){
  for(let i=-3;i<=3;i++){
   rect(i*.19,-.42,.065,1.93,height,'#aa9059');
   rect(i*.19-.026,-.42,.026,1.93,height,'#fff0c7');
  }
  for(const d of [-1,1]){
   const door=(u,t)=>[d*u,1.84-.1*t,belt+(height-belt)*t];
   face('#ca842d',door(.04,0),door(.74,0),door(.7,1),door(.04,1));
   face('#142331',door(.1,.22),door(.68,.22),door(.64,.89),door(.1,.89));
   edge(door(.12,.77),door(.61,.77),'#73919a',.055);
   edge(door(.12,.11),door(.66,.11),'#ffdb80',.04);
  }
  edge([0,1.91,.5],[0,1.76,1.78],'#543a26',.046);
  edge([-.22,1.9,.86],[-.07,1.9,.86],black,.067);
 }else if(jeep){
  for(const u of [-.72,.72])edge([u,-.69,height],[u,1.23,height],black,.095);
  for(let j=0;j<4;j++)rect(-.78,-.55+j*.54,1.56,.083,height,black);
  for(const [z,r,col] of [[.88,.46,black],[1.07,.45,'#262a2b'],[1.08,.28,'#94a09e'],[1.1,.15,black]])disk([0,1.67,z],r,col);
  for(let i=0;i<12;i++)disk([.4*Math.cos(i*.524),1.67+.4*Math.sin(i*.524),1.1],.054,rubber);
 }else if(pickup){
  const bed=ring(.79,.39,1.7,belt,.04);
  face('#121920',...bed);
  rect(-.66,.48,1.3,1.01,belt,'#2d3c42');
  for(let j=-3;j<=3;j++)rect(j*.18-.03,.51,.06,.96,belt,'#516168');
  for(const d of [-1,1])edge([d*.83,.32,belt],[d*.83,1.73,belt],chrome,.059);
  rect(-.52,.91,.61,.51,belt,'#6d231e');rect(-.55,.81,.61,.45,belt,'#c84829');
  rect(-.46,.98,.4,.07,belt,'#ffd575');
  edge([-.68,1.74,belt],[.68,1.74,belt],chrome,.063);
 }
 c.restore();
}
// Cutaway buildings share the street camera. Use the collision tiles for
// each wall run, including breaks for side doors and adjoining garages.
function streetBuilding(c,lot,tile,plaque){
 const {x,y,w,h,name,garage,door,dy,dw}=lot;
 const homes={
  104:['brick','#b6573c','#edd19a','#273f4a','#813336'],
  108:['lap','#427679','#e1e3c6','#244752','#31535b'],
  112:['shingle','#806449','#eab776','#503438','#a9592f'],
  116:['lap','#bf914f','#fff0cc','#404b47','#476246'],
  118:['brick','#85555c','#cdb797','#41334a','#673452'],
  120:['shingle','#576d91','#cfdbdf','#24314b','#354776'],
  122:['lap','#798954','#ecd9ad','#42392c','#74412e']
 };
 const shops={
  CLINIC:['tile','#e6dbbb','#b34234','#394854'],
  MARKET:['brick','#bd6743','#f2d679','#225546'],
  LIBRARY:['brick','#854435','#ffe2ab','#43374c'],
  BAKERY:['lap','#bf7653','#fdd8a4','#643449'],
  CAFE:['timber','#447269','#ebca88','#412f35'],
  FLORIST:['lap','#627c53','#ffddce','#553951'],
  LAUNDRY:['tile','#428f96','#a7e3df','#164257'],
  PIZZA:['brick','#a44630','#f9d394','#532225'],
  SECURITY:['panel','#3c5778','#e2b759','#162b42'],
  HARDWARE:['panel','#976238','#ffbf45','#34383b'],
  TIMBER:['timber','#9e623a','#d5ad68','#3d3329'],
  'AUTO SHOP':['panel','#993a28','#ded1ac','#263644'],
  'BOAT WORKS':['lap','#2c6f85','#a8dcde','#183748']
 };
 const house=id=>homes[id]||(/^1[2-4]\d$/.test(id)?homes[Object.keys(homes)[Number(id)%7]]:null);
 const home=house(name),adjacent=house(name.slice(0,-1));
 const [material,wall,trim,roof,rug]=home||shops[name]||adjacent||['panel','#627983','#ccdbd6','#394351'];
 const back=dy===y?y+h-1:y,mid=x+w/2;
 const fill=(...args)=>box(c,...args),dot=(...args)=>oval(c,...args);
 const grad=(...args)=>clubGradient(c,...args);
 const {face,edge,rect}=streetProjection(c);
 const ink='#101923',gold='#ffdb8e';
 const checker=name==='PIZZA'||name==='LAUNDRY';
 if(garage){
  // Tire tracks, lane paint and a recessed drainage grate at the open bay.
  for(const d of [.25,.75]){
   const u=door+dw*d;
   fill(u-.13,y+1.6,.26,h-2,'#20272b44');
   for(let j=0;j<(h-2)*4;j++)fill(u-.13,y+1.6+j*.25,.26,.07,'#27232033');
  }
  for(const u of [door+.12,door+dw-.21]){
   fill(u,y+1.25,.09,h-2.5,name==='BOAT WORKS'?'#caefde':'#ffca54');
  }
  fill(door,dy-.28,dw,.24,ink);
  for(let i=0;i<dw*5;i++)fill(door+i*.2,dy-.25,.09,.17,'#68757a');
  if(name==='BOAT WORKS'){
   const a=mid,b=y+3.2;
   c.strokeStyle='#f0e4bc99';c.lineWidth=.09;c.beginPath();c.arc(a,b,.23,0,TAU);c.stroke();
   line(c,a,b+.2,a,b+1.44,c.strokeStyle,.11);line(c,a-.44,b+.52,a+.44,b+.52,c.strokeStyle,.1);
   c.beginPath();c.arc(a,b+.64,.81,.17,Math.PI-.17);c.stroke();
  }
 }else if(home){
  const a=x+1.65,b=y+1.7,rw=w-3.3,rh=h-3.4;
  fill(x+1,y+1,w-2,h-2,roof+'32');
  fill(a+.08,b+.1,rw,rh,'#0a0c1759');fill(a,b,rw,rh,rug);
  for(const k of [.08,.23]){
   c.strokeStyle=trim;c.lineWidth=.043;c.strokeRect(a+k,b+k,rw-k*2,rh-k*2);
  }
  c.save();c.translate(mid,y+h*.5);
  if(material==='lap'){
   for(let i=-1;i<=1;i++){
    c.save();c.translate(i*.94,0);c.rotate(Math.PI/4);
    fill(-.34,-.34,.68,.68,trim+'ae');fill(-.25,-.25,.5,.5,roof);c.restore();
   }
  }else if(material==='brick'){
   for(let j=0;j<8;j++){
    c.rotate(TAU/8);dot(0,rh*.18,.14,rh*.135,trim+'95');
   }
   dot(0,0,.18,.18,gold);
  }else{
   for(let j=-2;j<=2;j++)fill(j*.36-.07,-rh*.32,.14,rh*.64,trim+'88');
  }
  c.restore();
 }else if(checker){
  for(let j=0;j<(h-2)*2;j++)for(let i=0;i<(w-2)*2;i++)
   fill(x+1+i*.5,y+1+j*.5,.498,.498,(i+j)%2?roof+'e6':trim+'d9');
 }else{
  fill(x+1,y+1,w-2,h-2,wall+'54');
  if(name==='SECURITY')for(let j=1;j<h-1;j++)for(let i=1;i<w-1;i++)fill(x+i,y+j,.98,.98,'#39454d');
  if(name==='HARDWARE')for(const d of [-1,1])fill(mid+d*1.6,y+1,.1,h-2,'#f4b734');
 }
 // Feather the wall shadow against the floor without darkening door sills.
 for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)if(!tile(i,j)){
  if(tile(i,j+1))fill(i,j+1,1,.75,grad(0,j+1,0,j+1.75,'#0b1017ab','#0b101700'));
  if(tile(i+1,j))fill(i+1,j,.5,1,grad(i+1,0,i+1.5,0,'#070d19a1','#070d1900'));
 }
 function windowBay(i,j){
  const cool=garage||name==='SECURITY'||name==='LAUNDRY'||(i+j)%4===0;
  const a=i+.12,b=j+.16;
  fill(a-.07,b-.07,.9,.73,roof);
  fill(a,b,.76,.58,grad(a,b,a+.32,b+.58,...(cool?['#244354','#7ca6b5','#36455a']:['#ae6036','#ffd180','#fff4bb'])));
  fill(a+.355,b,.054,.58,roof);fill(a,b+.23,.76,.045,roof);
  fill(a-.08,b+.59,.94,.13,'#2f2425');fill(a-.1,b+.57,.98,.07,trim);
  if(home&&material==='lap')for(const d of [0,.78])fill(a+d-.08,b,.14,.54,roof);
  if(!cool)glow(c,i+.5,j+.56,1.3,'#ffba544c');
 }
 function cap(i,j,corner){
  const a=i+.055,b=j+.14;
  // Stone corner blocks and full-length side coping.
  fill(i,j,1.01,1.01,grad(i,0,i+1,0,wall,roof,ink));
  fill(a,b-.14,.69,1.01,grad(a,0,a+.69,0,trim,roof,roof));
  fill(a+.57,j,.055,1.01,trim+'a3');
  for(let k=0;k<4;k++)fill(i+.76,j+k*.25,.22,.03,'#00000055');
  if(!corner&&home){
   for(let k=0;k<3;k++){
    const t=j+k/3;
    fill(i+.1,t,.55,.038,'#0c15236e');fill(i+.12,t+.04,.54,.032,'#fff6cf4a');
   }
  }
  if(corner){
   fill(i,j,1,1,grad(0,j,0,j+1,trim,wall,ink));
   rect(i+.19,j+.41,.76,.62,.78,roof);
   rect(i+.25,j+.47,.62,.49,.8,trim);
   rect(i+.32,j+.54,.48,.35,.81,wall);
  }else if((j-y)%3===1){
   if(home){
    fill(i+.13,j+.04,.46,.87,roof);
    fill(i+.17,j+.08,.38,.79,grad(i+.17,0,i+.55,0,'#243844','#77a7af','#283948'));
    fill(i+.13,j+.47,.46,.05,trim);return;
   }
   fill(i+.1,j+.21,.53,.54,ink);
   for(let k=0;k<4;k++)fill(i+.16,j+.26+k*.12,.4,.056,trim);
  }
 }
 for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)if(!tile(i,j)){
  const end=i===x||i===x+w-1;
  if(end){cap(i,j,j===y||j===y+h-1);continue;}
  const bottom=j+1;
  fill(i,j,1.01,1.01,grad(0,j,0,bottom,ink,wall,wall,roof));
  if(material==='brick'||material==='tile'){
   for(let k=0;k<4;k++){
    const v=j+.23+k*.18;
    fill(i,v,1,.026,'#160f1c55');fill(i+(k%2?.19:.69),v,.029,.18,'#160f1c66');
   }
  }else if(material==='panel'||garage){
   for(let k=0;k<5;k++)fill(i+k*.2,j+.14,.066,.77,'#ffffff22');
  }else{
   for(let k=0;k<4;k++){
    fill(i,j+.2+k*.18,1,.05,'#1c102480');
    fill(i,j+.25+k*.18,1,.03,'#fff8ce47');
   }
  }
  fill(i,bottom-.14,1,.14,ink);fill(i,bottom-.17,1,.05,trim);
  if((i-x)%2===1&&!(j===back&&Math.abs(i+.5-mid)<1.35))windowBay(i,j);
  // Sloping roof cut, highlighted fascia and a return at each opening.
  face(roof,[i+.2,j+.59,1.38],[i+1.2,j+.59,1.38],[i+1.2,j+.89,1.31],[i+.2,j+.89,1.31]);
  edge([i+.2,j+.89,1.31],[i+1.2,j+.89,1.31],trim,.07);
  if(material==='shingle'||garage)for(const d of [.2,.53,.86])
   edge([i+d,j+.59,1.38],[i+d,j+.89,1.31],'#ffffff43',.038);
 }
 // Entrance lights and shutters stay on the two solid jambs.
 for(const d of [-1,1]){
  const i=d<0?door-.26:door+dw+.26;
  fill(i-.2,dy+.03,.4,.91,ink);fill(i-.15,dy+.05,.3,.86,trim);
  if(garage){
   for(let j=0;j<3;j++)fill(i-.15,dy+.11+j*.27,.3,.14,'#293239');
   dot(i,dy+.13,.11,.11,'#ffd65c');
  }else{
   fill(i-.145,dy+.21,.29,.48,roof);
   fill(i-.09,dy+.27,.18,.29,'#fff1af');glow(c,i,dy+.4,.86,'#ffbc587a');
  }
 }
 if(!home&&!garage){
  // Shop awnings project toward the street on either side of the door.
  for(const [start,end] of [[x+1,door-.5],[door+dw+.5,x+w-1]]){
   const count=Math.ceil((end-start)/.35);
   for(let i=0;i<count;i++){
    const a=start+i*(end-start)/count,b=start+(i+1)*(end-start)/count;
    const col=i%2?trim:wall;
    face(col,[a+.16,dy+.55,1.19],[b+.16,dy+.55,1.19],[b+.16,dy+.92,.96],[a+.16,dy+.92,.96]);
    face(i%2?trim:roof,[a+.16,dy+.92,.96],[b+.16,dy+.92,.96],[b+.16,dy+.92,.68],[a+.16,dy+.92,.68]);
   }
  }
 }
 if(home&&material!=='brick'){
  for(const d of [-1,1]){
   const u=mid+d*(w/2-1.56);
   fill(u-.47,back+.64,.94,.24,'#73432c');
   for(let k=0;k<7;k++){
    const a=u-.41+k*.13,v=back+.59+.056*Math.cos(k*3);
    dot(a,v,.14,.12,k%2?'#246342':'#7a9b36');
    if(k%2)dot(a,v-.08,.066,.07,material==='lap'?'#ffd877':'#ec7772');
   }
  }
 }
 if(garage){
  for(const i of [x+.43,x+w-.57])for(let j=y+1;j<y+h-1;j++){
   if(tile(Math.floor(i),j))continue;
   fill(i,j,.13,1,ink);fill(i+.04,j,.05,1,'#c2cacc');
  }
  if(name==='AUTO SHOP'){
   for(const i of [x+.18,x+w-.85])for(let j=0;j<3;j++){
    fill(i,y+1.4+j*1.48,.63,1.37,'#291d23');
    for(let k=0;k<4;k++)fill(i+.04,y+1.5+j*1.48+k*.29,.55,.19,'#bb4135');
   }
  }
 }
 const width=Math.min(w-1.5,Math.max(1.65,name.length*.23+.55));
 if(home){
  // Gable above the house number, on the wall opposite the entrance.
  const peak=[mid+.32,back+.72,2.22],a=[mid-1.1,back+.72,1.1],b=[mid+1.48,back+.72,1.1];
  face(wall,a,b,peak);edge(a,peak,trim,.095);edge(peak,b,trim,.095);
 }
 // A rear entrance can interrupt the wall opposite the main door.
 const labelX=name==='LAUNDRY'?x+w-3:mid;
 if(garage&&name!=='AUTO SHOP'){
  // Raised parapet keeps the bay number above the workbench.
  fill(x+.36,back-.22,w-.72,.69,grad(0,back-.22,0,back+.47,trim,roof,ink));
  for(let u=x+.46;u<x+w-.4;u+=.21)fill(u,back-.19,.046,.55,'#ffffff51');
  for(const u of [x+.54,x+w-.54]){
   dot(u,back+.09,.16,.16,ink);dot(u,back+.07,.095,.095,gold);
   glow(c,u,back+.07,.48,'#ffb64266');
  }
 }
 if(name==='LAUNDRY'){
  // Washer doors are in the wall, outside the free floor space.
  for(const u of [x+.46,x+w-.56])for(let j=0;j<3;j++){
   const v=y+1.58+j;
   fill(u-.41,v-.46,.82,.92,'#102635');
   fill(u-.37,v-.43,.74,.82,'#c5d7c9');
   dot(u,v+.04,.32,.32,ink);dot(u,v+.04,.24,.24,'#397996');
   dot(u-.06,v-.03,.12,.08,'#80d8db');fill(u-.28,v-.36,.24,.06,'#254451');
  }
 }
 if(name==='SECURITY'){
  for(const d of [-1,1]){
   const a=mid+d*1.64;
   fill(a-.27,back+.23,.54,.54,ink);
   fill(a-.19,back+.3,.38,.31,d<0?'#6ccfff':'#ff6352');
   glow(c,a,back+.43,.73,d<0?'#278cffb0':'#ff3f29b0');
  }
 }
 if(name==='TIMBER'||name==='HARDWARE'){
  for(const side of [x+.48,x+w-.56])for(let j=0;j<h-2;j++){
   const v=y+1+j;
   if(name==='TIMBER'){
    for(let k=0;k<3;k++){
     const u=side-.41+k*.27;
     fill(u,v,.26,1,grad(u,0,u+.26,0,'#7e482d','#edb569','#643d28'));
     if(j%2===0)fill(u,v+.28,.26,.13,'#1d252d');
    }
   }else{
    fill(side-.4,v,.78,.97,'#27303a');
    for(let k=0;k<3;k++)fill(side-.33,v+.11+k*.28,.64,.14,k===1?'#a33622':'#cc7a32');
   }
  }
 }
 if(name!=='AUTO SHOP')plaque(name,labelX,back+(garage?.08:.51),width,.68,home?16:13,wall,roof);
}
// Cedar Courts uses its own outdoor palette and cutaway homes, baked once per mission.
// Sparse scenery beyond the collision grid. Kept separate from playable tiles.
function courtsBackdrop(c,x,y,w,h){
 box(c,x,y,w,h,'#465f40');
 for(let j=Math.floor(y/2);j*2<y+h;j++){
  box(c,x,j*2,w,2,j%2?'#82974b11':'#31452712');
 }
 for(const lane of [-7,world.H+3]){
  box(c,x,lane-.34,w,4.68,'#817f66');box(c,x,lane,w,4,'#464d4b');
  for(let i=Math.floor(x/3)*3;i<x+w;i+=3)box(c,i,lane+2,1.45,.08,'#c3ac72');
 }
 box(c,-7.35,-7,4.7,world.H+14,'#817f66');box(c,-7,-7,4,world.H+14,'#464d4b');
 for(let j=-2;j<world.H+3;j+=3)box(c,-5,j,.08,1.45,'#c3ac72');
}
// Radius is measured from the tip back along the street. The extra width
// of the turning circle comes from the sidewalk, never from adjacent lots.
function streetEnds(c,road,mini=false,concealed=false){
 const {x,y,w,h,start}=road,horizontal=w>h,half=Math.min(w,h)/2;
 // Keep Mural Lane a dead end on the map until the county spur is discovered.
 const end=concealed&&x===51&&y===14?2.55:road.end;
 const length=Math.max(w,h);
 if(mini){
  if(horizontal)box(c,x+start,y,w-start-end,h,'#72808b');
  else box(c,x,y+start,w,h-start-end,'#72808b');
 }
 function turn(radius,reverse){
  if(!radius)return;
  const tip=reverse?length:0;
  c.save();c.translate(x+(horizontal?tip:half),y+(horizontal?half:tip));
  c.rotate((horizontal?0:Math.PI/2)+(reverse?Math.PI:0));
  if(mini)oval(c,radius,0,radius,radius,'#72808b');
  else{
   const angle=Math.asin(half/radius),join=radius+Math.sqrt(radius*radius-half*half);
   // Replace the square asphalt corners with paving and a continuous curved curb.
   box(c,0,-half,join+.02,half*2,'#989384');
   for(let i=-half+1;i<half;i++)line(c,0,i,join,i,'#69695e',.026);
   for(let i=1;i<join;i++)line(c,i,-half,i,half,'#69695e',.026);
   function arc(r,color,width){
    c.beginPath();c.arc(radius,0,r,angle,TAU-angle);
    if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke();}
    else{c.fillStyle=color;c.fill();}
   }
   arc(radius+.12,'#67665a',.24);
   arc(radius+.1,'#c1b69e',.14);
   arc(radius,'#3e4346');
   arc(radius-.06,'#e6d5aa',.11);
   for(let a=angle+.16;a<TAU-angle;a+=.32){
    const dx=Math.cos(a),dy=Math.sin(a);
    line(c,radius+dx*(radius+.04),dy*(radius+.04),radius+dx*(radius+.19),dy*(radius+.19),'#625f54',.024);
   }
   for(let i=1;i<=76;i++){
    const a=i*2.4,d=Math.sqrt(i/77)*(radius-.2);
    box(c,radius+Math.cos(a)*d,Math.sin(a)*d,.07,.028,i%2?'#ffffff18':'#12151e4a');
   }
  }
  c.restore();
 }
 turn(start,false);turn(end,true);
}
// Find the sidewalk quadrant where three asphalt tiles meet. Cache it for
// both map scales so redrawing the radar never scans the street grid.
const curbPlans=new WeakMap();
function streetCorners(c,mini=false,concealed=false){
 const site=world.neighborhood;
 let corners=curbPlans.get(site);
 if(!corners){
  corners=[];
  const tile=(x,y)=>world.tiles[y*world.W+x];
  for(let y=1;y<world.H-1;y++)for(let x=1;x<85;x++){
   if(tile(x,y)!==2)continue;
   for(const sx of [-1,1])for(const sy of [-1,1]){
    if(tile(x-sx,y)!==3||tile(x,y-sy)!==3||tile(x-sx,y-sy)!==3)continue;
    // Leave a full sidewalk where adjacent junctions share a narrow strip.
    const clear=tile(x+sx,y)===2&&tile(x,y+sy)===2&&tile(x+2*sx,y)!==3&&tile(x,y+2*sy)!==3;
    const grass=tile(x+sx,y+sy)===4;
    const r=x===2?.5:clear?1.6:.95;
    corners.push({x:x+(sx<0?1:0),y:y+(sy<0?1:0),sx,sy,r,grass});
   }
  }
  // Outside bends on the southern loops, excluding the capped dead ends.
  for(const [x,y,sx,sy,r] of [[2,103,1,1,1],[2,107,1,-1,.5],[2,129,1,1,.5],
   [2,132,1,-1,1],[41,132,-1,-1,2],[50,132,1,-1,2],[83,132,-1,-1,2]])
   corners.push({x,y,sx,sy,r,outer:true});
  curbPlans.set(site,corners);
 }
 for(const {x,y,sx,sy,r,grass,outer} of corners){
  if(concealed&&x===83&&!outer)continue;
  c.save();c.translate(x,y);c.scale(sx,sy);
  const end=Math.PI*1.5;
  function wedge(radius,color){
   c.beginPath();c.moveTo(r-radius,r-radius);
   c.arc(r,r,radius,Math.PI,end);c.closePath();c.fillStyle=color;c.fill();
  }
  function curve(radius,width,color){
   c.beginPath();c.arc(r,r,radius,Math.PI,end);
   c.lineWidth=width;c.strokeStyle=color;c.stroke();
  }
  if(mini)wedge(r,outer?'#253e49':'#72808b');
  else{
   const side=outer?1:-1;
   if(grass&&r>1){
    wedge(r-1,'#989384');
    curve(r-1,.04,'#655f51');
   }
   wedge(r+.11,outer?'#9c9684':'#404549');
   curve(r+side*.05,.11,'#e6d5aa');
   curve(r-side*.04,.07,'#655f51');
   curve(r-side*.13,.12,'#c4baa3');
   for(let i=1;i<5;i++){
    const angle=Math.PI+i*Math.PI/10,dx=Math.cos(angle),dy=Math.sin(angle);
    const reach=r-side*(i===2?Math.min(.94,r-.1):.2);
    line(c,r+dx*r,r+dy*r,r+dx*reach,r+dy*reach,'#615c50',.025);
   }
  }
  c.restore();
 }
}
function paintCourts(c,rnd){
 courtsBackdrop(c,0,0,floorWidth(world.levels[0]),world.H);
 const site=world.neighborhood;
 const fill=(...a)=>box(c,...a),stroke=(...a)=>line(c,...a),dot=(...a)=>oval(c,...a);
 function sign(text,x,y,size,color){
  c.save();c.translate(x,y);c.scale(.025,.025);label(c,text,0,0,size,color);c.restore();
 }
 function poly(color,...points){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fillStyle=color;c.fill();
 }
 function plaque(text,x,y,w,h,size,top,bottom){
  const a=x-w/2,b=y-h/2;
  fill(a+.1,b+.14,w,h,'#09151ac4');
  fill(a+.05,b+.06,w,h,'#423728');
  fill(a,b,w,h,clubGradient(c,a,b,a,b+h,top,bottom));
  fill(a,b,w,.04,'#ffedc2');
  fill(a,b+h-.05,w,.05,'#171e22');
  for(const u of [a+.12,a+w-.12])dot(u,y,.042,.042,'#f7d392');
  sign(text,x,y+.008*size,size,'#fff2cd');
 }
 const tile=(x,y)=>world.tiles[y*world.W+x];
 const palette=['#172823','#a57150','#a09a87','#42474b','#537446','#ac6540','#a3724a'];
 for(let y=1;y<world.H-1;y++)for(let x=1;x<world.levels[0].w-1;x++){
  const t=tile(x,y);
  if(x>=85&&!t)continue;
  fill(x,y,1.02,1.02,palette[t]);
  fill(x,y,1,1,'rgba(8,18,25,'+rnd()*.1+')');
  if(t===1||t===6)for(let j=0;j<4;j++){
   fill(x,y+j/4,1,.022,'#4d352a88');fill(x+(j%2?.33:.85),y+j/4,.018,.25,'#4d352a77');
  }
  if(t===2){fill(x,y,1,.035,'#55534a');fill(x,y,.035,1,'#55534a');}
  for(let j=0;j<13;j++){
   const u=x+rnd(),v=y+rnd();
   if(t===4)stroke(u,v,u+.04,v-.09,j%2?'#b0bb583d':'#142a2766',.035);
   else fill(u,v,.08*rnd(),.03,j%2?'#fff8cf25':'#0d151d40');
  }
  if(t===3)for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])if(tile(x+a,y+b)===2){
   fill(x+(a>0?.9:0),y+(b>0?.9:0),a?.1:1,b?.1:1,'#e6d5aa');
  }
 }
 for(const road of site.roads){
  const {x,y,w,h,start,end}=road,horiz=w>h;
  streetEnds(c,road);
  for(let i=0;i<(horiz?w:h);i+=2){
   if(i<start*2||i+1>Math.max(w,h)-end*2)continue;
   const u=x+(horiz?i:w/2),v=y+(horiz?h/2:i);
   if(site.roads.some(r=>(r.w>r.h)!==horiz&&u>=r.x&&u<r.x+r.w&&v>=r.y&&v<r.y+r.h))continue;
   fill(u,v,horiz?1:.085,horiz?.085:1,'#efbf65c4');
  }
 }
 streetCorners(c);
 // Continue County Road into the distance without creating another exit.
 const {x:edge,y:lane,length:span}=site.outbound;
 c.save();c.translate(edge,lane);
 fill(0,-1,span,6,'#736f5f');fill(0,0,span,4,'#3d4246');
 for(const y of [.12,3.8])fill(0,y,span,.065,'#e2dcc1');
 for(let i=0;i<span;i+=2){
  fill(i,2,1,.085,'#dfb465');
  for(const y of [-.6,4.6]){
   fill(i+.3,y,.12,.38,'#393f43');fill(i+.3,y,.12,.1,'#ffd473');
  }
 }
 const fog=c.createLinearGradient(0,0,span,0);
 fog.addColorStop(0,'#060c1100');fog.addColorStop(.45,'#465f4033');fog.addColorStop(1,'#465f40');
 fill(0,-1,span,6,fog);c.restore();
 for(const [x,y] of [[15,12],[15,17],[15,24],[36,18],[50,13],[50,18],[64,13]])
  for(let j=0;j<7;j++)fill(x+.16+j*.53,y,.32,.86,'#f5f2dba3');
 for(const [x,y,w,h] of site.drives){
  fill(x,y,w,h,'#d4c8ac5a');
  for(const side of [.2,.8])fill(x+w*side,y,.11,h,'#423e3544');
 }
 for(let y=22;y<38;y+=2)if(y<27||y>31)fill(41,y,3.75,.07,'#fff7b0');
 for(const [x,y,r] of site.water){
  fill(x,y,1.02,1.02,r>.91?'#779a78':r>.73?'#367a78':'#225366');
  for(let i=0;i<6;i++)fill(x+rnd()*.7,y+rnd(),.12+rnd()*.36,.045,i%2?'#aae2d658':'#132e4959');
  if(r>.86&&rnd()<.55)for(let j=0;j<6;j++)stroke(x+.5,y+.7,x+rnd(),y-rnd()*.4,'#a7aa5a',.06);
 }
 for(let i=0;i<55;i++)fill(71+rnd()*4,28+rnd()*12,.2+rnd(),.055,'#ffcf804d');
 // Capped brick piers and iron panels sit on the solid side of the property line.
 function fence(x,y,length,vertical=false){
  c.save();c.translate(x,y);
  if(vertical)c.transform(0,1,1,0,0,0);
  const band=(v,h,color)=>fill(0,v,length,h,color);
  band(.24,.94,'#10201b55');
  band(.48,.48,clubGradient(c,0,.48,0,.96,'#9c7961','#684e42','#342e2c'));
  band(.66,.035,'#443632');band(.82,.035,'#463532');
  for(let i=0;i<length;i+=.5){
   fill(i,.5,.025,.16,'#473935');fill(i+.25,.69,.025,.13,'#473935');
  }
  band(.39,.16,'#d7bc91');band(.53,.055,'#5d4d3a');
  for(let i=.1;i<length;i+=.2){
   fill(i,-.16,.067,.6,'#142527');fill(i,-.15,.019,.54,'#8d9680');
  }
  for(const v of [-.08,.24]){
   band(v,.082,'#142324');band(v,.022,'#959983');
  }
  const count=Math.ceil(length/3);
  for(let i=0;i<=count;i++){
   const u=i*length/count;
   fill(u-.25,-.18,.5,1.16,'#392e29');
   for(let j=0;j<5;j++)fill(u-.22,-.14+j*.21,.44,.18,clubGradient(c,u-.22,0,u+.22,0,'#be9270','#946445','#603c31'));
   fill(u-.31,-.29,.62,.41,'#57443a');
   fill(u-.31,-.33,.62,.32,'#e3cda7');fill(u-.23,-.29,.46,.22,'#bfa583');
   if(i%3===0){
    fill(u-.13,.17,.26,.38,'#302c24');fill(u-.09,.21,.18,.24,'#ffda87');
   }
  }
  c.restore();
 }
 fence(.2,.6,world.H-1,true);
 for(const y of [.16,world.H-1])fence(.6,y,84.8);
 for(const x of [45.3,46]){fence(x,.5,26.5,true);fence(x,31,world.H-31.5,true);}
 // The eastern wall follows the randomized club frontage and County Auto spur.
 const start=site.dy+(site.dx?10:6),end=site.dy+23,limit=site.outbound.x;
 fence(85,.5,start-.5,true);fence(85,end,world.H-end-.5,true);
 fence(85,end,limit-85);
 fence(site.countyX,site.dy+5,20);
 fence(limit,site.dy+5.5,8.5,true);fence(limit,site.dy+18,5,true);
 plaque('COUNTY AUTO  /  SERVICE',96+site.dx,5.5+site.dy,14,1.08,24,'#b05032','#63211f');
 for(const l of site.lots)streetBuilding(c,l,tile,plaque);
 // Frame the actual collision openings, including shared walls and back doors.
 for(const {x,y,w,h,side} of site.entries){
  c.save();c.translate(x+w/2,y+h/2);
  if(side)c.rotate(Math.PI/2);
  const half=(side?h:w)/2,depth=side?w:h;
  fill(-half,-depth/2,half*2,depth,'#426560');
  for(const d of [-1,1]){
   const edge=d*half;
   fill(edge-.1,-depth/2,.2,depth,'#192e30');
   fill(edge-.055,-depth/2,.11,depth,'#98ffe2');
   glow(c,edge,0,.72,'#67ffce80');
   const v=d*(depth/2-.09);
   fill(-half+.12,v-.035,half*2-.24,.07,'#c0ffe6');
   for(const k of [-1,1])stroke(k*.25,d*.09,0,d*.27,'#e1fff0',.075);
  }
  c.restore();
 }
 // Rubber play surface, hopscotch and a timber pavilion with an open center.
 for(let j=18;j<24;j++)for(let i=22;i<34;i++){
  fill(i,j,.99,.99,(i+j)%2?'#501e2314':'#ffd58215');
  fill(i,j,1,.021,'#35232048');fill(i,j,.022,1,'#35232048');
 }
 for(const [x,y,rx,ry] of [[25,19.7,2.3,1.3],[31,21.6,1.67,2.12]]){
  dot(x,y,rx,ry,'#462e2844');dot(x,y,rx-.08,ry-.08,'#184c5388');
 }
 c.lineWidth=.09;c.strokeStyle='#f6d795';c.strokeRect(22.2,18.2,11.6,5.6);
 for(let i=0;i<6;i++){
  const x=27.2+i%2*.71,y=19+Math.floor(i/2)*.75;
  c.strokeRect(x,y,.68,.72);sign(String(i+1),x+.34,y+.52,14,'#ffe8b7');
 }
 for(const [x,y,a] of [[60.5,29.4,0],[60.5,35.6,Math.PI],[57.4,32.5,-Math.PI/2],[63.6,32.5,Math.PI/2]]){
  c.save();c.translate(x,y);c.rotate(a);
  poly('#0c191c77',[-3.5,-.39],[3.5,-.39],[2.25,.86],[-2.25,.86]);
  poly(clubGradient(c,0,-.7,0,.55,'#468977','#24645e','#113b3d'),[-3.5,-.7],[3.5,-.7],[2.25,.55],[-2.25,.55]);
  for(let i=-3;i<=3;i+=.38)stroke(i,-.6,i*.68,.47,'#43988c',.08);
  fill(-3.5,-.73,7,.14,'#c6ac76');
  for(const d of [-1,1]){
   stroke(3.45*d,-.67,2.23*d,.53,'#143331',.15);
   stroke(3.45*d,-.73,2.23*d,.47,'#e4bc7b',.08);
  }
  c.restore();
 }
 for(const j of [32,33.88]){
  fill(64,j,5,.11,'#563e2e');
  for(let i=64;i<69;i++){
   stroke(i+.12,j,i+.04,j-.33,'#51321e',.21);
   dot(i+.04,j-.33,.13,.115,'#e5c593');
  }
  stroke(64.04,j-.31,68.04,j-.31,'#ba8c58',.09);
 }
 plaque('LAKE PAVILION',60.5,29.83,3.42,.59,12,'#965e33','#482116');
 // Stop lines face approaching lanes. The signs sit on the curb.
 for(const [x,y,angle] of [[14.4,17.5,0],[20.6,12.5,2],[14.4,29.5,0],[20.6,24.5,2],
   [35.4,17.6,0],[49.5,18.6,0],[55.5,13.5,2],[63.5,18.6,0],[68.5,13.5,2],
   [14.4,80.5,0],[35.5,93.5,0],[14.4,107.5,0],[35.5,128.5,2],[55.5,76.5,2],[77.5,103.5,0],[55.5,113.5,2],[77.5,128.5,2],
   [14.4,57.5,0],[20.6,52.5,2],[35.5,57.5,0],[55.5,53.5,2],[77.5,58.5,0]]){
  c.save();c.translate(x,y);c.rotate(angle*Math.PI/2);
  fill(-.33,-2.35,.13,1.76,'#f6f1dad6');c.restore();
  // Place the post on the sidewalk while leaving the stop bar in its lane.
  const corner=curbPlans.get(site).find(k=>!k.outer&&Math.abs(k.x-x)<1&&Math.abs(k.y-y)<1);
  const post=corner?{x:corner.x+.82*corner.sx,y:corner.y+.82*corner.sy}:{x,y};
  outdoorProp(c,{...post,kind:'stop'});
 }
 c.save();c.translate(site.dx,site.dy);
 // Hipped tile roof with a recessed portico and a raised central pediment.
 fill(75,1,10,9,'#291e20');
 const roofSlope=(a,b,d,e,color)=>{
  poly(color,a,b,d,e);
  for(let i=1;i<13;i++){
   const t=i/13;
   stroke(a[0]+t*(e[0]-a[0]),a[1]+t*(e[1]-a[1]),b[0]+t*(d[0]-b[0]),b[1]+t*(d[1]-b[1]),'#30151b66',.038);
  }
  for(let i=1;i<22;i++){
   const t=i/22;
   stroke(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),e[0]+t*(d[0]-e[0]),e[1]+t*(d[1]-e[1]),'#fbb67442',.045);
  }
 };
// The east wing steps back from the main portico. Its upper French doors
 // open onto the same timber deck and railing gap as the 2F jump tile.
 const grad=(...a)=>clubGradient(c,...a);
 function masonry(x,y,w,h){
  fill(x,y,w,h,'#614236');
  for(let j=0;j<h/.24;j++)for(let i=0;i<w/.56+1;i++){
   const l=x+i*.56-(j%2)*.28,r=Math.min(x+w,l+.54);
   if(r<=l||l>=x+w)continue;
   fill(Math.max(x,l),y+j*.24,r-Math.max(x,l),Math.min(.215,h-j*.24),['#97563e','#a16146','#884939','#a5674b'][(3*i+7*j)%4]);
  }
  fill(x,y,w,h,grad(x,y,x,y+h,'#1b131d94','#f4ab640e','#3218235c'));
 }
 function cornice(x,y,w){
  fill(x,y+.06,w,.37,'#301b1cb5');
  fill(x-.04,y,w+.08,.24,grad(0,y,0,y+.24,'#fff1c1','#d2a778','#8e6545','#55392e'));
  fill(x-.08,y-.055,w+.16,.085,'#f5d19c');
 }
 function clubWindow(u,v,w,h,lit){
  fill(u-.1,v-.1,w+.2,h+.2,'#cfaa7b');
  fill(u-.055,v-.055,w+.11,h+.14,'#2b1a1c');
  fill(u,v,w,h,grad(u,v,u+.4,v+h,...(lit?['#764129','#ffda8a','#c36a32']:['#132936','#426174','#98afae','#304654'])));
  poly('#fff9db36',[u,v+h*.66],[u+w*.66,v],[u+w*.86,v],[u,v+h*.9]);
  fill(u,v,w,.14,'#161c24a6');
  for(const f of [.32,.71])fill(u,v+h*f,w,.054,'#392b26');
  fill(u+w*.47,v,.067,h,'#352b28');
  fill(u-.14,v+h+.06,w+.28,.16,'#63402b');
  fill(u-.17,v+h+.03,w+.34,.09,'#ffe2af');
  if(lit)glow(c,u+w/2,v+h*.62,.96,'#ffbe5440');
 }
 function pillar(x,top,bottom,r){
  fill(x-r+.11,top+.15,r*2+.1,bottom-top,'#27191c66');
  fill(x-r,top,2*r,bottom-top,grad(x-r,0,x+r,0,'#835c43','#e1bd8f','#fff1bf','#c8a478','#78533c'));
  for(const k of [-.5,0,.5])fill(x+k*r,top,.022,bottom-top,'#58362350');
  for(const y of [top,bottom-.25]){
   fill(x-r*1.46,y,r*2.92,.29,'#735039');
   fill(x-r*1.46,y,r*2.92,.18,'#e6c28c');
   fill(x-r*1.5,y,r*3,.055,'#fff1c4');
  }
 }
 masonry(84.6,1,4.4,5);
 for(const x of [85.25,88.78])pillar(x,3.72,5.91,.15);
 for(const x of [85.9,87.55])clubWindow(x,4.16,1.02,1.35,false);
 fill(85,3.75,4,2,grad(0,3.75,0,5.75,'#090f18ed','#1a101723'));
 for(const x of [85.4,88.48])poly('#674731',[x,3.92],[x+.28,3.92],[x,4.78]);
 // Upper landing and a pair of glazed doors set into the wing.
 fill(85.84,1.25,2.94,2,'#e3be88');
 fill(85.94,1.36,2.74,1.85,'#19272a');
 for(const x of [86.02,87.33]){
  fill(x,1.44,1.22,1.61,grad(x,1.44,x+.45,3,'#183139','#6c9397','#203941'));
  for(const j of [1.92,2.42,2.94])fill(x,j,1.22,.068,'#28322f');
  fill(x+.57,1.44,.07,1.6,'#2b312e');
 }
 cornice(84.78,1.07,4.25);
 plaque('2F',87.33,1.61,1.17,.42,12,'#305253','#102f31');
 const gap=site.dumpster.x-site.dx;
 for(let j=0;j<5;j++){
  const y=2.91+j*.19;
  fill(84.92,y,4.13,.2,grad(0,y,0,y+.2,'#e9bb7a','#a76b3b','#653c29'));
 }
 cornice(84.94,3.87,4.08);
 for(const [a,b] of [[84.95,gap-.67],[gap+.67,89]]){
  for(let i=a;i<b;i+=.25)fill(i,3.13,.055,.73,'#17282b');
  fill(a,3.1,b-a,.13,'#162c34');fill(a,3.1,b-a,.038,'#bfcfbe');
  for(const x of [a,b]){
   fill(x-.055,3.02,.11,.84,'#203336');dot(x,3,.095,.09,'#dfb775');
  }
 }
 for(const d of [-1,1])stroke(gap+d*.31,3.4,gap,3.59,'#fff1b7',.07);
 // Two storeys share one plinth and projecting window bays.
 masonry(75,3.83,10,6.17);
 fill(75,10,10,3,grad(0,10,0,13,'#72543e','#c3a680','#ae9276'));
 for(let i=1;i<10;i++)fill(75+i,10,.025,3,'#44332775');
 for(const v of [10.4,11.4,12.4])fill(75,v,10,.035,'#4b383774');
 fill(78,10,3,3,'#662732');
 for(const u of [78.13,80.81])fill(u,10,.047,3,'#edbb65');
 for(const x of [75.55,76.84,78.22,79.58,80.94,82.29,83.57]){
  clubWindow(x,4.34,.87,1.62,x===76.84||x===80.94||x===83.57);
  if(x<78||x>81)clubWindow(x,7.56,.87,1.78,true);
 }
 // Wide central fanlight over the recessed main doors.
 fill(78.09,7.28,2.82,2.72,'#332322');
 fill(78.25,7.4,2.5,2.6,grad(0,7.4,0,10,'#162738','#345759','#ffc674'));
 for(let i=1;i<=4;i++)fill(78.25+i*.5,7.4,.065,2.6,'#362825');
 for(const v of [7.98,8.76,9.49])fill(78.25,v,2.5,.08,'#432f28');
 for(const u of [75.24,77.95,81.15,84.75]){
  poly('#140f1b66',[u-.22,9.86],[u+.28,9.86],[u+.9,10.7],[u+.25,10.7]);
  pillar(u,7.08,9.98,.22);
  pillar(u,3.92,6.46,.16);
 }
 cornice(75,6.39,10);
 for(const x of [75.6,82.13]){
  for(let i=0;i<10;i++)fill(x+i*.238,5.72,.045,.62,'#172a2e');
  fill(x-.06,5.68,2.34,.085,'#243d40');fill(x-.06,5.66,2.34,.035,'#ffe2aa');
 }
 // Hip roof and a deep triangular pediment over the center bay.
 const west=[74.9,.9],east=[85.05,.9],left=[74.9,3.94],right=[85.05,3.94];
 const ridge=[76.65,1.8],tip=[83.12,1.8];
 roofSlope(west,east,tip,ridge,'#9c4e36');
 roofSlope(left,right,tip,ridge,grad(0,1.8,0,4,'#bd6441','#723329','#472327'));
 roofSlope(west,left,ridge,ridge,'#8b4732');
 roofSlope(east,right,tip,tip,'#5d2d27');
 for(const [a,b] of [[west,ridge],[east,tip],[left,ridge],[right,tip],[ridge,tip]]){
  stroke(...a,...b,'#55261c',.15);stroke(...a,...b,'#d38a57',.065);
 }
 cornice(74.91,3.81,10.14);
 poly('#41232288',[76.56,4.25],[79.75,2.04],[83.24,4.25]);
 poly('#ffe1a4',[76.24,3.8],[79.64,1.65],[83.04,3.8]);
 poly('#975c39',[76.68,3.68],[79.64,1.84],[82.6,3.68]);
 poly('#244448',[77.01,3.6],[79.64,2.03],[82.27,3.6]);
 dot(79.64,2.99,.49,.49,'#deac62');dot(79.64,2.99,.414,.414,'#163b39');
 for(let j=0;j<3;j++)poly('#ffe1a5',[79.64,2.61+j*.16],[79.38-j*.05,3.05+j*.16],[79.9+j*.05,3.05+j*.16]);
 plaque('CEDAR COUNTRY CLUB',79.79,6.81,7.78,.88,23,'#365655','#0d2428');
 clubSign(c,'MAIN ENTRANCE',79.5,12.12,13,'#b6ffe1');
 c.restore();
 for(const o of world.links)if(!world.level(o.x))clubDoor(c,o);
 filledDumpster(c,site.dumpster);
 for(const [x,y,w,h] of [...site.barriers,...site.closure]){
  outdoorProp(c,{x:x+w/2,y:y+h/2,w,h,kind:'barrier'});
 }
 for(const [x,y,w,h] of site.fallen){
  c.save();c.translate(x+w/2,y+h/2);if(h>w)c.rotate(Math.PI/2);
  const half=Math.max(w,h)/2;
  fill(-half,-.31,2*half,.91,'#101b18a3');
  // Forked limbs and leaf clusters distinguish the fallen trunks from street rails.
  for(let i=1;i<2*half-1;i++){
   const u=i-half,d=i%2?1:-1;
   stroke(u,0,u+.52,.44*d,'#38251c',.19);
   stroke(u,-.04,u+.53,.44*d-.04,'#ae7e49',.08);
   stroke(u+.17,d*.16,u-.19,d*.48,'#553820',.11);
   if(i>half*.85)for(let j=0;j<12;j++){
    const a=u-.18+rnd()*.9,b=d*(.13+rnd()*.32);
    dot(a,b,.22,.17,['#203626','#41632f','#63844b','#92a74b'][j%4]);
   }
  }
  fill(-half+.13,-.36,2*half-.26,.63,clubGradient(c,0,-.36,0,.27,'#b38958','#704526','#301f17'));
  for(let i=0;i<40;i++){
   const u=-half+.25+rnd()*(2*half-1),v=rnd()*.5-.33;
   stroke(u,v,u+.14+rnd()*.47,v+.02,'#28181499',.047);
  }
  for(const d of [-1,1]){
   for(let i=0;i<3;i++)stroke(d*(half-.58),-.24+i*.19,d*(half-.17),-.33+i*.28,'#c89251',.09);
   dot(d*(half-.14),-.05,.17,.34,'#3c281e');
   dot(d*(half-.14),-.05,.12,.26,'#e4b36e');
   dot(d*(half-.14),-.05,.06,.16,'#af7143');
  }
  c.restore();
 }
 c.save();c.translate(site.dx,site.dy);
 // The county-side verge sits clear of the closure and the garage doors.
 for(const u of [88.1,95.3]){
  stroke(u,20.94,u+.63,21.56,'#0f172165',.26);
  fill(u-.22,20.79,.44,.23,'#263031');
  fill(u-.14,19.2,.25,1.67,clubGradient(c,u-.14,0,u+.11,0,'#644634','#d3af7b','#482d24'));
 }
 plaque('LEAVING CEDAR COURTS  >',91.7,19.63,9.4,1.44,22,'#206352','#0a3d3b');
 c.strokeStyle='#fff4bf';c.lineWidth=.043;c.strokeRect(87.09,19,9.22,1.23);
 plaque('ROAD CLOSED',85.5,15.8,3.4,.8,15,'#694626','#231c1b');
 c.restore();
 for(const o of world.props){
  if(o.paint||o.kind==='van'){streetVehicle(c,o);continue;}
  outdoorProp(c,o,rnd);
 }
 for(const f of site.shopFixtures)clubFixture(c,f,rnd);
 for(const {x,y} of site.lamps){
  const d=x<45?1:-1,u=x+d*.72;
  stroke(x,y,x+.85,y+.52,'#0b0d1b66',.16);
  dot(x,y,.23,.14,'#141920');
  fill(x-.1,y-1.95,.2,1.95,clubGradient(c,x-.1,0,x+.1,0,'#161c25','#98acb1','#26333d'));
  stroke(x,y-1.72,u,y-2.12,'#27343b',.12);
  stroke(x,y-1.94,u,y-2.12,'#97abaf',.062);
  dot(u,y-2.11,.36,.19,'#172332');dot(u,y-2.04,.28,.105,'#ffebb6');
  glow(c,u,y-2.04,.84,'#ffdc7999');
 }
 for(const l of world.lights)glow(c,l.x,l.y,4.2,'#ffbf6254');
}
// Club floors share the collision plan with the server. Bake walls, furniture and signs once.
function filledDumpster(c,bin){
 c.save();c.translate(bin.x,bin.y);
 const grad=(...args)=>clubGradient(c,...args);
 oval(c,.07,.22,1.5,.48,'#08141d88');
 for(const x of [-1.11,1.11]){
  box(c,x-.11,.27,.22,.27,'#121c20');oval(c,x,.52,.14,.11,'#151d24');
  oval(c,x,.52,.06,.05,'#838e8a');
 }
 // Hinged lid and steel tub.
 box(c,-1.36,-2.14,2.72,1.15,'#0c2425');
 box(c,-1.3,-2.08,2.6,1.02,grad(0,-2.08,0,-1.06,'#53796d','#193f39'));
 for(let i=0;i<8;i++)box(c,-1.22+i*.32,-1.98,.16,.76,'#102f32');
 box(c,-1.42,-1.5,2.84,1.86,'#122829');
 box(c,-1.36,-1.42,2.72,1.12,'#101c20');
 for(const x of [-1.41,1.28])box(c,x,-1.53,.13,1.88,'#53917b');
 // Tied refuse sacks, paper bundles and flattened cardboard.
 for(const [x,y,r,col] of [[-.93,-1.21,.4,'#57718a'],[.11,-1.29,.48,'#889299'],[.86,-1.12,.43,'#485c66'],[-.54,-.91,.48,'#b4b2a4'],[.51,-.84,.5,'#758988'],[-1,-.57,.37,'#465968'],[-.15,-.51,.46,'#65757b'],[.93,-.58,.37,'#b0a58e']]){
  oval(c,x,y,r,r*.89,grad(x-r*.3,y-r,x+r*.38,y+r,col,'#344047','#111a21'));
  for(const d of [-1,1])line(c,x,y-r*.65,x+d*r*.52,y,'#eef6ed55',.033);
  box(c,x-.06,y-r*.9,.14,.12,'#16272d');line(c,x-.07,y-r*.7,x+.08,y-r*.7,'#dec597',.04);
 }
 for(const [x,y,a] of [[-.87,-.99,.25],[.68,-1.34,-.33],[.52,-.45,.15]]){
  c.save();c.translate(x,y);c.rotate(a);
  box(c,-.24,-.13,.48,.26,'#b48a59');box(c,-.06,-.13,.12,.26,'#dfba86');c.restore();
 }
 box(c,-1.36,-.33,2.72,.66,grad(0,-.33,0,.33,'#377663','#174037'));
 box(c,-1.44,-.37,2.88,.1,'#78a995');
 for(const x of [-1.18,-.79,.72,1.11])box(c,x,-.23,.065,.51,'#568c79');
 box(c,-.48,-.16,.96,.28,'#e6d7a5');
 c.save();c.scale(.01,.01);label(c,'CEDAR  04',0,4,14,'#233b39');c.restore();
 c.restore();
}
function clubSign(c,text,x,y,size=16,color='#ffe8ad'){
 c.save();c.translate(x,y);c.scale(.026,.026);
 const width=text.length*size*.59+25;
 box(c,-width/2,-size*.82,width,size*1.65,'#101b20eb');
 box(c,-width/2,-size*.82,width,.9,color);
 label(c,text,0,size*.32,size,color);c.restore();
}
function clubStairs(c,up,service){
 const grad=(...colors)=>clubGradient(c,0,-2.4,0,1,...colors);
 const fill=(...args)=>box(c,...args),edge=(...args)=>line(c,...args);
 function panel(color,...pts){
  c.beginPath();for(const p of pts)c.lineTo(...p);c.closePath();c.fillStyle=color;c.fill();
 }
 const glint=service?'#e0f0ef':'#ffedbe',metal=service?'#77959c':'#c9964c';
 const wood=service?'#425969':'#86472c',dark=service?'#142331':'#311b1a';
 // One continuous railing sits on the rim. The stair cheeks taper
 // toward the back so the depth stays visible through the balusters.
 const rim=1.95,back=-2.86,front=.91;
 const half=t=>up?1.13+.66*t:.88+.91*t;
 const y=t=>back+.08+(front-back-.08)*(.62*t+.38*t*t);
 fill(-rim+.14,back+.15,2*rim+.2,front-back+.15,'#060a1166');
 fill(-rim,back,2*rim,front-back+.13,dark);
 for(const d of [-1,1]){
  const side=clubGradient(c,d*rim,0,d*half(0),0,wood,dark,'#090c15');
  panel(side,[d*rim,back],[d*half(0),back],[d*half(1),front],[d*rim,front]);
 }
 const count=up?7:8,tread=up?.46:.81;
 for(let j=0;j<count;j++){
  const t=j/count,a=half(t),b=half(t+1/count);
  const top=y(t),bottom=y(t+1/count),mid=top+(bottom-top)*tread;
  panel(clubGradient(c,0,top,0,mid,service?'#425461':'#936048',service?'#91a8ac':'#deb580'),[-a,top],[a,top],[b,mid],[-b,mid]);
  fill(-b,mid,b*2,bottom-mid+.012,clubGradient(c,0,mid,0,bottom,dark,wood,dark));
  if(service){
   for(let i=-6;i<=6;i++)edge(i*b/7,top+.03,i*b/7,mid-.02,'#24333a',.047);
   for(const d of [-1,1])fill(d*b*.78-.12,mid-.045,.24,.06,'#ffc873');
  }else{
   panel('#852938',[-a*.62,top],[a*.62,top],[b*.62,mid],[-b*.62,mid]);
   fill(-b*.62,mid,b*1.24,bottom-mid,'#511926');
   for(const d of [-1,1])edge(d*a*.52,top,d*b*.52,bottom,'#d4a058',.037);
  }
  if(up){
   // A projecting lip casts a narrow shadow over each vertical face.
   const face=clubGradient(c,0,mid,0,bottom,'#050611ed','#08061183','#08061118','#070610a6');
   fill(-b,mid,b*2,bottom-mid,face);
   const shade=clubGradient(c,-b,0,b,0,'#060815aa','#09091600','#09091600','#060815aa');
   fill(-b,top,b*2,bottom-top,shade);
   edge(-b,mid-.025,b,mid-.025,service?'#e1f9ff':'#ffdf98',.051);
  }else edge(-b,mid,b,mid,service?'#bfd8dc':'#eac088',.036);
 }
 // Light catches the rising flight. The descending flight falls into shadow.
 fill(-rim,back,2*rim,front-back,up?
  grad(service?'#b6edff69':'#ffdf9066','#00000000','#08091472'):
  grad('#030611ed','#09101a9e','#0d121600'));
 for(const d of [-1,1]){
  for(let j=0;j<count;j++){
   const t=j/count,k=(j+1)/count;
   if(up){
    const lip=y(t)+(y(k)-y(t))*tread;
    edge(d*half(t),y(t),d*half(k),lip,metal,.055);
    edge(d*half(k),lip,d*half(k),y(k),dark,.065);
   }else edge(d*half(t),y(t),d*half(k),y(k),'#080c14aa',.09);
  }
 }
 function guard(x,y,u,v){
  const horizontal=y===v;
  const height=.87;
  edge(x,y,u,v,dark,.3);
  edge(x,y-.04,u,v-.04,wood,.18);
  edge(x,y-.11,u,v-.11,metal,.048);
  for(let i=0;i<=12;i++){
   const a=x+(u-x)*i/12,b=y+(v-y)*i/12,r=i%6?.033:.092;
   if(!horizontal)edge(a,b,a-.32*Math.sign(a),b+.16,'#06091255',.065);
   fill(a-r,b-height,2*r,height+.04,clubGradient(c,a-r,0,a+r,0,dark,metal,glint,wood));
   if(i%6===0)fill(a-.13,b-.095,.26,.16,metal);
  }
  edge(x,y-height,u,v-height,dark,.205);
  edge(x,y-height-.035,u,v-height-.035,metal,.13);
  edge(x,y-height-.078,u,v-height-.078,glint,.04);
  if(!horizontal)for(const b of [y,v]){
   oval(c,x,b-height-.04,.157,.146,metal);
   oval(c,x-.04,b-height-.085,.081,.062,glint);
  }
 }
 guard(-rim,back,rim,back);
 for(const side of [-rim,rim])guard(side,back,side,front);
 if(up)for(const d of [-1,1])edge(d*.29,-.25,0,-.50,'#100d18',.145);
 for(const d of [-1,1])edge(d*.29,-.27,0,up?-.52:-.02,'#fff1c9',.075);
 fill(-1.5,.91,3,.095,'#7fffd4');glow(c,0,.93,1.4,'#57ffd139');
}
function clubDoor(c,o){
 const {x,y,stairs}=o;
 c.save();c.translate(x,y);
 if(stairs){
  const floor=world.level(x),to=world.level(o.tx);
  clubStairs(c,floor===1||floor===3,floor===3||to===3);
  c.restore();return;
 }
 box(c,-1.2,-.95,2.4,1.9,'#12171b');
 for(const side of [-1,1]){
  box(c,side<0?-1:0,-.86,.98,1.68,'#845134');
  const left=side<0?-.9:.1;
  box(c,left,-.76,.8,.89,clubGradient(c,left,-.76,left+.8,.13,'#172837','#5a8b8b','#243e43'));
  box(c,left+.37,-.76,.06,.89,'#714325');box(c,left,-.36,.8,.06,'#714325');
  box(c,side<0?-.9:.1,.3,.8,.4,'#582f24');
  box(c,side*.14-.05,0,.1,.42,'#ffd378');
 }
 for(const d of [-1,1])box(c,d*1.13-.05,-.94,.1,1.88,'#f4ce89');
 box(c,-1.14,.88,2.28,.09,'#79ffca');glow(c,0,.85,1.8,'#47ffd15c');
 c.restore();
}
// Local heights are projected north. The south edge stays on the collision footprint.
function clubGradient(c,x,y,u,v,...colors){
 const g=c.createLinearGradient(x,y,u,v);
 colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));
 return g;
}
function clubWall(c,x,y,tile,service){
 const north=tile(x,y-1),south=tile(x,y+1),west=tile(x-1,y),east=tile(x+1,y);
 if(!north&&!south&&!west&&!east&&!tile(x+1,y+1)&&!tile(x-1,y+1)&&!tile(x+1,y-1)&&!tile(x-1,y-1))return;
 c.save();c.translate(x,y);
 const fill=(...a)=>box(c,...a),grad=(a,b,...cols)=>clubGradient(c,0,a,0,b,...cols);
 const trim=service?'#9caead':'#d2aa69',edge=service?'#475864':'#66412c';
 // Continuous cap along vertical runs, with inset panels on exposed fronts.
 const end=south||north;
 fill(0,0,1.01,1.01,'#15151c');
 if(end){
  fill(0,.22,1.01,.78,service?grad(.22,1,'#172530','#475761','#243039'):grad(.22,1,'#301e1d','#8c5133','#432524'));
  fill(0,.24,1.01,.045,trim);
  fill(0,.86,1.01,.06,edge);
  fill(0,.92,1.01,.08,'#151417');
  if(service){
   for(const t of [.42,.64]){
    fill(0,t,1.01,.12,grad(t,t+.12,'#a6b4ac','#4b5c66','#17222c'));
    if(x%2===0)fill(.42,t-.03,.11,.18,'#24313d');
   }
  }else{
   fill(.08,.36,.84,.42,'#3a2322');fill(.12,.4,.78,.37,'#78442e');
   fill(.12,.75,.78,.035,'#c48950');
  }
 }
 const h=end?.22:1.01;
 fill(0,0,1.01,h,end?grad(0,h,trim,edge):clubGradient(c,0,0,1,0,edge,trim,edge));
 if(!end&&y%4===0){
  fill(0,.02,1,.18,edge);fill(0,.05,1,.055,trim);
 }
 if(end)fill(0,0,1.01,.046,'#ffe8bd');
 for(const side of [0,1]){
  if(!(side?east:west))continue;
  fill(side?.79:0,0,.21,1,side?'#302c2c':trim);
  fill(side?.75:.19,0,.06,1,side?edge:'#ffebc3');
  if(end){
   fill(side?.68:0,.13,.32,.18,trim);
   fill(side?.68:0,.79,.32,.15,edge);
   fill(side?.77:.08,.39,.12,.29,'#90eed8');
  }
 }
 if(south&&x%5===2&&!west&&!east){
  fill(.29,.26,.42,.6,'#241f21');fill(.34,.33,.32,.36,service?'#a4eeff':'#ffe2a0');
  glow(c,.5,.6,2.35,service?'#69caff69':'#ffac486e');
 }
 c.restore();
}
function clubFixture(c,o,rnd){
 const {x,y,w,h,kind}=o;
 c.save();c.translate(x,y);
 const fill=(...a)=>box(c,...a),dot=(...a)=>oval(c,...a);
 const vert=(a,b,...cols)=>clubGradient(c,0,a,0,b,...cols);
 const across=(a,b,...cols)=>clubGradient(c,a,0,b,0,...cols);
 const chrome=(a,b)=>across(a,b,'#37454c','#e9f7fa','#788c96','#23323c');
 function slab(i,j,width,length,rise,top,front){
  const t=j-rise,f=t+length;
  fill(i,j,width,length,'#100e16');
  fill(i,f-.03,width,rise,vert(f,j+length,front,'#15141b'));
  fill(i,t,width,length,top);
  fill(i,t,width,.045,'#fff7e599');fill(i,t,.04,length,'#fff9d85c');
  fill(i+width-.07,t,.07,length,'#090c164d');fill(i,f-.07,width,.07,'#100e1966');
  fill(i,f,width,.035,'#fffad654');
 }
 function disc(i,j,r,d,rise,top,front){
  dot(i,j,r,d,front);
  fill(i-r,j-rise,2*r,rise,across(i-r,i+r,'#161721',front,front,'#10131a'));
  dot(i,j-rise,r,d,top);
 }
 if(kind!=='pool'){
  const reach=['panel','crates','boiler'].includes(kind)?.65:.38;
  for(let j=1;j<=8;j++)fill(j*reach/9,j*reach/8,w,h,'#08091219');
  fill(-.06,-.05,w+.12,h+.14,'#0a0c1477');
 }
 if(kind==='chair'){
  c.translate(.5,.5);c.rotate(o.turn*Math.PI/2);c.translate(-.5,-.5);
  for(const i of [.12,.77])fill(i,.5,.11,.47,'#473129');
  slab(.08,.22,.84,.72,.19,'#8e5835','#67452c');
  slab(.13,.25,.74,.6,.26,vert(-.01,.59,'#214340','#608478','#244540'),'#183a32');
  slab(.05,.14,.9,.25,.43,'#ba8a50','#744025');
  fill(.13,-.22,.74,.22,'#315d54');
  for(const i of [.06,.83])fill(i,.01,.1,.53,'#deb370');
 }else if(kind==='planter'){
  disc(.5,.68,.37,.32,.37,'#442b23','#b75938');
  dot(.5,.33,.39,.32,'#df9761');dot(.5,.33,.31,.26,'#402919');
  for(let j=0;j<12;j++){
   const a=j*2.4+x;
   c.save();c.translate(.5,.23);c.rotate(a);
   const len=j<7?.41:.29;
   dot(.04,len*.76,.14,len*.86,'#0d261c80');
   dot(0,len*.7,.115,len*.8,j<7?'#286349':'#63a452');
   line(c,0,0,0,len*1.33,'#d0d97399',.029);c.restore();
  }
 }else if(kind==='couch'){
  const side=h>w,back=x-world.levels[world.level(x)].x;
  const nearLeft=back===2||back===12;
  if(o.turn===2){c.translate(w,h);c.rotate(Math.PI);}
  const col=y===27||y===5?['#355955','#668682','#1f3635']:['#85333a','#c45a4d','#50202f'];
  slab(0,.05,w,h-.05,.21,col[0],col[2]);
  for(let j=0;j<3;j++){
   const u=side?.12:.28+j*1.16,v=side?.32+j*1.16:.11;
   const a=side?w-.24:1.1,b=side?1.1:h-.17;
   slab(u,v,a,b,.32,vert(v-.32,v+b-.32,col[0],col[1],col[0]),col[2]);
   dot(u+a/2,v+b/2-.32,.045,.045,col[2]);
  }
  if(side){
   const u=nearLeft?0:w-.33;
   slab(u,.16,.33,h-.24,.53,across(u,u+.33,col[0],col[1],col[2]),col[2]);
   for(const v of [.06,h-.28])slab(.02,v,w-.04,.26,.4,col[1],col[2]);
  }else{
   slab(0,.08,w,.29,.48,col[1],col[2]);
   for(const u of [0,w-.29])slab(u,.14,.29,h-.14,.39,col[0],col[2]);
  }
  c.save();c.translate(side?w/2:.64,side?.52:.22);c.rotate(.29);
  slab(-.26,-.27,.54,.54,.03,'#d7aa62','#775528');c.restore();
 }else if(kind==='lounger'||kind==='bench'){
  slab(.02,.04,w-.04,h-.06,.19,'#84502c','#603820');
  if(kind==='lounger'){
   slab(.11,.14,2.78,.74,.27,'#dad8bc','#7f9585');
   slab(.08,.12,.77,.78,.4,'#fff1d2','#bca37c');
   for(let i=0;i<6;i++)fill(1.72+i*.15,-.16,.15,.78,i%2?'#278c98':'#aae5de');
  }else for(let i=0;i<4;i++)fill(.07+i*.23,-.14,.17,h-.08,'#d49c60');
 }else if(kind==='nightstand'){
  slab(0,.08,1,.92,.37,'#956042','#774123');
  fill(.14,.69,.72,.19,'#432823');dot(.5,.78,.06,.05,'#ffd88b');
  disc(.5,.21,.24,.19,.13,'#ab772c','#765532');
  disc(.5,.02,.36,.28,.22,'#ffe4a5','#f8ba60');
  glow(c,.5,-.1,1.83,'#ffb94d99');
 }else if(kind==='dresser'||kind==='wardrobe'){
  const tall=kind==='wardrobe';
  slab(0,0,w,h,tall?.7:.42,across(0,w,'#684128','#ab7242','#572e20'),'#75472a');
  if(tall){
   for(const j of [0,1]){
    fill(.09,-.61+j,.82,.82,'#53291e');fill(.15,-.54+j,.7,.68,'#966442');
    dot(.78,.24+j*.2,.055,.055,'#ffda87');
   }
  }else{
   for(let j=0;j<3;j++){
    fill(j+.05,.63,.9,.24,'#4e2a21');fill(j+.34,.72,.32,.045,'#ffcc73');
   }
   slab(.24,.25,.79,.58,.48,'#ede1c7','#704024');
   fill(.33,-.16,.6,.37,'#477078');
   for(let j=0;j<3;j++)slab(1.87+j*.07,.16,.73,.66,.48+j*.05,['#987545','#3e5d54','#782c30'][j],'#dec895');
  }
 }else if(['bookcase','rack','locker','cabinet','workbench','buffet'].includes(kind)){
  const wood=kind==='bookcase'||kind==='buffet',metal=kind==='locker'||kind==='rack';
  const rise=metal||kind==='bookcase'?.55:.33;
  slab(0,0,w,h,rise,wood?'#895736':metal?'#516875':'#999383',wood?'#633620':'#43545d');
  for(let i=0;i<w*h;i++){
   c.save();c.translate(i%w+.5,Math.floor(i/w)+.5-rise);
   if(w===1)c.rotate(Math.PI/2);
   if(kind==='bookcase'){
    fill(-.48,-.35,.96,.72,'#392422');
    for(let j=0;j<6;j++){
     const a=-.45+j*.15,v=.44+rnd()*.18;
     fill(a,.3-v,.13,v,['#9c4737','#dfad60','#357171','#678651','#435682'][Math.floor(rnd()*5)]);
     fill(a,.14,.13,.04,'#ffe3a8');
    }
   }else if(kind==='locker'||kind==='cabinet'){
    slab(-.47,-.44,.94,.88,.03,metal?'#395762':'#afc1b8','#263539');
    if(metal)for(let j=0;j<3;j++)fill(-.29,-.37+j*.09,.58,.042,'#132a34');
    fill(.23,.01,.08,.26,'#f9cb86');
   }else if(kind==='rack'){
    slab(-.38,-.37,.76,.74,.1,i%2?'#946438':'#986350','#62371e');
    fill(-.07,-.46,.14,.72,'#d2b57e');fill(.09,-.31,.2,.21,'#ede2c4');
   }else if(kind==='workbench'){
    fill(-.41,-.39,.83,.78,'#28393d');
    line(c,-.26,.22,.2,-.26,'#bbcbd1',.12);
    dot(.21,-.26,.14,.14,'#d3dada');dot(.21,-.26,.07,.07,'#243239');
    line(c,-.26,.24,-.07,.05,i%2?'#e58930':'#bf4836',.15);
   }else{
    disc(0,.08,.39,.36,.12,'#f0e5c9','#918271');
    for(let j=0;j<5;j++)dot(.19*Math.sin(j*2),.18*Math.cos(j*2)-.05,.1,.1,['#dc7039','#66a34b','#ac3041'][j%3]);
   }
   c.restore();
  }
 }else if(kind==='pool'){
  fill(0,0,w,h,vert(0,h,'#fff5dd','#a3b1ac','#e8dac0'));
  fill(.12,.12,w-.24,h-.24,vert(0,h,'#0c293b','#31778a','#147f93','#134360'));
  fill(.12,.12,w-.24,.58,vert(.12,.7,'#071927','#3d9da6'));
  for(let i=1;i<w;i++)fill(i,.12,.025,.55,'#0e4456');
  for(let j=0;j<3;j++){
   fill(.22,1.5+j*2.1,w-.44,.13,'#13384b');
   for(const i of [.55,w-.66])fill(i,1+j*2.1,.11,.95,'#13384b');
   if(j<2)for(let i=0;i<52;i++){
    const k=2.52+j*2.1+.045*Math.sin(i*.8);
    fill(.25+i*.26,k+.09,.24,.13,'#07152688');
    fill(.25+i*.26,k,.23,.16,vert(k,k+.16,'#fff5e4',i%6<3?'#b2dbd6':'#e54e36','#184b63'));
   }
  }
  for(let i=0;i<270;i++){
   const u=.26+rnd()*(w-1.2),v=.74+rnd()*(h-1);
   line(c,u,v,u+.12+rnd()*.67,v+rnd()*.15-.075,'#9beaec45',.02+rnd()*.04);
  }
  for(const i of [2,11]){
   for(let j=0;j<4;j++)fill(i,h-.48-j*.22,.78,.08,'#91b9bd');
   for(const u of [i,i+.78])fill(u,h-1.33,.13,1.32,chrome(u,u+.13));
  }
  glow(c,7,3.5,6,'#49dbff55');
 }else if(kind==='bed'){
  slab(0,0,w,h,.32,'#d8c5ad','#956943');
  slab(0,0,w,.45,.58,'#955533','#7d4b31');
  for(const i of [.12,1.55])slab(i,.62,1.32,.74,.45,vert(.17,.91,'#d5c8b4','#fffceb','#c8b79e'),'#886852');
  const linen=[['#481d28','#a75457','#74313a'],['#162e45','#5279a1','#314765'],['#163c40','#43817e','#2c615e']][world.roomAt(x,y)%3];
  const [shade,light,mid]=linen;
  slab(.03,1.39,2.94,2.58,.45,across(0,3,shade,light,mid,light,shade),mid);
  for(let i=0;i<7;i++){
   const u=.16+i*.41;
   line(c,u,1.22,u+.08,1.4+rnd()*.7,'#ffffff20',.048);
   line(c,u,3.48,u-.06,3.07-rnd()*.3,'#120e1945',.055);
  }
  fill(.03,.94,2.94,.38,vert(.94,1.32,'#f5e4c4',light,shade));
  for(const j of [2.98,3.12])fill(.06,j,2.87,.07,'#e3b773');
 }else if(kind==='whiteboard'){
  slab(0,.06,w,.94,.42,'#354c58','#46525a');
  fill(.11,-.26,w-.22,.73,'#e2eadc');
  for(let j=0;j<4;j++)fill(.32,-.14+j*.14,1.34+j*.27,.06,'#415571');
  for(let i=0;i<5;i++)fill(3+i*.54,.34-i*.08,.3,.08+i*.08,i%2?'#307d80':'#b35042');
  fill(4.2,.58,.54,.08,'#d44e40');
 }else if(kind==='roundTable'){
  disc(1,1.06,.99,.91,.38,vert(-.23,1.6,'#e7b97c','#874a2c'),'#764a31');
  disc(1,.96,.82,.74,.29,'#315d59','#cea461');
  slab(.58,.78,.61,.68,.4,'#f9ecd1','#604731');
  for(let j=0;j<4;j++)fill(.66,.49+j*.11,.38,.035,'#535764');
  disc(1.43,.61,.16,.14,.13,'#fef2cd','#ae845e');dot(1.43,.48,.11,.1,'#422916');
 }else if(kind==='billiards'){
  slab(0,0,w,h,.38,vert(-.38,1.62,'#b77d41','#6f3721'),'#64321e');
  fill(.16,-.22,w-.32,h-.32,vert(-.22,1.46,'#135246','#21816a'));
  for(const x of [.16,w/2,w-.16])for(const y of [-.22,h-.54])dot(x,y,.115,.115,'#090f15');
  line(c,.3,1.09,1.48,.73,'#efcc88',.047);
  for(const [x,y,col] of [[1.59,.69,'#ffffff'],[2.78,.51,'#f04f3a'],[3,.41,'#ffcf3d'],[3,.65,'#1641aa'],[3.22,.52,'#120c14']]){
   dot(x+.03,y+.04,.114,.1,'#082427');dot(x,y,.098,.098,col);dot(x-.03,y-.03,.03,.03,'#ffffff');
  }
 }else if(kind==='banquet'){
  for(const i of [.02,1.46])for(const j of [.02,1.46]){
   slab(i,j,.52,.52,.24,'#ad4842','#59212c');
   slab(i,j+(j>1?.4:0),.52,.13,.41,'#efb070','#842b36');
  }
  disc(1,1.1,.95,.85,.39,vert(-.14,1.56,'#fff3d1','#dbc19c'),'#b08a65');
  for(const a of [0,1.57,3.14,4.71]){
   const u=1+.63*Math.cos(a),v=.68+.52*Math.sin(a);
   disc(u,v,.21,.18,.055,'#fffef2','#805d4b');dot(u,v-.055,.14,.11,'#dfd9c5');
   dot(u+.17,v-.22,.065,.065,'#81374a');
  }
  disc(1,.71,.24,.19,.18,'#38785d','#85572e');
  for(const i of [-1,0,1])dot(1+i*.12,.48+i*i*.09,.1,.1,i?'#cc354b':'#ff9990');
 }else if(kind==='desk'){
  slab(0,0,w,h,.44,vert(-.44,1.56,'#bd7c45','#73422d'),'#78472d');
  for(let i=0;i<3;i++){
   const u=i*w/3;
   fill(u+.03,1.64,w/3-.06,.22,'#503028');fill(u+w/6-.18,1.7,.36,.06,'#e3b266');
  }
  fill(.19,-.24,w-.38,1.56,'#345b4b');
  slab(.38,.51,.95,.77,.49,'#fff2d4','#93734d');
  for(let j=0;j<4;j++)fill(.49,.16+j*.13,.59,.035,'#776044');
  slab(w-1.73,.48,1.22,.9,.5,'#3e4345','#111923');
  for(let j=0;j<3;j++)fill(w-1.64,.39+j*.13,1,.06,'#a7b3ae');
  slab(w-1.72,.42,1.2,.47,.82,'#12242e','#121b25');
  fill(w-1.63,-.33,1,.33,'#55a8ad');
  disc(2,.42,.2,.17,.18,'#eee5c2','#a2a89f');dot(2,.23,.15,.11,'#492920');
  if(w===9){
   for(const u of [3,5]){
    slab(u,.49,1.26,.93,.48,'#693d27','#432519');
    fill(u+.06,.06,1.14,.78,'#edd8ae');
    for(let j=0;j<4;j++)fill(u+.18,.2+j*.14,.82,.045,'#795637');
   }
  }else if(w===6){
   disc(3,1.08,.36,.31,.13,'#bf9141','#562d1a');
   disc(3,.93,.24,.21,.17,'#ffe799','#c88429');glow(c,3,.77,.73,'#ffd95a85');
  }else if(x%3){
   for(let i=0;i<=x%3;i++)slab(2.08+i*.08,1.28-i*.05,.87,.55,.51+i*.03,i%2?'#bb6e39':'#853340','#eddfc2');
  }else{
   for(const j of [.25,.72,1.19])disc(2.75,j,.17,.15,.13,'#82d2dd','#246479');
  }
 }else if(kind==='piano'){
  slab(0,0,w,h,.38,'#22202a','#55312b');
  slab(0,0,w,1.28,.61,vert(-.61,.67,'#4f4f57','#11141e','#35303a'),'#1d141a');
  fill(.09,.62,w-.18,.06,'#cf994c');
  for(let i=0;i<29;i++){
   fill(.13+i*.13,1.04,.115,.48,'#fcf5df');
   if(i%7!==2&&i%7!==6)fill(.21+i*.13,1.04,.07,.28,'#0b1014');
  }
  for(const i of [1.39,2])slab(i,.3,.61,.6,.68,'#efe1bd','#946c3c');
  for(let i=0;i<5;i++)fill(1.49,-.27+i*.09,1,.027,'#60422c');
 }else if(kind==='treadmill'){
  slab(0,0,w,h,.25,across(0,2,'#56656f','#b6bec2','#414852'),'#354456');
  fill(.23,.22,1.54,4.44,across(.23,1.77,'#080d14','#30363f','#12171e'));
  for(let i=0;i<30;i++)fill(.24,.3+i*.14,1.52,.028,'#ffffff16');
  for(const i of [.08,1.73])slab(i,.4,.19,2.18,.7,chrome(i,i+.19),'#526475');
  slab(.08,.22,1.84,.94,.68,'#374453','#1f2632');
  fill(.28,-.32,1.44,.59,'#0c1e27');fill(.43,-.25,.85,.35,'#4eb8ac');
  for(let i=0;i<3;i++)dot(1.47,-.17+i*.14,.06,.06,i?'#8bcde9':'#ff6341');
  fill(.27,4.46,1.46,.09,'#b65237');
 }else if(kind==='weights'){
  slab(0,0,w,h,.28,'#444b55','#272d37');
  for(let j=0;j<4;j++){
   fill(j+.42,.12,.16,1.17,chrome(j+.42,j+.58));
   for(const i of [.08,1.05])slab(j+.13,i,.74,.45,.25,vert(i-.25,i+.2,'#626b6e','#1a202a','#303d43'),'#11141e');
  }
 }else if(kind==='crates'){
  for(let j=0;j<3;j++){
   const t=j*1.66,d=j===1?.76:.52;
   slab(0,t,w,1.64,d,across(0,2,'#82502c','#b48047','#905f3b'),'#91532a');
   for(const i of [.12,.65,1.22,1.76])fill(i,t-d,.055,1.58,'#5b351f');
   for(const i of [.18,1.68])fill(i,t-d,.12,1.62+d,'#252a2ec9');
   for(const i of [0,1])line(c,.3,t-d+.14+i*1.3,1.7,t-d+1.44-i*1.3,'#ddad69',.14);
   fill(.35,t-d+.2,.57,.35,'#ffedbd');fill(.4,t-d+.26,.4,.09,'#38271a');
  }
 }else if(kind==='boiler'){
  slab(0,0,w,h,.22,'#334351','#21252f');
  disc(1.5,2.25,1.36,1.26,.96,across(.14,2.86,'#637982','#b5c2c1','#536670'),'#728991');
  dot(1.5,1.29,1.07,1.02,'#12232c');
  for(let j=0;j<9;j++){
   const t=j*TAU/9;
   line(c,1.5,1.29,1.5+.83*Math.cos(t),1.29+.83*Math.sin(t),'#526871',.23);
   dot(1.5+1.2*Math.cos(t),1.29+1.1*Math.sin(t),.06,.06,'#172432');
  }
  dot(1.5,1.29,.31,.3,'#bb7243');
  fill(.15,3.18,2.7,.3,vert(3.18,3.48,'#f1b25e','#bb5125','#53251e'));
  disc(2.2,3.4,.23,.2,.15,'#e0d7bc','#333741');line(c,2.2,3.25,2.31,3.14,'#ba3530',.055);
 }else if(kind==='panel'){
  slab(0,0,w,h,.77,across(0,w,'#465661','#788883','#37474f'),'#536870');
  for(let j=0;j<3;j++){
   const u=.09+j*.95;
   slab(u,.08,.9,2.8,.81,'#283943','#101e28');
   fill(u+.1,-.58,.69,.5,'#0f1c21');fill(u+.16,-.51,.57,.23,'#90c6af');
   for(let k=0;k<5;k++){
    const t=.16+k*.31;
    fill(u+.09,t,.69,.25,'#0e181e');fill(u+.14,t+.04,.4,.12,'#637379');
    dot(u+.67,t+.1,.055,.055,k===j?'#ff9144':'#75ffe4');
   }
   for(let k=0;k<4;k++)fill(u+.08,2.34+k*.11,.73,.054,'#10181e');
   dot(u+.45,1.85,.11,.09,j===1?'#ff813a':'#51ffac');
   glow(c,u+.45,1.85,.71,j===1?'#ff732f99':'#62ffc997');
  }
 }else{
  slab(0,0,w,h,.41,chrome(0,w),'#61707a');
  if(kind==='range'){
   for(let i=0;i<4;i++){
    const j=.69+i*2.07;
    disc(1,j,.77,.74,.11,'#202a33','#11181d');dot(1,j-.11,.55,.51,'#697178');
    dot(1,j-.11,.47,.43,'#17191f');
    for(const a of [-1,1])for(const b of [-1,1])line(c,1+a*.32,j-.11+b*.32,1+a*.65,j-.11+b*.65,'#353d43',.1);
    dot(.22,j+.89,.11,.11,'#bf4f33');dot(.55,j+.89,.11,.11,'#1a2128');
   }
  }else{
   fill(.19,-.09,1.62,1.5,vert(-.09,1.41,'#152830','#6c8589'));
   dot(1,.85,.19,.18,'#22292c');fill(.92,-.29,.16,.78,chrome(.92,1.08));
   slab(.22,2.42,1.56,1.18,.5,'#d6a262','#874828');
   for(let j=0;j<3;j++)dot(.67+j*.27,2.36+j*.13,.18,.18,'#b84127');
   fill(.36,2.87,1.23,.1,'#ebebdc');fill(.32,2.84,.46,.16,'#241e20');
  }
 }
 c.restore();
}
// Framed views of Cedar Courts hang on the wall above the floor, outside collision.
function clubPainting(c,x,y,scene,scale){
 c.save();c.translate(x,y);c.scale(scale,scale);
 box(c,-1.42,-.88,3.03,1.55,'#140f18aa');
 box(c,-1.5,-1,3,1.5,clubGradient(c,0,-1,0,.5,'#ffd78d','#875127','#f2b763'));
 box(c,-1.42,-.92,2.84,1.34,'#442516');
 box(c,-1.36,-.86,2.72,1.22,'#f4dfb2');
 const sky=['#4380a1','#985978','#434067'][scene],sun=['#ffe396','#ffac69','#a4cfdf'][scene];
 box(c,-1.26,-.77,2.52,1.04,clubGradient(c,0,-.77,0,.27,sky,sun));
 oval(c,scene===1?-.52:.54,-.43,.21,.21,'#fff2bb');
 for(let i=0;i<36;i++){
  const u=-1.26+i*.07,v=.19+.13*Math.cos(i*.28+scene);
  box(c,u,-v,.078,v+.27,'#39505a');
  if(scene===2&&i%3===0)box(c,u,-v-.12,.14,.22,'#252d42');
 }
 box(c,-1.26,.01,2.52,.26,sky);
 for(let i=0;i<4;i++)box(c,(scene===1?-.67:.4)+.043*i,.03+.06*i,.3-i*.047,.034,sun);
 for(const u of [-1.12,-.94,1.06]){
  const t=.3+.23*Math.sin(u*6+scene);
  line(c,u,.26,u,-t,'#152b32',.045);
  for(let i=0;i<5;i++)line(c,u-.025*i,-t+i*.105,u+.025*i,-t+i*.105,'#172e33',.095);
 }
 c.restore();
}
function clubRug(c,x,y,w,h,blue){
 box(c,x,y,w,h,'#23191788');box(c,x+.05,y+.05,w-.1,h-.1,blue?'#244554':'#713136');
 c.strokeStyle='#d3a768';c.lineWidth=.048;
 for(const t of [.17,.29])c.strokeRect(x+t,y+t,w-t*2,h-t*2);
 for(let i=.7;i<w-.4;i+=.64)for(const j of [.48,h-.48]){
  c.save();c.translate(x+i,y+j);c.rotate(Math.PI/4);box(c,-.08,-.08,.16,.16,'#e3b573');c.restore();
 }
}
function paintClub(c,n,rnd){
 const b=world.levels[n],club=world.neighborhood.club;
 const tile=(x,y)=>world.tiles[y*world.W+x];
 for(let y=1;y<b.h;y++)for(let x=b.x+1;x<b.x+b.w-1;x++){
  const t=tile(x,y);
  if(!t)continue;
  box(c,x,y,1.02,1.02,['','#865232',n===3?'#434f54':'#72726a','#6d9294','#834029'][t]);
  if(t===1||t===4){
   for(let j=0;j<4;j++){
    const a=rnd()*.12;
    box(c,x,y+j*.25,1,.22,'rgba(255,213,140,'+a+')');
    box(c,x,y+j*.25,1,.024,'#321a174d');
    box(c,x+(j%2)*.5,y+j*.25,.022,.23,'#24140f55');
   }
  }else{
   const gym=n===1&&x<b.x+21&&y<26;
   if(gym)box(c,x,y,1.02,1.02,'#424449');
   const tint=gym||n===3?'#c3d7f009':'#fffbe519';
   box(c,x+.025,y+.025,.95,.95,(x+y)%2?tint:'#14223418');
   if(n===3||gym){
    for(let j=0;j<5;j++)box(c,x+rnd()*.89,y+rnd()*.91,.04+rnd()*.07,.025,'#080e1847');
   }
   if(t===3){
    box(c,x+.48,y,.035,1,'#34464b59');box(c,x,y+.48,1,.035,'#34464b59');
   }
   if(n===3&&y%5===0)box(c,x,y+.08,1,.06,'#eeb55e77');
  }
  // Inlaid sills and steel grates bridge the gaps between adjoining rooms.
  if(t===2&&world.roomAt(x,y)<0){
   const across=world.roomAt(x-1,y)>=0;
   c.save();c.translate(x+.5,y+.5);if(across)c.rotate(Math.PI/2);
   box(c,-.51,-.5,1.02,1,clubGradient(c,0,-.5,0,.5,'#487470',n===3?'#627981':'#558682','#395654'));
   for(const k of [-.43,.38])box(c,-.51,k,1.02,.045,'#aaf5db');
   if(n===3)for(let i=0;i<5;i++)box(c,-.45+i*.2,-.3,.09,.59,'#12222b');
   c.restore();
  }
  if(!tile(x,y-1))box(c,x,y,1,.86,clubGradient(c,0,y,0,y+.86,'#0c0a11a8','#0c0a1100'));
  if(!tile(x-1,y))box(c,x,y,.55,1,clubGradient(c,x,0,x+.55,0,'#090c138c','#090c1300'));
  if(!tile(x+1,y))box(c,x+.74,y,.26,1,clubGradient(c,x+.74,0,x+1,0,'#090c1300','#090c1366'));
 }
 for(const r of world.rooms)if(world.level(r.x)===n){
  const {x,y,w,h,name}=r;
  if(name==='GRAND ATRIUM')clubRug(c,x+6,y+1,5,h-2,false);
  if(['PALM LOUNGE','MEMBERS HALL','GUEST LIBRARY','BRIDAL SALON'].includes(name))
   clubRug(c,x+1.5,y+3,w-3,h-5,name!=='BRIDAL SALON');
  if(name==='BOARDROOM'||name==='CONFERENCE ROOM')clubRug(c,x+1.3,y+2.8,w-2.6,6.6,name==='BOARDROOM');
  if(name==='MEETING ROOM')for(const offset of [1.4,9.4])clubRug(c,x+offset,y+3.3,5.2,6.4,true);
  if(name.startsWith('GUEST BEDROOM'))clubRug(c,x+1,y+3.4,w-2,6.2,x%3===1);
  if(name.endsWith('GUEST HALL'))clubRug(c,x+1,y+1,3,h-2,true);
  if(name==='PORTRAIT GALLERY'){
   clubRug(c,x+1,y+1,w-2,h-2,true);
  }
  if(name==='COCKTAIL BAR')clubRug(c,x+1,y+4,w-2,6,true);
  if(name==='RECEPTION LOUNGE'&&h===5)clubRug(c,x+2,y+1.2,w-4,2.7,false);
  else if(name==='GUEST GALLERY'||name==='RECEPTION LOUNGE')clubRug(c,x+2,y+2,w-4,h-4,false);
  if(name==='WEST GALLERY'||name==='SERVICE LANDING')clubRug(c,x+3,y+2,3,19,true);
  if(name==='GYM'){
   for(const i of [2,7,12,17])box(c,x+i,y+2,.075,10,'#e8c27880');
   for(const j of [2,12])box(c,x+2,y+j,15,.075,'#e8c27880');
  }
  if(name==='GRAND BALLROOM'||name==='GRAND FOYER'){
   const a=x+w/2,d=y+h/2+(name==='GRAND FOYER'?1.4:0);
   box(c,x+1,y+1,w-2,h-2,'#69232f90');
   c.strokeStyle='#fcc476';c.lineWidth=.07;c.strokeRect(x+1.2,y+1.2,w-2.4,h-2.4);
   c.lineWidth=.04;c.strokeRect(x+1.36,y+1.36,w-2.72,h-2.72);
   oval(c,a,d,2.8,2.8,clubGradient(c,a-2,d-2,a+2,d+2,'#9a632a','#ffe19a','#b07c37'));oval(c,a,d,2.68,2.68,'#652d30');
   for(let j=0;j<8;j++){
    c.save();c.translate(a,d);c.rotate(j*Math.PI/4);
    oval(c,0,1.28,.32,1.18,clubGradient(c,-.32,0,.32,0,'#b57e35','#ffe293','#a97435'));c.restore();
   }
  }
  glow(c,x+w/2,y+h/2,Math.min(w,h)*.63,n===3?'#75ccfa28':'#ffc26a33');
 }
 for(let y=1;y<b.h;y++)for(let x=b.x+1;x<b.x+b.w-1;x++){
  if(!tile(x,y))clubWall(c,x,y,tile,n===3);
 }
 const paintings=n===1?[[5,27],[25,20],[35,20]]:n===2?[[5,2],[20.5,2],[48,2],[21,15],[38,15],[13.3,32],[23.5,32],[40.7,32]]:[];
 for(const [i,[x,y]] of paintings.entries())clubPainting(c,b.x+b.inset+x,y,i%3,y===32?.72:.81);
 for(const f of club.fixtures)if(world.level(f.x)===n)clubFixture(c,f,rnd);
 for(const r of world.rooms)if(world.level(r.x)===n){
  if(r.name==='PORTRAIT GALLERY')for(const i of [6,10,20,24])clubPainting(c,r.x+i,r.y,i%3,.72);
  const mid=r.x+r.w/2;
  const occupied=club.fixtures.some(f=>f.y===r.y&&f.x<mid+1.5&&f.x+f.w>mid-1.5);
  clubSign(c,r.name,mid,r.y+(occupied?1.52:.54),14);
 }
 for(const o of world.links)if(world.level(o.x)===n&&!o.breaker&&!o.jump){
  clubDoor(c,o);clubSign(c,o.action.toUpperCase(),o.x,o.y+1.38,13,'#a7ffe1');
 }
 if(n===2)paintBalcony(c,club);
}
function paintBalcony(c,club){
 const {x,y,side}=club.balcony,w=9,h=6;
 c.save();c.translate(x,y);
 if(side){
  c.translate(side<0?h:0,side<0?0:w);
  c.rotate(-side*Math.PI/2);
 }
 // Street below the balustrade, with a curb, lane markings and a cast shadow.
 box(c,-1,h,w+2,4,'#4b555a');
 box(c,-1,h,w+2,1.3,'#aaa89a');
 box(c,-1,h+1.2,w+2,.22,'#666967');
 for(let i=-1;i<w;i+=2.5)box(c,i,h+2.8,1.3,.1,'#d6c688');
 box(c,-1,h,w+2,2.8,clubGradient(c,0,h,0,h+2.8,'#081421dd','#101d2600'));
 for(let j=0;j<h*3;j++){
  const v=j/3;
  box(c,0,v,w,.34,clubGradient(c,0,v,0,v+.34,'#e9bb7a',j%2?'#af7846':'#a76b3b','#653c29'));
  for(let i=1+j%3;i<w;i+=3)box(c,i,v,.035,.33,'#583427');
 }
 for(const x of [0,w]){
  box(c,x-.2,0,.4,h,'#2c4247');box(c,x-.16,0,.3,h,'#c3d4c7');
  for(let j=0;j<=h;j+=2)box(c,x-.22,j-.24,.44,.44,'#e1c486');
 }
 for(const a of [0,5.6]){
  for(let i=0;i<10;i++)line(c,a+i*.36,h-.7,a+i*.36,h,'#283d46',.09);
  box(c,a,h-.83,3.4,.23,'#1b323d');box(c,a,h-.83,3.4,.065,'#d2ece0');
 }
 // Brass finials and iron rails frame the gap above the street.
 for(const a of [.1,3.35,5.65,8.9]){
  box(c,a-.08,h-1.15,.16,1.2,'#1a3039');
  oval(c,a,h-1.14,.14,.14,'#c99954');oval(c,a-.04,h-1.18,.065,.065,'#fff2b9');
 }
 for(const j of [4.6,5.05]){
  for(const d of [-1,1])line(c,4.5+d*.49,j,4.5,j+.25,'#fff2af',.095);
 }
 c.restore();
}
function panelSlide(door,now,target){
 if(door.changedAt==null)return target;
 const t=Math.min(1,Math.max(0,(now-door.changedAt)/67));
 return door.from+(target-door.from)*t;
}
function clubMechanisms(c,n,now){
 const {powered,glass,breaker,powerDoors,doorSlides}=world.neighborhood.club;
 const lamp=powered?'#76ffb0':'#ff7249';
 if(n===3){
  c.save();c.translate(breaker.x,breaker.y+1.65);
  box(c,-.73,-.7,1.46,1.5,'#17252c');
  box(c,-.67,-.65,1.34,1.32,clubGradient(c,-.7,0,.7,0,'#73868a','#c0c8bc','#556773'));
  box(c,-.52,-.49,1.04,.99,'#19262b');
  for(let i=-1;i<=1;i++)box(c,i*.29-.06,-.32,.12,.65,'#6b7c7c');
  box(c,-.43,powered?-.35:.14,.86,.2,lamp);glow(c,0,0,1.4,lamp+'65');
  clubSign(c,powered?'POWER ONLINE':'MAIN BREAKER',0,1.06,12,lamp);
  c.restore();
 }
 if(n!==2)return;
 for(const [i,door] of powerDoors.entries()){
  const progress=panelSlide(door,now,doorSlides[i]);
  const slide=progress*progress*(3-2*progress);
  const vertical=door.w===1,half=Math.max(door.w,door.h)/2;
  const x=door.x+door.w/2,y=door.y+door.h/2;
  c.save();c.translate(x,y);
  if(vertical)c.rotate(Math.PI/2);
  box(c,-half-.14,-.5,2*half+.28,1,'#354952');
  for(const j of [-.38,.28])box(c,-half-.14,j,2*half+.28,.05,'#b7cad3');
  for(const d of [-1,1]){
   c.save();c.scale(d,1);c.translate(half*slide,0);
   box(c,0,-.86,half,1.32,clubGradient(c,0,-.86,half,.46,'#c9f9ffce','#3787a09e','#90d4ecdc'));
   for(const i of [0,half-.07])box(c,i,-.88,.07,1.36,'#263941');
   for(const j of [-.88,.41])box(c,0,j,half,.08,'#d6e0d8');
   line(c,.22,.13,.86,-.72,'#eaffff9c',.08);
   box(c,.1,-.28,half-.2,.09,lamp);
   c.restore();
  }
  c.restore();
  if(door===glass){
   const {exitNumber,balcony}=world.neighborhood.club;
   clubSign(c,exitNumber+' BALCONY'+(!powered?'  /  LOCKED':slide>.95?'  /  OPEN':'  /  AUTO'),x-2.8*balcony.side,y-1.28,12,lamp);
  }else{
   const sign=door.sign;
   clubSign(c,'GRAND BALLROOM',sign.x,sign.y-.24,14,powered?lamp:'#fff1c8');
   clubSign(c,powered?(slide>.95?'DOORS OPEN':'AUTOMATIC DOORS'):'LOCKED  /  POWER OUTAGE',sign.x,sign.y+.27,13,lamp);
  }
 }
}
function clubLights(c,age,cam,rx,ry){
 if(age==null||age<0||age>=1.09)return;
 // Two brief brownouts, then steady power.
 const dip=(center,width)=>Math.max(0,1-Math.abs(age-center)/width);
 const dark=.32*dip(.26,.2)+.23*dip(.83,.26);
 if(dark)box(c,cam.x-rx,cam.y-ry,rx*2,ry*2,'rgba(3,10,20,'+dark+')');

}
function floorWidth(bounds){
 const road=world.neighborhood?.outbound;
 return road&&!bounds.x?road.x+road.length:bounds.w;
}
// Draw equipment once into the floor cache, using the collision footprint.
function equipment(c,o){
 const {x,y,w,h,kind:k}=o;
 c.save();c.translate(x-w/2,y-h/2);
 const b=(...args)=>box(c,...args),e=(...args)=>oval(c,...args);
 const white='#dfebe8',steel='#81989c',ink='#142531',aqua='#65eed6';
 function slab(u,v,a,d,col){
  b(u+.1,v+.21,a,d,'#00090b80');b(u,v+.12,a,d,ink);
  b(u,v,a,d,col);b(u,v,a,.048,'#ffffff99');b(u,v+d-.07,a,.07,'#192f3e77');
 }
 function screen(u,v){
  slab(u-.38,v-.32,.76,.55,ink);b(u-.3,v-.25,.6,.35,'#246773');
  for(let i=0;i<3;i++)b(u-.25,v-.19+i*.09,.42-i*.06,.035,aqua);
  glow(c,u,v,.62,'#4fffff50');
 }
 if(k==='plant'){
  e(.53,.6,.5,.45,ink);e(.5,.5,.42,.4,'#a2654b');
  for(let i=0;i<11;i++){c.save();c.translate(.5,.5);c.rotate(i*2.4);e(.3,0,.42,.13,['#245344','#56865e','#82ad60'][i%3]);c.restore();}
 }else if(k==='iv'){
  e(.5,.84,.46,.14,ink);b(.46,-.65,.08,1.55,white);b(.12,-.65,.76,.08,steel);
  slab(.15,-.58,.26,.52,white);b(.18,-.37,.2,.23,'#b1564b');
  line(c,.26,-.03,.7,.68,'#bbcaca',.035);
 }else if(k==='kiosk'||k==='monitor'||k==='vending'){
  slab(0,-.2,w,h+.2,k==='vending'?'#a83530':steel);
  screen(.5,.19);b(.21,.66,.58,.13,ink);
  if(k==='vending')for(let i=0;i<9;i++)b(.12+i%3*.27,.86+Math.floor(i/3)*.28,.21,.21,i%2?white:'#ffb33c');
 }else if(k==='scanner'){
  slab(.25,.25,3.5,2.6,steel);
  e(2,1.4,1.9,1.64,white);e(2,1.4,1.34,1.18,'#337986');e(2,1.4,1.21,1.04,ink);
  e(2,1.5,1,.84,'#030e12');slab(1.35,1.5,1.3,2.45,'#a4b8bb');slab(1.52,1.62,.96,2.15,white);
  screen(3.55,1.5);b(.66,.5,.44,.12,aqua);glow(c,2,1.6,2,'#45eaea33');
 }else if(k==='theatre'){
  slab(.3,.7,4.4,1.9,steel);slab(.45,.38,4.1,1.8,'#268784');
  slab(.55,.53,.86,1.5,white);b(2.55,.43,.06,1.7,ink);
  for(const u of [1.6,3.6]){
   line(c,u,0,u+.7,-.48,steel,.12);e(u,-.12,.72,.65,ink);
   for(let j=0;j<6;j++)e(u+.43*Math.cos(j*1.05),-.12+.39*Math.sin(j*1.05),.16,.145,white);
   glow(c,u,.12,2.6,'#d2ffffac');
  }
  e(2.3,1,.51,.33,'#782529');e(2.82,1.3,.19,.14,'#5a2423');
 }else if(k==='shelves'){
  slab(0,0,w,h,steel);
  for(let j=0;j<h*3;j++)for(let i=0;i<w*4;i++){
   const u=.04+i*.25,v=.06+j/3;
   b(u,v,.2,.26,white);b(u,v+.05,.2,.09,['#336ca2','#ba524b','#328762'][(i+j)%3]);
  }
 }else{
  slab(0,0,w,h,k==='reception'?'#d3b181':k==='desk'?'#987259':'#7a9399');
  if(k==='lab'||k==='sink'){
   for(let i=0;i<w-1;i+=2){
    slab(i+.14,.16,1.1,.58,ink);b(i+.3,.26,.76,.33,steel);
    if(k==='lab')for(let j=0;j<5;j++){b(i+.25+j*.28,1.05,.16,.46,white);b(i+.25+j*.28,1.2,.16,.24,j%2?'#842838':'#de953c');}
    else line(c,i+.65,.05,i+.65,.41,white,.09);
   }
  }else{
   for(let i=1;i<w;i+=3){
    screen(i,.35);b(i-.35,.77,.7,.18,ink);b(i+.5,.38,.32,.45,white);
   }
   if(k==='reception'){
    b(0,h-.5,w,.56,'#155d65');b(0,h+.06,w,.07,white);
    c.save();c.translate(w/2,h-.09);c.scale(.025,.025);label(c,'+   INFORMATION   /   CHECK IN',0,0,16,white);c.restore();
   }
  }
 }
 c.restore();
}
function buildFloor(n){
 // Keep the expanded outdoor cache below 4096 pixels on either axis.
 const bounds=world.levels[n],S=world.courts?30:n?32:44;
 const canvas=document.createElement('canvas');canvas.width=floorWidth(bounds)*S;canvas.height=(bounds.h||world.H)*S;
 const c=canvas.getContext('2d');c.scale(S,S);c.translate(-bounds.x,0);box(c,0,0,world.W,world.H,'#060c11');
 let seed=423;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
 if(world.courts){if(n)paintClub(c,n,rnd);else paintCourts(c,rnd);floors[n]=canvas;return;}
 for(let y=0;y<world.H;y++)for(let x=bounds.x;x<bounds.x+bounds.w;x++){
  const t=world.tiles[y*world.W+x];if(!t)continue;
  box(c,x,y,1.02,1.02,'#19262e');
  box(c,x+.012,y+.012,.985,.985,['','#7a796a','#506477','#455668','#44776f'][t]);
  box(c,x+.02,y+.02,.95,.025,'#d4f7ff24');box(c,x,y,1,1,'rgba(3,12,18,'+rnd()*.23+')');
  for(let i=0;i<9;i++)box(c,x+rnd(),y+rnd(),.02+rnd()*.1,.02,'#a8c5cd22');
 }
 for(const b of world.rooms){
  c.save();c.translate(b.x+b.w/2,b.y+b.h/2);c.scale(.025,.025);
  if(b.h>b.w*1.6)c.rotate(-Math.PI/2);
  label(c,b.name,0,10,Math.min(32,1.28*Math.max(b.w,b.h)*40/b.name.length),'#c3dde648');c.restore();
 }
 for(const room of world.rooms){
  if(world.level(room.x)!==n)continue;
  const edge=['#dbb877','#7ba7db','#e18c87','#af9ee0'][n];
  c.strokeStyle=edge;c.lineWidth=.065;
  c.strokeRect(room.x+.37,room.y+.37,room.w-.74,room.h-.74);
 }
 // Grout, scuffed vinyl, fluorescent reflections and ambient occlusion.
 for(let y=0;y<world.H;y++)for(let x=bounds.x;x<bounds.x+bounds.w;x++){
  const tile=world.tiles[y*world.W+x];if(!tile)continue;
  if(tile===1){
   box(c,x+.49,y,.018,1,'#14242538');box(c,x,y+.49,1,.018,'#14242538');
   box(c,x,y,.48,.48,'#ecfaff0d');
  }
  for(let j=0;j<18;j++)box(c,x+rnd(),y+rnd(),rnd()*.09,.023,'#040e1429');
  for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])if(world.terrain(x+a,y+b,4)){
   c.save();c.translate(x+.5+a*.5,y+.5+b*.5);c.rotate(Math.atan2(a,-b));
   const g=c.createLinearGradient(0,0,0,1.28);
   g.addColorStop(0,'#020a0de8');g.addColorStop(1,'#04101500');
   box(c,-.5,0,1,1.28,g);c.restore();
  }
 }
 for(const l of world.lights){
  glow(c,l.x,l.y,4.8,'#adf6ff55');
  for(let i=0;i<36;i++)box(c,l.x-.65+rnd()*.25,l.y+rnd()*1.5,1+rnd()*.25,.033,'#d1ffff12');
 }
 for(const o of world.props)if(world.level(o.x)===n){
  if(o.kind==='bed'&&n>0){
   // Bedside privacy tracks and folded curtains, tucked into the bed footprint.
   const tint=['','#809cc5','#3b978b','#8979af'][n];
   box(c,o.x-.65,o.y-1.24,1.3,.12,'#cadbd9');
   for(let j=0;j<7;j++)box(c,o.x-.6+j*.17,o.y-1.16,.18,.35,j%2?tint:'#bccfcb');
  }
  if(['bed','bench','cart','rack','blood'].includes(o.kind))prop(c,o);
  else equipment(c,o);
 }
 for(let y=0;y<world.H;y++)for(let x=bounds.x;x<bounds.x+bounds.w;x++){
  if(world.tiles[y*world.W+x])continue;
  for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){
   if(world.terrain(x+a,y+b,4))continue;
   c.save();c.translate(x+.5+a*.5,y+.5+b*.5);c.rotate(Math.atan2(-a,b));
   box(c,-.51,-.48,1.02,.66,'#111a21');box(c,-.49,-.44,.98,.33,'#63737d');box(c,-.5,-.14,1,.05,'#93a9b2');
   box(c,-.45,-.4,.88,.2,'#384951');box(c,-.51,.17,1.02,.23,'#040c1160');
   if((x+y)%5===0){box(c,-.36,-.02,.72,.08,'#e5d9b9');glow(c,0,.2,1.7,'#f5d69242');}
   c.restore();
  }
 }
 for(let y=1;y<world.H;y++)for(let x=bounds.x;x<bounds.x+bounds.w;x++){
  if(world.terrain(x,y,4)||!world.terrain(x,y-1,4))continue;
  const g=c.createLinearGradient(x,y-1.1,x,y);
  g.addColorStop(0,'#131f23');g.addColorStop(.55,'#83908a');g.addColorStop(1,'#2e4040');
  box(c,x,y-1.1,1.01,1.1,g);box(c,x,y-.42,1,.28,'#22464b');
  box(c,x,y-.51,1,.06,'#c79346');box(c,x,y-.08,1,.08,'#182728');
  box(c,x,y-1.34,1.01,.26,'#52666a');box(c,x,y-1.12,1,.04,'#bdd0c6');
  if(x%4===0){box(c,x+.1,y-.95,.8,.11,'#dffff4');glow(c,x+.5,y-.85,1.6,'#c2fff782');}
  if(x%5===1){box(c,x+.1,y-.79,.28,.56,'#551e16');box(c,x+.14,y-.68,.19,.18,'#f5cb99');}
 }
 for(const [x,y,t] of world.signs){
  if(world.level(x)!==n)continue;
  c.save();c.translate(x,y);c.scale(.025,.025);const w=t.length*10+30;
  box(c,-w/2,-16,w,32,'#e3ebe6');box(c,-w/2+2,-14,w-4,28,['#186568','#345b88','#823b48','#47457a'][n]);
  label(c,t,0,6,16,'#fffef5');c.restore();
 }
 if(n===0){
  // Brass compass ring, inset hospital cross and broken sliding glass entrance.
  c.save();c.translate(27,29);
  c.strokeStyle='#dbc68b';c.lineWidth=.11;c.beginPath();c.arc(0,0,2.6,0,TAU);c.stroke();
  box(c,-.51,-1.75,1.02,3.5,'#b24643');box(c,-1.75,-.51,3.5,1.02,'#b24643');
  c.scale(.025,.025);label(c,'M E R C Y   G E N E R A L',0,144,20,'#f5e8c5');c.restore();
  for(const x of [22,29]){
   box(c,x,43,3,.9,'#82dbdd80');box(c,x,43,3,.1,'#d7f5f5');
   for(let j=0;j<4;j++)line(c,x+j,43,x+j,44,'#354d54',.11);
  }
  for(let j=0;j<27;j++)line(c,24+rnd()*6,39+rnd()*4,26+rnd()*2,42+rnd(),'#b2e6fb50',.035);
  glow(c,27,42,5,'#fc302c9c');
 }
 if(n===3){
  box(c,167,3,3,1.4,'#16232f');box(c,167.2,3.1,2.6,1.2,'#556165');
  box(c,167.4,3.7,2.2,.13,'#f1be64');glow(c,168.5,3,2,'#69ffbb66');
 }
 for(const o of world.links){
  if(world.level(o.x)!==n)continue;
  c.save();c.translate(o.x,o.y);
  box(c,-1.46,-1.46,2.92,2.92,'#10191d');
  {
   for(let i=0;i<9;i++){
    const y=-1.35+i*.3,k=o.up?8-i:i;
    box(c,-1.24,y,2.48,.26,'hsl(201 12% '+(14+5*k)+'%)');
    box(c,-1.24,y+.21,2.48,.045,'#d3d9c9aa');
   }
   for(const i of [-1,1]){
    box(c,i*1.31-.08,-1.36,.16,2.72,'#aa6526');
    box(c,i*1.31-.06,-1.36,.06,2.72,'#ffe98a');
   }
  }
  c.scale(.025,.025);box(c,-58,-77,116,23,'#122025');
  label(c,(o.up?'UP':'DOWN')+' / '+world.levels[world.level(o.tx)].name,0,-60,15,'#ffda92');c.restore();
 }
 floors[n]=canvas;
}
function typeset(c,bubble){
 // Lay out the finished sentence before fading in letters so words never jump.
 const rows=[''];
 for(const word of bubble.text.split(' ')){
  const i=rows.length-1;
  if(rows[i].length+word.length>24)rows.push(word);
  else rows[i]+=(rows[i]?' ':'')+word;
 }
 const glyphs=[];
 let delay=75,maxWidth=0;
 for(const [i,row] of rows.entries()){
  const widths=Array.from(row,ch=>c.measureText(ch)?.width??7.5);
  const width=widths.reduce((a,b)=>a+b,0);
  let x=-width/2;
  maxWidth=Math.max(maxWidth,width);
  for(let j=0;j<row.length;j++){
   const ch=row[j];
   if(ch!==' ')glyphs.push({ch,x,y:i*17,delay});
   x+=widths[j];
   delay+=/[.!?]/.test(ch)?172:ch===','?110:36;
  }
  delay+=36;
 }
 bubble.until=bubble.at+delay+2160;
 bubble.glyphs=glyphs;bubble.w=Math.max(132,maxWidth+43);bubble.h=26+rows.length*17;
}
function speech(c,v,now,loot=[],occupied=[]){
 if(v.speech&&now>v.speech.until){
  v.speech=v.nextSpeech;v.nextSpeech=null;
  if(v.speech)v.speech.at=now;
 }
 const bubble=v.speech,age=now-bubble?.at;
 if(!bubble||age<0||v.data[5])return;
 c.save();c.font='italic bold 14px Arial';c.textAlign='left';
 if(!bubble.glyphs)typeset(c,bubble);
 const {w,h}=bubble;
 const pop=Math.min(1,age/150),k=.78+.22*pop+.1*Math.sin(Math.PI*pop);
 c.translate(v.x,v.y-1.09);c.scale(k/48,k/(48*Y));c.globalAlpha=Math.min(1,(bubble.until-now)/480,pop*2);
 c.lineJoin='round';c.lineWidth=3.5;c.strokeStyle='#151510';c.fillStyle='#fff6d7';
 c.shadowColor='#0009';c.shadowBlur=4;c.shadowOffsetY=4;
 // Offset the balloon away from supplies, keeping the tail on the speaker.
 const item=world.pickups.find(o=>loot.includes(o.id)&&Math.abs(o.x-v.x)<w/96+.65&&Math.abs(o.y-v.y+2.3)<1.5);
 const target=item?(item.x>=v.x?-1:1)*Math.min(w*.64,Math.max(0,w*.5+36-48*Math.abs(item.x-v.x))):0;
 bubble.shift=bubble.shift===undefined?target:bubble.shift+.22*(target-bubble.shift);
 const shift=bubble.shift,anchor=Math.max(-w*.33,Math.min(w*.33,-shift*.65));
 const x=v.x+shift/48;
 if(occupied.some(o=>Math.abs(x-o.x)<(o.w+w)/96+.25&&Math.abs(v.y-o.y)<(o.h+h)/(96*Y)+.45)){
  // Stagger close speakers. Do not replay an old line in a later room.
  if(!bubble.shown&&age<4700)bubble.wait=age;
  c.restore();return;
 }
 occupied.push({x,y:v.y,w,h});
 if(!bubble.shown&&bubble.wait){bubble.at+=bubble.wait;bubble.until+=bubble.wait;}
 bubble.shown=true;
 c.translate(shift,0);
 c.beginPath();c.moveTo(-shift,0);c.lineTo(anchor-9,-16);
 c.quadraticCurveTo(-w*.55,-12,-w*.5,-h*.54-14);
 c.quadraticCurveTo(-w*.5,-h-21,0,-h-18);
 c.quadraticCurveTo(w*.54,-h-23,w*.5,-h*.54-14);
 c.quadraticCurveTo(w*.5,-18,anchor+9,-16);c.closePath();c.fill();c.stroke();
 c.shadowColor='transparent';c.fillStyle='#211915';const opacity=c.globalAlpha;
 for(const glyph of bubble.glyphs){
  const t=Math.min(1,(now-bubble.at-glyph.delay)/155);
  if(t<=0)break;
  c.globalAlpha=opacity*t*t*(3-2*t);
  c.fillText(glyph.ch,glyph.x,-h+7+glyph.y);
 }
 c.restore();
}
const clubModels={golfer:11,waiter:12,chef:13,maintenance:14,guest:15,businessman:16,businesswoman:17,tuxedo:18,ivoryTux:19,rubyGown:20,sapphireGown:21};
function enemyModel(type,id,uniform){
 if(world.courts&&clubModels[uniform])return clubModels[uniform];
 return type===2?7:type===1?6:[5,8,9,10][id%4];
}
function fallen(c,e,ms,alpha=1){
 const heavy=e.kind===2,kind=world.courts?enemyModel(e.kind,e.enemy,e.uniform):e.sprite??(heavy?7:e.kind===1?6:[5,8,9,10][e.enemy%4]);
 const t=Math.min(1,ms/(heavy?820:e.kind===1?520:680)),scale=heavy?1.32:1;
 c.save();c.translate(e.x,e.y);c.scale(scale,scale/Y);
 c.globalAlpha=alpha*Math.min(1,(5800-ms)/1050);
 oval(c,0,.35,.52+.3*t,.25,'#05080777');
 if(t>.38){
  const r=Math.min(.68,(ms-180)*.00065);
  oval(c,-.28*Math.cos(e.a),.32-.21*Math.sin(e.a),r,r*.7,'#500d10be');
 }
 const body=Figures(kind,e.a,0,e.seated?'slump':'fall','',Math.round(t*12),false,0,world.courts,e.kind===1);
 c.drawImage(body,-1.5,-1.5,3,3);c.restore();
}
function drawHatchet(c,o,now){
 c.save();c.translate(o.x,o.y);c.scale(1,1/Y);
 oval(c,0,.12,.55,.16,'#11141baa');
 if(o.landed){
  glow(c,0,0,.91,'#25e7d986');
  c.save();c.scale(.022,.022);label(c,'ARTHUR / AXE',0,-36,12,'#abfff5');c.restore();
 }else c.translate(0,-.52-.37*Math.sin(o.travel*Math.PI/10));
 c.rotate(o.landed?.72:o.a+o.travel*1.95);
 c.scale(.025,.025);
 // A turquoise wrapped handle, orange poll and a single curved steel edge.
 box(c,-4,-15,8,42,'#121c25');box(c,-2.6,-14,5.2,39,'#25cfc1');
 for(let i=6;i<24;i+=4)line(c,-3,i,3,i+2,'#155457',2);
 box(c,-5,23,10,4,'#ffb248');
 c.beginPath();c.moveTo(-10,-22);c.lineTo(17,-25);
 c.quadraticCurveTo(26,-12,17,0);c.lineTo(6,-10);c.lineTo(-10,-10);c.closePath();
 c.fillStyle='#f57b27';c.fill();c.lineWidth=2;c.strokeStyle='#1b2529';c.stroke();
 c.beginPath();c.moveTo(16,-24);c.quadraticCurveTo(24,-12,16,-1);
 c.strokeStyle='#fff4cd';c.lineWidth=4;c.stroke();
 box(c,-3,-20,6,7,'#20414a');c.restore();
}
function residentEffect(c,e,t,stage){
 const color=['#75ffb0','#ffb14c','#ffe672','#fff5ab','#81daff'][e.role];
 if(e.role===3){
  c.beginPath();c.moveTo(0,0);
  for(let i=-24;i<=24;i++){
   const a=e.a+i*Math.PI/96,r=world.sightRay(e.x,e.y,a,7,stage);
   c.lineTo(r*Math.cos(a),r*Math.sin(a));
  }
  c.closePath();c.fillStyle='#ffef9680';c.fill();
 }else if(e.role!==4&&e.role!==1){
  c.strokeStyle=color;c.lineWidth=.07;c.beginPath();
  c.arc(0,0,(e.role===0?5:6)*Math.sqrt(t),0,TAU);c.stroke();
 }
 let px=0,py=0;
 for(const target of e.targets){
  const x=target.x-e.x,y=target.y-e.y;
  if(e.role===4){
   const u=px,v=py;
   for(let j=1;j<=8;j++){
    const k=j===8?0:.18*Math.sin(63*t+j*11);
    const nx=u+(x-u)*j/8+k,ny=v+(y-v)*j/8-k;
    line(c,px,py,nx,ny,'#407bff',.13);line(c,px,py,nx,ny,'#e8ffff',.05);
    px=nx;py=ny;
   }
  }
  glow(c,x,y,.92,color+'ad');
  if(e.role===0){
   box(c,x-.25,y-.08-t,.5,.16,color);box(c,x-.08,y-.25-t,.16,.5,color);
  }else if(e.role===2){
   for(const k of [-1,1])line(c,x+k*.23,y-.35-t,x,y-.65-t,color,.085);
  }
 }
}
function skillEffect(c,e,ms,v,stage){
 const t=ms/world.cast[e.role].motion;
 const dx=(v?.x??e.x)-e.x,dy=(v?.y??e.y)-e.y;
 if(e.role===4){
  // Hand release, ballistic arc and landing at the server's target.
  if(ms<240||ms>=600)return;
  if(!e.release)e.release={x:dx+.64*Math.cos(e.a)-.23*Math.sin(e.a),y:dy+.64*Math.sin(e.a)+.23*Math.cos(e.a)};
  const u=(ms-240)/360,x=e.release.x*(1-u)+(e.tx-e.x)*u,y=e.release.y*(1-u)+(e.ty-e.y)*u;
  c.globalAlpha=1;oval(c,x,y,.16,.09,'#100f0d99');
  c.translate(x,y-.39*(1-u)-1.56*4*u*(1-u));c.rotate(u*10);
  box(c,-.21,-.09,.42,.18,'#151b1e');box(c,-.18,-.07,.36,.066,'#abbcc3');
  glow(c,.19,0,.39,'#ff4a13ff');oval(c,.19,0,.045,.05,'#fff2a2');return;
 }
 if(t>1)return;
 c.translate(dx,dy);c.rotate(e.role===1?e.a:0);
 if(e.role===0){
  if(ms>205)return;
  const r=.78;
  for(let i=-2;i<=2;i++){
   const a=e.a+i*.24,x=Math.cos(a)*r,y=Math.sin(a)*r;
   if(world.crossesWall(e.x+dx,e.y+dy,e.x+dx+x,e.y+dy+y,stage))continue;
   line(c,x*.63,y*.63,x,y,'#e2eeee',.045);
  }
 }else if(e.role===1){
  const a=-1.84+3.68*Math.min(1,Math.max(0,(t-.12)/.5));
  if(t<.12)return;
  c.translate(.13,-.29);
  for(let j=0;j<6;j++){
   c.strokeStyle=j===0?'#fff9dc':'#ffc57577';c.lineWidth=.07;
   c.beginPath();c.arc(0,0,1+j*.25,Math.max(-1.84,a-1.5),a);c.stroke();
  }
 }else if(e.role===2){
  const spin=e.a+t*TAU;
  c.strokeStyle='#fbdeb1';c.lineWidth=.08;c.beginPath();c.arc(0,0,1.82*Math.sin(t*Math.PI),spin-2,spin);c.stroke();
 }else if(e.role===3){
  if(ms>=world.cast[3].impact)return;
  const {range,halfAngle}=world.cast[3].blast;
  for(const side of [-1,1]){
   const a=e.a+side*halfAngle,r=world.ray(e.x+dx,e.y+dy,a,range,stage);
   if(r>.65)line(c,.65*Math.cos(a),.65*Math.sin(a),r*Math.cos(a),r*Math.sin(a),'#ffb46899',.027);
  }
 }
}
function flash(c,m,shot,age){
 const power=shot.gun==='shotgun'?1.48:shot.gun==='rifle'?1.08:.87;
 const life=1-age/(power*91);
 if(life<=0)return;
 c.save();c.translate(m.x,m.y);c.rotate(m.angle);
 c.globalCompositeOperation='lighter';c.globalAlpha=Math.min(1,life*1.7);
 glow(c,.1,0,1.6*power,'#ff841f88');
 c.scale(power*(.5+.5*life),power*life);
 for(let i=-2;i<=2;i++){
  const length=(i===0?.87:.33)+.12*Math.sin(shot.id*9+i*4);
  c.save();c.rotate(i*.49);
  c.fillStyle='#ff9d28';c.beginPath();c.moveTo(0,0);c.lineTo(.17,-.105);c.lineTo(length,0);c.lineTo(.17,.105);c.fill();
  line(c,0,0,length*.65,0,'#fff8d2',.075);c.restore();
 }
 glow(c,.12,0,.38,'#fffaddff');c.restore();
}
const healDuration=950;
function healingPulse(c,t){
 c.save();
 c.globalAlpha=Math.sin(Math.PI*t);
 glow(c,0,-.12,1.05,'#4affae77');
 for(let i=0;i<3;i++){
  const u=(t-i*.13)/.74;
  if(u<=0||u>=1)continue;
  const x=[-.53,.51,-.12][i]*(1+.28*u),y=.12-1.25*u;
  const r=.11*Math.sin(Math.PI*u)**.5;
  glow(c,x,y,r*2.4,'#19ec9bbe');
  box(c,x-r,y-r/3,2*r,2*r/3,'#abffda');
  box(c,x-r/3,y-r,2*r/3,2*r,'#abffda');
 }
 c.restore();
}
function pose(v,z,now,kind){
 const a=v.data,age=now-v.shot;
 const q=z?Infinity:(now-v.special)/world.cast[kind].motion;
 if(z&&v.status?.down){
  const left=v.status.down-Math.max(0,now-receivedAt)/1000;
  return ['fall',Math.max(0,Math.min(1,(1.5-left)/.25,left/.36))];
 }
 if(z&&a[7]!=null)return ['rise',Math.max(0,a[7])];
 if(!z&&a[5]){
  if(a[5]===2)return ['lifeless',1];
  const age=40-(a[17]??0)+Math.max(0,now-receivedAt)/1000;
  return age<1.05?['collapse',age/1.05]:['wounded',((age-1.05)%2.2)/2.2];
 }
 if(!z&&!a[5]&&a[14]>0)return ['roll',Math.min(1,1-a[14]/world.roll.time+Math.max(0,now-receivedAt)/400)];
 const strike=now-(z?v.bite:Math.max(v.shove??-Infinity,v.melee??-Infinity));
 const recovery=v.lastShot?.gun==='shotgun'?580:145;
 if(!z&&age>=0&&age<recovery&&v.lastShot.gun===a[10]&&(!(q>=0&&q<1)||v.shot>=v.special)&&age<strike&&(!a[11]||age<140))return ['fire',age/recovery];
 if(!z&&q>=0&&q<1&&!a[5]&&!(v.shot>=v.special))return ['special',q];
 if(strike>=0&&strike<290)return ['strike',strike/290];
 if(now-(z?v.hit:v.bite)<140)return ['hurt',0];
 if(!z&&now>=v.heal&&now-v.heal<healDuration)return ['heal',(now-v.heal)/healDuration];
 if(!z&&a[11]>0)return ['reload',Math.max(0,1-a[11]/(v.reloadLength||a[11]))];
 return ['',0];
}
function actor(c,v,z,now,me=false,alpha=1){
 const a=v.data,id=a[0],rot=z?a[4]:me&&!a[5]?aim:a[6],big=z&&a[3]===2;
 const kind=z?world.courts?enemyModel(a[3],id,v.status?.uniform):(a[8]??(big?7:a[3]===1?6:[5,8,9,10][id%4])):a[12]??(id-1)%5;
 const frame=v.moving&&!(!z&&(a[14]||a[5]))?Math.floor(v.gait||0)%12:-1;
 const [action,progress]=pose(v,z,now,kind);
 const running=!!(!z&&a[15]&&v.moving);
 const facing=action==='fire'&&now-v.shot<115?v.lastShot.a:action==='roll'?a[16]:action==='special'?v.castAngle+(kind===2?TAU*progress:0):rot;
 const heading=!z&&v.moving?Math.round(((v.travelAngle??facing)-facing)*4/Math.PI):0;
 c.save();c.globalAlpha*=alpha;c.translate(v.x,v.y);c.scale(1,1/Y);
 if(big)c.scale(1.32,1.32);
 const bin=world.neighborhood?.dumpster;
 if(bin&&Math.abs(v.x-bin.x)<.55&&v.y>=bin.y-.5&&v.y<bin.y+1){
  const lift=Math.min(1,bin.y+1-v.y);
  c.translate(0,-1.03*lift*Y);
 }
 oval(c,.13,.44,.52,.27,'#03060b9a');
 if(me){c.strokeStyle='#ffd28b';c.lineWidth=.035;c.beginPath();c.ellipse(0,.35,.59,.37,0,0,TAU);c.stroke();}

 if(!z&&a[5]){
  const spread=action==='collapse'?progress:1;
  oval(c,0,.41,.63*spread,.37*spread,'#640e19ab');
  if(a[5]===2)c.globalAlpha=.66;
  else glow(c,0,.36,1.12,'#e22b283b');
 }
 // The impact in balconyJump.wav is 460 ms after takeoff.
 const fall=(now-v.balconyJump)/460;
 if(!z&&fall>=0&&fall<1){
  // The opening in the railing is centered over the dumpster.
  c.translate(0,-3.9*(1-fall*fall));
 }else if(!z&&fall>=1&&fall<1.48){
  const t=(fall-1)/.48;
  c.save();c.globalAlpha=1-t;
  for(let i=0;i<10;i++){
   const dx=Math.cos(i*TAU/10)*(.35+t),dy=.45+Math.sin(i*TAU/10)*.3*t-1.7*t*(1-t);
   c.save();c.translate(dx,dy);c.rotate(i+t*5);
   box(c,-.08,-.05,.16,.1,i%2?'#dcb983':'#eae6d6');c.restore();
  }
  c.restore();
  const compression=.16*Math.sin(Math.PI*t);
  c.translate(0,compression*.5);c.scale(1,1-compression);
 }
 const sprite=Figures(kind,facing,frame,action,z?'':action==='fire'?v.lastShot.gun:a[10],Math.round(progress*12),running,heading,world.courts,z&&a[3]===1);
 if(running){
  const trail=v.travelAngle??rot;
  for(let j=1;j<=3;j++){
   const d=((v.gait/6+j/3)%1);
   oval(c,-Math.cos(trail)*d,.42-Math.sin(trail)*d*Y,.045+d*.09,.038+d*.06,'rgba(198,183,151,'+(.24*(1-d))+')');
  }
 }
 c.save();c.transform(1,-.05,-.58,.56,.23,.26);c.globalAlpha=.35*alpha;
 c.drawImage(sprite.shade,-1.5,-1.5,3,3);c.restore();
 c.drawImage(sprite,-1.5,-1.5,3,3);
 if(action==='special'&&kind===3&&sprite.muzzle){
  const age=now-v.special-world.cast[3].impact;
  if(age>=0)flash(c,sprite.muzzle,{gun:'shotgun',id},age);
 }
 if(action==='fire'&&sprite.muzzle){
  if(v.lastShot.gun!=='nailgun')flash(c,sprite.muzzle,v.lastShot,now-v.shot);
  if(!v.lastShot.start)v.lastShot.start={x:v.x+sprite.muzzle.x,y:v.y+sprite.muzzle.y/Y};
 }
 if(!z&&!a[5]&&now>=v.heal&&now-v.heal<healDuration)healingPulse(c,(now-v.heal)/healDuration);
 if(z&&v.status?.dazed&&!v.status.down){
  for(let j=0;j<3;j++){
   const phase=now*.007+j*TAU/3;
   oval(c,.38*Math.cos(phase),-.79+.13*Math.sin(phase),.065,.055,'#fff28c');
  }
 }
 if(action==='hurt')glow(c,0,0,.84,'#ff362e99');
 c.restore();
 if(!z&&!me&&a[1]){c.save();c.translate(v.x,v.y-1.37);c.scale(.025,.025);label(c,a[1]+(a[5]===1?'  + '+Math.ceil(a[17])+'s':a[5]===2?' KIA':''),0,0,12,a[5]?'#ff6c52':'#b3ffff');c.restore();}
}
function traceSight(c,v,rot,stage,surround=false){
 const {halfAngle,range,near,daylight}=world.sightAt(v.x);
 function ray(a,length){
  const d=world.sightRay(v.x,v.y,a,length,stage);
  c.lineTo(v.x+Math.cos(a)*d,v.y+Math.sin(a)*d);
 }
 // Fixed world angles keep shadows still when the player turns in daylight.
 if(daylight){
  for(let i=0;i<512;i++)ray(i*TAU/512,near);
  c.closePath();return;
 }
 if(!surround)c.moveTo(v.x,v.y);
 for(let i=-36;i<=36;i++)ray(rot+i*halfAngle/36,range);
 // Complete one continuous outline so the feather never cuts a seam
 // between peripheral vision and the longer flashlight beam.
 if(surround){
  for(let i=0;i<=144;i++)ray(rot+halfAngle+i*(TAU-2*halfAngle)/144,near);
 }
 c.closePath();
}
// Use the same inward feather for flashlight illumination and room visibility.
// Stroke the already ray-clipped outline, including the far edge and door jambs.
// Removing alpha only inside that outline keeps solid walls fully opaque.
const sightFeather=.85;
let sightLayer,coverLayer;
function softSight(v,angle,stage,light){
 const radius=world.sightAt(v.x).range+1,px=14,size=2*radius*px;
 if(!sightLayer){
  sightLayer=document.createElement('canvas');
 }
 if(sightLayer.width!==size)sightLayer.width=sightLayer.height=size;
 const c=sightLayer.getContext('2d');
 c.save();c.clearRect(0,0,size,size);
 c.scale(px,px);c.translate(radius-v.x,radius-v.y);
 c.beginPath();traceSight(c,v,angle,stage,!light);
 if(light){
  c.clip();glow(c,v.x,v.y,world.sightAt(v.x).range,light);
 }else{
  c.fillStyle='#fff';c.fill();
 }
 c.globalCompositeOperation='destination-out';c.lineJoin='round';c.strokeStyle='#000';
 // Nested strokes leave a smoothstep alpha ramp over the inner 0.85 tiles.
 const steps=12;
 let previous=1;
 for(let i=steps-1;i>=0;i--){
  const t=i/steps,opacity=t*t*(3-2*t);
  c.globalAlpha=1-opacity/previous;
  c.lineWidth=2*sightFeather*(i+.5)/steps;
  c.stroke();previous=opacity;
 }
 c.restore();
 return sightLayer;
}
function compositeSight(c,v,angle,stage,light){
 const r=world.sightAt(v.x).range+1;
 c.save();c.globalCompositeOperation=light?'screen':'destination-out';
 c.drawImage(softSight(v,angle,stage,light),v.x-r,v.y-r,2*r,2*r);
 c.restore();
}
function beam(c,v,rot,stage,power){
 if(world.courts)return compositeSight(c,v,rot,stage,power?'#ffe9b980':'#fff2ce50');
 c.save();c.beginPath();traceSight(c,v,rot,stage);c.clip();c.globalCompositeOperation='screen';
 glow(c,v.x,v.y,world.sightAt(v.x).range,power?'#ffe9b99e':'#fff2ce60');c.restore();
}
// Paint the four item sprites once at twice their normal display size.
const itemCache=new Map();
function pickupArt(type){
 if(itemCache.has(type))return itemCache.get(type);
 const art=document.createElement('canvas');art.width=226;art.height=154;
 const c=art.getContext('2d');c.translate(113,78);c.rotate(type==='ammo'?.14:type==='badge'?-.27:['med','shotgun','rifle'].includes(type)?-.26:0);
 const grad=(y,h,...colors)=>{
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
 };
 function panel(x,y,w,h,r,fill,edge='#131719',weight=2){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
  if(weight){c.strokeStyle=edge;c.lineWidth=weight;c.stroke();}
 }
 const metal=(y,h)=>grad(y,h,'#c9d0c9','#52616a','#27363f','#11181e');
 const brass=(y,h)=>grad(y,h,'#805322','#ffdf86','#bd8239','#553411');
 const wood=(y,h)=>grad(y,h,'#d69255','#914924','#532712');
 c.shadowColor='#020606ee';c.shadowOffsetY=8;c.shadowBlur=10;
 if(type==='badge'){
  // A clipped hospital pass with a red breakaway lanyard and magstripe.
  panel(-59,-35,121,83,9,'#22292b');
  c.shadowBlur=c.shadowOffsetY=0;
  panel(-60,-39,120,81,8,grad(-39,81,'#fffdf1','#dedbc9','#adae9e'));
  box(c,-57,-33,114,17,'#8c2820');box(c,-57,24,114,11,'#1c2225');
  label(c,world.courts?'CEDAR':'MERCY',10,-20,14,'#fff3d9');
  box(c,-51,-12,32,32,'#49677a');
  oval(c,-35,18,13,9,'#27363b');oval(c,-35,1,8,10,'#b88b67');
  oval(c,-35,-4,8,5,'#342a28');
  for(let j=0;j<28;j++)box(c,-10+j*2.2,10,1+j%3*.4,10,'#282727');
  label(c,'STAFF',20,5,17,'#282727');
  for(let i=0;i<2;i++){
   c.strokeStyle=i?'#cd3f2a':'#5b1712';c.lineWidth=i?6:11;c.beginPath();
   c.moveTo(-27,-39);c.bezierCurveTo(-34,-93,102,-45,56,-36);c.stroke();
  }
  panel(-35,-48,17,21,3,metal(-48,21));box(c,-32,-39,11,4,'#19242b');
 }else if(type==='generator'){
  panel(-105,-50,210,111,9,'#141e20');
  c.shadowBlur=c.shadowOffsetY=0;
  const ochre=grad(-60,115,'#ffcf56','#bd7118','#694314');
  panel(-102,-60,204,104,8,ochre);panel(-96,-49,192,83,4,'#222d2f');
  // Radiator grille, fan, diesel tank, starter, gauges and exhaust.
  panel(-91,-44,80,74,6,metal(-44,74));
  oval(c,-51,-8,32,32,'#0a1115');
  for(let j=0;j<8;j++){
   c.save();c.translate(-51,-8);c.rotate(j*Math.PI/4);
   panel(2,-6,26,11,4,metal(-6,11),'#171c1c',1);c.restore();
  }
  oval(c,-51,-8,8,8,'#a3aca0');
  for(let j=-85;j<-14;j+=8)box(c,j,-42,2,70,'#0c1418b0');
  panel(-5,-44,94,29,4,ochre);oval(c,69,-30,10,9,'#172325');oval(c,69,-31,7,6,'#566465');
  label(c,'DIESEL',26,-24,13,'#211d16');
  panel(-5,-10,94,39,4,metal(-10,39));
  for(const x of [11,38]){
   oval(c,x,7,12,12,'#0e191d');oval(c,x,7,9,9,'#f5ebce');line(c,x,9,x-4,2,'#b62f1f',2);
  }
  panel(56,-5,26,27,4,'#121918');oval(c,69,8,8,8,'#bd4127');
  for(const x of [-102,92])panel(x,-63,10,116,4,metal(-63,116));
  for(let i=-88;i<84;i+=18)line(c,i,45,i+7,36,'#141819',7);
  for(const x of [-76,64])panel(x,53,21,12,3,'#101718');
  panel(-69,-71,68,11,5,metal(-71,11));panel(-14,-67,12,16,2,metal(-67,16));
 }else if(type==='shutter'||type==='seal'){
  panel(-46,-55,92,119,10,'#161c1e');c.shadowBlur=c.shadowOffsetY=0;
  panel(-45,-63,90,116,8,metal(-63,116));panel(-38,-56,76,102,6,'#262c2c');
  const seal=type==='seal';
  box(c,-35,-52,70,22,seal?'#912a1a':'#c88824');
  label(c,world.courts?(seal?'LOCK':'GATE'):(seal?'OPEN':'ROOF'),0,-35,17,seal?'#fff7df':'#211912');
  for(const x of [-30,30])for(const y of [-45,39])oval(c,x,y,3,3,'#959885');
  if(seal){
   panel(-10,-23,20,61,6,'#0e1317');line(c,0,25,0,-8,'#b4b7ab',9);
   panel(-27,-20,54,18,6,grad(-20,18,'#ff8760','#a0200e'));
  }else{
   oval(c,0,6,28,28,'#0a1413');oval(c,0,5,23,23,'#309257');oval(c,0,1,21,20,'#71cb84');
   line(c,0,-10,0,12,'#102e23',6);line(c,-12,2,0,-10,'#102e23',6);line(c,12,2,0,-10,'#102e23',6);
  }
 }else if(type==='med'){

  panel(-23,-50,46,27,10,'#212628');panel(-14,-45,28,13,4,'#616563');
  panel(-51,-36,102,83,17,'#521c13');
  c.shadowBlur=c.shadowOffsetY=0;
  panel(-51,-39,102,68,15,grad(-39,69,'#fe8461','#c33823','#851e12'));
  panel(-45,-32,90,54,12,'#b12b1b','#ef6946');
  for(const x of [-39,29]){
   panel(x,-38,10,80,3,'#312f26');panel(x-2,19,14,13,3,metal(19,13));
   box(c,x+2,-32,2,47,'#726449');
  }
  oval(c,0,-5,22,22,'#fff4da');box(c,-6,-21,12,32,'#be2c21');box(c,-16,-11,32,12,'#be2c21');
  line(c,-26,34,22,34,'#ed673f',2);
 }else if(type==='ammo'){
  panel(-53,-27,106,73,6,grad(-27,73,'#8f995a','#313b22'));
  c.shadowBlur=c.shadowOffsetY=0;
  panel(-55,-41,110,61,5,grad(-41,61,'#a7a875','#626c42','#474827'));
  panel(-46,-32,92,43,5,'#24281d','#bcc197');
  for(let j=0;j<7;j++){
   c.save();c.translate(-36+j*12,-9);c.rotate(-Math.PI/2);
   panel(-16,-5,26,10,2,brass(-5,10));
   box(c,-15,-5,2,10,'#ffe595');line(c,10,0,17,0,'#d48146',6);c.restore();
  }
  for(const x of [-45,31])panel(x,13,14,26,3,metal(13,26));
  label(c,'9 MM',0,37,14,'#f4d990');
  for(let j=0;j<2;j++)panel(48+j*7,25+j*10,27,9,3,brass(25+j*10,9));
 }else if(type==='nailgun'){
  c.rotate(-.18);
   panel(-36,-3,21,62,5,'#272b32');panel(-40,38,75,17,4,metal(38,17));
   panel(22,-4,18,58,3,metal(-4,58));panel(-65,-37,110,42,7,'#ffc128');
   panel(43,-24,32,15,3,'#43494d');panel(-69,-35,17,39,4,'#252a32');
   for(let i=0;i<4;i++)box(c,-42+i*8,-29,4,17,'#765323');
 }else{
  const pump=type==='shotgun';
  c.rotate(-.12);
  panel(-95,-9,59,28,5,pump?wood(-9,28):metal(-9,28));
  panel(-98,-11,9,35,3,'#191c1e');
  panel(-43,-15,72,28,4,metal(-15,28));
  panel(22,-13,73,10,3,metal(-13,10));
  c.shadowBlur=c.shadowOffsetY=0;
  c.save();c.translate(-24,11);c.rotate(.36);panel(-7,-4,15,32,3,'#382f26');c.restore();
  panel(-49,-13,8,27,2,'#151c20');box(c,-31,-9,35,4,'#b6c4c6');
  panel(-15,11,18,12,4,'#131919');box(c,-12,12,12,7,'#676a60');
  panel(21,-3,57,10,4,metal(-3,10));
  if(pump){
   panel(22,-6,42,17,5,wood(-6,17));
   for(let i=25;i<64;i+=5)line(c,i,-4,i,9,'#63321e',2);
   for(let i=0;i<3;i++){panel(34+i*12,23,10,24,2,'#ad3320');box(c,34+i*12,42,10,5,'#f5bb52');}
  }else{
   panel(3,8,20,31,3,metal(8,31));
   panel(-17,-29,25,15,3,metal(-29,15));box(c,3,-26,4,8,'#9ae4f6');
   for(let i=27;i<67;i+=6)box(c,i,-10,3,14,'#10191b');
   panel(86,-16,14,15,2,metal(-16,15));
  }
  for(const x of [-38,-8,17])oval(c,x,5,2,2,'#aaafb0');
 }
 itemCache.set(type,art);return art;
}
const roofArt=new WeakMap(),roofFades=new WeakMap();
function roofView(viewer,stage){
 const blackout=viewer&&world.courts&&world.level(viewer.x)&&!world.neighborhood.club.powered;
 const open=viewer&&world.roofAt(viewer.x,viewer.y);
 const angle=viewer?.data[0]===myId?aim:viewer?.data[6];
 // Reveal the occupied room at any distance. Solid cover still hides entities.
 function needsSight(x,y){
  return world.courts&&(blackout||!open||world.roofAt(x,y)!==open);
 }
 function outOfSight(x,y){
  return !viewer||!world.inPlayerSight(viewer,angle,x,y,stage);
 }
 function hidden(x,y){
  const lot=world.roofAt(x,y);
  return lot&&lot!==open&&outOfSight(x,y);
 }
 function entityHidden(x,y){
  if(!world.courts)return false;
  return needsSight(x,y)?outOfSight(x,y):!world.canSee(viewer.x,viewer.y,x,y,stage);
 }
 return {open,viewer,angle,stage,hidden,needsSight,entityHidden,blackout};
}
// Keep one frame of history per viewer. Snapshot objects (battery, axe)
// are replaced by the server, so those use stable keys instead of references.
const sightHistory=new WeakMap();
function entitySight(view,now){
 const {viewer,needsSight,stage,angle}=view;
 const last=sightHistory.get(viewer),current=new Map();
 sightHistory.set(viewer,{time:now,values:current});
 const elapsed=last?now-last.time:Infinity;
 const {range,halfAngle,near,daylight}=world.sightAt(viewer.x);
 const cs=Math.cos(angle),sn=Math.sin(angle);
 return (o,key=o)=>{
  let target=1;
  if(needsSight(o.x,o.y)){
   const dx=o.x-viewer.x,dy=o.y-viewer.y,d=Math.hypot(dx,dy);
   const forward=dx*cs+dy*sn,side=Math.abs(dx*sn-dy*cs);
   const edge=daylight?near-d:Math.max(near-d,forward*Math.sin(halfAngle)-side*Math.cos(halfAngle));
   const bearing=Math.atan2(dy,dx);
   const reach=world.sightRay(viewer.x,viewer.y,bearing,Math.max(range,d),stage);
   // A turn can leave a brief afterimage. A wall never does.
   if(reach<d){
    current.set(key,0);return 0;
   }
   // Sample either side of the center to soften moving past a door jamb
   // even when the doorway is narrower than the flashlight.
   let margin=Math.min(edge,reach-d,sightFeather);
   for(let i=1;i<=4&&i*sightFeather/4<=margin;i++){
    const offset=i*sightFeather/4;
    const delta=Math.atan2(offset,d);
    if(world.sightRay(viewer.x,viewer.y,bearing-delta,d,stage)<d||
       world.sightRay(viewer.x,viewer.y,bearing+delta,d,stage)<d){
     margin=offset-sightFeather/8;
     break;
    }
   }
   const t=Math.max(0,margin/sightFeather);
   target=t*t*(3-2*t);
  }else if(!world.canSee(viewer.x,viewer.y,o.x,o.y,stage)){
   current.set(key,0);return 0;
  }
  const before=last?.values.get(key);
  const step=elapsed/160;
  const alpha=before===undefined||elapsed<0?target:
   Math.max(before-step,Math.min(before+step,target));
  current.set(key,alpha);
  return alpha;
 };
}
function roofOpacity(lot,inside,now){
 // Maintain progress across direction changes, even if the player doubles
 // back before the fade completes. Start a fresh view at its target.
 let fade=roofFades.get(lot);
 if(!fade||now-fade.time>500||now<fade.time){
  fade={progress:inside?0:1,time:now};
  roofFades.set(lot,fade);
 }
 const step=(now-fade.time)/320;
 fade.time=now;
 const t=fade.progress=Math.max(0,Math.min(1,fade.progress+(inside?-step:step)));
 return t*t*(3-2*t);
}
function drawRoofs(target,view,cam,rx,ry,now,zoom=44){
 const {viewer,angle,stage,open}=view;
 // Isolate the covers so the sight mask cannot erase the floor underneath.
 const width=Math.ceil(2*rx*zoom),height=Math.ceil(2*ry*zoom*Y);
 if(!coverLayer)coverLayer=document.createElement('canvas');
 if(coverLayer.width!==width)coverLayer.width=width;
 if(coverLayer.height!==height)coverLayer.height=height;
 const c=coverLayer.getContext('2d');
 c.save();c.clearRect(0,0,width,height);
 c.scale(width/(2*rx),height/(2*ry));c.translate(rx-cam.x,ry-cam.y);
 let painted=false;
 const floor=world.level(cam.x);
 const spaces=floor?world.neighborhood.club.interiors[floor-1]:world.neighborhood.lots;
 for(const lot of spaces){
  const {x,y,w,h}=lot;
  if(x>cam.x+rx||x+w<cam.x-rx||y>cam.y+ry||y+h<cam.y-ry)continue;
  const opacity=Math.max(roofOpacity(lot,lot===open,now),view.blackout&&lot===open ? .65 : 0);
  if(!opacity)continue;
  c.globalAlpha=opacity;painted=true;
  if(floor){
   // Leave the shared walls and threshold tiles exposed for navigation.
   const shade=clubGradient(c,x,y,x,y+h,'#060b11','#101c25','#080f16');
   box(c,x,y,w,h,shade);
  }else{
   if(!roofArt.has(lot))roofArt.set(lot,makeRoof(lot));
   c.drawImage(roofArt.get(lot),x-.2,y,w+.4,h);
  }
 }
 c.globalAlpha=1;
 if(painted&&viewer)compositeSight(c,viewer,angle,stage);
 c.restore();
 if(painted)target.drawImage(coverLayer,cam.x-rx,cam.y-ry,2*rx,2*ry);
}
function makeRoof(lot){
 const {w,h,name,garage}=lot,canvas=document.createElement('canvas');
 canvas.width=w*44;canvas.height=h*44;
 const c=canvas.getContext('2d'),W=canvas.width-44,H=canvas.height-44;
 c.translate(22,22);
 const tile={104:'#864c3c',108:'#365f60',112:'#855b42',116:'#495e56',118:'#75404a',120:'#455775',122:'#615745'}[name];
 const steel=garage||name==='TIMBER'||name==='HARDWARE';
 const base=tile||({ 'AUTO SHOP':'#8c4338','BOAT WORKS':'#366077',TIMBER:'#74503b',HARDWARE:'#71604c'}[name]||'#495860');
 const grad=(...args)=>clubGradient(c,...args);
 function face(col,...points){
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y);c.closePath();c.fillStyle=col;c.fill();
 }
 // Fascia, gutter and the narrow cast shadow underneath the eaves.
 box(c,-5,1,W+10,H+9,'#050c13a0');box(c,-4,-7,W+8,H+12,'#131c22');
 box(c,-3,H-5,W+6,7,'#655c4d');box(c,-3,H-4,W+6,2,'#decba2');
 box(c,-3,-6,W+6,H+1,base);
 const ridge=H*.41,hip=tile&&name!=='112'&&name!=='120'?Math.min(W*.32,H*.42):0;
 if(tile||steel){
  box(c,0,-6,W,H+1,grad(0,-6,0,H,'#000b1a88','#000b1a55','#fff2ce33','#000c1d48'));
  if(tile){
   for(let j=-6,k=0;j<H-5;j+=11,k++){
    line(c,0,j,W,j,'#0a101958',2);line(c,0,j+2,W,j+2,'#fff6db22',1);
    for(let i=k%2?11:1;i<W;i+=21){
     box(c,i,j,1,Math.min(11,H-5-j),'#0c111942');
     if((i*7+k*3)%13<4)box(c,i+1,j,Math.min(20,W-i),Math.min(10,H-5-j),'#ffe6be0d');
    }
   }
  }else{
   for(let i=7;i<W;i+=15){
    line(c,i,-6,i,H-5,'#07132177',4);line(c,i-2,-6,i-2,H-5,'#babfbb99',2);
    for(const j of [5,H-13])oval(c,i,j,1.4,1.4,'#141e27');
   }
  }
  for(const [x,d] of [[0,hip],[W,W-hip]]){
   if(hip)face(x?'#07152588':'#ffe3aa26',[x,-6],[d,ridge],[x,H-5]);
   for(const y of [-6,H-5]){
    line(c,x,y,d,ridge,'#14202a',6);line(c,x-1,y,d-1,ridge,'#b2a48a',2);
   }
  }
  box(c,hip-3,ridge-4,W-2*hip+6,10,'#10171ca8');
  box(c,hip-3,ridge-6,W-2*hip+6,9,grad(0,ridge-6,0,ridge+3,'#ded2ae',base,'#18232a'));
 }else{
  for(let j=14;j<H-12;j+=25)line(c,5,j,W-5,j,'#192a338a',2);
  for(let i=14;i<W-10;i+=56)line(c,i,0,i,H-8,'#1b273355',1);
  c.strokeStyle='#202a30';c.lineWidth=10;c.strokeRect(4,0,W-8,H-10);
  c.strokeStyle='#a69f8c';c.lineWidth=4;c.strokeRect(2,-3,W-4,H-6);
 }
 if(tile){
  const x=name%4?W*.71:W*.22,y=H*.26;
  face('#030b1785',[x,y],[x+30,y],[x+52,y+32],[x+18,y+32]);
  box(c,x,y-21,28,40,'#613c33');box(c,x,y-21,19,40,'#995b46');
  for(let j=0;j<5;j++)box(c,x,y-17+j*7,28,1,'#352c29');
  box(c,x-3,y-24,34,17,'#3a2b29');box(c,x-3,y-28,34,16,'#c1ac90');box(c,x+2,y-25,24,10,'#16161a');
 }else{
  for(const x of W>300?[28,88]:[18]){
   box(c,x+5,23,53,54,'#05101a70');box(c,x,14,49,51,'#243039');
   box(c,x,11,49,44,'#a2a397');box(c,x+3,14,43,38,'#677477');
   oval(c,x+24,33,17,17,'#17252e');
   for(let j=-12;j<=12;j+=4)line(c,x+24+j,22,x+24+j,44,'#829095',1.4);
  }
 }
 if(!garage){
  const sign=name,sw=Math.min(W-12,sign.length*11+28);
  const sy=lot.front>0?H-43:42;
  box(c,(W-sw)/2,sy-12,sw,30,'#101921cc');box(c,(W-sw)/2,sy-14,sw,26,'#b6a786');
  box(c,(W-sw)/2+2,sy-12,sw-4,22,'#182830');
  label(c,sign,W/2,sy+5,16,'#ffe7b2');
 }
 // Leave every threshold visible, including rear and shared entrances.
 for(const e of world.neighborhood.entries){
  if(e.x>=lot.x+w||e.x+e.w<=lot.x||e.y>=lot.y+h||e.y+e.h<=lot.y)continue;
  const sx=canvas.width/(w+.4);
  c.clearRect((e.x-lot.x+.2)*sx-22,(e.y-lot.y)*44-22,e.w*sx,e.h*44);
 }
 return canvas;
}
function arena(c,width,height,cam,zoom,m,people,enemies,now,preview=false,viewer=people.get(myId)){
 const n=world.level(cam.x),bounds=world.levels[n];
 if(!floors[n])buildFloor(n);
 c.save();box(c,0,0,width,height,'#03090d');
 c.translate(width/2,height/2);c.scale(zoom,zoom*Y);c.translate(-cam.x,-cam.y);
 const stage=m.stage,me=people.get(myId)||people.values().next().value;
 if(world.courts&&!n){
  const w=width/zoom,h=height/(zoom*Y);
  courtsBackdrop(c,cam.x-w/2,cam.y-h/2,w,h);
 }
 c.beginPath();c.rect(bounds.x,0,floorWidth(bounds),world.H);c.clip();
 c.drawImage(floors[n],bounds.x,0,floorWidth(bounds),bounds.h||world.H);
 const daylight=world.sightAt(cam.x).daylight;
 if(!daylight)box(c,0,0,world.W,world.H,stage<2?'#07101a44':'#020a131d');
 for(const [x,y,w,h,limit,sign] of world.courts?[[45,27,2,4,2,"GATE"]]:world.doors){
  if(world.level(x)!==n)continue;
  const open=stage>=limit,led=open?'#78ffbd':'#ff644f';
  if(!open){
   box(c,x,y,w,h,'#151e24');
   for(let i=0;i<12;i++)box(c,x+(h>w?0:i*w/12),y+(h>w?i*h/12:0),h>w?w:.14,h>w?.14:h,i%2?'#966030':'#565b61');
  }
  glow(c,x+.1,y+.1,2,led+'99');
  c.save();c.translate(x+w/2,y+.32);c.scale(.025,.025);
  box(c,-64,-17,128,24,'#111c25');label(c,open?'OPEN':sign,0,0,14,led);c.restore();
 }
 if(!world.courts)for(const stair of world.links)if(world.level(stair.x)===n&&stage<stair.min){
  box(c,stair.x-1.45,stair.y-1.45,2.9,2.9,'#080808ba');
  c.save();c.translate(stair.x,stair.y);c.scale(.025,.025);
  label(c,'LOCKED',0,5,17,'#ff9168');c.restore();
 }
 const view=world.courts&&roofView(viewer,stage);
 const hidden=v=>view&&view.hidden(v.x,v.y);
 const onScreen=v=>world.level(v.x)===n&&Math.abs(v.x-cam.x)<width/zoom*.5+2&&Math.abs(v.y-cam.y)<height/zoom/Y*.5+2;
 const nearby=v=>onScreen(v)&&!hidden(v);
 const opacity=view&&viewer&&!preview?entitySight(view,now):v=>hidden(v)?0:1;
 if(!daylight)for(const v of people.values())if(nearby(v)&&!v.data[5]&&!v.data[18]){
  glow(c,v.x,v.y,4,'#dac39648');beam(c,v,v===me?aim:v.data[6],stage,v===me);
 }
 if(view&&n){
  clubMechanisms(c,n,now);
  clubLights(c,m.alarmAge,cam,width/zoom/2,height/zoom/Y/2);
 }
 if(view)drawRoofs(c,view,cam,width/zoom/2,height/zoom/Y/2,now,zoom);
 if(!world.courts&&stage===3)glow(c,world.goals[2].x,world.goals[2].y,9,'#ff332d'+(Math.floor(70+45*Math.sin(now/180))).toString(16).padStart(2,'0'));
 for(const item of world.pickups)if(onScreen(item)&&m.loot.includes(item.id)){
  const alpha=opacity(item);if(!alpha)continue;
  c.save();c.globalAlpha*=alpha;
  const {x,y,type}=item;
  const tool=type==='nailgun';
  glow(c,x,y,1.37,tool?'#f99afa99':type==='med'?'#5fd99578':'#ffbf5388');
  c.translate(x,y);c.scale(1,1/Y);
  if(tool){c.save();c.scale(.022,.022);label(c,'4 / NAIL GUN',0,-44,13,'#ffcdff');c.restore();}
  c.drawImage(pickupArt(type),-1.13,-.77,2.26,1.54);
  const lift=.065*Math.sin(now/250+x);
  line(c,-.096,-.76+lift,0,-.68+lift,'#ffe5a7',.045);
  line(c,.096,-.76+lift,0,-.68+lift,'#ffe5a7',.045);c.restore();
 }
 if(!preview){
  const g=goal||world.goals[stage];
  if(world.courts&&stage===3&&nearby(world.goals[3])){
   for(const u of [95.22,96.46])glow(c,u+world.neighborhood.dx,7.69+world.neighborhood.dy,1.7,'#fff59acc');
   box(c,94.95+world.neighborhood.dx,9.4+world.neighborhood.dy,.15,1.4,'#6bffbb');
  }
  const battery=world.courts&&stage===0;
  const goalAlpha=g.jump&&!m.balconySeen?0:g.breaker&&!m.breakerSeen?0:world.courts&&g===world.links[0]&&!m.clubSeen?0:battery?(m.battery&&onScreen(g)?opacity(g,'battery'):0):nearby(g)?1:0;
  if(goalAlpha&&!g.inspect){
   c.save();c.globalAlpha*=goalAlpha;c.translate(g.x,g.y);c.scale(1,1/Y);
   glow(c,0,0,1.78,'#ffb84282');
   if(world.courts&&stage===0){
    box(c,-.63,-.4,1.26,.78,'#182733');box(c,-.62,-.34,1.24,.12,'#fbc244');
    for(const u of [-.53,.32])box(c,u,-.53,.21,.14,u<0?'#ff5540':'#adc2ce');
    c.save();c.scale(.02,.02);label(c,'+ 12V −',0,9,13,'#fff4b3');c.restore();
   }
   const type=world.courts||g.tx?null:['badge','seal','shutter','shutter','seal'][stage];
   if(type)c.drawImage(pickupArt(type),-1.13,-.77,2.26,1.54);
   const lift=.06*Math.sin(now/275);
   c.strokeStyle='#ffcb75';c.lineWidth=.044;c.beginPath();c.ellipse(0,0,.97+lift,.79+lift,0,0,TAU);c.stroke();
   const text=g.jump?g.action:world.courts&&(g.tx||g.breaker)?(g.stairs||g.breaker?g.action:g.title).toUpperCase():world.courts?['12V BATTERY','OPEN GATE','INSTALL BATTERY','BOARD VAN'][stage]:g.tx?g.title.toUpperCase():['ACCESS CARD','FIRE RELEASE','ROOF OVERRIDE',m.hold+' s','TO ROOF'][stage];
   c.translate(0,g.jump?1.48:g.stairs?-3.35:stage===1?1.06:-1.09);c.scale(.022,.022);
   const w=text.length*8+22;
   box(c,-w/2,-13,w,26,'#18150ff0');box(c,-w/2,-13,w,2,'#e5b35d');
   label(c,text,0,5,14,'#ffda92');c.restore();
  }
  if(!world.courts)for(let j=1;j<Math.min(route.length,10);j++){
   const q=route[j];if(hidden(q))continue;oval(c,q.x,q.y,.075,.075,j===Math.floor(now/100)%10?'#fff9d8':'#ffc15fa8');
  }
 }
 if(!preview)for(const e of fx){
  const ms=now-e.created;
  if(e.type==='kill'&&ms>=0&&ms<5800&&onScreen(e)&&world.canSee(cam.x,cam.y,e.x,e.y,stage)){
   const alpha=opacity(e);if(alpha)fallen(c,e,ms,alpha);
  }
 }
 for(const axe of m.axes||[])if(axe.landed&&onScreen(axe)){
  const alpha=opacity(axe,'axe:'+axe.owner+':'+axe.x+':'+axe.y);if(!alpha)continue;
  c.save();c.globalAlpha*=alpha;drawHatchet(c,axe,now);c.restore();
 }
 const visible=[];
 for(const v of enemies.values())if(onScreen(v)){
  const alpha=opacity(v);
  if(alpha&&(preview||[...people.values()].some(p=>!p.data[5]&&world.canSee(p.x,p.y,v.x,v.y,stage))))visible.push({v,alpha});
 }
 for(const v of people.values())if(nearby(v)&&!v.data[18])visible.push({v,alpha:1});
 visible.sort((a,b)=>a.v.y-b.v.y);
 for(const {v,alpha} of visible){
  let sprite=v;
  if(!preview&&v===viewer&&passageFade?.motion){
   // A render-only step onto the landing. Live movement or combat takes over immediately.
   if(v.moving||pose(v,false,now,v.data[12])[0])passageFade.motion=false;
   else{
    const t=passageProgress(now),lift=-(passageFade.up?.78:.62)*(1-t);
    sprite={...v,y:v.y+lift,moving:true,gait:t*12,travelAngle:Math.PI/2};
   }
  }
  actor(c,sprite,v.data.length<=9,now,v===me,alpha);
 }
 if(!preview){
  for(const axe of m.axes||[])if(!axe.landed&&!axe.windup&&nearby(axe))drawHatchet(c,axe,now);
  fx=fx.filter(e=>now-e.created<(e.type==='kill'?5800:e.type==='special'?world.cast[e.role].motion:650));
  for(const e of fx){
   const t=Math.max(0,now-e.created)/650;if(t>=1||hidden(e))continue;c.save();c.translate(e.x,e.y);c.globalAlpha=1-t;
   if(e.type==='shot'){
    const dx=Math.cos(e.a),dy=Math.sin(e.a);
    if(t<.19&&e.start){
     c.globalAlpha=1-t/.19;
     if(e.range>1.15)line(c,e.start.x-e.x,e.start.y-e.y,dx*e.range,dy*e.range,'#ffdca0',.032);
     glow(c,dx*e.range,dy*e.range,.46,'#ffe5a9c9');
    }
    if(e.gun==='nailgun'){c.restore();continue;}
    // Ejected brass arcs away to the right, then settles on the tile.
    const x=-dy*(.28+t*.84)-dx*t*.38,y=dx*(.28+t*.84)-dy*t*.38;
    oval(c,x,y,.06,.04,'#11090299');
    c.translate(x,y-.34*(1-t)-.46*Math.sin(t*Math.PI));c.rotate(e.id+t*17);
    box(c,-.07,-.027,.14,.054,e.gun==='shotgun'?'#c64123':'#edb94e');
    box(c,-.07,-.027,.034,.054,'#fff2be');
   }else if(e.type==='ability'){
    residentEffect(c,e,t,stage);
   }else if(e.type==='special'){
    c.globalAlpha=1-t*650/world.cast[e.role].motion;skillEffect(c,e,t*650,people.get(e.actor),stage);
   }else if(e.type==='impact'&&e.rays?.length){
    for(const ray of e.rays){
     c.save();c.rotate(ray.angle);
     if(e.role===3&&t<.24&&ray.reach>.72){
      const end=.72+(ray.reach-.72)*Math.min(1,t*8);
      line(c,Math.max(.72,end-1.35),0,end,0,'#ffdb91',.042*(1-t/.24));
     }else if(e.role===0&&t<.45){
      const x=ray.reach*Math.min(1,t*3.6);
      line(c,x*.65,0,x,0,'#cceaff99',.047);
      c.translate(x,0);c.rotate(t*25);
      line(c,-.25,0,.05,0,'#364755',.09);line(c,0,0,.27,0,'#ffffff',.072);
     }
     c.restore();
    }
   }else if(e.type==='impact'&&e.role===4){
    glow(c,0,0,5*(1-t),'#ff7620ee');
    glow(c,0,0,2.6*(1-t),'#fff8bbff');
    for(let j=0;j<23;j++){
     const r=(1.6+j%6*.32)*Math.sqrt(t),a=j*2.4;
     line(c,Math.cos(a)*r*.78,Math.sin(a)*r*.78,Math.cos(a)*r,Math.sin(a)*r,'#ffcf72',.045);
    }
   }else if(e.type==='shove'||e.type==='melee'){
    c.strokeStyle='#e9d4ad';c.lineWidth=.12;c.beginPath();c.arc(0,0,e.type==='shove'?.6+1.1*t:1.5,e.a-1,e.a+1);c.stroke();
   }else if(['hit','kill','bite'].includes(e.type)){
    glow(c,0,0,1,'#ff422989');for(let i=0;i<11;i++)oval(c,Math.sin(i*4)*t,Math.cos(i*4)*t,.09,.08,'#a31e16');
   }
   c.restore();
  }
 }
 c.restore();
 const shade=c.createRadialGradient(width/2,height/2,height*.21,width/2,height/2,Math.max(width,height)*.65);
 shade.addColorStop(0,'#000a1200');shade.addColorStop(1,daylight?'#00040c42':'#00040cd9');box(c,0,0,width,height,shade);
 if(!preview){
  c.save();c.translate(width/2,height/2);c.scale(zoom,zoom*Y);c.translate(-cam.x,-cam.y);
  const occupied=[];
  if(me&&!hidden(me))speech(c,me,now,m.loot,occupied);
  for(const v of people.values())if(v!==me&&nearby(v))speech(c,v,now,m.loot,occupied);
  c.restore();
  for(const i of [-1,1]){
   line(c,mouse.x+5*i,mouse.y,mouse.x+13*i,mouse.y,'#eafcff',1.6);
   line(c,mouse.x,mouse.y+5*i,mouse.x,mouse.y+13*i,'#eafcff',1.6);
  }
 }
}
let streetSpans,streetMask;
function streetCoverage(){
 const spans=state.streetRuns,width=world.levels[0].w;
 if(!streetMask||streetSpans!==spans){
  streetSpans=spans;streetMask=new Uint8Array(width*world.H);
  for(let i=0;i<(spans?.length||0);i+=3){
   const start=spans[i+1]*width+spans[i];
   streetMask.fill(1,start,start+spans[i+2]);
  }
 }
 return streetMask;
}
function mappedRoom(x,y){
 if(!world.courts)return true;
 if(!world.level(x))return !!streetCoverage()[Math.floor(y)*world.levels[0].w+Math.floor(x)];
 const room=world.roofAt(x,y);
 return !!room&&state.exploredRooms?.includes(world.rooms.indexOf(room));
}
// Share the same feathered edge between radar and atlas. The hard discovery
// clip stays in place underneath, so the fade cannot expose unseen terrain.
const mapFog=new WeakMap();
const roomDiscoveredAt=new WeakMap();
const mapRevealMs=500;
let revealUntil=0;
function revealProgress(age){
 const t=Math.min(1,Math.max(0,age/mapRevealMs));
 return t*t*(3-2*t);
}
// Start transitions on receipt, including discoveries on another floor.
// The initial snapshot (including a reconnect) is already explored.
function trackExploration(now){
 for(const b of world.levels)updateMapFog(b,b.h||world.H,now);
}
function updateMapFog(b,h,now){
 const inside=!!b.x,w=b.w;
 const rooms=inside?(state.exploredRooms||[]).filter(id=>world.level(world.rooms[id].x)===world.level(b.x)):null;
 const key=inside?rooms.join(','):state.streetRuns;
 let fog=mapFog.get(b);
 if(fog&&fog.key===key)return fog;
 const initial=!fog;
 if(initial){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const image=canvas.getContext('2d').createImageData(w,h);
  fog={canvas,image,target:new Uint8Array(w*h),changes:new Map(),dirty:true};
  mapFog.set(b,fog);
 }
 fog.key=key;
 const known=inside?new Uint8Array(w*h):streetCoverage();
 if(inside){
  // Extend to the walls so adjacent explored rooms have no dark seam.
  for(const id of rooms){
   const r=world.rooms[id];
   for(let y=r.y-1;y<=r.y+r.h;y++)known.fill(1,y*w+r.x-b.x-1,y*w+r.x-b.x+r.w+1);
  }
 }
 // A separable binomial blur rounds stair-step corners. Map the inner half
 // of the transition to a smooth fade, then interpolate at display scale.
 const weights=inside?[1,4,6,4,1]:[1,6,15,20,15,6,1];
 const radius=weights.length>>1,sum=weights.reduce((a,b)=>a+b);
 const rows=new Uint8Array(w*h);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let value=0;
  for(let i=-radius;i<=radius;i++)if(x+i>=0&&x+i<w)value+=weights[i+radius]*known[y*w+x+i];
  rows[y*w+x]=value;
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let value=0;
  for(let j=-radius;j<=radius;j++)if(y+j>=0&&y+j<h)value+=weights[j+radius]*rows[(y+j)*w+x];
  const t=Math.min(1,(1-value/(sum*sum))*(inside?4:2.1));
  const pixel=y*w+x,i=pixel*4,alpha=Math.round(255*t*t*(3-2*t));
  const {data}=fog.image;
  if(initial){
   data[i]=7;data[i+1]=18;data[i+2]=26;data[i+3]=alpha;
  }else if(alpha!==fog.target[pixel]){
   // Retarget only changed pixels. Fast movement must not restart older fades.
   const old=fog.changes.get(pixel);
   const previous=fog.target[pixel];
   const from=old?old.from+(previous-old.from)*revealProgress(now-old.start):previous;
   fog.changes.set(pixel,{from,start:now});
   revealUntil=now+mapRevealMs;
  }
  fog.target[pixel]=alpha;
 }
 return fog;
}
function explorationFog(b,h,now=performance.now()){
 const fog=updateMapFog(b,h,now);
 if(fog.dirty||(fog.changes.size&&fog.renderedAt!==now)){
  fog.renderedAt=now;
  for(const [pixel,{from,start}] of fog.changes){
   const t=revealProgress(now-start);
   fog.image.data[pixel*4+3]=from+(fog.target[pixel]-from)*t;
   if(t===1)fog.changes.delete(pixel);
  }
  fog.canvas.getContext('2d').putImageData(fog.image,0,0);
  fog.dirty=false;
 }
 return fog.canvas;
}
function softenMap(c,b,h,now){
 c.save();c.imageSmoothingEnabled=true;
 c.drawImage(explorationFog(b,h,now),b.x,0,b.w,h);
 c.restore();
}
function drawClubPlan(c,b,view,now=performance.now()){
 const floor=world.level(b.x),club=world.neighborhood.club;
 const known=new Set((state.exploredRooms||[]).map(i=>world.rooms[i]));
 for(const r of club.interiors[floor-1]){
  if(!known.has(r))continue;
  box(c,r.x,r.y,r.w,r.h,'#253e49');
  // Remember the floor plan, but only draw furniture currently in sight.
  if(view)for(let y=r.y;y<r.y+r.h;y++)for(let x=r.x;x<r.x+r.w;x++){
   if(world.solid(x,y,state.stage)&&!view.hidden(x+.5,y+.5))box(c,x,y,1,1,'#07121a');
  }
 }
 softenMap(c,b,b.h,now);
 for(const d of club.doors){
  if(world.level(d.x)!==floor)continue;
  const x=d.x+d.w/2,y=d.y+d.h/2,dx=d.w===1?1:0,dy=1-dx;
  const before=world.roofAt(x-dx,y-dy),after=world.roofAt(x+dx,y+dy);
  if(!known.has(before)&&!known.has(after))continue;
  // A powered automatic door can still be shut.
  if(club.powerDoors.includes(d)&&world.solid(x,y,state.stage))continue;
  // A new doorway appears with its room. Existing thresholds stay visible.
  const first=Math.min(roomDiscoveredAt.get(before)??Infinity,roomDiscoveredAt.get(after)??Infinity);
  c.globalAlpha=revealProgress(now-first);
  box(c,d.x,d.y,d.w,d.h,known.has(before)&&known.has(after)?'#253e49':'#799797');
  c.globalAlpha=1;
 }
 for(const o of world.links){
  if(world.level(o.x)!==floor||o.breaker||o.jump||!world.activeLink(o,state.stage))continue;
  if(mappedRoom(o.x,o.y))box(c,o.x-.6,o.y-.6,1.2,1.2,'#89fddf');
 }
}
function drawPlan(c,b,h,view,now){
 // Conceal the randomized eastern spur and the original northern site until sighted.
 const concealed=world.courts&&!b.x&&!state.clubSeen;
 const outside=world.courts&&!b.x;
 if(outside){
  // Both maps clip all outdoor art to the same squad history. Markers
  // for teammates and confirmed discoveries are drawn outside this clip.
  box(c,0,0,116,h,'#07121a');
  c.save();
  const spans=state.streetRuns||[];
  c.beginPath();
  for(let i=0;i<spans.length;i+=3)c.rect(spans[i],spans[i+1],spans[i+2],1);
  c.clip();
  box(c,0,0,116,h,'#2c453a');
  for(let y=0;y<h;y+=8)box(c,0,y,116,4,'#adbc7110');
 }
 c.beginPath();c.rect(b.x,0,concealed?85:b.w,h);c.clip();
 if(outside){
  box(c,0,0,85,h,'#07121a');
  if(!concealed){
   const {dx,dy,countyX}=world.neighborhood;
   box(c,85,dy+1,dx,22,'#07121a');
   box(c,countyX,dy+6,20,17,'#07121a');
  }
 }else box(c,0,0,world.W,world.H,'#07121a');
 if(world.courts&&b.x)return drawClubPlan(c,b,view,now);
 for(let y=0;y<h;y++){
  let first=-1;
  for(let x=b.x;x<=b.x+b.w;x++){
   if(!world.solid(x,y,state.stage)){if(first<0)first=x;}
   else if(first>=0){box(c,first,y,x-first,1.1,'#253e49');first=-1;}
  }
 }
 if(world.courts){
  if(!b.x){
   for(const r of world.neighborhood.roads)if(!concealed||r.x!==83)streetEnds(c,r,true,concealed);
   streetCorners(c,true,concealed);
   for(const [x,y] of world.neighborhood.water)box(c,x,y,1.1,1.1,'#236886');
   for(const l of world.neighborhood.lots)box(c,l.x+1,l.y+1,l.w-2,l.h-2,'#91755c');
   for(const e of world.neighborhood.entries)box(c,e.x,e.y,e.w,e.h,'#91ffe1');
   box(c,57,29,7,7,'#b58f60');
   if(concealed)box(c,75,1,10,12,"#253e49");
   else for(const section of world.neighborhood.clubFootprint)box(c,...section,'#91755c');
   const {dy,dx,outbound}=world.neighborhood,wall='#a4977b';
   for(const y of [0,h-1])box(c,0,y,85,1,wall);
   box(c,0,0,1,h,wall);
   box(c,45,0,2,27,wall);box(c,45,31,2,h-31,wall);
   box(c,84,0,1,concealed?h:dy+(dx?10:6),wall);
   if(!concealed){
    box(c,85+dx,dy+5,20,1,wall);
    box(c,84,dy+23,1,h-dy-23,wall);
    box(c,84,dy+23,outbound.x-84,1,wall);
    box(c,outbound.x,dy+6,1,8,wall);box(c,outbound.x,dy+18,1,6,wall);
   }
  }
  const entry=world.links[0];
  if(!concealed&&world.activeLink(entry,state.stage))box(c,entry.x-.6,entry.y-.6,1.2,1.2,'#89fddf');
  for(const [x,y,w,h] of [...world.neighborhood.barriers,...world.neighborhood.closure,...world.neighborhood.fallen])box(c,x,y,w,h,'#ff873a');
  if(state.stage<2)box(c,45,27,2,4,'#db684a');
  c.restore();
  softenMap(c,b,h,now);
 }
}
function drawMini(viewer,now=performance.now()){
 const view=roofView(viewer,state.stage);
 const c=mctx,b=world.levels[world.level(camera.x)];c.save();
 box(c,0,0,map.width,map.height,'#07121a');
 const h=b.h||world.H,width=world.courts&&!b.x?116:b.w,sx=Math.min(map.width/width,map.height/h*1.2);
 c.translate((map.width-width*sx)/2,0);c.scale(sx,map.height/h);c.translate(-b.x,0);
 c.beginPath();c.rect(b.x,0,width,h);c.clip();
 c.save();drawPlan(c,b,h,view,now);c.restore();
 if(world.courts){
  for(const item of world.pickups){
   if(!state.loot.includes(item.id)||!mappedRoom(item.x,item.y)||view.entityHidden(item.x,item.y))continue;
   const tool=item.type==='nailgun';
   if(tool||item.type==='ammo')box(c,item.x-.52,item.y-.52,1.04,1.04,tool?'#f99afa':'#a8d7ff');
  }
 }
 if(!world.courts)for(const q of route)box(c,q.x-.32,q.y-.32,.65,.65,'#ffc061');
 // Explicit squad discoveries keep their pins even when spotted through a door.
 const knownGoal=goal.jump?state.balconySeen:goal.breaker?state.breakerSeen:
  goal===world.links[0]?state.clubSeen:!!state.battery||mappedRoom(goal.x,goal.y);
 if(!world.courts||(knownGoal&&(state.stage!==0||state.battery)&&(goal!==world.links[0]||state.clubSeen)))oval(c,goal.x,goal.y,1.35,1.35,'#ffb24f');
 for(const z of state.z)if(z[7]!==-1&&mappedRoom(z[1],z[2])&&!view.entityHidden(z[1],z[2])&&Math.hypot(z[1]-camera.x,z[2]-camera.y)<7)oval(c,z[1],z[2],.56,.56,'#ff5240');
 for(const p of state.players)oval(c,p[2],p[3],1,1,p[0]===myId?'#f6ffff':'#60f0d1');
 c.restore();
}

let lastMini=0,lastViewer=null,lastFloor=null,passageFade=null;
const passageDip=130,passageDuration=420;
function trackPassage(viewer,now){
 // Floor zero is the street. Only a missing viewer or inactive session has no floor.
 const floor=viewer&&world.courts&&state.phase==='playing'&&!viewer.data[5]?world.level(viewer.x):null;
 if(floor==null||viewer!==lastViewer||floor!==lastFloor||(passageFade&&now-passageFade.start>=passageDuration))passageFade=null;
 if(floor!=null&&lastFloor!=null&&floor!==lastFloor&&viewer===lastViewer){
  const link=world.links.find(o=>!o.jump&&o.tx!=null&&world.level(o.x)===lastFloor&&world.level(o.tx)===floor);
  if(link){
   // Capture only on a floor change, before arena paints the new landing.
   const image=document.createElement('canvas');
   image.width=view.width;image.height=view.height;
   image.getContext('2d').drawImage(view,0,0);
   passageFade={image,start:now,up:lastFloor===1||lastFloor===3,
    motion:link.stairs&&!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches};
  }
 }
 lastViewer=viewer;lastFloor=floor;
}
function passageProgress(now){
 const t=Math.max(0,Math.min(1,(now-passageFade.start-passageDip)/(passageDuration-passageDip)));
 return t*t*(3-2*t);
}
function paintPassageFade(now){
 if(!passageFade)return;
 const t=Math.max(0,Math.min(1,(now-passageFade.start)/passageDip));
 const progress=passageProgress(now);
 ctx.save();
 ctx.globalAlpha=.86*(1-progress);
 box(ctx,0,0,cw,ch,'#060a10');
 if(t<1){
  ctx.globalAlpha=1-t*t*(3-2*t);
  ctx.drawImage(passageFade.image,0,0,cw,ch);
 }
 ctx.restore();
}

function draw(now){requestAnimationFrame(draw);if(departureAt!==null){departure(now);return;}if(!active||!state)return;
 if(!fpsStart||now-frameAt>1000){fpsStart=now;frames=0;}
 if(now-fpsStart>=1000){$('fpslabel').textContent=Math.round(frames*1000/(now-fpsStart))+' FPS';frames=0;fpsStart=now;}
 frames++;const dt=Math.min(.08,(now-frameAt)/1000);frameAt=now;const local=playerVisual.get(myId);
 const alpha=Math.min(1,Math.max(0,(now-receivedAt)/67));
 for(const v of [...playerVisual.values(),...zVisual.values()]){
 const lastX=v.x,lastY=v.y;
 if(v===local&&!state.stairs&&!state.landing&&state.phase==='playing'&&!v.data[5]&&!v.data[18]&&ws?.readyState===1&&now-receivedAt<300){
  const input=movement(),speed=input.sprint&&!state.winded&&state.stamina>0?4.55:2.7;
  const correction=1-Math.exp(-dt*12);
  if(v.data[14]>0)world.move(v,state.vx*dt,state.vy*dt,.27,state.stage);
  else world.move(v,input.x*speed*dt,input.y*speed*dt,.27,state.stage);
  v.x+=v.errX*correction;v.y+=v.errY*correction;
  v.errX*=1-correction;v.errY*=1-correction;
 }else{
  v.x=v.fromX+(v.tx-v.fromX)*alpha;v.y=v.fromY+(v.ty-v.fromY)*alpha;
 }
 const travel=Math.hypot(v.x-lastX,v.y-lastY);
 if(travel>.12*dt){v.travelAngle=Math.atan2(v.y-lastY,v.x-lastX);v.lastMove=now;}
 v.moving=now-v.lastMove<76;
 const before=v.gait||0;
 v.gait=before+travel*(v.data[15]?5.15:v.data.length>9?6:8);
 if(v.data.length>9&&world.level(v.x)===world.level(camera.x)&&!v.data[14]&&Math.floor(before/6)!==Math.floor(v.gait/6)&&!v.data[5]){
  const dx=v.x-camera.x,dy=v.y-camera.y;
  audio.effect('step',world.roomAt(v.x,v.y)>=0?'wood':'dirt',Math.hypot(dx,dy),(dx-dy)/7);
 }
 }let p=local?.data[5]===2?[...playerVisual.values()].find(v=>v.data[8]&&!v.data[5])||local:local;if(p){if(world.level(camera.x)!==world.level(p.x)){camera.x=p.x;camera.y=p.y;lastMini=0;}camera.x+=(p.x-camera.x)*(1-Math.exp(-dt*14));camera.y+=(p.y-camera.y)*(1-Math.exp(-dt*14));}
 trackPassage(p,now);
 audio.ambience?.(now,camera,zVisual);
 arena(ctx,cw,ch,camera,scale,state,playerVisual,zVisual,now,false,p);
 paintPassageFade(now);
 if(state.stairs){
  const {progress,to,up}=state.stairs;
  const t=Math.min(1,progress+(now-receivedAt)/1000/world.stairSeconds);
  ctx.save();
  ctx.globalAlpha=Math.min(1,t*3,(1-t)*3);
  box(ctx,0,0,cw,ch,'#070c10');
  const y=ch*.48+(up?-1:1)*(t-.5)*36;
  label(ctx,(up?'ASCENDING':'DESCENDING')+'  /  '+to.toUpperCase(),cw/2,y,18,'#ffeab7');
  for(let i=0;i<12;i++)box(ctx,cw/2-89+i*15,y+16,12,4,i<12*t?'#ffc653':'#4b453b');
  ctx.restore();
 }
 if(now>noticeUntil)$('notice').classList.remove('visible');
 if(now-lastMini>(world.courts&&now<revealUntil?30:120)){drawMini(p,now);if(mapOpen)drawAtlas(now);lastMini=now;}
}
window.addEventListener('resize',()=>{if(active)resize();});
requestAnimationFrame(draw);
