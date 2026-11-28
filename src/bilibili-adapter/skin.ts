import {media} from '../rendering/media.ts';

/** Owned stylesheet only. Never snapshot and replace a site's changing inline styles. */
export class PageSkin{
  private style?:HTMLStyleElement;
  private marker='data-bilimash-paper-launch-scenery';
  private previous:string|null=null;
  enable(url:(path:string)=>string){
    if(this.style)return;const root=document.documentElement;this.previous=root.getAttribute(this.marker);root.setAttribute(this.marker,'active');
    const image=(name:string)=>'url('+JSON.stringify(url('media/'+media.sprites[name].file))+')';
    this.style=document.createElement('style');this.style.dataset.bilimashOwner='paper-launch-scenery';
    const s='html['+this.marker+'="active"]';
    this.style.textContent=`
      ${s},${s} body{background-color:#f7ecda!important;background-image:${image('BACKGROUND_1_LAYER_2')},${image('BACKGROUND_1_LAYER_1')}!important;background-size:auto 110px,auto 100vh!important;background-position:center bottom,center bottom!important;background-repeat:repeat-x!important;background-attachment:fixed!important}
      ${s} #app:has(.bili-feed4),${s} .bili-feed4-layout,${s} .bili-feed4,${s} .bili-feed4 .feed2,${s} .recommended-container,${s} .bili-layout,${s} .bili-grid,${s} .bili-header,${s} .bili-header__channel,${s} .right-channel-container,${s} .channel-items__left{background-color:transparent!important;background-image:none!important}
      ${s} .bili-header__banner{background-color:#f5e6cc!important;background-image:${image('FOREGROUND_1_LAYER_2')},${image('ABOUT_BIRDS_1')},${image('MENU_LOGO')},${image('BACKGROUND_1_LAYER_1')}!important;background-size:auto 27px,155px auto,76px auto,auto 340px!important;background-position:center bottom,calc(50% + 220px) bottom,center calc(100% - 32px),center bottom!important;background-repeat:repeat-x,no-repeat,no-repeat,repeat-x!important}
      ${s} .bili-header__banner>.banner-img,${s} .bili-header__banner>.animated-banner,${s} .bili-header__banner>.taper-line{visibility:hidden!important;pointer-events:none!important}
      ${s} .bili-header__bar{background-color:rgba(50,36,70,.92)!important;background-image:none!important;box-shadow:0 2px 0 #452f6740!important}
      ${s} .channel-items__left>a{background:#fff8e8!important;border-color:#cba3ac!important;color:#533d63!important}
      ${s} .bili-video-card{border-radius:8px;background:rgba(255,249,235,.91)!important;box-shadow:0 3px 0 rgba(58,43,81,.2),inset 0 0 0 1px rgba(201,142,156,.3)}
      ${s} .bili-video-card__info--tit,${s} .bili-video-card__info--tit a,${s} .bili-video-card h3{color:#3a2b51!important}
      ${s} .bili-video-card__info--bottom,${s} .bili-video-card__info--owner{color:#634d72!important}
      @media(max-width:950px){${s} .bili-header__banner{background-size:auto 22px,119px auto,59px auto,auto 300px!important;background-position:center bottom,calc(50% + 155px) bottom,center calc(100% - 27px),center bottom!important}}
    `;root.append(this.style);
  }
  restore(){
    if(!this.style)return;this.style.remove();this.style=undefined;
    const root=document.documentElement;if(root.getAttribute(this.marker)==='active'){if(this.previous===null)root.removeAttribute(this.marker);else root.setAttribute(this.marker,this.previous);}this.previous=null;
  }
}
