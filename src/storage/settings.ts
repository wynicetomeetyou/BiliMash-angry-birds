const KEY='bilimash:paper-launch:v1:settings';
export async function readSettings():Promise<{muted:boolean}>{
  try{const value=(await chrome.storage.local.get(KEY))[KEY] as {muted?:unknown}|undefined;return{muted:value?.muted===true};}catch{return{muted:false};}
}
export async function saveSettings(muted:boolean){try{await chrome.storage.local.set({[KEY]:{muted}});}catch{/* A revoked extension context must not prevent page restoration. */}}
// Keep the existing sound preference intact; music has an independent namespace.
const MUSIC_KEY='bilimash:paper-launch:v1:music';
export async function readMusicSettings():Promise<boolean>{
  try{const value=(await chrome.storage.local.get(MUSIC_KEY))[MUSIC_KEY] as {muted?:unknown}|undefined;return value?.muted===true;}catch{return false;}
}
export async function saveMusicSettings(muted:boolean){try{await chrome.storage.local.set({[MUSIC_KEY]:{muted}});}catch{/* Cleanup must still work when the extension reloads. */}}
