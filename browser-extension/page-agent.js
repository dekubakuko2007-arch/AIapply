(() => {
 if(window.__aiapplyPageAgentInstalled)return;window.__aiapplyPageAgentInstalled=true;
 const visible=el=>{const r=el.getBoundingClientRect(),s=getComputedStyle(el);return r.width>0&&r.height>0&&s.visibility!=="hidden"&&s.display!=="none";};
 const labelFor=el=>{const id=el.id;const explicit=id?document.querySelector('label[for="'+CSS.escape(id)+'"]'):null;const labelled=(el.getAttribute("aria-labelledby")||"").split(/\s+/).map(key=>document.getElementById(key)?.innerText||"").join(" ");return [el.labels?Array.from(el.labels).map(item=>item.innerText).join(" "):"",explicit?.innerText||"",el.closest("label")?.innerText||"",el.getAttribute("aria-label")||"",labelled,el.getAttribute("placeholder")||"",el.name||""].filter(Boolean).join(" ").replace(/\s+/g," ").trim().slice(0,160);};
 const sensitive=label=>/gender|race|ethnicity|disabilit|veteran|sponsor|visa|work authori|citizenship|date of birth|birth date|criminal|consent|salary|compensation|why|describe|years|age|pronoun|referral|password|security code|ssn|national id/i.test(label);
 function inspect(){return {url:location.href,title:document.title,fields:Array.from(document.querySelectorAll("input,textarea,select")).filter(visible).slice(0,100).map((el,index)=>({index,id:el.id||"",tag:el.tagName.toLowerCase(),type:el.tagName.toLowerCase()==="textarea"?"textarea":(el.type||"").toLowerCase(),name:el.name||"",label:labelFor(el),required:!!el.required,value:"",options:el.tagName==="SELECT"?Array.from(el.options).slice(0,40).map(o=>({value:o.value,text:o.text.slice(0,100)})):[]})),buttons:Array.from(document.querySelectorAll("button,[role=button],input[type=submit]")).filter(visible).slice(0,40).map((el,index)=>({index,text:(el.innerText||el.value||el.getAttribute("aria-label")||"").trim().slice(0,120),disabled:!!el.disabled}))};}
 chrome.runtime.onMessage.addListener(message=>{
  if(message?.source!=="aiapply-extension")return;
  if(message.type==="AIAPPLY_INSPECT_PAGE")chrome.runtime.sendMessage({source:"aiapply-page",type:"AIAPPLY_PAGE_SNAPSHOT",payload:inspect()});
  if(message.type==="AIAPPLY_FILL_APPROVED"){
   const entries=Array.isArray(message.payload?.fields)?message.payload.fields:[];
   const results=entries.map(item=>{
    const visibleFields=Array.from(document.querySelectorAll("input,textarea,select")).filter(visible);
    const byId=item.id?document.getElementById(String(item.id)):null;
    const byName=item.name?visibleFields.filter(candidate=>candidate.name===String(item.name)&&candidate.tagName.toLowerCase()===String(item.tag||candidate.tagName.toLowerCase())):[];
    const el=byId&&visible(byId)?byId:byName.length===1?byName[0]:visibleFields[Number(item.index)];
    if(!el||!visible(el)||sensitive(labelFor(el))||String(item.label||"")!==labelFor(el)||String(item.tag||el.tagName.toLowerCase())!==el.tagName.toLowerCase()||["password","file","checkbox","radio","hidden","number","date"].includes((el.type||"").toLowerCase())||!["INPUT","TEXTAREA","SELECT"].includes(el.tagName))return {index:item.index,ok:false,reason:"Unsupported, changed, sensitive or hidden field"};
    if(el.tagName==="SELECT"&&!Array.from(el.options).some(option=>option.text===String(item.value??"")))return {index:item.index,ok:false,reason:"Value is not an exact visible option"};
    const descriptor=Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el),"value");
    if(!descriptor?.set)return {index:item.index,ok:false,reason:"Field cannot be safely updated"};
    const approvedValue=el.tagName==="SELECT"?Array.from(el.options).find(option=>option.text===String(item.value??""))?.value:String(item.value??"");
    if(approvedValue===undefined)return {index:item.index,ok:false,reason:"Exact select option is no longer available"};
    descriptor.set.call(el,approvedValue);el.dispatchEvent(new Event("input",{bubbles:true}));el.dispatchEvent(new Event("change",{bubbles:true}));return {index:item.index,ok:true};
   });
   chrome.runtime.sendMessage({source:"aiapply-page",type:"AIAPPLY_FILL_RESULT",payload:{results}});
  }
 });
})();