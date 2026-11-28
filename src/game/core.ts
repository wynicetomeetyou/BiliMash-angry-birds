import {World, Vec2, Circle, Box, type Body} from 'planck';
import {BIRDS, LEVELS, type BirdKind, type Material, type Level} from './levels.ts';
import type {Tactics,PigKind} from './tactics.ts';
export type Point={x:number;y:number};
export type Rect=Point & {width:number;height:number};
export type Layout={target:Rect;sling:Point;floor:number;pig:Point;direction:number;width:number;height:number};
export type TargetKind='video'|'ad'|'banner'|'control';
export type TargetSpec={id:string;rect:Rect;material:Material;kind?:TargetKind}&Tactics;
export type BattleTarget=TargetSpec & {cleared:boolean;shielded?:boolean;phase?:'guarded'|'armored'|'exposed'|'defeated'};
export type Entity={id:number;kind:'bird'|'pig'|'block'|'tnt'|'mechanism';material:Material;birdKind?:BirdKind;targetId?:string;body:Body;width:number;height:number;hp:number;maxHp:number;alive:boolean;pigKind?:PigKind;armor?:number;bossCore?:boolean;armedAt?:number;dropped?:boolean;ricocheted?:boolean};
export type GameEvent={type:'damage'|'break'|'target-hit'|'bird-hit'|'won'|'lost'|'next-bird'|'ability'|'explosion'|'card-cleared'|'mechanism'|'chain'|'shield-hit'|'armor-break'|'boss-phase'|'boss-defeated'|'ricochet';entity:Entity;position:Point};
export const SCALE=30, DT=1/120;
export function makeLayout(r:Rect,view:{width:number;height:number},kind:TargetKind='video'):Layout{
  if(![r.x,r.y,r.width,r.height,view.width,view.height].every(Number.isFinite)||r.width<(kind==='control'?24:120)||r.height<(kind==='control'?18:85))throw new Error('目标已变化，请重新选择');
  if(view.width<320||view.height<280)throw new Error('窗口太小，请展开浏览器');
  const center=r.x+r.width/2,floor=view.height-(view.width<=950||view.height<=650?35:60);
  return {target:{...r},sling:{x:view.width/2,y:floor-85},floor,pig:{x:center,y:kind==='control'?r.y+r.height/2:r.y+r.height-8-Math.min(24,r.height*.17)},direction:center>=view.width/2?1:-1,width:view.width,height:view.height};
}
function launchPower(layout:Layout){return Math.max(.28,Math.sqrt(20*(layout.height+layout.width*.25)/SCALE)/80);}
export function clampPull(p:Point):Point{
  if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return{x:0,y:0};
  const factor=Math.min(1,80/(Math.hypot(p.x,p.y)||1));return{x:p.x*factor,y:p.y*factor};
}
function spawnBird(world:World,position:Point,kind:BirdKind='red'):Body{
  const b=world.createDynamicBody({position:Vec2(position.x/SCALE,position.y/SCALE),bullet:true,allowSleep:true}),spec=BIRDS[kind];
  b.createFixture(Circle(spec.radius/SCALE),{density:spec.density,friction:.4,restitution:.35,filterCategoryBits:2});return b;
}
function shoot(body:Body,layout:Layout,pull:Point){
  const p=clampPull(pull);body.setType('dynamic');body.setPosition(Vec2((layout.sling.x+p.x)/SCALE,(layout.sling.y+p.y)/SCALE));body.setLinearVelocity(Vec2(-p.x*launchPower(layout),-p.y*launchPower(layout)));body.setAwake(true);
}
export function predict(layout:Layout,pull:Point,steps=180,kind:BirdKind='red'):Point[]{
  const w=new World(Vec2(0,10)),b=spawnBird(w,layout.sling,kind);shoot(b,layout,pull);const result:Point[]=[];
  for(let i=0;i<steps;i++){w.step(DT);const p=b.getPosition();result.push({x:p.x*SCALE,y:p.y*SCALE});}w.destroyBody(b);return result;
}
export class Game{
  world=new World(Vec2(0,10));entities:Entity[]=[];events:GameEvent[]=[];
  state:'ready'|'flying'|'won'|'lost'='ready';time=0;bird:Entity;layout:Layout;levelIndex:number;
  birdContact=false;abilityUsed=false;shotsUsed=0;score=0;stars=0;
  readonly siege:boolean;readonly targets:BattleTarget[];readonly birds:BirdKind[];
  bestCombo=0;comboBonus=0;shotCombo=0;private definition:Level;
  private platforms=new Map<string,Body>();private ground:Body;
  private pendingBirdHit=false;private impacts=new Map<Entity,number>();private disposed=false;private stillTime=0;private contactTime=0;
  private clock=0;private lowerHits=new Set<Entity>();private bankHits=new Set<Entity>();private shieldHitAt=new Map<number,number>();
  get level(){return this.definition;}
  get remaining(){return this.birds.slice(this.shotsUsed);}
  get pigsLeft(){return this.entities.filter(e=>e.kind==='pig'&&e.alive).length;}
  get canAbility(){return this.state==='flying'&&this.bird.alive&&this.bird.birdKind!=='red'&&!this.abilityUsed;}
  constructor(layout:Layout,levelIndex=0,options:{targets?:TargetSpec[]}={}){
    this.layout=layout;this.levelIndex=Number.isInteger(levelIndex)&&LEVELS[levelIndex]?levelIndex:0;
    this.siege=!!options.targets;
    if(options.targets&&(options.targets.length<1||options.targets.length>4||new Set(options.targets.map(t=>t.id)).size!==options.targets.length||options.targets.some(t=>![t.rect.x,t.rect.y,t.rect.width,t.rect.height].every(Number.isFinite)||t.rect.width<(t.kind==='control'?24:120)||t.rect.height<(t.kind==='control'?18:85))))throw new Error('战场需要 1–4 个不同的页面目标');
    this.targets=(options.targets||[{id:'primary',rect:layout.target,material:'wood' as const}]).map(t=>({...t,rect:{...t.rect},cleared:false}));
    this.birds=this.siege?['red','blue','yellow','bomb','bomb']:[...LEVELS[this.levelIndex].birds];
    this.definition=this.siege?{id:'page-siege',name:'首页攻防',hint:'按材质选纸团，一发击破多张卡片可以连击。',birds:this.birds,pigs:[0],blocks:[]}:LEVELS[this.levelIndex];
    const floor=this.ground=this.world.createBody({position:Vec2(layout.width/2/SCALE,(layout.floor+12)/SCALE)});floor.createFixture(Box((layout.width+400)/2/SCALE,12/SCALE),{friction:.7});
    for(const target of this.targets){
      const r=target.rect,center=r.x+r.width/2,radius=target.kind==='control'?Math.min(18,Math.max(12,r.height*.45)):Math.min(24,r.height*.17),bottom=target.kind==='control'?r.y+r.height/2+radius:r.y+r.height-8;
      if(target.mechanism){const trigger=this.add('mechanism',{x:center,y:r.y+r.height/2},Math.min(36,r.width),Math.min(32,r.height),'wood',1,false,undefined,target.id);trigger.body.setType('static');continue;}
      if(target.kind!=='control'){const platform=this.world.createBody({position:Vec2(center/SCALE,(bottom+8)/SCALE)});platform.createFixture(Box(r.width/2/SCALE,8/SCALE),{friction:.7,filterMaskBits:0xfffd});this.platforms.set(target.id,platform);}
      const spread=Math.min(168,(r.width-180)/2),pigs=this.siege?(target.kind==='banner'&&r.width>=420?[-spread,0,spread]:[0]):this.level.pigs;
      const blocks=target.kind==='control'?[]:this.siege?pigs.flatMap(x=>[{x:x-60,y:42,width:83,vertical:true,material:target.material},{x:x+60,y:42,width:83,vertical:true,material:target.material},{x,y:94,width:168,material:target.material}]):this.level.blocks;
      target.phase=target.boss;
      for(const x of pigs){const core=!!target.boss&&x===0,kind=core?'king':target.pig||'normal',size=core?radius*2.35:radius*2;
        const pig=this.add('pig',{x:center+x,y:bottom-size/2},size,size,'wood',core?8:4,false,undefined,target.id);pig.pigKind=kind;pig.bossCore=core;pig.armor=core&&target.boss==='armored'?14:kind==='helmet'?9:0;
        if(target.kind==='control')pig.body.setType('static');if(kind==='patrol')pig.body.setType('kinematic');}
      for(const b of blocks)this.add('block',{x:center+b.x,y:bottom-b.y},b.width,20,b.material,b.material==='glass'?8:b.material==='stone'?34:18,b.vertical,undefined,target.id);
      if(target.fuse?.length)this.add('tnt',{x:center+Math.min(90,r.width/2-22),y:bottom-19},36,38,'wood',2,false,undefined,target.id);
    }
    for(const t of this.targets)if(t.mechanism==='switch')for(const id of t.affects||[]){const affected=this.targets.find(t=>t.id===id);if(affected)affected.shielded=true;}
    this.bird=this.newBird(this.birds[0]);
    // The viewport floor must not push page targets around while they enter from below.
    this.world.on('pre-solve',contact=>{
      const a=contact.getFixtureA().getBody(),b=contact.getFixtureB().getBody();
      const entity=(a===this.ground?b:b===this.ground?a:undefined)?.getUserData() as Entity|undefined;
      const target=this.targets.find(t=>t.id===entity?.targetId);
      if(target&&target.rect.y+target.rect.height>this.layout.floor)contact.setEnabled(false);
    });
    this.world.on('post-solve',(contact,impulse)=>{
      if(this.state!=='flying')return;
      const impact=Math.max(...impulse.normalImpulses,0),entities=[contact.getFixtureA(),contact.getFixtureB()].map(f=>f.getBody().getUserData() as Entity|undefined);
      const bird=entities.find(e=>e?.kind==='bird');
      if(bird&&impact>1.2){
        const victim=entities.find(e=>e?.kind==='pig');
        if(victim){if(bird.body.getPosition().y>victim.body.getPosition().y+victim.height/SCALE*.12)this.lowerHits.add(victim);if(bird.ricocheted)this.bankHits.add(victim);}
        else bird.ricocheted=true;
      }
      for(const e of entities){
        if(e?.kind==='bird'&&impact>1.2&&!this.birdContact)this.pendingBirdHit=true;
        if(e&&e.alive&&e.kind!=='bird'&&impact>1.2){
          const bonus=bird?.birdKind==='blue'&&e.material==='glass'?3:bird?.birdKind==='yellow'&&this.abilityUsed&&e.material==='wood'?2.5:1;
          this.impacts.set(e,Math.max((impact-1.2)*bonus,this.impacts.get(e)||0));
        }
      }
    });
    for(let i=0;i<90;i++)this.world.step(DT);
  }
  private add(kind:Entity['kind'],p:Point,w:number,h:number,material:Material,hp:number,vertical=false,birdKind?:BirdKind,targetId?:string){
    const body=kind==='bird'?spawnBird(this.world,p,birdKind):this.world.createDynamicBody({position:Vec2(p.x/SCALE,p.y/SCALE),angle:vertical?Math.PI/2:0});
    if(kind!=='bird')body.createFixture(kind==='pig'?Circle(w/2/SCALE):Box(w/2/SCALE,h/2/SCALE),{density:kind==='pig'?1:material==='glass'?1.4:2,friction:.6,restitution:.06});
    const e:Entity={id:this.entities.length,kind,birdKind,targetId,body,width:w,height:h,material,hp,maxHp:hp,alive:true};body.setUserData(e);this.entities.push(e);return e;
  }
  private newBird(kind:BirdKind){const s=BIRDS[kind],e=this.add('bird',this.layout.sling,s.width,s.height,'wood',Infinity,false,kind);e.body.setType('static');return e;}
  chooseBird(index:number){
    if(!this.siege||this.disposed||this.state!=='ready'||!Number.isInteger(index)||index<this.shotsUsed||index>=this.birds.length||index===this.shotsUsed)return false;
    [this.birds[this.shotsUsed],this.birds[index]]=[this.birds[index],this.birds[this.shotsUsed]];
    const old=this.bird;this.world.destroyBody(old.body);old.alive=false;this.entities=this.entities.filter(e=>e!==old);this.bird=this.newBird(this.birds[this.shotsUsed]);return true;
  }
  awardBird(kind:BirdKind){if(this.disposed||!this.siege||this.birds.length>=8||this.state==='won'||this.state==='lost')return false;this.birds.push(kind);return true;}
  syncTargets(entries:{id:string;rect:Rect}[],view:{width:number;height:number}){
    if(this.disposed)return;
    for(const {id,rect:r} of entries){
      const target=this.targets.find(t=>t.id===id);if(!target)continue;const old=target.rect;
      const dx=r.x+r.width/2-old.x-old.width/2,dy=target.kind==='control'?r.y+r.height/2-old.y-old.height/2:r.y+r.height-old.y-old.height;
      if(dx||dy)for(const e of this.entities)if(e.alive&&e.targetId===id){const p=e.body.getPosition();e.body.setPosition(Vec2(p.x+dx/SCALE,p.y+dy/SCALE));}
      const platform=this.platforms.get(id);if(platform){platform.setPosition(Vec2((r.x+r.width/2)/SCALE,(r.y+r.height)/SCALE));if(r.width!==old.width){const fixture=platform.getFixtureList();if(fixture)platform.destroyFixture(fixture);platform.createFixture(Box(r.width/2/SCALE,8/SCALE),{friction:.7,filterMaskBits:0xfffd});}}
      target.rect={...r};
    }
    const target=this.targets[0];if(!target)return;const next=makeLayout(target.rect,view,target.kind);
    const resized=next.width!==this.layout.width||next.height!==this.layout.height;
    this.layout={...next,direction:this.layout.direction};
    if(resized){this.ground.setPosition(Vec2(next.width/2/SCALE,(next.floor+12)/SCALE));const f=this.ground.getFixtureList();if(f)this.ground.destroyFixture(f);this.ground.createFixture(Box((next.width+400)/2/SCALE,12/SCALE),{friction:.7});}
    if(this.state==='ready')this.bird.body.setPosition(Vec2(next.sling.x/SCALE,next.sling.y/SCALE));
  }
  private emit(type:GameEvent['type'],e:Entity,p?:Point){const v=e.body.getPosition();this.events.push({type,entity:e,position:p||{x:v.x*SCALE,y:v.y*SCALE}});}
  private containProtectedPigs(){
    for(const e of this.entities)if(e.alive&&e.kind==='pig'){
      const target=this.targets.find(t=>t.id===e.targetId);
      if(!target?.shielded&&!(e.bossCore&&(target?.phase==='guarded'||target?.phase==='armored')))continue;
      // Protected pigs can react to impacts, but cannot be knocked out of reach before their weak point opens.
      const r=target!.rect,p=e.body.getPosition(),x=Math.max(r.x+e.width/2,Math.min(r.x+r.width-e.width/2,p.x*SCALE)),y=Math.max(r.y+e.height/2,Math.min(r.y+r.height-e.height/2-8,p.y*SCALE));
      if(Math.abs(x-p.x*SCALE)>.01||Math.abs(y-p.y*SCALE)>.01){e.body.setPosition(Vec2(x/SCALE,y/SCALE));e.body.setLinearVelocity(Vec2(0,0));e.body.setAngularVelocity(0);}
    }
  }
  launch(pull:Point){
    if(this.disposed||this.state!=='ready'||Math.hypot(pull.x,pull.y)<6||!Number.isFinite(pull.x+pull.y))return false;
    shoot(this.bird.body,this.layout,pull);this.shotsUsed++;this.shotCombo=0;this.state='flying';return true;
  }
  activateAbility(){
    if(this.disposed||!this.canAbility)return false;this.abilityUsed=true;this.emit('ability',this.bird);
    const b=this.bird.body,p=b.getPosition().clone(),v=b.getLinearVelocity().clone();
    if(this.bird.birdKind==='yellow')b.setLinearVelocity(Vec2(v.x*1.85,v.y*1.85));
    if(this.bird.birdKind==='blue')for(const sign of [-1,1]){
      const clone=this.add('bird',{x:p.x*SCALE,y:p.y*SCALE+sign*27},31,30,'wood',Infinity,false,'blue');clone.body.setLinearVelocity(Vec2(v.x,v.y+sign*3.2));
    }
    if(this.bird.birdKind==='bomb'){
      const origin={x:p.x*SCALE,y:p.y*SCALE};this.emit('explosion',this.bird,origin);
      this.bird.alive=false;this.world.destroyBody(b);
      this.blast(origin,55);
      this.checkVictory();
    }
    return true;
  }
  private blast(origin:Point,strength:number){
    for(const e of [...this.entities]){
      if(!e.alive||e.kind==='bird')continue;const pos=e.body.getPosition(),dx=pos.x*SCALE-origin.x,dy=pos.y*SCALE-origin.y,dist=Math.hypot(dx,dy);
      if(dist>150)continue;const power=1-dist/180;e.body.applyLinearImpulse(Vec2((dx/(dist||1))*power*15,(dy/(dist||1)-.6)*power*15),pos,true);this.damage(e,power*strength);
    }
  }
  private arm(e:Entity,delay=.14){if(e.alive&&e.armedAt===undefined)e.armedAt=this.clock+delay;}
  private detonate(e:Entity){
    const p=e.body.getPosition(),origin={x:p.x*SCALE,y:p.y*SCALE};e.alive=false;this.world.destroyBody(e.body);this.emit('explosion',e,origin);this.emit('chain',e,origin);
    const target=this.targets.find(t=>t.id===e.targetId);for(const id of target?.fuse||[])for(const other of this.entities)if(other.kind==='tnt'&&other.targetId===id)this.arm(other,.18);
    this.blast(origin,36);
  }
  private mechanism(e:Entity,target:BattleTarget){
    e.alive=false;this.world.destroyBody(e.body);target.cleared=true;this.score+=1000;this.emit('mechanism',e);this.emit('card-cleared',e);
    for(const id of target.affects||[]){const affected=this.targets.find(t=>t.id===id&&!t.cleared);if(!affected)continue;
      if(target.mechanism==='switch')affected.shielded=false;
      else for(const dx of [-35,35]){const r=affected.rect,rock=this.add('block',{x:r.x+r.width/2+dx,y:r.y-65},83,20,'stone',60,false,undefined,id);rock.dropped=true;rock.body.setLinearVelocity(Vec2(0,8));}
    }
  }
  private damage(e:Entity,amount:number,fromBelow=false){
    if(!e.alive)return;const target=this.targets.find(t=>t.id===e.targetId);
    if(e.kind==='tnt'){this.arm(e);return;}
    if(e.kind==='mechanism'&&target){this.mechanism(e,target);return;}
    if(e.kind==='pig'&&(target?.shielded||(e.bossCore&&target?.phase==='guarded'))){if(this.clock-(this.shieldHitAt.get(e.id)??-1)>.15){this.emit('shield-hit',e);this.shieldHitAt.set(e.id,this.clock);}return;}
    if(e.kind==='pig'&&(e.armor||0)>0&&(!fromBelow||e.bossCore)){
      const armor=e.armor!;e.armor=Math.max(0,armor-amount);this.emit('target-hit',e);if(e.armor===0){this.emit('armor-break',e);if(e.bossCore&&target){target.phase='exposed';this.emit('boss-phase',e);}}
      if(e.bossCore)return;amount=Math.max(0,amount-armor)*.5;if(!amount)return;
    }
    e.hp-=amount;this.emit(e.kind==='pig'?'target-hit':'damage',e);
    if(e.hp<=0){e.alive=false;this.emit('break',e);this.world.destroyBody(e.body);this.score+=e.kind==='pig'?5000:e.material==='stone'?1000:500;
      if(target?.phase==='guarded'&&!this.entities.some(other=>other.kind==='pig'&&other.alive&&other.targetId===target.id&&!other.bossCore)){target.phase='exposed';const core=this.entities.find(other=>other.bossCore&&other.alive&&other.targetId===target.id);if(core)this.emit('boss-phase',core);}
      if(e.kind==='pig'&&target&&!target.cleared&&!this.entities.some(other=>other.kind==='pig'&&other.alive&&other.targetId===target.id)){
        target.cleared=true;if(target.boss){target.phase='defeated';this.emit('boss-defeated',e);}if(this.siege){this.shotCombo++;this.bestCombo=Math.max(this.bestCombo,this.shotCombo);const bonus=(this.shotCombo-1)*2500;this.comboBonus+=bonus;this.score+=bonus;this.clearTarget(target.id);this.emit('card-cleared',e);}
      }
    }
  }
  private clearTarget(id:string){
    const platform=this.platforms.get(id);if(platform){this.world.destroyBody(platform);this.platforms.delete(id);}
    for(const e of this.entities)if(e.alive&&e.targetId===id){if(e.kind==='tnt'){this.arm(e);continue;}e.alive=false;this.emit('break',e);this.world.destroyBody(e.body);}
  }
  private checkVictory(){
    if(this.state==='flying'&&this.pigsLeft===0){this.state='won';this.score+=this.remaining.length*10000;const par=this.siege?this.targets.length:1;this.stars=this.shotsUsed<=par?3:this.shotsUsed===par+1?2:1;this.emit('won',this.bird);}
  }
  private finishShot(){
    if(this.remaining.length){
      for(const e of this.entities)if(e.kind==='bird'&&e.alive){e.alive=false;this.world.destroyBody(e.body);}
      this.bird=this.newBird(this.remaining[0]);this.state='ready';this.time=0;this.stillTime=0;this.contactTime=0;this.birdContact=false;this.pendingBirdHit=false;this.abilityUsed=false;this.emit('next-bird',this.bird);
    }else {this.state='lost';this.emit('lost',this.bird);}
  }
  step(){
    if(this.disposed||this.state==='won'||this.state==='lost')return;this.clock+=DT;
    for(const e of this.entities)if(e.alive&&e.pigKind==='patrol'){const r=this.targets.find(t=>t.id===e.targetId)!.rect;e.body.setPosition(Vec2((r.x+r.width/2+Math.sin(this.clock*1.8)*Math.min(26,r.width*.12))/SCALE,(r.y+r.height-8-e.height/2)/SCALE));e.body.setLinearVelocity(Vec2(0,0));}
    this.world.step(DT);this.containProtectedPigs();if(this.state!=='flying')return;this.time+=DT;
    if(this.pendingBirdHit){this.birdContact=true;this.pendingBirdHit=false;this.emit('bird-hit',this.bird);}
    for(const [e,damage] of this.impacts){const hp=e.hp;this.damage(e,damage,this.lowerHits.has(e));if(e.hp<hp&&this.bankHits.has(e))this.emit('ricochet',e);}this.impacts.clear();this.lowerHits.clear();this.bankHits.clear();
    for(const e of this.entities)if(e.alive&&e.kind==='tnt'&&e.armedAt!==undefined&&e.armedAt<=this.clock)this.detonate(e);this.checkVictory();
    if(this.birdContact)this.contactTime+=DT;
    if(this.state==='flying'&&this.bird.birdKind==='bomb'&&this.contactTime>.65&&!this.abilityUsed)this.activateAbility();
    const active=this.entities.filter(e=>e.alive),quiet=active.every(e=>e.body.getLinearVelocity().length()<.15&&Math.abs(e.body.getAngularVelocity())<.15);
    this.stillTime=quiet?this.stillTime+DT:0;
    const birds=active.filter(e=>e.kind==='bird'),out=birds.every(e=>{const x=e.body.getPosition().x*SCALE;return x<-100||x>this.layout.width+100;});
    const structureQuiet=active.filter(e=>e.kind!=='bird').every(e=>e.body.getLinearVelocity().length()<.15&&Math.abs(e.body.getAngularVelocity())<.15);
    const litFuse=active.some(e=>e.kind==='tnt'&&e.armedAt!==undefined);
    if(this.state==='flying'&&!litFuse&&(this.time>10||(this.time>1&&this.stillTime>1.3)||(this.time>1.5&&out&&structureQuiet)))this.finishShot();
    if(this.events.length>200)this.events.splice(0,this.events.length-200);
  }
  destroy(){if(this.disposed)return;this.disposed=true;this.impacts.clear();this.platforms.clear();this.events=[];for(let b=this.world.getBodyList();b;){const next=b.getNext();this.world.destroyBody(b);b=next;}}
}

