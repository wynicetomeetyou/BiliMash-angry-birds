import type {Game,GameEvent} from './core.ts';
import type {BirdKind} from './levels.ts';
export const CHALLENGES=[
  {id:'mechanism',name:'机关巧手',hint:'命中一个页面机关',score:1500},
  {id:'chain',name:'连锁破阵',hint:'一发清除两座阵地',score:2500,bird:'blue' as BirdKind},
  {id:'boss',name:'堡垒终结',hint:'击败一个广告或轮播 Boss',score:5000,bird:'bomb' as BirdKind},
  {id:'bank',name:'反弹高手',hint:'纸团反弹后命中章怪',score:2000},
] as const;
export type Reward={id:string;name:string;score:number;bird?:BirdKind};
/** Owned by one page's theme instance; never persisted or reset by changing rounds. */
export class PageChallenges{
  readonly completed=new Set<string>();
  observe(event:GameEvent,game:Game):Reward[]{
    if(!game.siege)return[];
    const id=event.type==='mechanism'?'mechanism':event.type==='card-cleared'&&game.shotCombo>=2?'chain':event.type==='boss-defeated'?'boss':event.type==='ricochet'?'bank':undefined;
    const challenge=CHALLENGES.find(c=>c.id===id);if(!challenge||this.completed.has(challenge.id))return[];
    this.completed.add(challenge.id);return[{...challenge}];
  }
}
