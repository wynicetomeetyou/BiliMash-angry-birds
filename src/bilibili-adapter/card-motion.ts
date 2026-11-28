/** Animates the actual card. Its single owned effect is removable independently of page styles. */
export class CardMotion{
  private node:HTMLElement;
  private animation?:Animation;
  private fade?:Animation;private ownsInert=false;
  private lastHit=-Infinity;
  private hits=0;
  private won=false;
  private reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  constructor(node:HTMLElement){this.node=node;}
  get cleared(){return this.won;}
  /** Read layout with only our effect detached; restore synchronously before the browser paints. */
  neutral<T>(read:()=>T):T{
    const effects=[this.animation?.effect,this.fade?.effect].filter((e):e is KeyframeEffect=>e instanceof KeyframeEffect&&!!e.target).map(effect=>({effect,target:effect.target}));
    for(const {effect} of effects)effect.target=null;
    try{return read();}finally{for(const {effect,target} of effects)effect.target=target;}
  }
  private play(frames:Keyframe[],duration:number){
    this.animation?.cancel();
    this.animation=this.node.animate(frames,{duration,easing:'linear',fill:'forwards',composite:'add'});
    this.animation.id='bilimash-paper-launch-card-impact';
  }
  private frame(x:number,y:number,angle:number,scale:number,color:string,brightness=1):Keyframe{
    return{transform:this.reduced?'none':`translate(${x}px,${y}px) rotate(${angle}deg) scale(${scale})`,filter:`brightness(${brightness})`,outline:`4px solid ${color}`,outlineOffset:'3px',boxShadow:`0 12px 24px ${color}66`,easing:'ease-out'};
  }
  hit(direction:number){
    if(this.won||performance.now()-this.lastHit<160)return;this.lastHit=performance.now();this.hits=Math.min(this.hits+1,3);
    const d=direction<0?-1:1,tilt=this.hits*.8*d;
    this.play([
      this.frame(0,0,0,1,'#ffc35b'),
      this.frame(30*d,-14,6*d,1.08,'#ffdc73',1.18),
      this.frame(-14*d,5,-4*d,.98,'#ffb23d'),
      this.frame(7*d,-3,3*d,1.02,'#ffb23d'),
      this.frame(0,0,tilt,1,'#edab3d'),
    ],this.reduced?250:780);
  }
  conquer(direction:number){
    if(this.won)return;this.won=true;const d=direction<0?-1:1;
    if(!this.node.hasAttribute('inert')){this.node.setAttribute('inert','');this.ownsInert=true;}
    this.play([
      this.frame(0,0,0,1,'#ffd74b'),
      this.frame(40*d,-24,9*d,1.12,'#ffe889',1.3),
      this.frame(-12*d,4,-5*d,1.04,'#ffd74b'),
      this.frame(16*d,-32,14*d,1.24,'#ffd74b'),
    ],this.reduced?180:950);
    this.fade=this.node.animate([{opacity:1,visibility:'visible',offset:0},{opacity:1,visibility:'visible',offset:.2},{opacity:0,visibility:'hidden',offset:1}],{duration:this.reduced?180:950,fill:'forwards',easing:'ease-in',composite:'replace'});
    this.fade.id='bilimash-paper-launch-card-vanish';
  }
  pause(){for(const a of [this.animation,this.fade])if(a?.playState==='running')a.pause();}
  resume(){for(const a of [this.animation,this.fade])if(a?.playState==='paused')a.play();}
  restore(){this.animation?.cancel();this.fade?.cancel();this.animation=undefined;this.fade=undefined;if(this.ownsInert&&this.node.getAttribute('inert')==='')this.node.removeAttribute('inert');this.ownsInert=false;this.hits=0;this.won=false;this.lastHit=-Infinity;}
}
