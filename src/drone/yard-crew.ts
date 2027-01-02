import type * as T from 'three';
import type {CrewActor} from '../barrier/mojo-crew-actor';
import {CrewCast} from '../render/crew-cast';
import {loadCrewSkin,type CrewSkinId,type CrewTemplate} from '../render/crew-skin';
import {SILENT} from '../render/proper-crew';

/** Who stands by in the City yard: one at the van, one at the far end of the bays. */
export const YARD_CREW:readonly CrewSkinId[]=['terry','maya'];
/**
 * The finished 3D people on the two plain figures of the City yard. They stay on their planted boots and follow whatever
 * is on the move with their eyes and head. Only fetched for the City show; without a model the plain figure stays.
 */
export class YardCrew{
 private readonly cast=new CrewCast(SILENT);private asked:Promise<void>|null=null;private dead=false;private settling=0;
 constructor(private readonly people:readonly CrewActor[],private readonly arrived:()=>void=()=>{},private readonly load:(who:CrewSkinId)=>Promise<CrewTemplate|null>=loadCrewSkin){}
 get here(){return YARD_CREW.filter(w=>this.cast.skin(w));}
 skin(who:CrewSkinId){return this.cast.skin(who);}
 fetch():Promise<void>{
  return this.asked??=Promise.all(YARD_CREW.map(async(who,i)=>{const model=await this.load(who).catch(()=>null);if(this.dead||!model)return;this.cast.add(who,this.people[i],model,31+i*13);this.settling=1;this.arrived();})).then(()=>{});
 }
 /** True while there is something new to see. With reduced motion they take up their stance once and keep it. */
 update(dt:number,still:boolean,watch:T.Vector3|null,camera?:T.PerspectiveCamera,dots=0):boolean{
  if(!this.here.length||still&&this.settling<=0)return false;
  for(const who of this.here)this.cast.skin(who)!.watch=still?null:watch;
  this.settling-=dt;this.cast.update(dt,camera,dots);return true;
 }
 dispose(){this.dead=true;this.cast.dispose();}
}
