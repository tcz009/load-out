/** People type "medical tent"; the piece is filed as medical-tent and shown under another name. Every word typed has to be in one of the two. */
const plain=(s:string)=>s.toLowerCase().replace(/[^\p{L}\p{N}.]+/gu,' ').trim();
export function kitMatches(kit:{id:string;name:string},typed:string):boolean{
 const words=plain(typed).split(' ').filter(Boolean),filed=plain(kit.name)+' '+plain(kit.id);
 return words.every(w=>filed.includes(w));
}
