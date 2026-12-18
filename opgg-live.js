(()=>{
'use strict';
const panel=document.getElementById('opggLive');
if(!panel)return;
const rows=document.getElementById('opggRows'), stamp=document.getElementById('opggTime'), count=document.getElementById('opggCount'), scope=document.getElementById('opggScope');
const labels=new Map(Object.entries(typeof CHAMP_ZH==='object'?CHAMP_ZH:{}).map(([key,val])=>[key.replace(/[^A-Za-z]/g,'').toLowerCase(),val]));
const fileLabels=new Map(Object.values(typeof ITEMS==='object'?ITEMS:{}).map(([label,file])=>[file.replace(/\.webp$/,''),label]));
const art=typeof TFT_ICONS==='object'?TFT_ICONS:{};
const date=new Intl.DateTimeFormat('zh-HK',{timeZone:'Asia/Hong_Kong',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
const el=(tag,text,cls)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;if(cls)n.className=cls;return n;};
const validKey=s=>typeof s==='string'&&/^DA_[A-Za-z0-9_]{1,90}$/.test(s);
function title(key){const simple=key.slice(3).replace(/19(?:_.*)?$/,'').replace(/^(KDA_|TrueDamage_)/i,'');return labels.get(simple.replace(/[^A-Za-z]/g,'').toLowerCase())||simple.replace(/_/g,' ');}
function icon(key,label){
  const aliases={DA_Seraphine19:'DA_Seraphine19_Indie',DA_Kaisa19:'DA_Kaisa19'};
  const data=art[key+'.webp']||art[(aliases[key]||'')+'.webp'];
  if(data){const img=el('img');img.src=data;img.alt='';img.loading='lazy';return img;}
  return el('span',label.slice(0,2),'opgg-placeholder');
}
function tile(u){const name=title(u.key);const line=el('span',null,'opgg-unit');line.append(icon(u.key,name),el('span',name+(u.stars?' '+u.stars+'★':'')));if(u.core)line.title='核心棋子';return line;}
function mark(){
  const node=el('div',null,'opgg-source');const logo=el('img');logo.src='opgg-wordmark.svg';logo.width=132;logo.height=32;logo.alt='OP.GG';
  const a=el('a');a.href='https://op.gg';a.target='_blank';a.rel='noopener noreferrer';a.append(logo);node.append(a);return node;
}
function board(zone,list){
  const roster=el('div',null,'opgg-roster');roster.append(...list.map(tile));zone.append(roster);
  const placed=new Map(list.filter(u=>u.cell).map(u=>[String(u.cell),u]));
  if(!placed.size){zone.append(el('p','MCP 未提供呢個棋盤嘅格仔企位；下方原有攻略仍可按版本查閱。','opgg-note'));return;}
  zone.append(el('p','前排 ↑ · '+placed.size+'/'+list.length+' 隻有原站座標'+(placed.size<list.length?'；其餘唔估位':'') ,'opgg-note'));
  const grid=el('div',null,'opgg-board');grid.setAttribute('aria-label','原站棋盤，前排在上');
  for(let y=4;y>=1;y--){
    const row=el('div',null,'opgg-board-row');
    for(let x=1;x<=7;x++){
      const u=placed.get(x+','+y),cell=el('span',null,'opgg-cell');
      if(u){const name=title(u.key);cell.title=name+' · '+x+','+y;cell.setAttribute('aria-label',cell.title);if(u.core)cell.dataset.core='';cell.append(icon(u.key,name),el('small',name));}
      row.append(cell);
    }
    grid.append(row);
  }
  zone.append(grid);
}
function items(zone,list){
  const wearing=list.filter(x=>x.items.length);
  if(!wearing.length){zone.append(el('p','呢個等級未有配裝資料。','opgg-note'));return;}
  zone.append(el('h4','來源配裝'));
  const ul=el('ul',null,'opgg-item-list');
  for(const u of wearing){
    const name=title(u.key),li=el('li');li.append(el('b',name+(u.core?'（核心）':'')+'：'));
    for(const i of u.items){const label=fileLabels.get(i)||i.slice(3).replace(/([a-z])([A-Z])/g,'$1 $2').replace(/_/g,' ');const item=el('span',null,'opgg-item');if(art[i+'.webp'])item.append(icon(i,label));item.append(el('span',label));li.append(item);}
    ul.append(li);
  }
  zone.append(ul);
}
function detail(deck,into,sourceTime){
  const from=mark();from.append(el('span',deck.stats.games.toLocaleString('zh-HK')+' 場 · '+date.format(sourceTime)+' 香港時間'));into.append(from);
  const tabs=el('div',null,'opgg-panes'),body=el('div');tabs.setAttribute('role','group');tabs.setAttribute('aria-label','過渡與成型');
  const stages=[['成型陣',deck.units],...(deck.early?[[deck.early.level+' 等 · 前期',deck.early.units]]:[]),...(deck.middle?[[deck.middle.level+' 等 · 中期',deck.middle.units]]:[])];
  const buttons=stages.map(([name])=>el('button',name));buttons.forEach(b=>b.type='button');
  const draw=i=>{buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));body.replaceChildren();board(body,stages[i][1]);items(body,stages[i][1]);};
  buttons.forEach((b,i)=>b.addEventListener('click',()=>draw(i)));tabs.append(...buttons);into.append(tabs,body);draw(0);
}
function render(data){
  rows.replaceChildren();count.textContent='';scope.hidden=true;
  if(data?.disabled){stamp.textContent='OP.GG 同步已停用；下方原有攻略仍可用。';return;}
  const at=Date.parse(data?.dataAt);
  if(data?.schemaVersion!==1||data?.source!=='OP.GG MCP'||!Array.isArray(data.decks)||!data.decks.length||!Number.isFinite(at))throw Error('Invalid feed');
  if(Date.now()-at>36*3600000){stamp.textContent='暫未有夠新嘅 OP.GG 資料；等下次同步，或者睇原站。';return;}
  count.textContent=data.decks.length+' 套';
  stamp.textContent='來源數據：'+date.format(at)+'（香港時間） · '+(data.decks[0].set?'棋組 '+data.decks[0].set+' · ':'')+'每小時檢查';
  scope.hidden=false;
  for(const deck of data.decks){
    if(!deck.units.every(u=>validKey(u.key)))continue;
    const d=el('details',null,'opgg-deck'),s=el('summary'),body=el('div',null,'opgg-expanded'),metrics=el('span',null,'opgg-kpis');
    s.append(el('strong',deck.name));if(deck.tier)s.append(el('span',deck.tier,'opgg-tier'));
    metrics.append(el('span','第一 '+(deck.stats.win*100).toFixed(1)+'%'),el('span','前四 '+(deck.stats.top4*100).toFixed(1)+'%'),el('span','均名 '+deck.stats.avg.toFixed(2)));
    s.append(metrics);d.append(s,body);rows.append(d);
    d.addEventListener('toggle',()=>{if(d.open){for(const other of rows.querySelectorAll('details[open]'))if(other!==d)other.open=false;if(!body.hasChildNodes())detail(deck,body,at);}});
  }
}
const patchButtons=[...document.querySelectorAll('[data-tft-patch]')];
const patchVisibility=()=>{panel.hidden=patchButtons.find(b=>b.getAttribute('aria-pressed')==='true')?.dataset.tftPatch==='19.1c';};
for(const button of patchButtons)button.addEventListener('click',patchVisibility);
patchVisibility();
let loaded=false;
async function refresh(){
  try{const r=await fetch('data/opgg-mcp.json',{cache:'no-store'});if(!r.ok)throw Error('Unable to load');const data=await r.json();
    const key=JSON.stringify(data);
    if(key===loaded&&Date.now()-Date.parse(data.dataAt)<=36*3600000)return;
    render(data);loaded=key;
  }catch{if(!loaded)stamp.textContent='暫時未攞到 OP.GG 陣容；原有攻略照常使用。';}
}
refresh();setInterval(()=>{if(!document.hidden)refresh();},900000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
})();
