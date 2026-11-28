import {Game,SCALE,predict,type Point,type Rect,type GameEvent} from '../game/core.ts';
import type {Images} from './media.ts';
import {BIRDS} from '../game/levels.ts';
import {waitingBirdSlots} from './bird-queue.ts';
type Effect={x:number;y:number;age:number;name:string;vx:number;vy:number;life:number;size:number;rotation:number};
export class Renderer{
  canvas:HTMLCanvasElement;ctx:CanvasRenderingContext2D;images:Images;effects:Effect[]=[];
  private trails=new Map<number,Point[]>();private predicted:Point[]=[];private pullKey='';private victoryTime=0;
  constructor(canvas:HTMLCanvasElement,images:Images){this.canvas=canvas;this.ctx=canvas.getContext('2d')!;this.images=images;}
  sprite(name:string,x:number,y:number,w?:number,h?:number,angle=0,flip=1){
    const img=this.images.get(name);if(!img)return;const c=this.ctx;c.save();c.translate(x,y);c.rotate(angle);c.scale(flip,1);c.drawImage(img,-(w||img.width)/2,-(h||img.height)/2,w||img.width,h||img.height);c.restore();
  }
  event(e:GameEvent,target:Rect){
    if(e.type==='won'||e.type==='card-cleared')for(let i=0;i<18;i++){const angle=i*Math.PI/9;this.effects.push({x:target.x+target.width/2,y:target.y+target.height/2,age:0,name:'BIG_STAR_'+(i%3+1),vx:Math.cos(angle)*190,vy:Math.sin(angle)*150-120,life:1.3,size:24+i%3*7,rotation:angle});}
    if(e.type==='won'||e.type==='card-cleared')for(let i=0;i<12;i++)this.effects.push({x:target.x+target.width*(.15+(i%4)*.23),y:target.y+target.height*(.2+Math.floor(i/4)*.3),age:0,name:'EXPLOSION_CLOUD_1',vx:(i%4-1.5)*90,vy:-100+Math.floor(i/4)*40,life:1.1,size:Math.min(120,target.width*.38),rotation:Math.random()*6});
    if(e.type==='next-bird'){this.trails.clear();this.pullKey='';}
    if(e.type==='ability'&&(e.entity.birdKind==='blue'||e.entity.birdKind==='yellow')){
      const color=e.entity.birdKind==='blue'?'BLUE':'YELLOW';
      for(let i=0;i<9;i++)this.effects.push({x:e.position.x,y:e.position.y,age:0,name:color+'_FEATHER_'+(i%3+1),vx:(i%3-1)*90,vy:-90+Math.floor(i/3)*90,life:.55,size:16,rotation:i});
    }
    if(e.type==='explosion')for(let i=0;i<14;i++)this.effects.push({x:e.position.x,y:e.position.y,age:0,name:'EXPLOSION_CLOUD_1',vx:(Math.random()-.5)*230,vy:(Math.random()-.5)*230,life:.8,size:72,rotation:Math.random()*6});
    if(e.type==='bird-hit')for(let i=0;i<5;i++)this.effects.push({x:e.position.x,y:e.position.y,age:0,name:e.entity.birdKind==='bomb'?'SMOKE_CLOUD_1':(e.entity.birdKind==='blue'?'BLUE':e.entity.birdKind==='yellow'?'YELLOW':'RED')+'_FEATHER_'+(i%3+1),vx:(Math.random()-.5)*100,vy:-70-Math.random()*60,life:1,size:14,rotation:Math.random()*6});
    if(e.type==='armor-break'||e.type==='shield-hit'||e.type==='boss-phase')for(let i=0;i<7;i++)this.effects.push({x:e.position.x,y:e.position.y,age:0,name:e.type==='armor-break'?'ROCK_PARTICLE_'+(i%3+1):'BIG_STAR_1',vx:(i-3)*30,vy:-60-Math.random()*70,life:.65,size:e.type==='armor-break'?15:10,rotation:i});
    if(e.type==='break'){
      for(let i=0;i<8;i++)this.effects.push({x:e.position.x,y:e.position.y,age:0,name:e.entity.kind==='pig'?'SMOKE_CLOUD_1':e.entity.material==='glass'?'LIGHT_PARTICLE_'+(i%5+1):'WOOD_PARTICLE_'+(i%3+1),vx:(Math.random()-.5)*180,vy:-30-Math.random()*130,life:e.entity.kind==='pig'?0.6:0.9,size:e.entity.kind==='pig'?36:14,rotation:Math.random()*6});
    }
    this.effects=this.effects.slice(-64);
  }
  draw(g:Game,offset:Point,pull:Point|null,dt:number){
    const c=this.ctx,dpr=Math.min(devicePixelRatio||1,2),w=innerWidth,h=innerHeight;
    if(this.canvas.width!==Math.round(w*dpr)||this.canvas.height!==Math.round(h*dpr)){this.canvas.width=Math.round(w*dpr);this.canvas.height=Math.round(h*dpr);}
    c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,w,h);c.translate(offset.x,offset.y);
    const l=g.layout;
    if(g.state==='won')this.victoryTime+=dt;
    const battlefieldAlpha=g.state==='won'?Math.max(0,1-this.victoryTime/.9):1;
    c.save();c.globalAlpha=battlefieldAlpha*.8;c.lineWidth=3;
    for(const t of g.targets){
      const a=g.entities.find(e=>e.alive&&e.kind==='tnt'&&e.targetId===t.id);
      if(a)for(const id of t.fuse||[]){if(id<t.id)continue;const b=g.entities.find(e=>e.alive&&e.kind==='tnt'&&e.targetId===id);if(!b)continue;const p=a.body.getPosition(),q=b.body.getPosition();c.strokeStyle=a.armedAt!==undefined||b.armedAt!==undefined?'#ff9936':'#866638';c.beginPath();c.moveTo(p.x*SCALE,p.y*SCALE-17);c.quadraticCurveTo((p.x+q.x)*SCALE/2,Math.max(p.y,q.y)*SCALE+20,q.x*SCALE,q.y*SCALE-17);c.stroke();}
      if(t.mechanism&&!t.cleared)for(const id of t.affects||[]){const other=g.targets.find(o=>o.id===id&&!o.cleared);if(!other)continue;const r=other.rect;c.strokeStyle=t.mechanism==='switch'?'#68cde6':'#bca568';c.lineWidth=2;c.setLineDash([3,8]);c.beginPath();c.moveTo(t.rect.x+t.rect.width/2,t.rect.y+t.rect.height/2);c.lineTo(r.x+r.width/2,r.y-45);c.stroke();c.setLineDash([]);
        if(t.mechanism==='release')for(const dx of [-35,35]){this.sprite('BLOCK_ROCK_1_4',r.x+r.width/2+dx,r.y-65,83,20);}
      }
    }c.restore();
    for(const target of g.targets){if(target.cleared)continue;const r=target.rect;c.globalAlpha=battlefieldAlpha;c.strokeStyle='#ffdd69';c.lineWidth=3;c.setLineDash([7,5]);c.strokeRect(r.x-3,r.y-3,r.width+6,r.height+6);c.setLineDash([]);
      if(target.kind!=='control')this.sprite('FOREGROUND_1_LAYER_2',r.x+r.width/2,r.y+r.height-3,g.siege?r.width:210,22);
    }c.globalAlpha=1;
    const sx=l.sling.x,sy=l.sling.y,bp=pull?{x:sx+pull.x,y:sy+pull.y}:g.state==='ready'?l.sling:{x:sx,y:sy};
    // The two layers align the launcher's tape posts with the projectile center.
    c.save();c.translate(sx,sy);c.scale(l.direction,1);
    const back=this.images.get('SLING_SHOT_01_BACK');if(back)c.drawImage(back,-7,-30,back.width,back.height*0.58);
    c.restore();
    c.strokeStyle='#51446a';c.lineWidth=6;c.lineCap='round';c.beginPath();c.moveTo(sx-15*l.direction,sy);c.lineTo(bp.x,bp.y);c.lineTo(sx+14*l.direction,sy+4);c.stroke();
    if(pull){const key=g.bird.birdKind+','+pull.x.toFixed(2)+','+pull.y.toFixed(2);if(key!==this.pullKey){this.predicted=predict(l,pull,180,g.bird.birdKind);this.pullKey=key;}
      for(let i=7;i<this.predicted.length;i+=9){const p=this.predicted[i];if(p.y>(g.siege?l.height:l.floor))break;c.globalAlpha=1-i/240;this.sprite('TRAIL_WHITE_2',p.x,p.y,7,7);}c.globalAlpha=1;}
    for(const e of g.entities){
      c.globalAlpha=battlefieldAlpha;
      if(!e.alive)continue;const p=e.body.getPosition();let x=p.x*SCALE,y=p.y*SCALE,name='';
      if(e.kind==='bird'){
        if(g.state==='ready'&&e===g.bird&&pull){x=bp.x;y=bp.y;}
        const kind=e.birdKind!,base=BIRDS[kind].sprite;
        if(e===g.bird&&kind==='yellow'&&g.state==='flying'&&g.abilityUsed&&!g.birdContact){
          const v=e.body.getLinearVelocity();c.save();c.translate(x,y);c.rotate(Math.atan2(v.y,v.x));
          for(let i=-1;i<=1;i++)this.sprite('TRAIL_WHITE_2',-36-Math.abs(i)*12,i*12,i===0?52:32,5);
          c.restore();
        }
        name=g.state==='ready'?base:kind==='blue'?(g.birdContact?'BIRD_BLUE_COLLISION':'BIRD_BLUE_YELL'):kind==='bomb'?(g.birdContact?'BIRD_GREY_2':'BIRD_GREY_FLYING'):kind==='yellow'&&g.abilityUsed?'BIRD_YELLOW_SPECIAL':base+(g.birdContact?'_COLLISION':'_FLYING');
      }
      else if(e.kind==='pig'){const frame=e.hp/e.maxHp>0.66?1:e.hp/e.maxHp>0.33?2:3;name=(e.bossCore?'PIGLETTE_KING_0':(e.armor||0)>0?'PIGLETTE_HELMET_0':'PIGLETTE_SMALL_0')+frame;}
      else if(e.kind==='tnt')name='BLOCK_EXTRA_TNT';
      else if(e.kind==='mechanism')name='BUTTON_EMPTY';
      else name='BLOCK_'+(e.material==='glass'?'LIGHT':e.material==='stone'?'ROCK':'WOOD')+'_'+Math.min(4,1+Math.floor((1-e.hp/e.maxHp)*4))+'_'+(e.width>100?6:4);
      this.sprite(name,x,e.bossCore?y-e.height*.18:y,e.width,e.bossCore?e.height*1.36:e.height,e.kind==='bird'&&g.state==='ready'?0:e.body.getAngle(),e.kind==='bird'?l.direction:1);
      const target=g.targets.find(t=>t.id===e.targetId);
      if(e.kind==='mechanism')this.sprite(target?.mechanism==='release'?'BLOCK_ROCK_1_4':'UI_SCORE_STAR_YELLOW',x,y,e.width*.55,e.height*.48);
      if(e.kind==='pig'&&(target?.shielded||(e.bossCore&&target?.phase==='guarded'))){c.strokeStyle='#66d9ec';c.fillStyle='#9cefff35';c.lineWidth=4;c.beginPath();c.arc(x,y,e.width*.7,0,Math.PI*2);c.fill();c.stroke();}
      if(e.bossCore&&target?.phase==='armored'){c.strokeStyle='#a3a9ae';c.lineWidth=7;c.beginPath();c.arc(x,y,e.width*.65,-Math.PI,Math.PI*.2);c.stroke();}
      if(e.kind==='tnt'&&e.armedAt!==undefined){this.sprite('BIG_STAR_1',x,y-24,12+Math.sin(performance.now()/45)*3,12);}
    }
    c.globalAlpha=1;
    c.save();c.translate(sx,sy);c.scale(l.direction,1);const front=this.images.get('SLING_SHOT_01_FRONT');if(front)c.drawImage(front,-35,-37,front.width,front.height*0.8);c.restore();
    for(const b of waitingBirdSlots(g))this.sprite(BIRDS[b.kind].sprite,b.x,b.y,b.width,b.height,0,l.direction);
    if(g.state==='flying'&&dt>0)for(const bird of g.entities.filter(e=>e.kind==='bird'&&e.alive&&e.id>=g.bird.id)){
      const p=bird.body.getPosition(),trail=this.trails.get(bird.id)||[];trail.push({x:p.x*SCALE,y:p.y*SCALE});if(trail.length>60)trail.shift();this.trails.set(bird.id,trail);
    }
    for(const trail of this.trails.values())for(let i=0;i<trail.length;i+=5){c.globalAlpha=i/trail.length*.65;this.sprite('TRAIL_WHITE_1',trail[i].x,trail[i].y,6,6);}c.globalAlpha=1;
    this.effects=this.effects.filter(e=>e.age<e.life);
    for(const e of this.effects){e.age+=dt;e.x+=e.vx*dt;e.y+=e.vy*dt;e.vy+=280*dt;c.globalAlpha=Math.max(0,1-e.age/e.life);const name=e.name.startsWith('SMOKE')?'SMOKE_CLOUD_'+Math.min(6,1+Math.floor(e.age/e.life*6)):e.name.startsWith('EXPLOSION')?'EXPLOSION_CLOUD_'+Math.min(6,1+Math.floor(e.age/e.life*6)):e.name;this.sprite(name,e.x,e.y,e.size,e.size,e.rotation);}
    c.globalAlpha=1;
  }
}
