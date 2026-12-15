"use strict";
(function(){
  const valid = (arr, exists) => Array.isArray(arr)
    ? [...new Set(arr.filter(n => typeof n === "string" && exists(n)))].slice(0,6) : [];
  let tab = "emblem";
  if(location.hash.startsWith("#setup=") && location.hash.length < 3000){
    try {
      const state = JSON.parse(decodeURIComponent(location.hash.slice(7)));
      selected = valid(state.e, n => Object.hasOwn(byEn,n));
      collabSel = valid(state.c, n => Object.hasOwn(COLLAB_COST,n));
      const group = collabSel.length && COLLAB_GROUPS.find(([id, roster]) =>
        id === state.g && collabSel.every(n => roster.includes(n)));
      collabChosen = group ? group[0] : null;
      ebKobuko = state.k === true;
      ebClip = state.r === true && ebKobuko && selected.length === 3 && EB_CLIP.badges.every(t=>selected.includes(t));
      ebSort = ["top4","win"].includes(state.s) ? state.s : "fit";
      tab = state.t === "collab" ? "collab" : "emblem";
    } catch {}
  }
  showTab(tab);
  render();
  renderCollab();
  const status = document.getElementById("shareStatus");
  const fallback = document.getElementById("shareFallback");
  document.getElementById("shareSetup").addEventListener("click",async ()=>{
    const t = tabBtnCollab.getAttribute("aria-selected")==="true" ? "collab" : "emblem";
    const url = new URL(location.href);
    url.hash = "setup=" + encodeURIComponent(JSON.stringify({e:selected,c:collabSel,g:collabChosen,k:ebKobuko,r:ebClip,s:ebSort,t}));
    try {
      await navigator.clipboard.writeText(url.href);
      fallback.hidden = true;
      status.textContent = "已複製。朋友開連結會見到同一組配搭。";
    } catch {
      fallback.value = url.href;
      fallback.hidden = false;
      fallback.focus();
      fallback.select();
      status.textContent = "未能自動複製，可長按下方連結複製。";
    }
  });
})();
