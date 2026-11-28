import {PaperLaunchTheme} from './theme.ts';
// Native homepage only. No player interception, remote scripts or page-world bridge.
if(/^\/(?:zh-Hans\/?)?$/.test(location.pathname)){
  const theme=new PaperLaunchTheme({assetUrl:p=>chrome.runtime.getURL(p)});
  theme.init();window.addEventListener('pagehide',()=>theme.destroy());
  window.addEventListener('pageshow',event=>{if(event.persisted)theme.init();});
}
