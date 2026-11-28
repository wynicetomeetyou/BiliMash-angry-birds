import {CardBinding,identify,targetSelector,type Card} from './card.ts';
export function discoverCards(primary?:Card):Card[]{
  const cards:Card[]=[];
  const nodes=[...(primary?[primary.node]:[]),...document.querySelectorAll(targetSelector)];
  for(const node of nodes){
    const card=node===primary?.node?primary:identify(node);if(!card)continue;
    if(primary&&card.kind==='control'&&(primary.kind!=='control'||card.scope!==primary.scope))continue;
    const r=card.cover.getBoundingClientRect();
    const control=card.kind==='control';
    if(r.y+r.height<=0||r.y>=innerHeight-35||r.x+r.width<=0||r.x>=innerWidth||r.width<(control?24:120)||r.height<(control?18:85))continue;
    // BV deduplication belongs after directional playability filtering in the planner.
    if(!cards.some(c=>c.node===card.node)&&node.getClientRects().length&&getComputedStyle(node).visibility!=='hidden')cards.push(card);
  }
  return cards;
}
type Reason='gone'|'resize'|'offscreen'|'blur';
/** One projection is shared by all physical targets; each DOM card owns its own feedback. */
export class CardGroup{
  readonly entries:{id:string;binding:CardBinding}[];private active=true;
  private primary:CardBinding;private onChange:(reason:Reason)=>void;
  constructor(cards:{id:string;card:Card}[],primaryId:string,onChange:(reason:Reason)=>void){
    this.onChange=onChange;
    this.entries=cards.map(c=>({id:c.id,binding:new CardBinding(c.card,reason=>{if(this.active){if(reason==='offscreen')this.check();else this.onChange(reason);}})}));
    this.primary=this.entries.find(c=>c.id===primaryId)!.binding;
  }
  get card(){return this.primary.card;}
  get activeCard(){return(this.entries.find(e=>!e.binding.cleared)?.binding||this.primary).card;}
  get offset(){return this.primary.offset;}
  valid(){return this.active&&this.entries.every(e=>e.binding.valid());}
  measure(){return this.primary.measure();}
  rectangles(){return this.entries.map(e=>e.binding.measure());}
  visualBounds(){return this.primary.visualBounds();}
  check(){
    if(!this.active)return false;
    for(const e of this.entries)if(!e.binding.check(false,true)||!this.active)return false;
    const active=this.entries.filter(e=>!e.binding.cleared);
    if(active.length&&!active.some(e=>{const r=e.binding.measure();return r.y+r.height>0&&r.y<innerHeight&&r.x+r.width>0&&r.x<innerWidth;})){this.onChange('offscreen');return false;}
    return true;
  }
  private get(id?:string){return id?this.entries.find(e=>e.id===id)?.binding:this.primary;}
  hit(direction=1,id?:string){this.get(id)?.hit(direction);}
  conquer(direction=1,id?:string){this.get(id)?.conquer(direction);}
  pauseFeedback(){for(const e of this.entries)e.binding.pauseFeedback();}
  resumeFeedback(){for(const e of this.entries)e.binding.resumeFeedback();}
  destroy(retain?:Parameters<CardBinding['destroy']>[0]){if(!this.active)return;this.active=false;for(const e of this.entries)e.binding.destroy(retain);}
}
