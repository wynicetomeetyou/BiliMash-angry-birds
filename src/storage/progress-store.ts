import {LEVELS} from '../game/levels.ts';
const ids=[...LEVELS.map(l=>l.id),'page-siege'];
export type Result={score:number;stars:number};
export type Progress=Record<string,Result>;
export function validResult(value:unknown):value is Result{
  if(!value||typeof value!=='object')return false;
  const r=value as Result;return Number.isFinite(r.score)&&r.score>=0&&Number.isInteger(r.stars)&&r.stars>=1&&r.stars<=3;
}
export function normalize(value:unknown):Progress{
  const result:Progress={};if(!value||typeof value!=='object')return result;
  for(const id of ids){const r=(value as Progress)[id];if(validResult(r))result[id]={score:r.score,stars:r.stars};}return result;
}
export function mergeResult(progress:Progress,id:string,result:Result):Progress{
  const previous=progress[id];return {...progress,[id]:{score:Math.max(previous?.score||0,result.score),stars:Math.max(previous?.stars||0,result.stars)}};
}
