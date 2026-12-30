import {CORE_DEPARTMENTS,DEPARTMENTS,careerPathText,careerVenueAllowed,type Department,type creativeCareer} from '../venues/creative-career';
import {CONTRACTS,unlocked,type Progress as CrewProgress,type CrewTrack} from '../crew-contracts/contracts';
import {TICKETS,courseFor,stageAllowed,type Progress as PlantProgress,type Stage,type TicketId} from '../plant/training';
import {contractAward,ticketAward,careerAwardCredits,MAX_CAREER_AWARD,type CareerAward} from '../game/career-rewards';
export type Route={action:string;label:string;detail:string;hint?:string;contract?:string;ticket?:TicketId;stage?:Stage};
export const DEPARTMENT_ROUTES:Record<Department,Route>={
 'Forklift':{action:'open-forklift-frenzy',label:'Forklift Crew',detail:'Complete a flatbed loading shift.'},
 'Truss construction':{action:'open-truss-master',label:'Truss construction',detail:'Complete a graded truss build.'},
 'Telehandler':{action:'open-telehandler',label:'Telehandler Crew',detail:'Complete a genuine reach and delivery shift.'},
 'Flooring':{action:'open-flooring-crew',label:'Flooring Crew',detail:'Lay a matting road over the grass.'},
 'Barriers':{action:'open-barrier-shift',label:'Barrier Crew',detail:'Finish a barrier shift.'},
 'Rigging':{action:'open-rig-prep',label:'Rigging Prep',detail:'Complete a rigging manifest.'},
 'Cable':{action:'open-cable-crew',label:'Cable Crew',detail:'Run the cable and cover the crossing.'},
 'LED':{action:'open-led-technician',label:'LED Technician',detail:'Build and test the LED wall.'},
 'Power':{action:'open-power-crew',label:'Power Crew',detail:'Complete a virtual distribution shift.'},
 'Seating':{action:'open-seating-crew',label:'Seating Crew',detail:'Complete a seating layout.'},
 'Soundcheck':{action:'open-soundcheck',label:'Soundcheck & Comms',detail:'Finish the game comms check.'},
 'Patch':{action:'open-patch-crew',label:'Patch Crew',detail:'Finish the game patch plan.'},
 'Show control':{action:'open-show-control',label:'Show Control',detail:'Complete a live game cue list.'},
 'Followspot':{action:'open-followspot',label:'Followspot Operator',detail:'Complete a stage performance.'},
 'Site access':{action:'open-site-access',label:'Site Access Crew',detail:'Complete your site induction.'},
 'Exhibition':{action:'open-exhibition-crew',label:'Exhibition Crew',detail:'Complete an exhibition build.'},
};
const groupFor=(track:CrewTrack)=>track==='Power'||track==='Seating'?'site':track==='Rigging'?'rigging':'production';
export function careerRoutes(c:ReturnType<typeof creativeCareer>,crew:CrewProgress,plant:PlantProgress,awards:readonly CareerAward[]){
 const nextCore=CORE_DEPARTMENTS.find(d=>!c.trained.includes(d));
 const nextOther=DEPARTMENTS.find(d=>!c.trained.includes(d));
 const crewRoute:Route=c.stars<3?{action:'open-next',label:'Next loading shift',detail:'Earn '+(3-c.stars)+' more career star'+(3-c.stars===1?'':'s')+' for the Park career gate.'}:nextCore?DEPARTMENT_ROUTES[nextCore]:nextOther?DEPARTMENT_ROUTES[nextOther]:c.stars<8?{action:'open-next',label:'Next loading shift',detail:'Earn '+(8-c.stars)+' more career stars for the full venue gate.'}:{action:'open-own-event',label:'Own Your Event',detail:'All crew qualifications earned. Build and settle a live show.'};
 const firstTicket=TICKETS.find(t=>!plant[t.id]?.assessment&&stageAllowed(plant,t.id,'practice'));
 const ticketStage:Stage=firstTicket&&plant[firstTicket.id]?.practice?'assessment':'practice';
 const advancedTicket=TICKETS.find(t=>!plant[t.id]?.contract&&stageAllowed(plant,t.id,'contract'));
 const t=firstTicket??advancedTicket;
 const stage:Stage=t===firstTicket?ticketStage:'contract';
 const ticketRoute:Route=t?{action:'open-plant-yard',label:t.name+' · '+(stage==='practice'?'Training':stage==='assessment'?'Assessment':'Advanced shift'),detail:courseFor(t.id,stage).title,ticket:t.id,stage,hint:ticketAward(stage)?ticketAward(stage)+' cr first clear':'Unlock the assessment · no practice payout'}:{action:'open-plant-yard',label:'All plant shifts completed',detail:'Replay any game-only training or assessment.'};
 const validCrew:CrewProgress=Object.fromEntries(CONTRACTS.filter(x=>awards.some(a=>a.id==='crew:'+x.id)).map(x=>[x.id,crew[x.id]]));
 const contracts=CONTRACTS.filter(x=>!validCrew[x.id]&&unlocked(x,validCrew));
 const contract=contracts.find(x=>c.trained.includes(x.track))??contracts[0];
 const paidRoute:Route=contract?{action:'open-advanced-'+groupFor(contract.track),label:contract.title,detail:contract.track+' · '+['Intermediate','Advanced','Expert'][contract.level],contract:contract.id,hint:contractAward(contract)+' cr first clear'}:{action:'open-own-event',label:'All crew contracts completed',detail:'Run a new event and earn its settlement.'};
 return {crewRoute,ticketRoute,paidRoute,completedTickets:TICKETS.filter(t=>plant[t.id]?.assessment).length,advancedTickets:TICKETS.filter(t=>plant[t.id]?.contract).length,completedContracts:awards.filter(a=>a.category==='crew').length,earned:careerAwardCredits(awards),max:MAX_CAREER_AWARD,venueOpen:c.unlocked||c.advanced,venueText:careerPathText(c),venueFamilies:(['park','field','arena','expo','stadium'] as const).map(f=>({f,ready:careerVenueAllowed(c,f)}))};
}
const esc=(s:string)=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
function routeCard(r:Route,style:string){
 return '<button type="button" class="career-dispatch-card '+style+'" data-action="'+esc(r.ticket?'career-plant-course':r.action)+'"'+(r.contract?' data-contract="'+esc(r.contract)+'"':'')+(r.ticket?' data-ticket="'+esc(r.ticket)+'" data-stage="'+esc(r.stage??'practice')+'"':'')+'><strong>'+esc(r.label)+'</strong><small>'+esc(r.detail)+'</small>'+(r.hint?'<em>'+esc(r.hint)+'</em>':'')+'</button>';
}
/** One stretch of the road: what it is, how far along it you are and the job that moves you on. */
function step(title:string,done:number,of:number,body:string){
 return '<li class="career-step'+(of>0&&done>=of?' is-done':'')+'"><div class="career-step-head"><h3>'+esc(title)+'</h3>'+(of?'<span>'+done+' of '+of+'</span>':'')+'</div>'+(of?'<span class="menu-bar" aria-hidden="true"><i style="width:'+Math.round(Math.min(1,done/of)*100)+'%"></i></span>':'')+body+'</li>';
}
export function careerDispatchHtml(c:ReturnType<typeof creativeCareer>,crew:CrewProgress,plant:PlantProgress,awards:readonly CareerAward[]){
 const p=careerRoutes(c,crew,plant,awards);
 return '<section class="career-dispatch" aria-label="Your road to your own festival"><div class="menu-head"><h2>Your road to your own festival</h2><span class="career-earned" data-career-earned="'+p.earned+'">'+p.earned.toLocaleString('en-GB')+' cr earned</span></div><ol class="career-road">'
 +step('Learn the crews',c.trained.length,DEPARTMENTS.length,'<p>Do this next</p>'+routeCard(p.crewRoute,'crew-route')+'<details class="career-all-shifts"><summary>All '+DEPARTMENTS.length+' crews</summary><div>'+DEPARTMENTS.map(d=>'<button type="button" data-action="'+DEPARTMENT_ROUTES[d].action+'">'+(c.trained.includes(d)?'✓ ':'')+esc(d)+'</button>').join('')+'</div></details>')
 +step('Get your tickets',p.completedTickets,6,routeCard(p.ticketRoute,'ticket-route')+'<button type="button" class="secondary-button" data-action="open-plant-yard">Open the training yard</button>')
 +step('Take paid shifts',p.completedContracts,21,routeCard(p.paidRoute,'paid-route'))
 +step('Run your own festival',0,0,'<div class="career-venue-card"><p>'+esc(p.venueText)+'</p><div class="career-venues">'+p.venueFamilies.map(v=>'<span class="'+(v.ready?'is-ready':'')+'">'+(v.ready?'✓ ':'')+esc(v.f)+'</span>').join('')+'</div><button type="button" class="secondary-button" data-action="open-own-event">'+(p.venueOpen?'Open event career':'Open free practice')+'</button></div>')
 +'</ol><p class="career-zero">Each job pays once. Practice and replays earn nothing extra. The tickets are for this game only.</p></section>';
}
export function careerAwardLedgerHtml(awards:readonly CareerAward[]){
 const earned=careerAwardCredits(awards);
 return '<section class="locker-section career-shift-ledger"><div class="section-heading"><div><span class="eyebrow">FIRST-CLEAR REWARDS</span><h2>Your crew shift awards</h2></div><span class="tiny-note" data-career-earned="'+earned+'">'+earned.toLocaleString('en-GB')+' hire cr</span></div><p class="page-footnote">Assessment and graded contract clear credits are included in your event hire budget. Each job pays once, including previous saved clears.</p>'+(awards.length?awards.map(a=>'<div class="event-ledger-line"><strong>'+esc(a.label)+'</strong><small>+ '+a.credits+' cr · First clear only</small></div>').join(''):'<p class="page-footnote">Complete a graded contract or pass a game ticket assessment to earn your first credits.</p>')+'<button type="button" class="secondary-button" data-action="nav-career">Open next shifts →</button></section>';
}
