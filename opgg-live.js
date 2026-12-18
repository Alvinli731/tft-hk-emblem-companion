(()=>{
'use strict';
const stamp=document.getElementById('opggTime');
if(!stamp)return;
const norm=s=>String(s).replace(/[^a-z0-9]/gi,'').toLowerCase();
const names=new Map(Object.keys(CHAMP_ZH).map(name=>[norm(name),name]));
const files=new Map(Object.entries(CHAMP_FILE).map(([name,file])=>[file.replace(/\.webp$/,''),name]));
const itemNames=new Map(Object.entries(ITEMS).map(([name,[,file]])=>[file.replace(/\.webp$/,''),name]));
const date=new Intl.DateTimeFormat('zh-HK',{timeZone:'Asia/Hong_Kong',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const known={
 '古典樂 瑟雷西':['Classical Thresh','Thresh'],
 '保鑣 賈克斯':['Bodyguard Jax','Jax'],
 '重裝戰士 艾希':['Juggernaut Ashe','Ashe'],
 '重裝戰士 汎':['Juggernaut Vayne','Vayne'],
 '叛徒 姬亞娜':['Renegade Qiyana','Qiyana'],
 '炫技射手 達瑞文':['Trickshot Draven','Draven'],
 '殺五社 魔鬥凱薩':['Pentakill Mordekaiser','Mordekaiser'],
 '超流行 希格斯':['Hyperpop Ziggs','Ziggs'],
 'Ionic Spark 吉茵珂絲':['Ionic Spark Jinx','Jinx'],
 '古風 剎雅':['Gu Feng Xayah','Xayah'],
};
const safeKey=x=>typeof x==='string'&&/^DA_[A-Za-z0-9_]{1,90}$/.test(x);
const clean=x=>x.slice(3).replace(/19(?:_.*)?$/,'').replace(/^(KDA_|TrueDamage_)/i,'');
function mapUnits(list){
 const rows=(Array.isArray(list)?list:[]).filter(x=>x&&safeKey(x.key));
 const hex=Array(28).fill(null),units=[],gear=[],stars={},featured=[];
 for(const u of rows){
  const k=clean(u.key), name=files.get(u.key)||names.get(norm(k))||k;
  if(!name||units.includes(name))continue;
  units.push(name);if(u.core)featured.push(name);
  if(u.stars===2||u.stars===3)stars[name]=u.stars;
  if(Array.isArray(u.cell)&&u.cell.length===2){
   const [x,y]=u.cell;if(Number.isInteger(x)&&x>=1&&x<=7&&Number.isInteger(y)&&y>=1&&y<=4)hex[(4-y)*7+x-1]=name;
  }
  const kit=(Array.isArray(u.items)?u.items:[]).filter(safeKey).map(id=>itemNames.get(id)||ITEMS[clean(id)]&&clean(id)||clean(id).replace(/([a-z])([A-Z])/g,'$1 $2').replace(/_/g,' '));
  if(kit.length)gear.push([name,u.core?'核心':'',kit]);
 }
 return {units,gear,hex:hex.some(Boolean)?hex:null,featured,stars};
}
function toRow(d,at){
 if(!d||d.set!==19||typeof d.name!=='string'||d.name.length>90||![d.stats?.win,d.stats?.top4].every(x=>Number.isFinite(x)&&x>=0&&x<=1)||!Number.isFinite(d.stats.avg)||d.stats.avg<1||d.stats.avg>8||!Number.isInteger(d.stats.games)||d.stats.games<0)return null;
 const board=mapUnits(d.units);if(!board.units.length)return null;
 const pair=Object.hasOwn(known,d.name)?known[d.name]:null;
 const key=pair?.[0]||'OP.GG: '+d.name;
 const main=pair?.[1];
 const stages=[d.early,d.middle].filter(x=>x&&Number.isInteger(x.level)&&x.level>=1&&x.level<=11).map(x=>({level:x.level,...mapUnits(x.units)})).filter(x=>x.units.length);
 const sample='來源 '+date.format(at)+' 香港時間 · 小版本未標';
 return [key,{...board,source:'op',live:true,title:d.name,main,featured:[...new Set([main,...board.featured].filter(u=>board.units.includes(u)))],stats:[d.stats.avg,d.stats.win*100,d.stats.top4*100,d.stats.games],tier:['OP','S','A','B','C'].includes(d.tier)?d.tier:null,stages,sample,url:'https://op.gg',positionNote:board.hex&&board.hex.filter(Boolean).length<board.units.length?'只排有來源座標嘅棋子。':''}];
}
let last='',previous=null,pending=false;
function apply(data){
 const at=Date.parse(data?.dataAt);
 const valid=data?.schemaVersion===1&&data.source==='OP.GG MCP'&&Array.isArray(data.decks)&&Number.isFinite(at)&&Date.now()-at<=36*3600000;
 const entries=valid&&!data.disabled?data.decks.map(d=>toRow(d,at)).filter(Boolean):[];
 const key=JSON.stringify(entries);
 if(key===last)return;
 last=key;
 for(const [id,f] of ovFamily){f.rows=f.rows.filter(r=>!r.live);if(!f.rows.length&&!f.guides.length)ovFamily.delete(id);}
 for(const [id,row] of entries){
  if(!ovFamily.has(id)&&!Object.hasOwn(ovOfficialNames,id))ovOfficialNames[id]=row.title;
  ovAdd(id,row);
 }
 stamp.textContent=entries.length?entries.length+' 套即時來源 · '+date.format(at)+' HKT · 小版本未標':'';
 if(ovPatch==='19.2'){
  if(!document.getElementById('lineupMini').hidden)document.getElementById('miniClose').click();
  const active=ovFocus&&ovTrack.querySelector('[data-ov-idx][aria-expanded="true"]')?ovFocus:'';
  const pane=lineupPanel,row=ovActive?.f.rows[ovBoardSource]?.live?'live':ovActive?.f.rows[ovBoardSource]?.url;
  overviewBoot();
  if(active){const i=ovShown.findIndex(x=>x.f.key===active);if(i>=0){ovShow(i,false);const src=ovShown[i].f.rows.findIndex(x=>row==='live'?x.live:row&&x.url===row);if(src>=0)ovIds('ovDetailNav').querySelector('[data-coverage-row="'+src+'"]')?.click();ovSetPane(pane);}}
 }
}
async function refresh(){
 if(pending)return;pending=true;
 try{const r=await fetch('data/opgg-mcp.json',{cache:'no-store'});if(!r.ok)throw Error('Feed');previous=await r.json();apply(previous);}
 catch{if(previous&&Date.now()-Date.parse(previous.dataAt)>36*3600000)apply(null);}
 finally{pending=false;}
}
refresh();setInterval(()=>{if(!document.hidden)refresh();},900000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
})();
