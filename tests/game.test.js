'use strict';
const assert=require('node:assert/strict'),{Game,TICK}=require('../game'),W=require('../public/world'),{createRoomServer}=require('../server');
const {checkHTTPS,endpointURL}=require('../tunnel-ready');
const {EventEmitter}=require('node:events');
(async()=>{
 let game=new Game({dayLength:2,nightLength:2,maxDays:2});let ps=[];
 for(let i=0;i<5;i++)ps.push(game.join('Survivor '+i,'').p);
 assert.throws(()=>game.join('extra',''),/full/);
 assert.throws(()=>game.lobbyAction(ps[1],{type:'start'}),/host/);
 assert.throws(()=>game.lobbyAction(ps[0],{type:'start'}),/ready/);
 for(let p of ps.slice(1))game.lobbyAction(p,{type:'ready'});
 assert.throws(()=>game.lobbyAction(ps[1],{type:'cutscenes',skip:true}),/host/);
 game.lobbyAction(ps[0],{type:'start'});
 assert.equal(game.phase,'cutscene');
 game.lobbyAction(ps[1],{type:'input',x:1,fire:true});
 for(let i=0;i<539;i++)game.step(TICK);
 assert.equal(game.elapsed,0);assert.equal(game.zombies.length,0);
 assert.equal(game.frame(ps[2]).type,'cutscene');
 assert.equal(game.frame(ps[2]).time,game.frame(ps[0]).time);
 game.step(TICK);assert.equal(game.phase,'playing');assert.equal(game.stage,0);
 const fast=new Game(),host=fast.join('Tester').p;
 fast.lobbyAction(host,{type:'cutscenes',skip:true});
 for(let run=0;run<2;run++){
  assert.equal(fast.lobbyView(host).skipCutscenes,true);
  fast.lobbyAction(host,{type:'start'});assert.equal(fast.phase,'playing');
  fast.phase='ended';fast.lobbyAction(host,{type:'lobby'});
 }
 fast.lobbyAction(host,{type:'cutscenes',skip:false});
 fast.lobbyAction(host,{type:'start'});assert.equal(fast.phase,'cutscene');
 const token=[...fast.players.keys()][0];
 fast.step(6);fast.disconnect(token);
 const returning=fast.join('Tester',token).p;
 assert.equal(fast.frame(returning).time,6);assert.equal(fast.host,returning.id);
 fast.lobbyAction(returning,{type:'skipScene'});assert.equal(fast.phase,'playing');
 const p=ps[0],q=ps[1];
 game.hurt(q,110);game.interact(p);assert(!q.down);
 Object.assign(p,W.goals[4]);p.interact=0;game.interact(p);assert.equal(game.stage,0);
 game.stage=4;p.interact=0;game.interact(p);assert.equal(game.phase,'playing');
 for(const a of ps)Object.assign(a,{x:W.goals[4].x+1,y:W.goals[4].y});
 p.interact=0;game.interact(p);assert.equal(game.phase,'cutscene');
 assert.equal(game.frame(q).scene,'roof');
 assert.throws(()=>game.lobbyAction(q,{type:'skipScene'}),/host/);
 const token2=[...game.players.keys()][1];game.step(7);game.disconnect(token2);
 const back=game.join('Returning',token2).p;
 assert.equal(game.frame(back).scene,'roof');assert.equal(game.frame(back).time,7);
 game.lobbyAction(p,{type:'skipScene'});assert.equal(game.phase,'ended');
 game.lobbyAction(p,{type:'lobby'});assert.equal(game.phase,'lobby');
 console.log('PASS: party ready, revive, locked extraction and team seal.');
 for(const file of ['server.js','host-online.js']){
  const result=require('node:child_process').spawnSync(process.execPath,[require.resolve('../'+file)],{env:{...process.env,NEON_STATUS_FILE:'',NEON_INVITE_FILE:'',NGROK_AUTHTOKEN:'',NEON_NGROK_EXE:''},encoding:'utf8',timeout:3000,windowsHide:true});
  assert.equal(result.status,1);assert.match(result.stderr,/ngrok/);
 }
 assert.throws(()=>createRoomServer(),/ngrok/);let verified=false;
 const room=createRoomServer({port:0,tunnel:'ngrok',isVerified:()=>verified,code:'0123456789ABCDEF',probe:{path:'/__dusk-health-0123456789abcdef01234567',body:'dusk-ready:0123456789abcdef01234567'}}),info=await room.start();
 const url='http://127.0.0.1:'+info.port;let sockets=[];
 function client(name,code=info.code){return new Promise((resolve,reject)=>{const socket=new WebSocket(url.replace('http','ws')+'/socket');sockets.push(socket);let history=[];socket.onopen=()=>socket.send(JSON.stringify({type:'join',name,code}));socket.onerror=reject;socket.onmessage=e=>{let m=JSON.parse(e.data);history.push(m);if(m.type==='welcome'||m.type==='error')resolve({socket,history,answer:m});};});}
 async function until(client,predicate){for(let i=0;i<120;i++){let r=client.history.find(predicate);if(r)return r;await new Promise(r=>setTimeout(r,20));}throw Error('Expected message did not arrive');}
 try{
  assert.equal((await fetch(url)).status,503);
  assert.equal((await fetch(url+'/__dusk-health-0123456789abcdef01234567')).status,200);
  await assert.rejects(client('Before verification'));
  verified=true;
  for(const asset of ['/','/style.css','/ward.jpg','/roof.jpg','/mercy.jpg','/portraits.png','/cedar-portraits.png','/app.js','/world.js','/audio.js','/doorOpen.wav','/doorClose.wav','/balconyJump.wav','/stairsUp.wav','/stairsDown.wav','/clubEntry.wav','/clubBreaker.wav','/gateOpen.wav','/batteryInstall.wav'])assert.equal((await fetch(url+asset)).status,200);
  assert.equal((await fetch(url+'/__dusk-health-0123456789abcdef01234567')).status,200);
  assert.equal((await fetch(url+'/server.js')).status,404);
  const bad=await client('bad','NO');assert.equal(bad.answer.type,'error');bad.socket.close();
  const users=[];for(let i=0;i<5;i++)users.push(await client('Friend '+i));assert(users.every(c=>c.answer.type==='welcome'));
  const extra=await client('Overflow');assert.equal(extra.answer.type,'error');extra.socket.close();
  for(let c of users.slice(1))c.socket.send(JSON.stringify({type:'ready'}));await new Promise(r=>setTimeout(r,120));
  users[0].socket.send(JSON.stringify({type:'start'}));
  await until(users[4],m=>m.type==='cutscene');
  users[1].socket.send(JSON.stringify({type:'skipScene'}));
  await until(users[1],m=>m.type==='error'&&m.message.includes('host'));
  users[0].socket.send(JSON.stringify({type:'skipScene'}));await until(users[0],m=>m.type==='state');
  const m=await until(users[3],m=>m.type==='state');assert.equal(m.players.length,5);assert(m.loot.length>0);
  const id=users[0].answer.you,old=m.players.find(p=>p[0]===id)[2];users[0].socket.send(JSON.stringify({type:'input',x:1,y:0,a:0,fire:false,sprint:true}));
  await until(users[0],m=>m.type==='state'&&m.sprinting&&m.stamina<100);
  await until(users[4],m=>m.type==='state'&&m.players.find(p=>p[0]===id)[2]>old+.1);
  console.log('PASS: local browser protocol, assets, room-code rejection, five-player capacity and synchronized movement.');
 }finally{for(const s of sockets)try{s.close();}catch{}await room.close();}
 const route='/__dusk-health-0123456789abcdef01234567',domain='https://dusk-test.ngrok-free.app',probe='dusk-ready:0123456789abcdef01234567';
 assert.equal(endpointURL({endpoints:[{url:domain,upstream:{url:'http://127.0.0.1:1234'}}]},1234),domain);
 function fake(txt){return(_url,_opts,cb)=>{const req=new EventEmitter();req.destroy=()=>{};setImmediate(()=>{let res=new EventEmitter();res.statusCode=200;res.setEncoding=()=>{};res.destroy=()=>{};cb(res);res.emit('data',txt);res.emit('end');});return req;};}
 assert((await checkHTTPS(domain,route,probe,fake(probe))).ok);assert(!(await checkHTTPS(domain,route,probe,fake('wrong'))).ok);
 console.log('PASS: invitation requires live HTTPS response from the exact local session.');
})().catch(e=>{console.error(e);process.exitCode=1;});

