export {mergeResult,normalize,type Result,type Progress} from './progress-store.ts';
/** Scores live in the theme instance. Remove only the legacy history key. */
export async function clearSavedProgress():Promise<void>{
  try{await chrome.storage.local.remove('bilimash:paper-launch:v1:progress');}catch{/* Unavailable storage must not interfere with the current page session. */}
}
