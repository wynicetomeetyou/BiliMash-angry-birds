import type {Game,Point} from '../game/core.ts';
import {BIRDS} from '../game/levels.ts';

/** Shared by the painted queue and pointer input, including mirrored/compact layouts. */
export function waitingBirdSlots(g:Game){
  const first=g.shotsUsed+(g.state==='ready'?1:0),l=g.layout;
  return g.birds.slice(first).map((kind,i)=>({kind,index:first+i,x:l.sling.x-l.direction*(48+i*36),y:l.floor-16,width:BIRDS[kind].width*.65,height:BIRDS[kind].height*.65}));
}
export function waitingBirdAt(g:Game,p:Point){
  return waitingBirdSlots(g).filter(b=>Math.abs(p.x-b.x)<=b.width/2+7&&Math.abs(p.y-b.y)<=b.height/2+7).sort((a,b)=>Math.hypot(p.x-a.x,p.y-a.y)-Math.hypot(p.x-b.x,p.y-b.y))[0];
}
