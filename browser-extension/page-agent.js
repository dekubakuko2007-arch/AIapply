(() => {
 if(window.__aiapplyPageAgentInstalled)return;window.__aiapplyPageAgentInstalled=true;
 const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=="hidden"&&s.display!=="none";};
 const labelFor=el=>{const id=el.id;let label=id?document.querySelector('label[for="'+CSS.escape(id)+'"]'):null;return (label?.innerText||el.getAttribute("aria-label")||el.getAttribute("placeholder")||el.name||"").trim().slice(0,160);};
 function inspect(){return {url:location.href,title:document.title,fields:Array.from(document.querySelectorAll("input,textarea,select")).filter(visible).slice(0,100).map((el,index)=>({index,tag:el.tagName.toLowerCase(),type:(el.type||"").toLowerCase(),name:el.name||"",label:labelFor(el),required:!!el.required,value:el.type==="password"?"":(el.value||"").slice(0,240),options:el.tagName==="SELECT"?Array.from(el.options).slice(0,40).map(o=>({value:o.value,text:o.text.slice(0,100)})):[]})),buttons:Array.from(document.querySelectorAll("button,[role=button],input[type=submit]")).filter(visible).slice(0,40).map((el,index)=>({index,text:(el.innerText||el.value||el.getAttribute("aria-label")||"").trim().slice(0,120),disabled:!!el.disabled}))};}
 chrome.runtime.onMessage.addListener(message=>{
  if(message?.source!=="aiapply-extension")return;
  if(message.type==="AIAPPLY_INSPECT_PAGE")chrome.runtime.sendMessage({source:"aiapply-page",type:"AIAPPLY_PAGE_SNAPSHOT",payload:inspect()});
  if(message.type==="AIAPPLY_FILL_APPROVED"){
   const entries=Array.isArray(message.payload?.fields)?message.payload.fields:[];
   const results=entries.map(item=>{
    const el=document.querySelectorAll("input,textarea,select")[Number(item.index)];
    if(!el||!visible(el)||["password","file","checkbox","radio"].includes((el.type||"").toLowerCase()))return {index:item.index,ok:false,reason:"Unsupported or hidden field"};
    const descriptor=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),"value");
    if(!descriptor?.set)return {index:item.index,ok:false,reason:"Field cannot be safely updated"};
    descriptor.set.call(el,String(item.value??""));el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));return {index:item.index,ok:true};
   });
   chrome.runtime.sendMessage({source:"aiapply-page",type:"AIAPPLY_FILL_RESULT",payload:{results}});
  }
 });
})();