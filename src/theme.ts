import {Game,makeLayout,clampPull,DT,type Point} from './game/core.ts';
import {identify,measure,sameTarget,targetSelector,type Card} from './bilibili-adapter/card.ts';
import {CardGroup,discoverCards} from './bilibili-adapter/battlefield.ts';
import {planBattlefield} from './game/battlefield.ts';
import {Renderer} from './rendering/canvas.ts';
import {loadImages,media,Sound,type Images} from './rendering/media.ts';
import {View} from './ui/view.ts';
import {readSettings,saveSettings,readMusicSettings,saveMusicSettings} from './storage/settings.ts';
import {LEVELS,BIRDS} from './game/levels.ts';
import {clearSavedProgress,mergeResult,type Progress} from './storage/progress.ts';
import {PageSkin} from './bilibili-adapter/skin.ts';
import {ClearedTargets} from './bilibili-adapter/cleared.ts';
import {PageChallenges} from './game/challenges.ts';
import type {BirdKind} from './game/levels.ts';
import {waitingBirdAt} from './rendering/bird-queue.ts';

export type ThemeContext={assetUrl:(path:string)=>string};
/** Independent lifecycle entry for a future launcher. No page-world global is installed. */
export class PaperLaunchTheme{
  readonly id='paper-launch';private context:ThemeContext;private view?:View;private sound:Sound;
  private game?:Game;private binding?:CardGroup;private renderer?:Renderer;private images?:Promise<Images>;
  private session?:AbortController;private selection?:AbortController;private raf=0;private timer=0;private generation=0;
  private paused=false;private needsRetry=false;private pull:Point|null=null;private pointer:number|null=null;
  private viewportHeld=false;
  private pageInput?:AbortController;
  private cleared=new ClearedTargets();
  private challenges=new PageChallenges();private supplies:BirdKind[]=[];
  private dragOrigin:Point|null=null;
  private settingsRevision=0;private musicRevision=0;private audioEvents?:AbortController;
  private levelIndex=0;private progress:Progress={};private skin=new PageSkin();
  private panelPhase='';
  private mode:'classic'|'siege'='classic';
  private last=0;private accumulator=0;private endingTime=0;private lastOffset:Point={x:0,y:0};
  constructor(context:ThemeContext){this.context=context;this.sound=new Sound(context.assetUrl,failed=>this.view?.audioError(failed));}
  init(){
    if(this.view)return;
    this.view=new View({choose:()=>this.select(),retry:()=>this.retry(),pause:()=>this.pause(),resume:()=>this.resume(),exit:()=>this.restorePage(),
      mute:()=>{
        this.settingsRevision++;this.musicRevision++;const muted=!(this.sound.muted&&this.sound.musicMuted);
        this.sound.muted=muted;this.sound.musicMuted=muted;this.view?.muted(muted);this.view?.musicMuted(muted);
        void saveSettings(muted);void saveMusicSettings(muted);
        if(!muted&&!this.paused){this.sound.retry();this.sound.play('confirm',true);}
      },
      audioRetry:()=>{if(!this.paused)this.sound.retry();},
      open:()=>this.openVideo(),next:()=>this.nextLevel(),recall:()=>this.binding?.activeCard.cover.scrollIntoView({block:'center',inline:'center',behavior:'smooth'}),ability:()=>this.ability(),mode:mode=>{this.mode=mode;this.select();},
      bird:index=>this.chooseBird(index),
      level:index=>{this.levelIndex=index;this.sound.play('confirm',true);this.view?.levels(index,this.progress);this.view?.state('selecting',LEVELS[index].hint+' 选中一张视频卡片即可开始。');}});
    const view=this.view,revision=this.settingsRevision;
    void readSettings().then(s=>{if(this.view===view&&this.settingsRevision===revision){this.sound.muted=s.muted;view.muted(s.muted);}});
    const musicRevision=this.musicRevision;
    view.muted(this.sound.muted);view.musicMuted(this.sound.musicMuted);
    void readMusicSettings().then(muted=>{if(this.view===view&&this.musicRevision===musicRevision){this.sound.musicMuted=muted;view.musicMuted(muted);}});
    this.audioEvents=new AbortController();const audioOptions={signal:this.audioEvents.signal};
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.sound.pause();else if(!this.paused)this.sound.resume();},audioOptions);
    window.addEventListener('blur',()=>this.sound.pause(),audioOptions);
    window.addEventListener('focus',()=>{if(!this.paused)this.sound.resume();},audioOptions);
    this.view.icons(this.context.assetUrl,Object.fromEntries(Object.entries(media.sprites).map(([k,v])=>[k,v.file])));
    this.view.levels(this.levelIndex,this.progress);
    this.view.challenges(this.challenges.completed);
    void clearSavedProgress();
  }
  select(notice=''){
    this.init();this.clearSession(true);this.sound.startMusic();this.sound.play('confirm',true);this.selection?.abort();this.selection=new AbortController();
    this.guardPageInput();
    this.skin.enable(this.context.assetUrl);this.view!.levels(this.levelIndex,this.progress);this.view!.mode(this.mode);
    const tip=this.mode==='classic'?'点选视频卡片来开局。'+LEVELS[this.levelIndex].hint:'点选一个目标，附近的卡片会组成战场。';
    this.view!.state('selecting',tip);if(notice)this.view!.notify(notice);
    const options={capture:true,signal:this.selection.signal};
    document.addEventListener('pointermove',e=>{const c=identify(e.target as Element);this.view?.mark(c&&!this.cleared.has(c)?c.cover.getBoundingClientRect():null);},options);
    document.addEventListener('click',e=>{
      if(e.composedPath().includes(this.view!.host))return;
      const c=identify(e.target as Element);if(!c||this.cleared.has(c))return;
      e.preventDefault();e.stopImmediatePropagation();void this.start(c);
    },options);
    document.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();this.restorePage();}},options);
  }
  async start(card?:Card,excludeIds?:ReadonlySet<string>):Promise<boolean>{
    if(!card){this.select();return true;}
    if(this.cleared.has(card)){this.select('这个目标已清除，选择新的目标');return false;}
    this.init();this.selection?.abort();this.selection=undefined;this.clearSession(true);this.sound.startMusic();if(card.kind!=='video')this.mode='siege';
    this.guardPageInput();
    this.skin.enable(this.context.assetUrl);
    const generation=this.generation,pageUrl=location.href;
    this.session=new AbortController();
    document.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();this.restorePage();}},{capture:true,signal:this.session.signal});
    try{
      if(!card.node.isConnected||!sameTarget(card))throw new Error('目标已变化，请重新选择');
      makeLayout(measure(card),{width:innerWidth,height:innerHeight},card.kind); // Fail early for an unusable target.
      this.view!.state('loading',card.title);this.sound.play('select');
      this.images??=loadImages(this.context.assetUrl);
      const images=await this.images;if(generation!==this.generation)return false;
      if(location.href!==pageUrl)throw new Error('页面已切换，请重新选择');
      if(!card.node.isConnected||!sameTarget(card))throw new Error('目标已变化，请重新选择');
      const viewport={width:innerWidth,height:innerHeight},cards=this.mode==='siege'?discoverCards(card).filter(c=>!excludeIds?.has(c.id)&&!this.cleared.has(c)):[card];
      const plan=this.mode==='siege'?planBattlefield(cards.map(c=>({id:c.id,kind:c.kind,mechanism:c.mechanism,rect:measure(c),card:c})),card.id,viewport):undefined;
      const layout=plan?.layout||makeLayout(measure(card),viewport);
      this.game=new Game(layout,this.levelIndex,plan?{targets:plan.targets}:{});if(plan){for(const bird of this.supplies)this.game.awardBird(bird);this.supplies=[];}this.renderer=new Renderer(this.view!.mountCanvas(),images);this.view!.mode(this.mode);
      const entries=plan?plan.selection.map(c=>({id:c.id,card:c.card})):[{id:'primary',card}];
      this.view!.setCards(entries.map(e=>({id:e.id,title:e.card.title,url:e.card.url,kind:e.card.kind})));
      this.binding=new CardGroup(entries,plan?card.id:'primary',reason=>{
        if(reason==='gone')this.select('目标已变化，请重新选择');
        else if(reason==='offscreen')this.holdViewport();
        else if(reason==='resize'){this.cancelDrag();this.project();}
        else this.pause('窗口失去焦点，点击继续。');
      });
      this.session?.abort();this.session=new AbortController();this.input();this.timer=window.setInterval(()=>{
        const visible=this.binding?.check();if(visible&&this.viewportHeld&&!this.paused&&!this.needsRetry)this.releaseViewport();
        if(this.binding&&this.game&&this.renderer&&!this.raf&&!this.needsRetry){
          this.project();this.renderer.draw(this.game,{x:0,y:0},null,0);this.place();this.moveFeedback();
        }
      },250);
      this.ready();this.place();this.last=0;this.accumulator=0;this.loop(0);
      const trigger=plan?.targets.find(t=>t.mechanism),boss=plan?.targets.find(t=>t.boss);
      if(trigger)this.view!.notify(trigger.mechanism==='switch'?'命中金色入口机关，解除护盾':'命中石块机关，释放落石');else if(boss)this.view!.notify(boss.boss==='guarded'?'先击破两侧护卫，再攻击主印章':'先破装甲，再攻击主印章');else if(plan?.targets.some(t=>t.fuse?.length))this.view!.notify('击中墨盒，引发跨卡连爆');return true;
    }catch(e){if(generation!==this.generation)return false;this.clearSession(true);this.images=undefined;this.select(e instanceof Error?e.message:'请选择新的目标');return false;}
  }
  private guardPageInput(){
    if(this.pageInput)return;this.pageInput=new AbortController();
    const guard=(e:MouseEvent)=>{
      if(e.composedPath().includes(this.view!.host))return;
      const node=e.target instanceof Element?e.target:null;
      if(node?.closest('input,textarea,select,form,[contenteditable="true"]'))return;
      const p={x:e.clientX,y:e.clientY},g=this.game;
      const gamePoint=!!g&&(Math.hypot(p.x-g.layout.sling.x,p.y-g.layout.sling.y)<=42||!!waitingBirdAt(g,p));
      if(e.type==='pointerup'&&e instanceof PointerEvent&&this.pointer===e.pointerId)return;
      if(e.type==='pointerdown'&&gamePoint&&e instanceof PointerEvent){this.beginPointer(e);e.preventDefault();e.stopImmediatePropagation();return;}
      // Selection owns ordinary clicks; every later battle phase owns the native targets.
      if(e.type==='click'&&e.button===0&&this.selection)return;
      if(gamePoint||node?.closest(targetSelector)){e.preventDefault();e.stopImmediatePropagation();}
    };
    for(const type of ['pointerdown','pointerup','mousedown','mouseup','click','dblclick','auxclick'] as const)window.addEventListener(type,guard,{capture:true,signal:this.pageInput.signal});
  }
  private chooseBird(index:number){if(!this.paused&&this.binding?.check()){this.cancelDrag();if(this.game?.chooseBird(index)){this.sound.play('select',true);this.ready();}}}
  private beginPointer(e:PointerEvent){
      if(e.button!==0||this.paused||this.game?.state!=='ready'||!this.binding?.check()||e.composedPath().includes(this.view!.host))return;
      this.project();const p={x:e.clientX,y:e.clientY},waiting=waitingBirdAt(this.game,p);
      if(waiting&&this.game.siege){this.chooseBird(waiting.index);return;}
      const s=this.game.layout.sling;if(Math.hypot(e.clientX-s.x,e.clientY-s.y)>36)return;
      // A deliberate drag returns keyboard control to the playfield after selecting a HUD button.
      (this.view?.shadow.activeElement as HTMLElement|null)?.blur();
      e.preventDefault();e.stopImmediatePropagation();this.pointer=e.pointerId;this.pull={x:0,y:0};this.dragOrigin=this.binding.measure();this.view!.canvas!.setPointerCapture(e.pointerId);this.sound.play('stretch');
  }
  private input(){
    const options={capture:true,signal:this.session!.signal};
    document.addEventListener('pointermove',e=>{
      if(e.pointerId!==this.pointer||!this.game||!this.binding)return;e.preventDefault();e.stopImmediatePropagation();
      const s=this.game.layout.sling;this.pull=clampPull({x:e.clientX-s.x,y:e.clientY-s.y});
    },options);
    document.addEventListener('pointerup',e=>{
      if(e.pointerId!==this.pointer)return;e.preventDefault();e.stopImmediatePropagation();const pull=this.pull;
      // Scroll events can arrive after pointerup. Check current DOM geometry before spending the bird.
      const rect=this.binding?.measure();
      const stable=rect&&this.dragOrigin&&Math.abs(rect.x-this.dragOrigin.x)<0.5&&Math.abs(rect.y-this.dragOrigin.y)<0.5&&this.binding?.check();
      this.cancelDrag();
      if(stable&&pull&&this.game?.launch(pull)){this.view!.state('flying',this.binding!.card.title);this.view!.hud(this.game,this.progress);this.sound.play('release');}
    },options);
    document.addEventListener('pointercancel',()=>this.cancelDrag(),options);
    window.addEventListener('scroll',()=>this.cancelDrag(),{...options,passive:true});
    document.addEventListener('keydown',e=>{
      if(e.key==='Escape'){e.preventDefault();this.restorePage();}
      if(e.code==='Space'&&!e.repeat&&!e.composedPath().includes(this.view!.host)&&!(e.target instanceof HTMLElement&&e.target.closest('input,textarea,[contenteditable="true"]'))&&this.game&&(this.game.state==='ready'||this.game.state==='flying')&&!this.paused){e.preventDefault();e.stopImmediatePropagation();if(this.game.canAbility)this.ability();}
    },options);
  }
  private cancelDrag(){if(this.pointer!==null&&this.view?.canvas?.hasPointerCapture(this.pointer))this.view.canvas.releasePointerCapture(this.pointer);this.pointer=null;this.pull=null;this.dragOrigin=null;}
  private loop=(timestamp:number)=>{
    this.raf=0;if(!this.game||!this.binding||!this.renderer||this.paused||this.viewportHeld)return;
    if(!this.binding.check()||!this.game||this.paused)return;
    this.project();
    const dt=this.last?Math.min(0.05,(timestamp-this.last)/1000):0;this.last=timestamp;this.accumulator+=dt;
    try{
      for(let n=0;this.accumulator>=DT&&n<6;n++){this.game.step();this.accumulator-=DT;}
      for(const e of this.game.events.splice(0)){
        const target=this.game.targets.find(t=>t.id===e.entity.targetId);
        if(!(this.game.siege&&e.type==='won'))this.renderer.event(e,target?.rect||this.game.layout.target);
        if(e.type==='bird-hit')this.sound.play('impact');
        if(e.type==='next-bird')this.ready();
        if(e.type==='explosion')this.sound.play('ink-burst',true);
        if(e.type==='target-hit'){this.binding.hit(this.game.layout.direction,e.entity.targetId);if(!this.game.siege)this.view!.cardReaction(this.binding.card.title,this.game.pigsLeft,this.game.level.pigs.length,false);this.sound.play('stamp-hit');}
        if(e.type==='card-cleared'){this.binding.conquer(this.game.layout.direction,e.entity.targetId);this.sound.play('ink-burst',true);}
        if(e.type==='damage')this.sound.play(e.entity.material==='glass'?'acetate-hit':e.entity.material==='stone'?'board-hit':'paper-hit');
        if(e.type==='break')this.sound.play(e.entity.kind==='pig'?'stamp-clear':e.entity.material==='glass'?'acetate-break':e.entity.material==='stone'?'board-break':'paper-break');
        if(e.type==='shield-hit')this.sound.play('board-hit');
        if(e.type==='armor-break'||e.type==='boss-phase'){this.sound.play('board-break',true);this.view!.notify(e.type==='boss-phase'?'主印章核心已暴露':'覆膜已击碎');}
        if(e.type==='mechanism'){this.sound.play('confirm',true);this.view!.notify(target?.mechanism==='release'?'落石已释放':'护盾已解除');}
        for(const reward of this.challenges.observe(e,this.game)){
          this.game.score+=reward.score;if(reward.bird&&!this.game.awardBird(reward.bird)&&this.supplies.length<3)this.supplies.push(reward.bird);
          this.view!.challenges(this.challenges.completed);this.view!.notify(reward.name+' · +'+reward.score+(reward.bird?' · '+BIRDS[reward.bird].name+'补给':''));
        }
        if(e.type==='won'||e.type==='lost'){
          this.endingTime=0;
          if(e.type==='won'){if(!this.game.siege){this.binding.conquer(this.game.layout.direction);this.view!.cardReaction(this.binding.card.title,0,this.game.level.pigs.length,true);}const result={score:this.game.score,stars:this.game.stars};this.progress=mergeResult(this.progress,this.game.level.id,result);this.view!.levels(this.levelIndex,this.progress);}
          this.view!.state(e.type,this.game.siege?(e.type==='won'?'清场完成！继续挑战新的页面目标。':'弹药用完了，重试可挑战剩余目标。'):(this.binding.card.title+' · '+(e.type==='won'?'目标已清除，下一关挑战新卡片；退出游戏后恢复页面。':'纸团用完了。试试更高的弧线或调整技能时机。')));
          this.place();this.sound.play(e.type==='won'?'win':'lost',true);
        }
      }
      this.view!.hud(this.game,this.progress);
      if(this.panelPhase!==this.view!.panel.dataset.phase||this.lastOffset.x!==this.binding.offset.x||this.lastOffset.y!==this.binding.offset.y)this.place();
      this.lastOffset={...this.binding.offset};this.renderer.draw(this.game,{x:0,y:0},this.pull,dt);
      this.moveFeedback();
      // Ready/gameplay stays live for scroll projection. On a result, stop after particles finish;
      // the small identity timer still guards navigation and redraws when the card moves.
      if(this.game.state==='won'||this.game.state==='lost')this.endingTime+=dt;
      if(this.endingTime<1.6)this.raf=requestAnimationFrame(this.loop);
      else this.last=0;
    }catch(e){this.clearSession();this.view?.state('error','游戏已安全退出：'+String(e));}
  };
  private holdViewport(){
    if(this.viewportHeld||this.paused||!this.game)return;
    this.viewportHeld=true;this.cancelDrag();cancelAnimationFrame(this.raf);this.raf=0;this.last=0;this.accumulator=0;this.binding?.pauseFeedback();this.sound.stopEffects();
    this.project();if(this.game&&this.renderer)this.renderer.draw(this.game,{x:0,y:0},null,0);this.view?.viewportHold(true);
  }
  private releaseViewport(){
    if(!this.viewportHeld)return;this.viewportHeld=false;if(this.view?.canvas)this.view.canvas.style.visibility='';this.view?.viewportHold(false);this.binding?.resumeFeedback();this.last=0;this.place();this.loop(0);
  }
  pause(reason='可继续当前挑战，或重试。'){
    if(!this.game){this.sound.pause();return;}this.paused=true;this.binding?.pauseFeedback();this.cancelDrag();cancelAnimationFrame(this.raf);this.raf=0;this.last=0;this.accumulator=0;this.sound.pause();this.view?.state('paused',reason);
    const b=this.view?.shadow.querySelector<HTMLButtonElement>('[data-action="resume"]');if(b)b.disabled=this.needsRetry;
    if(this.needsRetry&&this.view?.canvas)this.view.canvas.style.visibility='hidden';
    this.view?.hud(this.game,this.progress);
    this.place();
  }
  resume(){
    if(!this.game||!this.binding||this.needsRetry||!this.binding.check())return;
    this.paused=false;this.viewportHeld=false;this.view!.viewportHold(false);if(this.view?.canvas)this.view.canvas.style.visibility='';this.sound.resume();this.binding.resumeFeedback();if(this.game.state==='ready')this.ready();else this.view!.state(this.game.state,this.binding.card.title);this.last=0;this.endingTime=0;this.loop(0);
  }
  private ready(){if(!this.game)return;const bird=BIRDS[this.game.bird.birdKind!];this.view!.state('ready',this.game.level.hint+' · '+(this.binding?.card.title||''),'拖动'+bird.name+'，松手发射');this.view!.hud(this.game,this.progress);this.place();}
  private project(){if(this.binding&&this.game){this.game.syncTargets(this.binding.entries.map(e=>({id:e.id,rect:e.binding.measure()})),{width:innerWidth,height:innerHeight});}}
  private place(){if(this.binding&&this.game&&this.view){this.view.place(this.binding.measure(),this.game.layout.sling,this.binding.rectangles());this.panelPhase=this.view.panel.dataset.phase||'';}}
  private moveFeedback(){if(this.binding&&this.game&&!this.game.siege)this.view?.moveReaction(this.binding.visualBounds());}
  private ability(){if(!this.paused&&this.binding?.check()&&this.game?.activateAbility()){const kind=this.game.bird.birdKind;if(kind==='blue')this.sound.play('fan-out',true);if(kind==='yellow')this.sound.play('boost',true);this.view?.hud(this.game,this.progress);}}
  private nextLevel(){
    if(this.game?.state!=='won')return;
    if(!this.game.siege){this.levelIndex=(this.levelIndex+1)%LEVELS.length;this.view?.levels(this.levelIndex,this.progress);}
    this.clearSession(true);this.nextTarget();
  }
  private nextTarget(){
    const viewport={width:innerWidth,height:innerHeight};
    for(const candidate of discoverCards().filter(c=>!this.cleared.has(c)&&(this.mode==='siege'||c.kind==='video'))){
      try{if(this.mode==='siege'){const cards=discoverCards(candidate).filter(c=>!this.cleared.has(c));planBattlefield(cards.map(c=>({id:c.id,kind:c.kind,rect:measure(c)})),candidate.id,viewport);}else makeLayout(measure(candidate),viewport);}catch{continue;}
      void this.start(candidate);return;
    }
    this.select('当前视野已清空，向下滚动寻找新目标');
  }
  private retry(){const card=this.binding?.entries.find(e=>!this.game?.targets.find(t=>t.id===e.id)?.cleared)?.binding.card;this.clearSession(true);if(card)void this.start(card);else this.nextTarget();}
  private openVideo(){if(this.binding?.card.kind==='video'&&this.binding.valid())window.open(this.binding.card.url,'_blank','noopener,noreferrer');}
  private clearSession(preserveMusic=false,restoreCleared=false){
    this.generation++;this.cancelDrag();cancelAnimationFrame(this.raf);this.raf=0;clearInterval(this.timer);this.timer=0;this.session?.abort();this.session=undefined;
    this.binding?.destroy(restoreCleared?undefined:this.cleared.retain);this.binding=undefined;if(restoreCleared)this.cleared.restore();this.game?.destroy();this.game=undefined;this.renderer=undefined;this.view?.removeCanvas();this.view?.viewportHold(false);this.skin.restore();if(preserveMusic)this.sound.stopEffects();else this.sound.stop();this.paused=false;this.viewportHeld=false;this.needsRetry=false;this.endingTime=0;
  }
  restorePage(){this.pageInput?.abort();this.pageInput=undefined;this.selection?.abort();this.selection=undefined;this.clearSession(false,true);this.view?.state('idle');}
  destroy(){this.restorePage();this.audioEvents?.abort();this.audioEvents=undefined;this.view?.destroy();this.view=undefined;this.images=undefined;this.progress={};this.challenges=new PageChallenges();this.supplies=[];this.levelIndex=0;this.mode='classic';}
}
