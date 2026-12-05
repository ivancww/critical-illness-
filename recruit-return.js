/* Recruit navigation context never grants an App permission. */
(function(root){
  "use strict";
  const ORIGIN="https://ivancww.github.io";
  const PATHS=["/medical/","/critical-illness-/","/5pay-saving-plan/","/everbliss/"];
  function resolve(href){
    try{
      const url=new URL(href);
      if(url.origin!==ORIGIN || !PATHS.includes(url.pathname.replace(/index\.html$/,"")))return null;
      if(url.searchParams.get("avaEntry")!=="frontend" || url.searchParams.get("avaFrom")!=="recruit" || url.searchParams.get("avaRecruitPage")!=="ava-method")return null;
      return ORIGIN+"/recruit/?avaEntry=frontend&avaResume=1&avaPage=ava-method";
    }catch{return null}
  }
  root.RecruitReturn=Object.freeze({resolve});
  if(!root.document)return;
  const destination=resolve(root.location.href);
  if(!destination)return;
  function update(){
    root.document.querySelectorAll("header a").forEach(link=>{
      if(!link.matches("[data-recruit-return]") && !/返回 AVA/.test(link.textContent))return;
      link.dataset.recruitReturn="true";
      if(link.href!==destination)link.href=destination;
      const label=link.querySelector("span");
      if(label){if(label.textContent!=="返回 Recruit")label.textContent="返回 Recruit";}
      else if(link.textContent!=="返回 Recruit")link.textContent="返回 Recruit";
      if(link.getAttribute("aria-label")!=="返回 Recruit")link.setAttribute("aria-label","返回 Recruit");
    });
  }
  root.document.addEventListener("click",event=>{
    const link=event.target.closest?.("[data-recruit-return]");
    if(!link)return;
    event.preventDefault();event.stopImmediatePropagation();
    try{
      const opener=root.opener;
      if(opener && !opener.closed){
        const source=new URL(opener.location.href);
        if(source.origin===ORIGIN && source.pathname==="/recruit/" && source.searchParams.get("avaEntry")!=="user" && source.searchParams.get("avaEntry")!=="admin"){
          opener.focus();root.setTimeout(()=>root.location.assign(destination),150);root.close();return;
        }
      }
    }catch{}
    root.location.assign(destination);
  },true);
  if(root.document.readyState==="loading")root.document.addEventListener("DOMContentLoaded",update,{once:true});else update();
  new MutationObserver(update).observe(root.document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["href"]});
})(globalThis);
