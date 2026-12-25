import type {FieldRun} from './festival-progress';
import * as T from 'three';
import {headlineHeroShot} from './festival-layout';
/** Actual result only. No invented stars, pay, crowd count or client rating. */
export function fieldShowCardFacts(result:FieldRun,fixture='Field to Festival'){
 const completed=result.manualSteps+result.crewSteps+result.untrackedSteps;
 return {fixture,completed,manual:result.manualSteps,crew:result.crewSteps,earlier:result.untrackedSteps,mode:result.completedMode==='guided'?'Guided crew':result.completedMode==='manual'?'Full manual':'Saved festival',date:result.completedAt?new Date(result.completedAt).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):''};
}
/** A framed shareable photograph taken from the game's own real WebGL canvas. */
export function makeFieldShowCard(scene:HTMLCanvasElement,result:FieldRun):HTMLCanvasElement{
 const info=fieldShowCardFacts(result);const out=document.createElement('canvas');out.width=1200;out.height=1500;const ctx=out.getContext('2d')!;
 const bg=ctx.createLinearGradient(0,0,0,1500);bg.addColorStop(0,'#081220');bg.addColorStop(1,'#11283e');ctx.fillStyle=bg;ctx.fillRect(0,0,1200,1500);
 ctx.fillStyle='#fbd268';ctx.fillRect(52,54,1096,6);ctx.font='900 38px system-ui';ctx.fillText('LOAD OUT',60,115);ctx.font='700 26px system-ui';ctx.fillStyle='#c7dbed';ctx.textAlign='right';ctx.fillText('COCKNEY ENTERTAINMENT',1136,115);ctx.textAlign='left';
 ctx.fillStyle='#f1f7ff';ctx.font='950 68px system-ui';ctx.fillText('THE NIGHT ITSELF',60,218);ctx.font='500 34px system-ui';ctx.fillStyle='#b4c9e1';ctx.fillText([info.fixture,info.mode,info.date].filter(Boolean).join('  •  '),62,272);
 const box={x:60,y:326,w:1080,h:720},scale=Math.min(box.w/scene.width,box.h/scene.height),w=scene.width*scale,h=scene.height*scale;
 ctx.fillStyle='#050a11';ctx.fillRect(box.x,box.y,box.w,box.h);ctx.drawImage(scene,box.x+(box.w-w)/2,box.y+(box.h-h)/2,w,h);ctx.strokeStyle='#6790ad';ctx.lineWidth=2;ctx.strokeRect(box.x,box.y,box.w,box.h);
 ctx.fillStyle='#fbd268';ctx.font='900 32px system-ui';ctx.fillText('SHOW DELIVERED',62,1111);
 const columns=[['CHECKPOINTS',`${info.completed} / 45`],['YOUR WORK',String(info.manual)],['CREW WORK',String(info.crew)]];
 for(let i=0;i<columns.length;i++){const x=60+i*365;ctx.fillStyle='#19344e';ctx.fillRect(x,1153,347,160);ctx.fillStyle='#b9d1e6';ctx.font='750 22px system-ui';ctx.fillText(columns[i][0],x+20,1196);ctx.fillStyle='#fff';ctx.font='900 54px system-ui';ctx.fillText(columns[i][1],x+20,1271);}
 if(info.earlier){ctx.font='500 22px system-ui';ctx.fillStyle='#b9d1e6';ctx.fillText(`${info.earlier} earlier saved checkpoints included in this result.`,62,1370);}
 ctx.fillStyle='#9db7d0';ctx.font='600 24px system-ui';ctx.fillText('LOAD IT. STACK IT. STRAP IT. SEND IT.',62,1442);ctx.textAlign='right';ctx.fillText('ACTUAL GAME SHOW • BETA',1136,1442);
 return out;
}

/** Render into the existing context, without changing the player’s camera or saving new game progress. */
export function captureFieldShowCard(renderer:T.WebGLRenderer,scene:T.Scene,current:T.PerspectiveCamera,result:FieldRun){
 const oldSize=renderer.getSize(new T.Vector2()),oldRatio=renderer.getPixelRatio();
 const photo=current.clone(),shot=headlineHeroShot(1280/720);photo.aspect=1280/720;photo.position.set(...shot.position);photo.lookAt(new T.Vector3(...shot.focus));photo.updateProjectionMatrix();photo.updateMatrixWorld(true);
 try{renderer.setPixelRatio(1);renderer.setSize(1280,720,false);renderer.render(scene,photo);return makeFieldShowCard(renderer.domElement,result);}
 finally{renderer.setPixelRatio(oldRatio);renderer.setSize(oldSize.x,oldSize.y,false);renderer.render(scene,current);}
}
