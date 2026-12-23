'use strict';
const https=require('https');
const URL_RE=/^https:\/\/[a-z0-9-]+\.(?:ngrok-free\.(?:app|dev)|ngrok\.(?:app|dev|io))$/i;
function checkHTTPS(url,route,expected,request=https.get,timeout=4000){
 if(!URL_RE.test(url)||!/^\/__dusk-health-[a-f0-9]{24}$/.test(route))return Promise.resolve({ok:false,reason:'Invalid health URL'});
 return new Promise(resolve=>{
  let settled=false,req=null,timer=null;
  function end(x){if(settled)return;settled=true;clearTimeout(timer);resolve(x);}
  try{
   timer=setTimeout(()=>{end({ok:false,reason:'HTTPS probe timed out'});req?.destroy();},timeout);
   req=request(url+route,{agent:false,headers:{'Cache-Control':'no-cache','ngrok-skip-browser-warning':'true'},timeout},r=>{
     let b='',bytes=0;r.setEncoding('utf8');r.on('data',chunk=>{bytes+=chunk.length;if(bytes>1024){end({ok:false,reason:'Unexpected probe body'});r.destroy();}else b+=chunk;});
     r.on('error',()=>end({ok:false,reason:'HTTPS response interrupted'}));
     r.on('end',()=>end(r.statusCode===200&&b===expected?{ok:true}:{ok:false,reason:'HTTP '+r.statusCode+' did not return this game instance'}));
   });
   req.on('error',e=>end({ok:false,reason:e.code||'HTTPS request failed'}));
  }catch{end({ok:false,reason:'HTTPS request failed'});}
 });
}
function endpointURL(data,port){
 const expected=new Set(['http://127.0.0.1:'+port,'127.0.0.1:'+port]);
 const list=Array.isArray(data?.endpoints)?data.endpoints:Array.isArray(data?.tunnels)?data.tunnels:[];
 for(const e of list){
  const u=String(e?.url||e?.public_url||'').replace(/\/$/,'');
  if(URL_RE.test(u)&&expected.has(e?.upstream?.url||e?.config?.addr))return u;
 }
 return '';
}
module.exports={checkHTTPS,verifyPublic:checkHTTPS,endpointURL,URL_RE};
