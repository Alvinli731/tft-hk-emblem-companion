"use strict";
const EB=EARLY_BOARD_DATA;
const EB_ZH={"Illbeats":"ILLBEATS","Rock":"搖滾樂","Hyperpop":"超流行","Collab":"合作","Encore":"要不要來首安可曲","Gu Feng":"古風","Trickshot":"炫技射手","EDM":"電子舞曲"};
const EB_CLIP={badges:["Ionic Spark","Juggernaut","Swiftstriker"],board:["Ziggs","Kobuko","Elise","Annie"],holders:["Ziggs","Kobuko","Kobuko"]};
const EB_MATCH={"重裝戰士 Ashe":"Juggernaut Ashe","古典樂 Jhin":"Classical Jhin","迅捷先鋒 Kayle":"Swiftstriker Kayle","Hyperpop Ziggs":"Hyperpop Ziggs","保鑣 Jax":"Bodyguard Jax","殺戮者 Viego":"Slayer Viego","叛徒 Qiyana":"Renegade Qiyana","重裝戰士 Vayne":"Juggernaut Vayne","殺五社 Kayle":"Pentakill Kayle","爵士樂 Jinx":"Jazz Jinx","不世之才 Malzahar":"Prodigy Malzahar","奧術大師 Aurora":"Arcanist Aurora","Ionic Spark Jinx":"Ionic Spark Jinx","海灘流行樂 Graves":"Beach Pop Graves"};
const ebLabel=t=>EB_ZH[t]||byEn[t]?.zh||t;
function ebNative(board,group){
  const c={}; let front=0,cost=0;
  for(const n of board){
    const u=EB.units[n]; cost+=u[0]; if(u[3]<=2)front++;
    for(const t of u[1])c[t]=(c[t]||0)+1;
    if(group.has(n))c.Collab=(c.Collab||0)+1;
  }
  return {c,front,cost};
}
function ebTier(t,c){let v=0; for(const b of EB.traits[t]||[])if(c>=b && b>v)v=b;return v;}
function ebScore(board,rawBadges,group,old=[],mode="traits",fixed=null){
  const {c,front,cost}=ebNative(board,group);
  const badges=[...new Set(rawBadges.map(t=>t==="IllBeats"?"Illbeats":t))].filter(t=>EB.traits[t]&&t!=="Collab");
  const oldSet=new Set(old);
  const fit=(t,n)=>!EB.units[n][1].includes(t);
  const holds=Object.create(null), indices=Object.create(null);
  const priority=t=>{
    const x=c[t]||0;
    return ((ebTier(t,x+1)>0&&!ebTier(t,x))?1000:0)+(ebTier(t,x+1)>ebTier(t,x)?100:0)+(x>0?10:0);
  };
  badges.sort((a,b)=>priority(b)-priority(a)||a.localeCompare(b));
  const placement=Object.fromEntries(board.map(n=>[n,[]]));
  const avail=Object.fromEntries(badges.map(t=>[t,board.filter(n=>fit(t,n)).sort((a,b)=>Number(EB.units[b][3]<=2)-Number(EB.units[a][3]<=2)||Number(oldSet.has(b))-Number(oldSet.has(a))||a.localeCompare(b))]));
  function assign(t,seen){
    if(seen.has(t))return false;seen.add(t);
    const xs=avail[t].slice().sort((a,b)=>placement[a].length-placement[b].length);
    for(const n of xs){
      if(placement[n].length<3){placement[n].push(t);indices[t]=n;return true;}
    }
    for(const n of xs)for(const other of placement[n].slice()){
      if(assign(other,seen)){placement[n].splice(placement[n].indexOf(other),1,t);indices[t]=n;return true;}
    }
    return false;
  }
  if(fixed){
    for(const [original,n] of fixed){let t=original==="IllBeats"?"Illbeats":original;
      if(!badges.includes(t)||indices[t]||!board.includes(n)||!fit(t,n)||placement[n].length===3)throw Error("illegal emblem");
      placement[n].push(t);indices[t]=n;
    }
  } else for(const t of badges)if(priority(t)>=100)assign(t,new Set());
  for(const t of Object.keys(indices)){holds[t]=indices[t];c[t]=(c[t]||0)+1;}
  const active=Object.keys(c).filter(t=>ebTier(t,c[t])).sort((a,b)=>a.localeCompare(b));
  const high=active.reduce((x,t)=>x+Math.max(0,[...new Set(EB.traits[t])].indexOf(ebTier(t,c[t]))),0);
  const keep=board.filter(n=>oldSet.has(n)).length;
  const f=front>0&&front<board.length?2:0;
  const lo=board.length<=4;
  const swap=old.length?old.length-keep:0;
  const opp=Object.keys(holds).length;
  const score=mode==="collab"
    ? (c.Collab>=5?1600:c.Collab>=3?900:0)+active.length*100+keep*11+high*5+f*6+Math.min(c.Collab||0,4)*3-cost
    : active.length*100+(lo?0:keep*8)+high*5+f*4+opp-cost*(lo?3:0.2);
  return {board,c,holds,active,cost,swap,score};
}
function ebPlan(badges,roster=[],owned=[],mode="traits",seed=null,maxLevel=9){
  const group=new Set(roster), ownedSet=new Set(owned);
  const all=Object.keys(EB.units).sort((a,b)=>EB.units[a][0]-EB.units[b][0]||a.localeCompare(b));
  let old=[], rows=[], lastBeam=[];
  for(let level=3;level<=maxLevel;level++){
    const limit=[0,0,0,2,2,3,3,4,5,5][level];
    const pool=all.filter(n=>EB.units[n][0]<=limit&&(!EB.units[n][2]||ownedSet.has(n)));
    let keep=[], lead;
    if(level<=4){
      const board=[];
      function walk(i){
        if(board.length===level){
          const row=ebScore(board.slice(),badges,group,old,mode);
          if(!lead || row.score>lead.score)lead=row;
          if(keep.length<24||row.score>keep.at(-1).score){
            keep.push(row);keep.sort((a,b)=>b.score-a.score);if(keep.length>24)keep.pop();
          }return;
        }
        for(let j=i;j<=pool.length-(level-board.length);j++){board.push(pool[j]);walk(j+1);board.pop();}
      }
      walk(0);
    }else{
      const seen=new Set();
      const add=board=>{
        const key=board.slice().sort().join("|");if(seen.has(key))return;seen.add(key);
        const row=ebScore(board,badges,group,old,mode);
        if(!lead||row.score>lead.score)lead=row;
        if(keep.length<22||row.score>keep.at(-1).score){
          keep.push(row);keep.sort((a,b)=>b.score-a.score);if(keep.length>22)keep.pop();
        }
      };
      if(old.length){
        for(const n of pool)if(!old.includes(n))add([...old,n]);
      }
      for(const prev of lastBeam)for(const n of pool)if(!prev.board.includes(n))add([...prev.board,n]);
      // Try a one-for-two exchange from the displayed preceding board.
      if(old.length&&pool.length>2)for(let i=0;i<old.length;i++){
        const base=old.filter((_,j)=>i!==j);
        const xs=pool.filter(n=>!old.includes(n));
        const rated=xs.map(n=>ebScore([...base,n],badges,group,old,mode)).sort((a,b)=>b.score-a.score).slice(0,9);
        for(let j=0;j<rated.length;j++)for(let k=j+1;k<rated.length;k++)add([...base,rated[j].board.at(-1),rated[k].board.at(-1)]);
      }
    }
    if(seed&&level===4){
      lead=ebScore(seed.board.slice(),badges,group,old,mode,seed.badges.map((t,i)=>[t,seed.holders[i]]));
      keep=[lead,...keep]; // the real example, preserved while suggesting transitions
    }
    if(!lead) break;
    lead.level=level;lead.add=lead.board.filter(n=>!old.includes(n));lead.remove=old.filter(n=>!lead.board.includes(n));
    lastBeam=keep;old=lead.board;rows.push(lead);
  }
  return rows;
}
function ebStats(c){
  const key=EB_MATCH[c.name], r=EB.stats[key];
  if(!r)return '<p class="eb-source">未核實同名成型陣樣本；唔用其他陣冒充勝率。</p>';
  return '<div class="stats"><div class="stat"><div class="v">'+r[0].toFixed(2)+'</div><div class="k">平均名次</div></div><div class="stat"><div class="v">'+r[1].toFixed(2)+'%</div><div class="k">第一率</div></div><div class="stat"><div class="v">'+r[2].toFixed(2)+'%</div><div class="k">前四率</div></div></div><p class="eb-source"><a href="https://op.gg/tft/meta-trends/comps" target="_blank" rel="noopener">'+EB.statsScope+'</a> · '+esc(key)+' 陣容家族；唔係三徽章或四等棋盤專屬勝率。</p>';
}
let ebClip=false,ebKobuko=false,ebSort="fit";
let ebBoardCache=new Map();
function ebCached(b,g,o,m,seed,lev=9){
 const key=JSON.stringify([b,g,o,m,!!seed,lev]);if(ebBoardCache.has(key))return ebBoardCache.get(key);
 const data=ebPlan(b,g,o,m,seed,lev);
 if(ebBoardCache.size>=28)ebBoardCache.delete(ebBoardCache.keys().next().value);
 ebBoardCache.set(key,data);return data;
}
function ebGroups(){
 if(typeof COLLAB_GROUPS==="undefined"||typeof collabSel==="undefined"||!collabSel.length)return [];
 const matches=COLLAB_GROUPS.filter(g=>collabSel.every(n=>g[1].includes(n)));
 const found=matches.find(g=>g[0]===collabChosen)||(matches.length===1?matches[0]:null);
 if(found) return found[1];
 return !matches.length && collabSel.length>=3 && collabSel.every(n=>Object.hasOwn(EB.units,n)) ? collabSel.slice() : [];
}
function ebClearClip(){
 if(!EB_CLIP.badges.every(t=>selected.includes(t))||selected.length!==3)ebClip=false;
}
function ebNames(xs){return xs.map(n=>esc(zh(n))).join("、");}
function ebRow(row,compact=false,showCollab=false){
 const ns=row.board.map(n=>{
   const hold=Object.keys(row.holds).filter(t=>row.holds[t]===n);
   return '<div class="eb-unit">'+champIcon(n)+'<div><b>'+esc(zh(n))+' <small>'+EB.units[n][0]+'費</small></b>'+(hold.length?'<br>'+hold.map(t=>esc(ebLabel(t))).join('＋'):'')+(EB.units[n][2]?'<br><small>需解鎖</small>':'')+'</div></div>';
 }).join("");
 const t=row.active.map(t=>'<span class="eb-trait">'+esc(ebLabel(t))+' '+ebTier(t,row.c[t])+'</span>').join("");
 return '<article class="eb-row"><h4>'+row.level+' 等'+(showCollab?' · '+(row.c.Collab||0)+' 合作棋':'')+' · '+row.active.length+' 個已開羈絆</h4><div class="eb-units">'+ns+'</div><div class="eb-traits">'+t+'</div>'+(compact?'':'<p class="eb-source">'+(row.add.length?'新增 '+ebNames(row.add):'維持')+(row.remove.length?'；換走 '+ebNames(row.remove):'')+'</p>')+'</article>';
}
function ebRender(){
 const root=document.getElementById("earlyBoard"), collab=document.getElementById("ebCollabBoard");
 if(!root||!collab)return;
 ebClearClip();
 const g=ebGroups(), showC=document.getElementById("tabBtnCollab").getAttribute("aria-selected")==="true";
 const box=showC?collab:root;
 const focus=document.activeElement?.id;
 const showOwned='<label class="eb-check"><input type="checkbox" id="'+(showC?'ebK2':'ebK1')+'" '+(ebKobuko?'checked':'')+'> 已有柯布柯 Kobuko（已解鎖同買到）</label>';
 const sources='<p class="eb-source">棋子全按一星估算；只計非獨特羈絆；上限 3 件／棋。3–4 等只搜尋 1–2 費，唔假設你 2-1 抽到 3 費；未勾選嘅解鎖棋唔會計入。5–9 等係過渡建議，唔係戰力模擬。</p>';
 if(showC){
  if(!g.length){box.innerHTML='<section class="eb-box"><h3>合作逐級 · 連徽章一齊計</h3><p>先用下面嘅棋子認實今場係邊組；徽章會沿用「徽章配搭」已揀嘅 '+selected.length+' 個。</p></section>';return;}
  const rows=ebCached(selected,g,ebKobuko?["Kobuko"]:[],"collab",null);
  box.innerHTML='<section class="eb-box"><h3>合作逐級 · 3 至 9 等</h3><p>先開 3 合作，有齊合適棋先追 5；手動名單只計已揀嘅棋。之後先比較羈絆、保留原本棋，再補位。已帶入 '+selected.length+' 個徽章。</p>'+showOwned+
    '<div class="eb-steps">'+ebRow(rows[1],false,true)+'</div><details class="eb-ladder"><summary>按等級睇 3–9 等完整換人次序</summary><div class="eb-steps">'+rows.map(x=>ebRow(x,false,true)).join("")+'</div></details><p class="eb-source">未有同一合作組＋徽章嘅獨立第一率；下面成型陣同一般排位統計唔混算。</p>'+sources+'</section>';
 }else{
  let s='<section class="eb-box" aria-label="早期羈絆搜尋"><h3>開局最多羈絆 <small>1–2 費</small></h3><p>唔受下方成型陣容限制。呢欄答「幾多個羈絆開到」，唔等於對戰最強。</p><button type="button" id="ebReplay" class="pickbtn">試片中三徽章：四等六羈絆</button> '+showOwned;
  if(selected.length){
   const seed=ebClip&&ebKobuko?EB_CLIP:null;
   const rows=ebCached(selected,[],ebKobuko?["Kobuko"]:[],"traits",seed,4);
   const l4=rows.find(x=>x.level===4);
   if(l4)s+='<div class="eb-steps">'+ebRow(l4,true)+'</div>';
   if(seed){
    const noK=ebCached(selected,[],[],"traits",null,4).find(x=>x.level===4);
    s+='<p class="eb-source"><a href="https://www.instagram.com/reel/Dg4tn7Az15X/" target="_blank" rel="noopener">Compete TFT 影片 · 2-1</a>：希格斯戴 Ionic Spark；柯布柯同時戴重裝戰士同迅捷先鋒。要先有兩星希格斯裝一件裝備解鎖柯布柯，再買到佢。未解鎖時計算器另有 '+noK.active.length+' 羈絆開局；取消勾選就睇到。</p>';
   } else if(EB_CLIP.badges.every(t=>selected.includes(t))&&selected.length===3&&!ebKobuko){
    s+='<p class="eb-source">片中版本要先有柯布柯；撳上面「試片中三徽章」就可以對照。</p>';
   }
   s+='<details class="eb-ladder" id="ebFull"><summary>按等級睇全部 3–9 等棋盤</summary><div class="eb-steps" id="ebFullRows"></div></details>'+sources;
   s+='<p class="eb-source">實戰：手上兩星前排＋有裝主 C 通常比硬湊多一個羈絆實際。想玩片中開局，可參考 <a href="https://tftacademy.com/tierlist/comps/set-19-hyperpop-reroll" target="_blank" rel="noopener">TFT Academy 超流行希格斯（5 等慢抽）</a>；下方可按配搭分、前四率或第一率比較可核實嘅成型陣。</p>';
   if(seed){
    const a=EB.stats["Hyperpop Ziggs"];
    s+='<div class="eb-row"><h4>影片開局之後：超流行希格斯</h4><p>主 C 希格斯；主坦柯布柯。5 等先慢抽，血量安全先留 50 金；希格斯同柯布柯值得追三星。有更好裝備時唔使為保六羈絆鎖死三個徽章。</p><p class="eb-source">同名一般排位陣容：第一率 <b>'+a[1].toFixed(2)+'%</b> · 前四率 <b>'+a[2].toFixed(2)+'%</b> · <a href="https://op.gg/tft/meta-trends/comps" target="_blank" rel="noopener">'+EB.statsScope+'</a>。唔係影片棋盤勝率。</p></div>';
   }
   s+='<label class="eb-sort">成型陣排序 <select id="ebSort"><option value="fit">徽章配搭</option><option value="top4">前四率（一般排位參考）</option><option value="win">第一率（一般排位參考）</option></select></label>';
  }else s+='<p class="eb-source">請揀手上徽章，或者撳上面一鍵重現影片。</p>';
  box.innerHTML=s+'</section>';
  const replay=document.getElementById("ebReplay");replay.onclick=()=>{
   selected=EB_CLIP.badges.slice();ebClip=true;ebKobuko=true;render();document.getElementById("ebReplay").focus();
  };
  const details=document.getElementById("ebFull");
  if(details)details.ontoggle=()=>{const content=document.getElementById("ebFullRows");if(details.open&&!content.children.length){
    const seed=ebClip&&ebKobuko?EB_CLIP:null;
    content.innerHTML=ebCached(selected,[],ebKobuko?["Kobuko"]:[],"traits",seed).map(x=>ebRow(x)).join("");
  }};
  if(selected.length){const sel=document.getElementById("ebSort"); sel.value=ebSort;sel.onchange=()=>{ebSort=sel.value;renderResults();};}
 }
 const cb=document.getElementById(showC?'ebK2':'ebK1');
 if(cb)cb.onchange=()=>{ebKobuko=cb.checked;ebRender();};
 if(focus&&document.getElementById(focus)&&box.contains(document.getElementById(focus)))document.getElementById(focus).focus();
}
function ebSortComp(a,b){
 if(ebSort!=="fit"){
  const col=ebSort==="win"?1:2;
  const val=s=>EB.stats[EB_MATCH[s.comp.name]]?.[col]??-1;
  if(val(a)!==val(b))return val(b)-val(a);
 }
 return b.total-a.total||a.comp.avg-b.comp.avg;
}
