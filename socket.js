'use strict';
// Small RFC 6455 subset for our text-only browser protocol. No extensions,
// fragmentation or binary data are negotiated; bounded messages + buffers.
const crypto=require('crypto');
const MAGIC='258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
const MAX=8192;
const utf8=new TextDecoder('utf-8',{fatal:true});
function frame(op,data){
  data=Buffer.isBuffer(data)?data:Buffer.from(data);
  let h;if(data.length<126){h=Buffer.from([128|op,data.length]);}
  else if(data.length<65536){h=Buffer.alloc(4);h[0]=128|op;h[1]=126;h.writeUInt16BE(data.length,2);}
  else{h=Buffer.alloc(10);h[0]=128|op;h[1]=127;h.writeBigUInt64BE(BigInt(data.length),2);}
  return Buffer.concat([h,data]);
}
class Peer {
  constructor(socket,onText,onClose){
    this.socket=socket;this.onText=onText;this.onClose=onClose;this.buffer=Buffer.alloc(0);this.closed=false;this.lastPong=Date.now();this.created=Date.now();this.tokens=80;this.lastRate=Date.now();this.token=null;
    socket.setNoDelay(true);socket.on('data',b=>this.read(b));socket.on('close',()=>this.end());socket.on('end',()=>this.end());socket.on('error',()=>this.end());
  }
  write(op,payload){
    if(this.closed||this.socket.destroyed)return;
    if(this.socket.writableLength>512000){this.close(1008,'Slow connection');return;}
    this.socket.write(frame(op,payload));
  }
  send(obj){this.write(1,JSON.stringify(obj));}
  ping(){this.write(9,Buffer.from('dusk'));}
  close(code=1000,reason=''){
    if(this.closed)return;const msg=Buffer.from(reason).subarray(0,123),b=Buffer.alloc(2+msg.length);b.writeUInt16BE(code);msg.copy(b,2);
    try{this.socket.end(frame(8,b));}catch{}this.end();setTimeout(()=>this.socket.destroy(),500).unref();
  }
  end(){if(this.closed)return;this.closed=true;this.buffer=Buffer.alloc(0);this.onClose(this);}
  read(chunk){
    if(this.closed)return;
    if(this.buffer.length+chunk.length>65536){this.close(1009,'Too much data');return;}
    this.buffer=Buffer.concat([this.buffer,chunk]);
    while(this.buffer.length>=2&&!this.closed){
      const b=this.buffer,b0=b[0],b1=b[1],op=b0&15;let len=b1&127,header=2;
      if((b0&112)!==0||!(b0&128)||!(b1&128)||![1,8,9,10].includes(op)){this.close(1002,'Invalid frame');return;}
      if(len===126){if(b.length<4)return;len=b.readUInt16BE(2);header=4;}
      else if(len===127){if(b.length<10)return;const n=b.readBigUInt64BE(2);if(n>BigInt(MAX)){this.close(1009,'Too large');return;}len=Number(n);header=10;}
      if(len>MAX||(op>=8&&len>125)){this.close(1009,'Too large');return;}
      if(b.length<header+4+len)return;
      const mask=b.subarray(header,header+4),payload=Buffer.from(b.subarray(header+4,header+4+len));
      this.buffer=b.subarray(header+4+len);
      for(let i=0;i<len;i++)payload[i]^=mask[i&3];
      if(op===8){this.close();return;}
      if(op===9){this.write(10,payload);continue;}
      if(op===10){this.lastPong=Date.now();continue;}
      const now=Date.now();this.tokens=Math.min(80,this.tokens+Math.max(0,now-this.lastRate)*.06);this.lastRate=now;
      if(this.tokens<1){this.close(1008,'Rate exceeded');return;}this.tokens--;
      let text;try{text=utf8.decode(payload);}catch{this.close(1007,'Invalid UTF-8');return;}
      try{this.onText(this,text);}catch{this.close(1011,'Unexpected error');return;}
    }
  }
}
function upgrade(req,socket,head,onText,onClose){
  const key=req.headers['sec-websocket-key'];
  const valid=typeof key==='string'&&/^[A-Za-z0-9+/]{22}==$/.test(key)&&req.headers['sec-websocket-version']==='13'&&String(req.headers.upgrade).toLowerCase()==='websocket';
  if(!valid){socket.end('HTTP/1.1 400 Bad Request\r\nConnection: close\r\n\r\n');return null;}
  const accept=crypto.createHash('sha1').update(key+MAGIC).digest('base64');
  socket.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: '+accept+'\r\n\r\n');
  const peer=new Peer(socket,onText,onClose);
  if(head.length)setImmediate(()=>peer.read(head));return peer;
}
module.exports={upgrade};
