'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),assert=require('node:assert/strict'),world=require('../public/world'),{Game,TICK}=require('../game');
let drawCalls=0;let ctx=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)})}, {get(o,k){if(k in o)return o[k];if(String(k).includes('Gradient'))return()=>({addColorStop(){}});return()=>{drawCalls++;};},set(o,k,v){o[k]=v;return true;}});
class Node {constructor(tag='div'){this.tag=tag;this.children=[];this.dataset={};this.style={};this.classList={add(){},remove(){}};this.hidden=false;this.textContent='';this.value='';this.width=270;this.height=170;}
 append(...n){this.children.push(...n);}replaceChildren(...n){this.children=n;}setAttribute(k,v){this[k]=v;}addEventListener(){}focus(){}getBoundingClientRect(){return{width:980,height:760,left:0,top:0};}getContext(){return ctx;}
 set innerHTML(s){this._html=s;if(s.includes('<b>'))this.children=[new Node('span'),new Node('b'),new Node('i')];}get innerHTML(){return this._html||'';}
 querySelector(q){return this.querySelectorAll(q)[0]||new Node(q);}
 querySelectorAll(q){let a=[];let rec=n=>{for(let c of n.children){if(c.tag===q||q==='[data-supply]'&&c.dataset.supply)a.push(c);rec(c);}};rec(this);return a;}
}
const items=new Map(),get=id=>{if(!items.has(id))items.set(id,new Node('div'));return items.get(id);};
let supplies=['ammo','med','food'].map(k=>{let n=new Node('button');n.dataset.supply=k;return n;});
const doc={getElementById:get,createElement:t=>new Node(t),createElementNS:(ns,t)=>new Node(t),querySelectorAll(q){return q==='[data-supply]'?supplies:[];},querySelector(q){let m=q.match(/\[data-(upgrade|cost)="([^"]+)"\]/);if(m){let found;let rec=n=>{if(n.dataset[m[1]]===m[2])found=n;for(let c of n.children)rec(c);};rec(get('upgrades'));return found;}return null;}};
let now=1000;const env={document:doc,WORLD:world,navigator:{clipboard:{writeText:async()=>{}}},location:{origin:'http://localhost:3000',protocol:'http:',host:'localhost:3000',hash:'#code=ABCDEF0123456789'},localStorage:{getItem(){return ''},setItem(){}},sessionStorage:{getItem(){return ''},setItem(){},removeItem(){}},performance:{now:()=>++now},requestAnimationFrame(){},setInterval(){},setTimeout(){},clearTimeout(){},devicePixelRatio:1,console,Math,Map,Set,Date};env.window=env;const listeners={};env.addEventListener=(key,fn)=>listeners[key]=fn;
const saved=new Map();
env.localStorage={getItem:k=>saved.get(k)||null,setItem:(k,v)=>saved.set(k,v)};
const c=vm.createContext(env);
const audioSource=fs.readFileSync(path.join(__dirname,'../public/audio.js'),'utf8');
vm.runInContext(audioSource,c);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/figures.js'),'utf8'),c);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/app.js'),'utf8'),c);assert.equal(get('code').value,'ABCDEF0123456789');env.returnLobby(false);assert(!get('intro').hidden);assert(get('profiles').hidden);let g=new Game(),p=g.join('Test','').p;env.__message=g.lobbyView(p);vm.runInContext('handle(__message)',c);assert(get('intro').hidden);assert(!get('profiles').hidden);assert.equal(get('slots').children.length,5);g.start();
for(const [time,speaker] of [[1,'Mara'],[3,'Cal'],[5,''],[6,'June'],[8,'Theo'],[10,''],[14,'Leon'],[16,'Mara']]){
 env.handle({type:'cutscene',time,host:1,you:2});
 assert.equal(get('comic').hidden,false);assert(get('skip-now').hidden);
 if(speaker)assert.equal(get('comic-speaker').textContent,speaker);
 else assert(get('comic-dialogue').hidden);
}
env.handle({type:'cutscene',time:17,host:2,you:2});assert(!get('skip-now').hidden);
env.__message=g.frame(p);vm.runInContext('handle(__message); draw(1500);',c);assert(get('comic').hidden);assert.equal(get('objective').textContent,world.goals[0].title);assert.equal(get('hp').textContent,100);assert(drawCalls>2000);
{
 const before=p.meds;
 assert.throws(()=>g.lobbyAction(p,{type:'heal'}),/No first aid/);
 assert.equal(p.meds,before);
 p.hp=70;p.meds=1;
 g.lobbyAction(p,{type:'heal'});
 assert.equal(p.meds,0);
 assert.equal(p.hp,100);
 env.__message=g.frame(p);
 vm.runInContext('handle(__message)',c);
 const healed=vm.runInContext('playerVisual.get(__message.players[0][0])',c);
 assert.ok(Number.isFinite(healed.heal));
 for(const ms of [0,475,900]){
  assert.equal(env.pose(healed,false,healed.heal+ms,p.role)[0],'heal');
  env.actor(ctx,healed,false,healed.heal+ms,true);
 }
 assert.equal(env.pose(healed,false,healed.heal+950,p.role)[0],'');
 p.meds=before;
}
g.stage=3;g.hold=22;Object.assign(p,world.goals[3]);env.__message=g.frame(p);vm.runInContext('handle(__message);draw(1600)',c);
assert.equal(get('objective').textContent,world.goals[3].title);
console.log('PASS: hospital, objective, rendering and HUD.');
const music=get('music-level'),effects=get('sfx-level');
assert.equal(get('music-value').textContent,'74%');
music.value='22';music.oninput();
assert.equal(get('music-value').textContent,'22%');
assert.equal(get('sfx-value').textContent,'84%');
get('music').onclick();
assert.equal(get('music').textContent,'MUSIC OFF');
effects.value='0';effects.oninput();
vm.runInContext(audioSource,c);
vm.runInContext(fs.readFileSync(path.join(__dirname,'../public/figures.js'),'utf8'),c);
assert.equal(env.DuskAudio.settings('music').level,22);
assert.equal(env.DuskAudio.settings('music').on,false);
assert.equal(env.DuskAudio.settings('sfx').level,0);
get('music').onclick();
assert.equal(get('music').textContent,'MUSIC ON');
assert.equal(get('music-value').textContent,'22%');
console.log('PASS: independent volume sliders, mute, restore, persistence.');

get('controls').hidden=true;
const sent=[];
env.clientSocket={readyState:1,send:data=>sent.push(JSON.parse(data))};
vm.runInContext('ws=clientSocket',c);
const key=(code,letter)=>({code,key:letter,target:get('view'),preventDefault(){}});
for(const [letter,arrow,x,y] of [['w','Up',0,-1],['a','Left',-1,0],['s','Down',0,1],['d','Right',1,0]]){
 for(const event of [key('Key'+letter.toUpperCase(),letter),key('',letter.toUpperCase()),key('Arrow'+arrow)]){
  const n=sent.length;listeners.keydown(event);
  assert.equal(sent.length,n+1);
  assert.equal(Math.sign(sent[n].x),x);assert.equal(Math.sign(sent[n].y),y);
  listeners.keyup(event);
  assert.equal(sent.at(-1).x,0);assert.equal(sent.at(-1).y,0);
 }
}
listeners.keydown(key('ShiftLeft','Shift'));
listeners.keydown(key('KeyW','W'));listeners.keydown(key('KeyD','D'));
assert.equal(sent.at(-1).sprint,true);
assert(Math.abs(Math.hypot(sent.at(-1).x,sent.at(-1).y)-1)<1e-6);
listeners.blur();assert.equal(sent.at(-1).sprint,false);assert.equal(sent.at(-1).y,0);
console.log('PASS: WASD, arrows, immediate release, diagonal sprint and focus loss.');

// Exercise the real sprite rasterizer and event timeline with a mock canvas.
const bake=env.Figures;
for(const sprite of [11,12,13,14]){
 for(const action of ['rise','','strike','slump','fall']){
  for(const frame of [0,6,12])assert(bake(sprite,Math.PI/4,3,action,'',frame).shade);
 }
 const z={x:26,y:31,data:[sprite,26,31,0,0,46,false,null,sprite],moving:true,gait:2};
 env.actor(ctx,z,true,now);
 env.fallen(ctx,{enemy:sprite,kind:0,a:1,x:26,y:31,sprite},310);
}
console.log('PASS: patient, doctor, nurse and janitor poses.');
for(let role=0;role<5;role++){
 const data=g.frame(p).players[0];data[12]=role;data[15]=true;
 const v={x:7,y:8,data,special:500,castAngle:.5,moving:true,gait:4,travelAngle:1};
 const cast={role,a:.5,x:7,y:8,tx:12,ty:8};
 for(const ms of [0,110,285,413]){
  assert.equal(env.pose(v,false,500+ms,role)[0],'special');
  env.actor(ctx,v,false,500+ms);
  env.skillEffect(ctx,cast,ms,v,0);
 }
 assert.equal(env.pose(v,false,500+world.cast[role].motion,role)[0],'');
}
for(const gun of ['pistol','shotgun','rifle']){
 for(const angle of [0,Math.PI/2,Math.PI,-Math.PI/2]){
  const muzzle=bake(3,angle,0,'fire',gun,0).muzzle;
  assert(Object.values(muzzle).every(Number.isFinite));
  assert(Math.abs(muzzle.x)<1.5&&Math.abs(muzzle.y)<1.5);
  assert.notEqual(muzzle.y,bake(3,angle,0,'fire',gun,12).muzzle.y);
  env.flash(ctx,muzzle,{gun,id:1},22);
 }
}
assert.notEqual(bake(2,0,3,'','rifle',0,true),bake(2,0,3,'','rifle'));
console.log('PASS: all five Q motions, sprint poses and three weapon muzzle tracks.');

listeners.keydown(key('Space',' '));assert.equal(sent.at(-1).type,'roll');
for(const kind of [0,1,2])for(const ms of [20,300,980,5000])env.fallen(ctx,{enemy:1,kind,a:0,x:7,y:8},ms);
for(const type of ['ammo','med','rifle','shotgun','badge','generator','shutter','seal'])assert.equal(env.pickupArt(type),env.pickupArt(type));
env.speech(ctx,{x:7,y:8,data:[],speech:{text:world.dialogue[0][0],at:0}},450);
console.log('PASS: Space roll, corpse rendering, speech and cached equipment sprites.');

const speaker={x:world.pickups[0].x-1.5,y:world.pickups[0].y+2.4,data:[],speech:{text:world.dialogue[0][0],at:0}};
env.speech(ctx,speaker,450,[0]);
assert(speaker.speech.shift<0);

const glyphs=[];
ctx.fillText=ch=>glyphs.push([ch,ctx.globalAlpha]);
const talker={x:7,y:8,data:[],speech:{text:world.dialogue[0][3],at:0}};
env.speech(ctx,talker,210);
assert(glyphs.length>0&&glyphs.length<10&&glyphs.some(([,alpha])=>alpha>0&&alpha<1));
glyphs.length=0;env.speech(ctx,talker,2500);
assert.equal(glyphs.map(([ch])=>ch).join(''),world.dialogue[0][3].replaceAll(' ',''));
console.log('PASS: gradual lettering with per-character opacity.');

// Run the voice generator using an in-memory AudioBuffer without speakers.
const takes=[];
const voiceContext={
 createBuffer(ch,len,rate){
  const samples=new Float32Array(len);
  return {samples,rate,getChannelData(){return samples;}};
 },
 createGain(){return {gain:{},connect(){}};},
 createBufferSource(){return {playbackRate:{},connect(){},start(){takes.push(this.buffer);}};}
};
const voiceTest={voiceContext};voiceTest.window=voiceTest;
vm.runInNewContext(audioSource.replace('return{init,setConnected,effect,','ctx=voiceContext;return{pain,init,setConnected,effect,'),voiceTest);
for(let i=0;i<5;i++){
 const start=takes.length;
 for(const when of [0,.14,.6,1.2])voiceTest.DuskAudio.pain(i,{},when);
 assert.equal(takes.length,start+3);
 assert.notEqual(takes[start],takes[start+1]);
}
for(const {samples,rate} of takes){
 assert(samples.every(Number.isFinite));
 assert(samples.length/rate>.2&&samples.length/rate<.43);
 assert(Math.max(...samples.map(Math.abs))>.8);
 assert(Math.abs(samples.at(-1))<.005);
}
assert.equal(new Set(['shotgun','rifle','pistol'].map(gun=>bake(1,0,-1,'',gun).muzzle.x)).size,3);
console.log('PASS: five damage voices, repeat suppression, waveform checks and unique ready stances.');

// Never use an actual audio device for this test.
let speakerConnections=0,writes=0;
class MockAudio {
 constructor(){this.destination={};this.sampleRate=24000;this.state='suspended';}
 createDynamicsCompressor(){return {threshold:{},ratio:{},knee:{},attack:{},release:{},connect:()=>speakerConnections++};}
 createGain(){return {connect(){},gain:{setTargetAtTime(){}}};}
 createBuffer(...args){return voiceContext.createBuffer(...args);}
 createConvolver(){return {connect(){}};}
 createPeriodicWave(){}
 resume(){}
}
const mockEnv={AudioContext:MockAudio,setInterval(){},document:{hidden:true},localStorage:{setItem(){writes++;}}};
mockEnv.window=mockEnv;vm.runInNewContext(audioSource,mockEnv);
mockEnv.DuskAudio.init();mockEnv.DuskAudio.setConnected(true);assert.equal(speakerConnections,0);
mockEnv.document.hidden=false;mockEnv.DuskAudio.setConnected(true);assert.equal(speakerConnections,1);
mockEnv.DuskAudio.setVolume('music',80);assert.equal(writes,1);

// Trace the real scheduler in memory without connecting an output device.
{
 const notes=[],clock={state:'running',currentTime:0};
 const test={clock,record:(...args)=>notes.push(args)};
 test.window=test;
 vm.runInNewContext(audioSource.replace('return{init,setConnected,effect,',
  'ctx=clock;note=record;pan=()=>null;return{schedule,position:()=>[step,next],init,setConnected,effect,'),test);
 const a=test.DuskAudio;
 for(const [area,bpm,barsize] of [['courts',54,16],['club',72,12],['swarm',104,12],['courts',54,16]]){
  notes.length=0;
  a.setPeriod(0,area);
  a.schedule();
  const [step,next]=a.position();
  assert.equal(step,1);
  assert(Math.abs(next-clock.currentTime-.05-15/bpm)<1e-8);
  assert.equal(notes[0][2],440*2**(((area==='courts'?40:38)-69)/12));
  for(let i=1;i<barsize*32;i++){
   const cursor=a.position();
   a.setPeriod(i%5,area);
   assert.deepEqual(a.position(),cursor);
   clock.currentTime=cursor[1]-.06; // Keep only one step in the 190 ms scheduling window.
   a.schedule();
  }
  assert.equal(a.position()[0],barsize*32);
  if(area==='swarm')assert(notes.some(([, ,f,,,,end])=>f===105&&end===42));
  assert(notes.every(([,time,f,len,v,,end,attack])=>
   Number.isFinite(time)&&f>0&&end>0&&len>attack&&attack>0&&v>0&&v<.08));
 }
 a.setPeriod('day');
 assert.equal(a.position()[0],0);
}

for(const [role,hero] of world.cast.entries()){
 const lobby=g.lobbyView(p);lobby.players[0].role=role;
 env.chooseCast(lobby);
 assert.equal(get('profile-story').textContent,hero.bio);
 assert.equal(get('profile-art').dataset.role,String(role));
 assert.equal(get('profile-name').textContent,hero.name);
 assert.equal(get('cast').children[role]['aria-pressed'],'true');
}
console.log('PASS: portraits and bios follow all five survivor selections.');

const demo=new Game(),patient=demo.join('Medic').p;
demo.start();demo.stage=1;demo.zombies=[];
for(const link of world.links){
 Object.assign(patient,{x:link.x,y:link.y});
 env.__message=demo.frame(patient);
 vm.runInContext('handle(__message);draw(performance.now()+100)',c);
 assert.equal(get('objective').textContent,world.objective(patient,demo.stage).title);
}
demo.stage=2;
Object.assign(patient,{x:world.links[4].x,y:world.links[4].y,interact:0});
demo.interact(patient);
for(let i=0;i<36;i++){
 demo.step(TICK);env.__message=demo.frame(patient);
 vm.runInContext('handle(__message);draw(performance.now()+10)',c);
}
assert.equal(world.level(patient.x),3);
assert.equal(get('objective').textContent,world.goals[2].title);
demo.hurt(patient,200);
for(const role of [0,1,2,3,4]){
 patient.role=role;
 for(const [left,action] of [[40,'collapse'],[39.55,'collapse'],[39.1,'collapse'],[38,'wounded'],[0,'lifeless']]){
  patient.bleed=left;patient.down=left>0;patient.dead=!patient.down;
  env.__message=demo.frame(patient);
  vm.runInContext('handle(__message);draw(performance.now()+5)',c);
  assert.equal(vm.runInContext('pose(playerVisual.get(myId),false,performance.now(),'+role+')[0]',c),action);
 }
}
console.log('PASS: service floor rendering, guidance, collapse, breathing and death for each role.');

for(const progress of [-1,0,.25,.5,.75,1,null]){
 const zombie={x:7,y:8,data:[51,7,8,0,0,46,false,progress]};
 const [action,t]=env.pose(zombie,true,now,5);
 assert.equal(action,progress===null?'':'rise');
 assert.equal(t,Math.max(0,progress));
 env.actor(ctx,zombie,true,now);
}
for(const ms of [0,240,520,1100])env.fallen(ctx,{enemy:51,kind:0,a:0,x:7,y:8,seated:true},ms);
console.log('PASS: dormant, rising, fully active and seated death poses.');

for(const [time,index] of [[1,0],[6,1],[12,2],[16,3],[19,3]]){
 env.handle({type:'cutscene',scene:'roof',time,host:1,you:1});
 assert.equal(get('comic').dataset.scene,'roof');
 assert.equal(get('comic-frame').dataset.page,String(index));
 assert.equal(get('fragments').children.length,0);
}
assert(get('comic-dialogue').hidden);
g.phase='ended';g.result='Roof reached. No sign of rescue.';
env.handle(g.frame(p));
assert(get('comic').hidden);assert.equal(get('end-title').textContent,'The city has fallen.');
// Change missions in one room and verify the other room stays on Mercy General.
{
 const room=new Game(),team=Array.from({length:5},(_,i)=>room.join('Neighbor '+i,'').p);
 const [host,guest]=team;
 const choose={type:'mission',courts:true};
 assert.throws(()=>room.lobbyAction(guest,choose),/host/);
 room.lobbyAction(guest,{type:'ready'});
 env.handle(room.lobbyView(host));
 const picker=get('mission');
 assert.equal(picker.disabled,false);
 assert.equal(picker.value,'mercy');
 picker.value='courts';picker.onchange();
 assert.deepEqual(sent.at(-1),choose);
 room.lobbyAction(host,sent.at(-1));
 assert.equal(guest.ready,false);
 assert.equal(world.courts,false);
 assert.equal(new Set(team.map(p=>p.role)).size,5);
 const receive=m=>{env.__message=m;vm.runInContext('handle(__message)',c);};
 receive(room.lobbyView(host));
 assert.equal(get('mission').value,'courts');
 assert(get('hospital-brief').hidden&&!get('courts-brief').hidden);
 receive(room.lobbyView(guest));
 assert(picker.disabled);
 assert.equal(get('cast').children.length,5);
 for(const person of team){
  receive(room.lobbyView(person));
  assert.equal(get('profile-job').textContent,room.world.cast[person.role].job);
  if(person!==host)room.lobbyAction(person,{type:'ready'});
 }
 room.lobbyAction(host,{type:'start'});
 for(const time of [1,6,11,14]){
  room.sceneTime=time;receive(room.frame(host));
 }
 room.lobbyAction(host,{type:'skipScene'});
 receive(room.frame(host));
 vm.runInContext('draw(performance.now())',c);

 assert.equal(get('objective').textContent,'Find a working car battery');
 // Unchanged snapshots omit the street spans. Retain both players' explored areas.
 const nextFrame=room.frame(host);
 delete nextFrame.streetRuns;
 receive(nextFrame);
 const mapped=vm.runInContext('mappedRoom',c);
 for(const p of team)assert(mapped(p.x,p.y));
 assert(!mapped(48.5,28.5));
 // Stagger two discoveries without restarting the first, including a map reopen.
 {
  const frame=room.frame(host),spans=frame.streetRuns.slice();
  const street=vm.runInContext('world.levels[0]',c);
  const fog=vm.runInContext('mapFog',c).get(street);
  const render=vm.runInContext('explorationFog',c);
  const pixel=28*street.w+55;
  const opacity=ms=>{
   render(street,room.world.H,ms);
   return fog.image.data[4*pixel+3];
  };
  for(let y=23;y<=33;y++)spans.push(50,y,11);
  receive({...frame,streetRuns:spans});
  const start=fog.changes.get(pixel).start;
  assert.equal(opacity(start),255);
  now=start+125;
  receive({...frame,streetRuns:[...spans,60,40,4]});
  assert.equal(fog.changes.get(pixel).start,start);
  assert(Math.abs(opacity(start+250)-128)<=1);
  assert.equal(opacity(start+500),0);
  now=start+600;
  listeners.keydown(key('KeyM','m'));listeners.keydown(key('KeyM','m'));
  assert.equal(opacity(now),0);
  receive(frame);
 }
 listeners.keydown(key('KeyM','m'));
 assert.equal(get('squad-atlas').hidden,false);
 listeners.keydown(key('Digit2','2'));
 assert.equal(vm.runInContext('mapTarget',c),room.frame(host).players[1][0]);
 listeners.keydown(key('Escape','Escape'));
 assert.equal(get('squad-atlas').hidden,true);
 listeners.keydown(key('KeyM','m'));listeners.keydown(key('KeyM','m'));
 assert.equal(get('squad-atlas').hidden,true);
 // The same cone drives roof cutouts, actors and minimap visibility.
 const lot={},opacity=vm.runInContext('roofOpacity',c);
 assert.equal(opacity(lot,false,0),1);
 assert.equal(opacity(lot,true,160),.5);
 assert.equal(opacity(lot,false,240),.84375);
 assert.equal(opacity(lot,true,560),0);
 assert.equal(opacity(lot,false,880),1);
 const view=vm.runInContext('roofView',c);
 // Check default daylight and the saved night profile independently.
 const day=vm.runInContext('world',c);
 assert.deepEqual(day.pickups,room.world.pickups);
 assert.deepEqual(day.links,room.world.links);
 const fade=vm.runInContext('entitySight',c);
 assert(!day.sightAt(135).daylight&&day.sightAt(19).daylight);
 day.setClubPower(true);
 assert(day.sightCone.daylight);
 assert.equal(day.sightCone.near,16);
 {
  const eye={x:19.5,y:20.5,data:[-1,0,0,0,0,0,Math.PI/2]};
  const check=(x,y)=>{
   const sight=view(eye,2),alpha=fade(sight,1000)({x,y});
   assert.equal(!sight.entityHidden(x,y),alpha>0);
   return alpha;
  };
  assert.equal(check(19.5,6.5),1); // Fourteen tiles behind the player.
  assert.equal(check(19.5,3.5),0);
  eye.data[6]=-Math.PI/2;
  assert.equal(check(19.5,6.5),1);
  eye.x=14.5;eye.y=7;
  assert.equal(check(18.5,7),0); // Vehicle.
  eye.x=7;eye.y=12;
  assert(check(7,7)>0); // Doorway.
  eye.x=5;
  assert.equal(check(5,7),0); // House wall.
  eye.x=126.5;eye.y=4.5;
  assert.equal(check(144.5,4.5),1); // Far side of the occupied gym.
  eye.y=8.5;
  assert.equal(check(134.5,8.5),0); // Tall treadmill.
  eye.x=131.5;eye.y=31.5;
  assert.equal(check(138.5,34.5),1); // Low foyer desk.
 }
 vm.runInContext("world=WORLD.createWorld(true,'night');world.setRoadblocks(0)",c);
 const watcher={x:7,y:12,data:[-1,0,0,0,0,0,-Math.PI/2]};
 assert(!view(watcher,0).hidden(7,8));
 assert(view(watcher,0).hidden(11.5,6.5));
 watcher.data[6]=0;
 assert(!view(watcher,0).hidden(7,8)); // Four tiles is now within peripheral sight.
 assert(view(watcher,0).hidden(7,6));
 watcher.x=5;watcher.data[6]=-Math.PI/2;
 assert(view(watcher,0).hidden(5,8)); // Solid wall next to the door.
 watcher.y=9;
 assert(!view(watcher,0).hidden(7,8));
 // A rapid turn fades previously seen objects. Reversing keeps the current
 // opacity, and solid cover immediately masks the remaining image.
 for(const [x,y] of [[7,12],[135,29]]){
  const eye={x,y,data:[-1,0,0,0,0,0,0]},enemy={x,y:y-5};
  const sample=ms=>fade(view(eye,2),ms)(enemy);
  assert.equal(sample(0),0);
  eye.data[6]=-Math.PI/2;
  assert.equal(sample(80),.5);
  assert.equal(sample(160),1);
  eye.data[6]=0;
  assert.equal(sample(240),.5);
  eye.data[6]=-Math.PI/2;
  assert.equal(sample(280),.75);
  eye.x=enemy.x=x-3;
  assert.equal(sample(300),0);
  eye.x=enemy.x=x;
  eye.data[6]=-Math.PI/2+.48;
  const partial=sample(500);
  assert(partial>0&&partial<1);
  eye.data[6]=0;
  assert.equal(sample(670),0);
 }
 const clubWorld=vm.runInContext('world',c);
 const cone=clubWorld.sightCone;
 assert(Math.abs(cone.near**2-2*3.5**2)<1e-9);
 assert.equal(cone.range,12);
 const street={x:19.5,y:13};
 for(const sign of [-1,1]){
  const facing=degrees=>-Math.PI/2+sign*degrees*Math.PI/180;
  assert(clubWorld.inPlayerSight(street,facing(31),19.5,7,2));
  assert(!clubWorld.inPlayerSight(street,facing(33),19.5,7,2));
 }
 // Both the minimap and world sprites use peripheral sight, then the
 // longer beam. A door admits nearby sight even when facing away.
 {
  const eye={x:19.5,y:13,data:[-1,0,0,0,0,0,0]};
  const check=(x,y)=>{
   const sight=view(eye,2),alpha=fade(sight,1000)({x,y});
   assert.equal(!sight.entityHidden(x,y),alpha>0);
   return alpha;
  };
  assert.equal(check(17.5,13),1);
  assert.equal(check(19.5,11),1);
  assert.equal(check(19.5,15),1);
  assert.equal(check(19.5,17),1);
  const edge=check(19.5,17.5);assert(edge>0&&edge<1);
  assert.equal(check(19.5,18.5),0);
  eye.data[6]=Math.PI/2;
  assert.equal(check(19.5,18.5),1);
  eye.x=5;eye.y=11.5;
  assert.equal(check(5,9),0); // House wall.
  eye.x=7;
  assert(check(7,9)>0); // Open doorway.
  eye.x=14.5;eye.y=7;
  assert.equal(check(17.5,7),0); // Parked vehicle.
 }
 // Beyond the immediate surroundings the flashlight still controls visibility.
 {
  const eye={x:19.5,y:13,data:[-1,0,0,0,0,0,0]},target={x:19.5,y:7};
  const sight=()=>view(eye,2),sample=ms=>fade(sight(),ms)(target);
  assert(sight().entityHidden(target.x,target.y));
  assert(!sight().hidden(target.x,target.y)); // Navigation and teammates.
  assert.equal(sample(0),0);
  eye.data[6]=-Math.PI/2;
  assert(!sight().entityHidden(target.x,target.y));
  assert.equal(sample(80),.5);
  assert.equal(sample(160),1);
  eye.data[6]=Math.PI/2;
  assert.equal(sample(240),.5);
  assert.equal(sample(320),0);
  eye.data[6]=-Math.PI/2;
  target.y=12.5;assert.equal(sample(520),1);
  target.y=13;assert.equal(sample(720),1);
  eye.x=14.5;eye.y=7;eye.data[6]=0;target.x=18.5;target.y=7;
  assert.equal(sample(740),0); // Sedan blocks sight immediately.
  eye.x=3.5;eye.y=11.5;eye.data[6]=Math.PI;target.x=5.5;target.y=11.5;
  const partial=sample(950); // Mailbox is low, but the wall clips one edge.
  assert(partial>0&&partial<1);
  eye.y=target.y=11.85;
  assert.equal(sample(1150),1);
  for(const [x,y,w,h] of clubWorld.neighborhood.barriers){
   const dx=w===1?1:0,dy=h===1?1:0;
   eye.x=x+Math.ceil(w/2)-.5-dx;eye.y=y+Math.ceil(h/2)-.5-dy;eye.data[6]=Math.atan2(-dy,-dx);
   target.x=eye.x+2*dx;target.y=eye.y+2*dy;
   assert(!sight().entityHidden(target.x,target.y));
  }
 }
 // Test both directions of every club threshold on all three floors.
 for(const door of clubWorld.neighborhood.club.doors){
  const x=door.x+door.w/2,y=door.y+door.h/2;
  const dx=door.w===1?1:0,dy=1-dx;
  for(const dir of [-1,1]){
   const a=Math.atan2(dir*dy,dir*dx);
   const target={x:x+dir*dx,y:y+dir*dy};
   const eye={x:x-dir*dx,y:y-dir*dy,data:[-1,0,0,0,0,0,a]};
   assert(!view(eye,2).hidden(target.x,target.y));
   eye.data[6]=a+Math.PI;
   assert(!view(eye,2).hidden(target.x,target.y));
   assert(view(eye,2).hidden(x+dir*dx*4.5,y+dir*dy*4.5));
   eye.x=x-dir*dx*.05;eye.y=y-dir*dy*.05;
   assert.notEqual(view(eye,2).open,clubWorld.roofAt(target.x,target.y));
   eye.x=x+dir*dx*.05;eye.y=y+dir*dy*.05;
   assert(!view(eye,2).hidden(target.x,target.y));
  }
 }
 day.setClubPower(false);
 env.dayWorld=day;vm.runInContext('world=dayWorld',c);delete env.dayWorld;
 const carrier=team.find(p=>p.role===4);
 Object.assign(carrier,{x:host.x,y:host.y});
 receive(room.frame(host));
 assert.match(get('prompt').textContent,/PACK.*48 AMMO/);
 room.lobbyAction(host,{type:'interact'});
 receive(room.frame(host));assert.match(get('prompt').textContent,/PACK.*30s/);
 receive(room.frame(carrier));assert.match(get('identity').textContent,/PACK 30s/);
 const uniforms=new Set();
 assert(room.zombies.every(z=>!z.uniform));
 room.stage=2;
 const missionClub=room.world.neighborhood.club;
 const gameAudio=vm.runInContext('audio',c),effect=gameAudio.effect,landings=[],stairSounds=[],entries=[],breakerSounds=[];
 gameAudio.effect=(type,kind,d,pan)=>{
  if(type==='stairsUp'||type==='stairsDown')stairSounds.push(type);
  else if(type==='clubBreaker'||type==='repair')breakerSounds.push([type,d]);
  else if(type==='clubEntry')entries.push(d);
  else if(type==='balconyJump')landings.push(d);
  else effect(type,kind,d,pan);
 };
 for(const link of missionClub.forward){
  if(link===missionClub.forward[2]){
   assert.equal(get('objective').textContent,'Find an exit');
   Object.assign(host,{x:missionClub.inspect.x,y:missionClub.inspect.y});
   room.step(TICK);receive(room.frame(host));
   assert.equal(get('objective').textContent,'Find the main breaker in B1');
  }
  now+=600; // Advance beyond the previous simulated landing.
  Object.assign(host,{x:link.x,y:link.y,interact:0});
  receive(room.frame(host));
  // The test teleports across B1. Move the listener with the player.
  if(link.breaker)Object.assign(vm.runInContext('camera',c),{x:host.x,y:host.y});
  vm.runInContext('draw(performance.now())',c);
  assert.equal(get('objective').textContent,link===missionClub.forward[1]?'Find an exit':link.title);
  assert(get('prompt').textContent.includes(link.jump?'Jump!':link.action.toUpperCase()));
  room.lobbyAction(host,{type:'interact'});
  receive(room.frame(host));
  vm.runInContext('draw(performance.now()+100);drawMini()',c);
  assert.equal(vm.runInContext('world.level(camera.x)',c),room.world.level(link.breaker?link.x:link.tx));
  if(link.breaker){
   receive(room.frame(host)); // A repeated snapshot must not replay the switch.
   assert.deepEqual(breakerSounds,[['clubBreaker',0]]);
  }
  if(link===missionClub.up){
   const localWorld=vm.runInContext('world',c),[west,north,east,glass]=localWorld.neighborhood.club.powerDoors;
   const closed=d=>localWorld.solid(d.x+.5,d.y+.5,2);
   assert(closed(west)&&closed(north)&&closed(east)&&closed(glass));
   receive({...room.frame(host),doorSlides:[1,0,1,1]});
   assert(!closed(west)&&closed(north)&&!closed(east)&&!closed(glass));
   const slide=vm.runInContext('panelSlide',c);
   assert.equal(slide(west,west.changedAt+33.5,1),.5);
   now+=100;receive(room.frame(host));
   assert(closed(west)&&closed(north)&&closed(east)&&closed(glass));
   assert.equal(slide(west,west.changedAt+33.5,0),.5);
   assert.equal(get('range').textContent,'SEARCH THE 2F GUEST ROOMS');
   assert.equal(vm.runInContext('route.length',c),0);
   receive({...room.frame(host),balconySeen:true});
   assert.equal(get('objective').textContent,'Escape via Room '+missionClub.exitNumber);
   assert(vm.runInContext('route.length',c)>0);
   listeners.keydown(key('KeyM','m'));listeners.keydown(key('KeyM','m'));
  }
  if(link===missionClub.forward[2]){
   assert.equal(get('range').textContent,'SEARCH THE BASEMENT');
   assert.equal(vm.runInContext('route.length',c),0);
   receive({...room.frame(host),breakerSeen:true});
   assert.equal(get('objective').textContent,'Restore club power');
   assert(vm.runInContext('route.length',c)>0);
   listeners.keydown(key('KeyM','m'));listeners.keydown(key('KeyM','m'));
  }
  if(link===missionClub.forward[0]){
   // The shared map and minimap must only paint the foyer on arrival.
   const plan=vm.runInContext('drawClubPlan',c);
   const floor=room.world.levels[1],foyer=room.world.roofAt(host.x,host.y);
   for(const view of [null,{hidden:()=>false}]){
    const rooms=[],markers=[];
    let faded=false;
    plan({save(){},restore(){},drawImage(){faded=true;},fillRect(x,y,w,h){
     if(w===1.2&&h===1.2){assert(faded);markers.push([x,y]);}
     else if(w>1&&h>1)rooms.push([x,y,w,h]);
    }},floor,view);
    assert.deepEqual(rooms,[[foyer.x,foyer.y,foyer.w,foyer.h]]);
    assert.deepEqual(markers,[[host.x-.6,host.y-.6]]);
   }
   const stair=missionClub.forward[1];
   assert(!vm.runInContext('mappedRoom',c)(stair.x,stair.y));
   listeners.keydown(key('KeyM','m'));
   assert.equal(vm.runInContext('world.level(state.players.find(p=>p[0]===mapTarget)[2])',c),1);
   listeners.keydown(key('Digit2','2'));
   assert.equal(vm.runInContext('world.level(state.players.find(p=>p[0]===mapTarget)[2])',c),0);
   listeners.keydown(key('KeyM','m'));
  }
  if(link.jump){
   assert(vm.runInContext('Number.isFinite(playerVisual.get(myId).balconyJump)',c));
   receive(room.frame(host));
   assert.deepEqual(landings,[0]);
   room.event('balconyJump',host.x+3,host.y,'',{actor:guest.id});
   room.event('balconyJump',host.x+18,host.y,'',{actor:guest.id});
   receive(room.frame(host));
   assert.deepEqual(landings,[0,3]);
   assert.deepEqual(stairSounds,['stairsUp','stairsDown','stairsUp']);
   gameAudio.effect=effect;
  }
  if(!link.jump&&!link.breaker){
   if(link.stairs){
    assert.equal(vm.runInContext('passageFade.up',c),room.world.level(link.x)!==2);
    assert.equal(vm.runInContext('aim',c),Math.PI/2);
   }
   else assert.equal(vm.runInContext('passageFade.motion',c),false);
   vm.runInContext('draw(passageFade.start+255)',c);
   assert(vm.runInContext('passageProgress(passageFade.start+255)>0 && passageProgress(passageFade.start+255)<1',c));
   vm.runInContext('draw(passageFade.start+450)',c);
  }
  assert.equal(vm.runInContext('passageFade',c),null);
  if(link===missionClub.forward[0]){
   assert.equal(get('objective').textContent,'Find an exit');
   assert.deepEqual(entries,[0]);
   // Walk back outside and enter again through the same door.
   for(const floor of [0,1]){
    now+=600;host.interact=0;
    room.lobbyAction(host,{type:'interact'});
    receive(room.frame(host));
    vm.runInContext('draw(performance.now()+100)',c);
    assert.equal(vm.runInContext('world.level(camera.x)',c),floor);
    if(floor===0){
     assert.deepEqual(entries,[0]); // Returning outdoors is silent.
     room.event('clubEntry',link.tx,link.ty);
     receive(room.frame(host)); // Hear another player enter from outside.
    }
    receive(room.frame(host));
    assert.deepEqual(entries,floor===0?[0,0]:[0,0,0]);
    assert.equal(vm.runInContext('passageFade.motion',c),false);
    vm.runInContext('draw(passageFade.start+450)',c);
    assert.equal(vm.runInContext('passageFade',c),null);
   }
  }
  assert.equal(day.neighborhood.club.powered,room.world.neighborhood.club.powered);
  assert.equal(day.sightAt(host.x).daylight,!room.world.level(host.x)||room.world.neighborhood.club.powered);
 }
 assert.equal(get('objective').textContent,'Install the battery');
 const members=room.zombies.filter(z=>room.world.level(z.x));
 for(const z of members){
  uniforms.add(z.uniform);
  const model=env.enemyModel(z.type,z.id,z.uniform);
  assert.equal(model,{golfer:11,waiter:12,chef:13,maintenance:14,guest:15,businessman:16,businesswoman:17,tuxedo:18,ivoryTux:19,rubyGown:20,sapphireGown:21}[z.uniform]);
  z.knockdown=1;
  const status=room.frame(host).effects[z.id];
  assert.deepEqual(status,room.frame(guest).effects[z.id]);
  assert.equal(status.down,1);
  assert.equal(status.uniform,z.uniform);
 }
 assert.deepEqual(uniforms,new Set(['golfer','waiter','chef','maintenance','guest','businessman','businesswoman','tuxedo','ivoryTux','rubyGown','sapphireGown']));
 for(const uniform of uniforms){
  const z=members.find(enemy=>enemy.uniform===uniform);
  room.hit(host,z,z.hp);
  assert.equal(room.events.at(-1).uniform,uniform);
 }

 room.stage=3;
 receive(room.frame(guest));
 assert.equal(get('objective').textContent,'Enter Country Club');
 for(const player of team)player.boarded=true;
 room.checkVan();
 for(const elapsed of [0,2,5,7.5]){
  room.sceneTime=elapsed;receive(room.frame(host));
  vm.runInContext('draw(performance.now())',c);
  assert.equal(get('comic-frame').dataset.page,'departure');
  assert.equal(get('comic').hidden,false);
 }
 room.step(1);receive(room.frame(host));
 assert.equal(get('comic').hidden,true);
 assert.equal(get('end-title').textContent,'You survived.');
 room.lobbyAction(host,{type:'lobby'});
 receive(room.lobbyView(host));
 assert(!picker.disabled);
 picker.value='mercy';picker.onchange();
 assert.deepEqual(sent.at(-1),{type:'mission',courts:false});
 room.lobbyAction(host,sent.at(-1));
 receive(room.lobbyView(host));
 assert.equal(get('mission').value,'mercy');
 assert.equal(get('profile-job').textContent,world.cast[host.role].job);
 assert(!get('hospital-brief').hidden&&get('courts-brief').hidden);
 for(const p of team.slice(1))room.lobbyAction(p,{type:'ready'});
 room.lobbyAction(host,{type:'start'});
 receive(room.frame(host));
 assert.equal(get('comic').dataset.scene,'opening');
 room.lobbyAction(host,{type:'skipScene'});
 room.lobbyAction(host,choose);
 receive(room.frame(host));
 vm.runInContext('draw(performance.now())',c);
 assert.equal(get('objective').textContent,world.goals[0].title);
 assert(!room.world.courts);
 console.log('PASS: Host selector, guest lockout, briefing, roster and restart from Cedar Courts into Mercy General.');
}

{
 const tool='nailgun';
 env.pickupArt(tool);
 for(const step of [0,5,10])assert(env.Figures(2,0,-1,'fire',tool,step,false,0,true).muzzle);
 env.DuskAudio.effect('shot',tool,1,0);
}

for(let kind=5;kind<=21;kind++){
 for(const act of ['','strike','rise','fall','slump']){
  const pose=[kind,.72,3,act,'',7,false,0];
  const local=env.Figures(...pose,true);
  assert(local.shade);
  if(kind<=10)assert.notEqual(local,env.Figures(...pose,false));
  else assert.notEqual(local,env.Figures(...pose,true,true));
  assert.equal(local,env.Figures(...pose,true));
 }
}
console.log('PASS: seventeen Cedar Courts enemy models use distinct cached sprites in every pose.');
