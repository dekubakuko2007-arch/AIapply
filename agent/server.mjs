import http from "node:http";
import crypto from "node:crypto";
import path from "node:path";
import fs from "node:fs/promises";
import {fileURLToPath} from "node:url";
import {isIP} from "node:net";
import {lookup} from "node:dns/promises";
import {chromium} from "playwright";
import pdfParse from "pdf-parse";
import mammoth from "mammoth";
import {AGENT_ROLES,runPreflightAgents,runFieldEvidenceAgent,verifyEmployerConfirmation} from "./orchestrator.mjs";
const PORT=Number(process.env.PORT||8787),ALLOWED_ORIGINS=new Set((process.env.AIAPPLY_ORIGIN||"http://localhost:3000,https://aiapply-nine.vercel.app,https://aiapply-git-feature-experience-engine-v2-ss-9874.vercel.app,https://aiapply-ss-9874.vercel.app").split(",").map(value=>value.trim()).filter(Boolean));
if(process.env.AIAPPLY_PUBLIC_WORKER==="true"&&(!process.env.AIAPPLY_AGENT_TOKEN||process.env.AIAPPLY_AGENT_TOKEN.length<32)){throw new Error("Remote worker requires AIAPPLY_AGENT_TOKEN with at least 32 characters.");}
const TOKEN=process.env.AIAPPLY_AGENT_TOKEN||crypto.randomBytes(24).toString("hex");
const DATA_DIR=process.env.AIAPPLY_BROWSER_DIR||path.join(path.dirname(fileURLToPath(import.meta.url)),".aiapply-browser");
let context;
function send(res,status,body){const headers={"Content-Type":"application/json","Access-Control-Allow-Headers":"Content-Type, Authorization","Access-Control-Allow-Methods":"GET, POST, OPTIONS","Access-Control-Allow-Private-Network":"true","Vary":"Origin"};if(ALLOWED_ORIGINS.has(res.aiapplyOrigin))headers["Access-Control-Allow-Origin"]=res.aiapplyOrigin;res.writeHead(status,headers);res.end(JSON.stringify(body));}
function auth(req){return req.headers.authorization==="Bearer "+TOKEN;}
function body(req){return new Promise((resolve,reject)=>{let data="";req.on("data",chunk=>{data+=chunk;if(data.length>15000000)reject(Error("Request too large"));});req.on("end",()=>{try{resolve(JSON.parse(data||"{}"));}catch{reject(Error("Invalid JSON"));}});req.on("error",reject);});}
function isPrivateAddress(address){
 const family=isIP(address);
 if(family===4){
  const [a,b]=address.split(".").map(Number);
  return a===0||a===10||a===127||a>=224||(a===169&&b===254)||(a===172&&b>=16&&b<=31)||(a===192&&b===168)||(a===100&&b>=64&&b<=127)||(a===198&&(b===18||b===19));
 }
 if(family===6){
  const value=address.toLowerCase();
  if(value==="::"||value==="::1"||value.startsWith("fc")||value.startsWith("fd")||value.startsWith("fe80")||value.startsWith("ff"))return true;
  if(value.startsWith("::ffff:")){const mapped=value.slice(7);if(isIP(mapped)===4)return isPrivateAddress(mapped);}
 }
 return false;
}
async function target(value){
 const url=new URL(String(value||"")),host=url.hostname.toLowerCase().replace(/^\[|\]$/g,"");
 const trustedAdzuna=host==="adzuna.com"||host.endsWith(".adzuna.com")||host==="adzuna.co.uk"||host.endsWith(".adzuna.co.uk")||host==="adzuna.in"||host.endsWith(".adzuna.in");
 if(url.protocol!=="https:"&&!(url.protocol==="http:"&&trustedAdzuna))throw Error("Only HTTPS application pages can be opened, except for Adzuna tracking links.");
 if(host==="localhost"||host.endsWith(".localhost")||host.endsWith(".local")||host.endsWith(".internal")||isPrivateAddress(host))throw Error("Private and local network destinations are blocked.");
 if(!isIP(host)){
  const addresses=await lookup(host,{all:true,verbatim:true}).catch(()=>[]);
  if(addresses.some(item=>isPrivateAddress(item.address)))throw Error("This destination resolves to a private or local network address and is blocked.");
 }
 return url.toString();
}
async function getBrowser(){if(!context)context=await chromium.launchPersistentContext(DATA_DIR,{headless:process.env.BROWSER_HEADLESS==="true"||(process.env.AIAPPLY_PUBLIC_WORKER==="true"&&process.env.BROWSER_HEADLESS!=="false"),viewport:{width:1440,height:950}});return context;}
async function currentPage(){const ctx=await getBrowser(),pages=ctx.pages();if(!pages.length)throw Error("No application page is open. Open a job first.");return pages[pages.length-1];}
function classify(label,type){const value=label.toLowerCase();if(/gender|race|ethnicity|disabilit|veteran|sponsor|visa|work authori|citizenship|date of birth|birth date|criminal|consent|salary|compensation|why|describe|years|age|pronoun|referral|password|security code|ssn|national id/.test(value)||["file","password","checkbox","radio"].includes(type))return{sensitive:true,key:"review"};if(/first.?name|given.?name/.test(value))return{sensitive:false,key:"firstName"};if(/last.?name|family.?name|surname/.test(value))return{sensitive:false,key:"lastName"};if(/full.?name|candidate.?name|^name$/.test(value))return{sensitive:false,key:"fullName"};if(/e.?mail/.test(value))return{sensitive:false,key:"email"};if(/phone|mobile|telephone/.test(value))return{sensitive:false,key:"phone"};if(/city|state|location/.test(value))return{sensitive:false,key:"location"};if(/linkedin/.test(value))return{sensitive:false,key:"linkedin"};if(/github/.test(value))return{sensitive:false,key:"github"};if(/portfolio|personal.?site/.test(value))return{sensitive:false,key:"portfolio"};if(/professional summary|profile headline|headline/.test(value))return{sensitive:false,key:"headline"};if(/technical skills|skills|programming languages|technologies/.test(value))return{sensitive:false,key:"skills"};if(/education|degree|university|college|institution|school/.test(value))return{sensitive:false,key:"education"};if(/work history|employment history|experience summary|work experience/.test(value))return{sensitive:false,key:"experience"};return{sensitive:false,key:"unknown"};}
function extractResumeProfile(text){
 const lines=String(text||"").split(/\r?\n/).map(line=>line.replace(/[ \t]+/g," ").trim()).filter(Boolean);
 const sectionHeading=/^(?:professional\s+summary|summary|objective|skills(?:\s*&\s*technologies)?|technical\s+skills|programming\s+languages|core\s+competencies|core\s+skills|competencies|technologies|technical\s+expertise|technical\s+stack|tools|experience|work\s+history|work\s+experience|professional\s+experience|employment\s+history|internships|education|academic\s+background|qualifications|projects|certifications|achievements|languages|interests|references|contact|personal\s+details)(?:\s*[:\-]\s*.*)?$/i;
 const section=(pattern)=>{
  const index=lines.findIndex(line=>pattern.test(line));
  if(index<0)return "";
  const headingMatch=lines[index].match(pattern),parts=[];
  if(headingMatch&&headingMatch[1])parts.push(headingMatch[1].trim());
  for(let i=index+1;i<lines.length;i++){
   if(sectionHeading.test(lines[i]))break;
   if(lines[i])parts.push(lines[i]);
   if(parts.join("\n").length>2400)break;
  }
  return parts.join("\n").slice(0,2400).trim();
 };
 const headerLines=lines.slice(0,12).flatMap(line=>line.split(/\s+[|•·]\s+/).map(part=>part.trim())).filter(Boolean);
 const header=headerLines.join(" | ");
 const email=(text.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i)||[])[0]||"";
 const labelledPhone=header.match(/(?:phone|mobile|tel(?:ephone)?)[^\d+]{0,12}(\+?\d[\d\s().-]{7,}\d)/i);
 const indianPhone=header.match(/(?:\+91[\s.-]?)?[6-9]\d{9}\b/);
 const phone=(labelledPhone?.[1]||indianPhone?.[0]||"").replace(/\s+/g," ").trim();
 const excludedName=/resume|curriculum|engineer|developer|student|intern|analyst|scientist|designer|manager|profile|summary|contact|email|phone|linkedin|github|portfolio|data|science|machine|learning|software|computer|technology|programming|full.?stack|cloud|security|network|system|technical|frontend|backend/i;
 const fullName=headerLines.find(line=>{
  const words=line.split(/\s+/);
  return words.length>=2&&words.length<=4&&/^[A-Za-z][A-Za-z.'-]*(?:\s+[A-Za-z][A-Za-z.'-]*){1,3}$/.test(line)&&!excludedName.test(line);
 })||"";
 const nameIndex=fullName?headerLines.indexOf(fullName):-1;
 const headline=nameIndex>=0?headerLines.slice(nameIndex+1,nameIndex+5).find(line=>line.length>=5&&line.length<=110&&/(engineer|developer|analyst|scientist|student|intern|designer|manager|specialist|researcher|consultant)/i.test(line)&&!/@|https?:\/\//i.test(line))||"":"";
 const locationMatch=header.match(/(?:location|based\s+in|address)[^A-Za-z]{0,10}([A-Za-z][A-Za-z .'-]{2,50}(?:,\s*[A-Za-z][A-Za-z .'-]{2,40}){0,2})/i);
 const locationLine=headerLines.find(line=>/^[A-Za-z][A-Za-z .'-]+,\s*[A-Za-z][A-Za-z .'-]+(?:,\s*[A-Za-z][A-Za-z .'-]+)?$/.test(line)&&!excludedName.test(line));
 const location=locationMatch?.[1]?.trim()||locationLine||"";
 const links=[...new Set((text.match(/https?:\/\/[^\s<>()]+/g)||[]).filter(url=>/linkedin\.com|github\.com|portfolio|personal/i.test(url)))].slice(0,5).join("\n");
 const skills=section(/^(?:technical\s+skills|skills(?:\s*&\s*technologies)?|programming\s+languages|core\s+competencies|core\s+skills|competencies|technologies|technical\s+expertise|technical\s+stack|tools)\s*:?\s*(.*)$/i);
 const experience=section(/^(?:professional\s+experience|work\s+experience|work\s+history|experience|employment\s+history|internships|projects)\s*:?\s*(.*)$/i);
 const education=section(/^(?:education|academic\s+background|qualifications)\s*:?\s*(.*)$/i);
 const result={fullName,email,phone,location,headline,skills,experience,education,links};
 return Object.fromEntries(Object.entries(result).filter(([,value])=>typeof value==="string"&&value.trim()));
}
async function inspect(page){return page.evaluate(()=>{const visible=element=>{const style=getComputedStyle(element),rect=element.getBoundingClientRect();return style.visibility!=="hidden"&&style.display!=="none"&&rect.width>0&&rect.height>0;};return Array.from(document.querySelectorAll("input,textarea,select,[role=checkbox],[role=radio],[role=combobox],[role=textbox],[contenteditable=true]")).filter(visible).slice(0,100).map((element,index)=>{const el=element,labels=el.labels?Array.from(el.labels).map(label=>label.innerText).join(" "):"",aria=el.getAttribute("aria-label")||"",labelled=el.getAttribute("aria-labelledby"),ariaLabelled=labelled?labelled.split(/\s+/).map(id=>document.getElementById(id)?.textContent||"").join(" "):"",label=[labels,aria,ariaLabelled,el.getAttribute("placeholder"),el.getAttribute("name"),el.id].filter(Boolean).join(" ").replace(/\s+/g," ").trim();const priorId=el.getAttribute("data-aiapply-field"),priorLabel=el.getAttribute("data-aiapply-field-label");if(!priorId||priorLabel!==label)el.setAttribute("data-aiapply-field","aiapply-"+index+"-"+Math.random().toString(36).slice(2,8));el.setAttribute("data-aiapply-field-label",label);return{id:el.getAttribute("data-aiapply-field"),label:label||"Unlabelled field",type:(el.getAttribute("type")||el.getAttribute("role")||el.tagName.toLowerCase()).toLowerCase(),value:el.type==="password"||el.type==="file"?"":(el.value||"").slice(0,160),required:el.required||el.getAttribute("aria-required")==="true",hasFiles:el.type==="file"?Boolean(el.files&&el.files.length):undefined,checked:["checkbox","radio"].includes(el.getAttribute("type")||el.getAttribute("role"))?(el.checked===true||el.getAttribute("aria-checked")==="true"):undefined,options:el.tagName==="SELECT"?Array.from(el.options).map(option=>option.textContent||"").slice(0,30):[]};});});}
async function fillSafe(page,profile={},modelConfig=null){
 const fields=await inspect(page),name=String(profile.fullName||"").trim().split(/\s+/),links=String(profile.links||"");
 const unknownFields=fields.filter(field=>{const mapped=classify(field.label,field.type);return mapped.key==="unknown"&&!mapped.sensitive;});
 const evidence=await runFieldEvidenceAgent(unknownFields,profile,modelConfig);
 const mappings=evidence.mappings||{};
 const values={firstName:name[0]||"",lastName:name.slice(1).join(" "),fullName:String(profile.fullName||""),email:String(profile.email||""),phone:String(profile.phone||""),location:String(profile.location||""),linkedin:(links.match(/https?:\/\/[^\s,]*linkedin[^\s,]*/i)||[])[0]||"",github:(links.match(/https?:\/\/[^\s,]*github[^\s,]*/i)||[])[0]||"",portfolio:links.split(/[\s,]+/).find(url=>/^https?:\/\//i.test(url)&&!/linkedin|github/i.test(url))||"",headline:String(profile.headline||""),skills:String(profile.skills||""),education:String(profile.education||""),experience:String(profile.experience||"")};
 let filled=0,skipped=0;
 for(const field of fields){
  const mapped=classify(field.label,field.type);if(!mapped.sensitive&&mapped.key==="unknown"&&mappings[field.id])mapped.key=mappings[field.id];const value=values[mapped.key],locator=page.locator('[data-aiapply-field="'+field.id+'"]').first();
  try{
   if(field.type==="file"){
    if(/resume|curriculum vitae|\bcv\b/i.test(field.label)&&profile.resumeFilePath){await locator.setInputFiles(profile.resumeFilePath,{timeout:2500});filled++;}
    else skipped++;
    continue;
   }
   if(mapped.sensitive||mapped.key==="unknown"||!value){skipped++;continue;}
   if(field.type==="select"){
    const options=await locator.locator("option").allTextContents(),match=options.find(option=>option.toLowerCase().includes(value.toLowerCase()));
    if(match)await locator.selectOption({label:match},{timeout:1500});else{skipped++;continue;}
   }else await locator.fill(value,{timeout:1500});
   filled++;
  }catch{skipped++;}
 }
 return{filled,skipped,fields:fields.length,mappings,modelUsed:evidence.used===true,modelError:evidence.error||""};
}
const batches=new Map();
const wait=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function recordBatchEvent(batch,job,status,message){
 batch.events.push({id:crypto.randomUUID(),jobId:job.id,title:job.title,company:job.company,status,message,createdAt:new Date().toISOString()});
 if(batch.events.length>80)batch.events.shift();
}
function supportedATS(host){return host==="boards.greenhouse.io"||host==="job-boards.greenhouse.io"||host==="jobs.lever.co"||host==="jobs.eu.lever.co"||host==="jobs.ashbyhq.com"||host==="apply.workable.com"||host==="jobs.smartrecruiters.com"||host==="careers.smartrecruiters.com"||host.endsWith(".recruitee.com")||host.endsWith(".myworkdayjobs.com");}
async function hasChallenge(page){return await page.locator('iframe[src*="captcha"],iframe[src*="recaptcha"],iframe[src*="hcaptcha"],[class*="captcha" i],[id*="captcha" i],[data-sitekey]').count()>0;}
async function missingRequired(page,mappings={}){const fields=await inspect(page);return fields.filter(field=>{const mapped=classify(field.label,field.type);if(!mapped.sensitive&&mapped.key==="unknown"&&mappings[field.id])mapped.key=mappings[field.id];if(field.type==="file")return field.required&&!field.hasFiles;if(field.required&&(mapped.sensitive||mapped.key==="unknown"))return true;if(mapped.sensitive&&["checkbox","radio"].includes(field.type)&&field.checked)return true;return field.required&&!String(field.value||"").trim();}).map(field=>({label:field.label,...classify(field.label,field.type)}));}
async function runBatchItem(job,profile,batch){
 const preflight=runPreflightAgents(job,profile);
 for(const event of preflight.events)recordBatchEvent(batch,job,event.state==="ready"?"info":event.state==="manual_review"?"skipped":"needs_review","["+event.agent+"] "+event.detail);
 if(preflight.blocked)return{status:preflight.status,message:preflight.events.find(event=>event.state!=="ready")?.detail||"Multi-agent preflight blocked this application."};
 const ctx=await getBrowser(),page=await ctx.newPage();
 const log=(status,message)=>recordBatchEvent(batch,job,status,message);
 batch.liveFrame="";batch.liveFrameAt=0;batch.liveFrameJob={id:job.id,title:job.title,company:job.company};
 let capturingFrame=false;const captureFrame=async()=>{if(capturingFrame||page.isClosed())return;capturingFrame=true;try{batch.liveFrame=(await page.screenshot({type:"jpeg",quality:52,fullPage:false})).toString("base64");batch.liveFrameAt=Date.now();}catch{}finally{capturingFrame=false;}};
 const frameTimer=setInterval(()=>{void captureFrame();},1100);
 void captureFrame();
 let preservePageForReview=false;
 try{
  log("info","Opening the employer application page.");
  const destination=await target(job.applyUrl||job.url);
  await page.goto(destination,{waitUntil:"domcontentloaded",timeout:45000});
  await target(page.url());
  await page.waitForTimeout(900);
  let host=new URL(page.url()).hostname.toLowerCase();
  log("info","Employer page loaded. Checking supported application flow.");
  if(!supportedATS(host)){log("skipped","This destination is not a supported ATS. Manual application required.");return{status:"skipped",message:"The final destination is not a supported ATS. Open and submit it manually."};}
  if(await hasChallenge(page)){preservePageForReview=true;log("needs_review","A CAPTCHA or anti-bot challenge was detected. Manual review required.");return{status:"needs_review",message:"CAPTCHA or anti-bot challenge detected. Complete it manually."};}
  const pageText=()=>page.locator("body").innerText().catch(()=>"");
  if(/already applied|application already (exists|submitted)|you have already applied/i.test((await pageText()).slice(0,7000))){log("skipped","The employer page indicates an existing application.");return{status:"skipped",message:"The employer page indicates an existing application."};}
  let submitButton=null,blockers=[],lastMappings={};
  for(let step=0;step<8;step++){
   if(await hasChallenge(page)){log("needs_review","A CAPTCHA or anti-bot challenge appeared during the form.");return{status:"needs_review",message:"A CAPTCHA or anti-bot challenge appeared. The run paused for you."};}
   const fill=await fillSafe(page,profile,batch.modelConfig);
   lastMappings=fill.mappings||{};
   if(fill.modelUsed)log("info","Field-evidence mapper proposed "+Object.keys(lastMappings).length+" verified-profile key matches.");
   if(fill.modelError)log("info","AI field mapper unavailable; deterministic safe mapping continues.");
   log("filled","Mapped "+fill.filled+" recognised profile fields; "+fill.skipped+" left untouched.");
   await page.waitForTimeout(350);
   blockers=await missingRequired(page,lastMappings);
   const controls=await page.locator("button,input[type=submit],input[type=button],[role=button]").evaluateAll(elements=>elements.map((el,index)=>{const id="aiapply-control-"+index+"-"+Math.random().toString(36).slice(2,8);el.setAttribute("data-aiapply-control",id);return{id,label:(el.innerText||el.getAttribute("aria-label")||el.value||"").replace(/\s+/g," ").trim(),disabled:el.disabled||el.getAttribute("aria-disabled")==="true",visible:!!(el.getClientRects().length)};}).filter(item=>item.visible&&!item.disabled));
   const submits=controls.filter(item=>/^(submit|submit application|submit your application|send application|apply now|complete application)$/i.test(item.label));
   const nexts=controls.filter(item=>/^(next|continue|save and continue|continue to next|next step)$/i.test(item.label));
   if(blockers.length){const message="Required fields need your input: "+blockers.slice(0,5).map(item=>item.label).join(", ")+". No answers were guessed.";log("needs_review",message);return{status:"needs_review",message};}
   if(submits.length===1){submitButton=submits[0].id;log("info","Required fields are complete and one final Submit control was identified.");break;}
   if(submits.length>1){log("needs_review","Multiple final Submit controls were found.");return{status:"needs_review",message:"More than one final submit control was found. Review this employer page manually."};}
   if(nexts.length!==1){log("needs_review","The next form action is ambiguous or unsupported.");return{status:"needs_review",message:"The next form step is ambiguous or unsupported. Review this employer page manually."};}
   const nextControl=page.locator('[data-aiapply-control="'+nexts[0].id+'"]');if(await nextControl.count()!==1){log("needs_review","The identified Next/Continue control changed before it could be clicked.");return{status:"needs_review",message:"The identified Next/Continue control changed. Review this employer page manually."};}await nextControl.click({timeout:5000});
   log("info","Advanced through one unambiguous form step.");
   await page.waitForTimeout(950);
  }
  if(submitButton===null){log("needs_review","The form exceeded the supported step limit or had no unambiguous Submit action.");return{status:"needs_review",message:"The form exceeded the supported step limit or had no unambiguous submit action."};}
  if(await hasChallenge(page)){log("needs_review","A CAPTCHA or anti-bot challenge appeared before submission.");return{status:"needs_review",message:"A CAPTCHA or anti-bot challenge appeared before submission."};}
  const finalMissing=await missingRequired(page,lastMappings);
  if(finalMissing.length){const message="Required fields remain incomplete: "+finalMissing.slice(0,5).map(item=>item.label).join(", ");log("needs_review",message);return{status:"needs_review",message};}
  if(!submitButton){log("needs_review","The final Submit control could not be re-identified.");return{status:"needs_review",message:"The final Submit control changed before submission. Review this employer page manually."};}
  const finalSubmit=page.locator('[data-aiapply-control="'+submitButton+'"]');
  if(await finalSubmit.count()!==1||!await finalSubmit.isVisible()||!await finalSubmit.isEnabled()){log("needs_review","The final Submit control changed or became unavailable.");return{status:"needs_review",message:"The final Submit control changed or became unavailable. Review this employer page manually."};}
  const beforeUrl=page.url();
  const navigation=page.waitForNavigation({waitUntil:"domcontentloaded",timeout:6500}).catch(()=>null);
  try{await finalSubmit.click({timeout:7000});}
  catch(error){const message="The final Submit control could not be activated. The application is not marked submitted; review the employer page manually.";preservePageForReview=true;log("needs_review",message);return{status:"needs_review",message};}
  await Promise.race([navigation,page.waitForTimeout(4500)]);
  if(await hasChallenge(page)){const message="A CAPTCHA or anti-bot challenge appeared after the submit action. Check the employer page manually; submission is not confirmed.";log("needs_review",message);await captureFrame();preservePageForReview=true;return{status:"needs_review",message};}
  const afterUrl=page.url();
  const confirmationText=(await pageText()).slice(0,14000);
  const verification=verifyEmployerConfirmation({beforeUrl,afterUrl,confirmationText});
  if(verification.confirmed){
   const message="Employer confirmation detected. The application is marked submitted.";
   log("applied",message);
   await captureFrame();
   return{status:"applied",message};
  }
  const message="The final Submit action was triggered, but the employer's confirmation could not be verified. Check the employer page; AIapply has not marked this application submitted.";
  log("needs_review",message);
  await captureFrame();
  preservePageForReview=true;
  return{status:"needs_review",message};
 }catch(error){const message=error instanceof Error?error.message:"Application could not be processed.";log("failed",message);return{status:"failed",message};}
 finally{clearInterval(frameTimer);if(preservePageForReview)await captureFrame();else await page.close().catch(()=>{});}
}
async function executeBatch(batch){
 batch.state="running";
 const activeHosts=new Set();
 const worker=async()=>{
  while(true){
   if(batch.stopRequested)return;
   let pendingPosition=-1,host="";
   for(let position=0;position<batch.pending.length;position++){
    const candidate=batch.pending[position],job=batch.jobs[candidate];
    try{host=new URL(job.applyUrl||job.url).hostname.toLowerCase();}catch{host="invalid-"+candidate;}
    if(!activeHosts.has(host)){pendingPosition=position;break;}
   }
   if(pendingPosition<0){
    if(!batch.pending.length&&!batch.continuous)return;
    await wait(900);
    continue;
   }
   const [index]=batch.pending.splice(pendingPosition,1);
   const job=batch.jobs[index];
   activeHosts.add(host);
   batch.current=job.title+" · "+job.company;
   try{
    const result=await runBatchItem(job,batch.profile,batch);
    batch.results.push({id:crypto.randomUUID(),jobId:job.id,title:job.title,company:job.company,status:result.status,message:result.message,completedAt:new Date().toISOString()});
    batch.completed=batch.results.length;
    if(result.status==="needs_review"){
     batch.stopRequested=true;
     recordBatchEvent(batch,job,"info","Batch paused at a human-review gate. Resolve this application before starting another batch.");
     return;
    }
   }finally{
    activeHosts.delete(host);
   }
   await wait(1800);
  }
 };
 await worker();
 if(batch.stopRequested)batch.state="paused";
 else batch.state="completed";
 batch.current="";
 batch.finishedAt=new Date().toISOString();
}

const server=http.createServer(async(req,res)=>{
 const origin=req.headers.origin;
 res.aiapplyOrigin=origin;
 if(origin&&!ALLOWED_ORIGINS.has(origin)){
  console.warn("[CORS] Blocked dashboard origin:",origin,"| Allowed:",[...ALLOWED_ORIGINS].join(", "));
  return send(res,403,{error:"Dashboard origin is not allowed by AIAPPLY_ORIGIN: "+origin});
 }
 if(req.method==="OPTIONS")return send(res,204,{});
 if(req.method==="GET"&&req.url==="/healthz")return send(res,200,{status:"ok"});
 if(!auth(req))return send(res,401,{error:"Unauthorized browser worker token."});
 try{
 if(req.method==="GET"&&req.url==="/models"){
  const response=await fetch("http://127.0.0.1:11434/api/tags",{signal:AbortSignal.timeout(12000)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)return send(res,response.status,{error:"Ollama is not responding at 127.0.0.1:11434. Start Ollama first."});
  const models=(Array.isArray(result.models)?result.models:[]).map(item=>({name:String(item.name||""),size:Number(item.size)||0,modifiedAt:item.modified_at||""})).filter(item=>item.name);
  return send(res,200,{provider:"ollama-local",models});
}
if(req.method==="POST"&&req.url==="/resume/extract"){
  const data=await body(req),resumeText=String(data.text||"").slice(0,30000),model=String(data.model||"qwen3:8b").slice(0,160);
  if(resumeText.length<40)return send(res,400,{error:"Not enough readable résumé text was supplied for extraction."});
  const keys=["fullName","email","phone","location","headline","skills","experience","education","links","summary","projects","certifications","languages","achievements"];
  const system="You extract candidate facts from résumés. Use only information explicitly present in the supplied text. Never infer, embellish, estimate, or invent. Return one JSON object with exactly these keys: "+keys.join(", ")+". Every value must be a string. Use an empty string when absent. Keep skills and experience faithful to the source.";
  const prompt="Extract the candidate profile from this résumé. Do not answer questions or add advice. Preserve dates, institution names, role names, project names and links exactly where possible.\n\nRÉSUMÉ TEXT:\n"+resumeText;
  const response=await fetch("http://127.0.0.1:11434/api/chat",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model,stream:false,format:"json",options:{temperature:0.1},messages:[{role:"system",content:system},{role:"user",content:prompt}]}),signal:AbortSignal.timeout(120000)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)return send(res,response.status,{error:result?.error||"Ollama could not extract this résumé."});
  const raw=String(result?.message?.content||"");
  let parsed;try{parsed=JSON.parse(raw.match(/\{[\s\S]*\}/)?.[0]||raw);}catch{return send(res,502,{error:"The local model did not return valid structured résumé data."});}
  const extractedProfile=Object.fromEntries(keys.map(key=>[key,typeof parsed?.[key]==="string"?parsed[key].trim().slice(0,["experience","skills","education","projects"].includes(key)?5000:1200):""]));
  return send(res,200,{provider:"ollama-local",model,extractedProfile,missingFields:keys.filter(key=>!extractedProfile[key])});
}
if(req.method==="POST"&&req.url==="/session/open"){
  const data=await body(req),destination=await target(data.url),ctx=await getBrowser(),pages=ctx.pages(),page=pages[pages.length-1]||await ctx.newPage();
  await page.goto(destination,{waitUntil:"domcontentloaded",timeout:45000});await target(page.url());await page.waitForTimeout(500);
  const frame=(await page.screenshot({type:"jpeg",quality:58,fullPage:false})).toString("base64");
  return send(res,200,{status:"opened",url:page.url(),title:await page.title(),frame,viewport:{width:1440,height:950}});
 }
 if(req.method==="GET"&&req.url==="/session/frame"){
  const page=await currentPage();await target(page.url());const frame=(await page.screenshot({type:"jpeg",quality:58,fullPage:false})).toString("base64");
  return send(res,200,{url:page.url(),title:await page.title(),frame,viewport:{width:1440,height:950}});
 }
 if(req.method==="POST"&&req.url==="/session/action"){
  const data=await body(req),page=await currentPage(),type=String(data.type||"");await target(page.url());
  if(type==="click"){
   const x=Number(data.x),y=Number(data.y);if(!Number.isFinite(x)||!Number.isFinite(y)||x<0||x>1440||y<0||y>950)return send(res,400,{error:"Click coordinates are outside the browser viewport."});
   await page.mouse.click(x,y);
  }else if(type==="type"){
   const value=String(data.text||"");if(!value||value.length>2000)return send(res,400,{error:"Enter between 1 and 2,000 characters."});
   await page.keyboard.insertText(value);
  }else if(type==="key"){
   const key=String(data.key||"");if(!["Tab","Escape","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","Backspace","Delete","Home","End"].includes(key))return send(res,400,{error:"That key is not available in manual session control."});
   await page.keyboard.press(key);
  }else if(type==="scroll"){
   const delta=Number(data.deltaY);if(!Number.isFinite(delta)||Math.abs(delta)>1200)return send(res,400,{error:"Scroll distance is invalid."});
   await page.mouse.wheel(0,delta);
  }else return send(res,400,{error:"Supported actions: click, type, key, scroll."});
  await page.waitForTimeout(250);
  const frame=(await page.screenshot({type:"jpeg",quality:58,fullPage:false})).toString("base64");
  return send(res,200,{url:page.url(),title:await page.title(),frame,viewport:{width:1440,height:950}});
 }
 if(req.method==="GET"&&req.url==="/health")return send(res,200,{status:"ok",agent:"AIapply browser worker",workerMode:process.env.AIAPPLY_PUBLIC_WORKER==="true"?"remote":"local",browserEngine:"playwright",browserHeadless:process.env.BROWSER_HEADLESS==="true"||process.env.AIAPPLY_PUBLIC_WORKER==="true",browserOpen:!!context,agentRoles:AGENT_ROLES,capabilities:["batch-approval","persistent-browser-profile","live-frame","pause","ats-preflight","confirmation-verification"]});
 if(req.method==="POST"&&req.url==="/open"){const data=await body(req),url=await target(data.url),ctx=await getBrowser(),page=ctx.pages()[0]||await ctx.newPage();await page.goto(url,{waitUntil:"domcontentloaded",timeout:45000});await target(page.url());const result=data.profile?await fillSafe(page,data.profile):{filled:0,skipped:0};return send(res,200,{status:"opened",title:await page.title(),url:page.url(),...result,note:"Review each step. The companion never submits the application."});}
 if(req.method==="GET"&&req.url==="/form/inspect"){const page=await currentPage(),fields=await inspect(page);return send(res,200,{title:await page.title(),url:page.url(),fields:fields.map(field=>{const mapped=classify(field.label,field.type);return{...field,sensitive:mapped.sensitive,suggestedKey:mapped.key};})});}
 if(req.method==="POST"&&req.url==="/form/fill"){const data=await body(req),page=await currentPage(),result=await fillSafe(page,data.profile||{});return send(res,200,{...result,note:"Safe, recognisable fields only. Review before moving to the next step."});}
 if(req.method==="POST"&&req.url==="/form/advance"){const data=await body(req),page=await currentPage(),result=await fillSafe(page,data.profile||{});const candidates=await page.locator("button,input[type=submit],input[type=button],[role=button]").evaluateAll(elements=>elements.map((el,index)=>({index,label:(el.innerText||el.getAttribute("aria-label")||el.value||"").replace(/\s+/g," ").trim(),disabled:el.disabled||el.getAttribute("aria-disabled")==="true",visible:!!(el.getClientRects().length)})).filter(item=>item.visible&&!item.disabled));const next=candidates.find(item=>/^(next|continue|save and continue|continue to next|next step)$/i.test(item.label));if(!next)return send(res,200,{...result,advanced:false,title:await page.title(),fields:(await inspect(page)).map(field=>({...field,...classify(field.label,field.type)})),note:"No safe Next/Continue control was found. Complete this step manually."});const buttons=page.locator("button,input[type=submit],input[type=button],[role=button]");await buttons.nth(next.index).click();await page.waitForTimeout(700);const fields=(await inspect(page)).map(field=>({...field,...classify(field.label,field.type)}));return send(res,200,{...result,advanced:true,title:await page.title(),fields,note:"Moved to the next step. Review and fill the newly detected fields."});}


 if(req.method==="POST"&&req.url==="/profile/resume"){
  const data=await body(req),name=path.basename(String(data.fileName||"resume")).replace(/[^a-zA-Z0-9._-]/g,"_"),extension=path.extname(name).toLowerCase();
  if(![".pdf",".doc",".docx"].includes(extension))return send(res,400,{error:"Only PDF, DOC or DOCX resumes are accepted."});
  if(typeof data.contentBase64!=="string"||data.contentBase64.length>14000000)return send(res,413,{error:"Resume file is missing or exceeds the 10 MB limit."});
  const directory=path.join(DATA_DIR,"profile");await fs.mkdir(directory,{recursive:true});
  const destination=path.join(directory,"resume"+extension);
  const bytes=Buffer.from(data.contentBase64,"base64");
  await fs.writeFile(destination,bytes);
  let extractedText="";
  try {
   if(extension===".pdf") {
    const parsed=await pdfParse(bytes);
    extractedText=String(parsed.text||"").replace(/\r/g,"").replace(/[ \t]+/g," ").replace(/\n{3,}/g,"\n\n").trim().slice(0,30000);
   } else {
    const parsed=await mammoth.extractRawText({buffer:bytes});
    extractedText=String(parsed.value||"").replace(/\r/g,"").replace(/[ \t]+/g," ").replace(/\n{3,}/g,"\n\n").trim().slice(0,30000);
   }
  } catch(error) {
   return send(res,422,{error:"The resume was saved locally, but its text could not be extracted. Try a text-based PDF or DOCX file."});
  }
  if(!extractedText) return send(res,422,{error:"No readable text was found in the resume. Try a text-based PDF or DOCX file."});
  const extractedProfile=extractResumeProfile(extractedText);
  return send(res,200,{path:destination,fileName:name,storedLocally:true,extractedText,extractedProfile});
 }

 if(req.method==="POST"&&req.url==="/apply/batch/start"){
  const data=await body(req);
  if(data.authorization!=="user-approved-batch")return send(res,403,{error:"Explicit batch approval is required."});
  if(!Array.isArray(data.jobs)||!data.jobs.length||data.jobs.length>1000)return send(res,400,{error:"Select between 1 and 1,000 roles per batch."});
  if([...batches.values()].some(active=>["queued","running","pausing"].includes(active.state)))return send(res,409,{error:"An application batch is already active. Pause or finish it before starting another."});
  if(!data.profile||!data.profile.fullName||!data.profile.email||!data.profile.resumeText)return send(res,400,{error:"Complete the candidate name, email and resume profile before applying."});
  const id=crypto.randomUUID(),batch={id,state:"queued",jobs:data.jobs,pending:data.jobs.map((_,index)=>index),queuedJobIds:new Set(data.jobs.map(job=>String(job.id||job.applyUrl||job.url))),continuous:false,profile:data.profile,modelConfig:data.modelConfig&&typeof data.modelConfig==="object"?{provider:String(data.modelConfig.provider||"").slice(0,32),model:String(data.modelConfig.model||"").slice(0,200),apiKey:String(data.modelConfig.apiKey||"").slice(0,500),baseUrl:String(data.modelConfig.baseUrl||"").slice(0,1000)}:null,total:data.jobs.length,completed:0,results:[],events:[],current:"",liveFrame:"",liveFrameAt:0,liveFrameJob:null,stopRequested:false,createdAt:new Date().toISOString()};
  batches.set(id,batch);
  if(batches.size>20){const first=batches.keys().next().value;if(first&&first!==id)batches.delete(first);}
  executeBatch(batch).catch(error=>{batch.state="failed";batch.error=error instanceof Error?error.message:"Batch failed";batch.modelConfig=null;});
  return send(res,202,{id,state:"running",total:batch.total,completed:0,results:[],events:[]});
 }
 if(req.method==="POST"&&req.url==="/apply/batch/add"){
  const data=await body(req),batch=batches.get(String(data.id||""));
  if(!batch)return send(res,404,{error:"Application batch not found."});
  return send(res,409,{error:"Newly discovered roles are not covered by the approved batch. Add them to the queue and start a new batch with explicit approval."});
 }
 if(req.method==="GET"&&req.url.startsWith("/apply/batch/frame")){const id=new URL(req.url,"http://127.0.0.1").searchParams.get("id"),batch=batches.get(id);if(!batch)return send(res,404,{error:"Application batch not found."});return send(res,200,{frame:batch.liveFrame||"",capturedAt:batch.liveFrameAt||0,job:batch.liveFrameJob||null});}
 if(req.method==="GET"&&req.url.startsWith("/apply/batch/status")){
  const id=new URL(req.url,"http://127.0.0.1").searchParams.get("id"),batch=batches.get(id);
  if(!batch)return send(res,404,{error:"Application batch not found."});
  return send(res,200,{id:batch.id,state:batch.state,total:batch.total,completed:batch.completed,results:batch.results,events:batch.events,current:batch.current,continuous:batch.continuous,pending:batch.pending.length,createdAt:batch.createdAt,finishedAt:batch.finishedAt,error:batch.error});
 }
 if(req.method==="POST"&&req.url==="/apply/batch/stop"){
  const data=await body(req),batch=batches.get(String(data.id||""));
  if(!batch)return send(res,404,{error:"Application batch not found."});
  if(batch.state==="running"){batch.stopRequested=true;batch.state="pausing";}
  return send(res,200,{id:batch.id,state:batch.state,completed:batch.completed,total:batch.total});
 }

 if(req.method==="GET"&&req.url==="/v1/models"){
  const response=await fetch("http://127.0.0.1:11434/api/tags",{signal:AbortSignal.timeout(10000)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)return send(res,503,{error:"Local Ollama is unavailable. Start Ollama and retry."});
  const models=(Array.isArray(result.models)?result.models:[]).map(item=>({id:String(item.name||""),object:"model",created:0,owned_by:"ollama"})).filter(item=>item.id);
  return send(res,200,{object:"list",data:models});
 }
 if(req.method==="POST"&&req.url==="/v1/chat/completions"){
  const data=await body(req),model=String(data.model||"").trim(),messages=Array.isArray(data.messages)?data.messages:[];
  if(!model||model.length>160||!messages.length||messages.length>40)return send(res,400,{error:"A local model and 1–40 chat messages are required."});
  const safeMessages=messages.map(message=>({role:["system","user","assistant"].includes(String(message.role))?String(message.role):"user",content:typeof message.content==="string"?message.content.slice(0,30000):""}));
  if(safeMessages.some(message=>!message.content))return send(res,400,{error:"Every chat message must contain text content."});
  const response=await fetch("http://127.0.0.1:11434/v1/chat/completions",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({model,messages:safeMessages,temperature:Number.isFinite(Number(data.temperature))?Math.max(0,Math.min(1,Number(data.temperature))):0.2,stream:false}),signal:AbortSignal.timeout(120000)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)return send(res,response.status,{error:result?.error?.message||"Ollama returned HTTP "+response.status});
  if(!result?.choices?.[0]?.message?.content)return send(res,502,{error:"The local model returned an empty response."});
  return send(res,200,{...result,provider:"ollama-local"});
 }
 if(req.method==="POST"&&req.url==="/ai"){const data=await body(req);if(typeof data.prompt!=="string"||data.prompt.length>30000||typeof data.model!=="string"||data.model.length>160)return send(res,400,{error:"A local model and prompt are required."});const response=await fetch("http://127.0.0.1:11434/v1/chat/completions",{method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer ollama"},body:JSON.stringify({model:data.model,messages:[{role:"system",content:String(data.system||"You are a careful career assistant. Never invent candidate qualifications.")},{role:"user",content:data.prompt}],temperature:.35}),signal:AbortSignal.timeout(120000)});const result=await response.json().catch(()=>({}));if(!response.ok)return send(res,response.status,{error:result?.error?.message||"Ollama returned HTTP "+response.status});const content=result?.choices?.[0]?.message?.content;if(!content)return send(res,502,{error:"Ollama returned an empty response."});return send(res,200,{content,provider:"ollama-local"});}
 if(req.method==="POST"&&req.url==="/form/submit")return send(res,410,{error:"Final submission is intentionally disabled. Review and submit manually on the employer website."});
 if(req.method==="POST"&&req.url==="/close"){if(context)await context.close();context=undefined;return send(res,200,{status:"closed"});}return send(res,404,{error:"Unknown local agent endpoint."});
 }catch(error){return send(res,400,{error:error instanceof Error?error.message:"Agent error."});}});
server.listen(PORT,process.env.AIAPPLY_PUBLIC_WORKER==="true"?"0.0.0.0":"127.0.0.1",()=>{console.log("\nAIapply browser worker");console.log("URL: "+(process.env.AIAPPLY_PUBLIC_WORKER==="true"?"0.0.0.0":"127.0.0.1")+":"+PORT);console.log("Allowed dashboard origins: "+[...ALLOWED_ORIGINS].join(", "));console.log("Access token: "+(process.env.AIAPPLY_PUBLIC_WORKER==="true"?"[configured via AIAPPLY_AGENT_TOKEN]":TOKEN));console.log("Keep this terminal open while using browser assistance.\n");});
process.on("SIGINT",async()=>{if(context)await context.close();server.close(()=>process.exit(0));});