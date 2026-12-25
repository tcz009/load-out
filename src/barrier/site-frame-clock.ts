// Keep direct steering stable while letting scripted vehicle and show actions
// progress on slower displays. Only the visual show has extra catch-up;
// all substeps preserve the same collision and phase checks.
export function siteFramePlan(dt:number,rawDt:number,pace:number,scripted:boolean,hidden=false,show=false){
 if(hidden||!Number.isFinite(rawDt)||rawDt>2)return {steps:0,step:0};
 const elapsed=Math.max(0,Math.min(show ? .65 : scripted ? .25 : .05,scripted ? rawDt : dt));
 if(!elapsed)return {steps:0,step:0};
 const subdivisions=Math.ceil(elapsed/.05);
 return {steps:subdivisions*Math.max(1,Math.floor(pace)),step:elapsed/subdivisions};
}
