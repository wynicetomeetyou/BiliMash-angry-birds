export type BirdKind='red'|'blue'|'yellow'|'bomb';
export type Material='wood'|'glass'|'stone';
export type BlockSpec={x:number;y:number;width:number;vertical?:boolean;material:Material};
export type Level={id:string;name:string;hint:string;birds:BirdKind[];pigs:number[];blocks:BlockSpec[]};
const post=(x:number,material:Material,y=42):BlockSpec=>({x,y,width:83,vertical:true,material});
const beam=(y:number,material:Material,x=0,width=168):BlockSpec=>({x,y,width,material});
export const LEVELS:Level[]=[
  {id:'fold',name:'折页试投',hint:'撞倒纸柱，让横梁砸向章怪。',birds:['red','red','red'],pigs:[18],blocks:[post(-64,'wood'),post(52,'wood'),beam(94,'wood',-6,148),beam(114,'glass',20,72)]},
  {id:'acetate',name:'亮片门廊',hint:'旋片飞行时可以分成三片，对亮片更有效。',birds:['blue','red','blue'],pigs:[-26,29],blocks:[post(-66,'glass'),post(60,'glass'),beam(94,'glass',-3,148),post(23,'glass',146)]},
  {id:'bridge',name:'双层纸桥',hint:'纸箭穿过纸柱，能掀翻高处的厚板。',birds:['yellow','blue','red'],pigs:[-46,45],blocks:[post(-79,'wood'),post(0,'wood'),post(77,'wood'),beam(94,'wood',-42,88),beam(94,'wood',41,82),post(-52,'wood',146),post(42,'wood',146),beam(198,'stone',-5,125)]},
  {id:'press',name:'印盒仓库',hint:'墨芯可在靠近厚板时引爆，碰撞后也会自动破开。',birds:['bomb','yellow','bomb'],pigs:[-23,24],blocks:[post(-68,'stone'),post(63,'wood'),beam(94,'stone',-3,156),beam(114,'glass',-28,74),beam(114,'wood',40,56)]},
];
export const BIRDS:Record<BirdKind,{name:string;sprite:string;ability:string;role:string;instruction:string;feedback:string;width:number;height:number;radius:number;density:number}>={
  red:{name:'折信',sprite:'BIRD_RED',ability:'直接撞击',role:'撞倒支柱',instruction:'拉动后松手发射',feedback:'',width:46,height:45,radius:18,density:6},
  blue:{name:'旋片',sprite:'BIRD_BLUE',ability:'三片分流',role:'擅长打碎亮片',instruction:'飞行中按空格分流',feedback:'已分成三片',width:31,height:30,radius:12,density:8},
  yellow:{name:'纸箭',sprite:'BIRD_YELLOW',ability:'极速冲刺',role:'擅长穿透纸板',instruction:'飞行中按空格加速',feedback:'已加速冲刺',width:54,height:50,radius:18,density:6},
  bomb:{name:'墨芯',sprite:'BIRD_GREY',ability:'墨浪破阵',role:'冲开周围结构',instruction:'飞行中按空格引爆，碰撞后自动引爆',feedback:'已释放墨浪',width:48,height:63,radius:21,density:7},
};
