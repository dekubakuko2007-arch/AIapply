const DASHBOARD_ORIGINS=new Set(["https://aiapply-nine.vercel.app","https://aiapply-git-feature-experience-engine-v2-ss-9874.vercel.app","https://aiapply-ss-9874.vercel.app","http://localhost:3000"]);
let dashboardTabId=null;
let employerTabId=null;
const restoredState=chrome.storage.session.get(["dashboardTabId","employerTabId"]).then(state=>{
 dashboardTabId=Number.isInteger(state.dashboardTabId)?state.dashboardTabId:null;
 employerTabId=Number.isInteger(state.employerTabId)?state.employerTabId:null;
});
function sendToDashboard(tabId,type,payload={}){chrome.tabs.sendMessage(tabId,{source:"aiapply-extension",type,payload}).catch(()=>{});}
function isSupportedApplicationUrl(value){
 try{
  const url=new URL(value),host=url.hostname.toLowerCase();
  return url.protocol==="https:"&&(host==="boards.greenhouse.io"||host==="job-boards.greenhouse.io"||host==="jobs.lever.co"||host==="jobs.eu.lever.co"||host==="jobs.ashbyhq.com"||host==="apply.workable.com"||host==="jobs.smartrecruiters.com"||host==="careers.smartrecruiters.com"||host.endsWith(".recruitee.com")||host.endsWith(".myworkdayjobs.com"));
 }catch{return false;}
}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
 if(message?.source!=="aiapply-dashboard"&&message?.source!=="aiapply-page")return;
 if(message.source==="aiapply-dashboard"){
  const tabId=sender.tab?.id;
  if(!tabId||!DASHBOARD_ORIGINS.has(new URL(sender.url||"").origin)){reply({ok:false,error:"Untrusted dashboard origin"});return;}
  (async()=>{
   try{
    await restoredState;
    dashboardTabId=tabId;
    await chrome.storage.session.set({dashboardTabId});
    if(message.type==="AIAPPLY_HEALTH"){reply({ok:true,extension:true,version:chrome.runtime.getManifest().version});return;}
    if(message.type==="AIAPPLY_OPEN_APPLICATION"){
     const url=new URL(message.payload?.url||"");
     if(!isSupportedApplicationUrl(url.href))throw Error("This URL is not one of the supported HTTPS employer application portals.");
     let employerTab=employerTabId!==null?await chrome.tabs.get(employerTabId).catch(()=>null):null;
     if(!employerTab||employerTab.id===tabId)employerTab=await chrome.tabs.create({url:url.href,active:true});
     else await chrome.tabs.update(employerTab.id,{url:url.href,active:true});
     employerTabId=employerTab.id;
     await chrome.storage.session.set({employerTabId});
     reply({ok:true,reusedApplicationTab:true,dashboardPreserved:true});return;
    }
    if(message.type==="AIAPPLY_INSPECT") {const employerTab=employerTabId!==null?await chrome.tabs.get(employerTabId).catch(()=>null):null;if(!employerTab?.id)throw Error("Open an employer application in AIapply first.");chrome.tabs.sendMessage(employerTab.id,{source:"aiapply-extension",type:"AIAPPLY_INSPECT_PAGE"});reply({ok:true});return;}
    if(message.type==="AIAPPLY_FILL_APPROVED"){
     const employerTab=employerTabId!==null?await chrome.tabs.get(employerTabId).catch(()=>null):null;
     if(!employerTab?.id)throw Error("Open an employer application in AIapply first.");
     chrome.tabs.sendMessage(employerTab.id,{source:"aiapply-extension",type:"AIAPPLY_FILL_APPROVED",payload:message.payload});
     reply({ok:true});return;
    }
    if(message.type==="AIAPPLY_STOP"){sendToDashboard(tabId,"AIAPPLY_STOPPED");reply({ok:true});return;}
    reply({ok:false,error:"Unsupported command"});
   }catch(error){reply({ok:false,error:error.message||"Extension command failed"});}
  })();
  return true;
 }
 if(message.source==="aiapply-page"){
  void restoredState.then(()=>{if(dashboardTabId!==null)sendToDashboard(dashboardTabId,message.type,message.payload);});
 }
});
chrome.tabs.onRemoved.addListener(tabId=>{
 if(tabId===dashboardTabId){dashboardTabId=null;void chrome.storage.session.set({dashboardTabId:null});}
 if(tabId===employerTabId){employerTabId=null;void chrome.storage.session.set({employerTabId:null});}
});