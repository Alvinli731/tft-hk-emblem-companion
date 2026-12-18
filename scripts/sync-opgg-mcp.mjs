import {readFile,writeFile,rename} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const endpoint='https://mcp-api.op.gg/mcp';
const validKey=s=>typeof s==='string'&&/^DA_[A-Za-z0-9_]{1,90}$/.test(s);
const range=(n,a,b)=>Number.isFinite(n)&&n>=a&&n<=b;
const integer=(n,a,b)=>Number.isSafeInteger(n)&&n>=a&&n<=b;
const iso=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/.test(s)&&Number.isFinite(Date.parse(s));
function units(rows){
  if(!Array.isArray(rows)||!rows.length||rows.length>20)throw Error('Invalid unit list');
  const occupied=new Set();
  return rows.map(r=>{
    const key=r.key??r.characterId;
    if(!validKey(key)||!Array.isArray(r.items)||r.items.length>10||r.items.some(i=>i!=null&&!validKey(i)))throw Error('Invalid unit or item key');
    const c=r.cell;
    if(c!=null&&(!integer(c.x,1,7)||!integer(c.y,1,4)))throw Error('Invalid cell');
    const p=c&&[c.x,c.y];
    if(p){if(occupied.has(String(p)))throw Error('Overlapping cells');occupied.add(String(p));}
    return {key,cell:p??null,stars:integer(r.tier,1,4)?r.tier:null,core:r.isCore===true,items:r.items.filter(Boolean)};
  });
}
function stage(s){
  if(s==null||(Array.isArray(s)&&!s.length))return null;
  const level=typeof s.level==='string'&&/^\d+$/.test(s.level)?Number(s.level):s.level;
  if(!integer(level,1,14))throw Error('Invalid stage level');
  return {level,units:units(s.units)};
}
export function normalize(raw,now=Date.now()){
  const at=raw?.metadata?.gameStatDateTime;
  if(!iso(at)||Date.parse(at)>now+300000||now-Date.parse(at)>36*3600000)throw Error('Missing, future or expired source timestamp');
  if(!Array.isArray(raw.data)||!raw.data.length||raw.data.length>100)throw Error('Unexpected deck count');
  const ids=new Set();
  const decks=raw.data.map(r=>{
    if(typeof r.id!=='string'||!/^[a-f0-9]{16,64}$/i.test(r.id)||ids.has(r.id))throw Error('Missing or duplicate deck ID');ids.add(r.id);
    const name=r.name?.zh_TW??r.name?.en_US;
    if(typeof name!=='string'||!name.trim()||name.length>100)throw Error('Invalid deck name');
    const s=r.stat?.deck;
    if(!s||!range(s.avgPlacement,1,8)||!range(s.winRate,0,1)||!range(s.top4Rate,s.winRate,1)||!integer(s.compsCount,1,100000000))throw Error('Invalid deck statistics');
    const board=units(r.units);
    if(!board.some(u=>u.items.length))throw Error('Missing deck items');
    const set=typeof r.teamCode==='string'?r.teamCode.match(/TFTSet(\d+)$/)?.[1]:null;
    return {id:r.id,name:name.trim(),set:set?Number(set):null,tier:/^(OP|S|A|B|C|D)$/.test(r.stat.opTier)?r.stat.opTier:null,
      stats:{avg:s.avgPlacement,win:s.winRate,top4:s.top4Rate,games:s.compsCount},units:board,early:stage(r.early),middle:stage(r.middle)};
  });
  return {schemaVersion:1,source:'OP.GG MCP',dataAt:new Date(at).toISOString(),decks};
}
async function request(message,headers={}){
  const res=await fetch(endpoint,{method:'POST',redirect:'error',signal:AbortSignal.timeout(18000),
    headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',...headers},body:JSON.stringify({jsonrpc:'2.0',...message})});
  if(!res.ok)throw Error('OP.GG HTTP '+res.status);
  if(message.id==null)return;
  const input=await res.text();
  if(input.length>4_000_000)throw Error('Oversize MCP response');
  const candidates=res.headers.get('content-type')?.includes('text/event-stream')?input.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5).trim()):[input];
  for(const line of candidates){let obj;try{obj=JSON.parse(line)}catch{continue}if(obj.id===message.id){if(!obj.result||obj.error||obj.result.isError)throw Error('OP.GG MCP returned an error');return {body:obj.result,session:res.headers.get('mcp-session-id')};}}
  throw Error('No matching MCP response');
}
export async function fetchFeed(){
  const who={name:'TFT HK Emblem Companion',version:'2.0'};
  const start=await request({id:1,method:'initialize',params:{protocolVersion:'2025-06-18',capabilities:{},clientInfo:who}});
  if(!['2025-03-26','2025-06-18','2025-11-25'].includes(start.body.protocolVersion))throw Error('Unsupported MCP protocol');
  const h={'MCP-Protocol-Version':start.body.protocolVersion};
  if(start.session)h['Mcp-Session-Id']=start.session;
  await request({method:'notifications/initialized'},h);
  const {body}=await request({id:2,method:'tools/call',params:{name:'tft_list_meta_decks',arguments:{client_app:who.name+'/2.0',user_intent:'Show current TFT meta decks on a free community companion.'}}},h);
  return normalize(body.structuredContent??JSON.parse(body.content?.find(x=>x.type==='text')?.text??'null'));
}
const same=(a,b)=>a?.dataAt===b?.dataAt&&JSON.stringify(a?.decks)===JSON.stringify(b?.decks);
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const file=resolve(process.argv[2]??'data/opgg-mcp.json');
  let prev=null;try{prev=JSON.parse(await readFile(file,'utf8'))}catch(e){if(e.code!=='ENOENT')throw e;}
  if(prev?.disabled===true){console.log('OP.GG feed disabled; no request sent');process.exit(0);}
  const report=await fetchFeed();
  if(prev?.dataAt&&Date.parse(prev.dataAt)>Date.parse(report.dataAt))throw Error('OP.GG timestamp regressed');
  if(same(prev,report)){console.log('Unchanged source snapshot: '+report.dataAt);process.exit(0);}
  const f={...report,fetchedAt:new Date().toISOString()};
  await writeFile(file+'.tmp',JSON.stringify(f)+'\n');await rename(file+'.tmp',file);
  console.log(f.decks.length+' decks, source '+f.dataAt);
}
