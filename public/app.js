'use strict';
const $=id=>document.getElementById(id), world=WORLD, audio=DuskAudio;
const lobby=$('lobby'),game=$('game'),view=$('view'),ctx=view.getContext('2d'),map=$('minimap'),mctx=map.getContext('2d');
let ws=null,roomCode='',name='',token='',myId=0,state=null,latestLobby=null,lastEvent=0,active=false,noticeUntil=0,pressed=new Set(),mouse={x:0,y:0,fire:false},aim=0,playerVisual=new Map(),zVisual=new Map(),fx=[],camera={x:24,y:19},scale=1,cw=1000,ch=650,frameAt=performance.now(),joined=false,retry=null,intentional=false;
const match=location.hash.match(/(?:^#|&)code=([a-f0-9]{16})/i);if(match)$('code').value=match[1].toUpperCase();
try{$('name').value=localStorage.getItem('dusk-name')||'';}catch{}
function status(t){$('entry-status').textContent=t;$('lobby-status').textContent=t;}
function send(type,extra={}){if(ws&&ws.readyState===1)ws.send(JSON.stringify({type,...extra}));}
function startConnect(){if(ws&&ws.readyState<2)return;const protocol=location.protocol==='https:'?'wss:':'ws:';ws=new WebSocket(protocol+'//'+location.host+'/socket');status('Connecting to the private room.');$('connection').textContent='CONNECTING';ws.onopen=()=>send('join',{name,code:roomCode,token});ws.onmessage=e=>{let m;try{m=JSON.parse(e.data);}catch{return;}handle(m);};ws.onerror=()=>status('Could not connect. Check that the host is still running.');ws.onclose=()=>{audio.setConnected(false);$('connection').textContent='DISCONNECTED';mouse.fire=false;pressed.clear();if(!intentional&&joined){if(active)notify('Connection lost - reconnecting to the same session.');retry=setTimeout(startConnect,2500);}else if(!intentional)status('Disconnected. Enter the room again.');};}
$('join-form').addEventListener('submit',e=>{e.preventDefault();roomCode=$('code').value.trim().toUpperCase();name=$('name').value.trim();if(!/^[A-F0-9]{16}$/.test(roomCode)){status('Enter the full 16-character room code.');return;}if(!name){status('Enter a player name.');return;}audio.init();try{localStorage.setItem('dusk-name',name);token=sessionStorage.getItem('dusk-token-'+roomCode)||'';}catch{}intentional=false;startConnect();});
// The server owns the clock. Reconnecting clients jump to the current panel.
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
function showComic(m){
 const roof=m.scene==='roof',pages=roof?ending:opening;
 if(panel<0){
  if(roof){
   active=false;pressed.clear();mouse.fire=false;
   audio.setPeriod('roof');
  }
  $('comic').dataset.scene=roof?'roof':'opening';
  $('comic').setAttribute('aria-label',roof?'Rooftop ending':'Lobby breach');
  $('skip-now').textContent=roof?'Skip ending >>':'Skip intro >>';
 }
 lobby.hidden=true;game.hidden=true;$('comic').hidden=false;
 $('skip-now').hidden=m.host!==m.you;
 const meter=$('comic-progress');meter.max=roof?world.endingDuration:world.introDuration;meter.value=m.time;
 const i=pages.reduce((last,page,k)=>m.time>=page.at?k:last,0);
 const page=pages[i],age=m.time-page.at;
 if(i!==panel){
  panel=i;bubble=-1;
  const frame=$('comic-frame');
  frame.dataset.page=String(i);
  frame.style.animationDelay='-'+age+'s';
  $('comic-caption').textContent=page.caption;
  $('comic-sound').textContent=page.sound||'';
  $('comic-count').textContent=(roof?'ROOFTOP':'MERCY GENERAL')+'  /  0'+(i+1);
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
function handle(m){
 if(m.type==='cutscene'){showComic(m);return;}
 if(panel>=0&&['state','ended','lobby'].includes(m.type)){
  $('comic').hidden=true;panel=-1;bubble=-1;
  if(m.type==='lobby')lobby.hidden=false;
 }
 if(m.type==='welcome'){audio.setConnected(true);joined=true;token=m.token;myId=m.you;try{sessionStorage.setItem('dusk-token-'+roomCode,token);}catch{}$('connection').textContent='CONNECTED';status('Connected.');return;}
 if(m.type==='error'){if(active)notify(m.message);else status(m.message);if(!joined){intentional=true;ws?.close();}return;}
 if(m.type==='left'){intentional=true;joined=false;ws?.close();returnLobby(false);status('');return;}
 if(m.type==='lobby'){latestLobby=m;myId=m.you;returnLobby(true);renderLobby(m);return;}
 if(m.type==='state'||m.type==='ended'){if(!active){active=true;lobby.hidden=true;game.hidden=false;audio.init();resize();let me=m.players.find(p=>p[0]===myId);if(me){camera.x=me[2];camera.y=me[3];}playerVisual.clear();zVisual.clear();lastEvent=0;fx=[];requestAnimationFrame(()=>view.focus());}state=m;myId=m.you;updateVisual(m);updateHud(m);if(m.type!=='ended')processEvents(m);if(m.type==='ended'){$('end-screen').hidden=false;$('end-title').textContent=m.result.startsWith('Roof reached')?'The city has fallen.':'Squad lost.';$('end-text').textContent=m.result+' / '+m.kills+' zombies eliminated.';$('back').disabled=m.host!==myId;mouse.fire=false;}return;}
}
function returnLobby(inRoom){
 $('intro').hidden=inRoom;$('profiles').hidden=!inRoom;
 $('room').hidden=!inRoom;
 if(active){active=false;game.hidden=true;lobby.hidden=false;state=null;pressed.clear();mouse.fire=false;$('end-screen').hidden=true;audio.setPeriod('day');}}
let castKey='';
function showProfile(i){
 const k=world.cast[i];
 $('profile-art').dataset.role=String(i);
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
  pose.className='portrait';pose.dataset.role=String(i);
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
$('help').onclick=()=>{$('controls').hidden=false;clearInput();};$('close-help').onclick=()=>{$('controls').hidden=true;view.focus();};
function processEvents(m){
 const now=performance.now();
 for(const e of m.events){
  if(e.id<=lastEvent)continue;
  lastEvent=e.id;
  if(m.elapsed-e.time>1.2)continue;
  const dx=e.x-camera.x,dy=e.y-camera.y,d=world.level(e.x)===world.level(camera.x)?Math.hypot(dx,dy):Infinity;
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
   if(e.type==='shot')person.lastShot=e;
   if(e.type==='reload')person.reloadLength=Math.max(.1,person.data[11]);
  }
  if(d>=14||e.type==='notice')continue;
  const ownHit=e.type==='bite'&&e.actor===myId;
  audio.effect(e.type,e.gun??e.role??e.kind,ownHit?0:d,ownHit?0:dx/9);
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
  if(p[5]!==2&&world.level(camera.x)!==world.level(p[2])){camera.x=p[2];camera.y=p[3];lastMini=0;}
  const dt=Math.min(.2,Math.max(0,(receivedAt-(m.inputAt||receivedAt))/1000));
  const lead=m.stairs?0:Math.max(0,dt-(m.inputAge||0)/30);
  v.errX=p[2]+(m.vx||0)*lead-v.x;v.errY=p[3]+(m.vy||0)*lead-v.y;
 }}for(let id of playerVisual.keys())if(!alive.has(id))playerVisual.delete(id);alive.clear();for(const z of m.z){alive.add(z[0]);let v=zVisual.get(z[0]);if(!v){v={x:z[1],y:z[2],data:z};zVisual.set(z[0],v);}target(v,z[1],z[2]);v.data=z;}for(let id of zVisual.keys())if(!alive.has(id))zVisual.delete(id);}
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
function clearInput(){pressed.clear();mouse.fire=false;sendInput();}
window.addEventListener('keydown',e=>{
 if(!active||!$('controls').hidden||e.ctrlKey||e.altKey||e.metaKey)return;
 const code=codeFor(e);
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
 if(actions[code]||/^Digit[123]$/.test(code))e.preventDefault();
 if(e.repeat)return;
 if(code==='Space'||code==='KeyQ')sendInput();
 if(actions[code])send(actions[code]);
 const weapon={Digit1:'pistol',Digit2:'shotgun',Digit3:'rifle'}[code];
 if(weapon)send('weapon',{weapon});
});
window.addEventListener('keyup',e=>{if(pressed.delete(codeFor(e)))sendInput();});
window.addEventListener('blur',clearInput);
view.addEventListener('mousemove',e=>{const r=view.getBoundingClientRect();mouse.x=e.clientX-r.left;mouse.y=e.clientY-r.top;});view.addEventListener('mousedown',e=>{audio.init();view.focus();if(e.button===0){mouse.fire=true;sendInput();}else if(e.button===2)send('melee');});window.addEventListener('mouseup',e=>{if(e.button===0&&mouse.fire){mouse.fire=false;sendInput();}});view.addEventListener('contextmenu',e=>e.preventDefault());
setInterval(sendInput,50);
let roster='',floors=[],route=[],goal,stationaryKey='',tips='',fpsStart=0,frames=0;
function updateHud(m){
 const me=m.players.find(p=>p[0]===myId);if(!me)return;
 const text=(id,v)=>{if($(id).textContent!==String(v))$(id).textContent=v;};
 const tracked=me[5]===2?m.players.find(a=>a[8]&&!a[5])||me:me;
 const zone=world.rooms[world.roomAt(tracked[2],tracked[3])]?.name||'TRANSFER HALL';
 const p={x:tracked[2],y:tracked[3]};
 goal=world.objective(p,m.stage);const key=m.stage+'-'+world.cell(p.x,p.y);
 if(key!==stationaryKey){stationaryKey=key;route=world.route(p,goal,m.stage);}
 text('location2',zone);text('phase-name',world.levels[world.level(p.x)].name+' / DAY 1');
 text('timer',String(Math.floor(m.elapsed/60)).padStart(2,'0')+':'+String(m.elapsed%60).padStart(2,'0'));
 text('step','OBJECTIVE  0'+(m.stage+1)+' / 05');text('objective',goal.title);
 text('range',m.stage===3&&!goal.tx?'ROOF LOCK  /  '+m.hold+' s':goal.location.toUpperCase()+'   /   '+route.length+' m');
 text('hp',me[5]===2?'KIA':me[5]===1?m.bleed+'s':me[4]);$('hpbar').style.width=me[4]+'%';
 $('hpbar').style.background=me[4]<35?'#ff6251':'#5adeb8';
 text('stamina',m.stamina);text('stamina-label',m.winded?'WINDED':m.sprinting?'SPRINT':'STAMINA');$('stamina-bar').style.width=m.stamina+'%';
 text('weapon-name',({pistol:'01 / SIDEARM',shotgun:'02 / SHOTGUN',rifle:'03 / CARBINE'})[m.weapon]);
 text('mag',m.guns[m.weapon]);text('reserve',m.reserve);text('reload-indicator',m.reloading?'RELOADING':'R / RELOAD');
 text('meds',m.meds);text('shove',m.shove?m.shove+' s':'READY');text('kills',m.kills+(m.kills===1?' kill':' kills'));
 text('dodge','SPACE / ROLL  '+(m.rollCD>0?m.rollCD.toFixed(1)+'s':m.stamina<world.roll.cost||m.winded?'TIRED':'READY'));
 const k=JSON.stringify(m.players.map(a=>[a[0],a[1],a[4],a[5],a[8],world.level(a[2])]));
 if(k!==roster){
  roster=k;$('squad').replaceChildren(...m.players.map(a=>{
   const d=document.createElement('div');d.className='squadmate';
   const b=document.createElement('b'),s=document.createElement('small');
   b.textContent=world.cast[a[12]].name.split(' ')[0]+' / '+a[1]+' / '+world.levels[world.level(a[2])].name;s.textContent=!a[8]?'OFF':a[5]===1?'DOWN':a[5]===2?'KIA':a[4]+' HP';
   d.append(b,s);return d;
  }));
 }
 const hero=world.cast[me[12]];
 text('identity',hero.name+' / '+hero.job);
 text('skill','Q  '+hero.skill+'  '+(me[13]?me[13]+'s':'READY'));
 audio.setPeriod(m.type==='ended'?'day':m.stage);
 const near=o=>Math.hypot(o.x-p.x,o.y-p.y)<1.8&&!world.crossesWall(o.x,o.y,p.x,p.y,m.stage);
 let hint='';
 if(me[5])hint=me[5]===1?'DOWNED   /   CALL FOR REVIVE':'KIA   /   SPECTATING';
 else if(m.players.some(a=>a[5]===1&&near({x:a[2],y:a[3]})))hint='E   /   REVIVE';
 else if(world.passage(p,m.stage))hint='E   /   '+world.passage(p,m.stage).action.toUpperCase();
 else if(goal.action&&near(goal))hint='E   /   '+goal.action.toUpperCase();
 else{
  const item=world.nearestPickup(p,world.pickups.filter(o=>m.loot.includes(o.id)),m.stage);
  if(item)hint='E   /   TAKE '+({med:'FIRST AID',ammo:'AMMO',rifle:'CARBINE',shotgun:'SHOTGUN'})[item.type];
 }
 if(m.stage===2&&world.level(p.x)===3&&m.players.some(a=>a[8]&&a[5]!==2&&world.level(a[2])!==3)){
  text('objective','Regroup on 4F');
  if(near(goal))hint='WAITING FOR SQUAD BELOW';
 }
 if(m.stairs)hint='';
 text('prompt',hint);$('prompt').style.display=hint?'block':'none';
}
const jackets=['#d75636','#edb53c','#55b7ac','#849fbb','#b27caa'];
const TAU=Math.PI*2,Y=.81;
function resize(){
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
 const bounds=world.levels[n],S=n?32:44; // One cache per floor.
 const canvas=document.createElement('canvas');canvas.width=bounds.w*S;canvas.height=world.H*S;
 const c=canvas.getContext('2d');c.scale(S,S);c.translate(-bounds.x,0);box(c,0,0,world.W,world.H,'#060c11');
 let seed=423;const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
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
function fallen(c,e,ms){
 const heavy=e.kind===2,kind=e.sprite??(heavy?7:e.kind===1?6:[5,8,9,10][e.enemy%4]);
 const t=Math.min(1,ms/(heavy?820:e.kind===1?520:680)),scale=heavy?1.32:1;
 c.save();c.translate(e.x,e.y);c.scale(scale,scale/Y);
 c.globalAlpha=Math.min(1,(5800-ms)/1050);
 oval(c,0,.35,.52+.3*t,.25,'#05080777');
 if(t>.38){
  const r=Math.min(.68,(ms-180)*.00065);
  oval(c,-.28*Math.cos(e.a),.32-.21*Math.sin(e.a),r,r*.7,'#500d10be');
 }
 const body=Figures(kind,e.a,0,e.seated?'slump':'fall','',Math.round(t*12));
 c.drawImage(body,-1.5,-1.5,3,3);c.restore();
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
function actor(c,v,z,now,me=false){
 const a=v.data,id=a[0],rot=z?a[4]:me&&!a[5]?aim:a[6],big=z&&a[3]===2;
 const kind=z?(a[8]??(big?7:a[3]===1?6:[5,8,9,10][id%4])):a[12]??(id-1)%5;
 const frame=v.moving&&!(!z&&(a[14]||a[5]))?Math.floor(v.gait||0)%12:-1;
 const [action,progress]=pose(v,z,now,kind);
 const running=!!(!z&&a[15]&&v.moving);
 const facing=action==='fire'&&now-v.shot<115?v.lastShot.a:action==='roll'?a[16]:action==='special'?v.castAngle+(kind===2?TAU*progress:0):rot;
 const heading=!z&&v.moving?Math.round(((v.travelAngle??facing)-facing)*4/Math.PI):0;
 c.save();c.translate(v.x,v.y);c.scale(1,1/Y);
 if(big)c.scale(1.32,1.32);
 oval(c,.13,.44,.52,.27,'#03060b9a');
 if(me){c.strokeStyle='#ffd28b';c.lineWidth=.035;c.beginPath();c.ellipse(0,.35,.59,.37,0,0,TAU);c.stroke();}

 if(!z&&a[5]){
  const spread=action==='collapse'?progress:1;
  oval(c,0,.41,.63*spread,.37*spread,'#640e19ab');
  if(a[5]===2)c.globalAlpha=.66;
  else glow(c,0,.36,1.12,'#e22b283b');
 }
 const sprite=Figures(kind,facing,frame,action,z?'':action==='fire'?v.lastShot.gun:a[10],Math.round(progress*12),running,heading);
 if(running){
  const trail=v.travelAngle??rot;
  for(let j=1;j<=3;j++){
   const d=((v.gait/6+j/3)%1);
   oval(c,-Math.cos(trail)*d,.42-Math.sin(trail)*d*Y,.045+d*.09,.038+d*.06,'rgba(198,183,151,'+(.24*(1-d))+')');
  }
 }
 c.save();c.transform(1,-.05,-.58,.56,.23,.26);c.globalAlpha=.35;
 c.drawImage(sprite.shade,-1.5,-1.5,3,3);c.restore();
 c.drawImage(sprite,-1.5,-1.5,3,3);
 if(action==='special'&&kind===3&&sprite.muzzle){
  const age=now-v.special-world.cast[3].impact;
  if(age>=0)flash(c,sprite.muzzle,{gun:'shotgun',id},age);
 }
 if(action==='fire'&&sprite.muzzle){
  flash(c,sprite.muzzle,v.lastShot,now-v.shot);
  if(!v.lastShot.start)v.lastShot.start={x:v.x+sprite.muzzle.x,y:v.y+sprite.muzzle.y/Y};
 }
 if(!z&&!a[5]&&now>=v.heal&&now-v.heal<healDuration)healingPulse(c,(now-v.heal)/healDuration);
 if(action==='hurt')glow(c,0,0,.84,'#ff362e99');
 c.restore();
 if(!z&&!me&&a[1]){c.save();c.translate(v.x,v.y-1.37);c.scale(.025,.025);label(c,a[1]+(a[5]===1?'  + '+Math.ceil(a[17])+'s':a[5]===2?' KIA':''),0,0,12,a[5]?'#ff6c52':'#b3ffff');c.restore();}
}
function beam(c,v,rot,stage,power){
 c.save();c.beginPath();c.moveTo(v.x,v.y);
 for(let i=-36;i<=36;i++){
  const a=rot+i*.013,d=world.ray(v.x,v.y,a,12,stage);
  c.lineTo(v.x+Math.cos(a)*d,v.y+Math.sin(a)*d);
 }
 c.closePath();c.clip();c.globalCompositeOperation='screen';
 glow(c,v.x,v.y,12,power?'#ffe9b99e':'#fff2ce60');c.restore();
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
  label(c,'MERCY',10,-20,14,'#fff3d9');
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
  label(c,seal?'OPEN':'ROOF',0,-35,17,seal?'#fff7df':'#211912');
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
function arena(c,width,height,cam,zoom,m,people,enemies,now,preview=false){
 const n=world.level(cam.x),bounds=world.levels[n];
 if(!floors[n])buildFloor(n);
 c.save();box(c,0,0,width,height,'#03090d');
 c.translate(width/2,height/2);c.scale(zoom,zoom*Y);c.translate(-cam.x,-cam.y);
 const stage=m.stage,me= people.get(myId)||people.values().next().value;
 c.beginPath();c.rect(bounds.x,0,bounds.w,world.H);c.clip();
 c.drawImage(floors[n],bounds.x,0,bounds.w,world.H);
 box(c,0,0,world.W,world.H,stage<2?'#07101a44':'#020a131d');
 for(const [x,y,w,h,limit,sign] of world.doors){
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
 for(const stair of world.links)if(world.level(stair.x)===n&&stage<stair.min){
  box(c,stair.x-1.45,stair.y-1.45,2.9,2.9,'#080808ba');
  c.save();c.translate(stair.x,stair.y);c.scale(.025,.025);
  label(c,'LOCKED',0,5,17,'#ff9168');c.restore();
 }
 const nearby=v=>world.level(v.x)===n&&Math.abs(v.x-cam.x)<width/zoom*.5+2&&Math.abs(v.y-cam.y)<height/zoom/Y*.5+2;
 for(const v of people.values())if(nearby(v)&&!v.data[5]){
  glow(c,v.x,v.y,4,'#dac39648');beam(c,v,v===me?aim:v.data[6],stage,v===me);
 }
 if(stage===3)glow(c,world.goals[2].x,world.goals[2].y,9,'#ff332d'+(Math.floor(70+45*Math.sin(now/180))).toString(16).padStart(2,'0'));
 for(const item of world.pickups)if(nearby(item)&&m.loot.includes(item.id)){
  const {x,y,type}=item;
  glow(c,x,y,1.37,type==='med'?'#5fd99578':'#ffbf5388');
  c.save();c.translate(x,y);c.scale(1,1/Y);
  c.drawImage(pickupArt(type),-1.13,-.77,2.26,1.54);
  const lift=.065*Math.sin(now/250+x);
  line(c,-.096,-.76+lift,0,-.68+lift,'#ffe5a7',.045);
  line(c,.096,-.76+lift,0,-.68+lift,'#ffe5a7',.045);c.restore();
 }
 if(!preview){
  const g=goal||world.goals[stage];
  if(nearby(g)){
   c.save();c.translate(g.x,g.y);c.scale(1,1/Y);
   glow(c,0,0,1.78,'#ffb84282');
   const type=g.tx?null:['badge','seal','shutter','shutter','seal'][stage];
   if(type)c.drawImage(pickupArt(type),-1.13,-.77,2.26,1.54);
   const lift=.06*Math.sin(now/275);
   c.strokeStyle='#ffcb75';c.lineWidth=.044;c.beginPath();c.ellipse(0,0,.97+lift,.79+lift,0,0,TAU);c.stroke();
   const text=g.tx?g.title.toUpperCase():['ACCESS CARD','FIRE RELEASE','ROOF OVERRIDE',m.hold+' s','TO ROOF'][stage];
   c.translate(0,stage===1?1.06:-1.09);c.scale(.022,.022);
   const w=text.length*8+22;
   box(c,-w/2,-13,w,26,'#18150ff0');box(c,-w/2,-13,w,2,'#e5b35d');
   label(c,text,0,5,14,'#ffda92');c.restore();
  }
  for(let j=1;j<Math.min(route.length,10);j++){
   const q=route[j];oval(c,q.x,q.y,.075,.075,j===Math.floor(now/100)%10?'#fff9d8':'#ffc15fa8');
  }
 }
 if(!preview)for(const e of fx){
  const ms=now-e.created;
  if(e.type==='kill'&&ms>=0&&ms<5800&&nearby(e)&&!world.crossesWall(cam.x,cam.y,e.x,e.y,stage))fallen(c,e,ms);
 }
 const visible=[];for(const v of enemies.values())if(nearby(v)&&(preview||[...people.values()].some(p=>!p.data[5]&&!world.crossesWall(p.x,p.y,v.x,v.y,stage))))visible.push(v);
 for(const v of people.values())if(nearby(v))visible.push(v);
 visible.sort((a,b)=>a.y-b.y);for(const v of visible)actor(c,v,v.data.length<=9,now,v===me);
 if(!preview){
  fx=fx.filter(e=>now-e.created<(e.type==='kill'?5800:e.type==='special'?world.cast[e.role].motion:650));
  for(const e of fx){
   const t=Math.max(0,now-e.created)/650;if(t>=1)continue;c.save();c.translate(e.x,e.y);c.globalAlpha=1-t;
   if(e.type==='shot'){
    const dx=Math.cos(e.a),dy=Math.sin(e.a);
    if(t<.19&&e.start){
     c.globalAlpha=1-t/.19;
     if(e.range>1.15)line(c,e.start.x-e.x,e.start.y-e.y,dx*e.range,dy*e.range,'#ffdca0',.032);
     glow(c,dx*e.range,dy*e.range,.46,'#ffe5a9c9');
    }
    // Ejected brass arcs away to the right, then settles on the tile.
    const x=-dy*(.28+t*.84)-dx*t*.38,y=dx*(.28+t*.84)-dy*t*.38;
    oval(c,x,y,.06,.04,'#11090299');
    c.translate(x,y-.34*(1-t)-.46*Math.sin(t*Math.PI));c.rotate(e.id+t*17);
    box(c,-.07,-.027,.14,.054,e.gun==='shotgun'?'#c64123':'#edb94e');
    box(c,-.07,-.027,.034,.054,'#fff2be');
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
 shade.addColorStop(0,'#000a1200');shade.addColorStop(1,'#00040cd9');box(c,0,0,width,height,shade);
 if(!preview){
  c.save();c.translate(width/2,height/2);c.scale(zoom,zoom*Y);c.translate(-cam.x,-cam.y);
  const occupied=[];
  if(me)speech(c,me,now,m.loot,occupied);
  for(const v of people.values())if(v!==me&&nearby(v))speech(c,v,now,m.loot,occupied);
  c.restore();
  for(const i of [-1,1]){
   line(c,mouse.x+5*i,mouse.y,mouse.x+13*i,mouse.y,'#eafcff',1.6);
   line(c,mouse.x,mouse.y+5*i,mouse.x,mouse.y+13*i,'#eafcff',1.6);
  }
 }
}
function drawMini(){
 const c=mctx,b=world.levels[world.level(camera.x)];c.save();
 box(c,0,0,map.width,map.height,'#07121a');
 const sx=Math.min(map.width/b.w,map.height/world.H*1.2);
 c.translate((map.width-b.w*sx)/2,0);c.scale(sx,map.height/world.H);c.translate(-b.x,0);
 c.beginPath();c.rect(b.x,0,b.w,world.H);c.clip();
 box(c,0,0,world.W,world.H,'#07121a');
 for(let y=0;y<world.H;y++){
  let first=-1;
  for(let x=b.x;x<=b.x+b.w;x++){
   if(!world.solid(x,y,state.stage)){if(first<0)first=x;}
   else if(first>=0){box(c,first,y,x-first,1.1,'#253e49');first=-1;}
  }
 }
 for(const q of route)box(c,q.x-.32,q.y-.32,.65,.65,'#ffc061');
 oval(c,goal.x,goal.y,1.35,1.35,'#ffb24f');
 for(const z of state.z)if(z[7]!==-1&&Math.hypot(z[1]-camera.x,z[2]-camera.y)<7)oval(c,z[1],z[2],.56,.56,'#ff5240');
 for(const p of state.players)oval(c,p[2],p[3],1,1,p[0]===myId?'#f6ffff':'#60f0d1');
 c.restore();
}

let lastMini=0;
function draw(now){requestAnimationFrame(draw);if(!active||!state)return;
 if(!fpsStart||now-frameAt>1000){fpsStart=now;frames=0;}
 if(now-fpsStart>=1000){$('fpslabel').textContent=Math.round(frames*1000/(now-fpsStart))+' FPS';frames=0;fpsStart=now;}
 frames++;const dt=Math.min(.08,(now-frameAt)/1000);frameAt=now;const local=playerVisual.get(myId);
 const alpha=Math.min(1,Math.max(0,(now-receivedAt)/67));
 for(const v of [...playerVisual.values(),...zVisual.values()]){
 const lastX=v.x,lastY=v.y;
 if(v===local&&!state.stairs&&state.phase==='playing'&&!v.data[5]&&ws?.readyState===1&&now-receivedAt<300){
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
 audio.ambience?.(now,camera,zVisual);
 arena(ctx,cw,ch,camera,scale,state,playerVisual,zVisual,now);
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
 if(now-lastMini>120){drawMini();lastMini=now;}
}
window.addEventListener('resize',()=>{if(active)resize();});
requestAnimationFrame(draw);
