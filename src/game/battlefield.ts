import {makeLayout,type Rect,type TargetSpec,type TargetKind} from './core.ts';
export function planBattlefield<T extends {id:string;rect:Rect;kind?:TargetKind;mechanism?:'switch'|'release'}>(cards:T[],seedId:string,view:{width:number;height:number}){
  const seed=cards.find(c=>c.id===seedId);if(!seed)throw new Error('目标已变化，请重新选择');
  const layout=makeLayout(seed.rect,view,seed.kind),d=layout.direction;
  const playable=(c:T)=>{const r=c.rect,control=c.kind==='control';return[r.x,r.y,r.width,r.height].every(Number.isFinite)&&r.width>=(control?24:120)&&r.height>=(control?18:85)&&r.y+r.height>0&&r.y<view.height-35&&r.x+r.width>0&&r.x<view.width;};
  const distance=(a:T,b:T)=>Math.hypot(a.rect.x+a.rect.width/2-b.rect.x-b.rect.width/2,a.rect.y-b.rect.y);
  const base=seed.kind==='control'?cards.filter(c=>c.kind!=='control'&&playable(c)&&Math.abs(c.rect.y-seed.rect.y)<600).sort((a,b)=>distance(a,seed)-distance(b,seed))[0]||seed:seed;
  const controls=base.kind==='control';
  const overlap=(a:Rect,b:Rect)=>a.x<b.x+b.width+8&&a.x+a.width+8>b.x&&a.y<b.y+b.height+8&&a.y+a.height+8>b.y;
  const selected:typeof cards=[];
  if(playable(base))selected.push(base);
  const candidates=cards.filter(c=>c.id!==base.id&&(c.kind==='control')===controls&&(c.kind==='banner')===(base.kind==='banner')&&playable(c)&&Math.abs(c.rect.y-base.rect.y)<=360).sort((a,b)=>distance(a,base)-distance(b,base));
  for(const c of candidates){if(selected.length===3)break;if(!selected.some(t=>t.id===c.id||overlap(t.rect,c.rect)))selected.push(c);}
  if(base!==seed&&playable(seed)&&!selected.some(c=>overlap(c.rect,seed.rect)))selected.push(seed);
  if(!selected.some(c=>c.id===seedId))throw new Error('目标已离开屏幕，请选择当前可见的元素');
  selected.sort((a,b)=>(a.rect.x+a.rect.width/2-b.rect.x-b.rect.width/2)*d);
  const materials=['wood','glass','stone'] as const;
  const targets:TargetSpec[]=selected.map((c,i)=>({id:c.id,rect:{...c.rect},kind:c.kind||'video',material:c.kind==='banner'?'wood':c.kind==='ad'?'glass':materials[i%3]}));
  const combat=targets.filter(t=>t.kind!=='control');
  combat.forEach((t,i)=>{t.pig=(['normal','patrol','helmet'] as const)[i%3];if(t.kind==='ad'||t.kind==='banner')t.boss=t.kind==='banner'&&t.rect.width>=420?'guarded':'armored';
    t.fuse=combat.filter(other=>other!==t&&Math.hypot(other.rect.x-t.rect.x,other.rect.y-t.rect.y)<820).map(other=>other.id);
  });
  if(base!==seed){const mechanism=targets.find(t=>t.id===seedId)!;mechanism.mechanism=seed.mechanism||'switch';mechanism.affects=combat.map(t=>t.id);}
  return {layout,targets,selection:selected};
}
