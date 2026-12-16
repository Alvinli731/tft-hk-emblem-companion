import {readFile,writeFile,rename} from 'node:fs/promises';
const out=new URL('../data/source-status.json',import.meta.url);
const old=JSON.parse(await readFile(out,'utf8'));
const now=new Date().toISOString();
const notes='https://teamfighttactics.leagueoflegends.com/en-us/news/tags/patch-notes/';
export function latestPatch(html){
  const found=[...html.matchAll(/\/news\/game-updates\/teamfight-tactics-patch-(\d+)-(\d+)([a-z]?)\//gi)];
  if(!found.length) throw Error('No official patch links parsed');
  found.sort((a,b)=>Number(b[1])-Number(a[1])||Number(b[2])-Number(a[2])||b[3].localeCompare(a[3]));
  return found[0][1]+'.'+found[0][2]+found[0][3].toLowerCase();
}
let riot;
try{
  const r=await fetch(notes,{redirect:'error',signal:AbortSignal.timeout(12000),headers:{accept:'text/html'}});
  if(!r.ok) throw Error('HTTP '+r.status);
  const reader=r.body.getReader(), d=new TextDecoder();
  let html='',size=0;
  while(true){
    const {done,value}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>8_000_000){await reader.cancel();throw Error('Oversized patch notes');}
    html+=d.decode(value,{stream:true});
  }
  html+=d.decode();
  riot={url:notes,status:'ok',announcedPatch:latestPatch(html),lastSuccessAt:now};
}catch(e){
  console.warn('Riot patch check:',e.message);
  riot={...old.riot,status:'unavailable'};
}
// The four referenced sources do not have a verified reusable feed.
// Keep manually verified snapshots unchanged and never infer a live patch from the Riot post.
const result={...old,schemaVersion:1,checkedAt:now,patch:riot.announcedPatch??null,riot};
const temp=new URL('../data/source-status.tmp',import.meta.url);
await writeFile(temp,JSON.stringify(result,null,2)+'\n');
await rename(temp,out);
