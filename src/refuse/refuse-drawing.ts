import {CONCOURSE,thingSolid,type Shift} from './refuse-plan';
/** The drawing of the job, straight from the plan: site bins, big bins, stalls, and where the lorry stops. */
export function drawing(p:Shift):string{
 const f=(n:number)=>n.toFixed(1),x0=-18,z0=-16,w=36,h=p.road+20,s=p.stop,deg=-s.yaw*180/Math.PI;
 const kit=p.things.map((t,i)=>{const o=thingSolid(t,i);return `<rect x="${f(o.x-o.halfX)}" y="${f(o.z-o.halfZ)}" width="${f(o.halfX*2)}" height="${f(o.halfZ*2)}" class="${t.model==='barrier'?'f':'s'}"/>`;}).join('');
 return `<svg class="tc-plan rr-plan" viewBox="${x0} ${z0} ${w} ${f(h)}" role="img" aria-label="Drawing of the site: ${p.litter.length} site bins, ${p.big.length} big ${p.big.length>1?'bins':'bin'}, and where the lorry stops"><rect x="${x0}" y="${CONCOURSE.z0-.6}" width="${w}" height="${f(CONCOURSE.z1-CONCOURSE.z0+1.2)}" class="c"/><rect x="${x0}" y="${p.road-3}" width="${w}" height="6" class="c"/>${kit}${p.litter.map(l=>`<circle cx="${f(l.x)}" cy="${f(l.z)}" r=".95" class="l"/>`).join('')}${p.big.map(b=>`<rect x="${f(b.x-1)}" y="${f(b.z-.9)}" width="2" height="1.8" class="g"/>`).join('')}<g transform="translate(${f(s.x)} ${f(s.z)}) rotate(${f(deg)})"><rect x="-1.3" y="-4.6" width="2.6" height="9.2" class="t"/><path d="M-1.3 2.4h2.6" class="d"/></g></svg>`;
}
