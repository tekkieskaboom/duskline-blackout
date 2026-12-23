'use strict';
const assert=require('node:assert/strict'),{Game,TICK}=require('../game'),W=require('../public/world');
const game=new Game(),p=game.join('Solo','').p;
game.lobbyAction(p,{type:'choose',role:3});
game.start();
const range=z=>Math.hypot(z.x-p.x,z.y-p.y);
let stage=-1;
for(let i=0;i<30*230&&game.phase==='playing';i++){
 if(stage!==game.stage){
  stage=game.stage;console.log('Stage',stage,'at',Math.floor(game.elapsed),'s',p.hp,'HP',game.kills,'kills');
 }
 let goal=W.objective(p,stage);
 if(stage===1&&!W.level(p.x)&&game.loot.some(o=>o.type==='shotgun'))goal=W.pickups[2];
 const supply=game.loot.find(o=>o.type==='ammo'&&W.level(o.x)===W.level(p.x)&&range(o)<5&&!game.wall(p,o));
 if(supply&&p.reserve<75&&stage!==3)goal=supply;
 const next=W.route(p,goal,stage,1)[0]||goal;
 const enemies=game.zombies.filter(z=>range(z)<9&&!game.wall(p,z)).sort((a,b)=>range(a)-range(b));
 const enemy=enemies[0],d=enemy?range(enemy):99;
 const theta=Math.atan2(next.y-p.y,next.x-p.x);
 const aim=enemy?Math.atan2(enemy.y-p.y,enemy.x-p.x):theta;
 const walking=stage!==3&&d>3&&range(goal)>1;
 if(enemy&&!p.special&&(enemies.length>=3||enemy.type===2))game.lobbyAction(p,{type:'special'});
 if(d<2&&!p.shove)game.lobbyAction(p,{type:'shove'});
 if(p.hp<60&&p.meds)game.lobbyAction(p,{type:'heal'});
 if(range(goal)<=1.2&&stage!==3)game.lobbyAction(p,{type:'interact'});
 if(p.weapon!=='pistol')game.lobbyAction(p,{type:'weapon',weapon:'pistol'});
 if(!enemy&&p.guns.pistol<10)game.lobbyAction(p,{type:'reload'});
 if(!p.guns.pistol&&!p.reserve&&d<1.4)game.lobbyAction(p,{type:'melee'});
 game.lobbyAction(p,{type:'input',x:walking?Math.cos(theta):0,y:walking?Math.sin(theta):0,a:aim,fire:!!enemy});
 game.step(TICK);
}
console.log(game.result,p.x,p.y,p.hp,p.reserve,game.kills);
assert.equal(game.phase,'cutscene');assert.equal(game.frame(p).scene,'roof');
const time=game.elapsed;
while(game.sceneTime<20.95)game.step(TICK);
assert.equal(game.phase,'cutscene');assert.equal(game.elapsed,time);
game.step(TICK);assert.equal(game.phase,'ended');assert.match(game.result,/Roof reached/);
assert(game.kills>10);
const shoveGame=new Game(),survivor=shoveGame.join('Scout','').p;
shoveGame.start();shoveGame.zombies=[];
Object.assign(survivor,{x:12,y:5,aim:0});
shoveGame.spawn(12.6,5,0);shoveGame.spawn(11.2,5,0);
shoveGame.lobbyAction(survivor,{type:'shove'});
const [front,back]=shoveGame.zombies;
assert(front.stun>0&&front.x<13&&!W.blocked(front.x,front.y,.24));
assert.equal(back.stun,0);assert.equal(back.x,11.2);
console.log('PASS: directional shove stops at walls and leaves rear enemies alone.');
