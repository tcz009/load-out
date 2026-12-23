/** Grid puzzle for the fictional event-crew game, not site-design guidance. */
export type RouteCell = number;
export type RouteContract = {id:string;title:string;caption:string;cols:number;rows:number;start:RouteCell;finish:RouteCell;blocked:readonly RouteCell[];checkpoints:readonly RouteCell[];stock:number;gold:number};
export const ROUTE_CONTRACTS: readonly RouteContract[]=[
 {id:'wet-field',title:'The Wet Field',caption:'PLAN THE DETOUR · protect the route around a fenced-off equipment compound',cols:6,rows:5,start:24,finish:5,blocked:[7,8,13,14,19,20],checkpoints:[12],stock:12,gold:10},
 {id:'night-diversion',title:'Night Shift Diversion',caption:'LATE CHANGE · link two crew checkpoints in order on limited stock',cols:6,rows:5,start:24,finish:5,blocked:[8,9,21],checkpoints:[27,7],stock:18,gold:16},
];
export function adjacent(contract:RouteContract,a:RouteCell,b:RouteCell){return Math.abs(a%contract.cols-b%contract.cols)+Math.abs(Math.floor(a/contract.cols)-Math.floor(b/contract.cols))===1;}
export function checkpointCount(contract:RouteContract,path:readonly RouteCell[]){let n=0;for(const c of path)if(contract.checkpoints[n]===c)n++;return n;}
export function appendTile(contract:RouteContract,path:readonly RouteCell[],cell:RouteCell):{path:RouteCell[];issue?:string}{
 const reject=(issue:string)=>({path:[...path],issue});
 if(!Number.isInteger(cell)||cell<0||cell>=contract.cols*contract.rows)return reject('That square is outside the field.');
 if(path.at(-1)===contract.finish)return reject('Route has reached its destination. Undo the last panel to reroute.');
 if(contract.blocked.includes(cell))return reject('That bay is fenced off. Route around it.');
 if(path.includes(cell))return reject('That panel is already laid. Undo to change direction.');
 if(path.length>=contract.stock)return reject('No panels left on the truck. Undo and shorten the route.');
 if(!adjacent(contract,path.at(-1)??contract.start,cell))return reject('The next panel must touch the end of the route.');
 const checkpointIndex=contract.checkpoints.indexOf(cell);
 if(checkpointIndex>checkpointCount(contract,path))return reject('Visit the numbered checkpoints in order.');
 if(cell===contract.finish&&checkpointCount(contract,path)!==contract.checkpoints.length)return reject('Connect all numbered checkpoints before the destination.');
 return {path:[...path,cell]};
}
export function validRoute(contract:RouteContract,path:readonly RouteCell[]):boolean{
 if(path[0]!==contract.start||path.at(-1)!==contract.finish)return false;
 let built=[contract.start];for(const cell of path.slice(1)){const r=appendTile(contract,built,cell);if(r.issue)return false;built=r.path;}return checkpointCount(contract,built)===contract.checkpoints.length;
}
const KEY='loadout.flooring.progress.v1';
export type FlooringProgress=Record<string,number>;
export function readFlooringProgress(storage:Pick<Storage,'getItem'>=localStorage):FlooringProgress{
 try{const raw=JSON.parse(storage.getItem(KEY)||'{}');const result:FlooringProgress={};for(const id of ['walkway','road',...ROUTE_CONTRACTS.map(s=>s.id)]){const n=raw?.[id];if(Number.isInteger(n)&&n>0&&n<=30)result[id]=n;}return result;}catch{return {};}
}
export function recordFlooringProgress(id:string,panels:number,storage:Pick<Storage,'getItem'|'setItem'>=localStorage):FlooringProgress{
 const progress=readFlooringProgress(storage);if(!['walkway','road',...ROUTE_CONTRACTS.map(s=>s.id)].includes(id)||!Number.isInteger(panels)||panels<1||panels>30)return progress;
 if(!progress[id]||panels<progress[id]){progress[id]=panels;try{storage.setItem(KEY,JSON.stringify(progress));}catch{/* optional persistence */}}return progress;
}
