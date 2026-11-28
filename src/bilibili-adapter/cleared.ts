import {identify,sameTarget,targetSelector,type Card} from './card.ts';
import {CardMotion} from './card-motion.ts';

/** A game run owns cleared page nodes across levels; only leaving the run restores them. */
export class ClearedTargets{
  private entries=new Map<HTMLElement,{card:Card;motion:CardMotion}>();
  private ids=new Set<string>();private observer?:MutationObserver;
  private key(card:Card){return card.kind==='video'?card.id:JSON.stringify([card.id,card.signature]);}
  has(card:Card){return this.ids.has(this.key(card));}
  retain=(card:Card,motion:CardMotion)=>{
    if(!motion.neutral(()=>sameTarget(card))){motion.restore();return;}
    this.ids.add(this.key(card));this.entries.set(card.node,{card,motion});motion.resume();
    this.observer??=new MutationObserver(records=>{
      for(const [node,entry] of this.entries){if(!node.isConnected||!entry.motion.neutral(()=>sameTarget(entry.card))){entry.motion.restore();this.entries.delete(node);}}
      // Recycled or newly inserted duplicates of a cleared video remain cleared for this run.
      for(const record of records){const roots=record.type==='childList'?[...record.addedNodes]:[record.target];for(const root of roots){if(!(root instanceof Element))continue;for(const node of [root,...root.querySelectorAll(targetSelector)]){const c=identify(node);if(c&&this.has(c)&&!this.entries.has(c.node)){const effect=new CardMotion(c.node);effect.conquer(1);this.entries.set(c.node,{card:c,motion:effect});}}}}
    });
    this.observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['href','src','title','aria-label']});
  };
  restore(){this.observer?.disconnect();this.observer=undefined;for(const {motion} of this.entries.values())motion.restore();this.entries.clear();this.ids.clear();}
}
