'use strict';
const http=require('http');
const crypto=require('crypto');
const fs=require('fs');
const path=require('path');
const net=require('net');
const {Game,TICK}=require('./game');
const {upgrade}=require('./socket');
const publicFiles=new Map([
  ['/roof.jpg',['roof.jpg','image/jpeg']],
  ['/ward.jpg',['ward.jpg','image/jpeg']],
  ['/mercy.jpg',['mercy.jpg','image/jpeg']],
  ['/figures.js',['figures.js','text/javascript; charset=utf-8']],
  ['/stairsUp.wav',['stairsUp.wav','audio/wav']],['/stairsDown.wav',['stairsDown.wav','audio/wav']],
  ['/batteryInstall.wav',['batteryInstall.wav','audio/wav']],
  ['/gateOpen.wav',['gateOpen.wav','audio/wav']],
  ['/clubBreaker.wav',['clubBreaker.wav','audio/wav']],
  ['/clubEntry.wav',['clubEntry.wav','audio/wav']],
  ['/balconyJump.wav',['balconyJump.wav','audio/wav']],
  ['/doorOpen.wav',['doorOpen.wav','audio/wav']],['/doorClose.wav',['doorClose.wav','audio/wav']],
  ['/cedar-portraits.png',['cedar-portraits.png','image/png']],
  ['/portraits.png',['portraits.png','image/png']],
  ['/cast.png',['cast.png','image/png']],
  ['/',['index.html','text/html; charset=utf-8']],['/style.css',['style.css','text/css; charset=utf-8']],['/app.js',['app.js','text/javascript; charset=utf-8']],['/world.js',['world.js','text/javascript; charset=utf-8']],['/audio.js',['audio.js','text/javascript; charset=utf-8']]
].map(([url,[name,type]])=>[url,{type,body:fs.readFileSync(path.join(__dirname,'public',name))}]));
function createRoomServer(options={}){
  if(options.tunnel!=='ngrok'||!options.probe||typeof options.isVerified!=='function')throw Error('Hosting requires a verified ngrok tunnel.');
  const ready=()=>!closing&&options.isVerified()===true;
  const code=(options.code||crypto.randomBytes(8).toString('hex')).toUpperCase();
  const host='127.0.0.1', port=options.port??0, tunnel=options.tunnel;
  const game=new Game({duration:options.duration}), peers=new Set(), byToken=new Map(), ipBuckets=new Map();
  const global={tokens:70,last:Date.now()},httpGlobal={tokens:160,last:Date.now()};let interval,heartbeat,closing=false,ticks=0;
  function consume(bucket,rate,burst){const now=Date.now();bucket.tokens=Math.min(burst,bucket.tokens+Math.max(0,now-bucket.last)*rate/1000);bucket.last=now;if(bucket.tokens<1)return false;bucket.tokens--;return true;}
  function ipOf(req){const h=req.headers['x-forwarded-for'], last=typeof h==='string'?h.split(',').pop().trim():'';return tunnel==='ngrok'&&req.socket.remoteAddress===host&&net.isIP(last)?last:req.socket.remoteAddress||'unknown';}
  function bucket(ip){let b=ipBuckets.get(ip);if(!b){if(ipBuckets.size>=512)return null;b={connect:{tokens:24,last:Date.now()},join:{tokens:20,last:Date.now()},wrong:{tokens:5,last:Date.now()},http:{tokens:50,last:Date.now()},last:Date.now()};ipBuckets.set(ip,b);}b.last=Date.now();return b;}
  function codeOK(value){const a=Buffer.from(typeof value==='string'?value.trim().toUpperCase():'');const b=Buffer.from(code);return a.length===b.length&&crypto.timingSafeEqual(a,b);}
  function jsonError(peer,message){peer.send({type:'error',message});}
  function broadcasts(){
    for(const [token,p] of game.players){
      const peer=byToken.get(token);if(!peer||peer.closed)continue;
      const frame=game.phase==='lobby'?game.lobbyView(p):game.frame(p);
      // WebSocket frames are ordered. New peers always get the full map.
      if(frame.streetRuns===peer.streetRuns)delete frame.streetRuns;
      else peer.streetRuns=frame.streetRuns;
      peer.send(frame);
    }
  }
  function onClose(peer){
    peers.delete(peer);
    if(peer.token&&byToken.get(peer.token)===peer){byToken.delete(peer.token);game.disconnect(peer.token);if(!closing)broadcasts();}
  }
  function onText(peer,text){
    let msg;try{msg=JSON.parse(text);}catch{return jsonError(peer,'Invalid message.');}
    if(!msg||typeof msg!=='object'||Array.isArray(msg)||typeof msg.type!=='string')return jsonError(peer,'Invalid message.');
    if(!peer.token){
      if(msg.type!=='join')return jsonError(peer,'Join the room first.');
      const b=bucket(peer.ip);
      if(!b||!consume(b.join,20/60,20)){jsonError(peer,'Too many join attempts. Wait a minute.');return;}
      if(!codeOK(msg.code)){
        if(!consume(b.wrong,5/60,5)){jsonError(peer,'Too many incorrect codes. Wait a minute.');return;}
        return jsonError(peer,'Incorrect room code.');
      }
      try{
        const result=game.join(msg.name,typeof msg.token==='string'?msg.token:'');
        const old=byToken.get(result.token);peer.token=result.token;byToken.set(result.token,peer);
        if(old&&old!==peer)old.close(1000,'Session resumed elsewhere');
        peer.send({type:'welcome',token:result.token,you:result.p.id,name:result.p.name,phase:game.phase});
        broadcasts();
      }catch(e){jsonError(peer,e.message);}
      return;
    }
    const p=game.players.get(peer.token);
    if(!p||byToken.get(peer.token)!==peer){peer.close(1008,'Session expired');return;}
    if(msg.type==='leave'){
      const t=peer.token;peer.token=null;byToken.delete(t);game.remove(t);peer.send({type:'left'});broadcasts();return;
    }
    try{game.lobbyAction(p,msg);if(msg.type!=='input')broadcasts();}
    catch(e){jsonError(peer,e.message);}
  }
  const server=http.createServer({maxHeaderSize:8192},(req,res)=>{
    res.setHeader('Cache-Control','no-store');
    res.setHeader('X-Content-Type-Options','nosniff');
    res.setHeader('Referrer-Policy','no-referrer');
    res.setHeader('X-Frame-Options','DENY');
    res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
    res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; connect-src 'self' ws: wss:; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
    const b=bucket(ipOf(req));if(!b||!consume(httpGlobal,60,160)||!consume(b.http,12,50)){res.writeHead(429,{'Content-Type':'text/plain','Retry-After':'5'});res.end('Too many requests');return;}
    let pathname;try{pathname=new URL(req.url,'http://localhost').pathname;}catch{pathname='';}
    if(req.method==='GET'&&options.probe&&pathname===options.probe.path){
      const body=options.probe.body;res.writeHead(200,{'Content-Type':'text/plain; charset=utf-8','Content-Length':Buffer.byteLength(body)});res.end(body);
    }else if(!ready()){
      res.writeHead(503,{'Content-Type':'text/plain'});res.end('Waiting for ngrok verification.');
    }else if(req.method==='GET'&&publicFiles.has(pathname)){
      const asset=publicFiles.get(pathname);res.writeHead(200,{'Content-Type':asset.type,'Content-Length':asset.body.length});res.end(asset.body);
    }else if(req.method==='GET'&&pathname==='/favicon.ico'){res.writeHead(204);res.end();}
    else{res.writeHead(404,{'Content-Type':'text/plain'});res.end('Not found');}
  });
  server.requestTimeout=10000;server.headersTimeout=10000;server.keepAliveTimeout=5000;server.maxConnections=60;server.maxHeadersCount=48;
  server.on('upgrade',(req,socket,head)=>{
    if(!ready())return socket.end('HTTP/1.1 503 Service Unavailable\r\nConnection: close\r\n\r\n');
    let pathname;try{pathname=new URL(req.url,'http://localhost').pathname;}catch{return socket.destroy();}
    if(pathname!=='/socket'||closing)return socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
    if(req.headers.origin){let same=false;try{same=new URL(req.headers.origin).host===req.headers.host;}catch{}if(!same)return socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n');}
    const ip=ipOf(req),b=bucket(ip);
    if(!b||!consume(global,20,70)||!consume(b.connect,2,24)||peers.size>=18)return socket.end('HTTP/1.1 429 Too Many Requests\r\nConnection: close\r\n\r\n');
    const peer=upgrade(req,socket,head,onText,onClose);if(peer){peer.ip=ip;peers.add(peer);}
  });
  function start(){
    return new Promise((resolve,reject)=>{
      server.once('error',reject);
      server.listen(port,host,()=>{
        server.removeListener('error',reject);const actual=server.address().port;
        interval=setInterval(()=>{
          const previous=game.phase;game.step(TICK);ticks++;
          const cadence=game.phase==='playing'?2:game.phase==='cutscene'?6:30;
          if(previous!==game.phase||ticks%cadence===0)broadcasts();
          if(ticks%30===0)game.prune();
        },1000/30);
        heartbeat=setInterval(()=>{
          const now=Date.now();
          for(const p of peers){
            if(!p.token&&now-p.created>12500||now-p.lastPong>45000)p.close(1008,'Session timed out');
            else p.ping();
          }
          for(const [ip,b] of ipBuckets)if(now-b.last>180000)ipBuckets.delete(ip);
        },5000);
        resolve({port:actual,code});
      });
    });
  }
  async function close(){
    if(closing)return;closing=true;clearInterval(interval);clearInterval(heartbeat);
    for(const p of [...peers])p.close(1001,'Host closed the game');
    return new Promise(resolve=>{server.close(resolve);server.closeAllConnections?.();});
  }
  return {server,game,start,close,code};
}
if(require.main===module){
  console.error('ngrok is required. Open Duskline Holdout.exe > Setup > Install ngrok > Get My Auth Token. Paste only your authtoken, click Save Setup, then Play.');
  process.exitCode=1;
}
module.exports={createRoomServer};
