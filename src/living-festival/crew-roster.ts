import type {ManagerRole} from './manager';
/** Stable identity for the same named fictional worker across compatible game
 * contexts. IDs for existing Living Festival people must not move. */
export type NamedCrew={id:string;name:string;role:ManagerRole};
export const SHOW_CONTROL_CORE:readonly NamedCrew[]=[
 {id:'person-0',name:'Jim',role:'Gaffer'},
 {id:'person-1',name:'Maya',role:'Stage manager'},
 {id:'person-2',name:'Sam',role:'Safety officer'},
 {id:'person-3',name:'Lee',role:'Security lead'}
];
/** The medic: runs the welfare desk whenever the festival is managed. The same slot belongs to a cleaner when it is not, so match the role too. */
export const WELFARE_NIA:NamedCrew={id:'person-5',name:'Nia',role:'Welfare lead'};
export const SECURITY_LEE=SHOW_CONTROL_CORE[3];
// Sam is already the named safety officer. Use a distinct site worker instead
// of changing that established role, or making two people look like Sam.
export const SITE_TERRY:NamedCrew={id:'site-terry',name:'Terry',role:'Site crew'};

/** Existing real Restock actor slots, not new autonomous actors or voices. */
export const DELIVERY_COLIN:NamedCrew={id:'delivery-colin',name:'Colin',role:'Delivery driver'};
export const FORKLIFT_MICK:NamedCrew={id:'forklift-mick',name:'Mick',role:'Forklift driver'};
export const BAR_ROSA:NamedCrew={id:'bar-rosa',name:'Rosa',role:'Bar crew'};
