export type PigKind='normal'|'helmet'|'patrol'|'king';
export type MechanismKind='switch'|'release';
export type Tactics={pig?:PigKind;boss?:'armored'|'guarded';mechanism?:MechanismKind;affects?:string[];fuse?:string[]};
