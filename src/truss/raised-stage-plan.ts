/** Fictional staged game inventory and placement tokens. This is not a survey,
 * construction plan, structural drawing, lifting procedure or certification. */
export type StageVector=readonly [number,number,number];
export type StagePiece={id:string;position:StageVector;rotation?:StageVector;size?:StageVector;flown?:boolean};
export type StageBatch={id:string;label:string;brief:string;stock:readonly StagePiece[]};
const p=(id:string,x:number,y:number,z:number,rotation?:StageVector,size?:StageVector,flown=false):StagePiece=>({id,position:[x,y,z],rotation,size,flown});
const foundations:StagePiece[]=[],frame:StagePiece[]=[],deck:StagePiece[]=[],truss:StagePiece[]=[],rig:StagePiece[]=[],dress:StagePiece[]=[];
const yaw=(y:number):StageVector=>[0,y,0];
for(let x=-4;x<=4;x+=2)for(let z=-3;z<=3;z+=2){
 foundations.push(p('festival-base-jack',x,0,z));
 frame.push(p('festival-standard-1p5m',x,.27,z));
 if(x<4)for(const h of [.52,1.55])frame.push(p('festival-ledger-2m',x+1,h,z));
 if(z<3)for(const h of [.52,1.55])frame.push(p('festival-ledger-2m',x,h,z+1,yaw(Math.PI/2)));
 if(x<4&&z<3)deck.push(p('festival-deck-2x2',x+1,1.88,z+1));
}
for(let x=-4;x<4;x+=2)for(const z of [-3,3])frame.push(p('festival-diagonal',x+1,.26,z));
for(let z=-3;z<3;z+=2)for(const x of [-4,4])frame.push(p('festival-diagonal',x,.26,z+1,yaw(Math.PI/2)));
for(const x of [-3.7,3.7])for(const z of [-2.7,2.7]){
 truss.push(p('festival-truss-4m',x,2.035,z,[0,0,Math.PI/2], [.66,4,.66]));
 truss.push(p('festival-square-node',x,5.9,z,undefined,[.66,.66,.66]));
}
for(const z of [-2.7,2.7])for(const x of [-1.85,1.85])truss.push(p('festival-truss-4m',x,6.01,z,undefined,[3.7,.66,.66]));
for(const x of [-3.7,3.7])truss.push(p('festival-roof-rafter',x,6.04,0,yaw(Math.PI/2),[.66,.66,5.4]));
// The two motor props stay above the separate flying visual assembly.
for(const x of [-2.8,2.8])rig.push(p('rig-chain-motor-heavy',x,5.51,2.7,undefined,[.40,.55,.34]));
for(const x of [-1.5,1.5])rig.push(p('festival-truss-4m',x,2.25,2.7,undefined,[3,.38,.38],true));
for(const x of [-2.3,-.75,.75,2.3])rig.push(p('festival-light-profile',x,2.06,2.7,[Math.PI,0,0],[.30,.43,.31],true));
for(const x of [-2,2])dress.push(p('festival-roof-scrim',x,2.035,-2.93,undefined,[3.99,3.7,.053]),p('festival-roof-panel',x,6.71,0,undefined,[3.99,.10,5.98]));
for(const x of [-3,-1,1,3])dress.push(p('festival-roof-scrim',x,.06,3.03,undefined,[1.99,1.81,.045]));
dress.push(p('festival-access-stairs',5.25,0,-.9,yaw(Math.PI/2),[2.65,2.04,1.63]));
export const RAISED_STAGE_BATCHES:readonly StageBatch[]=[
 {id:'foundations',label:'Base jack stock',brief:'Read the game plan and choose foundation stock.',stock:foundations},
 {id:'frame',label:'Standards, ledgers & braces',brief:'Choose the silver system scaffold pack; inspect the open braced frame.',stock:frame},
 {id:'deck',label:'Silver-edge deck panels',brief:'Choose individual deck panels to form the raised black platform.',stock:deck},
 {id:'truss',label:'Square truss & junctions',brief:'Choose the roof-truss pack and view the raised rig.',stock:truss},
 {id:'rig',label:'Chain motors & lighting rig',brief:'Choose the separate black motor kit and flown lighting assembly.',stock:rig},
 {id:'dress',label:'Black sheeting & side access',brief:'Finish the fictional stage with black scrim, roof skins and side access.',stock:dress},
 {id:'handover',label:'Show reveal',brief:'Complete the game drawing and enjoy the finished stage.',stock:[]},
];
export const RAISED_STAGE_STOCK=RAISED_STAGE_BATCHES.reduce((n,b)=>n+b.stock.length,0);
export const RAISED_STAGE_SAVE='loadout.raised-stage.v1';
export type RaisedStageState={step:number;mistakes:number;completed:boolean};
export const newRaisedStage=():RaisedStageState=>({step:0,mistakes:0,completed:false});
export function readRaisedStage(storage:Pick<Storage,'getItem'>|null):RaisedStageState{
 try{const raw=JSON.parse(storage?.getItem(RAISED_STAGE_SAVE)||'null');if(raw&&Number.isInteger(raw.step)&&raw.step>=0&&raw.step<=RAISED_STAGE_BATCHES.length&&Number.isInteger(raw.mistakes)&&raw.mistakes>=0&&raw.completed===(raw.step===RAISED_STAGE_BATCHES.length))return raw;}catch{}return newRaisedStage();
}
export function raisedStageStep(s:RaisedStageState,id:string):{state:RaisedStageState;issue:string}{
 if(s.completed)return {state:s,issue:'Shift complete. Replay if you fancy another go.'};
 if(RAISED_STAGE_BATCHES[s.step]?.id!==id)return {state:{...s,mistakes:s.mistakes+1},issue:'Wrong stock for this game checkpoint. Read the current drawing card.'};
 const step=s.step+1;return {state:{step,mistakes:s.mistakes,completed:step===RAISED_STAGE_BATCHES.length},issue:''};
}
