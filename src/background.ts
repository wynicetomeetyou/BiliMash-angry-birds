import {clearSavedProgress} from './storage/progress.ts';
void clearSavedProgress();
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
  if(sender.id!==chrome.runtime.id||message?.type!=='paper-launch:save-result')return;
  // An older still-open tab must not recreate history after the extension updates.
  void clearSavedProgress().then(()=>reply({ok:true}));
  return true;
});
