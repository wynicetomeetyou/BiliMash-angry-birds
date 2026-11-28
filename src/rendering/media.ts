declare const __MEDIA__: {sprites:Record<string,{file:string;width:number;height:number;origin:number[]}>;audio:Record<string,string>};
export const media=__MEDIA__;
const AUDIO_CUES = [
  'paper-loop', 'confirm', 'select', 'stretch', 'release', 'impact', 'ink-burst',
  'stamp-hit', 'stamp-clear', 'acetate-hit', 'board-hit', 'paper-hit',
  'acetate-break', 'board-break', 'paper-break', 'win', 'lost', 'fan-out', 'boost',
] as const;
type AudioCue = (typeof AUDIO_CUES)[number];
const musicCue:AudioCue='paper-loop';
export type Images=Map<string,HTMLImageElement>;
export async function loadImages(url:(p:string)=>string):Promise<Images>{
  return new Map(await Promise.all(Object.entries(media.sprites).map(([name,item])=>new Promise<[string,HTMLImageElement]>((resolve,reject)=>{
    const img=new Image();img.onload=()=>resolve([name,img]);img.onerror=()=>reject(new Error('纸艺资源加载失败：'+name));img.src=url('media/'+item.file);
  }))));
}
export class Sound{
  private effectsMuted=false;private backgroundMuted=false;private suspended=false;private active=false;
  private playing=new Map<HTMLAudioElement,boolean>();private last=new Map<AudioCue,number>();
  private failures=new Set<AudioCue>();
  private music?:HTMLAudioElement;private musicPending=false;private attempt=0;
  constructor(private url:(p:string)=>string,private report:(failed:boolean)=>void=()=>{}){}
  get muted(){return this.effectsMuted;}
  set muted(value:boolean){this.effectsMuted=value;if(value){this.stopEffects();for(const name of this.failures)if(name!==musicCue)this.failures.delete(name);this.report(this.failures.size>0);}}
  get musicMuted(){return this.backgroundMuted;}
  set musicMuted(value:boolean){this.backgroundMuted=value;if(value)this.result(musicCue,false);this.syncMusic();}
  private result(name:AudioCue,failed:boolean){if(failed)this.failures.add(name);else this.failures.delete(name);this.report(this.failures.size>0);}
  play(name:AudioCue,priority=false){
    if(this.muted||this.suspended||document.hidden||!media.audio[name])return;
    const now=performance.now();if(now-(this.last.get(name)||-1000)<100)return;this.last.set(name,now);
    if(this.playing.size>=8){
      if(!priority)return;
      const oldest=[...this.playing].find(([,important])=>!important)?.[0];if(!oldest)return;
      this.release(oldest);this.playing.delete(oldest);
    }
    const a=new Audio(this.url('media/'+media.audio[name]));a.volume=0.65;this.playing.set(a,priority);
    const finish=()=>{if(this.playing.delete(a))this.release(a);};
    a.onended=finish;
    a.onerror=()=>{if(this.playing.has(a))this.result(name,true);finish();};
    void a.play().then(()=>{if(this.playing.has(a))this.result(name,false);}).catch(e=>{if(this.playing.has(a)&&e.name!=='AbortError')this.result(name,true);finish();});
  }
  startMusic(){this.active=true;this.suspended=false;this.syncMusic();}
  pause(){this.suspended=true;this.stopEffects();this.syncMusic();}
  resume(){this.suspended=false;this.syncMusic();}
  retry(){
    if(document.hidden)return;
    this.suspended=false;
    // Retry the actual failed files, including a track whose media load failed.
    if(this.failures.has(musicCue)&&this.music?.error){this.attempt++;this.musicPending=false;this.music.load();}
    this.syncMusic();
    for(const name of [...this.failures])if(name!==musicCue){this.last.delete(name);this.play(name,true);}
  }
  private syncMusic(){
    if(!this.active||this.suspended||this.musicMuted||document.hidden){this.attempt++;this.musicPending=false;this.music?.pause();return;}
    const file=media.audio[musicCue];if(!file)return;
    if(!this.music){this.music=new Audio(this.url('media/'+file));this.music.loop=true;this.music.volume=0.22;}
    const a=this.music;if(this.musicPending||!a.paused)return;
    const attempt=++this.attempt;this.musicPending=true;
    void a.play().then(()=>{if(this.music===a&&this.attempt===attempt){this.musicPending=false;this.result(musicCue,false);}}).catch(e=>{
      if(this.music===a&&this.attempt===attempt){this.musicPending=false;if(e.name!=='AbortError')this.result(musicCue,true);}
    });
  }
  private release(a:HTMLAudioElement){a.onended=null;a.onerror=null;a.pause();a.removeAttribute('src');a.load();}
  stopEffects(){for(const a of this.playing.keys())this.release(a);this.playing.clear();this.last.clear();}
  stop(){
    this.active=false;this.suspended=true;this.attempt++;this.musicPending=false;this.stopEffects();
    if(this.music)this.release(this.music);this.music=undefined;this.failures.clear();this.report(false);
  }
}
