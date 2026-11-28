import type {Rect,Point,TargetKind} from '../game/core.ts';
import {CardMotion} from './card-motion.ts';
export type Card={node:HTMLElement;cover:HTMLElement;link:HTMLAnchorElement|null;id:string;kind:TargetKind;signature:string;bv?:string;url:string;title:string;scope?:Element;mechanism?:'switch'|'release'};
const cardSelector='.bili-video-card,.video-card';
const controlSelector='.bili-header__channel a,.channel-items__left a,.bili-header__bar .left-entry a,.bili-feed4 button.roll-btn,.palette-button-wrap .primary-btn,button[title="换一换"],button[aria-label="换一换"]';
export const targetSelector=cardSelector+',.recommended-swipe-core,'+controlSelector;
const regionIds=new WeakMap<HTMLElement,string>();let nextRegion=0;
function regionId(node:HTMLElement,kind:TargetKind){let id=regionIds.get(node);if(!id){id=kind+':'+(++nextRegion);regionIds.set(node,id);}return id;}
export function identify(node:Element|null):Card|null{
  if(!node||node.closest('#bilimash-paper-launch-root,input,textarea,select,form,[contenteditable="true"],[role="dialog"]'))return null;
  const control=node.closest<HTMLElement>(controlSelector);
  if(control&&!control.closest(cardSelector+',.recommended-swipe-core')){
    const r=control.getBoundingClientRect(),title=(control.getAttribute('aria-label')||control.title||control.textContent||'').trim();
    const link=control instanceof HTMLAnchorElement?control:null;
    if(!title||/登录|注册|投稿|充值|支付|购买/.test(title)||r.width<24||r.height<18||r.width>240||r.height>100||control.matches(':disabled,[aria-disabled="true"]')||getComputedStyle(control).visibility==='hidden')return null;
    if(link){try{const u=new URL(link.href);if(!['https:','http:'].includes(u.protocol)||!/(^|\.)bilibili\.com$/.test(u.hostname))return null;}catch{return null;}}
    const id=regionId(control,'control');return{node:control,cover:control,link,id,kind:'control',mechanism:control.matches('button,.primary-btn')?'release':'switch',signature:(link?.getAttribute('href')||'')+'|'+title,url:'',title,scope:control.closest('.bili-header__bar,.bili-header__channel,.channel-items__left,.palette-button-wrap')||control};
  }
  const banner=node?.closest<HTMLElement>('.recommended-swipe-core');
  if(banner){const r=banner.getBoundingClientRect();if(r.width<180||r.height<85||getComputedStyle(banner).visibility==='hidden')return null;const id=regionId(banner,'banner');return{node:banner,cover:banner,link:null,id,kind:'banner',signature:id,url:'',title:'首页轮播大阵地'};}
  const card=node?.closest<HTMLElement>(cardSelector);if(!card||card.matches('.bili-live-card')||card.querySelector('.bili-live-card'))return null;
  const cover=card.querySelector<HTMLElement>('.bili-video-card__cover,.bili-video-card__image--wrap,.cover,.cover-wrap');if(!cover)return null;
  const r=cover.getBoundingClientRect();if(r.width<120||r.height<85||getComputedStyle(cover).visibility==='hidden')return null;
  if(card.querySelector('.bili-video-card__info--ad,.bili-video-card__info--creative-ad')||card.matches('[data-is-ad="true"]')){
    const link=card.querySelector<HTMLAnchorElement>('a[href]'),id=regionId(card,'ad');
    return{node:card,cover,link,id,kind:'ad',signature:(link?.getAttribute('href')||'')+'|'+(cover.querySelector('img')?.getAttribute('src')||''),url:'',title:card.querySelector('h3')?.textContent?.trim()||'首页广告卡片'};
  }
  const links=[...card.querySelectorAll<HTMLAnchorElement>('a[href]')];
  const link=links.find(a=>/\/video\/BV[0-9A-Za-z]{10}(?:[/?#]|$)/.test(a.href));if(!link)return null;
  const u=new URL(link.href);if(u.hostname!=='www.bilibili.com')return null;
  const bv=u.pathname.match(/\/video\/(BV[0-9A-Za-z]{10})/)?.[1];if(!bv)return null;
  return{node:card,cover,link,bv,id:bv,kind:'video',signature:bv,url:link.href,title:card.querySelector('h3')?.textContent?.trim()||link.title||bv};
}
export function sameTarget(card:Card){const current=identify(card.cover);return current?.node===card.node&&current.id===card.id&&current.signature===card.signature;}
export function measure(c:Card):Rect{const r=c.cover.getBoundingClientRect();return{x:r.x,y:r.y,width:r.width,height:r.height};}
export class CardBinding{
  card:Card;base:Rect;offset:Point={x:0,y:0};private url=location.href;private motion:CardMotion;
  private abort=new AbortController();private observer:MutationObserver;private resize:ResizeObserver;
  private resizeFrame=0;
  private active=true;private onChange:(reason:'gone'|'resize'|'offscreen'|'blur')=>void;
  constructor(card:Card,onChange:CardBinding['onChange']){
    this.card=card;this.base=measure(card);this.motion=new CardMotion(card.node);this.onChange=onChange;
    this.observer=new MutationObserver(records=>{
      // The body observer detects ancestor removal, but unrelated mutations must not force layout reads.
      if(!card.node.isConnected||records.some(record=>card.node.contains(record.target)))this.check();
    });
    this.observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['href','src']});
    // Coalesce geometry reads outside ResizeObserver delivery and cancel them on cleanup.
    this.resize=new ResizeObserver(()=>{if(!this.resizeFrame)this.resizeFrame=requestAnimationFrame(()=>{this.resizeFrame=0;this.check();});});this.resize.observe(card.cover);
    const options={signal:this.abort.signal};
    window.addEventListener('scroll',()=>this.check(),{...options,passive:true,capture:true});
    window.addEventListener('resize',()=>{this.check();if(this.active)this.onChange('resize');},options);
    window.addEventListener('blur',()=>this.onChange('blur'),options);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.onChange('blur');},options);
    window.addEventListener('popstate',()=>this.check(),options);
    window.addEventListener('pagehide',()=>this.onChange('gone'),options);
  }
  private identityValid(){return this.active&&this.card.node.isConnected&&this.card.cover.isConnected&&this.card.node.contains(this.card.cover)&&location.href===this.url&&sameTarget(this.card);}
  valid(){return this.motion.neutral(()=>this.identityValid());}
  get cleared(){return this.motion.cleared;}
  measure(){return this.motion.neutral(()=>measure(this.card));}
  visualBounds(){return this.motion.cleared?this.measure():measure(this.card);}
  check(requireVisible=true,allowResize=false):boolean{
    if(!this.active)return false;
    const snapshot=this.motion.neutral(()=>({valid:this.identityValid(),rect:measure(this.card)}));
    if(!snapshot.valid){this.onChange('gone');return false;}
    const r=snapshot.rect;this.offset={x:r.x-this.base.x,y:r.y-this.base.y};
    if(!allowResize&&(Math.abs(r.width-this.base.width)>1||Math.abs(r.height-this.base.height)>1)){this.onChange('resize');return false;}
    if(requireVisible&&(r.y+r.height<=0||r.y>=innerHeight||r.x+r.width<=0||r.x>=innerWidth)){this.onChange('offscreen');return false;}
    return true;
  }
  hit(direction=1){if(this.valid())this.motion.hit(direction);}
  conquer(direction=1){if(this.valid())this.motion.conquer(direction);}
  pauseFeedback(){this.motion.pause();}
  resumeFeedback(){this.motion.resume();}
  restorePage(){this.motion.restore();}
  destroy(retain?:(card:Card,motion:CardMotion)=>void){if(!this.active)return;this.active=false;cancelAnimationFrame(this.resizeFrame);this.resizeFrame=0;this.abort.abort();this.observer.disconnect();this.resize.disconnect();if(retain&&this.motion.cleared)retain(this.card,this.motion);else this.restorePage();}
}
