import {BIRDS,LEVELS} from '../game/levels.ts';
import type {Game,TargetKind} from '../game/core.ts';
import type {Progress} from '../storage/progress.ts';
import {styles} from './styles.ts';
import {CHALLENGES} from '../game/challenges.ts';
export type Actions={choose:()=>void;retry:()=>void;pause:()=>void;resume:()=>void;exit:()=>void;mute:()=>void;audioRetry:()=>void;open:()=>void;next:()=>void;recall:()=>void;ability:()=>void;level:(index:number)=>void;mode:(mode:'classic'|'siege')=>void;bird:(index:number)=>void};
type Rect={x:number;y:number;width:number;height:number};
type Phase='idle'|'selecting'|'loading'|'ready'|'flying'|'paused'|'won'|'lost'|'error';
export class View{
  host:HTMLDivElement;shadow:ShadowRoot;panel:HTMLElement;status:HTMLElement;detail:HTMLElement;canvas:HTMLCanvasElement|null=null;
  private hint:HTMLElement;private url=(name:string)=>'';private hudKey='';private currentLevel=0;private phase:Phase='idle';
  private modeName:'classic'|'siege'='classic';private cards:{id:string;title:string;url:string;kind:TargetKind}[]=[];
  private events=new AbortController();private toastTimer=0;private reactionTimer=0;private reactionActive=false;
  private effectsMuted=false;private backgroundMuted=false;
  private placement?:{target:Rect;sling:{x:number;y:number};targets:Rect[]};
  constructor(private actions:Actions){
    this.host=document.createElement('div');this.host.id='bilimash-paper-launch-root';
    this.host.style.cssText='all:initial;position:fixed;inset:0;z-index:2147483600;pointer-events:none;';this.shadow=this.host.attachShadow({mode:'open'});
    const action=(name:string,label:string)=>'<button data-action="'+name+'" aria-label="'+label+'" title="'+label+'"><span>'+label+'</span></button>';
    this.shadow.innerHTML=`<style>${styles}</style>
      <div class="land" hidden></div><button class="launcher" aria-label="纸团弹射队" type="button"><img class="logo" data-sprite="MENU_LOGO" alt=""><span>纸团弹射队</span></button><div class="hint"></div>
      <div class="score-dock" hidden><div class="score"></div><div class="level-label"></div></div>
      <div class="bird-dock" hidden><div class="birds" aria-label="纸团队列"></div><div class="bird-guide" role="status" aria-live="polite"><strong></strong><small></small></div><button class="ability" data-action="ability" hidden>释放技能 · 空格</button></div>
      <section class="panel" hidden data-expanded="false" aria-label="纸团弹射队控制栏">
        <div class="brand"><img data-sprite="MENU_LOGO" alt=""><strong>纸团弹射队</strong></div><div class="modes" hidden></div><div class="levels" aria-label="关卡选择"></div>
        <p class="status" role="status" aria-live="polite"></p><p class="detail" hidden></p><div class="result" hidden></div><div class="best" hidden></div>
        <button class="advance" data-action="next" hidden><span>下一关</span></button>
        <div class="actions">${action('pause','暂停')}${action('resume','继续')}${action('retry','重试')}<button data-ui="menu" aria-label="菜单" title="菜单" aria-expanded="false"><img class="icon" data-sprite="BUTTON_MENU" alt=""></button><button data-action="mute" aria-label="声音：开" title="关闭全部声音" aria-pressed="true"><img class="icon" data-sprite="BUTTON_SOUNDS_SMALL" alt=""><img class="sound-off" data-sprite="BUTTON_SOUNDS_OFF_SMALL" alt="" hidden></button>${action('exit','退出')}</div>
        <div class="drawer" hidden>
          <div class="drawer-tools"><button data-action="choose" aria-label="选关"><img data-sprite="BUTTON_MENU" alt="">选关</button><button data-action="open" hidden><img data-sprite="BUTTON_NEXTLEVEL" alt="">打开原视频</button><button data-ui="help" aria-expanded="false"><img data-sprite="MENU_TUTORIALS" alt="">玩法帮助</button></div>
          <div class="help" hidden><p>拉住纸团，松手发射。</p><p>攻防：发射前点候场纸团，换到弹弓。</p><p>飞行时按空格，或点技能按钮。</p>${Object.values(BIRDS).map(b=>'<p>'+b.name+'：'+b.ability+'，'+b.role+'。</p>').join('')}<p>墨芯碰撞后也会自动爆炸。</p><p>游戏期间防误触，Esc 退出后正常点视频。</p><p>攻防：墨盒连爆；金色机关开盾，石块机关放落石。</p><p>覆膜章怪从下方攻击；主印章先破护卫或装甲。</p><p>消灭全部章怪；Esc 退出并恢复页面。</p></div><details class="challenges"><summary>本页挑战 · 0/4</summary><div></div></details><div class="roster" aria-label="本局目标" hidden></div>
        </div>
      </section><div class="card-reaction" hidden><img alt=""><strong></strong></div><div class="toast" hidden aria-hidden="true"></div><button class="recall" data-action="recall" hidden>回到战场</button><button class="audio-notice" data-action="audioRetry" hidden>声音未能播放，点击重试</button>`;
    this.panel=this.el('.panel');this.status=this.el('.status');this.detail=this.el('.detail');this.hint=this.el('.hint');
    for(const [name,label] of [['classic','经典闯关'],['siege','首页攻防']] as const){const b=document.createElement('button');b.textContent=label;b.dataset.mode=name;b.setAttribute('aria-pressed',String(name==='classic'));b.addEventListener('click',()=>actions.mode(name));this.el('.modes').append(b);}
    this.el('.launcher').addEventListener('click',actions.choose);
    for(const b of this.shadow.querySelectorAll<HTMLButtonElement>('[data-action]'))b.addEventListener('click',()=>{const action=b.dataset.action as Exclude<keyof Actions,'level'|'mode'|'bird'>;actions[action]();});
    this.el('[data-ui=menu]').addEventListener('click',()=>this.menu(this.panel.dataset.expanded!=='true'));
    this.el('[data-ui=help]').addEventListener('click',()=>{const h=this.el('.help');h.hidden=!h.hidden;this.el('[data-ui=help]').setAttribute('aria-expanded',String(!h.hidden));this.relayout();});
    window.addEventListener('pointerdown',e=>{if(this.panel.dataset.expanded==='true'&&!e.composedPath().includes(this.host))this.menu(false);},{capture:true,signal:this.events.signal});
    // Session listeners are already cleared on an error; Escape must still restore the page.
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&this.phase!=='idle'){e.preventDefault();actions.exit();}},{capture:true,signal:this.events.signal});
    for(let i=0;i<LEVELS.length;i++){const b=document.createElement('button');b.className='level';b.dataset.level=String(i);b.setAttribute('aria-label','第 '+(i+1)+' 关：'+LEVELS[i].name);b.innerHTML='<span class="level-face">'+(i+1)+'</span><span class="mini-stars"></span>';b.addEventListener('click',()=>actions.level(i));this.el('.levels').append(b);}
    document.documentElement.append(this.host);
  }
  private el(selector:string){return this.shadow.querySelector<HTMLElement>(selector)!;}
  private menu(open:boolean){
    this.panel.dataset.expanded=String(open);this.el('.drawer').hidden=!open;this.el('[data-ui=menu]').setAttribute('aria-expanded',String(open));
    this.el('.roster').hidden=!open||this.modeName!=='siege'||this.cards.length===0;
    if(!open){this.el('.help').hidden=true;this.el('[data-ui=help]').setAttribute('aria-expanded','false');}
    this.relayout();
  }
  private toast(message:string){clearTimeout(this.toastTimer);const box=this.el('.toast');box.textContent=message;box.hidden=!message;if(message)this.toastTimer=window.setTimeout(()=>{box.hidden=true;},3200);}
  notify(message:string){this.toast(message);}
  challenges(completed:ReadonlySet<string>){const box=this.el('.challenges');box.querySelector('summary')!.textContent='本页挑战 · '+completed.size+'/'+CHALLENGES.length;const list=box.querySelector('div')!;list.replaceChildren();for(const c of CHALLENGES){const item=document.createElement('p');item.dataset.completed=String(completed.has(c.id));item.textContent=(completed.has(c.id)?'✓ ':'○ ')+c.name+' · +'+c.score;item.title=c.hint+('bird'in c?'，奖励'+BIRDS[c.bird].name:'');list.append(item);}}
  state(phase:Phase,detail='',status?:string){
    const labels={idle:'',selecting:'选择一个视频卡片',loading:'正在加载纸艺资源',ready:'拖动折信，松手发射',flying:'飞行中',paused:'已暂停',won:'挑战成功',lost:'再试一次',error:'暂时无法开始'};
    this.phase=phase;this.panel.dataset.phase=phase;this.panel.dataset.compact=String(innerWidth<950||innerHeight<650);this.panel.hidden=phase==='idle';this.el('.launcher').hidden=phase!=='idle';this.el('.land').hidden=phase==='idle'||phase==='error';
    const playing=['ready','flying','paused','won','lost'].includes(phase);
    this.el('.score-dock').hidden=!playing;this.el('.bird-dock').hidden=!['ready','flying','paused'].includes(phase);
    this.el('.modes').hidden=phase!=='selecting';this.el('.levels').hidden=phase!=='selecting'||this.modeName==='siege';this.el('.result').hidden=!['won','lost'].includes(phase);this.el('.best').hidden=!['won','lost'].includes(phase);this.el('.ability').hidden=phase!=='flying';
    this.status.textContent=status||labels[phase];this.detail.textContent=detail;this.detail.hidden=!detail||!['selecting','paused','error'].includes(phase);
    const visible:Record<string,boolean>={pause:['ready','flying'].includes(phase),resume:phase==='paused',retry:playing,mute:true,exit:true};
    this.el('[data-action=next]').hidden=phase!=='won';this.advanceLabel();
    for(const b of this.shadow.querySelectorAll<HTMLButtonElement>('.actions [data-action]'))b.hidden=!visible[b.dataset.action!];
    this.el('[data-action=open]').hidden=this.modeName==='siege'||!['won','lost'].includes(phase);this.el('[data-action=choose]').hidden=phase==='selecting';
    this.menu(false);
    if(['idle','selecting','loading','error'].includes(phase)){this.placement=undefined;Object.assign(this.panel.style,{left:'auto',right:'18px',top:'78px',bottom:'auto'});}
    if(phase==='selecting')this.toast('点选视频、广告、轮播或页面入口');else this.toast('');
    if(phase!=='selecting')this.hint.style.display='none';this.hudKey='';
    if(phase==='idle')this.el('.audio-notice').hidden=true;
  }
  mode(mode:'classic'|'siege'){
    this.modeName=mode;this.panel.dataset.mode=mode;
    for(const b of this.shadow.querySelectorAll<HTMLElement>('.modes button'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode));
    this.advanceLabel();this.hudKey='';
  }
  private advanceLabel(){const next=this.el('[data-action=next]'),label=this.modeName==='siege'?'下一战':this.currentLevel===LEVELS.length-1?'重新闯关':'下一关';next.setAttribute('aria-label',label);next.title=label;next.querySelector('span')!.textContent=label;}
  viewportHold(held:boolean){this.host.toggleAttribute('data-viewport-held',held);this.el('.recall').hidden=!held;}
  setCards(cards:{id:string;title:string;url:string;kind:TargetKind}[]){this.cards=cards;this.hudKey='';}
  levels(index:number,progress:Progress){this.currentLevel=index;for(const b of this.shadow.querySelectorAll<HTMLElement>('.level')){const i=Number(b.dataset.level),stars=progress[LEVELS[i].id]?.stars||0;b.setAttribute('aria-pressed',String(i===index));b.querySelector('.mini-stars')!.innerHTML=[0,1,2].map(n=>'<img alt="" src="'+this.url(n<stars?'UI_SCORE_STAR_YELLOW':'UI_SCORE_STAR_GREY')+'">').join('');b.title=LEVELS[i].name+' · 最高分：'+(progress[LEVELS[i].id]?.score||0);}}
  hud(g:Game,progress:Progress){
    const key=[g.state,g.shotsUsed,g.abilityUsed,g.score,g.pigsLeft,g.birds.join(','),this.phase,JSON.stringify(progress[g.level.id])].join(':');if(key===this.hudKey)return;this.hudKey=key;
    const active=g.state==='ready'?g.shotsUsed:g.shotsUsed-1;
    this.el('.birds').innerHTML=g.birds.map((kind,i)=>{const bird=BIRDS[kind],description=bird.name+' · '+bird.ability+' · '+bird.role+'；'+bird.instruction;const img='<img class="'+(i<active?'spent':i===active?'current':'')+'" src="'+this.url(bird.sprite)+'" title="'+description+'" alt="'+bird.name+(i<active?' 已使用':i===active?' 当前':' 待发射')+'">';return g.siege?'<button data-bird="'+i+'" aria-label="选择'+bird.name+' · 第'+(i+1)+'只" title="'+description+'；发射前点选上弹弓" aria-pressed="'+(i===active)+'" '+(g.state!=='ready'||i<g.shotsUsed||this.phase==='paused'?'disabled':'')+'>'+img+'</button>':img;}).join('');
    for(const b of this.shadow.querySelectorAll<HTMLButtonElement>('button[data-bird]'))b.addEventListener('click',()=>this.actions.bird(Number(b.dataset.bird)));
    const bird=BIRDS[g.bird.birdKind!],guide=this.el('.bird-guide');guide.dataset.kind=g.bird.birdKind;guide.hidden=this.phase==='paused';
    const heading=bird.name+' · '+bird.role,tip=g.abilityUsed?bird.feedback:bird.instruction;
    if(guide.querySelector('strong')!.textContent!==heading)guide.querySelector('strong')!.textContent=heading;
    if(guide.querySelector('small')!.textContent!==tip)guide.querySelector('small')!.textContent=tip;
    const progressLabel=g.siege?'已清除 '+g.targets.filter(t=>t.cleared).length+'/'+g.targets.length:'剩余 '+g.pigsLeft;
    this.el('.score').innerHTML=g.score.toLocaleString()+'<small>'+(g.siege?'':'<img src="'+this.url('PIGLETTE_SMALL_03')+'" alt="章怪">')+progressLabel+'</small>';
    this.el('.score-dock').setAttribute('aria-label','得分 '+g.score+'，'+progressLabel);
    const levelLabel=this.el('.level-label');levelLabel.hidden=g.siege&&g.bestCombo<2;levelLabel.textContent=g.siege?(g.bestCombo>1?g.bestCombo+' 连击 +'+g.comboBonus.toLocaleString():''):'第 '+(g.levelIndex+1)+' / '+LEVELS.length+' 关';
    if(g.siege){
      const roster=this.el('.roster');roster.replaceChildren();
      g.targets.forEach((t,i)=>{const card=this.cards.find(c=>c.id===t.id);if(!card)return;const item=document.createElement(t.cleared&&card.kind==='video'?'a':'span');item.dataset.target=t.id;item.dataset.cleared=String(t.cleared);item.textContent=(t.cleared?'已清除 · ':({video:'视频',ad:'广告',banner:'轮播',control:'入口'}[card.kind])+' · ')+(i+1)+' '+card.title;item.title=card.title;if(item instanceof HTMLAnchorElement){item.href=card.url;item.target='_blank';item.rel='noopener noreferrer';item.setAttribute('aria-label','打开已攻破的视频：'+card.title);}roster.append(item);});
    }
    const ability=this.el('.ability') as HTMLButtonElement;ability.hidden=g.state!=='flying'||g.bird.birdKind==='red'||this.phase==='paused';ability.disabled=!g.canAbility;ability.textContent=g.abilityUsed?'技能已释放':BIRDS[g.bird.birdKind!].ability+' · 空格';
    this.el('.result').innerHTML=[0,1,2].map(i=>'<img alt="'+(i<g.stars?'获得星星':'未获得星星')+'" src="'+this.url(i<g.stars?'BIG_STAR_'+(i+1):'UI_SCORE_STAR_GREY')+'">').join('');
    this.el('.best').textContent='最佳 '+Math.max(progress[g.level.id]?.score||0,g.score).toLocaleString();this.relayout();
  }
  mark(r:DOMRect|null){this.hint.style.display=r?'block':'none';if(r)Object.assign(this.hint.style,{left:r.x+'px',top:r.y+'px',width:r.width+'px',height:r.height+'px'});}
  private relayout(){if(this.placement){const p=this.placement;this.place(p.target,p.sling,p.targets);}}
  place(target:Rect,sling:{x:number;y:number},targets=[target]){
    this.placement={target,sling,targets};this.panel.dataset.compact=String(innerWidth<950||innerHeight<650);
    const occupied:Rect[]=[{x:sling.x-106,y:sling.y-106,width:212,height:212},...targets.map(t=>({x:t.x-12,y:Math.min(t.y,t.y+t.height-220),width:t.width+24,height:Math.max(t.height,220)+12}))];
    const surfaces=[this.el('.bird-dock'),this.panel,this.el('.score-dock')];
    for(const surface of surfaces){
      if(surface.hidden)continue;const {width,height}=surface.getBoundingClientRect();
      const left=18,right=Math.max(18,innerWidth-width-18),bottom=Math.max(74,innerHeight-height-18),top=78;
      // Keep the bird controls in a stable corner; target avoidance must never move them onto the banner logo.
      const candidates=surface===this.panel?[{x:left,y:bottom},{x:right,y:bottom},{x:left,y:top},{x:right,y:top}]:surface.classList.contains('bird-dock')?[{x:right,y:bottom}]:[{x:right,y:top},{x:left,y:top},{x:right,y:bottom},{x:left,y:bottom}];
      const overlap=(p:{x:number;y:number})=>occupied.reduce((sum,r)=>sum+Math.max(0,Math.min(p.x+width,r.x+r.width)-Math.max(p.x,r.x))*Math.max(0,Math.min(p.y+height,r.y+r.height)-Math.max(p.y,r.y)),0);
      const best=candidates.reduce((a,b)=>overlap(b)<overlap(a)?b:a);
      Object.assign(surface.style,{left:best.x+'px',top:best.y+'px',right:'auto',bottom:'auto'});occupied.push({...best,width,height});
    }
  }
  mountCanvas(){this.removeCanvas();const c=document.createElement('canvas');c.setAttribute('aria-label','纸团弹射队游戏画面');this.shadow.insertBefore(c,this.el('.score-dock'));this.canvas=c;return c;}
  removeCanvas(){this.canvas?.remove();this.canvas=null;this.placement=undefined;clearTimeout(this.reactionTimer);this.reactionActive=false;this.cards=[];this.el('.roster').replaceChildren();this.el('.card-reaction').hidden=true;}
  cardReaction(_title:string,remaining:number,total:number,won:boolean){
    clearTimeout(this.reactionTimer);this.reactionActive=true;const box=this.el('.card-reaction');box.dataset.state=won?'won':'hit';
    box.querySelector('strong')!.textContent=won?'已清除':remaining<total?'击破 '+(total-remaining)+' / '+total:'命中！';box.querySelector('img')!.src=this.url(won?'BIG_STAR_2':'PIGLETTE_SMALL_03');
    this.reactionTimer=window.setTimeout(()=>{this.reactionActive=false;box.hidden=true;},won?1500:900);
  }
  moveReaction(r:Rect){if(!this.reactionActive)return;const box=this.el('.card-reaction');box.hidden=r.y+r.height<0||r.y>innerHeight||r.x+r.width<0||r.x>innerWidth;if(box.hidden)return;box.style.left=Math.max(12,Math.min(innerWidth-150,r.x+r.width/2-60))+'px';box.style.top=Math.max(12,r.y-49)+'px';}
  muted(value:boolean){this.effectsMuted=value;this.soundState();}
  musicMuted(value:boolean){this.backgroundMuted=value;this.soundState();}
  private soundState(){const b=this.el('[data-action=mute]'),enabled=!this.effectsMuted||!this.backgroundMuted;b.setAttribute('aria-label','声音：'+(enabled?'开':'关'));b.setAttribute('aria-pressed',String(enabled));b.title=enabled?'关闭全部声音':'开启声音';this.el('.sound-off').hidden=enabled;}
  audioError(failed:boolean){this.el('.audio-notice').hidden=!failed;}
  icons(url:(p:string)=>string,files:Record<string,string>){
    this.url=name=>url('media/'+files[name]);
    for(const [key,name] of Object.entries({scene:'BACKGROUND_1_LAYER_1',grass:'FOREGROUND_1_LAYER_2',ground:'FOREGROUND_1_LAYER_1','score-box':'UI_SCORE_BOX_GREY'}))this.host.style.setProperty('--'+key,'url('+JSON.stringify(this.url(name))+')');
    for(const img of this.shadow.querySelectorAll<HTMLImageElement>('[data-sprite]'))img.src=this.url(img.dataset.sprite!);
    for(const e of this.shadow.querySelectorAll<HTMLElement>('.level-face'))e.style.backgroundImage='url('+JSON.stringify(this.url('BUTTON_EMPTY'))+')';
    for(const [action,name] of Object.entries({retry:'BUTTON_RESTART',pause:'INGAME_BUTTON_PAUSE',resume:'BUTTON_RESUME',exit:'BUTTON_X_CLOSE',next:'BUTTON_NEXTLEVEL'})){const b=this.el('[data-action='+action+']');const img=document.createElement('img');img.className='icon';img.alt='';img.src=this.url(name);b.prepend(img);}
  }
  destroy(){this.events.abort();clearTimeout(this.toastTimer);clearTimeout(this.reactionTimer);this.host.remove();}
}

