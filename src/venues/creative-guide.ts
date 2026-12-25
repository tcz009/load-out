import {fineBarrier,pitInstalled,snapBarrierPose} from '../barrier/pit-placement';
import {CREATIVE_BY_ID,itemFootprint,quantityBounds,showIssues,type CreativeDraft,type CreativeItem} from './creative-plan';
/** Game-only layout suggestions; existing constraints always decide whether kit can be placed. */
export function buildChecklist(d:CreativeDraft){
 const issues=showIssues(d);
 return [
  {label:'Stage + AV',done:!issues.some(i=>/Add a stage|PA \/ speakers|Add lighting/.test(i))},
  {label:'Pit barrier',done:!issues.some(i=>/front-of-stage|Position the barrier/.test(i))},
  {label:'Power',done:!issues.some(i=>/power supply/i.test(i))}
 ];
}
export function creativeMilestones(d:CreativeDraft){
 const tags=(tag:string)=>d.items.some(i=>CREATIVE_BY_ID[i.assetId]?.tags.includes(tag));
 return [
  {label:'Food stall',assetId:'festival-burger-van',done:d.items.some(i=>/burger|coffee|food.stall|food.van|pizza|catering/i.test(i.assetId))},
  {label:'Welcome area',assetId:'entry-lineup-gate',done:d.items.some(i=>/turnstile|entrance|lineup.gate|queue.barrier|queue.belt|ticket.booth|gatekeeper/i.test(i.assetId))},
  {label:'Welfare hub',assetId:'medical-tent',done:tags('medical-welfare')}
 ];
}
export function clearBuildSpot(item:CreativeItem,legal:(item:CreativeItem)=>boolean):CreativeItem|undefined{
 if(legal(item))return item;
 // Bounded search from the player's intended spot; no silent placement or order.
 for(const r of [2,4,6,8,12,16,20,26,32,40]){
  const candidates=[];for(let dx=-r;dx<=r;dx+=r)for(let dz=-r;dz<=r;dz+=r)if(Math.abs(dx)===r||Math.abs(dz)===r)candidates.push({...item,x:item.x+dx,z:item.z+dz});
  candidates.sort((a,b)=>Math.hypot(a.x-item.x,a.z-item.z)-Math.hypot(b.x-item.x,b.z-item.z));
  for(const i of candidates)if(legal(i))return i;
 }
}
export function suggestedBuildItem(d:CreativeDraft,legal:(item:CreativeItem)=>boolean):CreativeItem|undefined{
 const issues=showIssues(d),problem=issues[0];if(!problem||d.family!=='park'||d.contractId)return;
 const stage=d.items.find(i=>CREATIVE_BY_ID[i.assetId].tags.some(t=>t==='stage'||t==='deck'));
 const stageAngle=stage?.angle??0,a=stageAngle*Math.PI/180;
 const local=(x:number,z:number)=>({x:Math.round(((stage?.x??0)+x*Math.cos(a)+z*Math.sin(a))*2)/2,z:Math.round(((stage?.z??0)-x*Math.sin(a)+z*Math.cos(a))*2)/2});
 let assetId:string,positions:{x:number;z:number}[],angle=0,move:CreativeItem|undefined;
 if(problem==='Add a stage.'){assetId='set-lounge';positions=[{x:0,z:-12},{x:0,z:0},{x:-15,z:-12},{x:15,z:-12}];}
 else if(/PA \/ speakers|Add lighting/.test(problem)){assetId='set-production';positions=[local(0,0),local(0,10),local(0,-10)];angle=stageAngle;}
 else if(/front-of-stage|Position the barrier/.test(problem)){assetId='set-pit';positions=[10,8,12,14,16,18,20,6].flatMap(z=>[0,-5,5,-9,9].map(x=>local(x,z)));angle=stageAngle;if(problem.startsWith('Position'))move=d.items.find(i=>CREATIVE_BY_ID[i.assetId].tags.includes('barrier'));}
 else if(/power supply/i.test(problem)){assetId='set-power';positions=[15,-15,18,-18,10,-10,20,-20].flatMap(x=>[4,0,-4,8,12,-8].map(z=>local(x,z)));if(problem.startsWith('Move'))move=d.items.find(i=>i.assetId==='set-power'||i.assetId==='set-indoor-power');}
 else return;
 const key=move?.key??Math.max(0,...d.items.map(i=>i.key))+1;
 for(const position of positions){const item={...position,key,assetId:move?.assetId??assetId,angle,height:0,quantity:move?.quantity??quantityBounds(assetId).default};
  if(legal(item)&&showIssues({...d,items:[...d.items.filter(i=>i.key!==key),item]}).length<issues.length)return item;
 }
 // A misplaced package may need manual adjustment, never automatically buy a duplicate.
}

/** Repeatable site hardware: new previews preserve count and pose; no stock or budget is charged until confirmation. */
export function repeatableKit(id:string){return /barrier|fence|heras|steelshield|chapter.8|^met-|^queue-belt|^pit-/.test(id)&&!/(dolly|stillage|folded)/.test(id);}
export function suggestedRepeatItem(source:CreativeItem,key:number,others:readonly CreativeItem[],legal:(item:CreativeItem)=>boolean):CreativeItem|undefined{
 const [width,depth]=itemFootprint(source),angle=source.angle*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
 const fine=fineBarrier(source.assetId),step=fine ? .05 : .5,round=(n:number)=>Math.round(n/step)*step;
 for(const [dx,dz] of [[width,0],[-width,0],[0,depth],[0,-depth],[width+step,0],[-width-step,0],[0,depth+step],[0,-depth-step]]){
  const candidate={...source,key,x:round(source.x+dx*c+dz*s),z:round(source.z-dx*s+dz*c)};
  const pose=pitInstalled(source.assetId)?snapBarrierPose(candidate,others):candidate;
  if(legal(pose))return pose;
 }
 return clearBuildSpot({...source,key},legal);
}
