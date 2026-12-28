'use strict';
window.DuskAudio=(()=>{
 let ctx,master,musicBus,sfxBus,room,noise,keys,strings,night=false,music=true,sfx=true;
 const levels={music:74,sfx:84};
 const storageKey='dusk-audio-v1';
 try{
  const prefs=JSON.parse(localStorage.getItem(storageKey));
  if(prefs){
   for(const key of Object.keys(levels)){
    if(Number.isInteger(prefs[key])&&prefs[key]>=0&&prefs[key]<=100)levels[key]=prefs[key];
   }
   music=prefs.musicMuted!==true;sfx=prefs.sfxMuted!==true;
  }
 }catch{}
 let next=0,step=0,danger=0,nextVoice=0,nextWind=0;
 const rand=(a,b)=>a+Math.random()*(b-a),hz=n=>440*2**((n-69)/12);
 function gain(value,out){
  const g=ctx.createGain();g.gain.value=value;g.connect(out);return g;
 }
 function filter(type,f,q,out){
  const b=ctx.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;b.connect(out);return b;
 }
 function pan(out,p,volume=1){
  const b=ctx.createStereoPanner();b.pan.value=Math.max(-1,Math.min(1,p));b.connect(out);return gain(volume,b);
 }
 let connected=false,routed=false;
 function setConnected(value){
  connected=value;
  if(!ctx)return;
  const audible=connected&&!window.document?.hidden;
  if(audible===routed)return;
  if(audible)master.connect(ctx.destination);
  else master.disconnect();
  routed=audible;
 }
 window.document?.addEventListener?.('visibilitychange',()=>setConnected(connected));
 function init(){
  if(ctx){if(ctx.state==='suspended')ctx.resume();return;}
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  ctx=new AC();
  master=ctx.createDynamicsCompressor();
  master.threshold.value=-14;master.ratio.value=6;master.knee.value=12;
  master.attack.value=.004;master.release.value=.22;// Never route a browser test to speakers, even when testing the volume sliders.
  setConnected(connected);
  musicBus=gain(music?levels.music/100:0,master);sfxBus=gain(sfx?levels.sfx/100:0,master);
  const rate=ctx.sampleRate;
  noise=ctx.createBuffer(1,rate*4,rate);
  const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++)data[i]=rand(-1,1);
  const impulse=ctx.createBuffer(2,Math.floor(rate*2.6),rate);
  for(let ch=0;ch<2;ch++){
   const d=impulse.getChannelData(ch);
   for(let i=0;i<d.length;i++)d[i]=rand(-1,1)*Math.exp(-7*i/d.length)*(i<rate*.027?.04:1);
  }
  room=ctx.createConvolver();room.buffer=impulse;room.connect(gain(.29,master));
  musicBus.connect(gain(.48,room));sfxBus.connect(gain(.21,room));
  // A stretched piano string and a darker, overtone-rich bowed ensemble.
  function wave(partials){return ctx.createPeriodicWave(new Float32Array(partials.length),Float32Array.from(partials));}
  keys=wave([0,1,.52,.21,.28,.08,.06,.024,.04]);
  strings=wave([0,1,.4,.31,.19,.17,.11,.09,.065,.04,.04,.021,.02]);
  buildBank();ctx.resume();schedule();setInterval(schedule,70);
 }
 function env(out,t,len,vol,attack=.004,hold=.04){
  const g=gain(0,out),a=g.gain;
  a.setValueAtTime(0,t);a.linearRampToValueAtTime(vol,t+attack);
  a.linearRampToValueAtTime(vol*.82,t+Math.max(attack,len*hold));
  a.exponentialRampToValueAtTime(.00001,t+len);return g;
 }
 function note(out,t,f,len,vol,type='sine',end=f,attack=.004,hold=.04){
  const o=ctx.createOscillator();
  if(typeof type==='string')o.type=type;else o.setPeriodicWave(type);
  o.frequency.setValueAtTime(f,t);o.frequency.exponentialRampToValueAtTime(end,t+len);
  o.connect(env(out,t,len,vol,attack,hold));o.start(t);o.stop(t+len+.01);return o;
 }
 function dust(out,t,len,vol,f,end=f,q=.7,attack=.002,hold=.04){
  const b=ctx.createBufferSource();b.buffer=noise;b.loop=true;
  const eq=filter('bandpass',f,q,env(out,t,len,vol,attack,hold));
  eq.frequency.setValueAtTime(f,t);eq.frequency.exponentialRampToValueAtTime(end,t+len);
  b.connect(eq);b.start(t,rand(0,3));b.stop(t+len);
 }
 function keysAt(t,n,vol,p){
  const out=pan(musicBus,p),f=hz(n);
  note(out,t,f,3.5,vol,keys);note(out,t,f*1.003,2.7,vol*.53,'sine');
  note(out,t,f*3.014,.39,vol*.22,'sine');dust(out,t,.05,.022,1600);
 }
 const days=[[38,45,53,57,64],[34,41,50,57,60],[41,48,52,57,60],[36,43,52,55,62],
             [38,45,53,57,65],[34,41,50,53,60],[31,38,50,58,62],[33,40,49,55,64]];
 const nights=[[38,45,50,53,57],[38,45,51,57,62],[34,41,50,53,57],[33,40,49,55,58]];
 // Render each take once. The initial pressure wave drives a short noisy
 // resonance, with delayed wall reflections and the action cycling separately.
 const bank={};
 function sample(buf,out,t,level,rate=1){
  const src=ctx.createBufferSource();src.buffer=buf;src.playbackRate.value=rate;
  src.connect(gain(level,out));src.start(t);
 }
 // Pneumatic driver: piston pop, vented air, then a quiet spring return.
 function nailPop(){
  const rate=32000,buf=ctx.createBuffer(1,rate*.18,rate),w=buf.getChannelData(0);
  const pitch=rand(.96,1.04),tau=2*Math.PI;
  let fast=0,slow=0;
  for(let i=0;i<w.length;i++){
   const t=i/rate,n=rand(-1,1);
   fast+=.72*(n-fast);slow+=.24*(n-slow);
   const phase=tau*pitch*(175*t+3.4*(1-Math.exp(-t/.007)));
   const piston=(Math.sin(phase)+.22*Math.sin(2*phase))*Math.exp(-t/.014);
   const vent=(fast-slow)*(1-Math.exp(-t/.003))*Math.exp(-t/.036);
   const snap=(n-slow)*Math.exp(-t/.002);
   const r=t-.056;
   const latch=r<0?0:(Math.sin(tau*1450*r)+n)*Math.exp(-r/.005);
   const fade=Math.min(1,i/12,(w.length-1-i)/160);
   w[i]=fade*.9*Math.tanh(1.55*piston+1.7*vent+.65*snap+.14*latch);
  }
  return buf;
 }
 function report(gun){
  const rate=32000,pump=gun==='shotgun',auto=gun==='rifle';
  const buf=ctx.createBuffer(1,rate,rate),w=buf.getChannelData(0);
  let lo=0,mid=0,tail=0;
  const mass=pump?.092:auto?.033:.052,pitch=pump?67:auto?132:104;
  for(let i=0;i<rate;i++){
   const t=i/rate,n=2*Math.random()-1;
   lo+=.055*(n-lo);mid+=.35*(n-mid);tail+=.018*(n-tail);
   const crack=(n-mid)*1.7*Math.exp(-t/.006);
   const body=(lo*3.8+mid*.78+.65*Math.sin(6.283*pitch*t+4*(1-Math.exp(-t*210))))*Math.exp(-t/mass);
   w[i]=.87*Math.tanh((body+crack+tail*1.85*Math.exp(-t/(mass*3)))*2.2);
  }
  for(const dt of [.026,.057,.108,.173]){
   const shift=Math.floor((dt+Math.random()*.008)*rate);
   for(let i=rate-1;i>=shift;i--)w[i]+=w[i-shift]*.21;
  }
  for(const dt of pump?[.31,.35,.49,.515]:[.041,.066,.19,.287]){
   const start=Math.floor(rate*dt),f=dt>.15&&!pump?4760:rand(800,1640);
   for(let j=0;j<2200;j++){
    const t=j/rate;
    w[start+j]+=(pump?.36:.12)*Math.exp(-t/.013)*(rand(-1,1)+Math.sin(6.283*f*t)*.58+Math.sin(9.8*f*t)*.38);
   }
  }
  return buf;
 }
 // Source-filter voice model. A short glottal pulse train drives three vowel
 // resonances. The lips close on the vowel and the tail is unvoiced breath.
 // Rows follow the cast order: pitch, resonance scale, roughness, duration.
 const voices=[
  [202,1.13,.13,.32], [101,.90,.29,.37], [234,1.19,.10,.26],
  [126,.98,.19,.29], [146,1.02,.11,.295]
 ];
 const voiceState=voices.map(()=>({next:0,take:-1,buffers:[]}));
 function grunt(role,take){
  const [pitch,scale,grit,duration]=voices[role],rate=24000;
  const seconds=duration*[1,.88,1.09][take];
  const b=ctx.createBuffer(1,Math.ceil(rate*seconds),rate),w=b.getChannelData(0);
  const formants=[[400,900,2390],[570,1150,2490],[466,1030,2220]][take];
  const filters=formants.map((f,j)=>{
   const r=Math.exp(-Math.PI*[86,115,210][j]/rate);
   const omega=2*Math.PI*f*scale/rate;
   return {a:2*r*Math.cos(omega),b:r*r,g:(1-r)*Math.sin(omega)*[1,.6,.22][j],p:0,q:0};
  });
  let phase=0,jitter=1,previous=0,peak=.001,breath=0;
  for(let i=0;i<w.length;i++){
   const u=i/w.length;
   const curve=1.09+.34*Math.sin(Math.min(1,u*3.7)*Math.PI)-.54*u;
   phase+=pitch*curve*jitter/rate;
   if(phase>=1){phase-=1;jitter=rand(1-grit*.45,1+grit*.45);}
   const pulse=phase<.46?Math.sin(phase*Math.PI/.46):0;
   const n=rand(-1,1),source=(pulse-previous)*6+grit*n;
   previous=pulse;
   let vowel=0;
   for(const f of filters){
    const y=f.a*f.p-f.b*f.q+f.g*source;
    f.q=f.p;f.p=y;vowel+=y;
   }
   const env=Math.min(1,u*25)*Math.max(0,1-u*1.45)**.62;
   breath+=.42*(n-breath);
   const ff=Math.max(0,Math.sin((u-.36)*Math.PI/.64));
   w[i]=Math.tanh(vowel*5)*env+(n-breath)*.105*ff*ff;
   peak=Math.max(peak,Math.abs(w[i]));
  }
  for(let i=0;i<w.length;i++)w[i]*=.9/peak;
  return b;
 }
 function pain(role,out,t){
  const voice=voiceState[role];
  if(!voice||t<voice.next)return;
  voice.next=t+.42;
  voice.take=(voice.take+1+Math.floor(Math.random()*2))%3;
  const n=voice.take;
  voice.buffers[n]??=grunt(role,n);
  sample(voice.buffers[n],out,t+.017,1.08,rand(.966,1.034));
 }
 function buildBank(){
  for(const gun of ['shotgun','pistol','rifle'])bank[gun]=Array.from({length:4},()=>report(gun));
  bank.nailgun=Array.from({length:4},nailPop);
  bank.boom=bank.shotgun[0];
  // Damped, overdriven low strings. Slightly detune the second take.
  for(let k=0;k<2;k++){
   const b=bank[k]=ctx.createBuffer(1,32000,32000),w=b.getChannelData(0);
   let low=0;
   for(let i=0;i<w.length;i++){
    const period=437+k*3;
    w[i]=i<period?rand(-1,1):.498*(w[i-period]+w[i-period+1]);
   }
   for(let i=0;i<w.length;i++){
    low+=.19*(w[i]-low);w[i]=Math.tanh(7*low)*Math.exp(-i/5200);
   }
  }
 }
 let mission=-1;
 function score(t,n,d){
  const i=n%16,b=Math.floor(n/16)%16,hard=mission===3||danger>.35;
  const root=[38,38,39,38,34,36,33,33,38,41,39,38,34,34,33,37][b];
  const hit=[0,3,6,8,10,14].includes(i)||(hard&&[2,7,11,15].includes(i));
  if(!i){
   for(const [interval,p] of [[7,-.5],[12,.54],[b%4===3?13:15,.18]]){
    const f=hz(root+interval);
    note(pan(musicBus,p),t,f,d*21,.048,strings,f*1.006,d*3,.62);
   }
   if(b%4===0)dust(musicBus,t,1.9,.16,6400,2400,.55);
  }
  if(hit){
   const key=i>=14&&b%2?root+1:root;
   sample(bank[0],pan(musicBus,-.42),t,hard?.225:.15,hz(key)/73);
   sample(bank[1],pan(musicBus,.45),t+.009,hard?.17:.095,hz(key+7)/73);
   note(musicBus,t,hz(key-12),d*3,.19,'sine',hz(key-12)*.99,.006,.39);
  }
  if([0,6,10].includes(i)||hard&&[3,8,14].includes(i)){
   note(musicBus,t,148,.18,.39,'sine',35,.001,.09);
   dust(musicBus,t,.064,.2,2900,140);
  }
  if(i===12||i===4&&(hard||mission>=2)||b%4===3&&i>=13){
   dust(musicBus,t,.32,.34,2100,980,.58);
   note(musicBus,t,210,.15,.21,'triangle',109);
   dust(musicBus,t+.016,.12,.18,3600,1500);
  }
  if(i%2===0||hard)dust(pan(musicBus,i%4?.24:-.3),t,i===14?.23:.068,i%2?.042:.091,8100,5800);
  if((hard||b>=8)&&[0,3,6,10,12].includes(i)){
   const f=hz(root+24+({0:0,3:7,6:12,10:13,12:7})[i]);
   note(musicBus,t,f,d*4,.066,strings,f*.993,.028,.3);
  }
 }
 function barStep(t,n,d){
  const i=n%16,bar=Math.floor(n/16),ch=(night?nights:days)[bar%(night?4:8)];
  if(i===0){
   for(let j=0;j<4;j++){
    const f=hz(ch[j]),bus=pan(musicBus,[-.1,.24,-.5,.54][j]);
    for(const det of [.996,1.004])note(bus,t,f*det,d*24,j===0?.093:.046,strings,f*det*1.002,d*3,.65);
   }
   note(musicBus,t,hz(ch[0]-12),d*21,.115,'sine',hz(ch[0]-12),.2,.68);
  }
  if(!night){
   const k=[0,-1,-1,2,-1,-1,3,-1,1,-1,4,-1,-1,3,-1,-1][i];
   if(k>=0)keysAt(t,ch[k]+12,k===4?.118:.084,k%2?.28:-.32);
   if(i===2||i===11)keysAt(t,[81,79,77,76,74,76,72,69,69,72,74,77,76,74,73,69][bar%8*2+(i===11?1:0)]+(bar%16>=8?-12:0),.085,.12);
  }else{
   if([0,3,6,8,11,14].includes(i))note(musicBus,t,hz(ch[i===11?2:0]),d*2.9,.15,strings,hz(ch[0]),.025,.26);
   if(i===0||i===10)keysAt(t,ch[4]+12,.115,-.32);
   if(i===4||i===12)dust(musicBus,t,.52,.14,1300,310);
  }
  if(night||danger>.32){
   if(i===0||i===8||i===6&&danger>.4||i===13&&danger>.6){
    note(musicBus,t,136,.51,.29,'sine',39);dust(musicBus,t,.29,.19,230,90);
   }
   if(i%2===0&&danger>.15)dust(musicBus,t,.105,.046,6800,2700);
  }
 }
 // Cedar Courts: slow swells under a distant, answering pair of harmonics.
 // Leave the attack transients and upper mids clear for positional sounds.
 const streets=[
  [40,47,54,67,66],[36,43,52,64,59],[33,45,52,60,64],[35,42,50,62,59],
  [40,47,55,66,71],[38,45,52,69,66],[36,43,50,64,62],[35,42,52,60,59]
 ];
 function courtsStep(t,n,d){
  const i=n%16,bar=Math.floor(n/16),[bass,fifth,air,call,reply]=streets[bar%8];
  if(i===0){
   note(musicBus,t,hz(bass),d*23,.061,'sine',hz(bass),d*4,.55);
   const out=pan(musicBus,-.18);
   note(out,t,hz(fifth),d*21,.028,'triangle',hz(fifth)*.998,d*5,.48);
   note(pan(musicBus,.18),t,hz(air),d*19,.023,'sine',hz(air)*1.003,d*4,.5);
  }
  const second=bar%16>=8;
  if((i===(second?6:3)&&bar%4!==3)||(i===11&&bar%2===0)){
   const f=hz(i===11?reply:call),out=pan(musicBus,i===11?-.26:.26);
   note(out,t,f,d*12,.032,'sine',f,.26,.21);
   note(out,t,f*2.002,d*7,.008,'sine',f*2,.19,.2);
  }
 }
 // Country Club: a hushed three-beat dance, with a high reply every other phrase.
 const gallery=[
  [38,53,57,64],[34,53,57,62],[31,50,58,65],[33,52,55,61],
  [38,53,57,65],[36,52,55,64],[34,50,53,60],[33,49,55,58],
  [38,52,57,65],[41,53,60,67],[40,55,58,62],[33,52,55,61],
  [34,53,57,62],[31,50,58,64],[33,52,57,62],[33,52,55,61]
 ];
 function clubStep(t,n,d){
  const i=n%12,bar=Math.floor(n/12),ch=gallery[bar%16];
  if(i===0){
   const f=hz(ch[0]);
   note(musicBus,t,f,d*15,.067,'triangle',f,d,.52);
   note(pan(musicBus,-.19),t,f*2,d*13,.031,strings,f*1.996,d*2,.45);
  }
  const pickup=i===10&&bar%4===2,echo=i===2&&bar%8===5;
  if(i!==0&&i!==4&&i!==8&&!pickup&&!echo)return;
  if(i===8&&bar%4===3)return;
  const pitch=pickup?ch[2]:echo?ch[1]+12:i===0?ch[3]:i===4?ch[1]:ch[2];
  const f=hz(pitch),out=pan(musicBus,i===4?-.21:.16),v=i===0?.072:pickup||echo?.036:.048;
  note(out,t,f,d*12,v,keys,f,.026,.09);
  note(out,t,f*1.004,d*10,v*.44,'sine',f,.04,.13);
  if(i===0&&bar%32>=16&&bar%2===0)
   note(pan(musicBus,-.26),t,hz(ch[2]+12),d*18,.022,'sine',hz(ch[2]+12),d*3,.44);
 }
 // The ballroom opens on a downbeat. Keep the piano theme over a
 // galloping cello figure, with rising violins answering every four bars.
 function swarmStep(t,n,d){
  clubStep(t,n,d);
  const i=n%12,bar=Math.floor(n/12),ch=gallery[bar%16];
  if(i===0||i===6&&bar%2===1){
   note(musicBus,t,105,d*5,i===0?.075:.046,'sine',42,.012,.08);
  }
  if(i%2===0){
   const line=bar%4===3?[0,2,1,2,1,3]:[0,1,2,1,0,2];
   const voice=line[i/2],f=hz(ch[voice]-(voice?12:0));
   note(pan(musicBus,-.23),t,f,d*2.65,i%4===0?.061:.041,strings,f*.995,.025,.3);
  }
  if(bar%4===2&&i===0){
   const f=hz(ch[2]+12);
   note(pan(musicBus,.24),t,f,d*14,.032,strings,f*1.004,d*6,.67);
  }
  if(bar%4===3&&i%3===0){
   const f=hz(ch[[1,2,3,2][i/3]]+12);
   note(pan(musicBus,.24),t,f,d*4,.033,strings,f,.038,.35);
  }
 }
 const areaMusic={
  courts:{play:courtsStep,interval:15/54},
  club:{play:clubStep,interval:15/72},
  swarm:{play:swarmStep,interval:15/104}
 };
 let area=null;
 // Slow minor ninths leave the last skyline shot in silence.
 function rooftop(t,n,d){
  if(n>=64)return;
  const chord=[[38,45,53,64],[34,41,50,57],[31,38,46,57],[33,40,46,52]][Math.floor(n/16)];
  if(n%16===0)for(const key of chord)note(musicBus,t,hz(key),d*17,.055,strings,hz(key)*.997,.65,.95);
  if(n%16===3||n%16===10)keysAt(t,chord[n%16===3?3:2]+12,.064,-.18);
 }
 function schedule(){
  if(ctx.state!=='running')return;
  const t=ctx.currentTime;
  if(next<t)next=t+.02;
  const track=areaMusic[area];
  const d=track?.interval??(mission===-2?.25:mission>=0?15/(mission===3?150:mission===4?142:126):.215);
  const play=track?.play??(mission===-2?rooftop:mission>=0?score:barStep);
  while(next<t+.19){
   if(music)play(next,step,d);
   next+=d;step++;
  }
 }
 function snarl(out,t,f,len){
  const throat=gain(1,filter('bandpass',495,3,out));
  throat.connect(filter('bandpass',1190,5,out));
  const o=note(throat,t,f,len,.38,'sawtooth',f*.67,.075,.59);
  o.frequency.linearRampToValueAtTime(f*1.24,t+len*.32);
  const lfo=ctx.createOscillator();lfo.frequency.value=rand(19,30);
  lfo.connect(gain(f*.095,o.frequency));lfo.start(t);lfo.stop(t+len);
  note(throat,t,f*.51,len,.24,'sawtooth',f*.36,.09,.65);
  dust(out,t,len,.19,780,290,1.7,.06,.55);
 }
 function effect(type,gun,d=0,p=0){
  if(!ctx||!sfx||d>14)return;
  const t=ctx.currentTime,out=pan(sfxBus,p,1/(1+d*d*.048));
  const thud=(f=144,vol=.4,len=.24)=>note(out,t,f,len,vol,'sine',36);
  const click=(delay,f,amp)=>{dust(out,t+delay,.085,amp,3400,900);note(out,t+delay,f,.115,amp*.25,'triangle',f*.89);};
  switch(type){
   case 'batteryInstall':
   case 'gateOpen':
   case 'clubBreaker':
   case 'clubEntry':
   case 'stairsUp':
   case 'stairsDown':
   case 'balconyJump':
   case 'doorOpen':
   case 'doorClose':
    if(bank[type])sample(bank[type],out,t,.85);
    break;
   case 'shortCircuit':
    click(0,1420,.2);dust(out,t,.26,.21,6500,220);click(.18,840,.18);break;
   case 'breach':
    thud(105,.48,.45);dust(out,t,.46,.45,2100,95);
    for(let i=0;i<5;i++)click(.07+i*.055,360+i*129,.15);
    break;
   case 'shove':dust(out,t,.23,.42,600,120);note(out,t,128,.18,.32,'sine',48);break;
   case 'roll':
    dust(out,t,.35,.35,1900,290,.75,.036,.32);click(.28,290,.19);break;
   case 'special':
    if(gun===4||gun===1){click(0,880,.23);dust(out,t+.05,.22,.25,490,1700);break;}
    click(0,750,.4);click(.09,1260,.25);break;
   case 'impact':
    if(gun===3){sample(bank.shotgun[2],out,t,.93,.88);thud(107,.38,.23);click(.17,850,.24);click(.31,1350,.22);}
    else if(gun===2){thud(140,.62,.24);dust(out,t,.23,.43,850,120);}
    else if(gun===0){for(let i=0;i<3;i++)dust(out,t+i*.035,.18,.24,7000,950);}
    else if(gun===4){sample(bank.boom,out,t,1.2,.69);thud(95,.7,.7);}
    else if(gun===1)dust(out,t,.48,.84,2600,110,.8,.06,.32);
    else{click(0,750,.4);click(.09,1260,.25);}
    break;
   case 'shot':{
    const pool=bank[gun]||bank.pistol;
    sample(pool[Math.floor(Math.random()*pool.length)],out,t,gun==='rifle'?.85:1,rand(.96,1.045));
    break;
   }
   case 'reload':click(0,640,.44);click(.17,1100,.26);click(.74,520,.54);click(.96,1400,.37);click(1.04,780,.34);break;
   case 'step':{
    const wood=gun==='wood';
    thud(rand(90,135),.14,.135);dust(out,t,.18,.21,wood?450:1750,350);
    if(wood)note(out,t,210,.17,.07,'triangle',180);else dust(out,t+.035,.16,.11,3400,860);
    break;
   }
   case 'melee':dust(out,t,.29,.48,290,2400,.85,.09,.45);break;
   case 'kill':{
    const typeIndex=gun??0,fall=[.54,.41,.65][typeIndex];
    const pitch=[94,156,57][typeIndex]*rand(.85,1.13);
    const throat=filter('bandpass',typeIndex===2?340:670,2.3,out);
    note(throat,t,pitch,fall+.24,.57,'sawtooth',pitch*.31,.024,.28);
    note(throat,t+.035,pitch*1.49,fall,.28,'triangle',pitch*.49,.04,.19);
    dust(out,t,.48,.39,1430,180,.9,.012,.29);
    note(out,t+fall,112,.32,typeIndex===2?.57:.34,'sine',31);
    dust(out,t+fall,.25,.4,420,110);dust(out,t+fall+.07,.19,.23,2100,500);
    break;
   }
   case 'hit':case 'bite':
    thud(158,.35);dust(out,t,.22,.53,990,180);
    for(let i=0;i<5;i++)dust(out,t+rand(0,.11),.085,.22,rand(600,2300),340,2);
    if(type==='bite')pain(gun,out,t);
    break;
   case 'bash':case 'repair':thud(165,.54);dust(out,t,.39,.65,710,170);click(.04,415,.27);if(type==='repair')click(.23,610,.31);break;
   case 'heal':case 'loot':click(0,1130,.18);[0,4,7].forEach((n,i)=>note(out,t+.075*i,hz((type==='heal'?72:64)+n),.53,.12,keys));break;
  }
 }
 function ambience(now,cam,enemies){
  if(!ctx)return;
  let near=12,who;
  for(const z of enemies.values()){
   if(z.data?.[7]===-1)continue;
   const d=Math.hypot(z.x-cam.x,z.y-cam.y);
   if(d<near){near=d;who=z;}
  }
  danger=Math.max(0,1-near/9);if(!sfx)return;
  const t=ctx.currentTime;
  if(now>nextWind){
   nextWind=now+rand(3300,5100);
   dust(pan(sfxBus,rand(-.7,.7)),t,6,.097,rand(200,430),750,1.2,1.7,.65);
   if(night)for(let i=0;i<5;i++)note(sfxBus,t+i*.145,3820,.12,.012,'sine',4180,.02,.55);
  }
  if(who&&now>nextVoice){
   nextVoice=now+rand(1450,3100)+near*150;
   snarl(pan(sfxBus,(who.x-cam.x)/6,.95/(1+.04*near*near)),t,[100,151,68][who.data[3]]*rand(.91,1.12),rand(.84,1.75));
  }
 }
 async function loadEffect(type){
  if(type in bank||typeof fetch!=='function'||!ctx)return;
  bank[type]=false;
  try{
   const response=await fetch('/'+type+'.wav');
   if(!response.ok)throw Error(response.status);
   bank[type]=await ctx.decodeAudioData(await response.arrayBuffer());
  }catch{
   delete bank[type]; // Retry on the next club entry.
  }
 }
 function setPeriod(period,location=null){
  const stage=period==='roof'?-2:typeof period==='number'?period:-1;
  // Let notes decay over a cue change. Stairs and mission stages keep the beat.
  if(location||area){
   const changed=area!==location;
   area=location;mission=stage;night=stage>=3;
   if(!changed)return;
   if(location==='courts'){
    loadEffect('gateOpen');
    loadEffect('batteryInstall');
   }
   if(location)loadEffect('clubEntry');
   if(location==='club'||location==='swarm'){
    for(const cue of ['clubBreaker','doorOpen','doorClose','balconyJump','stairsUp','stairsDown'])loadEffect(cue);
   }
   step=0;danger=0;next=ctx?ctx.currentTime+.05:0;
   return;
  }
  if(stage===mission)return;
  const reset=mission<0||stage<0||stage===3;
  mission=stage;night=stage>=3;
  if(!reset)return;
  step=0;danger=0;
  if(ctx&&music){next=ctx.currentTime+.05;if(stage===-2)return;note(musicBus,next,night?110:220,2,.15,strings,night?55:330,.12,.4);}
 }
 function settings(key){
  return {level:levels[key],on:key==='music'?music:sfx};
 }
 function apply(key){
  const {level,on}=settings(key);
  if(ctx){
   const volume=(key==='music'?musicBus:sfxBus).gain;
   volume.setTargetAtTime(on?level/100:0,ctx.currentTime,.025);
  }
  try{localStorage.setItem(storageKey,JSON.stringify({...levels,musicMuted:!music,sfxMuted:!sfx}));}catch{}
 }
 function toggle(key){
  init();
  if(key==='music')music=!music;else sfx=!sfx;
  apply(key);
 }
 function setVolume(key,value){
  if(!Number.isFinite(value))return;
  init();
  levels[key]=Math.round(Math.max(0,Math.min(100,value)));
  if(value>0){if(key==='music')music=true;else sfx=true;}
  apply(key);
 }
 return{init,setConnected,effect,toggle,setPeriod,ambience,settings,setVolume};
})();

