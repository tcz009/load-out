/** Fictional game link status only: not a pressure monitor, crowd load model, wiring guide, safety judgement, or real event threshold. */
export type MonitoringItem={assetId:string;quantity?:number;key?:number};
export type MonitoringStatus={visible:boolean;ready:boolean;status:'inactive'|'missing-kit'|'linked'|'review';title:string;detail:string;links:{id:string;label:string;state:'linked'|'review'|'offline'}[];inventory:{sensors:number;junctions:number;controllers:number}};
const enabledIds=new Set(['blms-sensor-barrier','blms-junction','blms-controller']);
function count(items:readonly MonitoringItem[],id:string){return items.filter(i=>i.assetId===id).reduce((n,i)=>n+Math.max(1,Math.min(120,Math.floor(Number.isFinite(i.quantity)?i.quantity!:1))),0);}
/** A seeded show-time animation, intentionally unrelated to crowds, force or real limits. */
export function monitoringStatus(items:readonly MonitoringItem[],ticks=0):MonitoringStatus{
 const visible=items.some(i=>enabledIds.has(i.assetId)),inventory={sensors:count(items,'blms-sensor-barrier'),junctions:count(items,'blms-junction'),controllers:count(items,'blms-controller')};
 const ready=inventory.sensors>0&&inventory.junctions>0&&inventory.controllers>0;
 const time=Math.max(0,Math.floor(Number.isFinite(ticks)?ticks:0)),links:MonitoringStatus['links']=[];
 // Up to four virtual indicators are illustrative, never an actual equipment capacity.
 for(let i=0;i<Math.min(4,inventory.sensors);i++)links.push({id:'virtual-link-'+(i+1),label:'Game link '+(i+1),state:!ready?'offline':(Math.floor(time/24)+i*3)%7===4?'review':'linked'});
 const status:MonitoringStatus['status']=!visible?'inactive':!ready?'missing-kit':links.some(x=>x.state==='review')?'review':'linked';
 return {visible,ready,status,title:'Fictional BLMS display',detail:status==='inactive'?'Monitoring scenery not placed.':status==='missing-kit'?'Add the sensor barrier, junction and controller game props.':status==='review'?'A simulated link prompt is ready for acknowledgement.':'Virtual kit recognised; simulated links displayed.',links,inventory};
}
