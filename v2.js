"use strict";
/* Conservative what-if board planner. Original V1 match scores, data and Collab are unchanged. */
const V2_COST={"Ahri":4,"Akali":5,"Alistar":4,"Alune":4,"Amumu":3,"Annie":2,"Aphelios":5,"Ashe":2,"Aurora":4,"Bard":3,"Baron Nashor":7,"Braum":3,"Briar":3,"Camille":2,"Draven":3,"Dr. Mundo":5,"Ekko":3,"Elise":1,"Evelynn":3,"Ezreal":2,"Galio":3,"Garen":4,"Gnar":1,"Gragas":2,"Graves":4,"Gwen":5,"Illaoi":2,"Janna":5,"Jax":2,"Jhin":4,"Jinx":4,"Kai'Sa":3,"Karthus":2,"Katarina":1,"Kayle":4,"Kayn":1,"Kennen":1,"Kobuko":1,"K'Sante":3,"Lee Sin":5,"Leona":4,"Lillia":1,"Locke":4,"Lucian":2,"Lulu":2,"Lux":2,"Malzahar":3,"Mel":4,"Miss Fortune":5,"Mordekaiser":5,"Nasus":2,"Neeko":1,"Nidalee":5,"Nunu & Willump":5,"Olaf":1,"Pyke":5,"Qiyana":2,"Rakan":7,"Rell":5,"Renata Glasc":2,"Renekton":2,"Samira":2,"Senna":3,"Seraphine":2,"Sett":1,"Shyvana":4,"Smeech":7,"Sona":7,"Swain":3,"Syndra":3,"Taliyah":5,"Taric":1,"Teemo":5,"Thresh":4,"Tibbers":3,"Tristana":2,"Twisted Fate":5,"Varus":1,"Vayne":4,"Vi":5,"Viego":3,"Vladimir":5,"Wukong":4,"Xayah":4,"Yasuo":4,"Yone":4,"Yorick":4,"Yunara":1,"Yuumi":4,"Zac":4,"Zeri":5,"Ziggs":1,"Zoe":1,"Nunu":5};
const V2_TRAIT_LABEL={Rock:"搖滾樂",Hyperpop:"超流行"};
// Explicit suggestions already present on original recommendation cards.
const V2_EXPLICIT={
  "古典樂 Jhin":{Slayer:["Jhin","Vladimir"]},
  "Hyperpop Ziggs":{Choreographer:["Kobuko"]},
  "重裝戰士 Vayne":{Renegade:["Vayne"]},
  "編舞者 Ahri":{Choreographer:["Alune","Leona"]},
  "海灘流行樂 Graves":{"Beach Pop":["Taliyah","Yuumi"]}
};
function v2Trait(en){return V2_TRAIT_LABEL[en] || (byEn[en]||{}).zh || en;}
function v2Traits(n){return UNIT_TRAITS[n] || [];}
function v2Unique(xs){return [...new Set(xs)];}
function v2Counts(board,holds){
  const out={};
  for(const n of board) for(const t of v2Traits(n)) out[t]=(out[t]||0)+1;
  for(const en of Object.keys(holds)) if(holds[en] && board.includes(holds[en])){
    const t=v2Trait(en); out[t]=(out[t]||0)+1;
  }
  return out;
}
function v2Core(c){
  const g=GEAR[c.name], r=g.rows;
  const main=r.find(x=>x[1]==="主C")[0];
  const tank=r.find(x=>x[1]==="主坦")[0];
  const roll=Number(c.play.match(/\d+/)[0]), reroll=c.play.includes("重抽");
  const names=xs=>xs.map(zh).join("、");
  const first=zh(main)+" 2 星、"+zh(tank)+" 2 星";
  const stop=reroll ? first+"先穩場，再追 "+names(g.s3)+" 3 星。" : first+"先穩場，唔使追 3 星。";
  return {g,main,tank,roll,reroll,stop};
}
function v2Availability(n,lvl,core){
  const cost=V2_COST[n] || 99;
  const budget=lvl<4?2:lvl<6?3:lvl<8?4:5;
  const unlock=UNLOCK_INFO[n];
  if(cost>budget || (unlock && lvl<unlock.avail && !(n==="Vladimir" && lvl===8))) return false;
  // Don't assume special 7-cost unlocks in the emblem tab.
  if(cost>5) return false;
  // Regular, cheap unlock units can appear before the rolldown but are flagged in the result.
  if(HARD_UNLOCK_ALL[n] && cost>=4 && lvl<core.roll) return false;
  return true;
}
function v2Plan(scored){
  const c=scored.comp,k=v2Core(c);
  const early=EARLY_UNITS[c.name]||[];
  const order=v2Unique([...c.units,...k.g.rows.map(r=>r[0]),...k.g.s3,...k.g.s2,...early,...k.g.s0]).filter(n=>V2_COST[n]);
  const emblemPlan=scored.matched.map(m=>m.en).slice(0,6);
  const state=[];
  for(let lvl=3;lvl<=9;lvl++){
    const prev=state.at(-1), old=prev?prev.board:[];
    const before=lvl<k.roll;
    const late=lvl>=Math.max(k.roll,8);
    const board=[], flex=[];
    const eligible=order.filter(n=>v2Availability(n,lvl,k));
    function merit(n){
      const counts=v2Counts(board,{}), cost=V2_COST[n];
      const native=v2Traits(n).filter(t=>t!=="合作");
      const s=n===k.main?(before?(cost<=3?32:9):85):n===k.tank?(before?(cost<=3?17:7):52):0;
      const base=(c.units.includes(n)?(before?8:34):0)+(early.includes(n)?(before?28:2):0)
        +(old.includes(n)?(before?9:12):0)+(k.g.s3.includes(n)?(before?9:19):0);
      const traits=native.reduce((o,t)=>o+((counts[t]||0)+1===traitMin(t)?13:((counts[t]||0)?3:2)),0);
      return s+base+traits+cost-(before&&HARD_UNLOCK_ALL[n]?11:0);
    }
    for(let i=0;i<lvl;i++){
      const ranked=eligible.filter(n=>!board.includes(n)).sort((a,b)=>merit(b)-merit(a)||order.indexOf(a)-order.indexOf(b));
      if(!ranked.length) break;
      if (late && !c.units.includes(ranked[0]) && !k.g.rows.some(r=>r[0]===ranked[0])) flex.push(ranked[0]);
      board.push(ranked[0]);
    }
    const holds={};
    for(const en of emblemPlan){
      const t=v2Trait(en), cur=v2Counts(board,holds)[t]||0;
      // Don't equip to a native holder, unknown/variant-only traits, or a unit already assigned an emblem.
      const explicit=(V2_EXPLICIT[c.name]||{})[en]||[];
      const can=board.filter(n=>v2Traits(n).length&&!v2Traits(n).includes(t)&&!Object.values(holds).includes(n));
      function rank(n){
        const r=k.g.rows.find(row=>row[0]===n);
        const oldHolder=prev&&prev.holds[en]===n;
        const full=r&&r[2].length>=3;
        const fits=c.units.includes(n);
        return (explicit.includes(n)?120-explicit.indexOf(n)*10:0)+(oldHolder?28:0)
          +(late&&fits?26:0)+(before&&!fits?45:0)
          +(n===k.tank||n===k.main?(full?-28:8):0)+(full?-9:0)
          +(HARD_UNLOCK_ALL[n]&&before?-18:0)
          +v2Traits(n).filter(v=>v!=="合作"&&v in v2Counts(board,{})).length;
      }
      // Don't lock an emblem onto a filler before it turns on a trait, unless the original plan specifies that holder.
      const candidate=can.sort((a,b)=>rank(b)-rank(a)||board.indexOf(a)-board.indexOf(b))[0];
      if(candidate&&(cur+1>=traitMin(t)||explicit.includes(candidate))) holds[en]=candidate;
      else holds[en]=null;
    }
    const counts=v2Counts(board,holds), active=Object.keys(counts).filter(t=>t!=="合作"&&counts[t]>=traitMin(t));
    state.push({lvl,board,flex,holds,counts,active,add:board.filter(n=>!old.includes(n)),remove:old.filter(n=>!board.includes(n))});
  }
  return {k,state,emblemPlan};
}
function v2Render(scored){
  const c=scored.comp,{k,state,emblemPlan}=v2Plan(scored);
  const start=EARLY[c.name]||{};
  const mainBadge='<span class="v2-pill main">主 C '+esc(zh(k.main))+'</span>';
  const tankBadge='<span class="v2-pill tank">主坦 '+esc(zh(k.tank))+'</span>';
  const rollBadge='<span class="v2-pill roll">主抽 '+k.roll+' 等</span>';
  const names=xs=>xs.map(x=>esc(zh(x))).join("、");
  let html='<section class="v2-plan" aria-label="主力同抽牌計劃"><div class="v2-top">'+mainBadge+tankBadge+rollBadge+'</div>';
  html+='<p><b>抽到點停：</b>'+esc(k.stop)+'</p>';
  if(start.warn) html+='<p class="v2-warn">'+esc(zhText(start.warn))+'</p>';
  if(k.roll===9) html+='<p class="v2-note">低血就 8 等輕抽升星保血，唔好硬上 9。</p>';
  html+='<details><summary>逐級上牌・徽章俾邊個（3–9 等）</summary><p class="v2-note">參考棋盤，唔係固定順序。按手上升星、血量同經濟換棋；未解鎖棋可用已升星棋頂位。羈絆按棋盤同推薦徽章估算，K/DA 暫按 1 星計，唔計今場獨有或合作羈絆；實際以遊戲為準。</p><div class="v2-track">';
  state.forEach(function(s,i){
    const prev=state[i-1];
    const newly=s.active.filter(t=>!prev||!prev.active.includes(t));
    const lost=prev?prev.active.filter(t=>!s.active.includes(t)):[];
    const increased=prev?s.active.filter(t=>prev.active.includes(t)&&s.counts[t]>prev.counts[t]):[];
    const action=s.lvl===k.roll?(k.reroll?"主抽・留級慢抽":"主抽・升星穩場"):s.lvl<k.roll?"過渡・儲錢":"成型後・再補位";
    html+='<article class="v2-row'+(s.lvl===k.roll?' key':'')+'"><h4>'+s.lvl+' 等｜'+action+'</h4>';
    html+='<div class="units">'+s.board.map(n=>unitChip(n,0,false)).join("")+'</div>';
    const change=(s.add.length?'上 '+names(s.add):'維持原陣')+(s.remove.length?'；換走 '+names(s.remove):'')+(s.board.length<s.lvl?'；'+(s.lvl-s.board.length)+' 格先用已升星棋頂位':'');
    html+='<span class="v2-line v2-transition">'+change+'</span>';
    if(emblemPlan.length){
      const e=emblemPlan.map(en=>{
        const holder=s.holds[en], prior=prev&&prev.holds[en];
        const label=esc(byEn[en].zh);
        if(!holder) return label+(prior?'：未有接手人選，唔好急住拆':'：先留住');
        const fit=c.units.includes(holder)&&s.lvl>=k.roll;
        return label+' → '+esc(zh(holder))+(fit?'（成型）':'（過渡）')+(prior&&prior!==holder?'，由 '+esc(zh(prior))+' 轉手':'');
      });
      html+='<span class="v2-line"><b>徽章：</b>'+e.join('；')+'</span>';
      if(prev && emblemPlan.some(en=>prev.holds[en]&&s.holds[en]!==prev.holds[en])) html+='<span class="v2-line v2-note">轉手前先睇有冇空裝備格同拆卸器；要賣棋拎番徽章，就先確保唔會斷關鍵羈絆。</span>';
    }else html+='<span class="v2-line"><b>徽章：</b>冇優先配搭，唔使硬塞。</span>';
    const fmt=ts=>ts.map(t=>esc(t)+' '+s.counts[t]).join('、');
    const changeTraits=(newly.length?'新開 '+fmt(newly):'')+(increased.length?(newly.length?'；':'')+'人數增加 '+fmt(increased):'')+(lost.length?'；留意會斷 '+lost.map(esc).join('、'):'');
    html+='<span class="v2-line"><b>羈絆：</b>'+(s.active.length?fmt(s.active):'暫未計到啟動')+(changeTraits?'（'+changeTraits.replace(/^；/,'')+'）':'')+'</span>';
    const locked=s.add.filter(n=>HARD_UNLOCK_ALL[n]||UNLOCK_INFO[n]);
    if(locked.length) html+='<span class="v2-line v2-note">解鎖後先上：'+locked.map(n=>esc(zh(n))+(UNLOCK_INFO[n]?'（'+esc(UNLOCK_INFO[n].cond)+'）':'')).join('、')+'。</span>';
    if(s.flex.length) html+='<span class="v2-line v2-note">可換補位：'+names(s.flex)+'。</span>';
    if(s.lvl===9 && c.units.includes("Smeech")) html+='<span class="v2-line v2-note">斯米奇係解鎖後可選嘅 9 等換入棋，未解唔好預佢在場。</span>';
    html+='</article>';
  });
  return html+'</div></details></section>';
}
