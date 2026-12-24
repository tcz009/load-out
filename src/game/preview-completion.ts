// Preserve completed preview shifts when their active save is replaced by a replay.
export function hasPreviewCompletion(storage: Pick<Storage,'getItem'>, key: string, completed: (raw: unknown) => boolean): boolean {
  try { return storage.getItem(key+'.complete')==='true' || completed(JSON.parse(storage.getItem(key)??'null')); }
  catch { return false; }
}
export function retainPreviewCompletion(storage: Pick<Storage,'getItem'|'setItem'>, key:string, nextComplete:boolean, completed:(raw:unknown)=>boolean):void {
  if(nextComplete || hasPreviewCompletion(storage,key,completed)) storage.setItem(key+'.complete','true');
}
