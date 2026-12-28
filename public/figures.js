'use strict';
// Orthographic sprite baker. Project articulated joints into the camera's
// depth buffer, then shade only the visible surface. Cache repeated poses.
window.Figures=(()=>{
 const cache=new Map(),size=144,N=size*size;
 const depth=new Float32Array(N),pigment=new Uint32Array(N),light=new Float32Array(N);
 const coats=[0xef4926,0xe99e29,0x33c9ac,0x5883ae,0x9051b2,0xa2bbb4,0x9a463d,0x888255,0x62787d,0xc7af98,0x53684e,0xa5d5d6,0xf8f3dc,0x13af9e,0x34579b];
 // Model slots 5–21 share the existing walker, runner and brute skeletons.
 const neighbors=[
  {job:'Post carrier',coat:0x5286ab,pants:0x202e4b,trim:0xe3e5cf},
  {job:'Jogger',coat:0xbe2655,pants:0x252335,trim:0x98ffbf},
  {job:'Road crew',coat:0xe85a18,pants:0x3d4446,trim:0xf4ee69},
  {job:'Gardener',coat:0x58834a,pants:0x354f60,trim:0xe1b255},
  {job:'Auto mechanic',coat:0x197478,pants:0x18424b,trim:0xf18b47},
  {job:'Robe walker',coat:0x905ba0,pants:0x533754,trim:0xffdbc4},
  {job:'Golfer',coat:0x198858,pants:0xc7a778,trim:0xfff3cd},
  {job:'Waiter',coat:0x302534,pants:0x242030,trim:0xfff7e7},
  {job:'Chef',coat:0xf0e5ce,pants:0x444053,trim:0xc12b24},
  {job:'Maintenance',coat:0x306581,pants:0x243747,trim:0xf9b546},
  {job:'Overnight guest',coat:0x92d6cf,pants:0x587f86,trim:0xfff6de},
  {job:'Businessman',coat:0x334670,pants:0x273453,trim:0xc73134},
  {job:'Businesswoman',coat:0x903959,pants:0x481e36,trim:0xffcc68},
  {job:'Black tie',coat:0x222331,pants:0x181a24,trim:0xf9efe1},
  {job:'Ivory dinner jacket',coat:0xf5e7ca,pants:0x262330,trim:0x362438},
  {job:'Ruby gown',coat:0xb72042,pants:0x74112c,trim:0xffcf81},
  {job:'Sapphire gown',coat:0x284ba4,pants:0x182969,trim:0xd9fbff}
 ];
 function bake(kind,angle,phase,act,weapon,t,run,heading,still,courts,fast){
  const z=kind>=5,heavy=kind===7,runner=kind===6||kind>=11&&fast;
  const C=Math.cos(angle),S=Math.sin(angle),stride=Math.sin(phase);
  const roll=act==='roll',dead=act==='fall';
  const tumble=roll?2*Math.PI*t:dead?-1.59*Math.min(1,t*t*1.58)+.15*Math.sin(16*t)*(1-t):0;
  const tc=Math.cos(tumble),ts=Math.sin(tumble);
  const q=act==='special',pulse=Math.sin(Math.PI*t),med=q&&kind===0,axe=q&&kind===1;
  const dash=q&&kind===2,focus=q&&kind===3,bomb=q&&kind===4;
  const nailer=!focus&&weapon==='nailgun';
  const pump=focus||weapon==='shotgun',rifle=!focus&&weapon==='rifle',long=pump||rifle;
  const down=act==='collapse'||act==='wounded'||act==='lifeless';
  const smooth=u=>{u=Math.min(1,Math.max(0,u));return u*u*(3-2*u);};
  // The head lifts first, then one arm plants while the feet tuck under the hips.
  const slump=act==='slump',seated=act==='rise'||slump;
  const rise=slump?0:t,stand=seated?smooth((rise-.3)/.7):1;
  const seat=1-stand,plant=seated?Math.sin(Math.PI*smooth((rise-.12)/.8)):0;
  const nod=seated?1-smooth(rise/.28):0,sag=slump?smooth(t):0;
  const fall=act==='collapse'?t:1;
  const kneel=smooth((fall-.08)/.4),braceFall=smooth((fall-.35)/.39),settle=smooth((fall-.71)/.29);
  const breath=act==='wounded'?Math.sin(t*Math.PI)**2:0;
  const pitchDown=-.32*Math.sin(Math.PI*Math.min(1,fall*3))+.16*kneel+.87*braceFall+.27*settle-.10*breath;
  const pelvisX=-6*kneel-3*settle,pelvisH=35-15*kneel-10*braceFall;
  // Rotate the torso around the hips. Knees, boots and bracing arms stay in floor space.
  let upper=false;
  function torso(x,y,h){
   const a=Math.cos(pitchDown),b=Math.sin(pitchDown);
   return [pelvisX+x*a+(h-35)*b,y,pelvisH+(h-35)*a-x*b];
  }
  const healing=act==='heal';
  const ready=!healing&&!down&&!z&&!roll&&(!q||focus)&&act!=='strike';
  const firing=act==='fire'||(focus&&t>=1/3),loading=act==='reload';
  const cycle=focus?(t-1/3)*1.5:t;
  const recoilTime=pump?Math.min(1,cycle*4):t;
  const kick=firing?(1-recoilTime)**2*(pump?1.35:rifle?.68:1):0;
  const slide=pump&&firing?Math.sin(Math.PI*Math.max(0,(cycle-.27)/.73))*8:0;
  const strideLift=Math.abs(stride),bob=strideLift*(run?5:2)+(healing?5:med?4:axe?6:dash?3:focus?7:bomb?4:0)*pulse;
  const yaw=heading*Math.PI/4,dx=Math.cos(yaw),dy=Math.sin(yaw);
  const swingAngle=-1.84+3.68*Math.min(1,Math.max(0,(t-.12)/.5));
  const swingPoint=r=>[6+Math.cos(swingAngle)*r,Math.sin(swingAngle)*r,53-bob+Math.cos(t*Math.PI)*9];
  const throwAngle=Math.min(1,t/.36)*2.95-1.42;
  const toss=[6+25*Math.sin(throwAngle),11,51-bob+23*Math.cos(throwAngle)];
  const freeRun=(run&&!act)||dash;
  let muzzle;
  
  const patient=!courts&&kind===11,doctor=!courts&&kind===12,nurse=!courts&&kind===13,janitor=!courts&&kind===14;
  const neighbor=courts&&z?neighbors[kind-5]:null;
  const tux=kind===18||kind===19,gown=kind===20||kind===21;
  const resident=courts&&!z;
  const skin=resident?[0xc1825d,0xe0a284,0xd89871,0x915639,0xb27150][kind]:z?0xb0ad81:[0xcc8862,0x9d603e,0xdba47d,0x855033,0xc89168][kind];
  const cloth=neighbor?neighbor.coat:courts?[0x178f88,0x786555,0xd64129,0x25466b,0x8658c1][kind]:coats[kind],pants=neighbor?neighbor.pants:patient?skin:nurse||janitor?cloth:z?0x393736:[0x253348,0x76512b,0x202332,0x172539,0x435775][kind],leather=0x30261f,steel=0x56616b,black=0x171e25,blood=0x8e1711;
  depth.fill(-999);
  function ball(x,y,h,r,color){
   if(down){
    if(upper)[x,y,h]=torso(x,y,h);
    h=Math.max(r,h);
   }
   if(roll||dead){
    const height=h-36;
    const fold=roll?Math.sin(t*Math.PI)**.48:0;
    const forward=x*(1-.3*fold)+fold*(height<0?10:-5);
    const vertical=height*(1-.52*fold);
    x=forward*tc+vertical*ts;
    h=36+vertical*tc-forward*ts-fold*12-(dead?26*Math.min(1,t*t*1.58):0);
    if(dead){h=Math.max(r,h);y+=t*Math.sin(height*.08)*4;}
   }
   const u=72+x*C-y*S,v=72+.81*(x*S+y*C)-.586*(h-30),d=.586*(x*S+y*C)+.81*h;
   for(let j=Math.max(0,Math.floor(v-r));j<=Math.min(size-1,v+r);j++){
    const b=j-v,rr=r*r-b*b;
    for(let i=Math.max(0,Math.floor(u-r));i<=Math.min(size-1,u+r);i++){
     const a=i-u,s=rr-a*a;if(s<=0)continue;
     const w=Math.sqrt(s),p=j*size+i;
     if(d+w<=depth[p])continue;
     depth[p]=d+w;pigment[p]=color;
     light[p]=.45+.78*Math.max(0,(-.46*a-.68*b+.57*w)/r)+.14*(1-w/r);
    }
   }
  }
  function rod(a,b,r,c,end=r){
   const steps=Math.ceil(Math.hypot(...a.map((x,i)=>x-b[i]))/Math.max(.75,r*.43))||1;
   for(let j=0;j<=steps;j++){
    const t=j/steps;
    ball(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t,r+(end-r)*t,c);
   }
  }
  const brace=ready&&!run?(pump?5:rifle?3:0):0;
  const h=55-bob-(runner?8:z?4:run?4:brace)-seat*26-plant*5-sag*14;
  const lean=seat*(-8+5*nod)+plant*11+13*sag+(runner?17:z?10:4)+brace+(act==='hurt'?-6:0)+(run?6*dx:0)+(healing?6:dash?12:med?9:focus?6:axe?5:0)*pulse-kick*3;
  const hip=36-bob-brace-seat*28,armPump=dash?16*Math.sin(t*2*Math.PI):stride*14;
  // Stock against the right shoulder, left hand on the pump or handguard.
  // Both hands meet in front of the sternum for a pistol.
  const len=nailer?15:pump?31:rifle?25:12;
  const grip=lean+(pump?14:rifle?12:27)-(long?2:5)*kick-(loading?(long?5:15)*pulse:0);
  const gun=h+(pump?1:rifle?6:4)+kick*2-(loading?9*pulse:focus?17*Math.max(0,1-3*t):0);
  const carry=[lean+12-armPump,13,h-12+stride*5];
  const origin=freeRun?(long?[lean+10,10,h-6+stride*2]:carry):[grip,pump?9:rifle?6:0,gun];
  const pitch=kick*(pump?7:rifle?3:6);
  const along=(n,up=0)=>[
   origin[0]+n*(freeRun?(long?.64:.76):1),
   origin[1]+n*(freeRun&&long?-.72:loading?-.42*pulse:0),
   origin[2]+n*(freeRun?(long?-.25:-.63):pitch/len)+up
  ];
  const chest=tux||kind===16?12:gown||kind===17?8.5:resident?[11,11,8,12,9][kind]:heavy?14:z?10:[9,13,8,11,9][kind];
  const sleeve=kind===15?7:gown?4.5:kind===17?5:resident?[6,5.7,4.6,6.1,5.3][kind]:z?5.9:[5.5,7.4,4.8,6.2,5.1][kind];
  const cuff=resident?[0xc4dbbc,0xf9eedf,0xffe4c2,0xcede55,0x684491][kind]:kind===0?0xecebdc:kind===1?0xe7f457:kind===2?0x151924:kind===3?0x1c2a44:0xc2aed6;
  const forearm=gown?pants:doctor||janitor||kind>=15||resident&&kind===4?cloth:z||kind===4||kind===2?skin:cloth;
  const shoe=kind===15?0xfff5df:kind>=16?0x201d28:neighbor&&(runner||kind===10)?neighbor.trim:patient?skin:nurse?0xe3f3eb:kind===2?0xf3eada:kind===4?0x50372d:leather;
  for(const side of [-1,1]){
   const foot=side*stride*(run?21:13)-(still&&ready&&!run?side*brace*1.55:0),lift=Math.max(0,Math.cos(phase)*side)*(run?17:7);
   const reach=foot*.54+5+(run?lift*.56:0),stance=side*(6+brace*.8+(focus||axe?6*pulse:0));
   const knee=[reach*dx,stance+reach*dy,21+lift*.62-bob*.41],ankle=[foot*dx,stance+foot*dy,5+lift];
   if(seated){
    const tuck=smooth((rise-(side<0?.13:.24))/.48);
    knee[0]=5+seat*11;knee[1]=side*(6+6*seat);
    knee[2]=21-(side<0?3:13)*seat+plant*3-3*sag;
    ankle[0]=(side<0?24:33)*(1-tuck);ankle[1]=side*(6+8*seat);
    ankle[2]=5;
   }
   if(down){
    const drop=smooth((fall-(side>0?.08:.18))/.34);
    const k=[5-9*drop+9*braceFall-18*settle,side*(6+5*drop),21-15*drop];
    const boot=[-21*drop-10*settle,side*(6+8*drop),5];
    rod([pelvisX,side*5,pelvisH],k,6,pants,5);
    rod(k,boot,4.7,pants,3.6);
    rod(boot,[boot[0]+7-13*drop,boot[1]+side*3*drop,4],4,leather);
    ball(k[0]+2,k[1],k[2],4,steel);continue;
   }
   if(roll){knee[0]+=14*pulse;ankle[0]+=8*pulse;}
   if(dash&&side===1){
    knee[0]+=18*pulse;knee[2]+=15*pulse;
    ankle[0]+=38*pulse;ankle[2]+=33*pulse;
   }
   rod([0,side*5,hip],knee,kind===1?7:kind===2?4.8:6,pants,kind===1?6:4.8);
   rod(knee,ankle,kind===1?5.8:4.7,z&&side>0&&kind<(courts?15:11)?skin:pants,kind===1?5:3.6);
   rod(ankle,[ankle[0]+7*dx,ankle[1]+7*dy,ankle[2]-1],kind===1?5:4,shoe);
   if(kind===1||kind===2){
    const band=knee.map((v,i)=>v*.36+ankle[i]*.64);
    ball(...band,kind===1?5.9:4.6,kind===1?cuff:cloth);
   }
   if(neighbor){
    if(kind===6)rod([0,side*10,hip],[knee[0],knee[1]+side*4,knee[2]],1.6,neighbor.trim);
    if(heavy||kind===8)rod(ankle,ankle.map((a,i)=>a*.6+knee[i]*.4),5.4,heavy?0x28282a:0x253b31);
    if(kind===10)rod([0,side*5,hip],knee,7,cloth,6);
    if(kind===15){
     rod([0,side*5,hip],knee,7.3,cloth,6.8);
     ball(ankle[0]+6*dx,ankle[1]+6*dy,ankle[2],5,shoe);
    }
   }
   ball(knee[0]+3,knee[1],knee[2],3.8,z?blood:steel);
  }
  if(gown){
   // Taper each pleat from the waist to a trailing, stride-driven hem.
   const ruby=kind===20,folds=ruby?[0x701632,0xb92343,0xdb4054]:[0x142960,0x2554ad,0x4586d1];
   const swish=stride*(runner?4:2.6),train=ruby?12:17;
   for(let j=0;j<16;j++){
    const a=j*Math.PI/8,u=Math.cos(a),v=Math.sin(a);
    const back=Math.max(0,-u),flare=1+back*.32;
    const waist=[u*6,v*6,hip-1];
    const hem=[u*14-back*train+seat*16,v*15*flare+swish,6+2*Math.sin(a*3+phase)+seat*2];
    rod(waist,hem,3.7,folds[j%2?0:j%4?1:2],5.1);
    if(j%2===0)ball(hem[0],hem[1],hem[2]+4,1.3,neighbor.trim);
   }
  }
  upper=down;
  rod([0,0,35-bob-27*seat],[lean,0,h],9,cloth,chest);
  rod([0,-8,35-bob-27*seat],[0,8,35-bob-27*seat],4,leather);
  for(const side of [-1,1]){
   const shoulder=[lean-(ready?side*brace:0),side*(chest+1),h],swing=side*stride*5;
   const attack=act==='strike',reload=act==='reload';
   const reach=z?(attack?21+12*pulse:20+swing):15+18*pulse;
   let hand=z?[lean+reach,side*12,h+swing-6-(doctor&&side===1?18:0)-(patient?7:0)]:[grip,side*2,gun-3];
   if(!z){
    if(axe&&courts)hand=side>0?toss:[lean+10,-12,h-8];
    else if(axe)hand=swingPoint(side>0?24:12);
    else if(healing){
     // Lift a dressing from the hip and press it against the opposite shoulder.
     const press=smooth(Math.min(t/.4,(1-t)/.3));
     hand=side>0?[lean+12,12-18*press,h-19+19*press]:[lean+11,-9,h-11+6*press];
     if(side>0){
      const [x,y,b]=hand;
      rod([x+3,y-3,b],[x+3,y+3,b],4,0xf9f5dc);
      rod([x+7,y-3,b],[x+7,y+3,b],1.2,0xd92c30);
      rod([x+7,y,b-3],[x+7,y,b+3],1.2,0xd92c30);
     }
    }
    else if(med)hand=side>0?[lean+8+22*pulse,19-38*t,h+6]:[lean+8,-16,h-6];
    else if(roll)hand=[lean+9,side*6,h+4];
    else if(bomb)hand=side>0?toss:[lean+16-12*pulse,-14,h-5];
    else if(freeRun&&!long)hand=side>0?carry:[lean+12+armPump,-13,h-9-stride*5];
    else if(attack)hand=[lean+reach,side*7,h+2];
    else if(reload&&side<0){
     const insert=pump?Math.abs(Math.sin(t*Math.PI*4)):pulse;
     hand=along(pump?6:rifle?4:0,-5-12*insert);
     hand[1]-=7*insert;
    }else if(long)hand=side>0?along(0,-4):along(pump?17-slide:13,-3);
    else hand=along(side>0?0:1,side>0?-4:-6);
   }
   if(dead)hand=[lean+reach*(1-t),side*(12+20*t),h-22*t];
   const elbow=[(lean+hand[0])*.5-(freeRun?10:0),side*(chest+4)+hand[1]*.3,(h+hand[2])*.5-9+swing*.25];
   if(seated){
    const extend=smooth((rise-(side>0?.53:.26))/.47);
    const palm=side>0?[7-10*plant,19,4]:[20,-10,19-15*sag];
    hand=hand.map((v,i)=>palm[i]+(v-palm[i])*extend);
    elbow[0]=(lean+hand[0])*.5-5*seat;elbow[1]=side*(15+4*seat);
    elbow[2]=Math.max(5,(h+hand[2])*.5-6*seat);
   }
   if(ready&&!freeRun&&!loading){
    elbow[1]=side>0?(pump?23:rifle?17:9):(pump?-11:rifle?-7:-9);
    elbow[2]+=long?(side>0?-3:-5):5;
    if(long&&side>0)elbow[0]-=8;
   }
   if(down){
    upper=false;
    const joint=torso(...shoulder),plant=smooth((fall-(side>0?.23:.32))/.38);
    const palm=[30-8*kneel+8*plant-12*settle+(side>0?6:-12)*settle,
     side*(3+15*plant-5*settle),4+50*(1-plant)-12*kneel*(1-plant)];
    const arm=[(joint[0]+palm[0])/2-6,side*(13+11*plant),Math.max(5,(joint[2]+palm[2])/2-8+7*plant-8*settle)];
    rod(joint,arm,sleeve,cloth,sleeve*.8);rod(arm,palm,4.5,forearm,3.3);
    ball(...palm,3.8,leather);ball(...joint,6.4,cloth);
    upper=true;continue;
   }
   rod(shoulder,elbow,heavy?8:sleeve,gown?skin:courts&&kind===12?0xf1eddd:cloth,sleeve*.8);
   rod(elbow,hand,kind===1?5.6:4.5,forearm,3.3);
   ball(...hand,3.8,janitor?0xffc332:nurse?0x4d93c9:z?blood:leather);
   if(janitor&&side===1){
    // A broken mop handle follows the grasp even during a fall.
    const [a,b,z0]=hand;
    rod([a-11,b+8,z0-20],[a+6,b+5,z0+14],1.45,0xcb903d);
    rod([a-7,b+7,z0-12],[a-4,b+7,z0-6],1.8,0x222734);
   }
   if(patient)ball(...hand.map((v,i)=>v*.77+elbow[i]*.23),4.6,0xf9f6f0);
   if(janitor)ball(...elbow,5.3,0xffcc39);
   ball(...shoulder,heavy?9:sleeve+.6,gown?skin:courts&&kind===12?0xf1eddd:cloth);
   if(!z){
    const trim=shoulder.map((v,i)=>v*.34+elbow[i]*.66);
    ball(...trim,sleeve+.15,cuff);
    if(kind===3)rod([lean-4,side*11,h+5],[lean+3,side*11,h+5],2,0x141d2a);
    if(kind===0)ball(lean,side*13,h+4,3.3,0xf9f5ec);
   }else{
    if(neighbor){
     const band=shoulder.map((n,i)=>n*.42+elbow[i]*.58);
     if(kind<15)ball(...band,heavy?7.5:6,neighbor.trim);
     else{
      const wrist=hand.map((n,i)=>n*.75+elbow[i]*.25);
      ball(...wrist,kind===15?5.3:4.1,gown?neighbor.trim:0xfff3da);
      if(tux)ball(wrist[0],wrist[1]+side*4,wrist[2]+1,1.45,0xe8b451);
      if(kind===16&&side<0){
       // The leather document case swings with the reaching wrist.
       const [a,b,d]=hand;
       const edge=(u,v)=>[a+u*.83+v*.62,b-7+u*.56-v*.48,d-6-v*.84];
       for(const k of [-4,4])rod([a+k*.83,b-2+k*.56,d],edge(k,0),1.25,leather);
       rod([a-3.3,b-4.2,d],[a+3.3,b+.2,d],1.3,leather);
       for(let j=0;j<5;j++)rod(edge(-9,j*2.5),edge(9,j*2.5),2.5,j?0x824526:0xbc7440);
       for(const k of [-6,6]){
        const [u,v,w]=edge(k,3);
        ball(u+1.5,v-1.6,w+1.2,1.6,0xffcb71);
       }
      }
     }
     if(kind===12&&side<0){
      // A silver tray follows the reaching hand through every pose.
      const [a,b,d]=hand;
      ball(a,b-5,d+2,6,steel);
      for(let j=0;j<28;j++){
       const r=j*Math.PI/14;
       ball(a+9*Math.cos(r),b-6+9*Math.sin(r),d+4,1.5,0xe6e7da);
      }
      ball(a,b-6,d+5,8,0x939fab);
      ball(a,b-6,d+13,2.4,0xe9ba64);
     }
     if(heavy||kind===9||kind===14)ball(...hand,4.6,0x28272a);
    }
    ball(lean+1,side*8,h+6,4,blood);
    for(let i=0;i<4;i++)rod([hand[0],hand[1]+i-2,hand[2]],[hand[0]+6-i*.4,hand[1]+i*2-3,hand[2]-1],.94,skin);
   }
  }
  if(neighbor){
   const {trim}=neighbor;
   if(tux){
    const ivory=kind===19,satin=ivory?0x242032:0x55596c;
    // Starched shirt, peak lapels, bow tie and a rose on the left lapel.
    rod([lean+9,0,h+4],[lean+9,0,h-12],6.6,0xfff8eb,2.8);
    for(const d of [-1,1]){
     rod([lean-4,d*9,h+6],[lean+7,d*8,h+4],2.7,satin);
     rod([lean+8,d*9,h+4],[lean+10,d*2,h-10],3.3,satin,1.7);
     rod([lean+11,0,h+1],[lean+13,d*5,h+2],1.6,ivory?0x75162e:0x12121b,3);
     if(!ivory)rod([-4,d*6,hip],[-15,d*10+stride*3,hip-17],5.5,cloth,2.7);
    }
    ball(lean+14,0,h+1,2,0x171522);
    for(let j=0;j<3;j++)ball(lean+14-j,0,h-3-j*3,1.1,black);
    rod([lean+6,-13,h+6],[lean+10,-9,h],2,0x357354);
    ball(lean+7,-12,h+6,3.3,ivory?0xad1b29:0xde2349);
    ball(lean+8,-13,h+8,1.8,0xff6b77);
   }else if(gown){
    // Off-shoulder satin, a jeweled waist and a draped necklace.
    for(const d of [-1,1]){
     rod([lean-6,d*10,h+3],[lean+8,d*11,h],3.6,cloth);
     rod([lean+8,d*11,h],[lean+10,0,h-5],2.6,cloth);
     rod([lean-5,d*7,h-12],[lean+7,d*6,h-12],1.8,trim);
    }
    for(let j=-5;j<=5;j++)ball(lean+10,j*1.65,h-2+j*j*.26,1.4,trim);
    ball(lean+12,0,h-3,2,kind===20?0xffebb0:0x78ddff);
    if(kind===21){
     for(let j=-4;j<=4;j++)ball(lean-5,j*3.3,h+4-Math.abs(j),4.2,0xcddef1);
    }else{
     for(let j=0;j<5;j++)ball(lean+3,12+3*Math.sin(j*1.26),h+4+3*Math.cos(j*1.26),2.7,0xed3550);
     ball(lean+4,12,h+5,2.4,trim);
    }
   }else if(kind===15){
    // Terry-cloth shawl collar, wrap front and loosely knotted sash.
    for(const d of [-1,1]){
     rod([lean-4,d*8,h+5],[lean+9,d*7,h+2],3.6,trim);
     rod([lean+9,d*7,h+2],[lean+8,-d*2,h-10],2.5,trim);
     rod([lean-7,d*6,h-13],[lean+7,d*6,h-13],2,trim);
    }
    rod([lean+7,-7,h-13],[lean+7,7,h-13],2.4,trim);
    ball(lean+8,6,h-13,3.4,trim);
    rod([lean+8,6,h-13],[lean+6,11,h-23],2.1,trim);
   }else if(kind===16||kind===17){
    const man=kind===16,lapel=man?0x62759b:0xd16880;
    rod([lean+7,0,h+4],[lean+9,0,h-10],5.8,0xfff6e6,1.5);
    for(const d of [-1,1]){
     rod([lean-3,d*8,h+6],[lean+8,d*8,h+3],2.4,lapel);
     rod([lean+8,d*8,h+3],[lean+10,d*2,h-10],2.9,lapel,1.5);
     rod([lean+9,d*7,h+4],[lean+10,d*2,h],1.9,0xfff9eb);
    }
    if(man){
     ball(lean+12,0,h,2.8,trim);
     rod([lean+12,0,h],[lean+10,4+stride*3,h-15],1.8,trim,2.5);
     rod([lean+8,-11,h],[lean+8,-7,h+1],1.4,0xfaf7e7);
    }else{
     for(let j=-3;j<=3;j++)ball(lean+11,j*1.65,h-3+j*j*.45,1.2,0xffedcf);
     ball(lean+6,-10,h+4,2.7,trim);
     rod([lean+1,10,h+7],[lean-10,15,h-9],1.6,0x38273b);
     rod([lean-10,15,h-9],[lean+3,13,h+5],1.3,trim);
     for(let j=0;j<3;j++)rod([lean-13,15,h-8-j*3],[lean-1,15,h-8-j*3],3.4,j?0x352336:0x552d46);
     ball(lean-7,18,h-9,1.9,trim);
    }
   }else if(kind===11){
    // Tartan golf bag slung diagonally across the back, with three irons.
    rod([lean-7,-10,h-18],[lean-14,9,h+4],6,0x28483d);
    for(const j of [0,1,2]){
     const a=lean-9-j*2,b=-6+j*6,k=h-14+j*7;
     rod([a,b-3,k+3],[a,b+3,k-3],4.6,j===1?0xa13229:trim);
    }
    for(let j=-1;j<=1;j++){
     const tip=[lean-19+j*4,16+j*3,h+17-j*j*4];
     rod([lean-14,9,h+4],tip,1.25,0xb3bab2);
     rod(tip,[tip[0]-4,tip[1]+2,tip[2]+1],2.1,0xe0e2dc,2.7);
    }
    for(const d of [-1,1])rod([lean+2,d*7,h+7],[lean+10,d*2,h],2.3,trim);
   }else if(kind===12){
    // Formal vest, white shirtfront, bow tie and folded service cloth.
    rod([lean+10,0,h+3],[lean+10,0,h-9],4,0xfff2d3,1);
    for(const d of [-1,1]){
     rod([lean+5,d*7,h+5],[lean+10,d*3,h-4],2.6,black);
     rod([lean+13,0,h+3],[lean+13,d*4,h+3],1.7,0xcc2132,3);
    }
    rod([lean-10,-8,h-8],[lean-10,8,h-8],2,0xa73c34);
    rod([lean-2,12,h+5],[lean-6,14,h-12],3.3,trim);
   }else if(kind===13){
    // Double-breasted jacket, check apron ties and red neckerchief.
    for(const side of [-1,1]){
     rod([lean-5,side*7,h+5],[lean+9,side*4,h+2],3,trim);
     for(let j=0;j<3;j++)ball(lean+10-j*1.8,side*4,h-2-j*4,1.55,black);
    }
    rod([lean-9,-10,h-12],[lean-9,10,h-12],2.6,black);
    rod([lean-12,0,h-11],[lean-16,6,h-19],2.5,0x8a2324,1);
    ball(lean+12,0,h,2.9,trim);
   }else if(kind===14){
    // Crossed overall straps, tool roll and a hooked pipe wrench.
    for(const d of [-1,1]){
     rod([lean-10,d*8,h-11],[lean-8,-d*7,h+6],2.6,trim);
     rod([lean-8,d*7,h+6],[lean+9,d*6,h+1],2.6,trim);
     ball(lean+10,d*6,h+1,1.8,steel);
    }
    rod([lean-13,-9,h-9],[lean-13,9,h-9],4,leather);
    for(const j of [-6,0,6])rod([lean-16,j,h-10],[lean-16,j,h-4],1.7,0xcf8943);
    rod([lean-3,16,h-16],[lean-10,16,h+10],2.3,0xd84922);
    rod([lean-10,16,h+9],[lean-15,16,h+9],2.6,steel);
    rod([lean-15,16,h+9],[lean-15,16,h+15],2.4,steel);
    rod([lean-15,16,h+15],[lean-9,16,h+15],2,0xa7adb0);
   }else if(kind===5){
    // Post bag at the left hip, envelopes under the flap.
    rod([lean-5,10,h+6],[lean+9,-9,h-9],2.6,0x513124);
    rod([lean-5,-14,h-12],[lean+6,-14,h-12],6.5,0x81412a);
    rod([lean-6,-15,h-7],[lean+4,-15,h-7],3,0xc17b42);
    rod([lean-5,-16,h-4],[lean+1,-16,h-4],1.9,0xffedcd);
   }else if(runner){
    for(const side of [-1,1]){
     rod([lean-7,side*7,h+4],[lean+10,side*6,h+4],1.7,trim);
     rod([lean-9,side*7,h],[lean-11,0,h-10],2,trim);
    }
   }else if(heavy){
    for(const side of [-1,1]){
     const y=side*9;
     rod([lean-12,y,h-7],[lean-6,y,h+9],3.2,trim);
     rod([lean-6,y,h+9],[lean+9,y,h+7],3.2,trim);
     rod([lean+9,y,h+7],[lean+11,y,h-7],3.2,trim);
     ball(lean-5,side*16,h+4,6.8,0x34373c);
    }
    rod([lean-10,-11,h-7],[lean-10,11,h-7],2.4,trim);
   }else if(kind===8){
    for(const side of [-1,1])rod([lean-8,side*6,h+5],[lean+9,side*6,h+4],2.4,pants);
    rod([lean+9,-5,h],[lean+9,5,h],4,pants);
    // Rolled hose on the back.
    for(let i=0;i<30;i++)ball(lean-10,8*Math.cos(i*.21),h-4+8*Math.sin(i*.21),2.3,0x99bb51);
   }else if(kind===9){
    rod([lean-9,-10,h+3],[lean-9,10,h+3],2.2,trim);
    rod([lean+9,3,h+1],[lean+9,9,h+1],2,0xf6e1b0);
    rod([lean-4,12,h-15],[lean+5,12,h-15],4,leather);
    rod([lean,14,h-12],[lean-6,15,h+2],2,steel);
    for(const d of [-1,1])ball(lean-6+d*2,15,h+3,2.3,0xbcc7cb);
   }else{
    for(const side of [-1,1])rod([lean-6,side*8,h+5],[lean+10,-side*2,h-8],3,trim);
    rod([lean+6,-9,h-12],[lean+6,9,h-12],2.6,trim);
    rod([lean+7,6,h-12],[lean+10,12,h-23],2.3,trim);
   }
  }
  if(patient||doctor){
   // Split coat tails and a loose patterned gown move with the hips.
   for(const s of [-1,1]){
    rod([lean*.7,s*5,h-5],[stride*s*3,s*6,hip-8],6.8,cloth,7.6);
    if(patient){
     for(let j=0;j<3;j++)ball(lean*.65+6,s*5,h-5-j*7,1.45,0x42768a);
     rod([lean-10,0,h-5],[-9,0,hip-7],1.6,0x4a747b);
    }else{
     rod([lean+6,s*7,h+5],[lean+10,s*2,h-7],2.4,0xc1d1d8);
     rod([lean+3,s*9,h+6],[lean+11,s*3,h-10],1.5,0x182e3d);
    }
   }
   if(doctor){
    rod([lean-5,-9,h+5],[lean-10,0,h+5],1.8,0x203948);
    rod([lean-10,0,h+5],[lean-5,9,h+5],1.8,0x203948);
    ball(lean+11,3,h-10,3,0x5f8797);
    rod([lean+9,-7,h-4],[lean+9,-7,h-10],2.2,0x1576b0);
   }
  }
  if(nurse){
   rod([lean-8,-5,h],[lean-10,5,h-4],2,0xcbeeed);
   ball(lean+8,6,h-4,3,0xf4ffff);
  }
  if(janitor){
   for(const s of [-1,1]){
    rod([lean-7,s*6,h+5],[-9,s*6,hip],2,0xd2f54a);
    rod([lean+7,s*6,h+5],[9,s*6,hip],2,0xd2f54a);
   }
   for(let i=0;i<3;i++)rod([0,12+i,hip],[0,14+i,hip-8+i],1.1,0xe5bd64);
  }
  if(!z){
   // Role-specific equipment stays attached to the torso through every pose.
   const back=lean-chest;
   if(courts){
    // Apron ties, lapels, bag straps and reflective webbing wrap over the shoulders.
    const strap=[0xf3d6a4,0xa2846c,black,0xe2ed66,0x39bdc2][kind];
    for(const side of [-1,1]){
     const y=side*(kind===3?10:8);
     rod([back,y,h],[lean-3,y,h+7],2.1,strap);
     rod([lean-3,y,h+7],[lean+7,y,h+5],2.1,strap);
     rod([lean+7,y,h+5],[lean+chest,kind===1?0:y,h-7],2.1,strap);
    }
    if(kind===0){
     rod([lean+10,0,h],[9,0,h-16],7,0xf0d19e);
     rod([9,-8,h-14],[9,8,h-14],3,0xcf7848);
     for(const side of [-1,1])rod([back,side*9,h-11],[back-2,0,h-7],1.8,strap);
     for(const y of [-3,0,3])ball(lean+16,y,h-4+Math.abs(y),1.8,0xaf4652);
    }else if(kind===1){
     for(const side of [-1,1]){
      rod([lean+8,side*6,h+5],[lean+12,0,h-6],2.8,0xffefce);
      rod([lean+6,side*8,h+4],[lean+12,side*2,h-10],2.5,0x503e36,1);
     }
     rod([lean+14,0,h+1],[lean+12,0,h-14],2.6,0x862533,1.6);
    }else if(kind===2){
     // Insulated delivery box with a piped lid and a pizza slice.
     for(let j=0;j<4;j++)rod([back-7,-10,h+2-j*5],[back-7,10,h+2-j*5],5,j===1?black:0xb52120);
     rod([back-10,-11,h+5],[back-10,11,h+5],2,0xf45834);
     rod([back-12,0,h+1],[back-12,0,h-9],5,0xffc44c,1);
     ball(back-16,1,h,1.6,0xac2421);
    }else if(kind===3){
     rod([back,-7,h-4],[back,7,h-4],5,0x17273c);
     rod([back-4,-9,h-4],[back-4,9,h-4],2,strap);
     ball(lean+12,-6,h,3,0xffc454);
     rod([lean+7,12,h+3],[lean+11,12,h-3],3.4,black);
     rod([lean+7,12,h+3],[lean+5,12,h+12],1,steel);
    }else{
     rod([back,-9,h+4],[back,9,h+4],5,0x633985);
     // Priya's expanded pack with a teal flap and three brass cartridge loops.
     rod([back-5,0,h-13],[back-5,0,h+3],9,0x253352);
     rod([back-11,-6,h+2],[back-11,6,h+2],4,0x53cdd6);
     for(const y of [-5,0,5])rod([back-14,y,h-10],[back-14,y,h-4],1.9,0xf1bc54);
    }
   }else if(kind===0){
    // Trauma bag with white cross across the top and rear flap.
    rod([back-3,-6,h-3],[back-3,6,h-3],7,0x9c1e1e);
    rod([back-4,-6,h],[back-4,6,h],5.7,0xef3824);
    for(const y of [-7,7])rod([back,y,h+3],[lean+3,y,h+6],2.1,black);
    rod([back-9,0,h+1],[back+1,0,h+6],1.9,0xfff8ef);
    rod([back-5,-5,h+5],[back-5,5,h+5],1.9,0xfff8ef);
    rod([back-10,0,h-7],[back-10,0,h+1],1.8,0xffffff);
    rod([back-10,-5,h-3],[back-10,5,h-3],1.8,0xffffff);
   }else if(kind===1){
    // Broad turnout coat, reflective tape and a clipped rescue axe.
    rod([-3,-9,34-bob],[-3,9,34-bob],6,0x9f5421);
    for(const side of [-1,1]){
     rod([back,side*8,h+2],[lean+4,side*9,h+9],2.7,black);
     rod([back,side*8,h+4],[lean+4,side*9,h+11],1.45,cuff);
    }
    rod([back,-10,h-4],[back,10,h-4],2.4,cuff);
    if(!axe){
     rod([back-4,-17,h+11],[back-4,17,h-17],2.2,0x7d3016);
     rod([back-4,-20,h+7],[back-4,-11,h+16],3.6,0xd3391c,5);
     rod([back-5,-14,h+18],[back-4,-8,h+13],1.6,0xe9e5cc);
    }
   }else if(kind===2){
    // Cross-body courier pouch and a streaming neck scarf.
    rod([lean+1,-9,h+7],[back-3,-8,h+3],2.5,black);
    rod([back-3,-8,h+3],[-9,11,36-bob],2.7,black);
    rod([-8,10,36-bob],[1,13,38-bob],5,0x8a4521);
    rod([-8,10,40-bob],[1,13,42-bob],2,0xe0a753);
    rod([lean,-8,h+6],[lean,8,h+6],4,0xff6433);
    for(const side of [-1,1]){
     rod([lean-5,4,h+7],[lean-18,side*6,h+5+stride*3],3.8,0xe34b20,3);
     rod([lean-18,side*6,h+5+stride*3],[lean-27-4*side,side*9+stride*6,h+(run?5:-6)],3,0xff7b32,1);
    }
   }else if(kind===3){
    // Ballistic vest, gold badge, radio and duty belt.
    rod([0,0,39-bob],[lean,0,h-1],11,0x182333,12);
    for(const y of [-8,8]){
     rod([back,y,h],[lean+5,y,h+5],3,0x121923);
     ball(-1,y*1.45,35-bob,4.7,black);
    }
    for(let j=0;j<3;j++)rod([back,-7,h-j*4],[back,7,h-j*4],1.6,0x435164);
    ball(lean+9,-6,h+3,3.7,0xf6be43);
    rod([lean-6,12,h],[lean-6,12,h+8],3.4,black);
    rod([lean-6,12,h+8],[lean-9,12,h+19],1.1,steel);
    ball(lean-6,12,h+9,1.4,0x6affad);
   }else{
    // Oversized hood, tool belt, wrench and insulated screwdrivers.
    for(const side of [-1,1])rod([back-3,0,h-4],[lean,side*9,h+6],5.3,0x553283);
    rod([back-6,-6,h],[back-6,6,h],4,0x9865ce);
    rod([-8,-10,37-bob],[-7,10,37-bob],4,0x754127);
    rod([-7,-13,33-bob],[lean-9,-14,h+5],2.1,0xa8bbc6);
    for(const i of [-1,1])rod([lean-9,-14,h+5],[lean-10+i*3,-14,h+10],1.9,0xd5e0de);
    for(let i=0;i<3;i++)rod([-7+i*4,12,36-bob],[-10+i*5,14,47-bob],1.8,[0xf6432d,0xffce46,0x6ac9fb][i]);
   }
   if(down){
    // The weapon drops alongside the survivor as their hands hit the ground.
    upper=false;
    const drop=smooth(fall/.49),base=29-21*drop,y=18*drop,height=55-52*drop;
    rod([base,y,height],[base+len,y+6*drop,height],2.3,black);
    rod([base,y,height],[base-2,y+6*drop,height-6*(1-drop)],2.6,steel);
    if(long)rod([base-14,y-4*drop,height],[base,y,height],3.4,pump?0x844426:black);
    upper=true;
   }else if(axe&&courts){
    if(t<.31){
     const [x,y,z]=toss;
     rod(toss,[x,y,z+21],2.5,0x16cab6);
     rod([x-4,y,z+19],[x+8,y,z+19],4.5,0xeb772c);
     rod([x+9,y,z+12],[x+9,y,z+25],2,0xffedbd);
    }
   }else if(axe){
    rod(swingPoint(1),swingPoint(48),2.3,0x9e5d28);
    const tip=swingPoint(45),u=-Math.sin(swingAngle),v=Math.cos(swingAngle);
    const blade=(n,k)=>[tip[0]+u*n,tip[1]+v*n,tip[2]+k];
    rod(blade(-4,0),blade(7,0),4,0xb33318,7);
    rod(blade(11,-6),blade(11,6),2,0xe6e7da);
   }else if(healing){
    // The dressing is drawn with the hand instead of a weapon.
   }else if(med){
    if(t<.36)for(let j=-2;j<=2;j++){
     const x=lean+8+22*pulse,y=19-38*t;
     rod([x,y,h+6],[x+13,y+j*4,h+7],1.4,0xe1efef);
    }
   }else if(roll){
    rod([lean+9,-8,h+3],[lean+9,12,h+4],2.7,black);
   }else if(bomb){
    if(t<.34){
     rod(toss,[toss[0],toss[1],toss[2]+10],3.6,steel);
     ball(toss[0],toss[1],toss[2]+12,2.8,0xff7222);
    }
   }else if(act==='strike'){
    rod([lean+11+18*pulse,-7,h+3],[lean+16+18*pulse,7,h+3],2.8,steel);
   }else{
    if(nailer){
     rod(along(-4),along(8),4.7,0xfbc132);
     rod(along(8),along(len),2.2,black);
     rod(along(9),along(4,-10),2.8,steel);
     rod(along(0,-9),along(6,-9),2.3,black);
    }else if(long){
     const stock=focus?0x222930:pump?0x844426:0x293336;
     rod(along(-15,-2),along(-5,0),4.6,stock,2.9);
     rod(along(-15,-5),along(-15,1),2.4,black);
     rod(along(-4),along(7),3,black);
     rod(along(5),along(len),1.85,steel);
     if(pump){
      rod(along(5,-3),along(25,-3),1.8,black);
      rod(along(12-slide,-2),along(22-slide,-2),3.3,focus?0x414b51:0xad6430);
      for(let i=13;i<23;i+=3)ball(...along(i-slide,-2),3.45,focus?0x202328:0x6e381d);
      ball(...along(len-2,2),1.15,0xe28347);
      if(loading)rod(along(5,-7),along(10,-7),1.8,0xc83d22);
     }else{
      rod(along(6),along(18),3,0x38474a);
      rod(along(4,-1),along(5,-10),2.8,black);
      rod(along(-2,4),along(4,4),2.5,steel);
      ball(...along(4,4),1.8,0x739e95);
      rod(along(22),along(25),2.45,black);
     }
    }else{
     rod(along(-2),along(len),2.5,black);
     rod(along(-1,2),along(len-2,2),1.65,steel);
     rod(along(0),along(-1,-7),2.2,black);
     ball(...along(len-2,3),.9,0xe5c384);
    }
    ball(...along(len),2,black);
    const [mx,my,mz]=along(len+1);
    muzzle={x:(mx*C-my*S)/48,y:(.81*(mx*S+my*C)-.586*(mz-30))/48,angle:Math.atan2(.81*S-.586*pitch/len,C)};
   }
  }
  const x=lean+(z?8:ready&&long?6:3)+nod*2,top=h+12-(ready&&rifle?3:0)-nod*9-4*sag;
  ball(x,0,top,8.2,skin);
  ball(x+5,0,top-4,5.6,z?blood:skin);
  for(const s of [-1,1]){ball(x+7,s*3,top+1,1.9,black);if(z&&nod<.65)ball(x+8,s*3,top+1,1,0xffd49a);}
  ball(x+8,0,top-1,1.8,skin);
  const hair=[0x5f301b,0x382319,0x18161c,0x251b14,0x71351f][kind]||leather;
  if(neighbor){
   const {trim}=neighbor;
   if(kind===18){
    // Silk top hat with a champagne band.
    for(let i=0;i<32;i++)ball(x-1+11*Math.cos(i*.19635),11*Math.sin(i*.19635),top+6,1.9,0x191927);
    rod([x-1,0,top+8],[x-3,0,top+15],9,0x242335,9.6);
    for(let i=0;i<28;i++)ball(x-2+9*Math.cos(i*.2244),9*Math.sin(i*.2244),top+11,1.5,0xd9b467);
    ball(x-3,0,top+16,9.3,0x333449);
   }else if(kind===19){
    for(let j=-2;j<=2;j++)rod([x+5,j*3,top+9-j*j],[x-8,j*3+2,top+6],3.8,j%2?0x302027:0x51332c);
    for(const d of [-1,1])rod([x+9,0,top-2],[x+9,d*6,top-4],2.1,0x322029,.9);
   }else if(gown){
    const ruby=kind===20,hairColor=ruby?0x321d2a:0xc58a48;
    ball(x-4,0,top+5,9.5,hairColor);
    for(const d of [-1,1]){
     rod([x+4,0,top+10],[x-5,d*7,top+4],4,ruby?0x572636:0xe4af62);
     rod([x,d*8,top+1],[x,d*9,top-4],1.2,trim,2.1);
    }
    if(ruby){
     for(let j=0;j<6;j++)ball(x-10+5*Math.cos(j*1.05),6*Math.sin(j*1.05),top+11,4.4,hairColor);
     for(let j=0;j<5;j++)ball(x-8+3*Math.cos(j*1.26),6+3*Math.sin(j*1.26),top+14,2.8,0xe12546);
     ball(x-8,6,top+16,2.2,trim);
    }else{
     for(let j=-2;j<=2;j++)rod([x-7,j*3,top+6],[x-16,j*4,top-5+stride*2],3.7,j%2?0xb77734:hairColor);
     for(let j=-3;j<=3;j++)ball(x+2-j*j*.48,j*2.7,top+15-Math.abs(j)*1.7,2.1,trim);
     ball(x+3,0,top+16,2.4,0x5ccfff);
    }
   }else if(kind===15){
    // Layered towel twist, with a contrasting spa stripe.
    ball(x-3,0,top+7,10.2,trim);
    for(let j=-2;j<=2;j++)rod([x+6-j*j,j*3,top+6],[x-6,j*3,top+12-j*j],3.6,j===1?0x66b7b0:trim);
    rod([x+3,-7,top+7],[x+4,5,top+13],3.9,0xfffcf0);
    ball(x+4,4,top+14,4.4,trim);
   }else if(kind===16){
    // Swept-back silver hair and square dark rims.
    for(let j=-2;j<=2;j++)rod([x+4,j*3,top+7-j*j],[x-8,j*3+1,top+8-j*j],3.8,j%2?0x93969b:0xa9acaf);
    for(const d of [-1,1]){
     ball(x-2,d*7,top+3,3.3,0xd9d6c6);
     rod([x+9,0,top+3],[x+9,d*6,top+3],1.15,black);
     rod([x+9,d*6,top+3],[x+9,d*6,top],1.1,black);
    }
   }else if(kind===17){
    ball(x-4,0,top+5,9.3,0x612c24);
    for(const d of [-1,1]){
     rod([x+4,0,top+9],[x-5,d*7,top+4],4.1,0x8e442a);
     ball(x+1,d*8,top-1,1.9,trim);
    }
    ball(x-10,0,top+11,5,trim);
    ball(x-13,0,top+14,7.4,0x81371e);
    rod([x-11,-4,top+18],[x-15,4,top+18],2.3,0xa75732);
   }else if(kind===11){
    ball(x-3,0,top+5,8.7,0x705439);
    for(let j=0;j<30;j++)ball(x+8*Math.cos(j*.21),8*Math.sin(j*.21),top+6,2.3,trim);
    for(let j=0;j<4;j++)rod([x+6+j*2,-7,top+5],[x+6+j*2,7,top+5],2,j===3?trim:0x107350);
   }else if(kind===12){
    for(let j=-2;j<=2;j++)rod([x+4,j*3,top+10-Math.abs(j)*2],[x-9,j*3+1,top+4],3.6,j%2?0x261d24:0x382c2c);
    for(const d of [-1,1])rod([x+9,0,top-3],[x+9,d*5,top-4],1.7,black,.6);
   }else if(kind===13){
    rod([x-2,0,top+5],[x-3,0,top+15],9,0xddd6bf,10);
    for(let i=0;i<7;i++){
     const a=i*Math.PI*2/7;
     ball(x-3+7*Math.cos(a),7*Math.sin(a),top+17,6.2,i%2?0xfff6df:0xebe5d7);
    }
    ball(x-3,0,top+19,7,0xfff9ef);
    ball(x+3,-8,top+17,2.5,0x99322b);
   }else if(kind===14){
    ball(x-2,0,top+6,10.2,0x157e90);
    rod([x+8,-7,top+4],[x+8,7,top+4],3,0x1997a3);
    rod([x-9,0,top+13],[x+5,0,top+14],2.5,0x60c5c7);
    for(const d of [-1,1])ball(x,d*10,top+2,4.1,0x323945);
    ball(x+8,0,top+9,5,black);
    ball(x+10,0,top+10,3.7,0xffe989);
    ball(x+12,0,top+11,2.4,0xfffee0);
   }else if(kind===5){
    ball(x-1,0,top+5,9,0x253656);
    rod([x+9,-6,top+4],[x+9,6,top+4],3,0x4676ac);
    rod([x+6,-3,top+10],[x+6,3,top+10],1.7,trim);
   }else if(runner){
    ball(x-3,0,top+5,8.2,0x261f2b);
    rod([x-8,0,top+10],[x-19,3*stride,top+9+3*stride],4.4,0x291a24,2);
    rod([x+6,-6,top+5],[x+6,6,top+5],2,trim);
    for(const side of [-1,1])ball(x,side*8,top+1,3.2,trim);
   }else if(heavy){
    ball(x-1,0,top+6,10.6,0xffb121);
    rod([x+8,-8,top+5],[x+8,8,top+5],3.3,0xffcf41);
    rod([x-8,0,top+13],[x+6,0,top+14],3,0xffdf67);
    for(const side of [-1,1])ball(x,side*10,top,4.6,0x292c32);
   }else if(kind===8){
    for(let i=0;i<36;i++)ball(x+11*Math.cos(i*.175),11*Math.sin(i*.175),top+5,3.4,trim);
    ball(x,0,top+7,9.4,0xd69a43);
    rod([x+7,-6,top+9],[x+7,6,top+9],2,0x603625);
   }else if(kind===9){
    ball(x-2,0,top+4,8.1,0x382b23);
    for(const side of [-1,1]){
     ball(x+4,side*4,top+8,4.4,black);
     ball(x+5,side*4,top+10,3,0x85bde1);
    }
    rod([x-6,-7,top+4],[x-6,7,top+4],2.6,trim);
   }else{
    ball(x-3,0,top+4,8.7,0xb9ac9f);
    for(let i=-1;i<=1;i++)rod([x-7,i*6,top+9],[x+5,i*6,top+10],3.5,i?0xf0849c:0x81cbd6);
   }
   // The same pale eyes and damaged jaw distinguish the infected from survivors.
   for(const side of [-1,1])ball(x+8,side*3,top+1,1.4,0xffda88);
   ball(x+10,-1,top-5,2.6,blood);
  }else if(courts){
   const locks=[0x39221e,0xbcb8b5,0x211b20,0x201925,0x281e29][kind];
   ball(x-3,0,top+4,8.6,locks);
   for(const side of [-1,1]){
    ball(x,side*7.5,top,2,skin);
    rod([x+7,side*1.5,top+3],[x+6,side*5,top+3.6],1.1,locks,.7);
    if(kind===0||kind===4)ball(x,side*8.5,top-2,1.5,0xffc35c);
    if(kind===1||kind===4){
     const frame=kind===1?black:0xeaba77;
     rod([x,side*8,top+1],[x+8,side*6,top+1],.95,frame);
     ball(x+8,side*3.4,top+1,3.2,frame);
     ball(x+9,side*3.4,top+1,2.4,0x344554);
     ball(x+10,side*3,top+2.3,.9,0xc4e4ed);
    }
   }
   if(kind===0){
    // Loose curls around a high bun.
    ball(x-9,0,top+11,7,locks);
    rod([x-11,-6,top+9],[x-11,6,top+9],2.3,0xdf9957);
    for(let i=0;i<11;i++){
     const a=i*.54;
     ball(x-2+7*Math.cos(a),9*Math.sin(a),top+6+1.5*Math.sin(3*a),3.6,i%2?locks:0x543329);
     ball(x-9+5*Math.cos(a),5*Math.sin(a),top+13,3.1,i%2?0x472922:locks);
    }
   }else if(kind===1){
    for(let j=-2;j<=2;j++){
     const lift=11-Math.abs(j)*2;
     rod([x+4-Math.abs(j),j*3,top+lift],[x-9+Math.abs(j),j*3+2,top+4],3.3,j%2?0xb0a9a2:0xddd8cc,1.6);
    }
    for(const side of [-1,1]){
     rod([x+9,0,top-3],[x+8,side*4,top-4],1.6,0xe2dbce,1);
     rod([x-6,side*6,top+5],[x,side*7,top],3,locks,1.5);
    }
    ball(x+7,0,top-7,3.4,0xd3cfc6);
   }else if(kind===2){
    ball(x,0,top+6,9.5,0xc92126);
    for(let j=0;j<4;j++)rod([x+6+j*2,-7,top+5],[x+6+j*2,7,top+5],2,0xe63828);
    ball(x,0,top+15,1.5,0x891c25);
    rod([x+6,0,top+14],[x+9,0,top+9],1,0xffd154,3.4);
    ball(x+11,0,top+10,1.2,0xad191a);
   }else if(kind===3){
    // Cornrows gather into a ponytail that swings with the stride.
    for(let j=-2;j<=2;j++){
     rod([x+4,j*3.4,top+8-Math.abs(j)],[x-3,j*3,top+12-Math.abs(j)],2,locks);
     rod([x-3,j*3,top+12-Math.abs(j)],[x-11,0,top+9],2,0x342732);
     for(let i=0;i<9-Math.abs(j);i++){
      const sway=j*(1+i*.48)+stride*i*.6;
      ball(x-12-1.65*i,sway,top+11-i*i*.42+(i%2)-Math.abs(j),2.4,j%2?locks:0x44313c);
     }
    }
    ball(x-11,0,top+10,4.4,black);
   }else{
    for(const side of [-1,1]){
     rod([x+3,0,top+10],[x-3,side*7,top+4],4,locks);
     for(let i=0;i<9;i++)ball(x-3+i*1.6,side*(8+i*.95+(i%2)),top+3-i*2.6,3.4-i*.13,i%2?locks:0x3b2936);
     ball(x+9,side*15,top-16,2.8,0x36d2ca);
    }
   }
  }else if(!z||kind===8||runner){
   ball(x-2,0,top+3,8.1,hair);
   if(kind===0){
    ball(x-8,0,top+9,6.6,0x842f19);
    rod([x-8,0,top+9],[x-20,5*stride,top+8],5.1,0x993f21,4);
    rod([x-20,5*stride,top+8],[x-25,9*stride,top+(run?7:1)],4,0x622114,1.8);
    ball(x-12,0,top+10,4.8,0xfac353);
   }
   if(kind===2){
    for(const i of [-1,1]){
     rod([x-4,i*5,top+6],[x-8,i*8,top-5],5,0x111827,4);
     rod([x-7,i*7,top+5],[x+5,i*6,top+7],1.7,0x299fa2);
    }
    rod([x+6,-6,top+5],[x+6,6,top+5],2.3,0x38cfbd);
   }
   if(kind===4){
    for(let i=-2;i<=2;i++){
     rod([x-2,i*3,top+7],[x+6-Math.abs(i),i*4,top+5-i%2*3],3.5,i%2?hair:0x91452b,1.1);
     rod([x-6,i*2,top+4],[x-13,i*4,top+6-i*i],3.7,hair,1);
    }
    for(const side of [-1,1]){
     const y=side*4;
     ball(x+7.6,y,top+1,3.8,black);ball(x+8.6,y,top+1,3.15,0x7792a5);
     ball(x+10,y-1,top+2,1.65,0xe0f8ff);
     rod([x+7,side*7,top+2],[x-3,side*8,top+3],.95,steel);
    }
    rod([x+9,-2,top+1],[x+9,2,top+1],.8,steel);
   }
   if(kind===1){
    rod([x+9,-5,top-3],[x+9,5,top-3],2.1,0x342219);
    for(let i=-14;i<=10;i+=2){
     const w=Math.sqrt(1-((i+2)/13)**2)*11;
     rod([x+i,-w,top+4],[x+i,w,top+4],2.2,0xf8ad21);
    }
    ball(x-1,0,top+7,10.4,0xfda928);
    for(const i of [-1,0,1])rod([x-9,i*5,top+12],[x+5,i*5,top+14],1.9,i?0xb96911:0xffef89);
    rod([x+9,0,top+6],[x+8,0,top+14],4,black);
    ball(x+11,0,top+12,2.4,0xffdb62);
   }
   if(kind===3){
    rod([x+5,-4,top-6],[x+5,4,top-6],4,0x1b171c);
    for(const i of [-1,1])rod([x+5,i*5,top-6],[x,i*7,top],2.8,0x211c22);
    ball(x-1,0,top+6,9.3,0x224375);
    rod([x+9,-6,top+4],[x+9,6,top+4],3.7,0x142849);
    ball(x+7,0,top+10,3,0xffcb53);
    ball(x-1,0,top+15,1.4,0x82a5ce);
   }
  }else{ball(x-2,-3,top+6,3.6,blood);ball(x+1,-4,top+6,1.7,0x65302a);}
  if(patient){
   rod([x-7,-5,top+3],[x+6,-5,top+7],3.3,0xf4e7cb);
   ball(x-1,-5,top+6,2.6,blood);
  }
  if(doctor){
   ball(x-5,0,top+4,6.7,0x818485);
   for(const side of [-1,1]){
    ball(x-3,side*6,top+3,4.3,0x969591);
    rod([x+7,side*2,top+2],[x+7,side*6,top+2],1.5,0x234455);
   }
  }else if(nurse){
   ball(x-2,0,top+5,8.7,0x124d57);
   ball(x-12,0,top+7,6.6,0x252127);
   rod([x-2,-7,top+10],[x-2,7,top+10],5,0xe4fff9);
   rod([x-5,0,top+14],[x+1,0,top+15],1.8,0xdb313c);
   rod([x-2,-3,top+14],[x-2,3,top+15],1.8,0xdb313c);
   rod([x+7,-5,top-4],[x+7,5,top-4],3,0x5cb8c0);
  }else if(janitor){
   ball(x-1,0,top+5,9,0x193664);
   rod([x+9,-7,top+5],[x+9,7,top+5],3,0xfcb832);
   ball(x+5,0,top+10,2.7,0xffdd3a);
  }
  const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
  const ctx=canvas.getContext('2d'),img=ctx.createImageData(size,size);
  for(let p=size;p<N-size;p++){
   if(depth[p]===-999)continue;
   const col=pigment[p],edge=depth[p]-depth[p+size]>5||depth[p]-depth[p+1]>5;
   const occlusion=depth[p-size*3]>depth[p]+4||depth[p-3]>depth[p]+4;
   const f=light[p]*(occlusion?.62:1)*(edge?.54:1)+((p*73%37)/37-.5)*.085;
   const rim=depth[p-1]<depth[p]-6?46:0;
   if(resident){
    // Warm edge light and cool reflected light in the shadows.
    const fill=Math.max(0,1-f);
    img.data.set([(col>>16)*f+rim*1.4,((col>>8)&255)*f+rim*.91+fill*9,(col&255)*f+rim*.55+fill*26,255],p*4);
    continue;
   }
   img.data.set([(col>>16)*f+rim,((col>>8)&255)*f+rim,(col&255)*f+rim+4,255],p*4);
  }
  ctx.putImageData(img,0,0);
  const shade=document.createElement('canvas');shade.width=shade.height=size;
  const shadow=shade.getContext('2d');shadow.drawImage(canvas,0,0);shadow.globalCompositeOperation='source-in';
  shadow.fillStyle='#02060a';shadow.fillRect(0,0,size,size);
  canvas.muzzle=muzzle;canvas.shade=shade;return canvas;
 }
 return function(kind,angle,frame,action,gun,step=0,run=false,heading=0,courts=false,fast=false){
  const dir=(24+Math.round(angle*12/Math.PI))%24;
  heading=(heading+8)%8;
  const key=[kind,dir,frame,action,gun,step,run,heading,courts,fast].join('/');
  if(!cache.has(key)){
   if(cache.size>=320)cache.delete(cache.keys().next().value);
   cache.set(key,bake(kind,dir*Math.PI/12,frame<0?0:frame*Math.PI/6,action,gun,step/12,run,heading,frame<0,courts,fast));
  }
  return cache.get(key);
 };
})();
