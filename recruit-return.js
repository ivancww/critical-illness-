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
    root.document.querySelectorAll("a").forEach(link=>{
      if(!link.matches("[data-recruit-return]") && !/返回 AVA/.test(link.textContent))return;
      link.dataset.recruitReturn="true";
      if(link.href!==destination)link.href=destination;
      const text=/完成並/.test(link.textContent)?"完成並返回 Recruit":"返回 Recruit";
      const label=link.querySelector("span");
      if(label){if(label.textContent!==text)label.textContent=text;}
      else if(link.textContent!==text)link.textContent=text;
      if(link.getAttribute("aria-label")!==text)link.setAttribute("aria-label",text);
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
          // Reuse the source tab even if its presentation page changed while open.
          try{const context=JSON.parse(root.sessionStorage.getItem("ava:recruit:return-context:v1")||"null");if(context?.page==="ava-method" && typeof context.candidateId==="string" && context.candidateId.length<=160)opener.sessionStorage.setItem("ava:recruit:return-context:v1",JSON.stringify({candidateId:context.candidateId,page:"ava-method"}))}catch{}
          opener.location.assign(destination);opener.focus();root.setTimeout(()=>root.location.assign(destination),150);root.close();return;
        }
      }
    }catch{}
    root.location.assign(destination);
  },true);
  if(root.document.readyState==="loading")root.document.addEventListener("DOMContentLoaded",update,{once:true});else update();
  new MutationObserver(update).observe(root.document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["href"]});
})(globalThis);
