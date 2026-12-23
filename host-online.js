'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),http=require('http'),net=require('net'),{spawn}=require('child_process');
const {createRoomServer}=require('./server');
const {verifyPublic,endpointURL,URL_RE}=require('./tunnel-ready');
const nonce=crypto.randomBytes(12).toString('hex'),probePath='/__dusk-health-'+nonce,expected='dusk-ready:'+nonce;
let verified=false;
const room=createRoomServer({isVerified:()=>verified,port:0,tunnel:'ngrok',code:crypto.randomBytes(8).toString('hex').toUpperCase(),probe:{path:probePath,body:expected}});
const statusFile=process.env.NEON_STATUS_FILE||'',inviteFile=process.env.NEON_INVITE_FILE||'',logPath=path.join(__dirname,'latest-host.log');
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let child=null,stopping=false,lastState='',stopPromise=null;
function write(file,value){if(!file)return;try{fs.writeFileSync(file+'.tmp',value,'utf8');fs.renameSync(file+'.tmp',file);}catch{try{fs.writeFileSync(file,value,'utf8');}catch{}}}
function log(s){try{fs.appendFileSync(logPath,new Date().toISOString()+' '+s+'\n','utf8');}catch{}}
function status(state,message){const line=state+'\n'+message;if(line!==lastState){lastState=line;write(statusFile,line);log(state+': '+message);}}
async function stop(code=0,message='Hosting stopped.'){
 if(stopPromise)return stopPromise;stopping=true;verified=false;
 stopPromise=(async()=>{
  if(inviteFile)try{fs.unlinkSync(inviteFile);}catch{}
  if(child&&child.exitCode===null&&!child.signalCode)try{child.kill();}catch{}
  await room.close();status(code?'error':'stopped',message);
  process.exitCode=code;
  // In the GUI, the Windows Job Object also kills all descendants on exit.
  const timer=setTimeout(()=>process.exit(code),1300);timer.unref();
 })();return stopPromise;
}
for(const sig of ['SIGINT','SIGTERM','SIGHUP'])process.on(sig,()=>stop());
if(process.platform==='win32')process.on('SIGBREAK',()=>stop());
process.on('exit',()=>{if(child&&child.exitCode===null)try{child.kill();}catch{}});
async function freePort(){
 return new Promise((resolve,reject)=>{const s=net.createServer();s.on('error',reject);s.listen(0,'127.0.0.1',()=>{const port=s.address().port;s.close(()=>resolve(port));});});
}
function getLocal(port,route){
 return new Promise(resolve=>{
  let req;const t=setTimeout(()=>{req?.destroy();resolve(null);},650);
  function done(x){clearTimeout(t);resolve(x);}
  req=http.get({host:'127.0.0.1',port,path:route,agent:false},r=>{
   let b='';r.setEncoding('utf8');r.on('data',c=>{b+=c;if(b.length>100000){r.destroy();done(null);}});
   r.on('error',()=>done(null));r.on('end',()=>{try{done(r.statusCode===200?JSON.parse(b):null);}catch{done(null);}});
  });req.on('error',()=>done(null));
 });
}
function errorMessage(code){
 if(code==='ERR_NGROK_4018'||code==='ERR_NGROK_105'||code==='ERR_NGROK_107')return 'ngrok rejected authentication ('+code+'). Check your account and save your token in Setup.';
 if(code==='ERR_NGROK_108'||code==='ERR_NGROK_334')return 'Your ngrok account already has an active session or endpoint ('+code+'). Stop that session first.';
 return 'ngrok could not connect'+(code?' ('+code+')':'')+'. Check your account or network, then press Play.';
}
async function launch(){
 const exe=process.env.NEON_NGROK_EXE;
 if(!statusFile||!inviteFile||!exe||!fs.existsSync(exe)||!process.env.NGROK_AUTHTOKEN?.trim()){
  const help='ngrok is required. Open Duskline Holdout.exe > Setup > Install ngrok > Get My Auth Token. Paste only your authtoken, click Save Setup, then Play.';
  console.error(help);process.exitCode=1;if(statusFile)status('error',help);return;
 }
 try{fs.writeFileSync(logPath,'','utf8');}catch{}
 status('starting','Starting the private game server...');
 const info=await room.start();if(stopping)return;
 const apiPort=await freePort();if(stopping)return;
 const config=path.join(path.dirname(statusFile),'ngrok-session.yml');
 fs.writeFileSync(config,'version: 3\nagent:\n  web_addr: 127.0.0.1:'+apiPort+'\n  inspect_db_size: -1\n  remote_management: false\n  update_check: false\n  log: stdout\n  log_level: info\n  log_format: json\n');
 status('tunnel','Connecting to your ngrok account...');
 let closed=false,err='',loggedURL='',buffer='';
 const deadline=Date.now()+26000;
 child=spawn(exe,['http','http://127.0.0.1:'+info.port,'--config',config],{stdio:['ignore','pipe','pipe'],windowsHide:true,detached:false});
 // Do not write raw agent output: it can contain credentials or account data.
 function output(chunk){
  buffer=(buffer+chunk.toString()).slice(-16000);
  const code=buffer.match(/ERR_NGROK_\d+/);if(code)err=code[0];
  const m=buffer.match(/"url"\s*:\s*"(https:\/\/[a-z0-9.-]+)"/i);
  if(m&&URL_RE.test(m[1]))loggedURL=m[1];
 }
 child.stdout.on('data',output);child.stderr.on('data',output);
 child.on('error',()=>{closed=true;err='';});
 child.on('close',()=>{closed=true;if(verified)stop(1,'ngrok disconnected. Check Setup and press Play to reconnect.');});
 let url='';
 while(!stopping&&!closed&&Date.now()<deadline){
  url=endpointURL(await getLocal(apiPort,'/api/endpoints'),info.port)||endpointURL(await getLocal(apiPort,'/api/tunnels'),info.port)||loggedURL;
  if(url)break;await wait(300);
 }
 if(stopping)return;
 if(closed||!url)return stop(1,errorMessage(err));
 status('https','Checking your assigned HTTPS address...');
 let passed=false;
 while(!stopping&&!closed&&Date.now()<deadline){
  const result=await verifyPublic(url,probePath,expected);
  if(result.ok){passed=true;break;}
  log('HTTPS verification: '+result.reason);await wait(500);
 }
 if(stopping)return;
 if(!passed||closed)return stop(1,closed?errorMessage(err):'The ngrok address did not reach this game in time. Hosting stopped. Check your connection.');
 verified=true;
 const invite=url+'/#code='+info.code;
 write(inviteFile,invite);status('ready','ONLINE - invite verified. Share it with up to four squadmates.');
 let misses=0;
 while(!stopping&&!closed){
  await wait(5000);if(stopping||closed)break;
  const result=await verifyPublic(url,probePath,expected);
  if(stopping||closed)break;
  if(result.ok)misses=0;else if(++misses>=2)return stop(1,'Public connection lost. Hosting stopped. Press Play to reconnect.');
 }
 if(!stopping)return stop(1,errorMessage(err));
}
launch().catch(()=>stop(1,'Hosting failed. Check ngrok setup and your network.'));
