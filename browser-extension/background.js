const DASHBOARD_ORIGINS=new Set(["https://aiapply-git-feature-experience-engine-v2-ss-9874.vercel.app","http://localhost:3000"]);
const pending=new Map();
function sendToDashboard(tabId,type,payload={}){chrome.tabs.sendMessage(tabId,{source:"aiapply-extension",type,payload}).catch(()=>{});}
chrome.runtime.onMessage.addListener((message,sender,reply)=>{
 if(message?.source!=="aiapply-dashboard"&&message?.source!=="aiapply-page")return;
 if(message.source==="aiapply-dashboard"){
  const tabId=sender.tab?.id;
  if(!tabId||!DASHBOARD_ORIGINS.has(new URL(sender.url||"").origin)){reply({ok:false,error:"Untrusted dashboard origin"});return;}
  (async()=>{
   try{
    if(message.type==="AIAPPLY_HEALTH"){reply({ok:true,extension:true,version:chrome.runtime.getManifest().version});return;}
    if(message.type==="AIAPPLY_OPEN_APPLICATION"){
     const url=new URL(message.payload?.url||"");
     if(url.protocol!=="https:")throw Error("Only HTTPS application URLs are allowed.");
     await chrome.tabs.update(tabId,{url:url.href,active:true});
     reply({ok:true,openedInCurrentTab:true});return;
    }
    if(message.type==="AIAPPLY_INSPECT") {sendToDashboard(tabId,"AIAPPLY_INSPECT_PAGE");reply({ok:true});return;}
    if(message.type==="AIAPPLY_FILL_APPROVED"){
     const active=await chrome.tabs.query({active:true,lastFocusedWindow:true});
     if(!active[0]?.id)throw Error("No active employer tab.");
     chrome.tabs.sendMessage(active[0].id,{source:"aiapply-extension",type:"AIAPPLY_FILL_APPROVED",payload:message.payload});
     reply({ok:true});return;
    }
    if(message.type==="AIAPPLY_STOP"){sendToDashboard(tabId,"AIAPPLY_STOPPED");reply({ok:true});return;}
    reply({ok:false,error:"Unsupported command"});
   }catch(error){reply({ok:false,error:error.message||"Extension command failed"});}
  })();
  return true;
 }
 if(message.source==="aiapply-page"){
  const dashboard=Array.from(pending.values()).find(x=>x.dashboardTabId);
  if(dashboard)sendToDashboard(dashboard.dashboardTabId,message.type,message.payload);
 }
});
chrome.tabs.onRemoved.addListener(tabId=>pending.delete(tabId));