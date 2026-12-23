'use strict';
const {createRoomServer}=require('../server');
const room=createRoomServer({port:0,tunnel:false,silentTest:true});
room.start().then(({local})=>console.log(local));
setTimeout(()=>process.exit(0),300000);

// Optional visual check: start beside each objective, then use E to advance.
if(process.argv.includes('--objectives')){
 const {goals}=require('../public/world');
 let last=-1;
 setInterval(()=>{
  const g=room.game;
  if(g.phase!=='playing'){last=-1;return;}
  g.zombies=[];
  if(g.stage===last)return;
  last=g.stage;
  const goal=goals[last];
  for(const p of g.players.values())Object.assign(p,{x:goal.x-1.55,y:goal.y});
 },30);
}
