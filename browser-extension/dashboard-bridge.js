(() => {
 if(window.__aiapplyBridgeInstalled)return;window.__aiapplyBridgeInstalled=true;
 const allowed=new Set(["AIAPPLY_HEALTH","AIAPPLY_OPEN_APPLICATION","AIAPPLY_INSPECT","AIAPPLY_FILL_APPROVED","AIAPPLY_STOP"]);
 window.addEventListener("message",event=>{
  if(event.source!==window||event.origin!==location.origin||event.data?.source!=="aiapply-dashboard-page"||!allowed.has(event.data.type))return;
  chrome.runtime.sendMessage({source:"aiapply-dashboard",type:event.data.type,payload:event.data.payload||{}},response=>{
   window.postMessage({source:"aiapply-extension-page",requestId:event.data.requestId,response:response||{ok:false,error:"Extension unavailable"}},location.origin);
  });
 });
 chrome.runtime.onMessage.addListener(message=>{
  if(message?.source==="aiapply-extension")window.postMessage({source:"aiapply-extension-event",type:message.type,payload:message.payload||{}},location.origin);
 });
})();